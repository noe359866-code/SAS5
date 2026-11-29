#!/usr/bin/env node
/**
 * Sonda de candidatas brasileñas (PT-BR), sexta tanda: forma exacta del medio.
 *
 * La quinta tanda (`.probe/br-probe5.md`) ya resolvió Pomfy desde otra red y su
 * CDN sirvió el maestro y el primer trozo **sin `Referer`**: es integrable.
 * AnimesDigital sirve los dos solo con el `Referer` del visor, que el addon ya
 * sabe pedir (`behaviorHints.proxyHeaders` sale de `hit.playbackOrigin`).
 *
 * Para escribir los adaptadores faltan dos datos de forma, y ninguno depende de
 * la red:
 *   1. la **ruta** del medio —el filtro `lib/directMedia.js` solo acepta
 *      extensiones y patrones conocidos, y `spinoffAddon` descarta cualquier
 *      enlace que no lo pase, así que hay que ver si el CDN usa `.m3u8` o un
 *      token sin extensión;
 *   2. los **campos** del registro sellado de Pomfy —cuántas fuentes trae, qué
 *      dicen `label`/`quality`/`height`/`mime_type`, si el audio va por fuente
 *      o solo en el maestro, y si hay `tracks` de subtítulos.
 *
 * Se imprimen rutas con los tramos largos enmascarados (`/stream/nombre·`) y nunca
 * hosts completos de CDN firmados, tokens, códigos ni soluciones.
 *
 * Uso: node scripts/br-probe6.mjs   # escribe .probe/br-probe6.md
 */

import fs from 'node:fs';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { solvePow, viewerFingerprint, openPlaybackSeal, sealExpiresAt } = require('../lib/bysePow');
const { isDirectMedia } = require('../lib/directMedia');
const { UA } = require('../lib/extractors');

const HEADERS = { 'User-Agent': UA, Accept: 'application/json,text/html;q=0.9,*/*;q=0.8', 'Accept-Language': 'pt-BR,pt;q=0.9' };
const TIMEOUT = 15_000;
const POMFY = 'https://pomfy.my';
const CONTROLS = [
  { label: 'Matrix (película)', tipo: 'filme', tmdb: 603 },
  { label: 'Breaking Bad 1x01', tipo: 'serie', tmdb: 1396, season: 1, episode: 1 },
  { label: 'Stranger Things 1x01', tipo: 'serie', tmdb: 66732, season: 1, episode: 1 },
  { label: 'El Señor de los Anillos 2x01', tipo: 'serie', tmdb: 84773, season: 1, episode: 1 },
];

const counter = new Map();
const tick = (site) => counter.set(site, (counter.get(site) || 0) + 1);

async function ask(site, url, { method = 'GET', headers = {}, body } = {}) {
  tick(site);
  const started = Date.now();
  try {
    const res = await fetch(url, { method, body, redirect: 'follow', signal: AbortSignal.timeout(TIMEOUT), headers: { ...HEADERS, ...headers } });
    const type = (res.headers.get('content-type') || '').split(';')[0];
    const text = (await res.text()).slice(0, 400 * 1024);
    return { status: res.status, type, text, ms: Date.now() - started, url: res.url || url };
  } catch (err) {
    return { status: 0, type: '', text: '', ms: Date.now() - started, url, error: err?.cause?.code || err?.name || String(err).slice(0, 30) };
  }
}

const hostOf = (url) => { try { return new URL(url).hostname; } catch { return '?'; } };
/** Ruta con los tramos largos enmascarados: dice la forma sin publicar el enlace. */
function masked(url) {
  try {
    const u = new URL(url);
    const path = u.pathname.split('/').map((piece) => (/^[A-Za-z0-9_.-]{7,}$/.test(piece) ? '*' : piece)).join('/');
    const query = [...u.searchParams.keys()].slice(0, 8).join('&');
    return `${hostOf(url).split('.').slice(-2).join('.')}${path}${query ? `?${query}` : ''}`;
  } catch { return '?'; }
}
const short = (text, n = 50) => String(text || '').replace(/\s+/g, ' ').slice(0, n);

const rows = [];
function row(site, step, result) {
  rows.push({ site, step, ...result });
  console.log(`| ${site} | ${step} | ${result.http ?? '—'} | ${result.state} | ${result.detail || '—'} |`);
}

