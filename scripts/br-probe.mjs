#!/usr/bin/env node
/**
 * Sonda de candidatas brasileñas (PT-BR), estilo «Vimeus».
 *
 * Objetivo: medir fuentes **en portugués de Brasil** que se parezcan a lo que el
 * addon ya usa —una API pública direccionable por TMDB/IMDb que declare idioma
 * y calidad, y entregue un HLS/MP4 sin abrir un navegador— para decidir cuáles
 * se integran como claves nuevas del registro.
 *
 * Las candidatas salen de dos addons PT-BR de referencia (JOAO2666/addon-nuvio y
 * alvarorichard/GoAnime) más la API documentada de SuperFlixAPI. Se mide la
 * cadena completa de cada una con los controles habituales y se anota: estado
 * HTTP, si la respuesta es JSON legible, qué **audio** declara la ficha
 * («Dublado»/«Legendado»), la calidad, el host del medio y cuántas peticiones
 * costó. No se descargan segmentos de vídeo ni se imprimen URLs firmadas: de un
 * manifiesto HLS se leen solo las primeras líneas, para distinguir un maestro
 * real de una página de reproductor y para ver si declara pista portuguesa.
 *
 * Uso:
 *   node scripts/br-probe.mjs            # escribe .probe/br-probe.md
 *   node scripts/br-probe.mjs --solo=pobreflix,animefire
 */

import fs from 'node:fs';

const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/141.0.0.0 Safari/537.36';
const HEADERS = { 'User-Agent': UA, Accept: 'application/json,text/html;q=0.9,*/*;q=0.8', 'Accept-Language': 'pt-BR,pt;q=0.9' };
const TIMEOUT = 14_000;
const MAX_BODY = 700 * 1024;

/* ------------------------------------------------------------------ *
 * Controles
 * ------------------------------------------------------------------ */

const MOVIE = { tmdb: 603, imdb: 'tt0133093', title: 'Matrix', year: 1999 };
const SERIES = { tmdb: 1396, imdb: 'tt0903747', title: 'Breaking Bad', year: 2008, season: 1, episode: 1 };
const ANIME = { query: 'naruto', title: 'Naruto', season: 1, episode: 1 };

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

/** Sigue un salto sin descargar el cuerpo: sirve para los endpoints de descarga. */
async function redirectOf(site, url, headers = {}) {
  tick(site);
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT);
  try {
    const res = await fetch(url, { method: 'HEAD', redirect: 'manual', signal: controller.signal, headers: { ...HEADERS, ...headers } });
    return { status: res.status, location: res.headers.get('location') || '' };
  } catch (err) {
    return { status: 0, location: '', error: err?.cause?.code || err?.name || String(err).slice(0, 40) };
  } finally {
    clearTimeout(timer);
  }
}

