'use strict';

/**
 * Integración de películas, series y anime desde spinoff.link/pelis/
 * (API LaMovieBot + visor Vimeos) para Stremio:
 *   - 3 catálogos dedicados: Películas, Series y Anime (con búsqueda y paginación)
 *   - fichas completas (/meta) para `spfx:<kind>:<slug>` con temporadas y episodios
 *   - resolución de streams (/stream) para `spfx:*`, `tt*` (Cinemeta), `kitsu:*` y `tmdb:*`
 */

const config = require('./config');
const cache = require('./cache');
const cinemeta = require('./cinemeta');
const { fetchJson } = require('./http');
const { yearOf } = require('./providerTitles');
const { vimeosCacheSeconds } = require('./vimeos');
const {
  searchSpinFlix,
  hitsFromSlug,
  fetchSpinFlixCatalog,
  fetchSpinFlixSearch,
  fetchSpinFlixDetail,
  candidateKind,
  slugOf,
} = require('./spinflix');

const PAGE_SIZE = 24;
const CATALOG_TTL_SECONDS = 1800;
const KITSU_TTL_SECONDS = 24 * 3600;

const SPINFLIX_CATALOGS = [
  {
    id: 'spfx_peliculas',
    type: 'movie',
    name: 'Películas · SpinFlix',
    endpoint: 'peliculas',
    listKey: 'movies',
    kind: 'pelicula',
  },
  {
    id: 'spfx_series',
    type: 'series',
    name: 'Series · SpinFlix',
    endpoint: 'series',
    listKey: 'series',
    kind: 'serie',
  },
  {
    id: 'spfx_animes',
    type: 'series',
    name: 'Anime · SpinFlix',
    endpoint: 'animes',
    listKey: 'animes',
    kind: 'anime',
  },
];

const SPINFLIX_CATALOG_BY_ID = new Map(SPINFLIX_CATALOGS.map((c) => [c.id, c]));

function spinflixCatalogManifests() {
  return SPINFLIX_CATALOGS.map((cat) => ({
    type: cat.type,
    id: cat.id,
    name: cat.name,
    extra: [
      { name: 'search', isRequired: false },
      { name: 'skip', isRequired: false },
    ],
  }));
}

function isSpinFlixCatalog(type, catalogId) {
  const cat = SPINFLIX_CATALOG_BY_ID.get(String(catalogId || ''));
  return Boolean(cat && cat.type === type);
}

function isSpinFlixId(id) {
  return String(id || '').startsWith('spfx:');
}

function isVodStreamId(type, id) {
  if (type !== 'movie' && type !== 'series') return false;
  const raw = String(id || '').trim();
  return (
    raw.startsWith('spfx:')
    || /^tt\d+/i.test(raw)
    || raw.startsWith('kitsu:')
    || raw.startsWith('tmdb:')
  );
}

/** Acepta también pegar una URL directa de `spinoff.link/pelis/#/ver/<kind>/<slug>` en el buscador. */
function parseSpinoffUrlOrId(text) {
  const raw = String(text || '').trim();
  const spfx = /^spfx:(pelicula|serie|anime):([a-z0-9_-]+)(?::(\d+):(\d+))?$/i.exec(raw);
  if (spfx) {
    return {
      kind: spfx[1].toLowerCase(),
      slug: spfx[2],
      season: spfx[3] ? Number(spfx[3]) : null,
      episode: spfx[4] ? Number(spfx[4]) : null,
    };
  }
  const urlMatch = /(?:\/ver)?\/(pelicula|serie|anime)\/([a-z0-9_-]+)(?:\/(\d+)\/(\d+))?/i.exec(raw);
  if (urlMatch) {
    return {
      kind: urlMatch[1].toLowerCase(),
      slug: urlMatch[2],
      season: urlMatch[3] ? Number(urlMatch[3]) : null,
      episode: urlMatch[4] ? Number(urlMatch[4]) : null,
    };
  }
  return null;
}

function formatRating(value) {
  const num = Number(value);
  return Number.isFinite(num) && num > 0 ? num.toFixed(1) : undefined;
}

