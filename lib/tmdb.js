'use strict';

/**
 * Cliente TMDB (The Movie Database).
 * Acepta clave v3 (TMDB_API_KEY) o token v4 (TMDB_ACCESS_TOKEN).
 */

const config = require('./config');
const cache = require('./cache');
const { fetchJson } = require('./http');
const { cleanTitle, cleanOverview } = require('./sanitize');

const BASE_URL = 'https://api.themoviedb.org/3';
const IMG_BASE = 'https://image.tmdb.org/t/p/';

function image(path, size = 'w500') {
  return path ? `${IMG_BASE}${size}${path}` : undefined;
}

/**
 * GET genérico a TMDB con caché. Devuelve null si no hay clave o hay error.
 */
async function tmdbGet(path, params = {}, ttlSeconds = config.cacheTtl, lang, timeoutMs = config.httpTimeoutMs) {
  if (!config.tmdbConfigured) return null;

  const url = new URL(BASE_URL + path);
  if (config.tmdbApiKey) url.searchParams.set('api_key', config.tmdbApiKey);
  url.searchParams.set('language', lang || config.tmdbLanguage || 'es');
  for (const [k, v] of Object.entries(params)) {
    if (v !== undefined && v !== null && v !== '') url.searchParams.set(k, String(v));
  }

  const requestUrl = url.toString();
  const cacheKey = `${requestUrl}|auth:${config.tmdbAccessToken}`;
  const cached = cache.get(cacheKey);
  if (cached !== undefined) return cached;

  return cache.coalesce(`load:${cacheKey}`, async () => {
    const again = cache.get(cacheKey);
    if (again !== undefined) return again;
    const cooldownKey = `tmdb:cooldown:${config.tmdbApiKey}:${config.tmdbAccessToken}`;
    if (cache.get(cooldownKey)) return null;
    const headers = config.tmdbAccessToken ? { Authorization: `Bearer ${config.tmdbAccessToken}` } : {};
    try {
      const data = await fetchJson(requestUrl, { headers, timeoutMs });
      cache.set(cacheKey, data, ttlSeconds);
      return data;
    } catch (err) {
      if (err.status === 429) {
        if (!cache.get(cooldownKey)) {
          const seconds = Number(err.retryAfter);
          const dateSeconds = (Date.parse(err.retryAfter) - Date.now()) / 1000;
          const delay = seconds > 0 ? seconds : dateSeconds > 0 ? dateSeconds : 30;
          cache.set(cooldownKey, true, Math.min(Math.max(delay, 1), 300));
          console.warn('[TMDB] Límite de peticiones alcanzado; reintento aplazado.');
        }
      } else if (err.status === 404) {
        // Cachear 404 evita volver a pedir external_ids/fichas inexistentes.
        cache.set(cacheKey, null, 3600);
      } else {
        console.error('[TMDB] Error en', path, '->', err.message);
      }
      return null;
    }
  });
}


/** TMDB llama "tv" a lo que Stremio llama "series". */
function tmdbMediaType(mediaType) {
  if (mediaType === 'series' || mediaType === 'tv') return 'tv';
  return 'movie';
}

/** IDs externos (IMDb) de un título. Caché compacta de 7 días: no cambian. */
async function externalIds(mediaType, tmdbId) {
  const mType = tmdbMediaType(mediaType);
  const compactKey = `tmdb:ext:${mType}:${tmdbId}`;
  const cached = cache.get(compactKey);
  if (cached !== undefined) return cached ? { imdb_id: cached } : { imdb_id: null };
  const ext = await tmdbGet(`/${mType}/${tmdbId}/external_ids`, {}, 7 * 24 * 3600, 'en');
  if (ext !== null) {
    cache.set(compactKey, ext && ext.imdb_id ? ext.imdb_id : '', 7 * 24 * 3600);
  }
  return ext;
}

