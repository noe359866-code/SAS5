#!/usr/bin/env node
/**
 * Sonda de candidatas brasileñas (PT-BR), décima tanda: cómo se pide un capítulo
 * concreto en AnimesDigital.
 *
 * La novena (`.probe/br-probe9.md`) resolvió la numeración: cada
 * `div.item_ep a[href*="/video/a/"]` lleva el número en el `alt`/`title` de su
 * miniatura («Assistir Chainsaw Man Dublado Episódio 12») y en el texto visible.
 * Queda el problema de fondo: **la ficha solo publica los doce más recientes en
 * el HTML** y el resto se carga por AJAX («Carregando…»), así que un capítulo
 * antiguo de una serie larga no se puede pedir sin saber cómo se pagina.
 *
 * Dos caminos posibles, y esta tanda prueba los dos:
 *   1. la REST de WordPress, que sí responde y sin bloqueo: `/wp-json/wp/v2/posts`
 *      lista los capítulos como entradas («Dragon Ball Super: Beerus Episódio
 *      08»), así que `?search=` podría dar el enlace del capítulo directamente;
 *   2. el AJAX del tema: se vuelca el JavaScript de la ficha alrededor de
 *      `admin-ajax.php` para leer la `action` y los parámetros con los que pide
 *      la página siguiente.
 *
 * Se prueba con una serie corta (12 capítulos, todos en el HTML) y con una larga
 * (Naruto Shippuden, ~500), que es donde la paginación decide si la fuente sirve.
 *
 * No se imprimen enlaces de vídeo firmados ni tokens.
 *
 * Uso: node scripts/br-probe10.mjs   # escribe .probe/br-probe10.md
 */

import fs from 'node:fs';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { UA } = require('../lib/extractors');

const BASE = 'https://animesdigital.org';
const HEADERS = { 'User-Agent': UA, Accept: 'text/html,application/json;q=0.9,*/*;q=0.8', 'Accept-Language': 'pt-BR,pt;q=0.9', Referer: `${BASE}/` };
const TIMEOUT = 15_000;

/** Una serie corta (todo cabe en el HTML) y una larga (paginación obligatoria). */
const FICHAS = [
  { slug: 'chainsaw-man-dublado', obra: 'Chainsaw Man', capitulos: 12 },
  { slug: 'naruto-shippuden-dublado', obra: 'Naruto Shippuden', capitulos: 100 },
];

