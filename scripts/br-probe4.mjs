#!/usr/bin/env node
/**
 * Sonda de candidatas brasileñas (PT-BR), cuarta tanda.
 *
 * La tercera (`.probe/br-probe3.md`) dejó dos cabos sueltos que esta cierra:
 *
 *   1. **animesdigital.org** publicó el visor `api.anivideo.net/cdn/v1.<token>`
 *      y seis URLs declaradas, pero ninguna lista: el HTML del visor escribe las
 *      URLs con las barras escapadas (`https:\/\/…\/index.m3u8`) y las expresiones
 *      de la tanda anterior no aceptaban la barra invertida. Aquí se desescapa la
 *      página entera antes de buscar, se saca el `file:` del reproductor y se
 *      comprueba la lista **y** su primera variante con el `Referer` del visor,
 *      que es como el sitio las protege.
 *   2. **animesdrive.cloud** dio 403 al MP4 de `mangas.cloud` con cuatro
 *      combinaciones de cabeceras. Se insiste con las cabeceras de un
 *      reproductor real (`Sec-Fetch-Dest: video`, `Accept: video/*`) y con GET
 *      completo, para distinguir un bloqueo por origen geográfico de una
 *      comprobación de cabeceras.
 *
 * Se usa `probeHls` del addon, así que un `OK` significa integrable tal cual.
 * No se descargan segmentos: de cada lista se leen las primeras líneas y de cada
 * variante, el primer byte.
 *
 * Uso: node scripts/br-probe4.mjs   # escribe .probe/br-probe4.md
 */

import fs from 'node:fs';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { probeHls, UA } = require('../lib/extractors');

const HEADERS = { 'User-Agent': UA, Accept: 'text/html,application/json;q=0.9,*/*;q=0.8', 'Accept-Language': 'pt-BR,pt;q=0.9' };
const TIMEOUT = 14_000;
const MAX_BODY = 700 * 1024;
const PLAYER_REFERER = 'https://api.anivideo.net/';

const ANIME = { query: 'naruto' };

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
    return { status: res.status, type, text, url: res.url || url };
  } catch (err) {
    return { status: 0, type: '', text: '', url, error: err?.cause?.code || err?.name || String(err).slice(0, 40) };
  } finally {
    clearTimeout(timer);
  }
}

