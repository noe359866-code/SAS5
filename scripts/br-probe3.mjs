#!/usr/bin/env node
/**
 * Sonda de candidatas brasileñas (PT-BR), tercera tanda: las tres cadenas que
 * quedaron vivas tras la segunda (`.probe/br-probe2.md`), medidas hasta el medio.
 *
 *   A. **pomfy.my** — API JSON por TMDB (`/api/catalogo-ids`,
 *      `/api/watch-sources?id=&tipo=filme|serie&temporada=&episodio=`) que
 *      contesta con fuentes `kind:"byse"` y su `embedUrl` (`/e/<code>`). La
 *      pregunta que decide si es integrable: ¿el CDN sirve la forma **sin
 *      captcha** que el addon ya resuelve (`GET /api/videos/<code>` →
 *      `playback.key_parts` → AES-256-GCM) o solo la forma protegida
 *      (`/embed/details` + prueba de trabajo + `/embed/playback`)? Se prueban
 *      las dos y se resuelve la primera con `EXTRACTORS.byse` del addon.
 *   B. **animesdigital.org** — ficha `/anime/a/<slug>`, episodio `/video/a/<id>/`
 *      y visor `api.anivideo.net/cdn/v1.<token>`, que solo responde con el
 *      episodio como `Referer` y publica la lista en su HTML; la lista se toca
 *      después con `Referer: https://api.anivideo.net/`.
 *   C. **animesdrive.cloud** — episodio con `animeq-player`: bloques
 *      `.animeq-player__source[data-animeq-source]`, `<video><source src>` y
 *      botones `data-source-name` (Dublado/Legendado). El MP4 de `mangas.cloud`
 *      dio 403 al HEAD en la tanda anterior: aquí se prueba con GET parcial y
 *      cuatro combinaciones de cabeceras.
 *
 * Se resuelve con el código del addon (`EXTRACTORS.byse`, `probeHls`), así que
 * un `OK` significa integrable tal cual. No se descargan segmentos de vídeo ni
 * se imprimen URLs firmadas, tokens ni códigos.
 *
 * Uso:
 *   node scripts/br-probe3.mjs              # escribe .probe/br-probe3.md
 *   node scripts/br-probe3.mjs --solo=pomfy
 */

import fs from 'node:fs';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { EXTRACTORS, probeHls, UA } = require('../lib/extractors');
const { providerHttp } = require('../lib/providerHttp');

const HEADERS = { 'User-Agent': UA, Accept: 'application/json,text/html;q=0.9,*/*;q=0.8', 'Accept-Language': 'pt-BR,pt;q=0.9' };
const TIMEOUT = 14_000;
const MAX_BODY = 700 * 1024;

const MOVIE = { tmdb: 603, imdb: 'tt0133093' };
const SERIES = { tmdb: 1396, season: 1, episode: 1 };
const ANIME = { query: 'naruto' };

/* ------------------------------------------------------------------ *
 * HTTP mínimo
 * ------------------------------------------------------------------ */

const counter = new Map();
const tick = (site) => counter.set(site, (counter.get(site) || 0) + 1);

async function get(site, url, headers = {}, extra = {}) {
  tick(site);
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT);
  try {
    const res = await fetch(url, { redirect: 'follow', signal: controller.signal, ...extra, headers: { ...HEADERS, ...headers } });
    const type = (res.headers.get('content-type') || '').split(';')[0];
    let text = '';
    try { text = (await res.text()).slice(0, MAX_BODY); } catch { /* cuerpo no legible */ }
    return { status: res.status, type, text, url: res.url || url, headers: res.headers };
  } catch (err) {
    return { status: 0, type: '', text: '', url, error: err?.cause?.code || err?.name || String(err).slice(0, 40) };
  } finally {
    clearTimeout(timer);
  }
}

async function postJson(site, url, payload, headers = {}) {
  tick(site);
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT);
  try {
    const res = await fetch(url, {
      method: 'POST', signal: controller.signal,
      headers: { ...HEADERS, 'Content-Type': 'application/json', Accept: 'application/json', ...headers },
      body: JSON.stringify(payload),
    });
    const text = (await res.text()).slice(0, MAX_BODY);
    let data = null;
    try { data = JSON.parse(text); } catch { /* no es JSON */ }
    return { status: res.status, text, data, type: (res.headers.get('content-type') || '').split(';')[0] };
  } catch (err) {
    return { status: 0, text: '', data: null, error: err?.cause?.code || err?.name || String(err).slice(0, 40) };
  } finally {
    clearTimeout(timer);
  }
}

