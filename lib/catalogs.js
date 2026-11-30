'use strict';

/**
 * Catálogos del addon. Conviven dos familias:
 *
 *  1. **TV en vivo** — un estante por `group-title` de la lista M3U del repo.
 *     Son los catálogos por defecto: no necesitan ninguna clave externa.
 *  2. **Películas y series** (TMDB) — estantes por plataforma (Netflix,
 *     Disney+…), por género (drama, acción…) y los generales (tendencias,
 *     top valoradas, en cines, anime). Necesitan `TMDB_API_KEY` o
 *     `TMDB_ACCESS_TOKEN`; sin ellas la fila saldría vacía, así que solo se
 *     publican cuando el despliegue tiene claves **y** el usuario los activa
 *     en `/configure`.
 *
 * Límite de 8 KB del manifest
 * ---------------------------
 * El addonCollection API de Stremio rechaza manifests de más de 8 KB, así que
 * los estantes no se publican todos: `assembleCatalogs()` los añade en orden
 * de prioridad hasta llenar el presupuesto y descarta el resto. Dos decisiones
 * de ahorro vienen de ahí:
 *
 *  - Los nombres son cortos y se repiten entre película y serie («Netflix»,
 *    no «Películas · Netflix»): Stremio ya separa por pestaña de tipo y el
 *    prefijo costaría ~11 bytes por catálogo.
 *  - No se emite `extraSupported`. En stremio-core `ManifestExtra` es un enum
 *    *untagged* (src/types/addon/manifest.rs): si el catálogo trae `extra`,
 *    casa con la variante `Full` y `extraSupported` ni se lee. Declararlo
 *    además de `extra` son 35 bytes por catálogo tirados a la basura.
 */
const config = require('./config');
const cache = require('./cache');
const tmdb = require('./tmdb');
const tvmaze = require('./tvmaze');
const playlist = require('./livePlaylist');
const userConfig = require('./userConfig');

// ─────────────────────────────────────────────────────────────────────────────
// Plataformas (JustWatch provider ids en TMDB; lista completa editable aquí)
// ─────────────────────────────────────────────────────────────────────────────
const PLATFORMS = [
  // ── Globales ────────────────────────────────────────────────────────────
  { key: 'netflix',     name: 'Netflix',        providers: '8' },
  // 119 = "Amazon Prime Video" (LatAm/ES/AR) · 9 = Amazon (US). Con solo el 9
  // los catálogos de Prime salían vacíos fuera de EE. UU.
  { key: 'prime',       name: 'Prime Video',    providers: '119|9' },
  { key: 'disney',      name: 'Disney+',        providers: '337' },
  { key: 'max',         name: 'Max (HBO)',      providers: '1899|384|1825' },
  { key: 'appletv',     name: 'Apple TV+',      providers: '350' },
  { key: 'paramount',   name: 'Paramount+',     providers: '531|2303|1853' },
  { key: 'crunchyroll', name: 'Crunchyroll',    providers: '283|1968' },
  { key: 'hulu',        name: 'Hulu',           providers: '15' },
  { key: 'amcp',        name: 'AMC+',           providers: '526|528' },
  { key: 'mubi',        name: 'MUBI',           providers: '11' },
  { key: 'tubi',        name: 'Tubi',           providers: '73' },
  { key: 'pluto',       name: 'Pluto TV',       providers: '300' },
  { key: 'peacock',     name: 'Peacock',        providers: '386|387' },
  { key: 'starz',       name: 'Starz',          providers: '43' },
  { key: 'mgmplus',     name: 'MGM+',           providers: '34' },
  { key: 'youtubepremium', name: 'YouTube Premium', providers: '188' },
  { key: 'plex',        name: 'Plex',           providers: '538|2077' },
  { key: 'freevee',     name: 'Amazon Freevee', providers: '613' },
  { key: 'roku',        name: 'The Roku Channel', providers: '207' },
  { key: 'discoveryplus', name: 'discovery+',   providers: '510|524|584' },
  // ── Latinoamérica ───────────────────────────────────────────────────────
  { key: 'vix',         name: 'ViX',            providers: '457|1866' },
  { key: 'clarovideo',  name: 'Claro video',    providers: '167|484' },
  { key: 'directvgo',   name: 'DIRECTV GO',     providers: '467' },
  { key: 'movistartv',  name: 'Movistar TV',    providers: '339' },
  { key: 'filminlatino',name: 'Filmin Latino',  providers: '66' },
  { key: 'globoplay',   name: 'Globoplay',      providers: '307' },
  // ── España / Europa ─────────────────────────────────────────────────────
  { key: 'filmin',      name: 'Filmin',         providers: '63|64' },
  { key: 'atresplayer', name: 'Atresplayer',    providers: '62|2162' },
  { key: 'skyshowtime', name: 'SkyShowtime',    providers: '1773' },
  { key: 'movistarplus',name: 'Movistar Plus+', providers: '2241|149' },
];

