#!/usr/bin/env node
/**
 * Sonda de candidatas brasileñas (PT-BR), octava tanda: HTML de AnimesDigital.
 *
 * La séptima (`.probe/br-probe7.md`) midió su alcance (8 de 10 títulos) y su
 * título de ficha (`Naruto Shippuden: The Last Dublado - Animes Online`, así que
 * el audio va en el título), pero no encontró ni un enlace de episodio con la
 * forma `<a href="/video/a/<id>">…</a>` que sí aparecía en las tandas 3, 4 y 6:
 * el adaptador no puede escribirse sin saber cómo se listan los episodios.
 *
 * Esta tanda vuelca **ventanas de HTML real** alrededor de cada aparición de
 * `/video/a/` y de `/iframe`, la estructura del listado en el buscador y si el
 * tema expone algo por JSON (`wp-json`, `admin-ajax.php`). Con eso se fijan los
 * selectores; sin eso serían conjetura.
 *
 * No se imprimen enlaces de vídeo firmados ni tokens: solo HTML del sitio.
 *
 * Uso: node scripts/br-probe8.mjs   # escribe .probe/br-probe8.md
 */

import fs from 'node:fs';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { UA } = require('../lib/extractors');

const BASE = 'https://animesdigital.org';
const HEADERS = { 'User-Agent': UA, Accept: 'text/html,*/*;q=0.8', 'Accept-Language': 'pt-BR,pt;q=0.9', Referer: `${BASE}/` };
const TIMEOUT = 15_000;
const FICHAS = ['chainsaw-man-dublado', 'dragon-ball-super-beerus-dublado', 'jujutsu-kaisen-3-dublado-todos-episodios'];

const counter = new Map();
const tick = (step) => counter.set(step, (counter.get(step) || 0) + 1);

async function get(url, headers = {}) {
  tick('peticiones');
  const started = Date.now();
  try {
    const res = await fetch(url, { redirect: 'follow', signal: AbortSignal.timeout(TIMEOUT), headers: { ...HEADERS, ...headers } });
    const text = await res.text();
    return { status: res.status, type: (res.headers.get('content-type') || '').split(';')[0], text, ms: Date.now() - started };
  } catch (err) {
    return { status: 0, type: '', text: '', ms: Date.now() - started, error: err?.cause?.code || err?.name || String(err).slice(0, 30) };
  }
}

const rows = [];
function row(step, result) {
  rows.push({ step, ...result });
  console.log(`| ${step} | ${result.state} | ${result.detail || '—'} |`);
}

/** Ventana de HTML alrededor de la n-ésima aparición de `needle`. */
function windowAround(html, needle, index = 0, before = 90, after = 190) {
  const text = String(html || '');
  const positions = [];
  for (let from = 0; ;) {
    const found = text.indexOf(needle, from);
    if (found === -1) break;
    positions.push(found);
    from = found + needle.length;
  }
  const at = positions[index];
  if (at === undefined) return '—';
  return text.slice(Math.max(0, at - before), at + after).replace(/\s+/g, ' ').trim();
}

