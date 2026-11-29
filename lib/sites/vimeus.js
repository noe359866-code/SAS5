'use strict';

/**
 * vimeus.net — Servidor oficial de embeds de Vimeus por TMDb ID e IMDb ID.
 *
 * El dominio anterior (`vimeus.com`) expiró el 25-11-2026 y migró a
 * `https://vimeus.net`. Sus rutas públicas entregan el bloque JSON `#data`
 * directamente en una sola petición HTTP, sin paso previo de búsqueda:
 *
 *   - Películas: `GET /e/movie?tmdb=<id>&view_key=<KEY>`
 *                (o `?imdb=<tt…>&view_key=<KEY>`)
 *   - Series:    `GET /e/serie?tmdb=<id>&se=<S>&ep=<E>&view_key=<KEY>`
 *                (o `?imdb=<tt…>&se=<S>&ep=<E>&view_key=<KEY>`)
 *   - Anime:     `GET /e/anime?tmdb=<id>&se=<S>&ep=<E>&view_key=<KEY>`
 *
 * El HTML contiene `<script type="text/json" id="data">` con:
 *   `{ type, title, tmdb_id, season, episode, embeds: [{ url, server, lang, quality }] }`
 * donde los visores apuntan principalmente a `vimeos.net` (resueltos sin tocar
 * el manifiesto mediante `lib/vimeos.js`) y opcionalmente a servidores MP4/HLS
 * adicionales (`ok.ru`, `mp4upload`, `streamtape`, `mixdrop`).
 *
 * Cuando una obra o episodio no existe, Vimeus responde HTTP 404 exacto en 1
 * petición. Si una `view_key` pública fuese revocada (HTTP 400/401/403 o
 * página de aterrizaje sin `#data`), se rota automáticamente al siguiente
 * candidato del pool verificado.
 */

const config = require('../config');
const cache = require('../cache');
const { providerHttp, isNotFound } = require('../providerHttp');
const { extractEmbed, extractorFor, UA } = require('../extractors');
const { resolveVimeosEmbed, vimeosCacheSeconds, allowedVideoUrl } = require('../vimeos');
const { isVimeos, audioOf } = require('./vimeosJson');

const BASE = 'https://vimeus.net';
const DEFAULT_VIEW_KEYS = [
  '1yb-YttxSw44eJDtfo4dj4zFrY8AkREChMdcEtURohE',
  'KThsRRoYzOilpZpoAf-eQMKv1cN3ULOBQxPk6QmeL-A',
  '-cDmA0w7jgrm91zCZcpj_o9BzcP4hxnBqAOTh1ckDUM',
  'KUDU-EYQ76rbZwNu7hun16C4HX0K6qy77hZw4CaveiI',
  'ttapaNFkp2YbIFMawxmnqCPcs0pRVzbjrI5r1-da5M4',
];

const HEADERS = {
  'User-Agent': UA,
  Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
  'Accept-Language': 'es-MX,es;q=0.9',
};
const MAX_HTML = 512 * 1024;

let preferredKeyIndex = 0;

function activeViewKeys() {
  const custom = typeof process !== 'undefined' && process.env?.VIMEUS_VIEW_KEY
    ? String(process.env.VIMEUS_VIEW_KEY).trim()
    : '';
  const ordered = [
    ...DEFAULT_VIEW_KEYS.slice(preferredKeyIndex),
    ...DEFAULT_VIEW_KEYS.slice(0, preferredKeyIndex),
  ];
  return [...new Set([custom, ...ordered].filter(Boolean))];
}

