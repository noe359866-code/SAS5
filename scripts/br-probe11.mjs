#!/usr/bin/env node
/**
 * Sonda de candidatas brasileñas (PT-BR), undécima tanda: ¿la ficha de
 * AnimesDigital lista **todos** los capítulos o solo los doce más recientes?
 *
 * Es lo único que separa a AnimesDigital del registro. La décima ronda
 * (`.probe/br-probe10.md`) confirmó que cada `div.item_ep` lleva su número en el
 * `alt` de la miniatura («… Episódio 12») y que no hay ni `action` de AJAX ni
 * marcador de paginación en la ficha, pero solo midió una serie de doce
 * capítulos, donde «los doce más recientes» y «todos» son la misma cosa. La
 * REST de WordPress no ayuda: `?search=` devuelve cero resultados.
 *
 * Aquí se miden series largas (One Piece, Naruto Shippuden, Dragon Ball Super,
 * Black Clover, Boruto): se buscan sus fichas, se abren las dobladas y se cuenta
 * cuántos capítulos con enlace hay y entre qué números van. Si una serie de
 * quinientos capítulos lista quinientos, el adaptador puede escribirse tal cual;
 * si lista doce, hace falta el endpoint de paginación, que aún no se ha
 * encontrado, y la fuente solo serviría para emisiones en curso.
 *
 * No se imprimen enlaces de vídeo firmados ni tokens.
 *
 * Uso: node scripts/br-probe11.mjs   # escribe .probe/br-probe11.md
 */

import fs from 'node:fs';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { UA } = require('../lib/extractors');

const BASE = 'https://animesdigital.org';
const HEADERS = { 'User-Agent': UA, Accept: 'text/html,*/*;q=0.8', 'Accept-Language': 'pt-BR,pt;q=0.9', Referer: `${BASE}/` };
const TIMEOUT = 20_000;
const BUSQUEDAS = ['one piece', 'naruto shippuden', 'dragon ball super', 'black clover', 'boruto'];

let requests = 0;
async function get(url, headers = {}) {
  requests += 1;
  try {
    const res = await fetch(url, { redirect: 'follow', signal: AbortSignal.timeout(TIMEOUT), headers: { ...HEADERS, ...headers } });
    return { status: res.status, type: (res.headers.get('content-type') || '').split(';')[0], text: await res.text() };
  } catch (err) {
    return { status: 0, type: '', text: '', error: err?.cause?.code || err?.name || String(err).slice(0, 30) };
  }
}

