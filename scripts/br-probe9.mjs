#!/usr/bin/env node
/**
 * Sonda de candidatas brasileñas (PT-BR), novena tanda: numeración de episodios
 * en AnimesDigital.
 *
 * La octava (`.probe/br-probe8.md`) fijó casi todo el adaptador: el buscador
 * publica `div.itemA > a[href$="/anime/a/<slug>"]` con `title="Assistir <título>
 * Online em HD"`, la ficha `div.item_ep > a[href*="/video/a/<id>"]` (el id es
 * alfanumérico: `114744b0s`), el episodio lleva el visor en
 * `iframe.metaframe.rptss[src*="api.anivideo.net/cdn/"]` y su `<title>` dice
 * «Chainsaw Man Dublado Episódio 12». Falta lo único que no se puede deducir:
 * **cómo sabe la ficha qué número es cada episodio**. En la muestra el listado
 * va del más nuevo al más viejo (114744 = ep. 12, 114743 = ep. 11…), así que ni
 * el orden ni el id sirven de numeración.
 *
 * Se vuelca el bloque `item_ep` completo y se prueba la REST de WordPress
 * (`/wp-json/`, presente y sin bloqueo) por si el tema expone los episodios con
 * su número, que sería el camino barato y estable.
 *
 * No se imprimen enlaces de vídeo firmados ni tokens.
 *
 * Uso: node scripts/br-probe9.mjs   # escribe .probe/br-probe9.md
 */

import fs from 'node:fs';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { UA } = require('../lib/extractors');

const BASE = 'https://animesdigital.org';
const HEADERS = { 'User-Agent': UA, Accept: 'text/html,application/json;q=0.9,*/*;q=0.8', 'Accept-Language': 'pt-BR,pt;q=0.9', Referer: `${BASE}/` };
const TIMEOUT = 15_000;
const SLUGS = ['chainsaw-man-dublado', 'jujutsu-kaisen-3-dublado-todos-episodios'];

let requests = 0;
async function get(url, headers = {}) {
  requests += 1;
  const started = Date.now();
  try {
    const res = await fetch(url, { redirect: 'follow', signal: AbortSignal.timeout(TIMEOUT), headers: { ...HEADERS, ...headers } });
    return { status: res.status, type: (res.headers.get('content-type') || '').split(';')[0], text: await res.text(), ms: Date.now() - started };
  } catch (err) {
    return { status: 0, type: '', text: '', ms: Date.now() - started, error: err?.cause?.code || err?.name || String(err).slice(0, 30) };
  }
}

const rows = [];
function row(step, result) {
  rows.push({ step, ...result });
  console.log(`| ${step} | ${result.state} | ${result.detail || '—'} |`);
}
const clean = (text, n) => String(text || '').replace(/\s+/g, ' ').trim().slice(0, n);