// Estudios / productoras (company ids en TMDB). Se conservan para decodificar
// enlaces de configuración antiguos, pero no se ofrecen como estante: sus keys
// chocan con las de plataforma (`paramount`) y cada fila nueva son bytes del
// presupuesto de 8 KB.
const STUDIOS = [
  { key: 'marvel',    name: 'Marvel Studios',       company: '420' },
  { key: 'pixar',     name: 'Pixar',                company: '3' },
  { key: 'waltdisney',name: 'Walt Disney Pictures', company: '2' },
  { key: 'disneyanim',name: 'Disney Animation',     company: '6125' },
  { key: 'lucasfilm', name: 'Lucasfilm',            company: '1' },
  { key: 'warner',    name: 'Warner Bros.',         company: '174' },
  { key: 'newline',   name: 'New Line Cinema',      company: '12' },
  { key: 'universal', name: 'Universal',            company: '33' },
  { key: 'illumination', name: 'Illumination',      company: '6704' },
  { key: 'dreamworks',name: 'DreamWorks Animation', company: '521' },
  { key: 'paramount', name: 'Paramount Pictures',   company: '4' },
  { key: 'sony',      name: 'Sony Pictures',        company: '5' },
  { key: 'fox',       name: '20th Century Studios', company: '127928' },
  { key: 'mgm',       name: 'MGM',                  company: '21' },
  { key: 'lionsgate', name: 'Lionsgate',            company: '1632' },
  { key: 'a24',       name: 'A24',                  company: '41077' },
  { key: 'blumhouse', name: 'Blumhouse',            company: '3172' },
  { key: 'ghibli',    name: 'Studio Ghibli',        company: '10342' },
  { key: 'toei',      name: 'Toei Animation',       company: '5542' },
  { key: 'mappa',     name: 'MAPPA',                company: '21444' },
  { key: 'kyoani',    name: 'Kyoto Animation',      company: '5438' },
];

// Géneros solo de SERIES (TMDB genre ids de TV). Equilibran el manifest:
// añaden colecciones temáticas sin duplicar filas por productora.
const SERIES_GENRES = [
  { key: 'accion',   name: 'Acción y Aventura', genre: '10759' },
  { key: 'comedia',  name: 'Comedia',           genre: '35' },
  { key: 'crimen',   name: 'Crimen',            genre: '80' },
  { key: 'drama',    name: 'Drama',             genre: '18' },
  { key: 'misterio', name: 'Misterio',          genre: '9648' },
  { key: 'scifi',    name: 'Sci-Fi y Fantasía', genre: '10765' },
];

const PLATFORM_KEYS = PLATFORMS.map((p) => p.key);
const STUDIO_KEYS = STUDIOS.map((s) => s.key);
const GENRE_KEYS = SERIES_GENRES.map((g) => `genero_${g.key}`);

const PAGE_SIZE = 20;
/** Una página sin resultados se recuerda poco, pero se recuerda. */
const EMPTY_TTL_SECONDS = 300;
/** Títulos por página en los estantes de la lista M3U. */
const TV_PAGE_SIZE = 100;
const MAX_SKIP = 20000;

/** Límite del addonCollection API de Stremio. */
const MANIFEST_MAX_BYTES = 8192;
/**
 * Margen para lo que crece fuera de `catalogs[]`: el nombre del addon lleva el
 * país del usuario y el logo puede venir en la URL. Sin holgura, un despliegue
 * con `ADDON_NAME` largo se pasaba del límite ya montado.
 */
const MANIFEST_MARGIN_BYTES = 128;

/* ------------------------------------------------------------------ *
 * Estantes TMDB seleccionables desde /configure
 * ------------------------------------------------------------------ */

/**
 * Qué defs produce cada estante. `types` decide si sale fila de películas, de
 * series o de las dos; los ids llevan prefijo `cine_`/`tv_` para que una misma
 * plataforma no repita id entre pestañas.
 */
const BASE_SHELVES = [
  { key: 'tendencias', label: 'Tendencias',        types: ['movie', 'series'], kind: 'tendencias' },
  { key: 'populares',  label: 'Populares',         types: ['movie', 'series'], kind: 'popular' },
  { key: 'top',        label: 'Mejor valoradas',   types: ['movie', 'series'], kind: 'top' },
  { key: 'estrenos',   label: 'En cines',          types: ['movie'],           kind: 'estrenos' },
  { key: 'proximos',   label: 'Próximos estrenos', types: ['movie'],           kind: 'proximos' },
  { key: 'en_emision', label: 'En emisión',        types: ['series'],          kind: 'en_emision' },
  { key: 'anime',      label: 'Anime',             types: ['movie', 'series'], kind: 'anime' },
];

