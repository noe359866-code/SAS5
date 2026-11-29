#!/usr/bin/env node
/**
 * Sonda de candidatas brasileñas (PT-BR), séptima tanda: alcance y estructura.
 *
 * Las tandas 4-6 (`.probe/br-probe{4,5,6}.md`) resolvieron dos cadenas de punta
 * a punta. Antes de escribirlas como adaptadores faltan dos cosas:
 *
 *   1. **Alcance.** Un proveedor PT-BR solo vale si cubre lo que se le va a
 *      pedir. Se recorren títulos populares de cine, series y anime por TMDB en
 *      Pomfy, y por búsqueda en AnimesDigital, y se anota cuántos responden.
 *   2. **Estructura.** AnimesDigital es HTML y el adaptador necesita saber cómo
 *      se llama la ficha, cómo se numera cada episodio y dónde declara el audio
 *      («dublado»/«legendado»): se vuelcan los elementos reales (recortados),
 *      no una interpretación.
 *
 * No se imprimen enlaces de vídeo firmados, tokens, códigos ni soluciones de la
 * prueba de trabajo; de Pomfy solo se anota si hay fuente y qué declara.
 *
 * Uso: node scripts/br-probe7.mjs   # escribe .probe/br-probe7.md
 */

import fs from 'node:fs';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { UA } = require('../lib/extractors');

const HEADERS = { 'User-Agent': UA, Accept: 'text/html,application/json;q=0.9,*/*;q=0.8', 'Accept-Language': 'pt-BR,pt;q=0.9' };
const TIMEOUT = 15_000;
const POMFY = 'https://pomfy.my';
const ANIMES = 'https://animesdigital.org';

/** Controles: obras que un usuario brasileño pediría primero. */
const POMFY_MOVIES = [
  { tmdb: 603, label: 'Matrix' },
  { tmdb: 27205, label: 'El origen' },
  { tmdb: 550, label: 'El club de la pelea' },
  { tmdb: 155, label: 'Batman: el caballero de la noche' },
  { tmdb: 496243, label: 'Parásitos' },
  { tmdb: 945961, label: 'Alien: Romulus' },
  { tmdb: 1022789, label: 'Intensa-Mente 2' },
  { tmdb: 1203329, label: 'Intensa-Mente (orig.)' },
  { tmdb: 346698, label: 'Barbie' },
  { tmdb: 912649, label: 'Venom: el último baile' },
];
const POMFY_SERIES = [
  { tmdb: 1396, label: 'Breaking Bad', season: 1, episode: 1 },
  { tmdb: 66732, label: 'Stranger Things', season: 1, episode: 1 },
  { tmdb: 1399, label: 'Juego de tronos', season: 1, episode: 1 },
  { tmdb: 94997, label: 'La casa del dragón', season: 1, episode: 1 },
  { tmdb: 71912, label: 'The Witcher', season: 1, episode: 1 },
  { tmdb: 84773, label: 'Los anillos de poder', season: 1, episode: 1 },
  { tmdb: 60625, label: 'Rick y Morty', season: 1, episode: 1 },
  { tmdb: 20, label: 'Naruto (anime)', season: 1, episode: 1 },
  { tmdb: 31911, label: 'Naruto Shippuden', season: 1, episode: 1 },
  { tmdb: 1429, label: 'Ataque a los titanes', season: 1, episode: 1 },
];
const ANIME_TITLES = [
  'naruto', 'naruto shippuden', 'one piece', 'dragon ball', 'jujutsu kaisen',
  'demon slayer', 'boruto', 'black clover', 'my hero academia', 'chainsaw man',
];

const counter = new Map();
const tick = (site) => counter.set(site, (counter.get(site) || 0) + 1);

async function ask(site, url, { headers = {}, maxBytes = 512 * 1024 } = {}) {
  tick(site);
  const started = Date.now();
  try {
    const res = await fetch(url, { redirect: 'follow', signal: AbortSignal.timeout(TIMEOUT), headers: { ...HEADERS, ...headers } });
    const text = (await res.text()).slice(0, maxBytes);
    return { status: res.status, type: (res.headers.get('content-type') || '').split(';')[0], text, ms: Date.now() - started, url: res.url || url };
  } catch (err) {
    return { status: 0, type: '', text: '', ms: Date.now() - started, url, error: err?.cause?.code || err?.name || String(err).slice(0, 30) };
  }
}

