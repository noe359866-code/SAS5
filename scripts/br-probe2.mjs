#!/usr/bin/env node
/**
 * Sonda de candidatas brasileñas (PT-BR), segunda tanda.
 *
 * La primera (`.probe/br-probe.md`) separó el campo: los catálogos que están
 * tras un desafío de Cloudflare (`startflix.biz`, `pobreflixtv*`,
 * `api.animefire.one`, `animesfhd.net`, `redecanaishd.diy`, `topcine3.site`)
 * devolvieron 403 desde el runner y los reproductores de SuperFlixAPI
 * (`superflixapi.boats|fun`) responden con Turnstile. Siguen en pie tres vías
 * y esta tanda las mide hasta el medio:
 *
 *   1. Reproductores **por TMDB** sin barrera: RedeFlixApi
 *      (`redeflixapi.click/filme/{tmdb}`, `/serie/{tmdb}/{s}/{e}`), que firma
 *      un ticket en la página y lo cambia por la URL en dos POST JSON, con
 *      pista «default» (dublado) y «legendado».
 *   2. El **panel** que StartFlix incrusta (`painel-aso.sbs/filme/{imdb}`,
 *      `/embed/{tmdb}`, `/episodio/{id}`), accesible por id sin pasar por el
 *      catálogo protegido; sus reproductores Byse se resuelven con el código
 *      del addon (`lib/extractors.js`).
 *   3. Las APIs JSON que sí respondieron: `pomfy.my/api/watch-sources` (pelis y
 *      series por TMDB, fuentes Byse), `animesdigital.org` (HLS tras el visor
 *      `api.anivideo.net`) y `animesdrive.cloud` (MP4 directo en `mangas.cloud`).
 *
 * De paso se anota el estado de los visores por TMDB que StartFlix usa
 * (`vidsrc.sh`, `vidsrc.buzz`, `vsembed.ru`, `streambetter.lat`, `azullog.top`)
 * y de `embedwave.cc`, para saber si alguno declara pista portuguesa.
 *
 * Todo lo que pueda resolver el addon se resuelve **con su propio código**:
 * `extractEmbed`/`extractorFor` para los visores y `probeHls` para leer el
 * maestro y ver qué `LANGUAGE=` declara. No se descargan segmentos ni se
 * imprimen URLs firmadas ni tickets.
 *
 * Uso:
 *   node scripts/br-probe2.mjs                 # escribe .probe/br-probe2.md
 *   node scripts/br-probe2.mjs --solo=redeflix,painel
 */

import fs from 'node:fs';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { extractEmbed, extractorFor, probeHls, UA } = require('../lib/extractors');

const HEADERS = { 'User-Agent': UA, Accept: 'application/json,text/html;q=0.9,*/*;q=0.8', 'Accept-Language': 'pt-BR,pt;q=0.9' };
const TIMEOUT = 14_000;
const MAX_BODY = 700 * 1024;

const MOVIE = { tmdb: 603, imdb: 'tt0133093', title: 'Matrix', year: 1999 };
const SERIES = { tmdb: 1396, imdb: 'tt0903747', title: 'Breaking Bad', season: 1, episode: 1 };
const ANIME = { query: 'naruto', title: 'Naruto', episode: 1 };

/* ------------------------------------------------------------------ *
 * HTTP mínimo
 * ------------------------------------------------------------------ */

const counter = new Map();
const tick = (site) => counter.set(site, (counter.get(site) || 0) + 1);
const spent = (site) => counter.get(site) || 0;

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

