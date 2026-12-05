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
const requestScope = require('./requestScope');
const userConfig = require('./userConfig');
const { fetchJson } = require('./http');
const { mediaKind } = require('./mediaParse');
const { isDirectMedia } = require('./directMedia');
const { hitLanguages } = require('./streamChoices');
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
const {
  fetchLaMovieExtras,
  searchLaCartoonsMp4,
  searchAnimeMp4Servers,
} = require('./mp4Servers');
const { searchVimeus } = require('./sites/vimeus');
const { searchVideoApi } = require('./sites/videoapi');
const { searchPomfy } = require('./sites/pomfy');
const { searchPelisJuanita } = require('./sites/pelisjuanita');
const { searchAllcalidadCc } = require('./sites/allcalidadcc');
const { searchCinehax } = require('./sites/cinehax');
const { searchCuevana3Fi } = require('./sites/cuevana3fi');
const { searchPelispediaNl } = require('./sites/pelispedianl');
const { searchAllpeliculas } = require('./sites/allpeliculas');
const { searchMovienerdsHits } = require('./sites/movienerds');
const { searchCuevanas3 } = require('./sites/cuevanas3');
const { searchHackstore } = require('./sites/hackstore');
const { searchAllcalidad } = require('./sites/allcalidad');
const { searchLamovie } = require('./sites/lamovie');
const { searchMega1080 } = require('./sites/mega1080');
const { searchSeriesyonkis } = require('./sites/seriesyonkis');
const { searchFanpelis } = require('./fanpelis');
const { searchFuegoCine } = require('./sites/fuegocine');
const { searchPelis182 } = require('./sites/pelis182');
const { searchUltraPelisHd } = require('./sites/ultrapelishd');
const { searchAnimeAv1 } = require('./sites/animeav1');
const { searchOtakusTv } = require('./sites/otakustv');
const { searchAnimeFlv } = require('./sites/animeflv');
const { searchSeriesBl } = require('./sites/seriesbl');
const { searchDoramasYt } = require('./sites/doramasyt');
const comunidad = require('./comunidad');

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
    const cinemetaTmdb = Number(meta?.moviedb_id);
    let tmdbId = Number.isSafeInteger(cinemetaTmdb) && cinemetaTmdb > 0 ? cinemetaTmdb : null;
    const aliases = Array.isArray(meta?.aliases)
      ? meta.aliases.map((a) => String(a || '').trim()).filter(Boolean)
      : [];
    const genres = Array.isArray(meta?.genres)
      ? meta.genres.map((g) => String(g || '').trim()).filter(Boolean)
      : [];
    let title = meta?.name ? String(meta.name).trim() : null;
    let year = yearOf(meta?.year) || yearOf(meta?.releaseInfo);
    let isAnime = false;

    // Enriquecimiento opcional con TMDB (solo si hay credenciales configuradas):
    // rescata `tmdbId`, título en español para los scrapers hispanos o identidad
    // completa cuando Cinemeta no respondió.
    if (config.tmdbConfigured && (!title || !tmdbId || !aliases.length)) {
      try {
        const tmdb = require('./tmdb');
        const found = await tmdb.findByImdbId(parsed.imdbId, 'es-MX', Math.min(config.httpTimeoutMs, 2500));
        const rec = parsed.mediaType === 'movie' ? (found?.movie || found?.tv) : (found?.tv || found?.movie);
        if (rec) {
          const idNum = Number(rec.id);
          if (!tmdbId && Number.isSafeInteger(idNum) && idNum > 0) tmdbId = idNum;
          const esTitle = String(rec.title || rec.name || '').trim();
          const origTitle = String(rec.original_title || rec.original_name || '').trim();
          if (!title) {
            title = esTitle || origTitle || null;
          } else if (esTitle && esTitle.toLowerCase() !== title.toLowerCase()
            && !aliases.some((a) => a.toLowerCase() === esTitle.toLowerCase())) {
            aliases.unshift(esTitle);
          }
          if (origTitle && title && origTitle.toLowerCase() !== title.toLowerCase()
            && !aliases.some((a) => a.toLowerCase() === origTitle.toLowerCase())) {
            aliases.push(origTitle);
          }
          if (!year) year = yearOf(rec.release_date || rec.first_air_date);
          const gids = Array.isArray(rec.genre_ids) ? rec.genre_ids : [];
          if (gids.includes(16) && String(rec.original_language || '').toLowerCase() === 'ja') {
            isAnime = true;
          }
        }
      } catch (_) { /* TMDB opcional */ }
    }

    if (!title) return null;
    return {
      source: 'imdb',
      imdbId: parsed.imdbId,
      tmdbId,
      title,
      altTitle: aliases[0] || null,
      aliases: aliases.slice(1),
      year,
      genres,
      ...(isAnime ? { isAnime: true } : {}),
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
      source: 'kitsu',
      isAnime: true,
      title: info.title,
      altTitle: info.altTitle,
      aliases: info.aliases,
      year: info.year,
      genres: ['Anime'],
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
        const cleanOrig = details.originalTitle
          && details.originalTitle.toLowerCase() !== details.title.toLowerCase()
          ? details.originalTitle : null;
        return {
          source: 'tmdb',
          tmdbId: parsed.tmdbId,
          imdbId: details.imdbId || null,
          title: details.title,
          altTitle: cleanOrig,
          year: yearOf(details.year),
          genres: Array.isArray(details.genres) ? details.genres : [],
          ...(details.isAnime ? { isAnime: true } : {}),
          mediaType: parsed.mediaType,
          season: parsed.season,
          episode: parsed.episode,
        };
      }
    } catch (_) { /* sin credenciales TMDB: Vimeus y VideoAPI resuelven directo por tmdbId */ }
    return {
      source: 'tmdb',
      tmdbId: parsed.tmdbId,
      imdbId: null,
      title: null,
      altTitle: null,
      year: null,
      genres: [],
      mediaType: parsed.mediaType,
      season: parsed.season,
      episode: parsed.episode,
    };
  }

  return null;
}