let requests = 0;
async function get(url, options = {}) {
  requests += 1;
  const started = Date.now();
  try {
    const res = await fetch(url, {
      method: options.method || 'GET',
      ...(options.body ? { body: options.body } : {}),
      redirect: 'follow',
      signal: AbortSignal.timeout(TIMEOUT),
      headers: { ...HEADERS, ...(options.headers || {}) },
    });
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

/** Ventana de texto alrededor de la n-ésima aparición. */
function windowAround(html, needle, index = 0, before = 60, after = 260) {
  const text = String(html || '');
  let from = 0;
  let seen = 0;
  for (;;) {
    const at = text.indexOf(needle, from);
    if (at === -1) return '—';
    if (seen === index) return clean(text.slice(Math.max(0, at - before), at + after), before + after);
    seen += 1;
    from = at + needle.length;
  }
}

/** Episodios de la ficha: enlace + número declarado en la miniatura. */
function episodesOf(html) {
  const text = String(html || '').replace(/\\\//g, '/');
  const out = [];
  const re = /<div[^>]+class="[^"]*\bitem_ep\b[^"]*"[^>]*>([\s\S]*?)(?=<div[^>]+class="[^"]*\bitem_ep\b|$)/g;
  for (const block of text.matchAll(re)) {
    const chunk = block[1];
    const href = /href=["']([^"']*\/video\/a\/[^"']+)["']/i.exec(chunk)?.[1];
    if (!href) continue; // la plantilla «Carregando…» del final no lleva enlace
    const label = /(?:alt|title)="([^"]*Epis[óo]dio[^"]*)"/i.exec(chunk)?.[1]
      || clean(chunk.replace(/<[^>]+>/g, ' '), 60);
    const number = Number(/Epis[óo]dio\s+(\d{1,4})/i.exec(label || '')?.[1] || NaN);
    out.push({ href, label: clean(label, 60), number: Number.isFinite(number) ? number : null });
  }
  return out;
}

async function main() {
  const started = Date.now();

  for (const ficha of FICHAS) {
    const page = await get(`${BASE}/anime/a/${ficha.slug}`);
    if (page.status !== 200) {
      row(`ficha ${ficha.slug}`, { state: `HTTP ${page.status || page.error}`, detail: clean(page.text, 60) });
      continue;
    }
    const html = page.text;
    const episodes = episodesOf(html);
    const numbers = episodes.map((entry) => entry.number).filter((n) => n !== null);
    row(`ficha ${ficha.slug}`, {
      state: 'OK',
      detail: `${html.length}B · episodios con enlace=${episodes.length} · numerados=${numbers.length} · primero=${numbers[0] ?? '?'} · último=${numbers[numbers.length - 1] ?? '?'} · obra=${ficha.obra} (~${ficha.capitulos} cap.)`,
    });
    row(`ficha ${ficha.slug} · muestra`, {
      state: 'crudo',
      detail: episodes.slice(0, 3).map((entry) => `#${entry.number} → ${clean(new URL(entry.href, BASE).pathname, 28)}`).join(' · ') || '—',
    });

    // ── Camino 2: el AJAX del tema ──
    row(`ficha ${ficha.slug} · admin-ajax`, {
      state: /admin-ajax\.php/.test(html) ? 'presente' : 'ausente',
      detail: windowAround(html, 'admin-ajax.php', 0, 80, 240),
    });
    const actions = [...new Set([...html.matchAll(/action["']?\s*[:=]\s*["']([a-z0-9_-]{3,40})["']/gi)].map((m) => m[1]))];
    row(`ficha ${ficha.slug} · actions`, { state: actions.length ? 'encontradas' : 'ninguna', detail: actions.slice(0, 12).join(' · ') || '—' });
    row(`ficha ${ficha.slug} · paginación JS`, {
      state: 'crudo',
      detail: windowAround(html, 'page', 0, 60, 200) === '—' ? '—' : [...new Set([...html.matchAll(/\b(load[_-]?more|next[_-]?page|pagina|paged|page_number|max_num_pages)\b/gi)].map((m) => m[1]))].join(' · ') || 'sin marcadores de paginación',
    });
    // ¿El tema declara cuántas páginas tiene la lista de episodios?
    row(`ficha ${ficha.slug} · totales declarados`, {
      state: 'crudo',
      detail: [...new Set([...html.matchAll(/(?:total|count|max)["']?\s*[:=]\s*(\d{1,5})/gi)].map((m) => `total=${m[1]}`))].slice(0, 6).join(' · ')
        || clean([...html.matchAll(/<div[^>]+class="[^"]*(?:episod|lista)[^"]*"[^>]*>/gi)].map((m) => m[0]).join(' '), 120),
    });

    // ── Camino 1: la REST de WordPress ──
    const query = `${ficha.obra} Dublado Episódio`;
    const rest = await get(`${BASE}/wp-json/wp/v2/posts?search=${encodeURIComponent(query)}&per_page=8&_fields=id,slug,title,link`, { headers: { Accept: 'application/json' } });
    let items = null;
    try { items = JSON.parse(rest.text); } catch { /* no es JSON */ }
    row(`REST · posts?search=${clean(query, 34)}`, {
      state: rest.status === 200 && Array.isArray(items) ? `OK (${items.length})` : `HTTP ${rest.status || rest.error}`,
      detail: Array.isArray(items) && items.length
        ? items.slice(0, 5).map((item) => `#${item.id} ${clean(item.title?.rendered || item.slug, 40)} → ${clean(new URL(item.link).pathname, 26)}`).join(' · ')
        : clean(rest.text, 80),
    });
    // El capítulo concreto que pediría Stremio, buscado por su número.
    const wanted = ficha.capitulos > 12 ? 100 : 1;
    const one = await get(`${BASE}/wp-json/wp/v2/posts?search=${encodeURIComponent(`${ficha.obra} Dublado Episódio ${String(wanted).padStart(2, '0')}`)}&per_page=5&_fields=id,slug,title,link`, { headers: { Accept: 'application/json' } });
    let oneItems = null;
    try { oneItems = JSON.parse(one.text); } catch { /* no es JSON */ }
    row(`REST · episodio ${wanted}`, {
      state: one.status === 200 && Array.isArray(oneItems) ? `OK (${oneItems.length})` : `HTTP ${one.status || one.error}`,
      detail: Array.isArray(oneItems) && oneItems.length
        ? oneItems.map((item) => `${clean(item.title?.rendered || item.slug, 44)} → ${clean(new URL(item.link).pathname, 26)}`).join(' · ')
        : clean(one.text, 80),
    });
    // ¿La entrada REST trae el visor dentro (content renderizado)?
    if (Array.isArray(oneItems) && oneItems[0]?.id) {
      const full = await get(`${BASE}/wp-json/wp/v2/posts/${oneItems[0].id}?_fields=id,slug,link,content`, { headers: { Accept: 'application/json' } });
      let detail = null;
      try { detail = JSON.parse(full.text); } catch { /* no es JSON */ }
      const body = String(detail?.content?.rendered || '');
      row('REST · content de la entrada', {
        state: full.status === 200 ? 'OK' : `HTTP ${full.status || full.error}`,
        detail: `${body.length}B · iframe=${(body.match(/<iframe/gi) || []).length} · anivideo=${/anivideo\.net/i.test(body)} · data-id=${/data-id=/.test(body)}`,
      });
      if (body) row('REST · content crudo', { state: 'crudo', detail: `\`${clean(body.replace(/<[^>]+>/g, ' '), 200)}\`` });
    }
  }

  // ── ¿La REST permite filtrar por el slug de la obra? ──
  const bySlug = await get(`${BASE}/wp-json/wp/v2/posts?slug=chainsaw-man-dublado-episodio-01&_fields=id,slug,link`, { headers: { Accept: 'application/json' } });
  let slugItems = null;
  try { slugItems = JSON.parse(bySlug.text); } catch { /* no es JSON */ }
  row('REST · por slug exacto', {
    state: bySlug.status === 200 ? `OK (${Array.isArray(slugItems) ? slugItems.length : '?'})` : `HTTP ${bySlug.status || bySlug.error}`,
    detail: Array.isArray(slugItems) && slugItems.length ? `${slugItems[0].id} → ${clean(new URL(slugItems[0].link).pathname, 40)}` : clean(bySlug.text, 80),
  });

  fs.mkdirSync('.probe', { recursive: true });
  const md = [
    '# AnimesDigital, décima tanda: cómo se pide un capítulo',
    '',
    `Medido desde el runner el ${new Date().toISOString()} en ${((Date.now() - started) / 1000).toFixed(1)} s con ${requests} peticiones.`,
    'La ficha solo publica los doce capítulos más recientes; el resto se carga por AJAX. Se prueban los dos caminos: la REST de WordPress y el AJAX del tema.',
    '',
    '| Paso | Resultado | Detalle |',
    '|---|---|---|',
  ];
  for (const r of rows) md.push(`| ${r.step} | ${r.state} | ${r.detail || '—'} |`);
  md.push('', 'No se imprimen enlaces de vídeo firmados ni tokens.');
  fs.writeFileSync('.probe/br-probe10.md', `${md.join('\n')}\n`);
  console.log(`\n${md.slice(4).join('\n')}`);
}

main().catch((err) => { console.error(err); process.exit(1); });