/** Mapea un resultado de TMDB a un meta básico de Stremio. */
function mapTmdbItem(item, mediaType) {
  mediaType = tmdbMediaType(mediaType);
  const type = mediaType === 'movie' ? 'movie' : 'series';
  const date = item.release_date || item.first_air_date || '';
  const year = date ? date.slice(0, 4) : '';
  const rating = Number(item.vote_average || 0);
  // TMDB es editable por cualquiera: se han visto títulos con publicidad
  // pegada («Anatomía de Grey ¡Busca Vercineo.net en Google!»), así que el
  // nombre y la sinopsis se sanean antes de publicarlos.
  const title = cleanTitle(item.title || item.name || '') || 'Sin título';
  const overview = cleanOverview(item.overview) || '';
  const meta = {
    id: item.imdb_id || `tmdb:${mediaType}:${item.id}`,
    type,
    name: title,
    // w185 (no w500): el catálogo se pinta como lista de tarjetas pequeñas y
    // cada póster es una petición del cliente a TMDB. La ficha carga el grande.
    poster: image(item.poster_path, 'w185'),
    background: image(item.backdrop_path, 'w1280'),
    // Tarjeta de catálogo: sinopsis y una sola línea de datos. El año ya va en
    // `releaseInfo` (Stremio lo pinta junto al título) y la nota en
    // `imdbRating`: repetirlos aquí solo alargaba la tarjeta.
    description:
      (overview ? `${overview}\n\n` : '') +
      `⭐ TMDB ${rating.toFixed(1)}/10` +
      (item.vote_count ? ` · ${Number(item.vote_count).toLocaleString('es-MX')} votos` : ''),
    releaseInfo: year,
    imdbRating: rating > 0 ? rating.toFixed(1) : undefined,
  };
  if (Array.isArray(item.genre_ids)) meta.genreIds = item.genre_ids;
  return meta;
}

const MAX_UNCACHED_EXT_IDS_PER_CALL = 24;

/**
 * Añade imdb_id a una lista de resultados (pool concurrente de 6, con caché
 * compacta y tope de subpeticiones de red para no cruzar el límite de 50
 * subrequests por invocación en Cloudflare Workers Free).
 */
async function attachImdbIds(items, mediaType) {
  const mType = tmdbMediaType(mediaType);
  const result = new Array(items.length);
  const uncachedIndices = [];

  for (let i = 0; i < items.length; i += 1) {
    const item = items[i];
    if (item.imdb_id) {
      result[i] = item;
      continue;
    }
    const compactKey = `tmdb:ext:${mType}:${item.id}`;
    const cached = cache.get(compactKey);
    if (cached !== undefined) {
      result[i] = { ...item, imdb_id: cached || null };
    } else {
      uncachedIndices.push(i);
    }
  }

  if (uncachedIndices.length === 0) return result;

  const toFetch = uncachedIndices.slice(0, MAX_UNCACHED_EXT_IDS_PER_CALL);
  for (let i = MAX_UNCACHED_EXT_IDS_PER_CALL; i < uncachedIndices.length; i += 1) {
    const idx = uncachedIndices[i];
    result[idx] = { ...items[idx], imdb_id: null };
  }

  let next = 0;
  await Promise.all(Array.from({ length: Math.min(6, toFetch.length) }, async () => {
    while (next < toFetch.length) {
      const idx = toFetch[next++];
      const item = items[idx];
      const ext = await externalIds(mType, item.id);
      result[idx] = { ...item, imdb_id: ext && ext.imdb_id ? ext.imdb_id : null };
    }
  }));
  return result;
}

/**
 * Obtiene los resultados de un catálogo TMDB según su definición.
 * kind: tendencias | popular | top | platform | studio
 */
async function catalogItems(def, { lang, region, page = 1, web = false } = {}) {
  const mediaType = def.mediaType;
  const kind = def.kind;
  const effectiveRegion = region || config.watchRegion;
  const tmdbType = tmdbMediaType(mediaType);
  let results = [];

  // Los estrenos y «próximos» sin región devuelven una lista global; con una
  // región inválida TMDB responde 422 y la fila salía vacía sin explicación.
  const regionParam = /^[A-Z]{2}$/.test(String(effectiveRegion || '')) ? effectiveRegion : undefined;

  if (kind === 'tendencias') {
    const data = await tmdbGet(`/trending/${tmdbType}/week`, { page }, config.cacheTtl, lang);
    results = (data && data.results) || [];
  } else if (kind === 'estrenos') {
    const data = await tmdbGet('/movie/now_playing', { region: regionParam, page }, config.cacheTtl, lang);
    results = (data && data.results) || [];
  } else if (kind === 'proximos') {
    const data = await tmdbGet('/movie/upcoming', { region: regionParam, page }, config.cacheTtl, lang);
    results = (data && data.results) || [];
  } else if (kind === 'en_emision') {
    const data = await tmdbGet('/tv/on_the_air', { page }, config.cacheTtl, lang);
    results = (data && data.results) || [];
  } else if (kind === 'anime') {
    const data = await tmdbGet(`/discover/${tmdbType}`, {
      page,
      sort_by: 'popularity.desc',
      with_genres: '16', // Animación
      with_original_language: 'ja',
    }, config.cacheTtl, lang);
    results = (data && data.results) || [];
  } else {
    const params = { page };
    if (kind === 'top') {
      params.sort_by = 'vote_average.desc';
      params['vote_count.gte'] = config.minVoteCount;
    } else if (kind === 'popular') {
      params.sort_by = 'popularity.desc';
    } else if (kind === 'platform') {
      params.sort_by = 'popularity.desc';
      params.with_watch_providers = def.providers; // p.ej. "8" o "384|1899"
      params.watch_region = effectiveRegion;
      params.with_watch_monetization_types = 'flatrate|free|ads';
    } else if (kind === 'studio') {
      params.sort_by = 'popularity.desc';
      params.with_companies = def.company; // id de productora en TMDB
    } else if (kind === 'genre') {
      params.sort_by = 'popularity.desc';
      params.with_genres = def.genre; // id de género TMDB (de TV si es series)
    } else if (kind === 'miniseries') {
      params.sort_by = 'popularity.desc';
      params.with_type = '2'; // 2 = miniserie en TMDB discover/tv
    }
    // Los estudios también tienen fila de series: with_companies funciona
    // igual en /discover/tv, así que usamos el mediaType del catálogo.
    const data = await tmdbGet(`/discover/${tmdbType}`, params, config.cacheTtl, lang);
    results = (data && data.results) || [];
  }

  // Limitar antes de resolver IMDb ids para ahorrar peticiones
  const trimmed = results.slice(0, 30);
  const withIds = web ? trimmed : await attachImdbIds(trimmed, mediaType);
  return withIds.map((item) => mapTmdbItem(item, web ? tmdbType : mediaType));
}