const PROVIDER_TOKENS_RE = /\b(?:spinflix|spinoff|vimeus|vimeos|videoapi|videoapp|pelisjuanita|allpel[ií]culas|allcalidad(?:\s*cc)?|cuevanas?\s*3(?:\s*fi)?|hackstore|cinehax|pelispedia|lamovie(?:bot)?|mega1080|seriesyonkis|fanpelis|fuegocine|ultrapelishd|ultrapelis|moviemaster|movienerds|seriesbl|doramasyt|paulinito|unlimplay|pomfy|pelis182|animesdigital|doodstream|lacartoons|animeav1|otakustv\d*|animeflv|mp4upload|ok\.ru|mycdn|streamwish|filemoon|filelions|vidhide|streamtape|mixdrop|zilla-networks)\b/gi;

function shortAudioBadge(label) {
  const raw = String(label || '').trim();
  if (!raw) return 'Esp';
  const norm = raw.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  if (norm === 'lat' || norm === 'cast' || norm === 'sub' || norm === 'pt') return raw;
  if (/dual.*lat|lat.*dual/.test(norm)) return 'Dual Lat';
  // «Dublado» es el doblaje brasileño; si el mismo maestro trae pista latina se
  // anuncian los dos, que es lo que declara la fuente.
  if (/\b(?:dub|dublado|portugues|pt|ptb)\b/.test(norm) && !/\bsub/.test(norm)) {
    return /\blat/.test(norm) ? 'PT·Lat' : 'PT';
  }
  if (/\blat/.test(norm) && !/\bsub/.test(norm)) return 'Lat';
  if (/\b(?:cast|espana)/.test(norm) && !/\bsub/.test(norm)) return 'Cast';
  if (/\bsub/.test(norm)) return 'Sub';
  return raw;
}

function formatOfHit(hit) {
  if (hit?.infoHash) return 'P2P';
  if (String(hit?.quality || '').toUpperCase() === 'MP4') return 'MP4';
  if (hit?.url && mediaKind(hit.url) === 'mp4') return 'MP4';
  return 'HLS';
}

function qualityInfoOf(hit) {
  // Se lee también `hit.quality`: es donde la comunidad guarda la calidad que
  // declara el donante ('1080p', '4K'…). Ignorarla dejaba el distintivo vacío y
  // muchos streams salían etiquetados por una heurística de URL que marcaba
  // «4K UHD» cualquier HLS del CDN de Byse/Vimeos (todas sus master.m3u8 llevan
  // `_x/` en la ruta).
  const raw = [hit?.resolution, hit?.embedQuality, hit?.quality].filter(Boolean).join(' ');
  const isHdr = /\b(?:hdr10\+?|hdr|dolby\s*vision)\b/i.test(`${raw} ${hit?.title || ''}`);
  const hdrSuffix = isHdr ? ' HDR' : '';

  if (/\b(?:2160p|4k|uhd)\b/i.test(raw)) {
    return { badge: `4K UHD${hdrSuffix}`, detail: `4K Ultra HD${hdrSuffix}`, code: '2160p', rank: 5 };
  }
  if (/\b(?:1440p|2k|qhd)\b/i.test(raw)) {
    return { badge: '1440p QHD', detail: '2K QHD (1440p)', code: '1440p', rank: 4 };
  }
  if (/\b(?:1080p|1080i|full\s*hd|fhd|1920x1080)\b/i.test(raw)) {
    return { badge: '1080p FHD', detail: `Full HD 1080p${hdrSuffix}`, code: '1080p', rank: 3 };
  }
  if (/\b(?:720p|1280x720)\b/i.test(raw)) {
    return { badge: '720p HD', detail: 'HD 720p', code: '720p', rank: 2 };
  }
  if (/\b(?:480p|854x480|640x480|sd)\b/i.test(raw)) {
    return { badge: '480p SD', detail: 'SD 480p', code: '480p', rank: 1 };
  }
  if (/\b360p\b/i.test(raw)) {
    return { badge: '360p SD', detail: 'SD 360p', code: '360p', rank: 0.8 };
  }
  if (/\b(?:hdcam|camrip|cam|telesync|hdts)\b/i.test(raw)) {
    return { badge: 'CAM', detail: 'CAM · Cine', code: 'cam', rank: 0.3 };
  }
  if (/\bhd\b/i.test(raw)) {
    return { badge: 'HD', detail: 'Alta Definición HD', code: 'hd', rank: 1.8 };
  }

  // Ni el título ni la URL prueban la calidad: sin declaración del proveedor no
  // se inventa un «4K UHD» por la forma de la ruta. Lo que se sabe, se anuncia
  // arriba; si no se conoce, se indica sin inventar resolución.
  return {
    badge: 'Auto',
    detail: 'Calidad no indicada',
    code: 'hd',
    rank: 1.5,
  };
}

function formatInfoOf(hit) {
  const format = formatOfHit(hit);
  if (format === 'MP4') return { code: 'MP4', pill: '⚡ MP4', detail: 'MP4 Directo' };
  if (format === 'P2P') return { code: 'P2P', pill: '🧲 P2P', detail: 'Torrent P2P' };
  return { code: 'HLS', pill: '▶ HLS', detail: 'HLS Streaming' };
}

const AUDIO_LANGUAGE_INFO = {
  es: { short: 'ES', full: 'Español' }, en: { short: 'EN', full: 'Inglés' }, fr: { short: 'FR', full: 'Francés' },
  de: { short: 'DE', full: 'Alemán' }, it: { short: 'IT', full: 'Italiano' },
  pl: { short: 'PL', full: 'Polaco' }, ja: { short: 'JA', full: 'Japonés' },
  ko: { short: 'KO', full: 'Coreano' }, zh: { short: 'ZH', full: 'Chino' },
  hi: { short: 'HI', full: 'Hindi' }, ru: { short: 'RU', full: 'Ruso' },
  tr: { short: 'TR', full: 'Turco' }, nl: { short: 'NL', full: 'Neerlandés' },
  ar: { short: 'AR', full: 'Árabe' }, sv: { short: 'SV', full: 'Sueco' },
  da: { short: 'DA', full: 'Danés' }, no: { short: 'NO', full: 'Noruego' },
  fi: { short: 'FI', full: 'Finés' }, cs: { short: 'CS', full: 'Checo' },
  hu: { short: 'HU', full: 'Húngaro' }, ro: { short: 'RO', full: 'Rumano' },
  uk: { short: 'UK', full: 'Ucraniano' }, el: { short: 'EL', full: 'Griego' },
  he: { short: 'HE', full: 'Hebreo' }, th: { short: 'TH', full: 'Tailandés' },
  vi: { short: 'VI', full: 'Vietnamita' }, id: { short: 'ID', full: 'Indonesio' },
  ms: { short: 'MS', full: 'Malayo' }, bn: { short: 'BN', full: 'Bengalí' },
  ta: { short: 'TA', full: 'Tamil' }, te: { short: 'TE', full: 'Telugu' },
  ml: { short: 'ML', full: 'Malayalam' }, fa: { short: 'FA', full: 'Persa' },
  ur: { short: 'UR', full: 'Urdu' }, fil: { short: 'FIL', full: 'Filipino' },
  sr: { short: 'SR', full: 'Serbio' }, hr: { short: 'HR', full: 'Croata' },
  bg: { short: 'BG', full: 'Búlgaro' },
};

