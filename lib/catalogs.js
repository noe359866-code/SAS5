'use strict';

/**
 * Catálogos de Stremio, uno por cada `group-title` de la lista M3U.
 *
 * La configuración personal del usuario (`lib/userConfig.js`) decide qué
 * estantes se publican en el manifest, en qué orden van (el país prioritario
 * delante) y cómo se resuelve cada página (solo señales verificadas, orden y
 * canales por página). Sin configuración se publica la lista completa, igual
 * que siempre.
 */
const playlist = require('./livePlaylist');
const userConfig = require('./userConfig');

// Se conservan las exportaciones vacías para que los enlaces de configuración
// antiguos se puedan decodificar sin reactivar catálogos de películas/series.
const PLATFORMS = [];
const STUDIOS = [];
const PLATFORM_KEYS = [];
const STUDIO_KEYS = [];
const PAGE_SIZE = 100;
const MAX_SKIP = 20000;

/** Definiciones internas de todos los estantes, en orden editorial. */
function allDefs() {
  return playlist.playlistGroups().map((group) => ({
    id: group.id,
    type: 'tv',
    name: group.name,
    kind: 'playlist-group',
    group: group.name,
    count: group.count,
  }));
}

/** Estantes que ve este usuario (filtrados por config y con su país delante). */
function buildDefs(cfg) {
  const defs = allDefs();
  if (!cfg) return defs;
  const visible = userConfig.visibleGroups(cfg).map((group) => group.id);
  const byId = new Map(defs.map((def) => [def.id, def]));
  return visible.map((id) => byId.get(id)).filter(Boolean);
}

function manifestCatalogs(cfg) {
  return buildDefs(cfg).map(({ id, type, name }) => ({
    id,
    type,
    name,
    extra: [
      { name: 'skip', isRequired: false },
      { name: 'search', isRequired: false },
    ],
    extraSupported: ['skip', 'search'],
  }));
}

async function resolveCatalog(type, id, cfg, extra = {}) {
  if (type !== 'tv') return [];
  const def = allDefs().find((candidate) => candidate.id === id);
  if (!def) return [];
  // Estante desactivado en /configure: Stremio no lo lista, pero si llega la
  // petición (favorito antiguo, URL copiada) se responde vacío y sin error.
  if (cfg && !userConfig.groupEnabled(cfg, id)) return [];
  const skip = Number(extra.skip || 0);
  if (!Number.isSafeInteger(skip) || skip < 0 || skip >= MAX_SKIP) return [];
  const search = typeof extra.search === 'string' ? extra.search.slice(0, 120) : '';
  const { verifiedOnly, sort, limit } = userConfig.catalogOptions(cfg);
  return playlist.playlistMetas(def.group, {
    skip,
    limit: limit || PAGE_SIZE,
    search,
    verifiedOnly,
    sort,
  });
}

module.exports = {
  PLATFORMS, STUDIOS, PLATFORM_KEYS, STUDIO_KEYS, PAGE_SIZE,
  buildDefs, manifestCatalogs, resolveCatalog,
};