/** Estante especial: TVMaze no necesita clave TMDB ni paginación. */
const TVMAZE_SHELF = { key: 'tvmaze_hoy', label: 'En TV hoy', types: ['series'], source: 'tvmaze' };

/** Todo lo que el usuario puede activar, agrupado para /configure. */
const SHELF_GROUPS = [
  {
    id: 'tmdb_base',
    label: 'Películas y series',
    hint: 'Estantes generales. Necesitan TMDB_API_KEY en el despliegue.',
    shelves: [...BASE_SHELVES, TVMAZE_SHELF],
  },
  {
    id: 'tmdb_platform',
    label: 'Por plataforma',
    hint: 'Catálogo de cada servicio de streaming en tu país.',
    shelves: PLATFORMS.map((p) => ({ key: p.key, label: p.name, types: ['movie', 'series'], kind: 'platform', providers: p.providers })),
  },
  {
    id: 'tmdb_genre',
    label: 'Series por género',
    hint: 'Solo series: los géneros de TMDB para películas repiten demasiado.',
    shelves: [
      ...SERIES_GENRES.map((g) => ({ key: `genero_${g.key}`, label: g.name, types: ['series'], kind: 'genre', genre: g.genre })),
      { key: 'miniseries', label: 'Miniseries', types: ['series'], kind: 'miniseries' },
    ],
  },
];

/** Todos los estantes en orden editorial (el orden en que entran al manifest). */
const ALL_SHELVES = SHELF_GROUPS.flatMap((group) => group.shelves);
const SHELF_BY_KEY = new Map(ALL_SHELVES.map((shelf) => [shelf.key, shelf]));
const SHELF_KEYS = ALL_SHELVES.map((shelf) => shelf.key);

/**
 * Convertir un estante activado en defs de catálogo. Un estante puede producir
 * dos filas (películas y series) con el mismo nombre corto.
 */
function shelfDefs(shelf) {
  if (shelf.source === 'tvmaze') {
    return [{ id: shelf.key, type: 'series', name: shelf.label, kind: 'tvmaze', mediaType: 'series', source: 'tvmaze' }];
  }
  return shelf.types.map((mediaType) => ({
    id: `${mediaType === 'movie' ? 'cine' : 'tv'}_${shelf.key}`,
    type: mediaType,
    // Nombre corto y repetido entre película y serie: ahorra bytes de manifest
    // (8 KB de tope) y Stremio ya separa las filas por pestaña de tipo.
    name: shelf.label,
    kind: shelf.kind,
    mediaType,
    ...(shelf.providers ? { providers: shelf.providers } : {}),
    ...(shelf.genre ? { genre: shelf.genre } : {}),
  }));
}

/** Todos los defs TMDB posibles, con o sin configuración (para resolver ids). */
const TMDB_DEFS = ALL_SHELVES.flatMap(shelfDefs);
const TMDB_DEF_BY_ID = new Map(TMDB_DEFS.map((def) => [def.id, def]));

/* ------------------------------------------------------------------ *
 * Estantes de la lista M3U (TV en vivo)
 * ------------------------------------------------------------------ */

function tvDefs() {
  return playlist.playlistGroups().map((group) => ({
    id: group.id,
    type: 'tv',
    name: group.name,
    kind: 'playlist-group',
    group: group.name,
    count: group.count,
  }));
}

/** Definiciones internas de todos los estantes visibles, en orden editorial. */
function allDefs() {
  return [...tvDefs(), ...TMDB_DEFS];
}

/**
 * Estantes que ve este usuario: los de la M3U según su selección de países y,
 * detrás, los TMDB que haya activado. Sin configuración → solo TV, igual que
 * siempre (un manifest recién instalado no gasta bytes en filas vacías).
 */
function buildDefs(cfg) {
  const tv = cfg
    ? userConfig.visibleGroups(cfg).map((group) => group.id)
      .map((id) => tvDefs().find((def) => def.id === id))
      .filter(Boolean)
    : tvDefs();

  const shelves = cfg ? userConfig.enabledShelves(cfg) : [];
  const vod = shelves.map((key) => SHELF_BY_KEY.get(key)).filter(Boolean).flatMap(shelfDefs);

  // Películas antes que series dentro de los estantes TMDB: Stremio ordena por
  // tipo, pero el orden declarado decide qué entra cuando el presupuesto corta.
  return [...tv, ...vod.sort((a, b) => (a.type === 'movie' ? 0 : 1) - (b.type === 'movie' ? 0 : 1))];
}