/* ------------------------------------------------------------------ *
 * Pomfy: forma del registro sellado y de su medio
 * ------------------------------------------------------------------ */

async function resolvePomfy(control) {
  const site = 'pomfy';
  const query = `id=${control.tmdb}&tipo=${control.tipo}${control.tipo === 'serie' ? `&temporada=${control.season}&episodio=${control.episode}` : ''}`;
  const watchPage = control.tipo === 'serie'
    ? `https://api.pomfy.stream/serie/${control.tmdb}/${control.season}/${control.episode}`
    : `${POMFY}/assistir/${control.tmdb}`;

  const sources = await ask(site, `${POMFY}/api/watch-sources?${query}`, { headers: { Accept: 'application/json' } });
  let payload = null;
  try { payload = JSON.parse(sources.text); } catch { /* no es JSON */ }
  const list = payload?.sources || [];
  const source = list.find((entry) => entry?.embedUrl) || null;
  if (!source) {
    row(site, control.label, { http: sources.status || '—', state: 'sin-fuentes', detail: short(sources.text || sources.error, 50) });
    return;
  }
  const origin = new URL(source.embedUrl).origin;
  const code = /^\/e\/([a-z0-9]{6,24})/i.exec(new URL(source.embedUrl).pathname)?.[1] || '';
  const embedHeaders = {
    'Content-Type': 'application/json', Accept: 'application/json',
    'X-Embed-Origin': hostOf(watchPage), 'X-Embed-Referer': watchPage, 'X-Embed-Parent': `${origin}/e/${code}`,
  };
  const api = `${origin}/api/videos/${code}/embed`;
  row(site, control.label, {
    http: sources.status || '—',
    state: 'fuentes',
    detail: `fuentes=${list.length} · campos=${Object.keys(source).join(',')} · kind=${source.kind || '?'} mode=${source.mode || '?'} label=${source.label || '?'} · cdn=${hostOf(source.embedUrl)}`,
  });

  const challenge = await ask(site, `${api}/captcha`, { method: 'POST', headers: embedHeaders, body: '{}' });
  let challengeJson = null;
  try { challengeJson = JSON.parse(challenge.text); } catch { /* no es JSON */ }
  const difficulty = Number(challengeJson?.pow_difficulty || 0);
  if (!challengeJson?.pow_nonce || difficulty <= 0) { row(site, `${control.label} · desafío`, { http: challenge.status || '—', state: 'sin-desafío', detail: short(challenge.text, 50) }); return; }
  const solved = solvePow(`${challengeJson.pow_nonce}:`, difficulty, { budgetMs: 20_000 });
  if (!solved) { row(site, `${control.label} · prueba`, { state: 'agotada', detail: `dificultad=${difficulty}` }); return; }
  row(site, `${control.label} · prueba`, { state: 'resuelta', detail: `dificultad=${difficulty} · ${solved.tries.toLocaleString('es')} intentos · ${solved.ms} ms` });

  const fingerprint = viewerFingerprint();
  const verify = await ask(site, `${api}/captcha/verify`, {
    method: 'POST', headers: embedHeaders,
    body: JSON.stringify({ pow_token: challengeJson.pow_token, solution: solved.solution, fingerprint }),
  });
  let verifyJson = null;
  try { verifyJson = JSON.parse(verify.text); } catch { /* no es JSON */ }
  if (!verifyJson?.token) { row(site, `${control.label} · verify`, { http: verify.status || '—', state: 'rechazado', detail: short(verify.text, 50) }); return; }

  const playback = await ask(site, `${api}/playback`, {
    method: 'POST', headers: { ...embedHeaders, 'X-Captcha-Token': verifyJson.token },
    body: JSON.stringify({ fingerprint }),
  });
  let playbackJson = null;
  try { playbackJson = JSON.parse(playback.text); } catch { /* no es JSON */ }
  const seal = playbackJson?.playback;
  if (!seal) { row(site, `${control.label} · sello`, { http: playback.status || '—', state: 'sin-sello', detail: short(playback.text, 50) }); return; }

  const record = await openPlaybackSeal(seal).catch(() => null);
  if (!record) { row(site, `${control.label} · sello`, { http: playback.status || '—', state: 'no-abre', detail: `versión=${seal.version} partes=${(seal.key_parts || []).length}` }); return; }

  const media = record.sources || [];
  const tracks = record.tracks || [];
  row(site, `${control.label} · sello`, {
    http: playback.status || '—',
    state: 'abierto',
    detail: `campos=${Object.keys(record).join(',')} · fuentes=${media.length} · pistas=${tracks.length} · versión=${seal.version} · caduca=${sealExpiresAt(seal) ? `${Math.max(0, Math.round((sealExpiresAt(seal) * 1000 - Date.now()) / 60000))} min` : '?'}`,
  });
  for (const entry of media.slice(0, 4)) {
    const url = entry?.url || entry?.file || entry?.src || '';
    row(site, `${control.label} · fuente`, {
      state: isDirectMedia(url) ? 'pasa-directMedia' : 'NO-pasa-directMedia',
      detail: `label=${entry?.label ?? '?'} quality=${entry?.quality ?? '?'} height=${entry?.height ?? '?'} mime=${entry?.mime_type ?? '?'} kbps=${entry?.bitrate_kbps ?? '?'} · ${masked(url)}`,
    });
  }
  for (const track of tracks.slice(0, 4)) {
    row(site, `${control.label} · pista`, { state: 'subtítulo', detail: `campos=${Object.keys(track).join(',')} · idioma=${track.language || track.lang || '?'} tipo=${track.kind || '?'}` });
  }

  const best = [...media]
    .map((entry) => ({ ...entry, url: entry?.url || entry?.file || entry?.src || '' }))
    .filter((entry) => /^https:\/\//.test(entry.url))
    .sort((a, b) => (Number(b.height) || 0) - (Number(a.height) || 0))[0];
  if (!best) return;

  const master = await ask(site, best.url, { headers: { Accept: 'application/vnd.apple.mpegurl,*/*' } });
  const head = master.text.slice(0, 8000);
  const langs = [...new Set([...head.matchAll(/LANGUAGE="([^"]+)"/g)].map((m) => m[1]))];
  const names = [...new Set([...head.matchAll(/NAME="([^"]+)"/g)].map((m) => m[1]))];
  row(site, `${control.label} · lista`, {
    http: master.status || '—',
    state: master.status === 200 && head.includes('#EXTM3U') ? 'OK' : 'rechazada',
    detail: `variantes=${(head.match(/#EXT-X-STREAM-INF/g) || []).length} · LANGUAGE=${langs.join('/') || '—'} · NAME=${names.join('/') || '—'} · referer=${master.status === 200 ? 'no hace falta' : '?'} · ${short(head, 40)}`,
  });
}

/* ------------------------------------------------------------------ *
 * AnimesDigital: forma de la lista del visor
 * ------------------------------------------------------------------ */

async function resolveAnimesDigital() {
  const site = 'animesdigital';
  const base = 'https://animesdigital.org';
  const search = await ask(site, `${base}/?s=naruto`, { headers: { Referer: `${base}/` } });
  const slugs = [...new Set([...search.text.replace(/\\\//g, '/').matchAll(/href=["']https?:\/\/animesdigital\.org\/anime\/a\/([a-z0-9-]+)["']/gi)].map((m) => m[1]))];
  const slug = slugs.find((s) => /dublado/.test(s)) || slugs[0];
  if (!slug) { row(site, 'buscador', { http: search.status || '—', state: 'sin-fichas', detail: short(search.text, 40) }); return; }

  const page = await ask(site, `${base}/anime/a/${slug}`, { headers: { Referer: `${base}/` } });
  const pageText = page.text.replace(/\\\//g, '/');
  const audio = /dublado/i.test(pageText) && /legendado/i.test(pageText) ? 'dublado+legendado' : (/dublado/i.test(pageText) ? 'dublado' : '?');
  const videos = [...new Set([...pageText.matchAll(/href=["']https?:\/\/animesdigital\.org\/video\/a\/(\d+)\/?["']/gi)].map((m) => m[1]))];
  if (!videos[0]) { row(site, 'ficha', { http: page.status || '—', state: 'sin-episodios', detail: `${slug}` }); return; }
  row(site, 'ficha', { http: page.status || '—', state: 'OK', detail: `${slug} · eps=${videos.length} · audio-en-la-página=${audio}` });

  const epUrl = `${base}/video/a/${videos[0]}/`;
  const ep = await ask(site, epUrl, { headers: { Referer: `${base}/anime/a/${slug}` } });
  const frames = [...ep.text.replace(/\\\//g, '/').matchAll(/<iframe[^>]+src=["']([^"']+)["']/gi)].map((m) => m[1])
    .map((f) => { try { return new URL(f, epUrl).href; } catch { return null; } }).filter(Boolean);
  const cdn = frames.find((u) => hostOf(u) === 'api.anivideo.net');
  if (!cdn) { row(site, 'episodio', { http: ep.status || '—', state: 'sin-visor', detail: `iframes=${frames.length}` }); return; }

  const player = await ask(site, cdn, { headers: { Referer: epUrl, 'Sec-Fetch-Dest': 'iframe', 'Sec-Fetch-Mode': 'navigate', 'Sec-Fetch-Site': 'cross-site' } });
  const playerText = player.text.replace(/\\\//g, '/');
  const playlist = [...playerText.matchAll(/\bfile\s*:\s*"([^"]+)"/gi)].map((m) => m[1]).find((f) => /^https:\/\//.test(f) && /\.m3u8($|[?#])/i.test(f))
    || [...playerText.matchAll(/https?:\/\/[^\s"'<]+?\.m3u8[^\s"'<]*/gi)].map((m) => m[0])[0] || '';
  row(site, 'visor', { http: player.status || '—', state: playlist ? 'OK' : 'sin-lista', detail: playlist ? `${masked(playlist)} · directMedia=${isDirectMedia(playlist) ? 'sí' : 'NO'}` : short(player.text, 40) });
  if (!playlist) return;

  const list = await ask(site, playlist, { headers: { Referer: 'https://api.anivideo.net/', Origin: 'https://api.anivideo.net', Accept: 'application/vnd.apple.mpegurl,*/*' } });
  const head = list.text.slice(0, 8000);
  row(site, 'lista', {
    http: list.status || '—',
    state: list.status === 200 && head.includes('#EXTM3U') ? 'OK' : 'rechazada',
    detail: `variantes=${(head.match(/#EXT-X-STREAM-INF/g) || []).length} · segmentos=${(head.match(/#EXTINF/g) || []).length} · caduca=${/#EXT-X-KEY|EXPIRES|token=/i.test(head) ? 'sí (firma)' : 'no declarada'} · ${short(head, 60)}`,
  });
}

/* ------------------------------------------------------------------ *
 * Ejecución
 * ------------------------------------------------------------------ */

async function main() {
  const started = Date.now();
  for (const control of CONTROLS) {
    try { await resolvePomfy(control); } catch (err) { row('pomfy', control.label, { state: 'error', detail: short(String(err?.message || err), 60) }); }
  }
  try { await resolveAnimesDigital(); } catch (err) { row('animesdigital', 'cadena', { state: 'error', detail: short(String(err?.message || err), 60) }); }

  fs.mkdirSync('.probe', { recursive: true });
  const md = [
    '# Candidatas PT-BR, sexta tanda: forma del medio',
    '',
    `Medido desde el runner el ${new Date().toISOString()} en ${((Date.now() - started) / 1000).toFixed(1)} s.`,
    'La prueba de trabajo y el sello se abren con `lib/bysePow.js`; el filtro de enlaces es el de producción (`lib/directMedia.js`).',
    '',
    '| Fuente | Paso | HTTP | Resultado | Detalle |',
    '|---|---|---|---|---|',
  ];
  for (const r of rows) md.push(`| ${r.site} | ${r.step} | ${r.http ?? '—'} | ${r.state} | ${r.detail || '—'} |`);
  md.push('', '## Peticiones por fuente', '', '| Fuente | Peticiones |', '|---|---|');
  for (const [site, count] of [...counter.entries()].sort((a, b) => b[1] - a[1])) md.push(`| ${site} | ${count} |`);
  md.push('', 'Las rutas van con los tramos largos enmascarados (`*`): dicen la forma sin publicar enlaces firmados, tokens ni códigos.');
  fs.writeFileSync('.probe/br-probe6.md', `${md.join('\n')}\n`);
  console.log(`\n${md.slice(5).join('\n')}`);
}

main().catch((err) => { console.error(err); process.exit(1); });