function safeIsoDate(rawDate, fallbackYear) {
  if (rawDate) {
    const cleaned = String(rawDate).trim().replace(/^(\d{4}-\d{2}-\d{2})\s+(\d{2}:\d{2}:\d{2})$/, '$1T$2Z');
    const ts = Date.parse(cleaned);
    if (!Number.isNaN(ts)) return new Date(ts).toISOString();
  }
  const yr = yearOf(fallbackYear);
  if (yr) return `${yr}-01-01T00:00:00.000Z`;
  return undefined;
}

function itemToMetaPreview(item, forcedKind) {
  if (!item || typeof item !== 'object') return null;
  const kind = forcedKind || candidateKind(item);
  const slug = slugOf(item);
  if (!kind || !slug || !/^[a-z0-9_-]+$/i.test(slug)) return null;
  const name = String(item.title || item.tmdb_title || item.original_title || '').trim();
  if (!name) return null;
  const type = kind === 'pelicula' ? 'movie' : 'series';
  const poster = item.poster_tmdb || item.image || undefined;
  const background = item.backdrop || poster;
  const description = String(item.description || item.overview_tmdb || item.overview || '').trim() || undefined;
  const yr = yearOf(item.year) || yearOf(item.release_date);
  const genres = Array.isArray(item.genres) && item.genres.length
    ? item.genres
    : (Array.isArray(item.genres_tmdb) && item.genres_tmdb.length ? item.genres_tmdb : undefined);

  return {
    id: `spfx:${kind}:${slug}`,
    type,
    name,
    poster,
    posterShape: 'poster',
    ...(background ? { background } : {}),
    ...(description ? { description } : {}),
    ...(yr ? { releaseInfo: String(yr) } : {}),
    ...(formatRating(item.rating) ? { imdbRating: formatRating(item.rating) } : {}),
    ...(genres ? { genres } : {}),
  };
}

function buildVideosFromDetail(detail, kind, slug) {
  const seasons = Array.isArray(detail?.temporadas) ? detail.temporadas : [];
  const fallbackYear = yearOf(detail?.year) || yearOf(detail?.release_date);
  const videos = [];

  for (const seasonObj of seasons) {
    const seasonNum = Number(seasonObj?.season_number ?? seasonObj?.season ?? 1);
    if (!(seasonNum >= 0)) continue;
    const episodes = Array.isArray(seasonObj?.episodios)
      ? seasonObj.episodios
      : (Array.isArray(seasonObj?.episodes) ? seasonObj.episodes : []);
    for (const ep of episodes) {
      const epNum = Number(ep?.episode_number ?? ep?.episode);
      if (!(epNum >= 1)) continue;
      const released = safeIsoDate(ep?.air_date || ep?.released, fallbackYear);
      const thumbnail = ep?.still || detail?.backdrop || detail?.poster_tmdb || detail?.image || undefined;
      videos.push({
        id: `spfx:${kind}:${slug}:${seasonNum}:${epNum}`,
        title: String(ep?.name || ep?.title || `Episodio ${epNum}`).trim(),
        season: seasonNum,
        episode: epNum,
        ...(ep?.overview ? { overview: String(ep.overview).trim() } : {}),
        ...(thumbnail ? { thumbnail } : {}),
        ...(released ? { released } : {}),
      });
    }
  }

  videos.sort((a, b) => (a.season - b.season) || (a.episode - b.episode));

  // Películas de anime listadas bajo `/animes` sin `temporadas` pero con `embeds.video` directo.
  if (!videos.length && Array.isArray(detail?.embeds?.video) && detail.embeds.video.length > 0) {
    const released = safeIsoDate(detail?.release_date, fallbackYear);
    videos.push({
      id: `spfx:${kind}:${slug}:1:1`,
      title: String(detail?.title || 'Película').trim(),
      season: 1,
      episode: 1,
      ...(detail?.description ? { overview: String(detail.description).trim() } : {}),
      ...(detail?.backdrop || detail?.poster_tmdb || detail?.image
        ? { thumbnail: detail.backdrop || detail.poster_tmdb || detail.image }
        : {}),
      ...(released ? { released } : {}),
    });
  }

  return videos;
}

