'use strict';

/** Núcleo del addon de Stremio: películas, series y anime (SpinFlix) + canales M3U. */
const config = require('./config');
const {
  manifestCatalogs, assembleCatalogs, resolveCatalog, isKnownVodCatalog, PLATFORMS, STUDIOS,
} = require('./catalogs');
const playlist = require('./livePlaylist');
const spinoff = require('./spinoffAddon');
const meta = require('./meta');
const userConfig = require('./userConfig');

const VERSION = '2.5.0';
const DESCRIPTION = 'Películas, series y anime en español (MP4 · HLS · P2P) + canales de TV en vivo agrupados por país, tema y categoría.';
const STREAM_PROVIDERS_LIST = [
  'spinflix',
  'vimeus',
  'videoapi',
  'lacartoons',
  'animeav1',
  'otakustv',
  'animeflv',
  'fuegocine',
  'ultrapelishd',
  'allpeliculas',
  'cuevanas3',
  'hackstore',
  'allcalidad',
  'movienerds',
  'pelis182',
  'lamovie',
  'mega1080',
  'seriesyonkis',
  'fanpelis',
  'pelisjuanita',
  'allcalidadcc',
  'cinehax',
  'cuevana3fi',
  'pelispedianl',
  'seriesbl',
  'doramasyt',
  'pomfy',
  'comunidad',
];

function allManifestCatalogs() {
  return manifestCatalogs();
}

/**
 * Bytes UTF-8 de un valor serializado. El tope de 8 KB del addonCollection API
 * se mide sobre el cuerpo de la respuesta, y los nombres de estantes llevan
 * tildes («Acción», «Próximos estrenos»), donde un carácter son dos bytes.
 */
function jsonBytes(value) {
  return new TextEncoder().encode(JSON.stringify(value)).length;
}

const CATALOGS = allManifestCatalogs();

/**
 * Manifest del addon. Con la configuración personal del usuario
 * (`/<segmento>/manifest.json`) publica solo los estantes elegidos, pone su
 * país delante y se anuncia como configurable para que Stremio muestre el
 * botón «Configurar» que abre `/configure`.
 */
function buildManifest(logoUrl, cfg) {
  const baseName = config.addonName || 'RamdonLatam';
  const suffix = userConfig.label(cfg);
  // Las fichas de películas y series solo se ofrecen cuando el despliegue tiene
  // claves: sin ellas `lib/meta.js` devuelve una ficha mínima que diría «revisa
  // las claves TMDB_API_KEY / OMDB_API_KEY» y taparía a Cinemeta en Stremio.
  const vodMeta = config.tmdbConfigured || config.omdbConfigured;
  const manifest = {
    id: 'net.ramdonlatam.catalogos',
    version: VERSION,
    name: suffix ? `${baseName} · ${suffix}` : baseName,
    description: DESCRIPTION,
    resources: [
      'catalog',
      {
        name: 'meta',
        types: vodMeta ? ['movie', 'series', 'tv'] : ['tv'],
        idPrefixes: vodMeta
          ? ['rlch:m3u:', 'rlch:', 'tt', 'tmdb:', 'kitsu:', 'tvmaze:']
          : ['rlch:m3u:', 'rlch:'],
      },
      {
        name: 'stream',
        types: ['tv', 'movie', 'series'],
        idPrefixes: ['rlch:m3u:', 'rlch:', 'tt', 'kitsu:', 'tmdb:', 'spfx:'],
      },
    ],
    types: ['movie', 'series', 'tv'],
    idPrefixes: ['rlch:m3u:', 'rlch:', 'tt', 'kitsu:', 'tmdb:', 'spfx:'],
    catalogs: [],
    behaviorHints: { configurable: true, configurationRequired: false },
  };
  const logo = logoUrl || (config.addonBaseUrl ? `${config.addonBaseUrl}/assets/logo.png` : null);
  if (logo) manifest.logo = logo;

  // El addonCollection API de Stremio rechaza manifests de más de 8 KB. Se mide
  // lo que ocupa todo lo demás y se rellena `catalogs` con lo que cabe, en orden
  // de prioridad (canales primero, luego los estantes TMDB que el usuario
  // activó en /configure). Lo que no entra se descarta y se registra.
  const overhead = jsonBytes(manifest);
  const { catalogs, dropped } = assembleCatalogs(cfg, overhead);
  if (dropped.length) {
    console.warn(`[Manifest] ${dropped.length} estante(s) fuera del límite de 8 KB: ${dropped.join(', ')}`);
  }
  manifest.catalogs = catalogs;
  return manifest;
}

async function handleCatalog(type, id, cfg, extra = {}) {
  if (type !== 'tv' && type !== 'movie' && type !== 'series') {
    return { metas: [], cacheMaxAge: 0 };
  }
  // Ids de películas/series que no son catálogos nuestros (`spfx_*`, favoritos
  // de otro addon): se rechazan sin caché, igual que antes de existir los
  // estantes TMDB.
  if (type !== 'tv' && !isKnownVodCatalog(type, id)) {
    return { metas: [], cacheMaxAge: 0 };
  }
  try {
    const metas = await resolveCatalog(type, id, cfg, extra);
    return { metas, cacheMaxAge: metas.length ? config.cacheTtl : 60 };
  } catch (error) {
    console.error(`[Catalog] ${id}:`, error?.message);
    return { metas: [] };
  }
}

async function handleMeta(type, id, cfg) {
  if (type === 'movie' || type === 'series') {
    // Sin claves no se publica la ficha: `lib/meta.js` devolvería un texto
    // mínimo culpando a la configuración y taparía a Cinemeta. Mejor `null`,
    // que deja que Stremio siga con el siguiente addon de metadatos.
    if (!config.tmdbConfigured && !config.omdbConfigured) {
      return { meta: null, cacheMaxAge: 0 };
    }
    try {
      const built = await meta.buildMeta(type, id, cfg);
      return { meta: built || null, cacheMaxAge: built ? config.cacheTtl : 60 };
    } catch (error) {
      console.error(`[Meta] ${type}/${id}:`, error?.message);
      return { meta: null, cacheMaxAge: 0 };
    }
  }
  if (type !== 'tv') {
    return { meta: null, cacheMaxAge: 0 };
  }
  const channel = playlist.playlistChannelById(id);
  if (!channel) {
    return {
      meta: { id: String(id || ''), type: 'tv', name: 'Canal no disponible', description: 'Canal no incluido en la lista M3U.' },
      cacheMaxAge: 60,
    };
  }
  return { meta: playlist.playlistMeta(channel), cacheMaxAge: config.cacheTtl };
}

async function handleStream(type, id, cfg) {
  if (type === 'tv') {
    if (!String(id || '').startsWith('rlch:')) return { streams: [], cacheMaxAge: 0 };
    const streams = playlist.playlistStreams(id, userConfig.streamOptions(cfg));
    return { streams, cacheMaxAge: streams.length ? 240 : 0 };
  }
  if (spinoff.isVodStreamId(type, id)) {
    return spinoff.handleSpinFlixStream(type, id, cfg);
  }
  return { streams: [], cacheMaxAge: 0 };
}

function streamCacheControl(seconds) {
  return seconds > 0 ? `public, max-age=${seconds}, s-maxage=${seconds}, must-revalidate` : 'no-store';
}

module.exports = {
  VERSION, streamCacheControl, buildManifest, handleCatalog, handleMeta, handleStream,
  CATALOGS, DESCRIPTION, PLATFORMS, STUDIOS, STREAM_PROVIDERS_LIST, userConfig,
};