const json = (res) => { try { return JSON.parse(res.text); } catch { return null; } };
const hostOf = (url) => { try { return new URL(url).hostname; } catch { return '?'; } };
const pathOf = (url) => { try { return new URL(url).pathname.slice(0, 46); } catch { return '?'; } };
const short = (text, n = 60) => String(text || '').replace(/\s+/g, ' ').slice(0, n);
const keysOf = (value) => (value && typeof value === 'object' ? Object.keys(value).slice(0, 8).join('/') : '—');

/* ------------------------------------------------------------------ *
 * Salida
 * ------------------------------------------------------------------ */

const rows = [];
function row(site, step, result) {
  rows.push({ site, step, ...result });
  console.log(`| ${site} | ${step} | ${result.http ?? '—'} | ${result.state} | ${result.detail || '—'} |`);
}
const fail = (site, step, err) => row(site, step, { state: 'error', detail: short(String(err?.message || err), 90) });

/** Comprueba un medio con el código del addon y anota los idiomas del maestro. */
async function checkHls(site, url, referer, label = '') {
  const info = await probeHls(url, { timeoutMs: TIMEOUT, referer }).catch((err) => ({ ok: false, reason: String(err?.message || err).slice(0, 40) }));
  row(site, `lista ${hostOf(url)}${label ? ` (${label})` : ''}`, {
    state: info.ok ? 'OK' : `falla:${info.reason || '?'}`,
    detail: info.ok
      ? `HLS${info.resolution ? ` ${info.resolution}` : ''} · idiomas=${(info.audio || []).join('/') || 'ninguno'}${info.segments ? ` · segmentos=${info.segments}` : ''}`
      : short(info.reason || '', 50),
  });
  return info.ok;
}

/* ------------------------------------------------------------------ *
 * A. Pomfy — API JSON por TMDB con fuentes Byse
 * ------------------------------------------------------------------ */

async function probePomfy() {
  const site = 'pomfy';
  const base = 'https://pomfy.my';
  const calls = [
    ['película', `${base}/api/watch-sources?id=${MOVIE.tmdb}&tipo=filme`],
    ['serie', `${base}/api/watch-sources?id=${SERIES.tmdb}&tipo=serie&temporada=${SERIES.season}&episodio=${SERIES.episode}`],
  ];

  for (const [label, url] of calls) {
    const res = await get(site, url, { Accept: 'application/json' });
    const payload = json(res);
    const sources = payload?.sources || [];
    const first = sources[0];
    row(site, `/api/watch-sources (${label})`, {
      http: res.status,
      state: sources.length ? 'OK' : 'sin-fuentes',
      detail: sources.length
        ? `${sources.length} · modo=${payload.mode} · kind=${first.kind} · etiqueta=${short(first.label, 18)} · ${hostOf(first.embedUrl || '')}${pathOf(first.embedUrl || '')} · token=${first.token ? 'sí' : 'no'} · desc=${short(first.description, 30)}`
        : `${res.type} · ${short(res.text, 60)}`,
    });
    const embedUrl = first?.embedUrl || '';
    if (!embedUrl || String(first?.kind || '').toLowerCase() !== 'byse') continue;

    const origin = new URL(embedUrl).origin;
    const code = /^\/e\/([a-z0-9]{6,24})/i.exec(new URL(embedUrl).pathname)?.[1] || '';
    row(site, `código (${label})`, { state: code ? 'OK' : 'sin-código', detail: code ? `${code.length} caracteres en ${hostOf(embedUrl)}` : pathOf(embedUrl) });

    // 1) La forma que el addon ya resuelve: GET /api/videos/<code> con el
    //    registro sellado en `playback`.
    const plain = await get(site, `${origin}/api/videos/${code}`, { Accept: 'application/json', Referer: `${base}/` });
    const plainData = json(plain);
    row(site, `CDN /api/videos/{code} (${label})`, {
      http: plain.status,
      state: plainData?.playback ? 'OK' : 'sin-playback',
      detail: `claves=${keysOf(plainData)} · playback=${plainData?.playback ? `sí (claves ${keysOf(plainData.playback)})` : 'no'} · ${short(plain.text, 40)}`,
    });
    if (plainData?.playback) {
      const http = providerHttp(TIMEOUT, 4);
      const result = await EXTRACTORS.byse(embedUrl, http, `${base}/`)
        .then((out) => ({ ok: out.sources.length > 0, ...out }))
        .catch((err) => ({ ok: false, sources: [], reason: String(err?.message || err).slice(0, 40) }));
      row(site, `extractor byse (${label})`, {
        state: result.ok ? 'OK' : `falla:${result.reason || '?'}`,
        detail: result.ok ? `${result.sources.length} fuentes · ${result.sources.map((s) => `${s.kind}${s.label ? `(${s.label})` : ''}`).join(' ')}` : short(result.reason || '', 50),
      });
      const best = (result.sources || []).find((s) => s.kind === 'hls') || (result.sources || [])[0];
      if (best?.url) await checkHls(site, best.url, embedUrl, label);
      continue; // con la forma simple basta; la protegida solo se documenta
    }

    // 2) La forma protegida: detalles + prueba de trabajo + reproducción.
    const details = await get(site, `${origin}/api/videos/${code}/embed/details`, {
      Accept: 'application/json',
      'X-Embed-Origin': base, 'X-Embed-Referer': `${base}/`, 'X-Embed-Parent': `${base}/`,
    });
    row(site, `CDN /embed/details (${label})`, {
      http: details.status,
      state: details.status === 200 ? 'responde' : 'bloqueado',
      detail: `claves=${keysOf(json(details))} · ${short(details.text, 50)}`,
    });
    const captcha = await postJson(site, `${origin}/api/videos/${code}/embed/captcha`, {}, {
      Origin: origin, Referer: `${origin}/`, 'X-Embed-Origin': base,
    });
    row(site, `CDN /embed/captcha (${label})`, {
      http: captcha.status,
      state: captcha.data ? 'responde' : 'sin-json',
      detail: captcha.data
        ? `claves=${keysOf(captcha.data)} · dificultad=${captcha.data.pow_difficulty ?? '?'} · nonce=${captcha.data.pow_nonce ? 'sí' : 'no'}`
        : short(captcha.text || captcha.error, 50),
    });
  }
}

