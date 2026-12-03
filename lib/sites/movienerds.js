'use strict';

/**
 * movienerds.site — API directa por TMDB ID (`api.movienerds.online/api/stream`).
 *
 * El cliente web incluye una clave pública `x-app-key` en su bundle principal
 * `/assets/index-*.js`. Se extrae y se cachea brevemente en memoria.
 */

const { fetchText } = require('../http');

const BASE = 'https://movienerds.site';
const API = 'https://api.movienerds.online/api/stream';
const KEY_TTL_MS = 15 * 60 * 1000;

let cachedKey = null;
let cachedAt = 0;

function resetKeyCache() {
  cachedKey = null;
  cachedAt = 0;
}

async function getAppKey(fetchFn = fetchText) {
  if (cachedKey && Date.now() - cachedAt < KEY_TTL_MS) {
    return cachedKey;
  }
  const html = await fetchFn(BASE, { timeoutMs: 8000 });
  if (!html) return null;
  const asset = html.match(/src=["'](\/assets\/index-[^"']+\.js)["']/)?.[1];
  if (!asset) return null;
  const bundle = await fetchFn(new URL(asset, BASE).href, { timeoutMs: 10000 });
  if (!bundle) return null;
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
  return 'Latino';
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
  const key = await getAppKey(fetchFn);
  if (!key) return [];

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
    timeoutMs: 10000,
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

module.exports = {
  BASE,
  API,
  getAppKey,
  mapSources,
  resetKeyCache,
  searchMovienerds,
};
