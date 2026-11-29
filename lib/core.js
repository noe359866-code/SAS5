'use strict';

/** Núcleo del addon de Stremio: películas, series y anime (SpinFlix) + canales M3U. */
const config = require('./config');
const { manifestCatalogs, resolveCatalog, PLATFORMS, STUDIOS } = require('./catalogs');
const playlist = require('./livePlaylist');
const spinoff = require('./spinoffAddon');

const VERSION = '2.5.0';
const DESCRIPTION = 'Películas, series y anime en español (SpinFlix + Vimeus + multi-servidor MP4/HLS/P2P) + canales de TV en vivo agrupados por país, tema y categoría.';
const STREAM_PROVIDERS_LIST = [
  'spinflix',
  'vimeus',
  'videoapi',
  'lacartoons',
  'animeav1',
  'otakustv',
  'animeflv',
  'fuegocine',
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
];

function allManifestCatalogs() {
  return [...spinoff.spinflixCatalogManifests(), ...manifestCatalogs()];
}

const CATALOGS = allManifestCatalogs();

function buildManifest(logoUrl) {
  const manifest = {
    id: 'net.ramdonlatam.catalogos',
    version: VERSION,
    name: config.addonName || 'RamdonLatam',
    description: DESCRIPTION,
    resources: [
      'catalog',
      {
        name: 'meta',
        types: ['tv', 'movie', 'series'],
        idPrefixes: ['rlch:m3u:', 'rlch:', 'spfx:'],
      },
      {
        name: 'stream',
        types: ['tv', 'movie', 'series'],
        idPrefixes: ['rlch:m3u:', 'rlch:', 'spfx:', 'tt', 'kitsu:', 'tmdb:'],
      },
    ],
    types: ['movie', 'series', 'tv'],
    idPrefixes: ['rlch:m3u:', 'rlch:', 'spfx:', 'tt', 'kitsu:', 'tmdb:'],
    catalogs: allManifestCatalogs(),
    behaviorHints: { configurable: false, configurationRequired: false },
  };
  const logo = logoUrl || (config.addonBaseUrl ? `${config.addonBaseUrl}/assets/logo.png` : null);
  if (logo) manifest.logo = logo;
  return manifest;
}

async function handleCatalog(type, id, _cfg, extra = {}) {
  if (spinoff.isSpinFlixCatalog(type, id)) {
    return spinoff.handleSpinFlixCatalog(type, id, extra);
  }
  if (type !== 'tv') return { metas: [], cacheMaxAge: 0 };
  try {
    const metas = await resolveCatalog(type, id, null, extra);
    return { metas, cacheMaxAge: metas.length ? config.cacheTtl : 60 };
  } catch (error) {
    console.error(`[Catalog] ${id}:`, error?.message);
    return { metas: [] };
  }
}

async function handleMeta(type, id) {
  if (spinoff.isSpinFlixId(id)) {
    const res = await spinoff.handleSpinFlixMeta(type, id);
    if (res?.meta) return res;
    return {
      meta: { id: String(id || ''), type, name: 'Título no disponible' },
      cacheMaxAge: 60,
    };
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

async function handleStream(type, id) {
  if (type === 'tv') {
    if (!String(id || '').startsWith('rlch:')) return { streams: [], cacheMaxAge: 0 };
    const streams = playlist.playlistStreams(id);
    return { streams, cacheMaxAge: streams.length ? 240 : 0 };
  }
  if (spinoff.isVodStreamId(type, id)) {
    return spinoff.handleSpinFlixStream(type, id);
  }
  return { streams: [], cacheMaxAge: 0 };
}

function streamCacheControl(seconds) {
  return seconds > 0 ? `public, max-age=${seconds}, s-maxage=${seconds}, must-revalidate` : 'no-store';
}

module.exports = {
  VERSION, streamCacheControl, buildManifest, handleCatalog, handleMeta, handleStream,
  CATALOGS, DESCRIPTION, PLATFORMS, STUDIOS, STREAM_PROVIDERS_LIST,
};