const json = (res) => { try { return JSON.parse(res.text); } catch { return null; } };
const hostOf = (url) => { try { return new URL(url).hostname; } catch { return '?'; } };
const extOf = (url) => { const m = /\.([a-z0-9]{2,5})(?:[?#]|$)/i.exec(String(url || '').split('/').pop() || ''); return m ? m[1].toLowerCase() : ''; };
const short = (text, n = 70) => String(text || '').replace(/\s+/g, ' ').slice(0, n);

/** Qué clase de medio apunta una URL, sin abrirla. */
function kindOf(url) {
  const text = String(url || '');
  if (/\.m3u8([?#]|$)/i.test(text) || /type=hls/i.test(text)) return 'hls';
  if (/\.(mp4|m4v|mkv|webm|mov)([?#]|$)/i.test(text)) return 'mp4';
  if (/\.mpd([?#]|$)/i.test(text)) return 'dash';
  return extOf(text) ? extOf(text) : 'desconocido';
}

/**
 * Lee el principio de un manifiesto HLS para comprobar que es un maestro de
 * verdad y para ver qué idiomas declara. No imprime la URL ni baja segmentos.
 */
async function masterInfo(site, url, referer) {
  const res = await get(site, url, { Accept: 'application/vnd.apple.mpegurl,*/*', ...(referer ? { Referer: referer } : {}) });
  const head = res.text.slice(0, 4000);
  if (!head.includes('#EXTM3U')) {
    return { ok: false, detail: `${res.status} ${res.type || 'sin-content-type'} · ${short(head, 40)}` };
  }
  const variants = (head.match(/#EXT-X-STREAM-INF/g) || []).length;
  const langs = [...new Set([...head.matchAll(/LANGUAGE="([^"]+)"/g)].map((m) => m[1]))];
  const names = [...new Set([...head.matchAll(/NAME="([^"]+)"/g)].map((m) => m[1]))];
  return {
    ok: true,
    variants,
    langs,
    names,
    detail: `HLS maestro · variantes=${variants}${langs.length ? ` · LANGUAGE=${langs.join('/')}` : ''}${names.length ? ` · NAME=${names.join('/')}` : ''} · ${hostOf(url)}`,
  };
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

/** Audio declarado por la ficha, normalizado a lo que el addon pinta. */
function audioLabel(...texts) {
  const plain = texts.filter(Boolean).join(' ')
    .normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  if (/dubl|dub\b|dubbed/.test(plain)) return 'Dublado';
  if (/legend|leg\b|subtitl|sub\b/.test(plain)) return 'Legendado';
  const raw = texts.filter(Boolean)[0];
  return raw ? short(raw, 20) : 'sin-declarar';
}

/* ------------------------------------------------------------------ *
 * 1. Pobreflix — API JSON propia con TMDB, audio y calidad declarados
 * ------------------------------------------------------------------ */

const POBREFLIX_HOSTS = ['https://pobreflixtvfree.cc', 'https://pobreflixtv.gay', 'https://www.pobreflixtv.sale'];

/** Saca el JSON embebido en `<script id="…">` de las fichas. */
function embeddedJson(html, id) {
  const re = new RegExp(`<script[^>]+id=["']?${id}["']?[^>]*>([\\s\\S]*?)</script>`, 'i');
  const m = re.exec(String(html || ''));
  if (!m) return null;
  try { return JSON.parse(m[1].trim()); } catch { return null; }
}

function serversOf(payload) {
  const grouped = payload?.servers || {};
  const out = [];
  for (const [group, list] of Object.entries(grouped)) {
    for (const server of Array.isArray(list) ? list : []) {
      out.push({ ...server, group, audio: server.audio || group });
    }
  }
  if (!out.length && Array.isArray(payload?.servers)) out.push(...payload.servers);
  return out;
}

async function probePobreflix() {
  const site = 'pobreflix';
  let base = '';
  for (const host of POBREFLIX_HOSTS) {
    const alive = await get(site, `${host}/api?action=catalog&type=movie&limit=3&search=${encodeURIComponent(MOVIE.title)}`, { Accept: 'application/json', Referer: `${host}/` });
    const items = json(alive)?.items || [];
    row(site, `catálogo ${hostOf(host)}`, {
      http: alive.status,
      state: items.length ? 'OK' : (alive.error || 'sin-json'),
      detail: items.length
        ? `items=${items.length} · audio=${items.slice(0, 3).map((i) => audioLabel(i.audio)).join('/')} · tmdb=${items.slice(0, 3).map((i) => i.tmdb_id || '?').join('/')}`
        : `${alive.error || alive.type || 'sin-respuesta'} · ${short(alive.text, 40)}`,
    });
    if (items.length && !base) base = host;
  }
  if (!base) return;

  // Película: catálogo → ficha → servidores → medio final.
  const movieSearch = await get(site, `${base}/api?action=catalog&type=movie&limit=10&sort=recent&search=${encodeURIComponent(MOVIE.title)}`, { Accept: 'application/json', Referer: `${base}/` });
  const movieItem = (json(movieSearch)?.items || []).find((i) => Number(i.tmdb_id) === MOVIE.tmdb) || (json(movieSearch)?.items || [])[0];
  if (!movieItem) { row(site, 'película /api catalog', { http: movieSearch.status, state: 'sin-ficha', detail: short(movieSearch.text, 60) }); return; }
  row(site, 'película /api catalog', {
    http: movieSearch.status,
    state: 'OK',
    detail: `${movieItem.name || movieItem.slug} · tmdb=${movieItem.tmdb_id} · audio=${audioLabel(movieItem.audio)} · slug=${movieItem.slug}`,
  });

  const moviePage = await get(site, `${base}/filme/${encodeURIComponent(movieItem.slug)}.html`, { Referer: `${base}/` });
  const movieData = embeddedJson(moviePage.text, 'initialMovieData');
  const movieServers = serversOf(movieData);
  row(site, 'película initialMovieData', {
    http: moviePage.status,
    state: movieServers.length ? 'OK' : (movieData ? 'sin-servidores' : 'sin-json-embebido'),
    detail: movieServers.length
      ? `${movieServers.length} servidores · audio=${[...new Set(movieServers.map((s) => audioLabel(s.audio)))].join('/')} · calidad=${[...new Set(movieServers.map((s) => s.quality).filter(Boolean))].join('/') || '?'} · medio=${[...new Set(movieServers.map((s) => kindOf(s.url || s.download)))].join('/')}`
      : `${moviePage.type} · ${short(moviePage.text, 50)}`,
  });

  const first = movieServers.find((s) => s.download || s.url);
  if (first) {
    const target = first.download || first.url;
    if (/^https?:/.test(target) && !target.startsWith(base)) {
      const media = await masterInfo(site, target, `${base}/`);
      row(site, `medio ${hostOf(target)}`, { http: media.ok ? 200 : 0, state: media.ok ? 'OK' : 'no-es-hls', detail: media.detail });
    } else {
      const jump = await redirectOf(site, target, { Referer: `${base}/` });
      const final = jump.location ? new URL(jump.location, target).href : '';
      row(site, 'endpoint de descarga', {
        http: jump.status,
        state: final ? 'OK' : 'sin-salto',
        detail: final ? `302 → ${hostOf(final)} · ${kindOf(final)}` : short(jump.error || 'sin Location', 50),
      });
      if (final && kindOf(final) === 'hls') {
        const media = await masterInfo(site, final, `${base}/`);
        row(site, `medio ${hostOf(final)}`, { state: media.ok ? 'OK' : 'no-es-hls', detail: media.detail });
      }
    }
  }

  // Serie: catálogo → ficha → episodio → servidores.
  const seriesSearch = await get(site, `${base}/api?action=catalog&type=series&limit=10&sort=recent&search=${encodeURIComponent(SERIES.title)}`, { Accept: 'application/json', Referer: `${base}/` });
  const seriesItem = (json(seriesSearch)?.items || []).find((i) => Number(i.tmdb_id) === SERIES.tmdb) || (json(seriesSearch)?.items || [])[0];
  if (!seriesItem) { row(site, 'serie /api catalog', { http: seriesSearch.status, state: 'sin-ficha', detail: short(seriesSearch.text, 60) }); return; }
  row(site, 'serie /api catalog', {
    http: seriesSearch.status,
    state: 'OK',
    detail: `${seriesItem.name || seriesItem.slug} · tmdb=${seriesItem.tmdb_id} · audio=${audioLabel(seriesItem.audio)}`,
  });

  const seriesPage = await get(site, `${base}/serie/${encodeURIComponent(seriesItem.slug)}.html`, { Referer: `${base}/` });
  const seriesData = embeddedJson(seriesPage.text, 'initialSeriesData');
  const episodes = seriesData?.episodes || [];
  row(site, 'serie initialSeriesData', {
    http: seriesPage.status,
    state: episodes.length ? 'OK' : (seriesData ? 'sin-episodios' : 'sin-json-embebido'),
    detail: episodes.length
      ? `${episodes.length} eps · temporadas=${(seriesData.seasons || []).length} · audio=${[...new Set(episodes.map((e) => audioLabel(e.audio)))].join('/')} · disponibles=${episodes.filter((e) => e.available !== false).length}`
      : `${seriesPage.type} · ${short(seriesPage.text, 50)}`,
  });

  const wanted = episodes.find((e) => Number(e.season) === SERIES.season && Number(e.episode) === SERIES.episode) || episodes[0];
  const epPath = wanted?.url || wanted?.path || `/assistir/${seriesItem.slug}-t${wanted?.season || 1}-ep${wanted?.episode || 1}.html`;
  const epPage = await get(site, new URL(epPath, base).href, { Referer: `${base}/` });
  const epData = embeddedJson(epPage.text, 'initialEpisodeData');
  const epServers = serversOf(epData);
  row(site, 'episodio initialEpisodeData', {
    http: epPage.status,
    state: epServers.length ? 'OK' : (epData ? 'sin-servidores' : 'sin-json-embebido'),
    detail: epServers.length
      ? `${epServers.length} servidores · audio=${[...new Set(epServers.map((s) => audioLabel(s.audio)))].join('/')} · calidad=${[...new Set(epServers.map((s) => s.quality).filter(Boolean))].join('/') || '?'}`
      : `${new URL(epPath, base).pathname} · ${short(epPage.text, 50)}`,
  });
}

/* ------------------------------------------------------------------ *
 * 2. AnimeFire — API JSON (`api.animefire.one`) que declara audio
 * ------------------------------------------------------------------ */

async function probeAnimeFire() {
  const site = 'animefire';
  const api = 'https://api.animefire.one';
  const search = await get(site, `${api}/animes/pesquisar?q=${encodeURIComponent(ANIME.query)}`, { Accept: 'application/json' });
  const data = json(search)?.data || [];
  row(site, 'API /animes/pesquisar', {
    http: search.status,
    state: data.length ? 'OK' : (search.error || 'sin-json'),
    detail: data.length
      ? `data=${data.length} · audio=${[...new Set(data.slice(0, 5).map((d) => audioLabel(d.audio)))].join('/')} · ${data.slice(0, 2).map((d) => `${short(d.id || d.slug || '?', 28)}`).join(' ')}`
      : `${search.type} · ${short(search.text, 50)}`,
  });
  const title = data.find((d) => /naruto/i.test(String(d.id || d.slug || JSON.stringify(d.titles || '')))) || data[0];
  if (!title) return;
  const id = title.id || title.slug;

  const anime = await get(site, `${api}/anime/${encodeURIComponent(id)}`, { Accept: 'application/json' });
  const episodes = json(anime)?.data?.episodes || [];
  row(site, 'API /anime/{id}', {
    http: anime.status,
    state: episodes.length ? 'OK' : 'sin-episodios',
    detail: episodes.length
      ? `${episodes.length} eps · ${episodes.slice(0, 2).map((e) => `${e.season ?? '?'}x${e.number ?? e.id}`).join(' ')}`
      : `${anime.type} · ${short(anime.text, 50)}`,
  });
  const episode = episodes.find((e) => Number(e.number) === ANIME.episode && Number(e.season || 1) === ANIME.season) || episodes[0];
  if (!episode) return;

  const playback = await get(site, `${api}/episode/${encodeURIComponent(episode.id)}`, { Accept: 'application/json' });
  const streams = json(playback)?.data?.streams || [];
  row(site, 'API /episode/{id}', {
    http: playback.status,
    state: streams.length ? 'OK' : 'sin-streams',
    detail: streams.length
      ? `${streams.length} streams · audio=${[...new Set(streams.map((s) => audioLabel(s.audio)))].join('/')} · qualities=${[...new Set(streams.flatMap((s) => s.qualities || []).map(String))].join('/') || '?'} · host=${hostOf(streams[0].url || '')}`
      : `${playback.type} · ${short(playback.text, 50)}`,
  });
  const stream = streams.find((s) => /dubl/i.test(String(s.audio || ''))) || streams[0];
  if (stream?.url) {
    const media = await masterInfo(site, stream.url, 'https://animefire.one/');
    row(site, `medio ${hostOf(stream.url)}`, { state: media.ok ? 'OK' : 'no-es-hls', detail: `${media.detail}${stream.audio ? ` · audio=${audioLabel(stream.audio)}` : ''}` });
  }
}

/* ------------------------------------------------------------------ *
 * 3. AnimesFHD — API JSON (`animesfhd.net/api`)
 * ------------------------------------------------------------------ */

async function probeAnimesFhd() {
  const site = 'animesfhd';
  const api = 'https://animesfhd.net/api';
  const search = await get(site, `${api}/series?pagination=1&page=1&per_page=10&q=${encodeURIComponent(ANIME.query)}`, { Accept: 'application/json' });
  const series = json(search)?.series || [];
  row(site, 'API /series?q=', {
    http: search.status,
    state: series.length ? 'OK' : (search.error || 'sin-json'),
    detail: series.length
      ? `series=${series.length} · audios=${[...new Set(series.slice(0, 4).flatMap((s) => (s.audios || []).map((a) => audioLabel(a))))].join('/')} · ${series.slice(0, 2).map((s) => `${short(s.title, 24)}(${s.year || '?'})`).join(' ')}`
      : `${search.type} · ${short(search.text, 50)}`,
  });
  const title = series.find((s) => /naruto/i.test(String(s.title || ''))) || series[0];
  if (!title) return;

  const detail = await get(site, `${api}/series/${title.id}?page=1&per_page=200`, { Accept: 'application/json' });
  const payload = json(detail) || {};
  const episodes = payload.episodes || [];
  row(site, 'API /series/{id}', {
    http: detail.status,
    state: episodes.length ? 'OK' : 'sin-episodios',
    detail: episodes.length
      ? `${episodes.length} eps · versiones=${(payload.versions || []).length} · audio=${[...new Set((payload.versions || []).map((v) => audioLabel(v.audio)))].join('/') || '?'}`
      : `${detail.type} · ${short(detail.text, 50)}`,
  });
  const episode = episodes.find((e) => Number(e.episode_number) === ANIME.episode) || episodes[0];
  if (!episode) return;

  const epDetail = await get(site, `${api}/episodes/${episode.id}`, { Accept: 'application/json' });
  const epPayload = json(epDetail) || {};
  const sources = epPayload.sources || epPayload.episode?.sources || [];
  row(site, 'API /episodes/{id}', {
    http: epDetail.status,
    state: sources.length ? 'OK' : (epPayload.episode ? 'sin-fuentes' : 'sin-json'),
    detail: sources.length
      ? `${sources.length} fuentes · nativas=${sources.filter((s) => s.native_video).length} · audio=${[...new Set(sources.map((s) => audioLabel(s.audio)))].join('/')} · hosts=${[...new Set(sources.map((s) => hostOf(s.url)))].slice(0, 3).join(',')}`
      : `${epDetail.type} · claves=${Object.keys(epPayload).join('/') || '—'}`,
  });
  const native = sources.find((s) => s.native_video) || sources[0];
  if (native?.url && kindOf(native.url) === 'hls') {
    const media = await masterInfo(site, native.url, 'https://animesfhd.net/');
    row(site, `medio ${hostOf(native.url)}`, { state: media.ok ? 'OK' : 'no-es-hls', detail: media.detail });
  }
}

/* ------------------------------------------------------------------ *
 * 4. StartFlix — buscador WordPress + panel con Dublado/Legendado
 * ------------------------------------------------------------------ */

function playersOf(html) {
  const text = String(html || '');
  const sources = [...text.matchAll(/data-source=["']([^"']+)["']/gi)].map((m) => m[1]);
  const inline = [...text.matchAll(/play\(\s*(\{[\s\S]{0,400}?\})\s*\)/gi)].map((m) => m[1]);
  const frames = [...text.matchAll(/<iframe[^>]+src=["']([^"']+)["']/gi)].map((m) => m[1]);
  return { sources, inline, frames };
}

async function probeStartFlix() {
  const site = 'startflix';
  const base = 'https://www.startflix.biz';
  const search = await get(site, `${base}/?s=${encodeURIComponent(MOVIE.title)}`, { Referer: `${base}/` });
  const titles = [...new Set([...search.text.matchAll(/href=["'](https?:\/\/[^"']*(?:startflix|painel)[^"']*\/(?:filmes|series)\/[a-z0-9-]+\/?)["']/gi)].map((m) => m[1]))];
  row(site, 'buscador /?s=', {
    http: search.status,
    state: titles.length ? 'OK' : (search.error || 'sin-fichas'),
    detail: titles.length ? `fichas=${titles.length} · ${titles.slice(0, 3).map((u) => new URL(u).pathname).join(' ')}` : `${search.type} · ${short(search.text, 50)}`,
  });
  const movie = titles.find((u) => u.includes('/filmes/')) || titles[0];
  if (!movie) return;

  const page = await get(site, movie, { Referer: `${base}/` });
  const frames = [...page.text.matchAll(/<iframe[^>]+src=["']([^"']+)["']/gi)].map((m) => m[1]);
  const panel = frames.find((f) => /\/(filme|embed)\//.test(f)) || frames[0] || '';
  row(site, 'ficha → panel', {
    http: page.status,
    state: panel ? 'OK' : 'sin-panel',
    detail: panel ? `${hostOf(panel)}${new URL(panel, page.url).pathname}` : `${page.type} · iframes=${frames.length}`,
  });
  if (!panel) return;

  const panelUrl = new URL(panel, page.url).href;
  const panelPage = await get(site, panelUrl, { Referer: `${base}/` });
  const players = playersOf(panelPage.text);
  const audioWords = [...new Set([...panelPage.text.matchAll(/(Dublado|Legendado)/gi)].map((m) => m[1].toLowerCase()))];
  row(site, `panel ${hostOf(panelUrl)}`, {
    http: panelPage.status,
    state: players.sources.length || players.frames.length ? 'OK' : 'sin-reproductores',
    detail: `botones=${players.sources.length} · iframes=${players.frames.length} · play()=${players.inline.length} · audio=${audioWords.join('/') || '?'} · hosts=${[...new Set([...players.sources, ...players.frames].map((u) => hostOf(new URL(u, panelUrl).href)))].slice(0, 4).join(',') || '—'}`,
  });

  // Serie: el panel declara temporadas y una tarjeta por audio.
  const seriesPanel = `https://www.painel-aso.sbs/embed/${SERIES.tmdb}`;
  const sp = await get(site, seriesPanel, { Referer: `${base}/` });
  const seasonIds = [...new Set([...sp.text.matchAll(/data-season-id=["']([^"']+)["']/gi)].map((m) => m[1]))];
  const epIds = [...new Set([...sp.text.matchAll(/data-episode-id=["']([^"']+)["']/gi)].map((m) => m[1]))];
  const spAudio = [...new Set([...sp.text.matchAll(/(Dublado|Legendado)/gi)].map((m) => m[1].toLowerCase()))];
  row(site, `panel serie /embed/{tmdb}`, {
    http: sp.status,
    state: seasonIds.length || epIds.length ? 'OK' : 'sin-temporadas',
    detail: `temporadas=${seasonIds.length} · eps=${epIds.length} · audio=${spAudio.join('/') || '?'} · ${short(sp.text, 40)}`,
  });
  const epId = epIds[0];
  if (!epId) return;
  const epPage = await get(site, `${hostOf(seriesPanel) === '?' ? seriesPanel : new URL(seriesPanel).origin}/episodio/${epId}`, { Referer: seriesPanel });
  const epPlayers = playersOf(epPage.text);
  row(site, 'episodio /episodio/{id}', {
    http: epPage.status,
    state: epPlayers.sources.length || epPlayers.frames.length ? 'OK' : 'sin-reproductores',
    detail: `botones=${epPlayers.sources.length} · iframes=${epPlayers.frames.length} · hosts=${[...new Set([...epPlayers.sources, ...epPlayers.frames].map((u) => { try { return hostOf(new URL(u, epPage.url)); } catch { return '?'; } }))].slice(0, 4).join(',') || '—'}`,
  });
}

/* ------------------------------------------------------------------ *
 * 5. SuperFlixAPI — reproductor por TMDB/IMDb (`superflixapi.boats`)
 * ------------------------------------------------------------------ */

async function probeSuperFlixApi() {
  const site = 'superflixapi';
  for (const base of ['https://superflixapi.boats', 'https://superflixapi.fun']) {
    const lista = await get(site, `${base}/lista?category=filme&type=tmdb&format=json&order=desc`, { Accept: 'application/json' });
    const ids = json(lista) || [];
    row(site, `catálogo ${hostOf(base)}`, {
      http: lista.status,
      state: Array.isArray(ids) && ids.length ? 'OK' : 'sin-json',
      detail: Array.isArray(ids) && ids.length ? `ids=${ids.length} · tiene Matrix=${ids.map(String).includes(String(MOVIE.tmdb))}` : short(lista.text, 50),
    });

    const movie = await get(site, `${base}/filme/${MOVIE.tmdb}`, { Referer: `${base}/` });
    const info = describePlayer(movie.text);
    row(site, `reproductor /filme/{tmdb} ${hostOf(base)}`, {
      http: movie.status,
      state: info.media ? 'OK' : (info.gate ? 'bloqueado' : 'sin-medio'),
      detail: `${info.media || 'sin-medio'}${info.gate ? ` · barrera=${info.gate}` : ''}${info.audio ? ` · audio=${info.audio}` : ''} · ${movie.type} ${movie.text.length}B`,
    });

    const episode = await get(site, `${base}/serie/${SERIES.tmdb}/${SERIES.season}/${SERIES.episode}`, { Referer: `${base}/` });
    const epInfo = describePlayer(episode.text);
    row(site, `reproductor /serie/{tmdb}/{s}/{e} ${hostOf(base)}`, {
      http: episode.status,
      state: epInfo.media ? 'OK' : (epInfo.gate ? 'bloqueado' : 'sin-medio'),
      detail: `${epInfo.media || 'sin-medio'}${epInfo.gate ? ` · barrera=${epInfo.gate}` : ''}${epInfo.audio ? ` · audio=${epInfo.audio}` : ''} · ${episode.type} ${episode.text.length}B`,
    });
  }
}

/** Qué hay dentro de una página de reproductor, sin abrirla en un navegador. */
function describePlayer(html) {
  const text = String(html || '');
  const out = { media: '', gate: '', audio: '' };
  if (/cf-turnstile|turnstile\.render|challenges\.cloudflare/i.test(text)) out.gate = 'turnstile';
  else if (/just a moment|cf_chl|__cf_bm/i.test(text)) out.gate = 'cloudflare';
  const m3u8 = [...text.matchAll(/https?:\/\/[^\s"'\\]+?\.m3u8[^\s"'\\]*/gi)].map((m) => m[0]);
  const proxy = [...text.matchAll(/(\/api\/(?:proxy|extract)\?[^\s"'\\]+)/gi)].map((m) => m[1]);
  const mp4 = [...text.matchAll(/https?:\/\/[^\s"'\\]+?\.mp4[^\s"'\\]*/gi)].map((m) => m[0]);
  if (m3u8.length) out.media = `m3u8×${m3u8.length} (${hostOf(m3u8[0])})`;
  else if (proxy.length) out.media = `api×${proxy.length} (${proxy[0].split('?')[0]})`;
  else if (mp4.length) out.media = `mp4×${mp4.length} (${hostOf(mp4[0])})`;
  const audio = [...new Set([...text.matchAll(/(Dublado|Legendado)/gi)].map((m) => m[1].toLowerCase()))];
  out.audio = audio.join('/');
  return out;
}

/* ------------------------------------------------------------------ *
 * 6. AnimesDigital — HLS directo (`animesdigital.org`)
 * ------------------------------------------------------------------ */

async function probeAnimesDigital() {
  const site = 'animesdigital';
  const base = 'https://animesdigital.org';
  const search = await get(site, `${base}/?s=${encodeURIComponent(ANIME.query)}`, { Referer: `${base}/` });
  const slugs = [...new Set([...search.text.matchAll(/href=["']https?:\/\/animesdigital\.org\/(?:anime|desenho)\/[a-z]\/([a-z0-9-]+)["']/gi)].map((m) => m[1]))];
  row(site, 'buscador /?s=', {
    http: search.status,
    state: slugs.length ? 'OK' : (search.error || 'sin-fichas'),
    detail: slugs.length ? `fichas=${slugs.length} · ${slugs.slice(0, 3).join(' ')}` : `${search.type} · ${short(search.text, 50)}`,
  });
  const slug = slugs.find((s) => /naruto/i.test(s)) || slugs[0];
  if (!slug) return;
  const page = await get(site, `${base}/anime/a/${slug}`, { Referer: `${base}/` });
  const videos = [...new Set([...page.text.matchAll(/href=["']https?:\/\/animesdigital\.org\/video\/([a-z])\/(\d+)\/?["']/gi)].map((m) => `${m[1]}/${m[2]}`))];
  row(site, 'ficha /anime/a/{slug}', {
    http: page.status,
    state: videos.length ? 'OK' : 'sin-episodios',
    detail: videos.length ? `eps=${videos.length} · ${videos.slice(0, 3).join(' ')}` : `${page.type} · ${short(page.text, 50)}`,
  });
  const target = videos[0];
  if (!target) return;
  const ep = await get(site, `${base}/video/${target}/`, { Referer: `${base}/anime/a/${slug}` });
  const media = [...ep.text.matchAll(/https?:\/\/[^\s"'\\]+?\.(?:m3u8|mp4)[^\s"'\\]*/gi)].map((m) => m[0]);
  row(site, 'episodio /video/{kind}/{id}', {
    http: ep.status,
    state: media.length ? 'OK' : 'sin-medio',
    detail: media.length ? `${media.length} medios · ${kindOf(media[0])} · ${hostOf(media[0])}` : `${ep.type} · ${short(ep.text, 50)}`,
  });
  if (media.length && kindOf(media[0]) === 'hls') {
    const info = await masterInfo(site, media[0], `${base}/`);
    row(site, `medio ${hostOf(media[0])}`, { state: info.ok ? 'OK' : 'no-es-hls', detail: info.detail });
  }
}

/* ------------------------------------------------------------------ *
 * 7. Videasy BR — `api.videasy.net/superflix` (HLS multi-áudio)
 * ------------------------------------------------------------------ */

async function probeVideasyBr() {
  const site = 'videasy-br';
  const title = encodeURIComponent(encodeURIComponent(MOVIE.title).replace(/\+/g, '%20'));
  const url = `https://api.videasy.net/superflix/sources-with-title?title=${title}&mediaType=movie&year=${MOVIE.year}&tmdbId=${MOVIE.tmdb}&imdbId=${MOVIE.imdb}`;
  const res = await get(site, url, { Referer: 'https://player.videasy.net/', Origin: 'https://player.videasy.net' });
  const encrypted = res.text && !res.text.startsWith('{') ? res.text.trim() : '';
  row(site, 'api /superflix/sources-with-title', {
    http: res.status,
    state: encrypted ? 'OK' : 'sin-payload',
    detail: encrypted ? `payload=${encrypted.length}B (cifrado)` : `${res.type} · ${short(res.text, 60)}`,
  });
  if (!encrypted) return;
  const dec = await get(site, 'https://enc-dec.app/api/dec-videasy',
    { 'Content-Type': 'application/json', Accept: 'application/json' },
    { method: 'POST', body: JSON.stringify({ text: encrypted, id: String(MOVIE.tmdb) }) });
  const sources = json(dec)?.result?.sources || [];
  row(site, 'descifrado enc-dec.app', {
    http: dec.status,
    state: sources.length ? 'OK' : 'sin-fuentes',
    detail: sources.length
      ? `${sources.length} fuentes · calidad=${sources.map((s) => s.quality).join('/')} · host=${hostOf(sources[0].url || '')}`
      : `${dec.type} · ${short(dec.text, 60)}`,
  });
  if (!sources.length) return;
  const info = await masterInfo(site, sources[0].url, 'https://player.videasy.net/');
  row(site, `medio ${hostOf(sources[0].url)}`, { state: info.ok ? 'OK' : 'no-es-hls', detail: info.detail });
}

/* ------------------------------------------------------------------ *
 * 8. RedeCanais — espejo vivo `redecanaishd.diy`
 * ------------------------------------------------------------------ */

async function probeRedeCanais() {
  const site = 'redecanais';
  const base = 'https://www.redecanaishd.diy';
  const search = await get(site, `${base}/pesquisar/?p=${encodeURIComponent(MOVIE.title)}`, { Referer: `${base}/` });
  const links = [...new Set([...search.text.matchAll(/href=["'](https?:\/\/[^"']+\/(?:filmes|series|animes)\/online\/[a-z0-9-]+\/?)["']/gi)].map((m) => m[1]))];
  row(site, 'buscador /pesquisar/?p=', {
    http: search.status,
    state: links.length ? 'OK' : (search.error || 'sin-fichas'),
    detail: links.length ? `fichas=${links.length} · ${links.slice(0, 2).map((u) => new URL(u).pathname).join(' ')}` : `${search.type} · ${short(search.text, 50)}`,
  });
  const movie = links.find((u) => /dublado/.test(u)) || links[0];
  if (!movie) return;
  const page = await get(site, movie, { Referer: `${base}/` });
  const iframes = [...page.text.matchAll(/<iframe[^>]+src=["']([^"']+)["']/gi)].map((m) => m[1]);
  const redirect = [...page.text.matchAll(/redirect\.php\?[^\s"'&]+/gi)].map((m) => m[0]);
  const audio = [...new Set([...page.text.matchAll(/(Dublado|Legendado)/gi)].map((m) => m[1].toLowerCase()))];
  row(site, 'ficha /filmes/online/{slug}', {
    http: page.status,
    state: iframes.length || redirect.length ? 'OK' : 'sin-servidores',
    detail: `iframes=${iframes.length} · redirect=${redirect.length} · audio=${audio.join('/') || '?'} · hosts=${[...new Set(iframes.map((u) => { try { return hostOf(new URL(u, page.url)); } catch { return '?'; } }))].slice(0, 4).join(',') || '—'}`,
  });
}

/* ------------------------------------------------------------------ *
 * 9. Descartes conocidos (una petición cada uno, para dejar constancia)
 * ------------------------------------------------------------------ */

async function probeTopcine() {
  const site = 'topcine';
  const base = 'https://topcine3.site';
  const search = await get(site, `${base}/?s=${encodeURIComponent(MOVIE.title)}`, { Referer: `${base}/` });
  const links = [...new Set([...search.text.matchAll(/href=["'](https?:\/\/topcine[^"']*\/(?:filmes|series|assistir)\/[a-z0-9-]+\/?)["']/gi)].map((m) => m[1]))];
  row(site, 'buscador /?s=', {
    http: search.status,
    state: links.length ? 'OK' : (search.error || 'sin-fichas'),
    detail: links.length ? `fichas=${links.length} · ${new URL(links[0]).pathname}` : `${search.type} · ${short(search.text, 50)}`,
  });
  if (!links.length) return;
  const page = await get(site, links[0], { Referer: `${base}/` });
  const frames = [...page.text.matchAll(/<iframe[^>]+src=["']([^"']+)["']/gi)].map((m) => m[1]);
  const frame = frames[0] ? new URL(frames[0], page.url).href : '';
  row(site, 'ficha → iframe', {
    http: page.status,
    state: frame ? 'OK' : 'sin-iframe',
    detail: frame ? `${hostOf(frame)}${new URL(frame).pathname}` : short(page.text, 50),
  });
  if (!frame) return;
  const inner = await get(site, frame, { Referer: links[0] });
  const info = describePlayer(inner.text);
  row(site, `visor ${hostOf(frame)}`, {
    http: inner.status,
    state: info.media ? 'OK' : (info.gate ? 'bloqueado' : 'sin-medio'),
    detail: `${info.media || 'sin-medio'}${info.gate ? ` · barrera=${info.gate}` : ''} · ${inner.text.length}B`,
  });
}

async function probePomfy() {
  const site = 'pomfy';
  const ids = await get(site, 'https://pomfy.my/api/catalogo-ids', { Accept: 'application/json' });
  const list = json(ids) || [];
  row(site, 'API /api/catalogo-ids', {
    http: ids.status,
    state: Array.isArray(list) && list.length ? 'OK' : 'sin-json',
    detail: Array.isArray(list) && list.length ? `ids=${list.length}` : `${ids.type} · ${short(ids.text, 50)}`,
  });
  const sources = await get(site, `https://pomfy.my/api/watch-sources?id=${MOVIE.tmdb}&tipo=filme`, { Accept: 'application/json' });
  const payload = json(sources);
  const text = JSON.stringify(payload || {});
  row(site, 'API /api/watch-sources', {
    http: sources.status,
    state: payload ? 'OK' : 'sin-json',
    detail: payload
      ? `claves=${Object.keys(payload).join('/')} · byse=${/byse/i.test(text)} · m3u8=${/\.m3u8/.test(text)} · pow=${/pow|captcha|proof/i.test(text)} · ${text.length}B`
      : `${sources.type} · ${short(sources.text, 50)}`,
  });
}

async function probeAnimeDrive() {
  const site = 'animedrive';
  const base = 'https://animesdrive.cloud';
  const search = await get(site, `${base}/?s=${encodeURIComponent(ANIME.query)}`, { Referer: `${base}/` });
  const links = [...new Set([...search.text.matchAll(/href=["'](https?:\/\/animesdrive[^"']*\/animes?\/[a-z0-9-]+\/?)["']/gi)].map((m) => m[1]))];
  row(site, 'buscador /?s=', {
    http: search.status,
    state: links.length ? 'OK' : (search.error || 'sin-fichas'),
    detail: links.length ? `fichas=${links.length} · ${new URL(links[0]).pathname}` : `${search.type} · ${short(search.text, 50)}`,
  });
  if (!links.length) return;
  const page = await get(site, links[0], { Referer: `${base}/` });
  const eps = [...new Set([...page.text.matchAll(/href=["'](https?:\/\/animesdrive[^"']*\/(?:assistir|video|episodio)\/[a-z0-9-]+\/?)["']/gi)].map((m) => m[1]))];
  row(site, 'ficha → episodios', {
    http: page.status,
    state: eps.length ? 'OK' : 'sin-episodios',
    detail: eps.length ? `eps=${eps.length} · ${new URL(eps[0]).pathname}` : `${page.type} · ${short(page.text, 50)}`,
  });
  if (!eps.length) return;
  const ep = await get(site, eps[0], { Referer: links[0] });
  const media = [...ep.text.matchAll(/https?:\/\/[^\s"'\\]+?\.(?:m3u8|mp4)[^\s"'\\]*/gi)].map((m) => m[0]);
  const frames = [...ep.text.matchAll(/<iframe[^>]+src=["']([^"']+)["']/gi)].map((m) => m[1]);
  row(site, 'episodio', {
    http: ep.status,
    state: media.length ? 'OK' : (frames.length ? 'solo-embeds' : 'sin-medio'),
    detail: media.length ? `${media.length} medios · ${kindOf(media[0])} · ${hostOf(media[0])}` : `iframes=${frames.length} · hosts=${[...new Set(frames.map((u) => { try { return hostOf(new URL(u, ep.url)); } catch { return '?'; } }))].slice(0, 3).join(',') || '—'}`,
  });
}

/* ------------------------------------------------------------------ *
 * Ejecución
 * ------------------------------------------------------------------ */

const CANDIDATES = [
  ['pobreflix', probePobreflix],
  ['animefire', probeAnimeFire],
  ['animesfhd', probeAnimesFhd],
  ['startflix', probeStartFlix],
  ['superflixapi', probeSuperFlixApi],
  ['animesdigital', probeAnimesDigital],
  ['videasy-br', probeVideasyBr],
  ['redecanais', probeRedeCanais],
  ['animedrive', probeAnimeDrive],
  ['topcine', probeTopcine],
  ['pomfy', probePomfy],
];

async function main() {
  const only = /--solo=([^ ]+)/.exec(process.argv.join(' '))?.[1]?.split(',').filter(Boolean) || null;
  const selected = only ? CANDIDATES.filter(([name]) => only.includes(name)) : CANDIDATES;
  const started = Date.now();

  // En paralelo por fuente (cada cadena es interna); así la sonda entra holgada
  // en el tiempo del runner aunque algún host cuelgue hasta su timeout.
  await Promise.all(selected.map(async ([name, fn]) => {
    try { await fn(); } catch (err) { fail(name, 'cadena', err); }
  }));

  fs.mkdirSync('.probe', { recursive: true });
  const md = [
    '# Candidatas PT-BR (estilo Vimeus)',
    '',
    `Medido desde el runner el ${new Date().toISOString()} en ${((Date.now() - started) / 1000).toFixed(1)} s.`,
    '',
    '| Fuente | Paso | HTTP | Resultado | Detalle |',
    '|---|---|---|---|---|',
  ];
  for (const r of rows) md.push(`| ${r.site} | ${r.step} | ${r.http ?? '—'} | ${r.state} | ${r.detail || '—'} |`);
  md.push('', '## Peticiones por fuente', '', '| Fuente | Peticiones |', '|---|---|');
  for (const [name] of selected) md.push(`| ${name} | ${spent(name)} |`);
  md.push('', 'Controles: película Matrix (TMDB 603 / tt0133093), serie Breaking Bad 1x01 (TMDB 1396), anime «naruto» 1x01.',
    'No se descargan segmentos de vídeo ni se imprimen URLs firmadas: de un HLS solo se leen las primeras líneas.');
  fs.writeFileSync('.probe/br-probe.md', `${md.join('\n')}\n`);
  console.log(`\n${md.slice(4).join('\n')}`);
}

main().catch((err) => { console.error(err); process.exit(1); });