/** Extrae el JSON embebido en `<script type="text/json" id="data">`. */
function parseDataScript(html) {
  const match = /<script\b[^>]*\bid\s*=\s*["']data["'][^>]*>([\s\S]*?)<\/script>/i.exec(String(html || ''));
  if (!match) return null;
  try {
    const parsed = JSON.parse(match[1].trim());
    return parsed && typeof parsed === 'object' ? parsed : null;
  } catch {
    return null;
  }
}

/** Construye las rutas candidatas (`/e/movie`, `/e/anime`, `/e/serie`) para un `view_key`. */
function candidatePathsFor(resolved) {
  const tmdbNum = Number(resolved?.tmdbId);
  const hasTmdb = Number.isSafeInteger(tmdbNum) && tmdbNum > 0;
  const imdbRaw = String(resolved?.imdbId || '').trim();
  const hasImdb = /^tt\d+$/i.test(imdbRaw);
  if (!hasTmdb && !hasImdb) return [];

  const idParam = hasTmdb
    ? `tmdb=${encodeURIComponent(String(tmdbNum))}`
    : `imdb=${encodeURIComponent(imdbRaw.toLowerCase())}`;

  if (resolved.mediaType === 'movie') {
    return [`/e/movie?${idParam}`];
  }

  const season = Number(resolved?.season);
  const episode = Number(resolved?.episode);
  if (!(season > 0 && episode > 0)) return [];

  const epQuery = `${idParam}&se=${encodeURIComponent(String(season))}&ep=${encodeURIComponent(String(episode))}`;
  if (resolved.isAnime) {
    return [`/e/anime?${epQuery}`, `/e/serie?${epQuery}`];
  }
  return [`/e/serie?${epQuery}`];
}

function buildEmbedUrl(pathWithQuery, viewKey) {
  return `${BASE}${pathWithQuery}&view_key=${encodeURIComponent(viewKey)}`;
}

function normalizeEmbeds(payload) {
  const list = Array.isArray(payload?.embeds) ? payload.embeds : [];
  const out = [];
  const seen = new Set();
  for (const item of list) {
    if (!item || typeof item !== 'object') continue;
    let rawUrl = String(item.url || '').trim();
    if (!rawUrl) continue;
    if (rawUrl.startsWith('//')) rawUrl = `https:${rawUrl}`;
    if (!/^https?:\/\//i.test(rawUrl) || seen.has(rawUrl)) continue;
    seen.add(rawUrl);
    out.push({
      url: rawUrl,
      server: String(item.server || '').trim(),
      lang: String(item.lang || item.language || '').trim(),
      quality: String(item.quality || '').trim(),
      resolution: String(item.resolution || '').trim() || null,
    });
  }
  return out;
}

async function resolveOneEmbed(embed, http, timeoutMs) {
  const referer = `${BASE}/`;
  if (isVimeos(embed.url)) {
    const cacheKey = `vimeus:vimeos:${embed.url}`;
    const cached = cache.get(cacheKey);
    const media = cached ?? await resolveVimeosEmbed(embed.url, referer, http);
    if (media && !cached) {
      const ttl = vimeosCacheSeconds(media.expiresAt);
      if (ttl > 0) cache.set(cacheKey, media, ttl);
    }
    if (!media) return null;
    return {
      sources: [{ url: media.master, kind: 'hls', resolution: media.resolution || embed.resolution || null }],
      subtitles: media.subtitles || [],
      expiresAt: media.expiresAt || null,
      playbackOrigin: new URL(embed.url).origin,
    };
  }

  const kind = extractorFor(embed.url);
  if (!kind || kind === 'opaque') return null;
  const extracted = await extractEmbed(embed.url, { timeoutMs, referer });
  if (!extracted?.ok || !Array.isArray(extracted.sources) || !extracted.sources.length) return null;
  return {
    sources: extracted.sources,
    subtitles: extracted.subtitles || [],
    audioLabel: extracted.audioLabel || '',
    playbackOrigin: new URL(embed.url).origin,
  };
}

async function searchVimeus(_query, resolved, queryTitle, timeoutMs = config.streamProviderTimeoutMs) {
  if (!resolved) return { skipped: 'identity-required' };
  if (queryTitle && resolved.title && queryTitle !== resolved.title) {
    return { skipped: 'alternative-already-checked' };
  }
  const series = resolved.mediaType !== 'movie';
  if (series && !(Number(resolved.season) > 0 && Number(resolved.episode) > 0)) {
    return { skipped: 'episode-required' };
  }

  const candidatePaths = candidatePathsFor(resolved);
  if (!candidatePaths.length) return { hits: [], reason: 'no-external-id' };

  const http = providerHttp(timeoutMs, 6);
  const keys = activeViewKeys();
  let payload = null;

  for (const basePath of candidatePaths) {
    let pathNotFound = false;
    for (let kIdx = 0; kIdx < Math.min(keys.length, 3); kIdx += 1) {
      const key = keys[kIdx];
      const url = buildEmbedUrl(basePath, key);
      let html;
      try {
        html = await http.text(url, {
          headers: { ...HEADERS, Referer: `${BASE}/` },
          maxBytes: MAX_HTML,
        });
      } catch (err) {
        if (isNotFound(err, url)) {
          pathNotFound = true;
          break;
        }
        if ([400, 401, 403].includes(err?.status)) {
          continue; // view_key rechazada: rotar al siguiente candidato
        }
        throw err;
      }

      const parsed = parseDataScript(html);
      if (parsed) {
        const defIdx = DEFAULT_VIEW_KEYS.indexOf(key);
        if (defIdx >= 0) preferredKeyIndex = defIdx;
        payload = parsed;
        break;
      }
      // Respuesta 200 sin `#data` (p. ej. `/lander` o rechazo blando de clave): probar siguiente clave.
    }
    if (payload) break;
    if (!pathNotFound) break;
  }

  if (!payload) return { hits: [], reason: 'no-players' };

  const metaTitle = String(payload.title || '').trim() || null;
  const payloadTmdb = Number(payload.tmdb_id);
  const tmdbId = Number.isSafeInteger(payloadTmdb) && payloadTmdb > 0 ? payloadTmdb : null;
  const embeds = normalizeEmbeds(payload);
  if (!embeds.length) return { hits: [], reason: 'no-players', metaTitle, tmdbId };

  const displayTitle = resolved.title || metaTitle || 'Vimeus';
  const epTag = series
    ? ` S${String(resolved.season).padStart(2, '0')}E${String(resolved.episode).padStart(2, '0')}`
    : '';

  const hits = [];
  for (const embed of embeds.slice(0, 4)) {
    const resolvedMedia = await resolveOneEmbed(embed, http, timeoutMs).catch(() => null);
    if (!resolvedMedia) continue;
    const audio = audioOf({ lang: embed.lang }) || resolvedMedia.audioLabel || 'Latino';
    for (const src of resolvedMedia.sources) {
      const valid = allowedVideoUrl(src.url) || /^https:\/\//i.test(src.url);
      if (!valid) continue;
      hits.push({
        provider: 'vimeus',
        playbackOrigin: resolvedMedia.playbackOrigin,
        title: `${displayTitle}${epTag} Vimeus`,
        url: src.url,
        quality: src.kind === 'mp4' ? 'MP4' : 'HLS',
        embedQuality: embed.quality || undefined,
        resolution: src.resolution || embed.resolution || null,
        audioLabel: audio,
        ...(resolvedMedia.subtitles?.length ? { subtitles: resolvedMedia.subtitles } : {}),
        ...(resolvedMedia.expiresAt ? { expiresAt: resolvedMedia.expiresAt } : {}),
      });
    }
    if (hits.length >= 3) break;
  }

  return {
    hits,
    ...(hits.length ? {} : { reason: 'no-extractable-embed' }),
    metaTitle,
    tmdbId,
  };
}

module.exports = {
  BASE,
  DEFAULT_VIEW_KEYS,
  parseDataScript,
  candidatePathsFor,
  buildEmbedUrl,
  normalizeEmbeds,
  searchVimeus,
};