/** Declaración de manifest de un def. Los extras solo donde tienen sentido. */
function toManifestCatalog(def) {
  const catalog = { id: def.id, type: def.type, name: def.name };
  if (def.kind === 'playlist-group') {
    // Los canales sí se buscan por nombre: `search` es lo que hace que Stremio
    // muestre la caja de búsqueda en el estante. Cuesta ~34 bytes por estante,
    // y se paga solo aquí.
    catalog.extra = [
      { name: 'skip', isRequired: false },
      { name: 'search', isRequired: false },
    ];
    return catalog;
  }
  // TVMaze publica el día entero de una vez: sin `skip` no hay paginación. Los
  // estantes TMDB tampoco filtran por texto, así que no declaran `search`.
  if (def.source !== 'tvmaze') {
    catalog.extra = [{ name: 'skip', isRequired: false }];
  }
  return catalog;
}

/**
 * Bytes UTF-8 de un valor serializado. Los nombres de estantes llevan tildes
 * («Acción», «Próximos estrenos»), donde un carácter son dos bytes, y el tope
 * se mide sobre el cuerpo de la respuesta.
 */
function jsonBytes(value) {
  return new TextEncoder().encode(JSON.stringify(value)).length;
}

/**
 * Meter los estantes en el presupuesto de 8 KB.
 *
 * `overheadBytes` es el tamaño del manifest con `catalogs: []`: todo lo que no
 * son catálogos. Se añade uno a uno en orden de prioridad (TV primero, que es
 * lo que el addon promete; detrás los TMDB que el usuario activó) y se descarta
 * lo que no cabe. Cada descarte se apunta en `dropped` para que `core` lo
 * registre: un estante que el usuario pidió y no salió debe ser visible.
 */
function assembleCatalogs(cfg, overheadBytes = 0, maxBytes = MANIFEST_MAX_BYTES) {
  const budget = maxBytes - MANIFEST_MARGIN_BYTES;
  const catalogs = [];
  const dropped = [];
  let used = overheadBytes;

  for (const def of buildDefs(cfg)) {
    const catalog = toManifestCatalog(def);
    // Coste real en el JSON: el objeto más la coma que lo separa del anterior.
    const cost = jsonBytes(catalog) + (catalogs.length ? 1 : 0);
    if (used + cost > budget) {
      dropped.push(catalog.id);
      continue;
    }
    used += cost;
    catalogs.push(catalog);
  }

  return { catalogs, dropped, bytes: used, budget };
}

/**
 * Catálogos declarados en el manifest, según config y presupuesto.
 * `overheadBytes` lo mide `core.buildManifest`, que es quien conoce el resto.
 */
function manifestCatalogs(cfg, overheadBytes = 0) {
  return assembleCatalogs(cfg, overheadBytes).catalogs;
}

/* ------------------------------------------------------------------ *
 * Resolución de páginas
 * ------------------------------------------------------------------ */

/**
 * ¿Es `id` un catálogo de películas/series que este addon declara? Sirve para
 * no responder con una caché corta a ids que no son nuestros (`spfx_*`, favoritos
 * de otro addon): esos se rechazan de una, sin entrar a resolver nada.
 */
function isKnownVodCatalog(type, id) {
  const def = TMDB_DEF_BY_ID.get(id);
  return Boolean(def && def.type === type);
}

/** Cadena de regiones a probar para un estante de plataforma, sin repetidos. */
function regionChain(region) {
  return [...new Set([region, ...(config.watchRegionFallback || [])].filter(Boolean))];
}

/** Resuelve un catálogo y devuelve metas para Stremio. Nunca lanza. */
async function resolveCatalog(type, id, cfg, extra = {}) {
  if (type === 'tv') return resolveTvCatalog(id, cfg, extra);
  return resolveTmdbCatalog(type, id, cfg, extra);
}

function resolveTvCatalog(id, cfg, extra) {
  const def = tvDefs().find((candidate) => candidate.id === id);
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
    limit: limit || TV_PAGE_SIZE,
    search,
    verifiedOnly,
    sort,
  });
}