function audioInfoOf(hit) {
  const raw = String(hit?.audioLabel || '').trim();
  const norm = raw.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  const extraHint = `${raw} ${hit?.embedQuality || ''} ${hit?.title || ''}`.toLowerCase();
  const languages = hitLanguages({ audioLabel: raw });
  const hasSub = /\bsub/.test(norm) || languages.includes('sub');
  const hasLat = languages.includes('lat');
  const hasCast = /\b(?:castellan[oa]?|cast|espana)\b/.test(norm) || /\bes[-\s](?:es|eu)\b/.test(norm);
  const hasEnglish = languages.includes('en') || /\b(?:ingles|english|eng|ing)\b/.test(norm);
  const hasDual = /\bdual\b/.test(norm) || (/\bdual\b/.test(extraHint) && !hasSub);
  const hasPt = languages.includes('pt');

  // Portugués brasileño delante: una fuente «dublado» no es ni latina ni
  // castellana, y si el maestro trae además la pista latina se dicen las dos.
  if (hasPt && !hasSub) {
    return hasLat
      ? { short: 'PT·Lat', full: '🇧🇷 Portugués · 🇲🇽 Latino', slug: 'pt-lat' }
      : { short: 'PT', full: '🇧🇷 Portugués (dublado)', slug: 'pt' };
  }
  if (hasLat && !hasSub && (hasDual || hasEnglish)) {
    return { short: 'Dual', full: '🇲🇽 Dual Latino', slug: 'dual-lat' };
  }
  if (hasCast && !hasSub && (hasDual || hasEnglish)) {
    return { short: 'Dual', full: '🇪🇸 Dual Castellano', slug: 'dual-cast' };
  }
  if (hasSub) {
    if (/\bjapones/.test(norm)) return { short: 'Sub', full: '🇯🇵 Japonés · Sub Esp', slug: 'sub' };
    if (/\bcoreano/.test(norm)) return { short: 'Sub', full: '🇰🇷 Coreano · Sub Esp', slug: 'sub' };
    if (/\bingles/.test(norm)) return { short: 'Sub', full: '🇺🇸 Original · Sub Esp', slug: 'sub' };
    return { short: 'Sub', full: '💬 Subtitulado Esp', slug: 'sub' };
  }

  const items = [];
  if (hasLat) items.push({ short: 'Lat', full: '🇲🇽 Español Latino', slug: 'lat' });
  if (hasCast) items.push({ short: 'Cast', full: '🇪🇸 Castellano', slug: 'cast' });
  for (const code of languages) {
    if (code === 'es' && (hasLat || hasCast)) continue;
    if (AUDIO_LANGUAGE_INFO[code]) items.push({ ...AUDIO_LANGUAGE_INFO[code], slug: code });
  }
  const unique = items.filter((item, index) => items.findIndex((other) => other.slug === item.slug) === index);
  if (unique.length) {
    return {
      short: unique.map((item) => item.short).join('+'),
      full: unique.map((item) => item.full).join(' · '),
      slug: unique.map((item) => item.slug).join('-'),
    };
  }
  return { short: '?', full: raw ? 'Audio no identificado' : 'Audio no indicado', slug: 'unknown' };
}