async function main() {
  const started = Date.now();

  // ── Buscador: cómo se presenta cada ficha ──
  const search = await get(`${BASE}/?s=chainsaw+man`);
  const searchHtml = search.text.replace(/\\\//g, '/');
  row('buscador', { state: search.status === 200 ? 'OK' : `HTTP ${search.status}`, detail: `${search.text.length}B · fichas=${(searchHtml.match(/\/(?:anime\/a|desenho\/d)\//g) || []).length}` });
  for (const i of [0, 1]) {
    row(`buscador · ventana ${i + 1}`, { state: 'crudo', detail: `\`${windowAround(searchHtml, '/anime/a/', i)}\`` });
  }
  row('buscador · contenedores', {
    state: 'clases',
    detail: [...new Set([...searchHtml.matchAll(/class="([^"]{3,60})"/g)].map((m) => m[1]))].slice(0, 14).join(' · '),
  });

  // ── Fichas: listado de episodios ──
  for (const slug of FICHAS) {
    const ficha = await get(`${BASE}/anime/a/${slug}`);
    const html = ficha.text.replace(/\\\//g, '/');
    const ids = [...html.matchAll(/\/video\/a\/(\d+)/g)].map((m) => m[1]);
    const title = /<title>([\s\S]*?)<\/title>/i.exec(html)?.[1]?.trim() || '—';
    row(`ficha ${slug}`, {
      state: ficha.status === 200 ? 'OK' : `HTTP ${ficha.status}`,
      detail: `${html.length}B · título=${title.replace(/\|/g, '/')} · /video/a/=${ids.length} · únicos=${new Set(ids).size}`,
    });
    if (ficha.status !== 200) continue;
    for (const i of [0, 1, 2]) {
      const win = windowAround(html, '/video/a/', i);
      if (win !== '—') row(`ficha ${slug} · episodio ${i + 1}`, { state: 'crudo', detail: `\`${win}\`` });
    }
    row(`ficha ${slug} · clases`, { state: 'crudo', detail: [...new Set([...html.matchAll(/class="([^"]{3,60})"/g)].map((m) => m[1]))].slice(0, 16).join(' · ') });
    row(`ficha ${slug} · json del tema`, {
      state: 'crudo',
      detail: `wp-json=${/wp-json/i.test(html)} · admin-ajax=${/admin-ajax\.php/i.test(html)} · REST=${/\/wp\/v2\//i.test(html)} · data-=${[...new Set([...html.matchAll(/\b(data-[a-z-]{3,24})=/g)].map((m) => m[1]))].slice(0, 12).join(',') || '—'}`,
    });

    // Un episodio real: dónde está el visor.
    const first = [...new Set(ids)][0];
    if (!first) continue;
    const ep = await get(`${BASE}/video/a/${first}/`, { Referer: `${BASE}/anime/a/${slug}` });
    const epHtml = ep.text.replace(/\\\//g, '/');
    row(`episodio ${first}`, { state: ep.status === 200 ? 'OK' : `HTTP ${ep.status}`, detail: `${epHtml.length}B · iframes=${(epHtml.match(/<iframe/gi) || []).length} · anivideo=${/anivideo\.net/i.test(epHtml)}` });
    row(`episodio ${first} · iframe`, { state: 'crudo', detail: `\`${windowAround(epHtml, '<iframe', 0, 40, 300)}\`` });
    row(`episodio ${first} · título`, { state: 'crudo', detail: /<title>([\s\S]*?)<\/title>/i.exec(epHtml)?.[1]?.trim().replace(/\|/g, '/') || '—' });
    // Con una ficha que sí liste episodios basta para fijar los selectores.
    if (ids.length) break;
  }

  // ── ¿Existe una ruta JSON del tema? ──
  for (const path of ['/wp-json/', '/wp-json/wp/v2/types']) {
    const res = await get(`${BASE}${path}`, { Accept: 'application/json' });
    row(`json ${path}`, { state: res.status ? `HTTP ${res.status}` : res.error, detail: `${res.type} · ${res.text.slice(0, 80).replace(/\s+/g, ' ')}` });
  }

  fs.mkdirSync('.probe', { recursive: true });
  const md = [
    '# AnimesDigital, octava tanda: HTML real',
    '',
    `Medido desde el runner el ${new Date().toISOString()} en ${((Date.now() - started) / 1000).toFixed(1)} s con ${counter.get('peticiones') || 0} peticiones.`,
    'Las filas «crudo» son ventanas del HTML del sitio (espacios colapsados), que es lo que fija los selectores del adaptador.',
    '',
    '| Paso | Resultado | Detalle |',
    '|---|---|---|',
  ];
  for (const r of rows) md.push(`| ${r.step} | ${r.state} | ${r.detail || '—'} |`);
  md.push('', 'No se imprimen enlaces de vídeo firmados ni tokens.');
  fs.writeFileSync('.probe/br-probe8.md', `${md.join('\n')}\n`);
  console.log(`\n${md.slice(4).join('\n')}`);
}

main().catch((err) => { console.error(err); process.exit(1); });