async function postJson(site, url, payload, { origin, referer, extraHeaders } = {}) {
  tick(site);
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT);
  try {
    const res = await fetch(url, {
      method: 'POST',
      signal: controller.signal,
      headers: {
        ...HEADERS, 'Content-Type': 'application/json', Accept: 'application/json',
        'X-Requested-With': 'RedeFlixPlayer',
        ...(origin ? { Origin: origin } : {}), ...(referer ? { Referer: referer } : {}), ...(extraHeaders || {}),
      },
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

/** Cabeceras de un medio, sin bajarlo: dice si el host exige Referer. */
async function headOf(site, url, referer) {
  tick(site);
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT);
  try {
    const res = await fetch(url, { method: 'HEAD', redirect: 'follow', signal: controller.signal, headers: { ...HEADERS, ...(referer ? { Referer: referer } : {}) } });
    return {
      status: res.status,
      type: (res.headers.get('content-type') || '').split(';')[0],
      length: res.headers.get('content-length') || '',
      ranges: res.headers.get('accept-ranges') || '',
      location: res.headers.get('location') || '',
    };
  } catch (err) {
    return { status: 0, type: '', error: err?.cause?.code || err?.name || String(err).slice(0, 40) };
  } finally {
    clearTimeout(timer);
  }
}

const json = (res) => { try { return JSON.parse(res.text); } catch { return null; } };
const hostOf = (url) => { try { return new URL(url).hostname; } catch { return '?'; } };
const short = (text, n = 60) => String(text || '').replace(/\s+/g, ' ').slice(0, n);
function kindOf(url) {
  const text = String(url || '');
  if (/\.m3u8([?#]|$)/i.test(text) || /type=hls/i.test(text)) return 'hls';
  if (/\.(mp4|m4v|mkv|webm|mov)([?#]|$)/i.test(text)) return 'mp4';
  if (/\.mpd([?#]|$)/i.test(text)) return 'dash';
  return 'desconocido';
}

/* ------------------------------------------------------------------ *
 * Salida
 * ------------------------------------------------------------------ */

const rows = [];
function row(site, step, result) {
  rows.push({ site, step, ...result });
  console.log(`| ${site} | ${step} | ${result.http ?? '—'} | ${result.state} | ${result.detail || '—'} |`);
}
const fail = (site, step, err) => row(site, step, { state: 'error', detail: short(String(err?.message || err), 90) });

/** Qué hay en una página de reproductor, sin abrirla en un navegador. */
function describePlayer(html) {
  const text = String(html || '');
  const out = { media: '', gate: '', audio: '', iframes: [], scripts: [] };
  if (/rf-gate-form|rf_gate_ticket/i.test(text)) out.gate = 'formulario+turnstile';
  else if (/cf-turnstile|turnstile\.render|challenges\.cloudflare/i.test(text)) out.gate = 'turnstile';
  else if (/just a moment|cf_chl|__cf_bm/i.test(text)) out.gate = 'cloudflare';
  const m3u8 = [...text.matchAll(/https?:\/\/[^\s"'\\]+?\.m3u8[^\s"'\\]*/gi)].map((m) => m[0]);
  const mp4 = [...text.matchAll(/https?:\/\/[^\s"'\\]+?\.mp4[^\s"'\\]*/gi)].map((m) => m[0]);
  const proxy = [...text.matchAll(/(\/api\/(?:proxy|extract|player)[^\s"'\\]*)/gi)].map((m) => m[1]);
  if (m3u8.length) out.media = `m3u8×${m3u8.length} (${hostOf(m3u8[0])})`;
  else if (mp4.length) out.media = `mp4×${mp4.length} (${hostOf(mp4[0])})`;
  else if (proxy.length) out.media = `api×${proxy.length} (${proxy[0].split('?')[0]})`;
  out.audio = [...new Set([...text.matchAll(/(Dublado|Legendado)/gi)].map((m) => m[1].toLowerCase()))].join('/');
  out.iframes = [...text.matchAll(/<iframe[^>]+src=["']([^"']+)["']/gi)].map((m) => m[1]);
  out.scripts = [...text.matchAll(/<script[^>]+src=["']([^"']+)["']/gi)].map((m) => m[1]);
  return out;
}

/** Comprueba un medio con el código del addon y anota idiomas del maestro. */
async function checkMedia(site, url, referer, label = '') {
  const kind = kindOf(url);
  if (kind === 'hls') {
    const info = await probeHls(url, { timeoutMs: TIMEOUT, referer }).catch((err) => ({ ok: false, reason: String(err?.message || err).slice(0, 40) }));
    row(site, `medio ${hostOf(url)}${label ? ` (${label})` : ''}`, {
      state: info.ok ? 'OK' : `falla:${info.reason || '?'}`,
      detail: info.ok ? `HLS${info.resolution ? ` ${info.resolution}` : ''} · idiomas=${(info.audio || []).join('/') || 'ninguno'} · ${hostOf(url)}` : short(info.reason || '', 50),
    });
    return info.ok;
  }
  const head = await headOf(site, url, referer);
  row(site, `medio ${hostOf(url)}${label ? ` (${label})` : ''}`, {
    http: head.status,
    state: head.status === 200 && /video|octet-stream|mpegurl/i.test(head.type) ? 'OK' : 'no-es-medio',
    detail: `${head.type || head.error || '?'}${head.length ? ` · ${Math.round(Number(head.length) / 1e6)} MB` : ''}${head.ranges ? ` · ranges=${head.ranges}` : ''}`,
  });
  return head.status === 200;
}

/* ------------------------------------------------------------------ *
 * 1. RedeFlixApi — reproductor por TMDB con pista dublado/legendado
 * ------------------------------------------------------------------ */

const REDEFLIX_HOSTS = ['https://redeflixapi.click', 'https://redeflixapi.bar'];

async function resolveRedeflix(site, base, path, step) {
  const pageUrl = `${base}${path}`;
  const page = await get(site, pageUrl, { Referer: `${base}/` });
  const info = describePlayer(page.text);
  const ticket = /var\s+playbackResolveTicket\s*=\s*"([A-Za-z0-9._~-]+)"/.exec(page.text)?.[1] || '';
  const resolveUrl = /var\s+playbackResolveUrl\s*=\s*"([^"\s]+)"/.exec(page.text)?.[1] || '';
  row(site, `${step} ${hostOf(base)}${path}`, {
    http: page.status,
    state: ticket ? 'ticket' : (info.gate ? `bloqueado:${info.gate}` : 'sin-ticket'),
    detail: `${page.type || page.error || '?'} · ${page.text.length}B${ticket ? ' · ticket firmado' : ''}${resolveUrl ? ` · resolve=${hostOf(new URL(resolveUrl, pageUrl).href)}` : ''}${info.audio ? ` · audio=${info.audio}` : ''}`,
  });
  if (!ticket) return;

  const origin = new URL(pageUrl).origin;
  const endpoint = resolveUrl ? new URL(resolveUrl, pageUrl).href : `${origin}/playback-resolve.php`;
  const tracks = [['default', 'dublado'], ['legendado', 'legendado']];
  for (const [server, label] of tracks) {
    const first = await postJson(site, endpoint, { ticket, server }, { origin, referer: pageUrl });
    let mediaUrl = first.data?.url || '';
    let detail = `HTTP ${first.status} · url=${mediaUrl ? 'sí' : 'no'}`;
    if (!mediaUrl && first.data?.launchTicket) {
      const second = await postJson(site, `${origin}/playerkys/source.php`, { ticket: first.data.launchTicket },
        { origin, referer: `${origin}/playerkys/index.html` });
      mediaUrl = second.data?.url || '';
      detail += ` · launchTicket → source.php HTTP ${second.status} · url=${mediaUrl ? 'sí' : 'no'}`;
    }
    if (!mediaUrl) {
      row(site, `${step} pista ${label}`, { http: first.status, state: 'sin-medio', detail: `${detail} · ${short(first.data?.error || first.text, 50)}` });
      continue;
    }
    row(site, `${step} pista ${label}`, { http: first.status, state: 'OK', detail: `${detail} · ${kindOf(mediaUrl)} · ${hostOf(mediaUrl)}` });
    await checkMedia(site, mediaUrl, pageUrl, label);
    if (label === 'dublado') return; // con la pista dublada basta para decidir
  }
}

async function probeRedeflix() {
  const site = 'redeflix';
  for (const base of REDEFLIX_HOSTS) {
    await resolveRedeflix(site, base, `/filme/${MOVIE.tmdb}`, 'película');
    await resolveRedeflix(site, base, `/serie/${SERIES.tmdb}/${SERIES.season}/${SERIES.episode}`, 'serie');
  }
}

/* ------------------------------------------------------------------ *
 * 2. Panel de StartFlix (`painel-aso.sbs`) — por TMDB/IMDb, sin catálogo
 * ------------------------------------------------------------------ */

function playersOf(html, pageUrl) {
  const text = String(html || '');
  const found = [];
  for (const m of text.matchAll(/data-source=["']([^"']+)["']/gi)) found.push(m[1]);
  for (const m of text.matchAll(/<iframe[^>]+src=["']([^"']+)["']/gi)) found.push(m[1]);
  for (const m of text.matchAll(/play\(\s*(\{[\s\S]{0,600}?\})\s*\)/gi)) {
    const url = /["']?url["']?\s*:\s*["']([^"']+)["']/.exec(m[1])?.[1];
    if (url) found.push(url);
  }
  const out = [];
  for (const raw of found) {
    try { out.push(new URL(raw, pageUrl).href); } catch { /* URL inválida */ }
  }
  return [...new Set(out)];
}

async function probePainel() {
  const site = 'painel';
  const base = 'https://www.painel-aso.sbs';
  const targets = [
    ['película', `${base}/filme/${MOVIE.imdb}`],
    ['serie', `${base}/embed/${SERIES.tmdb}`],
  ];
  for (const [label, url] of targets) {
    const page = await get(site, url, { Referer: 'https://www.startflix.biz/' });
    const players = playersOf(page.text, page.url);
    const info = describePlayer(page.text);
    const seasonIds = [...new Set([...page.text.matchAll(/data-season-id=["']([^"']+)["']/gi)].map((m) => m[1]))];
    const epIds = [...new Set([...page.text.matchAll(/data-episode-id=["']([^"']+)["']/gi)].map((m) => m[1]))];
    row(site, `${label} ${new URL(url).pathname}`, {
      http: page.status,
      state: players.length ? 'OK' : (info.gate ? `bloqueado:${info.gate}` : 'sin-reproductores'),
      detail: `reproductores=${players.length} · hosts=${[...new Set(players.map(hostOf))].slice(0, 4).join(',') || '—'} · audio=${info.audio || '?'}${seasonIds.length ? ` · temporadas=${seasonIds.length}` : ''}${epIds.length ? ` · eps=${epIds.length}` : ''} · ${page.text.length}B`,
    });

    // El episodio de la serie vive en /episodio/{id} del propio panel.
    let episodeUrl = null;
    if (label === 'serie' && epIds.length) {
      episodeUrl = `${new URL(url).origin}/episodio/${epIds[0]}`;
      const ep = await get(site, episodeUrl, { Referer: url });
      const epPlayers = playersOf(ep.text, ep.url);
      row(site, 'episodio /episodio/{id}', {
        http: ep.status,
        state: epPlayers.length ? 'OK' : 'sin-reproductores',
        detail: `reproductores=${epPlayers.length} · hosts=${[...new Set(epPlayers.map(hostOf))].slice(0, 4).join(',') || '—'} · audio=${describePlayer(ep.text).audio || '?'}`,
      });
      players.length = 0;
      players.push(...epPlayers);
    }

    // Se resuelve con el código del addon: `OK` significa integrable tal cual.
    for (const player of players.slice(0, 3)) {
      const kind = extractorFor(player);
      if (!kind) {
        const described = describePlayer(player);
        row(site, `reproductor ${hostOf(player)}`, { state: 'no-soportado', detail: `${new URL(player).pathname.slice(0, 40)} · ${described.media || 'sin medio visible'}` });
        if (/\.m3u8/.test(player)) await checkMedia(site, player, url);
        continue;
      }
      if (kind === 'opaque') { row(site, `reproductor ${hostOf(player)}`, { state: 'opaco', detail: 'muro JS, se descarta' }); continue; }
      const result = await extractEmbed(player, { provider: 'painel', timeoutMs: TIMEOUT, referer: url }).catch((err) => ({ ok: false, sources: [], reason: String(err?.message || err).slice(0, 40) }));
      row(site, `visor ${kind} ${hostOf(player)}`, {
        state: result.ok ? 'OK' : `falla:${result.reason || '?'}`,
        detail: result.ok
          ? `${result.sources.length} fuentes · ${result.sources.map((s) => `${s.kind}${s.label ? `(${s.label})` : ''}`).join('/')}`
          : short(result.reason || '', 50),
      });
      const best = (result.sources || []).find((s) => s.kind === 'hls') || (result.sources || [])[0];
      if (best?.url) await checkMedia(site, best.url, player, kind);
    }
  }
}

/* ------------------------------------------------------------------ *
 * 3. Pomfy — API JSON por TMDB (fuentes Byse)
 * ------------------------------------------------------------------ */

async function probePomfy() {
  const site = 'pomfy';
  const base = 'https://pomfy.my';
  const ids = await get(site, `${base}/api/catalogo-ids`, { Accept: 'application/json' });
  const catalog = json(ids) || {};
  row(site, 'API /api/catalogo-ids', {
    http: ids.status,
    state: catalog.filmes?.length || catalog.series?.length ? 'OK' : 'sin-json',
    detail: `filmes=${catalog.filmes?.length ?? 0} · series=${catalog.series?.length ?? 0} · Matrix=${(catalog.filmes || []).map(String).includes(String(MOVIE.tmdb))} · BreakingBad=${(catalog.series || []).map(String).includes(String(SERIES.tmdb))}`,
  });

  const calls = [
    ['película', `${base}/api/watch-sources?id=${MOVIE.tmdb}&tipo=filme`],
    ['serie', `${base}/api/watch-sources?id=${SERIES.tmdb}&tipo=serie&temporada=${SERIES.season}&episodio=${SERIES.episode}`],
  ];
  for (const [label, url] of calls) {
    const res = await get(site, url, { Accept: 'application/json' });
    const payload = json(res);
    const sources = payload?.sources || [];
    row(site, `API /watch-sources (${label})`, {
      http: res.status,
      state: sources.length ? 'OK' : 'sin-fuentes',
      detail: sources.length
        ? `${sources.length} fuentes · modo=${payload.mode || '?'} · claves=${Object.keys(sources[0] || {}).join('/')} · hosts=${[...new Set(sources.map((s) => hostOf(s.url || '')))].slice(0, 3).join(',')}`
        : `${res.type} · ${short(res.text, 60)}`,
    });
    for (const source of sources.slice(0, 2)) {
      const raw = source.url || '';
      if (!raw) continue;
      const kind = extractorFor(raw);
      row(site, `fuente ${hostOf(raw)}`, { state: kind || 'no-soportado', detail: `${new URL(raw).pathname.slice(0, 40)} · idioma=${source.audio || source.lang || '?'} · ${kind ? `extractor=${kind}` : 'sin extractor'}` });
      if (!kind || kind === 'opaque') continue;
      const result = await extractEmbed(raw, { provider: 'pomfy', timeoutMs: TIMEOUT, referer: `${base}/` }).catch((err) => ({ ok: false, sources: [], reason: String(err?.message || err).slice(0, 40) }));
      row(site, `visor ${kind} (${label})`, {
        state: result.ok ? 'OK' : `falla:${result.reason || '?'}`,
        detail: result.ok ? `${result.sources.length} fuentes · ${result.sources.map((s) => s.kind).join('/')}` : short(result.reason || '', 50),
      });
      const best = (result.sources || []).find((s) => s.kind === 'hls') || (result.sources || [])[0];
      if (best?.url) await checkMedia(site, best.url, raw, label);
    }
  }
}

/* ------------------------------------------------------------------ *
 * 4. AnimesDigital — HLS tras el visor `api.anivideo.net`
 * ------------------------------------------------------------------ */

async function probeAnimesDigital() {
  const site = 'animesdigital';
  const base = 'https://animesdigital.org';
  const search = await get(site, `${base}/?s=${encodeURIComponent(ANIME.query)}`, { Referer: `${base}/` });
  const slugs = [...new Set([...search.text.matchAll(/href=["']https?:\/\/animesdigital\.org\/(?:anime|desenho)\/([a-z])\/([a-z0-9-]+)["']/gi)].map((m) => `${m[1]}/${m[2]}`))];
  const slug = slugs.find((s) => /naruto-shippuden(?!-movie)/.test(s)) || slugs.find((s) => /naruto/.test(s)) || slugs[0];
  row(site, 'buscador /?s=', { http: search.status, state: slug ? 'OK' : 'sin-fichas', detail: slug ? `fichas=${slugs.length} · ${slug}` : short(search.text, 50) });
  if (!slug) return;

  const page = await get(site, `${base}/anime/${slug}`, { Referer: `${base}/` });
  const videos = [...new Set([...page.text.matchAll(/href=["']https?:\/\/animesdigital\.org\/video\/([a-z])\/(\d+)\/?["']/gi)].map((m) => `${m[1]}/${m[2]}`))];
  const pagination = [...new Set([...page.text.matchAll(/href=["']([^"']*\/page\/\d+\/?)["']/gi)].map((m) => m[1]))];
  row(site, 'ficha /anime/{kind}/{slug}', {
    http: page.status,
    state: videos.length ? 'OK' : 'sin-episodios',
    detail: `eps=${videos.length} · paginación=${pagination.length} · audio=${describePlayer(page.text).audio || '?'} · ${videos.slice(0, 3).join(' ')}`,
  });
  const target = videos[0];
  if (!target) return;

  const epUrl = `${base}/video/${target}/`;
  const ep = await get(site, epUrl, { Referer: `${base}/anime/${slug}` });
  const cdn = [...ep.text.matchAll(/https?:\/\/api\.anivideo\.net\/[^\s"'\\]+/gi)].map((m) => m[0]);
  const media = [...ep.text.matchAll(/https?:\/\/[^\s"'\\]+?\.(?:m3u8|mp4)[^\s"'\\]*/gi)].map((m) => m[0]);
  const iframes = [...ep.text.matchAll(/<iframe[^>]+src=["']([^"']+)["']/gi)].map((m) => m[1]);
  row(site, 'episodio /video/{kind}/{id}', {
    http: ep.status,
    state: cdn.length || media.length ? 'OK' : 'sin-medio',
    detail: `anivideo=${cdn.length} · medios=${media.length} · iframes=${iframes.length}(${[...new Set(iframes.map((f) => { try { return hostOf(new URL(f, epUrl)); } catch { return '?'; } }))].join(',') || '—'}) · ${ep.text.length}B`,
  });

  const candidate = cdn[0] || media.find((u) => kindOf(u) === 'hls') || media[0];
  if (!candidate) return;
  const info = describePlayer(ep.text);
  row(site, `cdn ${hostOf(candidate)}`, { state: 'pendiente', detail: `${kindOf(candidate)} · ${new URL(candidate).pathname.slice(0, 50)} · audio=${info.audio || '?'}` });
  await checkMedia(site, candidate, epUrl, 'anivideo');
}

/* ------------------------------------------------------------------ *
 * 5. AnimeDrive — MP4 directo (`mangas.cloud`)
 * ------------------------------------------------------------------ */

async function probeAnimeDrive() {
  const site = 'animedrive';
  const base = 'https://animesdrive.cloud';
  const search = await get(site, `${base}/?s=${encodeURIComponent(ANIME.query)}`, { Referer: `${base}/` });
  const links = [...new Set([...search.text.matchAll(/href=["'](https?:\/\/animesdrive[^"']*\/animes?\/[a-z0-9-]+\/?)["']/gi)].map((m) => m[1]))];
  const title = links.find((u) => /dublado/.test(u)) || links[0];
  row(site, 'buscador /?s=', { http: search.status, state: title ? 'OK' : 'sin-fichas', detail: title ? `fichas=${links.length} · ${new URL(title).pathname}` : short(search.text, 50) });
  if (!title) return;

  const page = await get(site, title, { Referer: `${base}/` });
  const eps = [...new Set([...page.text.matchAll(/href=["'](https?:\/\/animesdrive[^"']*\/episodio\/[a-z0-9-]+\/?)["']/gi)].map((m) => m[1]))];
  row(site, 'ficha → episodios', {
    http: page.status,
    state: eps.length ? 'OK' : 'sin-episodios',
    detail: `eps=${eps.length} · audio=${describePlayer(page.text).audio || (/dublado/.test(title) ? 'dublado (slug)' : '?')}`,
  });
  const epUrl = eps.find((u) => /episodio-0?1\/?$/.test(u)) || eps[0];
  if (!epUrl) return;

  const ep = await get(site, epUrl, { Referer: title });
  const media = [...ep.text.matchAll(/https?:\/\/[^\s"'\\]+?\.(?:m3u8|mp4)[^\s"'\\]*/gi)].map((m) => m[0]);
  const qualities = [...new Set([...ep.text.matchAll(/\b(1080|720|480|360)p\b/g)].map((m) => `${m[1]}p`))];
  row(site, 'episodio /episodio/{slug}', {
    http: ep.status,
    state: media.length ? 'OK' : 'sin-medio',
    detail: `medios=${media.length} · ${media.slice(0, 2).map((u) => `${kindOf(u)}@${hostOf(u)}`).join(' ')} · calidades=${qualities.join('/') || '?'}`,
  });
  const best = media.find((u) => kindOf(u) === 'mp4') || media[0];
  if (!best) return;
  await checkMedia(site, best, epUrl, 'con-referer');
  await checkMedia(site, best, undefined, 'sin-referer');
}

/* ------------------------------------------------------------------ *
 * 6. Visores por TMDB que usa StartFlix y alternativas multilingües
 * ------------------------------------------------------------------ */

async function probeEmbedHosts() {
  const targets = [
    ['vidsrc.sh', `https://vidsrc.sh/embed/movie/${MOVIE.imdb}`],
    ['vidsrc.sh', `https://vidsrc.sh/embed/tv/${SERIES.tmdb}/${SERIES.season}/${SERIES.episode}`],
    ['vidsrc.buzz', `https://vidsrc.buzz/embed/movie/${MOVIE.tmdb}`],
    ['vsembed.ru', `https://vsembed.ru/embed/movie/${MOVIE.imdb}`],
    ['streambetter.lat', `https://streambetter.lat/filme/${MOVIE.tmdb}`],
    ['azullog.top', `https://azullog.top/filme/${MOVIE.tmdb}`],
    ['embedwave.cc', `https://embedwave.cc/embed/movie/${MOVIE.tmdb}`],
  ];
  for (const [site, url] of targets) {
    const res = await get(site, url, { Referer: 'https://www.startflix.biz/' });
    const info = describePlayer(res.text);
    row(site, new URL(url).pathname, {
      http: res.status,
      state: info.media ? 'medio-visible' : (info.gate ? `bloqueado:${info.gate}` : (res.status ? 'sin-medio' : res.error || 'sin-respuesta')),
      detail: `${info.media || 'sin medio en el HTML'}${info.gate ? ` · barrera=${info.gate}` : ''}${info.audio ? ` · audio=${info.audio}` : ''} · iframes=${[...new Set(info.iframes.map((f) => { try { return hostOf(new URL(f, url)); } catch { return '?'; } }))].join(',') || '—'} · ${res.text.length}B`,
    });
    // Un iframe reconocible por el addon se resuelve de una vez.
    for (const frame of info.iframes.slice(0, 2)) {
      const absolute = new URL(frame, url).href;
      const kind = extractorFor(absolute);
      if (!kind || kind === 'opaque') continue;
      const result = await extractEmbed(absolute, { provider: site, timeoutMs: TIMEOUT, referer: url }).catch((err) => ({ ok: false, sources: [], reason: String(err?.message || err).slice(0, 40) }));
      row(site, `visor ${kind} ${hostOf(absolute)}`, {
        state: result.ok ? 'OK' : `falla:${result.reason || '?'}`,
        detail: result.ok ? `${result.sources.length} fuentes · ${result.sources.map((s) => s.kind).join('/')}` : short(result.reason || '', 50),
      });
      const best = (result.sources || []).find((s) => s.kind === 'hls') || (result.sources || [])[0];
      if (best?.url) await checkMedia(site, best.url, absolute, kind);
    }
  }
}

/* ------------------------------------------------------------------ *
 * Ejecución
 * ------------------------------------------------------------------ */

const CANDIDATES = [
  ['redeflix', probeRedeflix],
  ['painel', probePainel],
  ['pomfy', probePomfy],
  ['animesdigital', probeAnimesDigital],
  ['animedrive', probeAnimeDrive],
  ['embeds', probeEmbedHosts],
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
    '# Candidatas PT-BR, segunda tanda',
    '',
    `Medido desde el runner el ${new Date().toISOString()} en ${((Date.now() - started) / 1000).toFixed(1)} s.`,
    'Se resuelve con el código del addon (`extractEmbed`, `probeHls`): un `OK` significa integrable tal cual.',
    '',
    '| Fuente | Paso | HTTP | Resultado | Detalle |',
    '|---|---|---|---|---|',
  ];
  for (const r of rows) md.push(`| ${r.site} | ${r.step} | ${r.http ?? '—'} | ${r.state} | ${r.detail || '—'} |`);
  md.push('', '## Peticiones por fuente', '', '| Fuente | Peticiones |', '|---|---|');
  for (const [site, count] of [...counter.entries()].sort((a, b) => b[1] - a[1])) md.push(`| ${site} | ${count} |`);
  md.push('', 'Controles: Matrix (TMDB 603 / tt0133093), Breaking Bad 1x01 (TMDB 1396), anime «naruto».',
    'No se descargan segmentos de vídeo ni se imprimen URLs firmadas ni tickets.');
  fs.writeFileSync('.probe/br-probe2.md', `${md.join('\n')}\n`);
  console.log(`\n${md.slice(5).join('\n')}`);
}

main().catch((err) => { console.error(err); process.exit(1); });