function stripProviderTokens(value) {
  return String(value || '')
    .replace(PROVIDER_TOKENS_RE, '')
    .replace(/\s*[·|-]\s*(?=[·|-]|$)/g, '')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

function humanizeSlug(slug) {
  const cleaned = String(slug || '')
    .replace(/-(?:19|20)\d{2}$/, '')
    .replace(/[-_]+/g, ' ')
    .trim();
  if (!cleaned) return '';
  return cleaned.replace(/\b[a-z]/g, (ch) => ch.toUpperCase());
}

function workHeading(context = {}) {
  const { resolved, direct, primaryTitle, type, isAnime } = context;
  const mediaType = resolved?.mediaType || (type === 'movie' ? 'movie' : 'series');
  const rawName = resolved?.title
    || primaryTitle
    || humanizeSlug(direct?.slug)
    || (mediaType === 'movie' ? 'Película' : (isAnime ? 'Anime' : 'Serie'));
  const cleanName = stripProviderTokens(rawName) || (mediaType === 'movie' ? 'Película' : 'Serie');
  const icon = isAnime ? '⛩️' : (mediaType === 'movie' ? '🎬' : '📺');

  if (mediaType === 'movie') {
    const yr = resolved?.year || yearOf(/-((?:19|20)\d{2})$/.exec(direct?.slug || '')?.[1]);
    const hasYrInTitle = yr && cleanName.includes(String(yr));
    return yr && !hasYrInTitle ? `${icon} ${cleanName} (${yr})` : `${icon} ${cleanName}`;
  }

  const season = Number(resolved?.season || direct?.season || 1);
  const episode = Number(resolved?.episode || direct?.episode || 1);
  return `${icon} ${cleanName} · T${season} · Ep. ${episode}`;
}

function hitToStremioStream(hit, context, index = 0, totalCount = 1, slot = 1) {
  const qual = qualityInfoOf(hit);
  const fmt = formatInfoOf(hit);
  const aud = audioInfoOf(hit);
  const safeGroup = String(`${context?.groupSlug || 'vod'}-${qual.code}-${fmt.code}-${aud.slug}-${slot}`)
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, '-')
    .replace(/^-+|-+$/g, '');

  const name = `${qual.badge}\n${fmt.pill} · ${aud.short}`;
  const line1 = workHeading(context);
  const line2 = `🎞️ ${qual.detail} · ${fmt.detail}`;
  const hasSubs = Array.isArray(hit.subtitles) && hit.subtitles.length > 0;
  const line3 = [
    aud.full,
    hasSubs ? 'Subtítulos CC' : '',
    totalCount > 1 ? `Opción ${index + 1}` : '',
  ].filter(Boolean).join(' · ');
  const title = [line1, line2, line3].join('\n');

  if (fmt.code === 'P2P' && hit.infoHash) {
    return {
      name,
      title,
      infoHash: hit.infoHash,
      ...(Array.isArray(hit.sources) && hit.sources.length ? { sources: hit.sources } : {}),
      behaviorHints: {
        notWebReady: true,
        bingeGroup: `ramdonlatam-${safeGroup}`,
      },
    };
  }

  const origin = hit.playbackOrigin || (hit.url ? (() => {
    try { return new URL(hit.url).origin; } catch { return 'https://vimeos.net'; }
  })() : 'https://vimeos.net');

  const cleanOrigin = origin.replace(/\/+$/, '');
  const reqHeaders = {
    Referer: `${cleanOrigin}/`,
    Origin: cleanOrigin,
  };
  if (hit.requestHeaders && typeof hit.requestHeaders === 'object') {
    for (const [k, v] of Object.entries(hit.requestHeaders)) {
      if (typeof v !== 'string' || !v.trim() || /[\r\n]/.test(v)) continue;
      if (/^(?:referer|origin|user-agent|accept|accept-language|x-[a-z0-9-]+)$/i.test(k)) {
        reqHeaders[k] = v.trim();
      }
    }
  }

  return {
    name,
    title,
    url: hit.url,
    ...(hasSubs ? { subtitles: hit.subtitles } : {}),
    behaviorHints: {
      notWebReady: true,
      proxyHeaders: {
        request: reqHeaders,
      },
      bingeGroup: `ramdonlatam-${safeGroup}`,
    },
  };
}

const PROXY_QUERY_KEYS = ['url', 'src', 'id', 'video', 'file', 'stream'];
const VIMEOS_EDGE_RE = /^(?:p|s|srv|cdn|edge)\d+\.(vimeos\.[a-z]+)$/i;

function streamDedupKey(hit) {
  if (hit?.infoHash) return `btih:${hit.infoHash}`;
  const audio = shortAudioBadge(hit?.audioLabel);
  try {
    const u = new URL(String(hit?.url || ''));
    const normHost = u.hostname.toLowerCase().replace(VIMEOS_EDGE_RE, '$1');
    const port = u.port ? `:${u.port}` : '';
    const originKey = `${u.protocol}//${normHost}${port}`;
    // Endpoints proxy que diferencian el vídeo por query string (p. ej. MovieNerds).
    const proxyParts = [];
    for (const param of PROXY_QUERY_KEYS) {
      const val = u.searchParams.get(param);
      if (val) proxyParts.push(`${param}=${val}`);
    }
    if (proxyParts.length) {
      return `${originKey}${u.pathname}?${proxyParts.join('&')}|${audio}`;
    }
    if (u.pathname.length >= 16 && /\.(?:m3u8|mp4|m4v)$/i.test(u.pathname)) {
      return `${originKey}${u.pathname}|${audio}`;
    }
    return `${originKey}${u.pathname}${u.search}|${audio}`;
  } catch {
    return `${hit?.url || ''}|${audio}`;
  }
}

function isExpiredHit(hit, now = Date.now()) {
  const exp = Number(hit?.expiresAt);
  return Number.isFinite(exp) && exp > 1e11 && exp <= now + 30_000;
}

const CB_FAIL_THRESHOLD = 2;
const HARD_REASON_RE = /^(?:http-(?:403|429|5\d\d)|timeout|challenge)$/;

function cbCooldownSeconds() {
  const sec = Number(config.streamProviderCooldownSeconds);
  return Number.isFinite(sec) && sec > 0 ? sec : 0;
}

function isCircuitOpen(providerKey) {
  if (!providerKey || !cbCooldownSeconds()) return false;
  const entry = cache.get(`spfx:cb:${providerKey}`);
  return Boolean(entry && entry.openUntil && entry.openUntil > Date.now());
}

function isHardProviderFailure(err) {
  if (!err || err.requestLimit) return false;
  if (err.challenge || err.code === 'CHALLENGE') return true;
  const status = Number(err.status);
  if (status === 403 || status === 429 || (status >= 500 && status <= 599)) return true;
  if (err.name === 'TimeoutError' || err.name === 'AbortError') return true;
  return !status;
}

function recordProviderFailure(providerKey) {
  const ttl = cbCooldownSeconds();
  if (!providerKey || !ttl) return;
  const key = `spfx:cb:${providerKey}`;
  const prev = cache.get(key);
  const fails = (prev?.fails || 0) + 1;
  const openUntil = fails >= CB_FAIL_THRESHOLD ? Date.now() + ttl * 1000 : 0;
  cache.set(key, { fails, openUntil }, ttl);
}

function recordProviderSuccess(providerKey) {
  if (!providerKey) return;
  cache.del(`spfx:cb:${providerKey}`);
}

function hitPriority(hit) {
  const format = formatOfHit(hit);
  const prov = String(hit?.provider || '').toLowerCase();
  const audio = shortAudioBadge(hit?.audioLabel);
  const audioRank = (audio === 'Lat' || audio === 'Dual Lat' || audio === 'Cast') ? 0 : 1;
  const qualBonus = qualityInfoOf(hit).rank * 0.05;
  if (prov === 'spinflix' && format !== 'P2P') return (0 + audioRank) - qualBonus;
  if (format === 'MP4') return (2 + audioRank) - qualBonus;
  if (prov === 'vimeus') return (3 + audioRank) - qualBonus;
  if (format === 'HLS') return (4 + audioRank) - qualBonus;
  return (10 + audioRank) - qualBonus;
}