const short = (text, n = 60) => String(text || '').replace(/\s+/g, ' ').trim().slice(0, n);
const rows = [];
function row(site, step, result) {
  rows.push({ site, step, ...result });
  console.log(`| ${site} | ${step} | ${result.http ?? '—'} | ${result.state} | ${result.detail || '—'} |`);
}

/** HTML de una etiqueta, recortado y sin saltos: dice la forma del selector. */
function outerOf(html, pattern, index = 0, limit = 220) {
  const found = [...String(html || '').matchAll(pattern)];
  const piece = found[index]?.[0] || '';
  return piece ? short(piece.replace(/\s+/g, ' '), limit) : '—';
}

/* ------------------------------------------------------------------ *
 * 1. Alcance de Pomfy (solo «¿hay fuente y qué declara?»)
 * ------------------------------------------------------------------ */

async function pomfyCatalog() {
  const site = 'pomfy';
  const ask = async (label, query) => {
    const res = await fetch(`${POMFY}/api/watch-sources?${query}`, {
      redirect: 'follow', signal: AbortSignal.timeout(TIMEOUT),
      headers: { ...HEADERS, Accept: 'application/json' },
    }).then(async (r) => ({ status: r.status, text: await r.text() })).catch((err) => ({ status: 0, text: '', error: err?.cause?.code || err?.name }));
    tick(site);
    let payload = null;
    try { payload = JSON.parse(res.text); } catch { /* no es JSON */ }
    const list = payload?.sources || [];
    const kinds = [...new Set(list.map((entry) => entry?.kind).filter(Boolean))];
    const labels = [...new Set(list.map((entry) => entry?.label).filter(Boolean))];
    row(site, label, {
      http: res.status || '—',
      state: list.length ? 'con-fuente' : 'sin-fuente',
      detail: list.length
        ? `fuentes=${list.length} · kind=${kinds.join('/') || '?'} · etiqueta=${labels.join('/') || '?'}`
        : short(res.text || res.error, 40),
    });
    return list.length;
  };

  let movies = 0;
  for (const control of POMFY_MOVIES) movies += await ask(`película · ${control.label}`, `id=${control.tmdb}&tipo=filme`);
  row(site, 'ALCANCE películas', { state: `${movies} de ${POMFY_MOVIES.length}`, detail: POMFY_MOVIES.map((c) => c.label).join(', ') });

  let series = 0;
  for (const control of POMFY_SERIES) series += await ask(`serie · ${control.label}`, `id=${control.tmdb}&tipo=serie&temporada=${control.season}&episodio=${control.episode}`);
  row(site, 'ALCANCE series/anime', { state: `${series} de ${POMFY_SERIES.length}`, detail: 'incluye tres animes por TMDB' });

  // ¿Anuncia el catálogo que no cubre, o el 404 depende del episodio?
  const detalle = await fetch(`${POMFY}/api/watch-sources?id=603&tipo=filme`, {
    headers: { ...HEADERS, Accept: 'application/json' }, signal: AbortSignal.timeout(TIMEOUT),
  }).then((r) => r.json()).catch(() => null);
  tick(site);
  if (detalle) row(site, 'forma de la respuesta', { state: 'campos', detail: short(JSON.stringify(Object.keys(detalle)), 120) });
}

/* ------------------------------------------------------------------ *
 * 2. Estructura y alcance de AnimesDigital
 * ------------------------------------------------------------------ */