/** n-ésimo bloque `<div class="item_ep…"> … </div>` (hasta el siguiente item). */
function itemBlocks(html, limit = 400) {
  const text = String(html || '').replace(/\\\//g, '/');
  const out = [];
  const starts = [...text.matchAll(/<div[^>]+class="[^"]*\bitem_ep\b[^"]*"/g)].map((m) => m.index);
  for (let i = 0; i < starts.length; i += 1) {
    const end = i + 1 < starts.length ? starts[i + 1] : Math.min(text.length, starts[i] + limit);
    out.push(text.slice(starts[i], end).replace(/\s+/g, ' ').trim());
  }
  return out;
}

async function main() {
  const started = Date.now();

  // ── 1. La ficha: bloque de episodio completo ──
  for (const slug of SLUGS) {
    const ficha = await get(`${BASE}/anime/a/${slug}`);
    const html = ficha.text.replace(/\\\//g, '/');
    const blocks = itemBlocks(html);
    const title = /<title>([\s\S]*?)<\/title>/i.exec(html)?.[1]?.trim() || '—';
    row(`ficha ${slug}`, {
      state: ficha.status === 200 ? 'OK' : `HTTP ${ficha.status}`,
      detail: `${html.length}B · título=${clean(title, 60)} · item_ep=${blocks.length}`,
    });
    if (!blocks.length) continue;
    row(`ficha ${slug} · bloque 1`, { state: 'crudo', detail: `\`${clean(blocks[0], 400)}\`` });
    row(`ficha ${slug} · bloque 2`, { state: 'crudo', detail: `\`${clean(blocks[1] || '—', 400)}\`` });
    row(`ficha ${slug} · bloque último`, { state: 'crudo', detail: `\`${clean(blocks[blocks.length - 1], 400)}\`` });
    // ¿Qué texto visible lleva cada bloque? Ahí debería estar el número.
    const texts = blocks.map((block) => clean(block.replace(/<[^>]+>/g, ' ').replace(/https?:\/\/\S+/g, ''), 40));
    row(`ficha ${slug} · textos`, { state: 'crudo', detail: texts.slice(0, 6).map((t) => `«${t}»`).join(' · ') });
    row(`ficha ${slug} · textos (final)`, { state: 'crudo', detail: texts.slice(-4).map((t) => `«${t}»`).join(' · ') });
    // Atributos y clases dentro del bloque: otra forma de llevar el número.
    row(`ficha ${slug} · atributos`, {
      state: 'crudo',
      detail: [...new Set([...blocks.slice(0, 6).join(' ').matchAll(/\b(data-[a-z-]{2,24}|class)="([^"]{1,40})"/g)].map((m) => `${m[1]}=${m[2]}`))].slice(0, 12).join(' · '),
    });
    // ¿Hay temporadas o un selector dentro de la ficha?
    row(`ficha ${slug} · selectores`, {
      state: 'crudo',
      detail: `select=${(html.match(/<select/gi) || []).length} · option=${(html.match(/<option/gi) || []).length} · tabs=${(html.match(/data-tab/gi) || []).length} · temporada=${/temporada/i.test(html)}`,
    });
  }

  // ── 2. REST de WordPress: ¿expone los episodios con su número? ──
  const types = await get(`${BASE}/wp-json/wp/v2/types`, { Accept: 'application/json' });
  let typeMap = {};
  try { typeMap = JSON.parse(types.text); } catch { /* no es JSON */ }
  const entries = Object.entries(typeMap).map(([key, value]) => `${key}→${value?.rest_base || '?'}`);
  row('wp-json · types', { state: types.status === 200 ? 'OK' : `HTTP ${types.status}`, detail: entries.join(' · ').slice(0, 200) });

  const episodeBase = Object.entries(typeMap).find(([, value]) => /epis/i.test(String(value?.name || '') + String(value?.rest_base || '')))?.[1]?.rest_base;
  if (episodeBase) {
    const listed = await get(`${BASE}/wp-json/wp/v2/${episodeBase}?per_page=5&_fields=id,slug,title,link`, { Accept: 'application/json' });
    let items = null;
    try { items = JSON.parse(listed.text); } catch { /* no es JSON */ }
    row(`wp-json · /${episodeBase}`, {
      state: listed.status === 200 && Array.isArray(items) ? `OK (${items.length})` : `HTTP ${listed.status}`,
      detail: Array.isArray(items) ? items.map((item) => `${item.id}:${clean(item.title?.rendered || item.slug, 40)}`).join(' · ').slice(0, 200) : clean(listed.text, 80),
    });
    const bySlug = await get(`${BASE}/wp-json/wp/v2/${episodeBase}?slug=chainsaw-man-dublado-episodio-1&_fields=id,slug,title,link`, { Accept: 'application/json' });
    let one = null;
    try { one = JSON.parse(bySlug.text); } catch { /* no es JSON */ }
    row('wp-json · por slug de episodio', {
      state: bySlug.status === 200 ? 'OK' : `HTTP ${bySlug.status}`,
      detail: Array.isArray(one) && one.length ? `${one[0].id} · ${clean(one[0].slug, 50)} · ${clean(one[0].title?.rendered, 40)}` : clean(bySlug.text, 80),
    });
  }

  // ── 3. ¿El slug del episodio lleva el número? ──
  const guessed = await get(`${BASE}/wp-json/wp/v2/search?search=chainsaw+man+dublado&per_page=8&_fields=id,title,url,type,subtype`, { Accept: 'application/json' });
  let found = null;
  try { found = JSON.parse(guessed.text); } catch { /* no es JSON */ }
  row('wp-json · buscador', {
    state: guessed.status === 200 && Array.isArray(found) ? `OK (${found.length})` : `HTTP ${guessed.status}`,
    detail: Array.isArray(found)
      ? found.slice(0, 8).map((item) => `${item.subtype || item.type}:${clean(item.title, 34)}`).join(' · ').slice(0, 240)
      : clean(guessed.text, 80),
  });

  fs.mkdirSync('.probe', { recursive: true });
  const md = [
    '# AnimesDigital, novena tanda: numeración de episodios',
    '',
    `Medido desde el runner el ${new Date().toISOString()} en ${((Date.now() - started) / 1000).toFixed(1)} s con ${requests} peticiones.`,
    '',
    '| Paso | Resultado | Detalle |',
    '|---|---|---|',
  ];
  for (const r of rows) md.push(`| ${r.step} | ${r.state} | ${r.detail || '—'} |`);
  md.push('', 'No se imprimen enlaces de vídeo firmados ni tokens.');
  fs.writeFileSync('.probe/br-probe9.md', `${md.join('\n')}\n`);
  console.log(`\n${md.slice(4).join('\n')}`);
}

main().catch((err) => { console.error(err); process.exit(1); });