function isAnimeTarget(directKind, resolved) {
  if (directKind === 'anime' || resolved?.isAnime || resolved?.source === 'kitsu') return true;
  const genres = Array.isArray(resolved?.genres) ? resolved.genres : [];
  return genres.some((g) => /anime|animaci[oó]n|animation/i.test(String(g || '')));
}

async function safeProviderCall(thunk, timeoutMs = 5500, providerKey = null) {
  if (providerKey && isCircuitOpen(providerKey)) return [];
  let timer;
  let timedOut = false;
  try {
    const out = await Promise.race([
      Promise.resolve().then(thunk),
      new Promise((resolve) => {
        timer = setTimeout(() => {
          timedOut = true;
          resolve({ hits: [], reason: 'timeout' });
        }, timeoutMs);
      }),
    ]);
    if (providerKey) {
      if (timedOut || HARD_REASON_RE.test(String(out?.reason || ''))) {
        recordProviderFailure(providerKey);
      } else if (!out?.skipped) {
        recordProviderSuccess(providerKey);
      }
    }
    return Array.isArray(out?.hits) ? out.hits : [];
  } catch (err) {
    if (providerKey && isHardProviderFailure(err)) {
      recordProviderFailure(providerKey);
    }
    return [];
  } finally {
    if (timer) clearTimeout(timer);
  }
}

function buildResolvedFromDetail(detail, kind, direct) {
  if (!detail || typeof detail !== 'object') return null;
  const isMovie = kind === 'pelicula';
  const title = String(detail.title || detail.tmdb_title || '').trim();
  if (!title) return null;
  const orig = String(detail.original_title || '').trim();
  const tmdbNum = Number(detail.tmdb_id);
  const imdbRaw = String(detail.imdb_id || '').trim();
  return {
    mediaType: isMovie ? 'movie' : 'series',
    title,
    altTitle: orig && orig.toLowerCase() !== title.toLowerCase() ? orig : null,
    year: yearOf(detail.year) || yearOf(detail.release_date),
    tmdbId: Number.isSafeInteger(tmdbNum) && tmdbNum > 0 ? tmdbNum : null,
    imdbId: /^tt\d+$/i.test(imdbRaw) ? imdbRaw.toLowerCase() : null,
    genres: Array.isArray(detail.genres) ? detail.genres : [],
    isAnime: kind === 'anime',
    season: isMovie ? null : (direct.season || 1),
    episode: isMovie ? null : (direct.episode || 1),
  };
}

const VIDAPI_MIRRORS = [
  { key: 'pelisjuanita', search: searchPelisJuanita },
  { key: 'allcalidadcc', search: searchAllcalidadCc },
  { key: 'cinehax', search: searchCinehax },
  { key: 'cuevana3fi', search: searchCuevana3Fi },
  { key: 'pelispedianl', search: searchPelispediaNl },
];

/** Fuentes que pasan tanto el allowlist del despliegue como el del usuario. */
function activeVodProviders(cfg) {
  const userKeys = new Set(userConfig.activeProviderKeys(cfg));
  const configured = config.streamProviders;
  let deploymentKeys = null;
  if (Array.isArray(configured)) {
    if (!configured.length) {
      deploymentKeys = new Set();
    } else {
      const known = userConfig.activeProviderKeys({ providers: configured });
      // Conserva el comportamiento de enlaces .env antiguos que solo tenían
      // nombres retirados: no conviertas ese allowlist vacío en «todo apagado».
      if (known.length) deploymentKeys = new Set(known);
    }
  }
  let active = userConfig.PROVIDER_KEYS.filter((key) => userKeys.has(key)
    && (!deploymentKeys || deploymentKeys.has(key)));
  if (config.fanpelisEnabled === false) active = active.filter((key) => key !== 'fanpelis');
  if (!comunidad.configured()) active = active.filter((key) => key !== 'comunidad');
  return active;
}

/**
 * Consulta la familia `vidapi` (`pelisjuanita.org` → espejos `allcalidad.cc`,
 * `cinehax.org`, `cuevana3.fi`, `pelispedia.nl`). Como comparten base de datos
 * y reproductor `videoapp.mov`, solo se salta al siguiente espejo cuando el
 * anterior falla por red/bloqueo/timeout (sin repetir búsquedas idénticas).
 */
async function searchVidapiWithFailover(resolved, timeoutMs, enabledProviders) {
  const deadline = Date.now() + timeoutMs;
  for (const { key, search } of VIDAPI_MIRRORS) {
    if (!enabledProviders.has(key) || isCircuitOpen(key)) continue;
    const remaining = deadline - Date.now();
    if (remaining < 800 || requestScope.remainingSubrequests() <= 1) break;
    try {
      const out = await search(resolved.title, resolved, resolved.title, remaining);
      if (out && (Array.isArray(out.hits) || out.skipped)) {
        if (HARD_REASON_RE.test(String(out.reason || ''))) {
          recordProviderFailure(key);
          continue;
        }
        if (!out.skipped) recordProviderSuccess(key);
        return Array.isArray(out.hits) ? out.hits : [];
      }
    } catch (err) {
      if (err?.requestLimit) break;
      if (isHardProviderFailure(err)) recordProviderFailure(key);
      // Fallo de red o bloqueo en este espejo: probar el siguiente dominio vidapi.
    }
  }
  return [];
}

/**
 * Segunda tanda de fuentes de películas/series.
 *
 * La configuración personal se aplica antes de lanzar cada búsqueda, no solo
 * al filtrar los hits al final. Así una fuente desmarcada no consume peticiones
 * del presupuesto del Worker. Los espejos VidAPI se limitan al subconjunto
 * seleccionado; MovieNerds requiere TMDB, y SeriesBL/DoramasYT solo entran
 * cuando se activan expresamente.
 */
