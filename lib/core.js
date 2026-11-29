'use strict';

/** Núcleo del addon de Stremio: películas, series y anime (SpinFlix) + canales M3U. */
const config = require('./config');
const { manifestCatalogs, resolveCatalog, PLATFORMS, STUDIOS } = require('./catalogs');
const playlist = require('./livePlaylist');
const spinoff = require('./spinoffAddon');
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
];

function allManifestCatalogs() {
  return manifestCatalogs();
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
  const manifest = {
    id: 'net.ramdonlatam.catalogos',
    version: VERSION,
    name: suffix ? `${baseName} · ${suffix}` : baseName,
    description: DESCRIPTION,
    resources: [
      'catalog',
      {
        name: 'meta',
        types: ['tv'],
        idPrefixes: ['rlch:m3u:', 'rlch:'],
      },
      {
        name: 'stream',
        types: ['tv', 'movie', 'series'],
        idPrefixes: ['rlch:m3u:', 'rlch:', 'tt', 'kitsu:', 'tmdb:', 'spfx:'],
      },
    ],
    types: ['movie', 'series', 'tv'],
    idPrefixes: ['rlch:m3u:', 'rlch:', 'tt', 'kitsu:', 'tmdb:', 'spfx:'],
    catalogs: manifestCatalogs(cfg),
    behaviorHints: { configurable: true, configurationRequired: false },
  };
  const logo = logoUrl || (config.addonBaseUrl ? `${config.addonBaseUrl}/assets/logo.png` : null);
  if (logo) manifest.logo = logo;
  return manifest;
}

async function handleCatalog(type, id, cfg, extra = {}) {
  if (type !== 'tv') return { metas: [], cacheMaxAge: 0 };
  try {
    const metas = await resolveCatalog(type, id, cfg, extra);
    return { metas, cacheMaxAge: metas.length ? config.cacheTtl : 60 };
  } catch (error) {
    console.error(`[Catalog] ${id}:`, error?.message);
    return { metas: [] };
  }
}

async function handleMeta(type, id) {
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
