#!/usr/bin/env node
/**
 * Sonda de candidatas brasileñas (PT-BR), quinta tanda: ¿el medio resuelto se
 * puede reproducir desde otra red?
 *
 * La cuarta tanda (`.probe/br-worker.md`) resolvió dos cadenas dentro de
 * workerd: **Pomfy** (API por TMDB → fuente Byse → prueba de trabajo → sello
 * AES-256-GCM → maestro HLS con `LANGUAGE="pt"`) y **AnimesDigital** (ficha →
 * episodio → visor `api.anivideo.net/cdn/` → lista en `maximaimg.online`).
 * Queda la pregunta que decide si sirven de algo: esas URLs las obtuvo el
 * Worker, pero quien las reproduce es el dispositivo del usuario. Esta tanda
 * repite las dos cadenas **desde el runner** (otra red, otro ASN) y toca el
 * medio en cuatro posiciones —maestro sin `Referer`, maestro con `Referer`,
 * primera variante y primer segmento— para distinguir un CDN abierto de uno
 * que firma por IP o que exige el `Referer` del sitio.
 *
 * La prueba de trabajo y el sello se resuelven con `lib/bysePow.js`, que es el
 * código que usará el proveedor: lo que se mide aquí es lo que costará en
 * producción (intentos y milisegundos por título).
 *
 * No se descargan segmentos: de cada uno se pide el primer byte. No se imprimen
 * URLs firmadas, tokens, códigos ni soluciones.
 *
 * Uso: node scripts/br-probe5.mjs   # escribe .probe/br-probe5.md
 */

import fs from 'node:fs';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { solvePow, viewerFingerprint, openPlaybackSeal, sealExpiresAt } = require('../lib/bysePow');
const { UA } = require('../lib/extractors');

const HEADERS = { 'User-Agent': UA, Accept: 'application/json,text/html;q=0.9,*/*;q=0.8', 'Accept-Language': 'pt-BR,pt;q=0.9' };
const TIMEOUT = 15_000;