async function animesDigitalStructure() {
  const site = 'animesdigital';
  const search = await ask(site, `${ANIMES}/?s=naruto+shippuden`, { headers: { Referer: `${ANIMES}/` } });
  const html = search.text.replace(/\\\//g, '/');
  row(site, 'buscador', { http: search.status || '—', state: search.status === 200 ? 'OK' : short(search.text || search.error, 40), detail: `${(search.text.match(/<a /g) || []).length} enlaces · ${search.type}` });
  row(site, 'ficha · enlace', { state: 'crudo', detail: outerOf(html, /<a[^>]+href=["'][^"']*\/(?:anime\/a|desenho\/d)\/[a-z0-9-]+["'][^>]*>[\s\S]{0,160}?<\/a>/gi) });
  const slugs = [...new Set([...html.matchAll(/href=["']https?:\/\/animesdigital\.org\/(?:anime\/a|desenho\/d)\/([a-z0-9-]+)["']/gi)].map((m) => m[1]))];
  row(site, 'ficha · slugs', { state: `encontrados=${slugs.length}`, detail: slugs.slice(0, 6).join(', ') || '—' });

  const dubbed = slugs.find((slug) => /dublado/.test(slug)) || slugs[0];
  if (!dubbed) return;
  const kind = /desenho/.test(html) ? 'a/d' : 'a';
  const ficha = await ask(site, `${ANIMES}/anime/a/${dubbed}`, { headers: { Referer: `${ANIMES}/` } });
  const page = ficha.text.replace(/\\\//g, '/');
  row(site, `ficha ${kind} · ${dubbed}`, { http: ficha.status || '—', state: ficha.status === 200 ? 'OK' : 'rechazada', detail: `${page.length}B · dublado=${/dublado/i.test(page)} · legendado=${/legendado/i.test(page)}` });
  row(site, 'ficha · título', { state: 'crudo', detail: outerOf(page, /<h1[^>]*>[\s\S]{0,140}?<\/h1>|<title>[\s\S]{0,140}?<\/title>|<meta[^>]+property=["']og:title["'][^>]*>/gi, 0, 200) });
  row(site, 'ficha · og:title', { state: 'crudo', detail: outerOf(page, /<meta[^>]+property=["']og:title["'][^>]*>/gi, 0, 200) });
  row(site, 'ficha · audio declarado', { state: 'crudo', detail: outerOf(page, /<[^>]*class=["'][^"']*(?:audio|idioma|tipo|badge)[^"']*["'][^>]*>[\s\S]{0,80}?<\/[^>]*>/gi, 0, 200) });

  const episodes = [...page.matchAll(/<a[^>]+href=["']https?:\/\/animesdigital\.org\/video\/a\/(\d+)\/?["'][^>]*>([\s\S]{0,120}?)<\/a>/gi)];
  row(site, 'ficha · episodios', { state: `enlaces=${episodes.length}`, detail: episodes.length ? `primero=${episodes[0][1]} · texto=${short(episodes[0][2], 50)}` : 'ninguno' });
  row(site, 'ficha · episodio crudo', { state: 'crudo', detail: outerOf(page, /<a[^>]+href=["'][^"']*\/video\/a\/\d+\/?["'][^>]*>[\s\S]{0,160}?<\/a>/gi, 0, 240) });
  // ¿La ficha trae todos los episodios o hay paginación?
  const pagination = [...page.matchAll(/href=["']([^"']*(?:pagina|page|\/ep)[^"']*)["']/gi)].map((m) => m[1]);
  row(site, 'ficha · paginación', { state: pagination.length ? 'sí' : 'no', detail: [...new Set(pagination)].slice(0, 4).join(' · ') || '—' });
  // ¿El número del episodio está en el texto del enlace o en un atributo?
  const numbers = episodes.map((m) => Number((m[2].match(/(\d+)/) || [, NaN])[1])).filter((n) => Number.isFinite(n));
  row(site, 'ficha · numeración', { state: numbers.length ? `en el texto=${numbers.length}` : 'sin número en el texto', detail: numbers.length ? `muestra: ${numbers.slice(0, 8).join(',')}` : 'el orden del listado es la numeración' });

  if (!episodes.length) return;
  const wanted = 8;
  const pick = episodes.find((m) => Number((m[2].match(/(\d+)/) || [, NaN])[1]) === wanted) || episodes[Math.min(wanted - 1, episodes.length - 1)];
  const epUrl = `${ANIMES}/video/a/${pick[1]}/`;
  const ep = await ask(site, epUrl, { headers: { Referer: `${ANIMES}/anime/a/${dubbed}` } });
  const epPage = ep.text.replace(/\\\//g, '/');
  row(site, `episodio ${pick[1]}`, { http: ep.status || '—', state: ep.status === 200 ? 'OK' : 'rechazada', detail: `${epPage.length}B · iframes=${(epPage.match(/<iframe/gi) || []).length}` });
  row(site, 'episodio · iframe crudo', { state: 'crudo', detail: outerOf(epPage, /<iframe[^>]*>/gi, 0, 240) });
  row(site, 'episodio · audio en la página', { state: 'crudo', detail: outerOf(epPage, /<[^>]*class=["'][^"']*(?:server|idioma|audio)[^"']*["'][^>]*>[\s\S]{0,100}?<\/[^>]*>/gi, 0, 200) });

  const cdn = [...epPage.matchAll(/<iframe[^>]+src=["']([^"']+)["']/gi)].map((m) => m[1])
    .map((f) => { try { return new URL(f, epUrl).href; } catch { return null; } }).filter(Boolean)
    .find((u) => /anivideo\.net/i.test(u));
  if (!cdn) return;
  const player = await ask(site, cdn, { headers: { Referer: epUrl, 'Sec-Fetch-Dest': 'iframe', 'Sec-Fetch-Site': 'cross-site' } });
  const playerText = player.text.replace(/\\\//g, '/');
  const playlist = [...playerText.matchAll(/\bfile\s*:\s*"([^"]+)"/gi)].map((m) => m[1]).find((f) => /^https:\/\//.test(f))
    || [...playerText.matchAll(/https?:\/\/[^\s"'<]+?\.m3u8[^\s"'<]*/gi)].map((m) => m[0])[0] || '';
  const pathShape = playlist ? new URL(playlist).pathname.split('/').map((p) => (/^[A-Za-z0-9_.-]{7,}$/.test(p) ? '*' : p)).join('/') : '—';
  row(site, 'visor', { http: player.status || '—', state: playlist ? 'con-lista' : 'sin-lista', detail: `ruta=${pathShape} · m3u8=${/\.m3u8/i.test(playlist) ? 'sí' : 'no'}` });
}

/** Alcance del buscador de AnimesDigital con títulos de anime populares. */
async function animesDigitalReach() {
  const site = 'animesdigital';
  let found = 0;
  for (const title of ANIME_TITLES) {
    const res = await ask(site, `${ANIMES}/?s=${encodeURIComponent(title)}`, { headers: { Referer: `${ANIMES}/` }, maxBytes: 256 * 1024 });
    const html = res.text.replace(/\\\//g, '/');
    const slugs = [...new Set([...html.matchAll(/href=["']https?:\/\/animesdigital\.org\/(?:anime\/a|desenho\/d)\/([a-z0-9-]+)["']/gi)].map((m) => m[1]))];
    const dub = slugs.filter((s) => /dublado/.test(s));
    if (slugs.length) found += 1;
    row(site, `alcance · ${title}`, { http: res.status || '—', state: slugs.length ? 'con-fichas' : 'sin-fichas', detail: `fichas=${slugs.length} · dobladas=${dub.length}${slugs[0] ? ` · p.ej. ${slugs[0]}` : ''}` });
  }
  row(site, 'ALCANCE buscador', { state: `${found} de ${ANIME_TITLES.length}`, detail: 'títulos de anime populares' });
}

/* ------------------------------------------------------------------ *
 * Ejecución
 * ------------------------------------------------------------------ */

async function main() {
  const started = Date.now();
  try { await pomfyCatalog(); } catch (err) { row('pomfy', 'alcance', { state: 'error', detail: short(String(err?.message || err), 60) }); }
  try { await animesDigitalStructure(); } catch (err) { row('animesdigital', 'estructura', { state: 'error', detail: short(String(err?.message || err), 60) }); }
  try { await animesDigitalReach(); } catch (err) { row('animesdigital', 'alcance', { state: 'error', detail: short(String(err?.message || err), 60) }); }

  fs.mkdirSync('.probe', { recursive: true });
  const md = [
    '# Candidatas PT-BR, séptima tanda: alcance y estructura',
    '',
    `Medido desde el runner el ${new Date().toISOString()} en ${((Date.now() - started) / 1000).toFixed(1)} s.`,
    'Las filas «crudo» vuelcan el elemento real (recortado) para escribir los selectores del adaptador.',
    '',
    '| Fuente | Paso | HTTP | Resultado | Detalle |',
    '|---|---|---|---|---|',
  ];
  for (const r of rows) md.push(`| ${r.site} | ${r.step} | ${r.http ?? '—'} | ${r.state} | ${r.detail || '—'} |`);
  md.push('', '## Peticiones por fuente', '', '| Fuente | Peticiones |', '|---|---|');
  for (const [site, count] of [...counter.entries()].sort((a, b) => b[1] - a[1])) md.push(`| ${site} | ${count} |`);
  md.push('', 'No se imprimen enlaces de vídeo firmados, tokens, códigos ni soluciones de la prueba de trabajo.');
  fs.writeFileSync('.probe/br-probe7.md', `${md.join('\n')}\n`);
  console.log(`\n${md.slice(5).join('\n')}`);
}

main().catch((err) => { console.error(err); process.exit(1); });