const hostOf = (url) => { try { return new URL(url).hostname; } catch { return '?'; } };
const pathOf = (url) => { try { return new URL(url).pathname.slice(0, 46); } catch { return '?'; } };
const short = (text, n = 60) => String(text || '').replace(/\s+/g, ' ').slice(0, n);
/** El HTML del visor escribe las URLs con `\/`: sin desescapar no se encuentran. */
const unescape = (text) => String(text || '').replace(/\\\//g, '/');

const rows = [];
function row(site, step, result) {
  rows.push({ site, step, ...result });
  console.log(`| ${site} | ${step} | ${result.http ?? '—'} | ${result.state} | ${result.detail || '—'} |`);
}

/* ------------------------------------------------------------------ *
 * AnimesDigital: ficha → episodio → visor STCode → lista → variante
 * ------------------------------------------------------------------ */

async function probeAnimesDigital() {
  const site = 'animesdigital';
  const base = 'https://animesdigital.org';
  const search = await get(site, `${base}/?s=${encodeURIComponent(ANIME.query)}`, { Referer: `${base}/` });
  const slugs = [...new Set([...unescape(search.text).matchAll(/href=["']https?:\/\/animesdigital\.org\/anime\/a\/([a-z0-9-]+)["']/gi)].map((m) => m[1]))];
  const slug = slugs.find((s) => /dublado/.test(s)) || slugs.find((s) => /naruto/.test(s)) || slugs[0];
  row(site, 'buscador /?s=', { http: search.status, state: slug ? 'OK' : 'sin-fichas', detail: slug ? `fichas=${slugs.length} · ${slug}` : short(search.text, 50) });
  if (!slug) return;

  const page = await get(site, `${base}/anime/a/${slug}`, { Referer: `${base}/` });
  const text = unescape(page.text);
  const videos = [...new Set([...text.matchAll(/href=["']https?:\/\/animesdigital\.org\/video\/a\/(\d+)\/?["']/gi)].map((m) => m[1]))];
  const audioWords = [...new Set([...text.matchAll(/(Dublado|Legendado)/gi)].map((m) => m[1].toLowerCase()))];
  row(site, 'ficha /anime/a/{slug}', {
    http: page.status,
    state: videos.length ? 'OK' : 'sin-episodios',
    detail: `eps=${videos.length} · audio=${audioWords.join('/') || '?'} · ${videos.slice(0, 3).join(',')}`,
  });
  const episodeId = videos[0];
  if (!episodeId) return;

  const epUrl = `${base}/video/a/${episodeId}/`;
  const ep = await get(site, epUrl, { Referer: `${base}/anime/a/${slug}` });
  const epText = unescape(ep.text);
  // El sitio marca los reproductores con `iframe.metaframe.rptss`; se clasifican
  // como en el addon de referencia: lista directa, visor /cdn/ u otro.
  const frames = [...epText.matchAll(/<iframe[^>]+class=["'][^"']*(?:metaframe|rptss)[^"']*["'][^>]+src=["']([^"']+)["']/gi)].map((m) => m[1]);
  const anyFrame = [...epText.matchAll(/<iframe[^>]+src=["']([^"']+)["']/gi)].map((m) => m[1]);
  const candidates = (frames.length ? frames : anyFrame).map((f) => { try { return new URL(f, epUrl).href; } catch { return null; } }).filter(Boolean);
  const cdn = candidates.find((u) => hostOf(u) === 'api.anivideo.net' && u.includes('/cdn/')) || '';
  const direct = candidates.find((u) => hostOf(u) === 'api.anivideo.net' && u.includes('videohls.php')) || '';
  const directList = direct ? new URL(direct).searchParams.get('d') || '' : '';
  row(site, 'episodio /video/a/{id}', {
    http: ep.status,
    state: cdn || directList ? 'OK' : 'sin-reproductor',
    detail: `iframes=${candidates.length} (marcados=${frames.length}) · cdn=${cdn ? pathOf(cdn) : '—'} · lista-directa=${directList ? 'sí' : 'no'} · otros=${candidates.filter((u) => !u.includes('anivideo')).map(hostOf).join(',') || '—'}`,
  });

  const playerUrl = cdn || (directList ? '' : candidates[0]);
  let playlist = directList;
  if (playerUrl) {
    const player = await get(site, playerUrl, {
      Referer: epUrl, 'Sec-Fetch-Dest': 'iframe', 'Sec-Fetch-Mode': 'navigate', 'Sec-Fetch-Site': 'cross-site',
    });
    const playerText = unescape(player.text);
    const files = [...playerText.matchAll(/\bfile\s*:\s*"([^"]+)"/gi)].map((m) => m[1]);
    const lists = files.filter((f) => /^https:\/\//.test(f) && /\.m3u8($|[?#])/i.test(f));
    const anyList = [...new Set([...playerText.matchAll(/https?:\/\/[^\s"'<]+?\.m3u8[^\s"'<]*/gi)].map((m) => m[0]))];
    playlist = lists[0] || anyList[0] || '';
    row(site, `visor ${hostOf(playerUrl)}`, {
      http: player.status,
      state: playlist ? 'OK' : 'sin-lista',
      detail: `file:=${files.length} · listas=${lists.length} · m3u8-en-html=${anyList.length} · ${player.type} ${player.text.length}B · ${playlist ? `${hostOf(playlist)}${pathOf(playlist)}` : short(player.text, 40)}`,
    });
  }
  if (!playlist) return;

  const info = await probeHls(playlist, { timeoutMs: TIMEOUT, referer: PLAYER_REFERER })
    .catch((err) => ({ ok: false, reason: String(err?.message || err).slice(0, 40) }));
  row(site, `lista ${hostOf(playlist)}`, {
    state: info.ok ? 'OK' : `falla:${info.reason || '?'}`,
    detail: info.ok
      ? `HLS${info.resolution ? ` ${info.resolution}` : ''} · idiomas=${(info.audio || []).join('/') || 'ninguno'}${info.segments ? ` · segmentos=${info.segments}` : ''}${info.variant ? ` · variante=${pathOf(info.variant)}` : ''}`
      : short(info.reason || '', 50),
  });
  if (!info.ok || !info.variant) return;

  // La variante con el Referer del visor: es lo que el reproductor pedirá.
  const variant = new URL(info.variant, playlist).href;
  const piece = await get(site, variant, { Accept: 'application/vnd.apple.mpegurl,*/*', Referer: PLAYER_REFERER });
  row(site, `variante ${hostOf(variant)}`, {
    http: piece.status,
    state: piece.text.includes('#EXTM3U') ? 'OK' : 'rechazada',
    detail: `${piece.type || piece.error || '?'} · ${piece.text.includes('#EXTM3U') ? `lista de segmentos (${(piece.text.match(/#EXTINF/g) || []).length} trozos visibles)` : short(piece.text, 40)}`,
  });
}

/* ------------------------------------------------------------------ *
 * AnimeDrive: el MP4 de mangas.cloud, con cabeceras de reproductor
 * ------------------------------------------------------------------ */

async function probeAnimeDrive() {
  const site = 'animedrive';
  const base = 'https://animesdrive.cloud';
  const search = await get(site, `${base}/?s=${encodeURIComponent(ANIME.query)}`, { Referer: `${base}/` });
  const links = [...new Set([...unescape(search.text).matchAll(/href=["'](https?:\/\/animesdrive[^"']*\/animes?\/[a-z0-9-]+\/?)["']/gi)].map((m) => m[1]))];
  const title = links.find((u) => /dublado/.test(u)) || links[0];
  if (!title) { row(site, 'buscador /?s=', { http: search.status, state: 'sin-fichas', detail: short(search.text, 50) }); return; }

  const page = await get(site, title, { Referer: `${base}/` });
  const eps = [...new Set([...unescape(page.text).matchAll(/href=["'](https?:\/\/animesdrive[^"']*\/episodio\/[a-z0-9-]+\/?)["']/gi)].map((m) => m[1]))];
  const epUrl = eps.find((u) => /episodio-0?1\/?$/.test(u)) || eps[0];
  if (!epUrl) { row(site, 'ficha → episodios', { http: page.status, state: 'sin-episodios', detail: `eps=${eps.length}` }); return; }

  const ep = await get(site, epUrl, { Referer: title });
  const epText = unescape(ep.text);
  const servers = [...new Set([...epText.matchAll(/data-source-name=["']([^"']*)["']/gi)].map((m) => m[1]))];
  const media = [...new Set([...epText.matchAll(/https?:\/\/[^\s"'<]+?\.(?:m3u8|mp4)[^\s"'<]*/gi)].map((m) => m[0].replace(/&amp;/g, '&')))];
  row(site, 'episodio /episodio/{slug}', {
    http: ep.status,
    state: media.length ? 'OK' : 'sin-medio',
    detail: `servidores=${servers.join('/') || '—'} · medios=${media.map((u) => `${hostOf(u)}`).join(',') || '—'}`,
  });
  const target = media[0];
  if (!target) return;

  const attempts = [
    ['reproductor (GET completo)', { Accept: 'video/webm,video/ogg,video/*;q=0.9,*/*;q=0.5', Referer: epUrl, Origin: base, 'Sec-Fetch-Dest': 'video', 'Sec-Fetch-Mode': 'no-cors', 'Sec-Fetch-Site': 'cross-site' }, {}],
    ['reproductor (Range)', { Accept: 'video/*;q=0.9,*/*;q=0.5', Referer: epUrl, Origin: base, 'Sec-Fetch-Dest': 'video', 'Sec-Fetch-Mode': 'no-cors', 'Sec-Fetch-Site': 'cross-site', Range: 'bytes=0-1' }, {}],
    ['sin nada (GET completo)', { Accept: '*/*' }, {}],
  ];
  for (const [label, headers] of attempts) {
    const res = await get(site, target, headers);
    const video = res.status >= 200 && res.status < 300 && (/video|octet-stream/i.test(res.type) || res.text.startsWith('ftyp') || res.text.length > 5000);
    row(site, `MP4 ${hostOf(target)} (${label})`, {
      http: res.status,
      state: video ? 'OK' : 'rechazado',
      detail: `${res.type || res.error || '?'} · ${res.text.length}B · ${video ? 'sirve vídeo' : short(res.text, 40)}`,
    });
    if (video) break;
  }
}

/* ------------------------------------------------------------------ *
 * Ejecución
 * ------------------------------------------------------------------ */

async function main() {
  const started = Date.now();
  const candidates = [['animesdigital', probeAnimesDigital], ['animedrive', probeAnimeDrive]];
  await Promise.all(candidates.map(async ([name, fn]) => {
    try { await fn(); } catch (err) { row(name, 'cadena', { state: 'error', detail: short(String(err?.message || err), 90) }); }
  }));

  fs.mkdirSync('.probe', { recursive: true });
  const md = [
    '# Candidatas PT-BR, cuarta tanda',
    '',
    `Medido desde el runner el ${new Date().toISOString()} en ${((Date.now() - started) / 1000).toFixed(1)} s.`,
    'Se comprueba con `probeHls` del addon: un `OK` significa integrable tal cual.',
    '',
    '| Fuente | Paso | HTTP | Resultado | Detalle |',
    '|---|---|---|---|---|',
  ];
  for (const r of rows) md.push(`| ${r.site} | ${r.step} | ${r.http ?? '—'} | ${r.state} | ${r.detail || '—'} |`);
  md.push('', '## Peticiones por fuente', '', '| Fuente | Peticiones |', '|---|---|');
  for (const [site, count] of [...counter.entries()].sort((a, b) => b[1] - a[1])) md.push(`| ${site} | ${count} |`);
  md.push('', 'Control: anime «naruto». No se descargan segmentos: de cada lista se leen las primeras líneas y de cada variante, el principio.');
  fs.writeFileSync('.probe/br-probe4.md', `${md.join('\n')}\n`);
  console.log(`\n${md.slice(5).join('\n')}`);
}

main().catch((err) => { console.error(err); process.exit(1); });