const POMFY = 'https://pomfy.my';
const CONTROLS = [
  { label: 'Matrix (película)', tipo: 'filme', tmdb: 603 },
  { label: 'Breaking Bad 1x01', tipo: 'serie', tmdb: 1396, season: 1, episode: 1 },
  { label: 'Stranger Things 1x01', tipo: 'serie', tmdb: 66732, season: 1, episode: 1 },
  { label: 'Naruto 1x01 (anime)', tipo: 'serie', tmdb: 20, season: 1, episode: 1 },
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
const pathOf = (url) => { try { return new URL(url).pathname.slice(0, 40); } catch { return '?'; } };
const short = (text, n = 50) => String(text || '').replace(/\s+/g, ' ').slice(0, n);

const rows = [];
function row(site, step, result) {
  rows.push({ site, step, ...result });
  console.log(`| ${site} | ${step} | ${result.http ?? '—'} | ${result.state} | ${result.detail || '—'} |`);
}

/** Toca un medio en cuatro posiciones y anota qué exige el CDN. */
async function mediaAccess(site, url, referer, label) {
  const bare = await ask(site, url, { headers: { Accept: 'application/vnd.apple.mpegurl,*/*' } });
  const guarded = referer
    ? await ask(site, url, { headers: { Accept: 'application/vnd.apple.mpegurl,*/*', Referer: referer, Origin: new URL(referer).origin } })
    : bare;
  const reads = (res) => res.status === 200 && res.text.includes('#EXTM3U');
  const chosen = reads(bare) ? bare : guarded;
  const head = chosen.text.slice(0, 6000);
  const langs = [...new Set([...head.matchAll(/LANGUAGE="([^"]+)"/g)].map((m) => m[1]))];
  const names = [...new Set([...head.matchAll(/NAME="([^"]+)"/g)].map((m) => m[1]))];
  const variants = (head.match(/#EXT-X-STREAM-INF/g) || []).length;
  row(site, `lista (${label})`, {
    http: chosen.status || '—',
    state: reads(chosen) ? (reads(bare) ? 'abierta' : 'exige-referer') : 'rechazada',
    detail: reads(chosen)
      ? `maestro · variantes=${variants} · LANGUAGE=${langs.join('/') || '—'} · NAME=${names.join('/') || '—'} · sin-referer=${bare.status} con-referer=${guarded.status} · ${hostOf(url)}`
      : `sin-referer=${bare.status || bare.error} con-referer=${guarded.status || guarded.error} · ${short(bare.text || guarded.text, 40)}`,
  });
  if (!reads(chosen)) return;

  // Primera variante (si es maestro) y primer segmento: lo que pedirá el reproductor.
  const nextUri = [...head.matchAll(/#EXT-X-STREAM-INF[^\n]*\n([^\n#]+)/g)].map((m) => m[1].trim())[0]
    || [...head.matchAll(/#EXTINF[^\n]*\n([^\n#]+)/g)].map((m) => m[1].trim())[0];
  if (!nextUri) return;
  const piece = new URL(nextUri, url).href;
  const pieceBare = await ask(site, piece, { headers: { Accept: '*/*', Range: 'bytes=0-0' } });
  const pieceGuarded = referer
    ? await ask(site, piece, { headers: { Accept: '*/*', Range: 'bytes=0-0', Referer: referer, Origin: new URL(referer).origin } })
    : pieceBare;
  const ok = (res) => res.status >= 200 && res.status < 300;
  row(site, `trozo (${label})`, {
    http: pieceGuarded.status || '—',
    state: ok(pieceBare) ? 'abierto' : (ok(pieceGuarded) ? 'exige-referer' : 'rechazado'),
    detail: `${pieceGuarded.type || '?'} · ${hostOf(piece)} · sin-referer=${pieceBare.status || pieceBare.error} con-referer=${pieceGuarded.status || pieceGuarded.error}`,
  });
}

/* ------------------------------------------------------------------ *
 * Pomfy: la cadena completa con el código del proveedor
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
  const source = (payload?.sources || [])[0];
  if (!source?.embedUrl) {
    row(site, control.label, { http: sources.status || '—', state: 'sin-fuentes', detail: `${short(sources.text || sources.error, 50)} · ¿fuera del catálogo?` });
    return;
  }
  const origin = new URL(source.embedUrl).origin;
  const code = /^\/e\/([a-z0-9]{6,24})/i.exec(new URL(source.embedUrl).pathname)?.[1] || '';
  const embedHeaders = {
    'Content-Type': 'application/json', Accept: 'application/json',
    'X-Embed-Origin': hostOf(watchPage), 'X-Embed-Referer': watchPage, 'X-Embed-Parent': `${origin}/e/${code}`,
  };
  const api = `${origin}/api/videos/${code}/embed`;

  const challenge = await ask(site, `${api}/captcha`, { method: 'POST', headers: embedHeaders, body: '{}' });
  let challengeJson = null;
  try { challengeJson = JSON.parse(challenge.text); } catch { /* no es JSON */ }
  const difficulty = Number(challengeJson?.pow_difficulty || 0);
  if (!challengeJson?.pow_nonce || difficulty <= 0) {
    row(site, control.label, { http: challenge.status || '—', state: 'sin-desafío', detail: short(challenge.text, 50) });
    return;
  }
  const solved = solvePow(`${challengeJson.pow_nonce}:`, difficulty, { budgetMs: 20_000 });
  if (!solved) { row(site, control.label, { state: 'prueba-agotada', detail: `dificultad=${difficulty}` }); return; }

  const fingerprint = viewerFingerprint();
  const verify = await ask(site, `${api}/captcha/verify`, {
    method: 'POST', headers: embedHeaders,
    body: JSON.stringify({ pow_token: challengeJson.pow_token, solution: solved.solution, fingerprint }),
  });
  let verifyJson = null;
  try { verifyJson = JSON.parse(verify.text); } catch { /* no es JSON */ }
  if (!verifyJson?.token) { row(site, control.label, { http: verify.status || '—', state: 'prueba-rechazada', detail: short(verify.text, 50) }); return; }

  const playback = await ask(site, `${api}/playback`, {
    method: 'POST', headers: { ...embedHeaders, 'X-Captcha-Token': verifyJson.token },
    body: JSON.stringify({ fingerprint }),
  });
  let playbackJson = null;
  try { playbackJson = JSON.parse(playback.text); } catch { /* no es JSON */ }
  const seal = playbackJson?.playback;
  if (!seal) { row(site, control.label, { http: playback.status || '—', state: 'sin-sello', detail: short(playback.text, 50) }); return; }

  const record = await openPlaybackSeal(seal).catch(() => null);
  const list = record?.sources || [];
  const best = list.find((entry) => /\.m3u8/.test(String(entry.url || ''))) || list[0];
  row(site, control.label, {
    http: playback.status || '—',
    state: best?.url ? 'OK' : 'sin-medio',
    detail: best?.url
      ? `prueba=${solved.tries.toLocaleString('es')} intentos/${solved.ms} ms · fuentes=${list.length} · ${best.label || best.quality || '?'} · caduca=${sealExpiresAt(seal) ? `${Math.max(0, Math.round((sealExpiresAt(seal) * 1000 - Date.now()) / 60000))} min` : '?'} · ${hostOf(best.url)}`
      : `sello sin fuentes · ${short(JSON.stringify(record || {}), 40)}`,
  });
  if (best?.url) await mediaAccess(site, best.url, watchPage, control.label);
}

/* ------------------------------------------------------------------ *
 * AnimesDigital: la lista del visor, desde otra red
 * ------------------------------------------------------------------ */

async function resolveAnimesDigital() {
  const site = 'animesdigital';
  const base = 'https://animesdigital.org';
  const playerReferer = 'https://api.anivideo.net/';
  const search = await ask(site, `${base}/?s=naruto`, { headers: { Referer: `${base}/` } });
  const slugs = [...new Set([...search.text.replace(/\\\//g, '/').matchAll(/href=["']https?:\/\/animesdigital\.org\/anime\/a\/([a-z0-9-]+)["']/gi)].map((m) => m[1]))];
  const slug = slugs.find((s) => /dublado/.test(s)) || slugs[0];
  if (!slug) { row(site, 'buscador', { http: search.status || '—', state: 'sin-fichas', detail: short(search.text, 40) }); return; }

  const page = await ask(site, `${base}/anime/a/${slug}`, { headers: { Referer: `${base}/` } });
  const videos = [...new Set([...page.text.replace(/\\\//g, '/').matchAll(/href=["']https?:\/\/animesdigital\.org\/video\/a\/(\d+)\/?["']/gi)].map((m) => m[1]))];
  const episodeId = videos[0];
  if (!episodeId) { row(site, 'ficha', { http: page.status || '—', state: 'sin-episodios', detail: `fichas=${slugs.length} · ${slug}` }); return; }

  const epUrl = `${base}/video/a/${episodeId}/`;
  const ep = await ask(site, epUrl, { headers: { Referer: `${base}/anime/a/${slug}` } });
  const frames = [...ep.text.replace(/\\\//g, '/').matchAll(/<iframe[^>]+src=["']([^"']+)["']/gi)].map((m) => m[1])
    .map((f) => { try { return new URL(f, epUrl).href; } catch { return null; } }).filter(Boolean);
  const cdn = frames.find((u) => hostOf(u) === 'api.anivideo.net');
  row(site, 'episodio', {
    http: ep.status || '—',
    state: cdn ? 'OK' : 'sin-visor',
    detail: `${slug} · iframes=${frames.length}${cdn ? ` · ${hostOf(cdn)}${pathOf(cdn)}` : ''}`,
  });
  if (!cdn) return;

  const player = await ask(site, cdn, { headers: { Referer: epUrl, 'Sec-Fetch-Dest': 'iframe', 'Sec-Fetch-Mode': 'navigate', 'Sec-Fetch-Site': 'cross-site' } });
  const playerText = player.text.replace(/\\\//g, '/');
  const playlist = [...playerText.matchAll(/\bfile\s*:\s*"([^"]+)"/gi)].map((m) => m[1]).find((f) => /^https:\/\//.test(f) && /\.m3u8($|[?#])/i.test(f))
    || [...playerText.matchAll(/https?:\/\/[^\s"'<]+?\.m3u8[^\s"'<]*/gi)].map((m) => m[0])[0] || '';
  row(site, 'visor STCode', { http: player.status || '—', state: playlist ? 'OK' : 'sin-lista', detail: playlist ? `${hostOf(playlist)}${pathOf(playlist)}` : short(player.text, 40) });
  if (!playlist) return;

  await mediaAccess(site, playlist, playerReferer, 'anime dublado');
}

/* ------------------------------------------------------------------ *
 * Ejecución
 * ------------------------------------------------------------------ */

async function main() {
  const started = Date.now();
  // En serie: la prueba de trabajo es CPU y no conviene medirla compitiendo.
  for (const control of CONTROLS) {
    try { await resolvePomfy(control); } catch (err) { row('pomfy', control.label, { state: 'error', detail: short(String(err?.message || err), 60) }); }
  }
  try { await resolveAnimesDigital(); } catch (err) { row('animesdigital', 'cadena', { state: 'error', detail: short(String(err?.message || err), 60) }); }

  fs.mkdirSync('.probe', { recursive: true });
  const md = [
    '# Candidatas PT-BR, quinta tanda: el medio desde otra red',
    '',
    `Medido desde el runner el ${new Date().toISOString()} en ${((Date.now() - started) / 1000).toFixed(1)} s.`,
    'La prueba de trabajo y el sello se resuelven con `lib/bysePow.js`, el código que usará el proveedor.',
    '',
    '| Fuente | Paso | HTTP | Resultado | Detalle |',
    '|---|---|---|---|---|',
  ];
  for (const r of rows) md.push(`| ${r.site} | ${r.step} | ${r.http ?? '—'} | ${r.state} | ${r.detail || '—'} |`);
  md.push('', '## Peticiones por fuente', '', '| Fuente | Peticiones |', '|---|---|');
  for (const [site, count] of [...counter.entries()].sort((a, b) => b[1] - a[1])) md.push(`| ${site} | ${count} |`);
  md.push('', '«abierta» = el medio responde sin `Referer` desde otra red; «exige-referer» = solo con el del sitio.',
    'No se descargan segmentos (se pide el primer byte) ni se imprimen URLs firmadas, tokens, códigos ni soluciones.');
  fs.writeFileSync('.probe/br-probe5.md', `${md.join('\n')}\n`);
  console.log(`\n${md.slice(5).join('\n')}`);
}

main().catch((err) => { console.error(err); process.exit(1); });