function detailToMeta(detail, kind, slug) {
  const preview = itemToMetaPreview({ ...detail, slug }, kind);
  if (!preview) return null;
  const runtimeMin = Number(detail?.runtime);
  const meta = {
    ...preview,
    ...(Number.isFinite(runtimeMin) && runtimeMin > 0 ? { runtime: `${runtimeMin} min` } : {}),
  };
  if (kind !== 'pelicula') {
    meta.videos = buildVideosFromDetail(detail, kind, slug);
  }
  return meta;
}

async function handleSpinFlixCatalog(type, catalogId, extra = {}) {
  const cat = SPINFLIX_CATALOG_BY_ID.get(String(catalogId || ''));
  if (!cat || cat.type !== type) return { metas: [] };

  const search = String(extra?.search || '').trim();
  const skip = Math.max(0, parseInt(extra?.skip, 10) || 0);

  if (search) {
    const direct = parseSpinoffUrlOrId(search);
    if (direct && direct.kind === cat.kind) {
      try {
        const detail = await fetchSpinFlixDetail(direct.kind, direct.slug);
        const card = itemToMetaPreview({ ...detail, slug: direct.slug }, direct.kind);
        return { metas: card ? [card] : [], cacheMaxAge: 600 };
      } catch (_) {
        return { metas: [], cacheMaxAge: 120 };
      }
    }

    const page = Math.floor(skip / PAGE_SIZE) + 1;
    const cacheKey = `spfx:search:${cat.kind}:${search.toLowerCase()}:p${page}`;
    const metas = await cache.coalesce(cacheKey, async () => {
      const cached = cache.get(cacheKey);
      if (cached !== undefined) return cached;
      const data = await fetchSpinFlixSearch(search, page);
      const raw = Array.isArray(data?.results) ? data.results : (Array.isArray(data?.items) ? data.items : []);
      const filtered = raw
        .filter((item) => candidateKind(item) === cat.kind)
        .map((item) => itemToMetaPreview(item, cat.kind))
        .filter(Boolean);
      cache.set(cacheKey, filtered, 600);
      return filtered;
    }).catch(() => []);

    const offset = skip % PAGE_SIZE;
    return { metas: offset > 0 ? metas.slice(offset) : metas, cacheMaxAge: 600 };
  }

  const page = Math.floor(skip / PAGE_SIZE) + 1;
  const offset = skip % PAGE_SIZE;
  const cacheKey = `spfx:cat:${cat.endpoint}:p${page}`;
  const metas = await cache.coalesce(cacheKey, async () => {
    const cached = cache.get(cacheKey);
    if (cached !== undefined) return cached;
    const data = await fetchSpinFlixCatalog(cat.endpoint, page);
    const list = Array.isArray(data?.[cat.listKey])
      ? data[cat.listKey]
      : (Array.isArray(data?.results) ? data.results : []);
    const mapped = list.map((item) => itemToMetaPreview(item, cat.kind)).filter(Boolean);
    cache.set(cacheKey, mapped, CATALOG_TTL_SECONDS);
    return mapped;
  }).catch(() => []);

  return {
    metas: offset > 0 ? metas.slice(offset) : metas,
    cacheMaxAge: CATALOG_TTL_SECONDS,
    staleRevalidate: 3600,
    staleError: 86400,
  };
}

async function handleSpinFlixMeta(type, id) {
  const parsed = parseSpinoffUrlOrId(id);
  if (!parsed) return { meta: null };
  const expectedType = parsed.kind === 'pelicula' ? 'movie' : 'series';
  if (type !== expectedType) return { meta: null };

  try {
    const detail = await fetchSpinFlixDetail(parsed.kind, parsed.slug);
    if (!detail) return { meta: null };
    const meta = detailToMeta(detail, parsed.kind, parsed.slug);
    return {
      meta,
      cacheMaxAge: 3600,
      staleRevalidate: 7200,
      staleError: 86400,
    };
  } catch (_) {
    return { meta: null };
  }
}