const rows = [];
function row(step, result) {
  rows.push({ step, ...result });
  console.log(`| ${step} | ${result.state} | ${result.detail || '—'} |`);
}
const clean = (text, n) => String(text || '').replace(/\s+/g, ' ').trim().slice(0, n);
const unescape = (text) => String(text || '').replace(/\\\//g, '/');

/** Fichas que devuelve el buscador, con su ruta (`/anime/a/` o `/desenho/d/`). */
async function fichas(query) {
  const res = await get(`${BASE}/?s=${encodeURIComponent(query)}`);
  const html = unescape(res.text);
  const found = [...html.matchAll(/href=["']https?:\/\/animesdigital\.org\/(anime\/a|desenho\/d)\/([a-z0-9-]+)["'][^>]*(?:title|alt)="([^"]*)"/gi)]
    .map((m) => ({ kind: m[1].startsWith('desenho') ? 'desenho' : 'anime', slug: m[2], label: clean(m[3], 60) }));
  const unique = new Map(found.map((entry) => [`${entry.kind}/${entry.slug}`, entry]));
  return { status: res.status, list: [...unique.values()] };
}

/** Capítulos con enlace de una ficha: número declarado y ruta. */
function episodesOf(html) {
  const text = unescape(html);
  const out = [];
  const re = /<div[^>]+class="[^"]*\bitem_ep\b[^"]*"[^>]*>([\s\S]*?)(?=<div[^>]+class="[^"]*\bitem_ep\b|$)/g;
  for (const block of text.matchAll(re)) {
    const chunk = block[1];
    const href = /href=["']([^"']*\/video\/a\/[^"']+)["']/i.exec(chunk)?.[1];
    if (!href) continue;
    const label = /(?:alt|title)="([^"]*Epis[óo]dio[^"]*)"/i.exec(chunk)?.[1] || clean(chunk.replace(/<[^>]+>/g, ' '), 70);
    const number = Number(/Epis[óo]dio\s+(\d{1,4})/i.exec(label || '')?.[1] || NaN);
    out.push({ number: Number.isFinite(number) ? number : null, path: (() => { try { return new URL(href, BASE).pathname; } catch { return href; } })(), label: clean(label, 60) });
  }
  return out;
}

async function main() {
  const started = Date.now();

  for (const query of BUSQUEDAS) {
    const found = await fichas(query);
    if (found.status !== 200) {
      row(`busca «${query}»`, { state: `HTTP ${found.status}`, detail: '—' });
      continue;
    }
    const dubbed = found.list.filter((entry) => /dublado/i.test(`${entry.slug} ${entry.label}`));
    row(`busca «${query}»`, {
      state: `fichas=${found.list.length}`,
      detail: `dobladas=${dubbed.length} · ${found.list.slice(0, 5).map((e) => `${e.kind}/${e.slug}`).join(', ') || '—'}`,
    });

    // Se abre la ficha doblada con más pinta de serie larga (la primera).
    const target = dubbed[0] || found.list[0];
    if (!target) continue;
    const ficha = await get(`${BASE}/${target.kind === 'desenho' ? 'desenho/d' : 'anime/a'}/${target.slug}`);
    if (ficha.status !== 200) {
      row(`ficha ${target.slug}`, { state: `HTTP ${ficha.status || ficha.error}`, detail: clean(ficha.text, 50) });
      continue;
    }
    const episodes = episodesOf(ficha.text);
    const numbers = episodes.map((entry) => entry.number).filter((n) => n !== null);
    const title = /<title>([\s\S]*?)<\/title>/i.exec(ficha.text)?.[1]?.trim() || '—';
    row(`ficha ${target.slug}`, {
      state: 'OK',
      detail: `título=${clean(title, 50)} · con enlace=${episodes.length} · numerados=${numbers.length} · rango=${numbers.length ? `${Math.min(...numbers)}-${Math.max(...numbers)}` : '—'}`,
    });
    // ¿Hay algún control para cargar más, o pestañas por audio?
    const html = unescape(ficha.text);
    const controls = [...new Set([
      ...[...html.matchAll(/<button[^>]*>([\s\S]{0,40}?)<\/button>/gi)].map((m) => `button:«${clean(m[1].replace(/<[^>]+>/g, ''), 24)}»`),
      ...[...html.matchAll(/\b(data-page|data-paged|data-tab|data-load|data-total|data-max)=["']([^"']{1,24})["']/gi)].map((m) => `${m[1]}=${m[2]}`),
      ...(/carregar|ver mais|load more|mostrar todos/i.test(html) ? ['texto:carregar/ver-mais'] : []),
    ])];
    row(`ficha ${target.slug} · controles`, { state: controls.length ? 'encontrados' : 'ninguno', detail: controls.slice(0, 10).join(' · ') || '—' });
    // Pestañas de audio: el sitio separa «dublado» y «legendado» por ficha.
    const tabs = [...html.matchAll(/<[^>]+data-tab=["']([^"']{1,24})["'][^>]*>([\s\S]{0,50}?)</gi)].map((m) => `${m[1]}:«${clean(m[2].replace(/<[^>]+>/g, ''), 20)}»`);
    row(`ficha ${target.slug} · pestañas`, { state: tabs.length ? 'sí' : 'no', detail: [...new Set(tabs)].slice(0, 6).join(' · ') || '—' });
    row(`ficha ${target.slug} · muestra`, {
      state: 'crudo',
      detail: episodes.slice(0, 2).concat(episodes.slice(-2)).map((entry) => `#${entry.number} ${entry.path}`).join(' · ') || '—',
    });
  }

  fs.mkdirSync('.probe', { recursive: true });
  const md = [
    '# AnimesDigital, undécima tanda: ¿lista todos los capítulos?',
    '',
    `Medido desde el runner el ${new Date().toISOString()} en ${((Date.now() - started) / 1000).toFixed(1)} s con ${requests} peticiones.`,
    'Si el rango de una serie larga llega hasta su último capítulo, la ficha los lista todos y el adaptador puede escribirse sin paginación.',
    '',
    '| Paso | Resultado | Detalle |',
    '|---|---|---|',
  ];
  for (const r of rows) md.push(`| ${r.step} | ${r.state} | ${r.detail || '—'} |`);
  md.push('', 'No se imprimen enlaces de vídeo firmados ni tokens.');
  fs.writeFileSync('.probe/br-probe11.md', `${md.join('\n')}\n`);
  console.log(`\n${md.slice(4).join('\n')}`);
}

main().catch((err) => { console.error(err); process.exit(1); });