/** Busca un título por IMDb id (para el meta handler y resolución de identidad VOD). */
async function findByImdbId(imdbId, lang, timeoutMs = config.httpTimeoutMs) {
  const data = await tmdbGet(`/find/${imdbId}`, { external_source: 'imdb_id' }, 24 * 3600, lang, timeoutMs);
  if (!data) return { movie: null, tv: null };
  return {
    movie: (data.movie_results && data.movie_results[0]) || null,
    tv: (data.tv_results && data.tv_results[0]) || null,
  };
}

/**
 * Detalle compacto por TMDB ID en una sola petición (`append_to_response=external_ids`).
 * Lo usa `lib/spinoffAddon.js` al resolver `tmdb:*` cuando hay clave TMDB.
 */
async function getDetails(mediaType, tmdbId, lang, timeoutMs = config.httpTimeoutMs) {
  const id = Number(tmdbId);
  if (!Number.isSafeInteger(id) || id <= 0) return null;
  const mType = tmdbMediaType(mediaType);
  const data = await tmdbGet(
    `/${mType}/${id}`,
    { append_to_response: 'external_ids' },
    24 * 3600,
    lang,
    timeoutMs,
  );
  if (!data || typeof data !== 'object') return null;
  const rawTitle = cleanTitle(data.title || data.name || '');
  const rawOriginal = cleanTitle(data.original_title || data.original_name || '');
  const title = rawTitle || rawOriginal || null;
  if (!title) return null;
  const date = data.release_date || data.first_air_date || '';
  const year = /^\d{4}/.test(date) ? Number(date.slice(0, 4)) : null;
  const imdbRaw = data.imdb_id || data.external_ids?.imdb_id || '';
  const imdbId = /^tt\d+$/i.test(String(imdbRaw)) ? String(imdbRaw).toLowerCase() : null;
  if (imdbId) {
    cache.set(`tmdb:ext:${mType}:${id}`, imdbId, 7 * 24 * 3600);
  }
  const genreList = Array.isArray(data.genres) ? data.genres : [];
  const genres = genreList.map((g) => String(g?.name || '').trim()).filter(Boolean);
  const isAnimation = genreList.some((g) => Number(g?.id) === 16 || /animaci[oó]n|animation/i.test(String(g?.name || '')));
  const isAnime = isAnimation && String(data.original_language || '').toLowerCase() === 'ja';
  return {
    tmdbId: id,
    imdbId,
    title,
    originalTitle: rawOriginal && rawOriginal.toLowerCase() !== title.toLowerCase() ? rawOriginal : null,
    year,
    genres,
    originalLanguage: data.original_language || null,
    isAnime,
  };
}

/** Tendencias semanales (para la landing y decoración). */
async function trending(mediaType, lang) {
  return tmdbGet(`/trending/${tmdbMediaType(mediaType)}/week`, {}, config.cacheTtl, lang);
}

/** Anime popular (series JP de animación) para la pestaña Anime de la landing. */
async function animeTrending(lang) {
  return tmdbGet('/discover/tv', {
    sort_by: 'popularity.desc',
    with_genres: '16',
    with_original_language: 'ja',
  }, config.cacheTtl, lang);
}

module.exports = { mapTmdbItem, tmdbGet, externalIds, catalogItems, findByImdbId, getDetails, image, trending, animeTrending, tmdbMediaType };