function parseExternalStreamId(type, rawId) {
  const parts = String(rawId || '').trim().split(':');
  if (/^tt\d+$/i.test(parts[0] || '')) {
    const imdbId = parts[0].toLowerCase();
    const season = parts.length >= 3 ? Number(parts[1]) : null;
    const episode = parts.length >= 3 ? Number(parts[2]) : null;
    return { source: 'imdb', imdbId, season, episode, mediaType: type === 'movie' ? 'movie' : 'series' };
  }
  if (parts[0] === 'kitsu' && /^\d+$/.test(parts[1] || '')) {
    const kitsuId = parts[1];
    const episode = parts.length >= 3 ? Number(parts[2]) : (type === 'series' ? 1 : null);
    return { source: 'kitsu', kitsuId, season: type === 'movie' ? null : 1, episode, mediaType: type === 'movie' ? 'movie' : 'series' };
  }
  if (parts[0] === 'tmdb') {
    if ((parts[1] === 'movie' || parts[1] === 'tv') && /^\d+$/.test(parts[2] || '')) {
      const mediaType = parts[1] === 'movie' ? 'movie' : 'series';
      return {
        source: 'tmdb',
        tmdbId: Number(parts[2]),
        season: parts.length >= 5 ? Number(parts[3]) : null,
        episode: parts.length >= 5 ? Number(parts[4]) : null,
        mediaType,
      };
    }
    if (/^\d+$/.test(parts[1] || '')) {
      return {
        source: 'tmdb',
        tmdbId: Number(parts[1]),
        season: parts.length >= 4 ? Number(parts[2]) : null,
        episode: parts.length >= 4 ? Number(parts[3]) : null,
        mediaType: type === 'movie' ? 'movie' : 'series',
      };
    }
  }
  return null;
}

async function lookupKitsu(kitsuId, timeoutMs = config.httpTimeoutMs) {
  const key = `kitsu:anime:${kitsuId}`;
  const cached = cache.get(key);
  if (cached !== undefined) return cached;
  return cache.coalesce(`load:${key}`, async () => {
    try {
      const data = await fetchJson(`https://kitsu.io/api/edge/anime/${encodeURIComponent(kitsuId)}`, {
        timeoutMs,
        headers: { Accept: 'application/vnd.api+json, application/json' },
      });
      const attr = data?.data?.attributes;
      if (!attr) {
        cache.set(key, null, 300);
        return null;
      }
      const titlesObj = attr.titles || {};
      const allTitles = [
        attr.canonicalTitle,
        titlesObj.en,
        titlesObj.en_us,
        titlesObj.en_jp,
        ...(Array.isArray(attr.abbreviatedTitles) ? attr.abbreviatedTitles : []),
      ].map((t) => String(t || '').trim()).filter(Boolean);
      const uniqueTitles = [...new Set(allTitles)];
      const info = {
        title: uniqueTitles[0] || null,
        altTitle: uniqueTitles[1] || null,
        aliases: uniqueTitles.slice(2),
        year: yearOf(attr.startDate),
        subtype: String(attr.subtype || '').toLowerCase(),
      };
      cache.set(key, info, KITSU_TTL_SECONDS);
      return info;
    } catch (_) {
      return null;
    }
  });
}

async function resolveExternalIdentity(type, rawId) {
  const parsed = parseExternalStreamId(type, rawId);
  if (!parsed) return null;

  if (parsed.source === 'imdb') {
    let meta = await cinemeta.lookup(parsed.mediaType, parsed.imdbId, config.httpTimeoutMs);
    if (!meta) {
      const altType = parsed.mediaType === 'movie' ? 'series' : 'movie';
      meta = await cinemeta.lookup(altType, parsed.imdbId, config.httpTimeoutMs);
    }
    if (!meta || !meta.name) return null;
    const tmdbNum = Number(meta.moviedb_id);
    const aliases = Array.isArray(meta.aliases)
      ? meta.aliases.map((a) => String(a || '').trim()).filter(Boolean)
      : [];
    return {
      imdbId: parsed.imdbId,
      tmdbId: Number.isSafeInteger(tmdbNum) && tmdbNum > 0 ? tmdbNum : null,
      title: String(meta.name).trim(),
      altTitle: aliases[0] || null,
      aliases: aliases.slice(1),
      year: yearOf(meta.year) || yearOf(meta.releaseInfo),
      mediaType: parsed.mediaType,
      season: parsed.season,
      episode: parsed.episode,
    };
  }

  if (parsed.source === 'kitsu') {
    const info = await lookupKitsu(parsed.kitsuId);
    if (!info || !info.title) return null;
    const isMovie = parsed.mediaType === 'movie' || info.subtype === 'movie';
    return {
      title: info.title,
      altTitle: info.altTitle,
      aliases: info.aliases,
      year: info.year,
      mediaType: isMovie ? 'movie' : 'series',
      season: isMovie ? null : (parsed.season || 1),
      episode: isMovie ? null : (parsed.episode || 1),
    };
  }

  if (parsed.source === 'tmdb') {
    try {
      const tmdb = require('./tmdb');
      const details = await tmdb.getDetails(parsed.mediaType, parsed.tmdbId);
      if (details && details.title) {
        return {
          tmdbId: parsed.tmdbId,
          imdbId: details.imdbId || null,
          title: details.title,
          altTitle: details.originalTitle || null,
          year: yearOf(details.year),
          mediaType: parsed.mediaType,
          season: parsed.season,
          episode: parsed.episode,
        };
      }
    } catch (_) { /* sin credenciales TMDB o no encontrado */ }
  }

  return null;
}

