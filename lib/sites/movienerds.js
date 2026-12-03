'use strict';

/**
 * movienerds.site — API directa por TMDB ID (`api.movienerds.online/api/stream`).
 *
 * El cliente web incluye una clave pública `x-app-key` en su bundle principal
 * `/assets/index-*.js`. Se extrae y se cachea brevemente en memoria.
 */

const { fetchText } = require('../http');
const { isDirectMedia } = require('../directMedia');
const { mediaKind } = require('../mediaParse');

const BASE = 'https://movienerds.site';
const API = 'https://api.movienerds.online/api/stream';
const KEY_TTL_MS = 15 * 60 * 1000;

let cachedKey = null;
let cachedAt = 0;

function resetKeyCache() {
  cachedKey = null;
  cachedAt = 0;
}

async function getAppKey(fetchFn = fetchText, deadline = Date.now() + 10_000) {
  if (cachedKey && Date.now() - cachedAt < KEY_TTL_MS) {
    return cachedKey;
  }
  const remaining = (limit) => Math.max(1, Math.min(limit, deadline - Date.now()));
  const html = await fetchFn(BASE, { timeoutMs: remaining(8000) });
  if (!html || Date.now() >= deadline) return null;
  const asset = html.match(/src=["'](\/assets\/index-[^"']+\.js)["']/)?.[1];
  if (!asset) return null;
  const bundle = await fetchFn(new URL(asset, BASE).href, { timeoutMs: remaining(10000) });
  if (!bundle || Date.now() >= deadline) return null;
  const key = bundle.match(/["']x-app-key["']\s*:\s*[`"']([^`"']+)[`"']/)?.[1];
  if (!key) return null;
  cachedKey = key;
  cachedAt = Date.now();
  return key;
}

function normalizeAudio(lang) {
  const v = String(lang || '').trim().toLowerCase();
  if (/lat/.test(v)) return 'Latino';
  if (/es|spa|cast/.test(v)) return 'Castellano';
  if (/en|eng/.test(v)) return 'Subtitulado';
  if (/pt|por/.test(v)) return 'Portugués';
  return '';
}

function mapSources(data) {
  if (!data || !Array.isArray(data.sources)) return [];
  const out = [];
  for (const s of data.sources) {
    const url = String(s?.url || '').trim();
    if (!/^https?:\/\//i.test(url)) continue;
    const isDirect = s.isDirect === true || /\.(?:m3u8|mp4)(?:[?#]|$)/i.test(url);
    out.push({
      url,
      label: isDirect ? 'MovieNerds Directo' : 'MovieNerds',
      quality: String(s.quality || '').trim() || undefined,
      audio: normalizeAudio(s.language || s.lang),
      direct: isDirect,
      headers: s.headers && typeof s.headers === 'object' ? s.headers : undefined,
    });
  }
  return out;
}

async function searchMovienerds(_title, _year, opts = {}) {
  const tmdbId = String(opts.tmdbId || '').trim();
  if (!/^\d+$/.test(tmdbId)) return [];

  const fetchFn = opts.fetchText || fetchText;
  const timeoutMs = Number.isFinite(Number(opts.timeoutMs))
    ? Math.max(250, Number(opts.timeoutMs)) : 10_000;
  const deadline = Date.now() + timeoutMs;
  const key = await getAppKey(fetchFn, deadline);
  if (!key || Date.now() >= deadline) return [];

  const isSeries = opts.type === 'series' || opts.type === 'tv';
  const params = new URLSearchParams({
    tmdbId,
    type: isSeries ? 'tv' : 'movie',
    lang: 'es',
    fast: '1',
  });
  if (isSeries) {
    params.set('season', String(opts.season || 1));
    params.set('episode', String(opts.episode || 1));
  }

  const raw = await fetchFn(`${API}?${params.toString()}`, {
    timeoutMs: Math.max(1, Math.min(10_000, deadline - Date.now())),
    headers: {
      Accept: 'application/json',
      'x-client-app': 'movienerds',
      'x-app-key': key,
      Referer: `${BASE}/`,
      Origin: BASE,
    },
  });
  if (!raw) return [];

  try {
    const data = typeof raw === 'string' ? JSON.parse(raw) : raw;
    return mapSources(data);
  } catch {
    return [];
  }
}

/** Adaptador con el contrato estándar del fan-out (`{ hits }`). */
async function searchMovienerdsHits(_query, resolved, _queryTitle, timeoutMs = 10_000) {
  if (!resolved || !resolved.tmdbId) return { hits: [], reason: 'no-tmdb-id' };
  const sources = await searchMovienerds(resolved.title, resolved.year, {
    tmdbId: resolved.tmdbId,
    type: resolved.mediaType,
    season: resolved.season,
    episode: resolved.episode,
    timeoutMs,
  });
  const episodeTag = resolved.mediaType !== 'movie' && resolved.season && resolved.episode
    ? ` S${resolved.season}E${resolved.episode}` : '';
  const hits = [];
  for (const source of sources) {
    if (!source?.direct || !isDirectMedia(source.url)) continue;
    let playbackOrigin = null;
    try { playbackOrigin = new URL(source.url).origin; } catch { /* URL inválida */ }
    hits.push({
      provider: 'movienerds',
      serverLabel: source.label || 'MovieNerds',
      title: `${resolved.title || 'Video'}${episodeTag} · MovieNerds`,
      url: source.url,
      quality: mediaKind(source.url) === 'mp4' ? 'MP4' : 'HLS',
      resolution: source.quality || null,
      ...(source.audio ? { audioLabel: source.audio } : {}),
      ...(playbackOrigin ? { playbackOrigin } : {}),
    });
  }
  return { hits };
}

module.exports = {
  BASE,
  API,
  getAppKey,
  mapSources,
  resetKeyCache,
  searchMovienerds,
  searchMovienerdsHits,
};