async function fanOutSecondaryProviders(resolved, directKind, postIdHint, options = {}) {
  const timeoutMs = 5200;
  const overallDeadline = Date.now() + 9200;
  const wave1 = [];
  const enabledProviders = new Set(activeVodProviders(options.cfg));
  const enabled = (key) => enabledProviders.has(key);
  const hasVidapi = VIDAPI_MIRRORS.some(({ key }) => enabled(key));

  if (postIdHint && (enabled('spinflix') || enabled('videoapi'))) {
    wave1.push(safeProviderCall(() => fetchLaMovieExtras(postIdHint, resolved, 4200), 4500));
  }

  if (resolved) {
    const anime = isAnimeTarget(directKind, resolved);
    const effectiveResolved = anime && !resolved.isAnime ? { ...resolved, isAnime: true } : resolved;

    if (enabled('vimeus') && !options.vimeusChecked && (effectiveResolved.tmdbId || effectiveResolved.imdbId)) {
      wave1.push(
        safeProviderCall(
          () => searchVimeus(effectiveResolved.title || '', effectiveResolved, effectiveResolved.title || null, 4200),
          4400,
          'vimeus',
        ),
      );
    }
    if (effectiveResolved.tmdbId) {
      wave1.push(
        ...(enabled('videoapi') ? [safeProviderCall(
          () => searchVideoApi(effectiveResolved.title || '', effectiveResolved, effectiveResolved.title || null, 4000),
          4200,
          'videoapi',
        )] : []),
        ...(enabled('movienerds') ? [safeProviderCall(
          () => searchMovienerdsHits(effectiveResolved.title || '', effectiveResolved, effectiveResolved.title || null, timeoutMs),
          timeoutMs,
          'movienerds',
        )] : []),
        // Portugués brasileño. Su visor exige una prueba de trabajo (CPU pura,
        // 43-1758 ms medidos), que no cabe en los 10 ms del plan Free del
        // Worker: allí el propio adaptador se descarta (`pow-cpu-limit`).
        ...(enabled('pomfy') ? [safeProviderCall(
          () => searchPomfy(effectiveResolved.title || '', effectiveResolved, effectiveResolved.title || null, 11000),
          11500,
          'pomfy',
        )] : []),
      );
    }

    // Aportes de la comunidad (Supabase): una petición a la base y, como mucho,
    // tres aperturas de visor. Va en la primera oleada porque es la fuente más
    // barata y puede traer P2P o un medio directo sin abrir nada. Se busca por
    // id, no por título: sin identidad no hay nada que consultar.
    if (enabled('comunidad') && comunidad.shouldQuery(effectiveResolved, options.cfg)) {
      wave1.push(
        safeProviderCall(
          () => comunidad.searchComunidad('', effectiveResolved, effectiveResolved.title || null, timeoutMs),
          timeoutMs,
          'comunidad',
        ),
      );
    }

    if (effectiveResolved.title) {
      const canUseUph = enabled('ultrapelishd') && !options.uphChecked
        && (hasUltraPelisHdSession() || !Number.isFinite(requestScope.remainingSubrequests()));
      // Pelis182 no usa Vimeos: el reproductor Paulinito declara HLS/MP4
      // directos. Se prueba tanto para cine/series como para anime.
      if (enabled('pelis182')) {
        wave1.push(safeProviderCall(
          () => searchPelis182(effectiveResolved.title, effectiveResolved, effectiveResolved.title, timeoutMs),
          timeoutMs,
          'pelis182',
        ));
      }
      if (anime) {
        if (enabled('animeav1')) {
          wave1.push(
            safeProviderCall(() => searchAnimeMp4Servers(effectiveResolved, timeoutMs), timeoutMs),
            safeProviderCall(() => searchAnimeAv1(effectiveResolved.title, effectiveResolved, effectiveResolved.title, timeoutMs), timeoutMs, 'animeav1'),
          );
        }
        if (enabled('otakustv')) {
          wave1.push(safeProviderCall(() => searchOtakusTv(effectiveResolved.title, effectiveResolved, effectiveResolved.title, timeoutMs), timeoutMs, 'otakustv'));
        }
        if (enabled('animeflv')) {
          wave1.push(safeProviderCall(() => searchAnimeFlv(effectiveResolved.title, effectiveResolved, effectiveResolved.title, timeoutMs), timeoutMs, 'animeflv'));
        }
        if (enabled('cuevanas3')) {
          wave1.push(safeProviderCall(() => searchCuevanas3(effectiveResolved.title, effectiveResolved, effectiveResolved.title, timeoutMs), timeoutMs, 'cuevanas3'));
        }
        if (canUseUph) {
          wave1.push(safeProviderCall(() => searchUltraPelisHd(effectiveResolved.title, effectiveResolved, effectiveResolved.title, timeoutMs), timeoutMs, 'ultrapelishd'));
        }
        if (hasVidapi) {
          wave1.push(safeProviderCall(async () => ({ hits: await searchVidapiWithFailover(effectiveResolved, timeoutMs, enabledProviders) }), timeoutMs));
        }
        if (effectiveResolved.mediaType !== 'movie' && enabled('lacartoons')) {
          wave1.push(safeProviderCall(() => searchLaCartoonsMp4(effectiveResolved, timeoutMs), timeoutMs, 'lacartoons'));
        }
      } else {
        if (effectiveResolved.mediaType !== 'movie' && enabled('lacartoons')) {
          wave1.push(safeProviderCall(() => searchLaCartoonsMp4(effectiveResolved, timeoutMs), timeoutMs, 'lacartoons'));
        }
        if (hasVidapi) {
          wave1.push(safeProviderCall(async () => ({ hits: await searchVidapiWithFailover(effectiveResolved, timeoutMs, enabledProviders) }), timeoutMs));
        }
        if (canUseUph) {
          wave1.push(safeProviderCall(() => searchUltraPelisHd(effectiveResolved.title, effectiveResolved, effectiveResolved.title, timeoutMs), timeoutMs, 'ultrapelishd'));
        }
        if (enabled('allpeliculas')) {
          wave1.push(safeProviderCall(() => searchAllpeliculas(effectiveResolved.title, effectiveResolved, effectiveResolved.title, timeoutMs), timeoutMs, 'allpeliculas'));
        }
        if (enabled('cuevanas3')) {
          wave1.push(safeProviderCall(() => searchCuevanas3(effectiveResolved.title, effectiveResolved, effectiveResolved.title, timeoutMs), timeoutMs, 'cuevanas3'));
        }
        if (enabled('hackstore')) {
          wave1.push(safeProviderCall(() => searchHackstore(effectiveResolved.title, effectiveResolved, effectiveResolved.title, timeoutMs), timeoutMs, 'hackstore'));
        }
        if (enabled('allcalidad')) {
          wave1.push(safeProviderCall(() => searchAllcalidad(effectiveResolved.title, effectiveResolved, effectiveResolved.title, timeoutMs), timeoutMs, 'allcalidad'));
        }
        if (enabled('fuegocine')) {
          wave1.push(safeProviderCall(() => searchFuegoCine(effectiveResolved.title, effectiveResolved, effectiveResolved.title, timeoutMs), timeoutMs, 'fuegocine'));
        }
        if (effectiveResolved.mediaType !== 'movie') {
          if (enabled('seriesbl')) {
            wave1.push(safeProviderCall(() => searchSeriesBl(effectiveResolved.title, effectiveResolved, effectiveResolved.title, timeoutMs), timeoutMs, 'seriesbl'));
          }
          if (enabled('doramasyt')) {
            wave1.push(safeProviderCall(() => searchDoramasYt(effectiveResolved.title, effectiveResolved, effectiveResolved.title, timeoutMs), timeoutMs, 'doramasyt'));
          }
        }
        if (!postIdHint && enabled('lamovie')) {
          wave1.push(safeProviderCall(() => searchLamovie(effectiveResolved.title, effectiveResolved, effectiveResolved.title, timeoutMs), timeoutMs, 'lamovie'));
        }
      }
    }
  }

  const wave1Hits = (await Promise.all(wave1)).flat();

  // Segunda oleada de webs Vimeos: se lanza si queda margen holgado de
  // subpeticiones en el Worker (< 50 en Cloudflare Free) o si la primera
  // oleada no obtuvo enlaces de vídeo reproducibles.
  const hasVideoHit = wave1Hits.some((h) => h && typeof h.url === 'string');
  const rem = requestScope.remainingSubrequests();
  const remainingMs = overallDeadline - Date.now();
  if (resolved?.title && remainingMs >= 900 && (rem >= 12 || (!hasVideoHit && rem >= 6))) {
    const wave2Timeout = Math.min(3800, remainingMs);
    const anime = isAnimeTarget(directKind, resolved);
    const wave2 = anime
      ? [
          ...(enabled('allcalidad') ? [safeProviderCall(() => searchAllcalidad(resolved.title, resolved, resolved.title, wave2Timeout), wave2Timeout, 'allcalidad')] : []),
          ...(enabled('lamovie') ? [safeProviderCall(() => searchLamovie(resolved.title, resolved, resolved.title, wave2Timeout), wave2Timeout, 'lamovie')] : []),
          ...(enabled('hackstore') ? [safeProviderCall(() => searchHackstore(resolved.title, resolved, resolved.title, wave2Timeout), wave2Timeout, 'hackstore')] : []),
          ...(enabled('mega1080') ? [safeProviderCall(() => searchMega1080(resolved.title, resolved, resolved.title, wave2Timeout), wave2Timeout, 'mega1080')] : []),
        ]
      : [
          ...(enabled('mega1080') ? [safeProviderCall(() => searchMega1080(resolved.title, resolved, resolved.title, wave2Timeout), wave2Timeout, 'mega1080')] : []),
          ...(enabled('seriesyonkis') ? [safeProviderCall(() => searchSeriesyonkis(resolved.title, resolved, resolved.title, wave2Timeout), wave2Timeout, 'seriesyonkis')] : []),
          ...(enabled('fanpelis') ? [safeProviderCall(() => searchFanpelis(resolved.title, resolved, resolved.title, wave2Timeout), wave2Timeout, 'fanpelis')] : []),
          ...(postIdHint && enabled('lamovie')
            ? [safeProviderCall(() => searchLamovie(resolved.title, resolved, resolved.title, wave2Timeout), wave2Timeout, 'lamovie')]
            : []),
        ];
    const wave2Hits = (await Promise.all(wave2)).flat();
    return [...wave1Hits, ...wave2Hits];
  }

  return wave1Hits;
}