function hitToStremioStream(hit, groupSlug) {
  const origin = hit.playbackOrigin || 'https://vimeos.net';
  const audio = hit.audioLabel || 'Español';
  const qualityParts = [hit.embedQuality, hit.resolution, 'HLS'].filter(Boolean);
  const safeGroup = String(`${groupSlug || 'vod'}-${audio}`)
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, '-')
    .replace(/^-+|-+$/g, '');

  const stream = {
    name: `SpinFlix · ${audio}`,
    title: [hit.title, qualityParts.join(' · ')].filter(Boolean).join('\n'),
    url: hit.url,
    ...(Array.isArray(hit.subtitles) && hit.subtitles.length ? { subtitles: hit.subtitles } : {}),
    behaviorHints: {
      notWebReady: true,
      proxyHeaders: {
        request: {
          Referer: `${origin}/`,
          Origin: origin,
        },
      },
      bingeGroup: `ramdonlatam-spinflix-${safeGroup}`,
    },
  };
  return stream;
}

function computeStreamTtl(hits) {
  const expiries = hits.map((h) => Number(h?.expiresAt)).filter((n) => Number.isFinite(n) && n > 0);
  if (!expiries.length) return 600;
  return Math.min(900, vimeosCacheSeconds(Math.min(...expiries)));
}

async function handleSpinFlixStream(type, rawId) {
  if (!isVodStreamId(type, rawId)) return { streams: [] };
  const id = String(rawId || '').trim();
  const cacheKey = `spfx:stream:${type}:${id}`;
  const cached = cache.get(cacheKey);
  if (cached !== undefined) return cached;

  return cache.coalesce(`load:${cacheKey}`, async () => {
    try {
      const direct = parseSpinoffUrlOrId(id);
      let result;
      let groupSlug = id;

      if (direct) {
        const isMovie = direct.kind === 'pelicula';
        const resolved = {
          mediaType: isMovie ? 'movie' : 'series',
          season: isMovie ? null : (direct.season || 1),
          episode: isMovie ? null : (direct.episode || 1),
        };
        result = await hitsFromSlug(direct.kind, direct.slug, resolved);
        groupSlug = `${direct.kind}-${direct.slug}`;
      } else {
        const resolved = await resolveExternalIdentity(type, id);
        if (!resolved) return { streams: [], cacheMaxAge: 120 };
        result = await searchSpinFlix('', resolved, resolved.title);
        groupSlug = result?.slug ? `${result.kind}-${result.slug}` : (resolved.imdbId || id);
      }

      const hits = Array.isArray(result?.hits) ? result.hits : [];
      const streams = hits.map((hit) => hitToStremioStream(hit, groupSlug));
      const ttl = streams.length ? computeStreamTtl(hits) : 120;
      const response = {
        streams,
        cacheMaxAge: ttl,
        staleRevalidate: ttl,
      };
      if (streams.length) cache.set(cacheKey, response, ttl);
      return response;
    } catch (_) {
      return { streams: [], cacheMaxAge: 60 };
    }
  });
}

module.exports = {
  SPINFLIX_CATALOGS,
  spinflixCatalogManifests,
  isSpinFlixCatalog,
  isSpinFlixId,
  isVodStreamId,
  parseSpinoffUrlOrId,
  handleSpinFlixCatalog,
  handleSpinFlixMeta,
  handleSpinFlixStream,
};