/* ------------------------------------------------------------------ *
 * B. AnimesDigital — visor api.anivideo.net/cdn
 * ------------------------------------------------------------------ */

async function probeAnimesDigital() {
  const site = 'animesdigital';
  const base = 'https://animesdigital.org';
  const search = await get(site, `${base}/?s=${encodeURIComponent(ANIME.query)}`, { Referer: `${base}/` });
  const slugs = [...new Set([...search.text.matchAll(/href=["']https?:\/\/animesdigital\.org\/anime\/a\/([a-z0-9-]+)["']/gi)].map((m) => m[1]))];
  const slug = slugs.find((s) => /naruto/.test(s)) || slugs[0];
  row(site, 'buscador /?s=', { http: search.status, state: slug ? 'OK' : 'sin-fichas', detail: slug ? `fichas=${slugs.length} · ${slug}` : short(search.text, 50) });
  if (!slug) return;

  const page = await get(site, `${base}/anime/a/${slug}`, { Referer: `${base}/` });
  const videos = [...new Set([...page.text.matchAll(/href=["']https?:\/\/animesdigital\.org\/video\/a\/(\d+)\/?["']/gi)].map((m) => m[1]))];
  row(site, 'ficha /anime/a/{slug}', {
    http: page.status,
    state: videos.length ? 'OK' : 'sin-episodios',
    detail: `eps=${videos.length} · ${videos.slice(0, 3).join(',')}`,
  });
  const episodeId = videos[0];
  if (!episodeId) return;

  const epUrl = `${base}/video/a/${episodeId}/`;
  const ep = await get(site, epUrl, { Referer: `${base}/anime/a/${slug}` });
  const cdn = [...new Set([...ep.text.matchAll(/https?:\/\/api\.anivideo\.net\/[^\s"'\\<]+/gi)].map((m) => m[0]))];
  const iframes = [...ep.text.matchAll(/<iframe[^>]+(?:src|data-src)=["']([^"']+)["']/gi)].map((m) => m[1]);
  const playlists = [...new Set([...ep.text.matchAll(/https?:\/\/[^\s"'\\<]+?\.m3u8[^\s"'\\<]*/gi)].map((m) => m[0]))];
  const hosts = [...new Set([...ep.text.matchAll(/https?:\/\/([a-z0-9.-]+)/gi)].map((m) => m[1]))].slice(0, 6);
  row(site, 'episodio /video/a/{id}', {
    http: ep.status,
    state: cdn.length || playlists.length ? 'OK' : 'sin-medio',
    detail: `anivideo=${cdn.length}${cdn[0] ? ` (${pathOf(cdn[0])})` : ''} · listas=${playlists.length} · iframes=${iframes.length} · hosts=${hosts.join(',')}`,
  });

  const cdnPage = cdn[0] || iframes.find((f) => /anivideo/.test(f));
  if (!cdnPage) {
    if (playlists[0]) await checkHls(site, playlists[0], `${base}/`, 'directa');
    return;
  }
  const playerUrl = new URL(cdnPage, epUrl).href;
  const player = await get(site, playerUrl, {
    Referer: epUrl, 'Sec-Fetch-Dest': 'iframe', 'Sec-Fetch-Mode': 'navigate', 'Sec-Fetch-Site': 'cross-site',
  });
  const files = [...new Set([...player.text.matchAll(/https?:\/\/[^\s"'\\<]+?\.m3u8[^\s"'\\<]*/gi)].map((m) => m[0].replace(/\\\//g, '/')))];
  const declared = [...new Set([...player.text.matchAll(/(?:file|src|source)\s*[:=]\s*["'](https?:\/\/[^"']+)["']/gi)].map((m) => m[1].replace(/\\\//g, '/')))];
  row(site, `visor ${hostOf(playerUrl)}`, {
    http: player.status,
    state: files.length ? 'OK' : 'sin-lista',
    detail: `listas=${files.length} · declaradas=${declared.length} · ${player.type} ${player.text.length}B · ${short(player.text, 30)}`,
  });
  const playlist = files[0] || declared.find((u) => /\.m3u8/.test(u));
  if (!playlist) return;
  await checkHls(site, playlist, 'https://api.anivideo.net/', 'con-referer-del-visor');
}

/* ------------------------------------------------------------------ *
 * C. AnimeDrive — animeq-player con MP4 y etiqueta de audio
 * ------------------------------------------------------------------ */

async function probeAnimeDrive() {
  const site = 'animedrive';
  const base = 'https://animesdrive.cloud';
  const search = await get(site, `${base}/?s=${encodeURIComponent(ANIME.query)}`, { Referer: `${base}/` });
  const links = [...new Set([...search.text.matchAll(/href=["'](https?:\/\/animesdrive[^"']*\/animes?\/[a-z0-9-]+\/?)["']/gi)].map((m) => m[1]))];
  const title = links.find((u) => /dublado/.test(u)) || links[0];
  row(site, 'buscador /?s=', { http: search.status, state: title ? 'OK' : 'sin-fichas', detail: title ? `fichas=${links.length} · ${pathOf(title)}` : short(search.text, 50) });
  if (!title) return;

  const page = await get(site, title, { Referer: `${base}/` });
  const eps = [...new Set([...page.text.matchAll(/href=["'](https?:\/\/animesdrive[^"']*\/episodio\/[a-z0-9-]+\/?)["']/gi)].map((m) => m[1]))];
  const epUrl = eps.find((u) => /episodio-0?1\/?$/.test(u)) || eps[0];
  row(site, 'ficha → episodios', { http: page.status, state: epUrl ? 'OK' : 'sin-episodios', detail: `eps=${eps.length}${epUrl ? ` · ${pathOf(epUrl)}` : ''}` });
  if (!epUrl) return;

  const ep = await get(site, epUrl, { Referer: title });
  const servers = [...ep.text.matchAll(/data-source-name=["']([^"']*)["']/gi)].map((m) => m[1]);
  const blocks = [...ep.text.matchAll(/data-animeq-source=["']([^"']*)["']/gi)].map((m) => m[1]);
  const videos = [...new Set([...ep.text.matchAll(/<video[^>]*>[\s\S]{0,400}?<source[^>]+src=["']([^"']+)["']/gi)].map((m) => m[1].replace(/&amp;/g, '&')))];
  const anyMedia = [...new Set([...ep.text.matchAll(/https?:\/\/[^\s"'\\<]+?\.(?:m3u8|mp4)[^\s"'\\<]*/gi)].map((m) => m[0].replace(/&amp;/g, '&')))];
  const media = videos.length ? videos : anyMedia;
  row(site, 'episodio /episodio/{slug}', {
    http: ep.status,
    state: media.length ? 'OK' : 'sin-medio',
    detail: `servidores=${servers.length}(${[...new Set(servers)].join('/') || '—'}) · bloques=${blocks.length} · video=${videos.length} · medios=${[...new Set(media.map((u) => `${hostOf(u)}`))].join(',') || '—'}`,
  });
  const target = media[0];
  if (!target) return;

  // El HEAD dio 403 en la tanda anterior: se prueba GET parcial con y sin
  // cabeceras de origen, que es como lo pide un reproductor real.
  const combos = [
    ['sin-cabeceras', {}],
    ['referer-del-sitio', { Referer: `${base}/` }],
    ['referer-del-episodio', { Referer: epUrl }],
    ['origin+referer', { Origin: base, Referer: `${base}/` }],
  ];
  for (const [name, headers] of combos) {
    tick(site);
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), TIMEOUT);
    let result;
    try {
      const res = await fetch(target, { method: 'GET', signal: controller.signal, headers: { 'User-Agent': UA, Range: 'bytes=0-0', ...headers } });
      const chunk = Buffer.from(await res.arrayBuffer()).slice(0, 16).toString('latin1');
      result = { status: res.status, type: (res.headers.get('content-type') || '').split(';')[0], range: res.headers.get('content-range') || '', length: res.headers.get('content-length') || '', chunk };
    } catch (err) {
      result = { status: 0, type: '', error: err?.cause?.code || err?.name || String(err).slice(0, 30) };
    } finally {
      clearTimeout(timer);
    }
    const video = result.status >= 200 && result.status < 300 && (/video|octet-stream/i.test(result.type) || /^\x00\x00\x00.\s*ftyp/i.test(result.chunk));
    row(site, `MP4 ${hostOf(target)} (${name})`, {
      http: result.status,
      state: video ? 'OK' : 'rechazado',
      detail: `${result.type || result.error || '?'}${result.range ? ` · range=${result.range}` : ''}${result.length ? ` · ${result.length}B` : ''}`,
    });
    if (video) break;
  }
}

/* ------------------------------------------------------------------ *
 * Ejecución
 * ------------------------------------------------------------------ */

const CANDIDATES = [
  ['pomfy', probePomfy],
  ['animesdigital', probeAnimesDigital],
  ['animedrive', probeAnimeDrive],
];

async function main() {
  const only = /--solo=([^ ]+)/.exec(process.argv.join(' '))?.[1]?.split(',').filter(Boolean) || null;
  const selected = CANDIDATES.filter(([name]) => !only || only.includes(name));
  const started = Date.now();

  await Promise.all(selected.map(async ([name, fn]) => {
    try { await fn(); } catch (err) { fail(name, 'cadena', err); }
  }));

  fs.mkdirSync('.probe', { recursive: true });
  const md = [
    '# Candidatas PT-BR, tercera tanda',
    '',
    `Medido desde el runner el ${new Date().toISOString()} en ${((Date.now() - started) / 1000).toFixed(1)} s.`,
    'Se resuelve con el código del addon (`EXTRACTORS.byse`, `probeHls`): un `OK` significa integrable tal cual.',
    '',
    '| Fuente | Paso | HTTP | Resultado | Detalle |',
    '|---|---|---|---|---|',
  ];
  for (const r of rows) md.push(`| ${r.site} | ${r.step} | ${r.http ?? '—'} | ${r.state} | ${r.detail || '—'} |`);
  md.push('', '## Peticiones por fuente', '', '| Fuente | Peticiones |', '|---|---|');
  for (const [site, count] of [...counter.entries()].sort((a, b) => b[1] - a[1])) md.push(`| ${site} | ${count} |`);
  md.push('', 'Controles: Matrix (TMDB 603), Breaking Bad 1x01 (TMDB 1396), anime «naruto».',
    'No se descargan segmentos de vídeo (solo el primer byte de un MP4) ni se imprimen URLs firmadas, tokens o códigos.');
  fs.writeFileSync('.probe/br-probe3.md', `${md.join('\n')}\n`);
  console.log(`\n${md.slice(5).join('\n')}`);
}

main().catch((err) => { console.error(err); process.exit(1); });