function computeStreamTtl(hits) {
  const expiries = hits.map((h) => Number(h?.expiresAt)).filter((n) => Number.isFinite(n) && n > 0);
  if (!expiries.length) return 600;
  return Math.min(900, vimeosCacheSeconds(Math.min(...expiries)));
}

function hasUltraPelisHdSession() {
  return Boolean(config.ultrapelishdCookies?.mm_member || requestScope.ultrapelishdCookies()?.mm_member);
}

function scopedSessionTag() {
  const ck = requestScope.ultrapelishdCookies();
  const raw = ck?.mm_member ? `${ck.mm_member}:${ck.mm_mk || ''}` : '';
  if (!raw) return '';
  let h = 2166136261;
  for (let i = 0; i < raw.length; i++) {
    h ^= raw.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return `:uph-${h.toString(36)}`;
}

/**
 * Streams de películas/series. El tercer argumento es la configuración personal
 * del usuario (fuentes activas, calidad máxima e idioma preferido): cambia el
 * resultado, así que también forma parte de la clave de caché para que dos
 * instalaciones con selecciones distintas no compartan enlaces.
 */
async function handleSpinFlixStream(type, rawId, cfg) {
  if (!isVodStreamId(type, rawId)) return { streams: [] };
  const id = String(rawId || '').trim();
  const cacheKey = `spfx:stream:${type}:${id}${scopedSessionTag()}${userConfig.signature(cfg)}`;
  const cached = cache.get(cacheKey);
  if (cached !== undefined) return cached;

  return cache.coalesce(`load:${cacheKey}`, async () => {
    try {
      const enabledProviders = new Set(activeVodProviders(cfg));
      const enabled = (key) => enabledProviders.has(key);
      const direct = parseSpinoffUrlOrId(id);
      let primaryResult = { hits: [] };
      let bootstrapHits = [];
      let vimeusChecked = false;
      let uphChecked = false;
      let resolved = null;
      let groupSlug = id;

      if (direct) {
        const isMovie = direct.kind === 'pelicula';
        const baseResolved = {
          mediaType: isMovie ? 'movie' : 'series',
          season: isMovie ? null : (direct.season || 1),
          episode: isMovie ? null : (direct.episode || 1),
        };
        let slugOut = { hits: [] };
        let metaDetail = null;
        if (enabled('spinflix')) {
          if (isMovie) {
            // En películas, `hitsFromSlug` ya consulta y devuelve `detail`.
            slugOut = await hitsFromSlug(direct.kind, direct.slug, baseResolved).catch(() => ({ hits: [] }));
            metaDetail = slugOut?.detail || await fetchSpinFlixDetail(direct.kind, direct.slug, 3500).catch(() => null);
          } else {
            [slugOut, metaDetail] = await Promise.all([
              hitsFromSlug(direct.kind, direct.slug, baseResolved).catch(() => ({ hits: [] })),
              fetchSpinFlixDetail(direct.kind, direct.slug, 3500).catch(() => null),
            ]);
          }
        }
        primaryResult = enabled('spinflix')
          ? slugOut
          : { hits: [], kind: direct.kind, slug: direct.slug, detail: metaDetail };
        resolved = buildResolvedFromDetail(metaDetail || slugOut?.detail, direct.kind, direct);
        groupSlug = `${direct.kind}-${direct.slug}`;
      } else {
        resolved = await resolveExternalIdentity(type, id);
        if (!resolved) return { streams: [], cacheMaxAge: 120 };
        // Si la petición viene por `tmdb:*` sin clave de TMDB, Vimeus resuelve
        // directo por `tmdbId` y aporta el `title` en español para el resto de webs.
        if (!resolved.title && (resolved.tmdbId || resolved.imdbId) && enabled('vimeus')) {
          vimeusChecked = true;
          const boot = await searchVimeus('', resolved, null, 4500).catch(() => null);
          if (Array.isArray(boot?.hits)) bootstrapHits = boot.hits;
          if (boot?.metaTitle) resolved.title = boot.metaTitle;
        }
        if (resolved.title) {
          const runUphEarly = enabled('ultrapelishd') && hasUltraPelisHdSession();
          if (runUphEarly) uphChecked = true;
          const [spinOut, uphEarlyHits] = await Promise.all([
            enabled('spinflix')
              ? searchSpinFlix('', resolved, resolved.title).catch(() => ({ hits: [] }))
              : Promise.resolve({ hits: [] }),
            runUphEarly
              ? safeProviderCall(() => searchUltraPelisHd(resolved.title, resolved, resolved.title, 7800), 8000)
              : Promise.resolve([]),
          ]);
          primaryResult = spinOut;
          if (uphEarlyHits.length) bootstrapHits = [...uphEarlyHits, ...bootstrapHits];
          if (primaryResult?.detail) {
            const spTitle = String(primaryResult.detail.title || '').trim();
            const spTmdb = Number(primaryResult.detail.tmdb_id);
            if (spTitle && spTitle.toLowerCase() !== String(resolved.title || '').toLowerCase()) {
              if (!resolved.altTitle) {
                resolved.altTitle = spTitle;
              } else if (spTitle.toLowerCase() !== resolved.altTitle.toLowerCase()) {
                resolved.aliases = [...new Set([spTitle, ...(resolved.aliases || [])])];
              }
            }
            if (!resolved.tmdbId && Number.isSafeInteger(spTmdb) && spTmdb > 0) {
              resolved.tmdbId = spTmdb;
            }
          }
        }
        groupSlug = primaryResult?.slug
          ? `${primaryResult.kind}-${primaryResult.slug}`
          : (resolved.imdbId || (resolved.tmdbId ? `tmdb-${resolved.mediaType}-${resolved.tmdbId}` : id.replace(/:\d+(?::\d+)?$/, '')));
      }

      const primaryHits = [
        ...(Array.isArray(primaryResult?.hits) ? primaryResult.hits : []),
        ...bootstrapHits,
      ];
      const postIdHint = primaryHits.find((h) => h?.postId)?.postId || primaryResult?.detail?.post_id || null;
      const detectedKind = direct?.kind || primaryResult?.kind || null;
      const extraHits = await fanOutSecondaryProviders(
        resolved,
        detectedKind,
        postIdHint,
        { vimeusChecked, uphChecked, cfg },
      );

      const now = Date.now();
      const validHits = [...primaryHits, ...extraHits].filter((hit) => {
        if (!hit) return false;
        if (hit.infoHash) return /^[a-f0-9]{40}$/.test(hit.infoHash);
        if (isExpiredHit(hit, now)) return false;
        return typeof hit.url === 'string' && isDirectMedia(hit.url);
      });

      // Preferencias del usuario: fuentes activas y tope de calidad.
      const selectedHits = userConfig.filterVodHits(validHits, cfg);
      selectedHits.sort((a, b) => hitPriority(a) - hitPriority(b));
      // El idioma preferido pasa delante sin romper el orden anterior (sort estable).
      selectedHits.sort((a, b) => userConfig.audioPreferenceRank(a, cfg) - userConfig.audioPreferenceRank(b, cfg));

      const maxResults = Number(config.streamMaxResults);
      const deduped = [];
      const seenKeys = new Set();
      for (const hit of selectedHits) {
        const key = streamDedupKey(hit);
        if (seenKeys.has(key)) continue;
        seenKeys.add(key);
        deduped.push(hit);
        if (Number.isFinite(maxResults) && maxResults > 0 && deduped.length >= maxResults) break;
      }

      const streamContext = {
        groupSlug,
        type,
        resolved,
        direct,
        primaryTitle: primaryResult?.detail?.title || null,
        isAnime: isAnimeTarget(detectedKind, resolved),
      };
      const bucketSlots = new Map();
      const streams = deduped.map((hit, idx) => {
        const bucketKey = `${qualityInfoOf(hit).code}|${formatOfHit(hit)}|${audioInfoOf(hit).slug}`;
        const slot = (bucketSlots.get(bucketKey) || 0) + 1;
        bucketSlots.set(bucketKey, slot);
        return hitToStremioStream(hit, streamContext, idx, deduped.length, slot);
      });
      const ttl = streams.length ? computeStreamTtl(deduped) : 120;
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
  activeVodProviders,
  fanOutSecondaryProviders,
  audioInfoOf,
  streamDedupKey,
  isExpiredHit,
  isCircuitOpen,
};