async function resolveTmdbCatalog(type, id, cfg, extra = {}) {
  const def = TMDB_DEF_BY_ID.get(id);
  if (!def || def.type !== type) return [];

  // Estante no activado en /configure: se responde vacío sin tocar TMDB.
  if (cfg && !userConfig.shelfEnabled(cfg, def.id)) return [];

  const parsedSkip = Number(extra.skip || 0);
  if (!Number.isSafeInteger(parsedSkip) || parsedSkip < 0 || parsedSkip >= MAX_SKIP) return [];
  const page = Math.floor(parsedSkip / PAGE_SIZE) + 1;
  const offset = parsedSkip % PAGE_SIZE;

  if (def.source === 'tvmaze') {
    // El listado del día no pagina: cualquier `skip` distinto de cero es final.
    return parsedSkip ? [] : await tvmaze.airingToday();
  }

  const lang = (cfg && cfg.lang) || config.tmdbLanguage || 'es';
  const region = (cfg && cfg.region) || config.watchRegion;
  const usesRegion = def.kind === 'platform' || def.kind === 'estrenos' || def.kind === 'proximos';
  const chain = regionChain(region);
  const pageKey = `cat:v2:${type}:${id}:${lang}:${usesRegion ? chain.join(',') : '_'}:p${page}:${config.tmdbConfigured ? 1 : 0}`;

  const cachedPage = cache.get(pageKey);
  if (cachedPage !== undefined) {
    return offset ? cachedPage.slice(offset) : cachedPage;
  }

  try {
    if (!config.tmdbConfigured) {
      console.warn(`[Catálogo] TMDB no configurado; "${id}" devolverá lista vacía. Revisa TMDB_API_KEY/TMDB_ACCESS_TOKEN.`);
      return [];
    }
    const items = await cache.coalesce(`load:${pageKey}`, async () => {
      const again = cache.get(pageKey);
      if (again !== undefined) return again;
      let resolved;
      if (def.kind === 'platform') {
        resolved = await resolvePlatformPage(def, lang, chain, page);
      } else {
        resolved = await tmdb.catalogItems(def, { lang, region, page });
      }
      resolved = resolved.slice(0, PAGE_SIZE);
      // Una página vacía también se guarda (5 minutos). Sin esto, cada visita a
      // una fila sin resultados (país sin catálogo JustWatch, estreno agotado,
      // género vacío) volvía a consultar TMDB y gastaba cuota del Worker y de
      // la API sin cambiar el resultado.
      const ttl = resolved.length > 0 ? Math.max(60, config.cacheTtl || 21600) : EMPTY_TTL_SECONDS;
      cache.set(pageKey, resolved, ttl);
      return resolved;
    });
    return offset ? items.slice(offset) : items;
  } catch (err) {
    console.error(`[Catálogo] Error resolviendo "${id}" ->`, err.message);
    return [];
  }
}

/**
 * Elegir UNA región para un estante de plataforma y recordarla.
 *
 * Nunca se concatenan páginas de varias listas regionales: mezclarlas cambia
 * la longitud de cada página y repite títulos entre distintos `skip`. Se prueba
 * la región del usuario y las de respaldo, y gana la que más títulos trae; en
 * cuanto una llena la página se para. La región elegida se cachea para que las
 * páginas siguientes sean coherentes con la primera.
 */
async function resolvePlatformPage(def, lang, chain, page) {
  const regionKey = `platform-region:v2:${def.type}:${def.id}:${lang}:${chain.join(',')}`;
  let firstPage;

  const selected = cache.get(regionKey);
  if (selected === undefined) {
    const chosen = await cache.coalesce(regionKey, async () => {
      let bestRegion = chain[0];
      let best = [];
      for (const candidateRegion of chain) {
        const candidate = await tmdb.catalogItems(def, { lang, region: candidateRegion, page: 1 });
        if (candidate.length > best.length) {
          best = candidate;
          bestRegion = candidateRegion;
        }
        if (candidate.length >= PAGE_SIZE) break;
      }
      firstPage = best.slice(0, PAGE_SIZE);
      cache.set(regionKey, bestRegion, Math.max(60, config.cacheTtl || 21600));
      return bestRegion;
    });
    if (page === 1 && firstPage !== undefined) return firstPage;
    return await tmdb.catalogItems(def, { lang, region: chosen, page });
  }

  return await tmdb.catalogItems(def, { lang, region: selected, page });
}

module.exports = {
  PLATFORMS,
  STUDIOS,
  SERIES_GENRES,
  PLATFORM_KEYS,
  STUDIO_KEYS,
  GENRE_KEYS,
  SHELF_GROUPS,
  SHELF_KEYS,
  PAGE_SIZE,
  TV_PAGE_SIZE,
  MANIFEST_MAX_BYTES,
  MANIFEST_MARGIN_BYTES,
  allDefs,
  buildDefs,
  assembleCatalogs,
  manifestCatalogs,
  isKnownVodCatalog,
  resolveCatalog,
};
