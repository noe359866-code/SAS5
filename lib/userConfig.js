'use strict';

/**
 * Configuración personal del addon.
 *
 * La selección del usuario viaja **en la URL** como base64url de un JSON
 * compacto: `https://host/<segmento>/manifest.json`. No hace falta base de
 * datos ni cuenta: Stremio guarda la URL instalada y cada petición trae su
 * propia configuración. La página `/configure` genera ese segmento y el addon
 * lo aplica de verdad en manifest, catálogos y streams.
 *
 * Reglas de diseño:
 *  - Solo se serializan las claves distintas del valor por defecto, para que la
 *    URL sea corta (Stremio la muestra y la copia).
 *  - Las claves desconocidas se ignoran: una URL de una versión antigua sigue
 *    funcionando y devuelve el addon completo.
 *  - `decodeSegment` distingue «no es una configuración» (se sirve el addon por
 *    defecto) de «configuración rota» (404 `invalid_config`), para que un enlace
 *    mal copiado no se confunda con una instalación correcta.
 *
 * Módulo puro y compartible: lo usan la API de Node/Vercel (`api/index.js`) y el
 * Cloudflare Worker (`worker.mjs`). Solo usa APIs disponibles en ambos runtimes
 * (atob/btoa, TextEncoder/TextDecoder).
 */

const playlist = require('./livePlaylist');

/** Opciones de orden de los canales dentro de cada estante. */
const SORT_OPTIONS = [
  { key: 'default', label: 'Recomendado', hint: 'Verificados primero, luego por tema y nombre' },
  { key: 'name', label: 'Nombre A–Z', hint: 'Alfabético, útil para buscar tu canal local' },
  { key: 'verified', label: 'Señal verificada', hint: 'Los comprobados en CI van primero' },
];

/** Idioma preferido para películas y series: reordena, nunca deja sin opciones. */
const AUDIO_OPTIONS = [
  { key: 'all', label: 'Todos', hint: 'Latino, castellano, subtitulado, portugués, inglés y más' },
  { key: 'lat', label: 'Latino', hint: 'Español latino primero' },
  { key: 'cast', label: 'Castellano', hint: 'Español de España primero' },
  { key: 'sub', label: 'Subtitulado', hint: 'Versión original con subtítulos primero' },
  { key: 'pt', label: 'Portugués', hint: 'Doblaje brasileño primero' },
  { key: 'en', label: 'Inglés', hint: 'Audio en inglés primero' },
  { key: 'other', label: 'Otros idiomas', hint: 'Francés, alemán y otros audios primero' },
];

/** Tope de calidad para películas y series. */
const QUALITY_OPTIONS = [
  { key: 'all', label: 'Sin límite', hint: '4K, 1080p, 720p…', maxRank: Infinity },
  { key: '1080p', label: 'Hasta 1080p', hint: 'Full HD como máximo', maxRank: 3 },
  { key: '720p', label: 'Hasta 720p', hint: 'HD, ahorra datos', maxRank: 2 },
  { key: '480p', label: 'Hasta 480p', hint: 'SD, mínimo consumo', maxRank: 1 },
];

/** Canales por estante (página) que recibe Stremio. */
const PER_PAGE_OPTIONS = [24, 50, 100, 200];

/** Cuántas señales alternativas se ofrecen por canal (1–8). */
const SIGNALS_MIN = 1;
const SIGNALS_MAX = 8;

/**
 * Fuentes de películas/series que realmente consulta el addon
 * (mismas claves que `core.STREAM_PROVIDERS_LIST`). `aliases` unifica las
 * variantes internas que aparecen en los enlaces resueltos.
 */
const VOD_PROVIDERS = [
  { key: 'spinflix', name: 'SpinFlix', group: 'principal', aliases: ['spinflix_p2p'] },
  { key: 'vimeus', name: 'Vimeus', group: 'principal', aliases: [] },
  { key: 'ultrapelishd', name: 'UltraPelisHD', group: 'principal', aliases: [] },
  { key: 'videoapi', name: 'VideoAPI', group: 'principal', aliases: ['videoapp'] },
  { key: 'cuevanas3', name: 'Cuevana 3', group: 'vimeos', aliases: [] },
  { key: 'allpeliculas', name: 'Allpelículas', group: 'vimeos', aliases: [] },
  { key: 'lamovie', name: 'LaMovie', group: 'vimeos', aliases: [] },
  { key: 'hackstore', name: 'HackStore', group: 'vimeos', aliases: [] },
  { key: 'allcalidad', name: 'AllCalidad', group: 'vimeos', aliases: [] },
  { key: 'movienerds', name: 'MovieNerds (experimental)', group: 'experimental', aliases: [], hint: 'API por TMDB; experimental hasta confirmar medios directos estables.' },
  { key: 'pelis182', name: 'Pelis182', group: 'otros', aliases: [] },
  { key: 'mega1080', name: 'Mega1080', group: 'vimeos', aliases: [] },
  { key: 'seriesyonkis', name: 'SeriesYonkis', group: 'vimeos', aliases: [] },
  { key: 'fanpelis', name: 'Fanpelis', group: 'vimeos', aliases: [] },
  { key: 'pelisjuanita', name: 'PelisJuanita', group: 'vidapi', aliases: [] },
  { key: 'allcalidadcc', name: 'AllCalidad.cc', group: 'vidapi', aliases: [] },
  { key: 'cinehax', name: 'CineHax', group: 'vidapi', aliases: [] },
  { key: 'cuevana3fi', name: 'Cuevana3.fi', group: 'vidapi', aliases: [] },
  { key: 'pelispedianl', name: 'Pelispedia', group: 'vidapi', aliases: [] },
  { key: 'animeflv', name: 'AnimeFLV', group: 'anime', aliases: [] },
  // Nichos BL/dorama: medidos con HLS real, pero opt-in para no gastar
  // búsquedas en cada serie general.
  { key: 'seriesbl', name: 'SeriesBL', group: 'doramas', aliases: [], hint: 'Catálogo BL especializado; opt-in para no buscar en series ajenas al género.' },
  { key: 'animeav1', name: 'AnimeAV1', group: 'anime', aliases: ['animeav1_extra'] },
  { key: 'otakustv', name: 'OtakusTV', group: 'anime', aliases: [] },
  { key: 'lacartoons', name: 'LaCartoons', group: 'anime', aliases: [] },
  // La sonda 2026-12-03 aceptó 0/18: se conserva accesible, pero opt-in hasta
  // corregir la extracción del único reproductor con medio público.
  { key: 'fuegocine', name: 'FuegoCine (opt-in)', group: 'experimental', aliases: [], hint: 'Sonda 03-12-2026: 0/18 medios; 3 fichas conocidas sin embed extraíble.' },
  { key: 'doramasyt', name: 'DoramasYT', group: 'doramas', aliases: [], hint: 'Catálogo de doramas; opt-in para no buscar en series ajenas al género.' },
  // Portugués brasileño: API por TMDB, audio declarado en el maestro. Solo se
  // resuelve fuera del Worker (prueba de trabajo; ver `lib/sites/pomfy.js`).
  { key: 'pomfy', name: 'Pomfy (dublado)', group: 'brasil', aliases: ['pomfycdn'] },
  // Enlaces aportados por otras personas y verificados por el bot (Supabase).
  { key: 'comunidad', name: 'Comunidad', group: 'comunidad', aliases: [] },
];

const PROVIDER_GROUPS = [
  { key: 'principal', label: 'Principales' },
  { key: 'vimeos', label: 'CMS Vimeos' },
  { key: 'vidapi', label: 'Familia VidAPI' },
  { key: 'anime', label: 'Anime' },
  { key: 'doramas', label: 'Doramas y BL · opt-in' },
  { key: 'otros', label: 'Otros' },
  { key: 'experimental', label: 'Experimental · revisión pendiente' },
  { key: 'brasil', label: 'Portugués (Brasil)' },
  { key: 'comunidad', label: 'Aportes de la comunidad' },
];

const PROVIDER_BY_KEY = new Map(VOD_PROVIDERS.map((p) => [p.key, p]));
const PROVIDER_ALIAS = new Map(
  VOD_PROVIDERS.flatMap((p) => [p.key, ...p.aliases].map((alias) => [alias, p.key])),
);
const PROVIDER_KEYS = VOD_PROVIDERS.map((p) => p.key);
// Fuentes de nicho/revisión pendiente: siguen disponibles para quien las elija,
// pero no se consultan en el addon completo por defecto.
const DEFAULT_DISABLED_PROVIDER_KEYS = Object.freeze(['seriesbl', 'fuegocine', 'doramasyt', 'movienerds']);
const DEFAULT_DISABLED_PROVIDER_SET = new Set(DEFAULT_DISABLED_PROVIDER_KEYS);
const DEFAULT_PROVIDER_KEYS = Object.freeze(PROVIDER_KEYS.filter((key) => !DEFAULT_DISABLED_PROVIDER_SET.has(key)));
const SORT_KEYS = SORT_OPTIONS.map((o) => o.key);
const AUDIO_KEYS = AUDIO_OPTIONS.map((o) => o.key);
const QUALITY_KEYS = QUALITY_OPTIONS.map((o) => o.key);
const QUALITY_RANK = new Map(QUALITY_OPTIONS.map((o) => [o.key, o.maxRank]));

const DEFAULTS = Object.freeze({
  groups: null,     // null → todos los estantes de la lista M3U
  country: null,    // id de estante de país prioritario (va primero y nombra el addon)
  verified: false,  // true → solo canales con señal verificada
  sort: 'default',
  perPage: 100,
  signals: SIGNALS_MAX,
  audio: 'all',
  quality: 'all',
  providers: null,  // null → fuentes por defecto (sin nichos/experimentales)
  // Estantes de películas/series (TMDB) activados. Vacío = ninguno: el manifest
  // por defecto se queda en los canales de la lista M3U, que es lo que cabe en
  // el tope de 8 KB y lo que no depende de claves externas.
  shelves: Object.freeze([]),
});

/** Clave de estante TMDB: slugs en minúscula (`netflix`, `genero_drama`). */
const SHELF_KEY_RE = /^[a-z0-9_]{1,40}$/;

const SEGMENT_RE = /^[A-Za-z0-9_-]{4,4096}$/;

/* ------------------------------------------------------------------ *
 * Estantes conocidos (ids, slugs y nombres de la lista M3U)
 * ------------------------------------------------------------------ */

let groupIndex = null;

/** Mapa perezoso slug/idioma/nombre → id de estante, más la lista ordenada. */
function groupIndexBuild() {
  if (groupIndex) return groupIndex;
  const groups = playlist.playlistGroups();
  const byId = new Map();
  const bySlug = new Map();
  const byName = new Map();
  for (const group of groups) {
    const slug = String(group.id).replace(/^tv_m3u_/, '');
    byId.set(group.id, group);
    bySlug.set(slug, group);
    byName.set(normalizeText(group.name), group);
  }
  groupIndex = { groups, byId, bySlug, byName };
  return groupIndex;
}

function normalizeText(value) {
  return String(value || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '')
    .trim();
}

/** Estantes publicados por el addon, con recuento total y verificado. */
function availableGroups() {
  return groupIndexBuild().groups;
}

/** Resuelve un estante por id (`tv_m3u_mexico`), slug (`mexico`) o nombre («México»). */
function resolveGroup(value) {
  const raw = String(value || '').trim();
  if (!raw) return null;
  const index = groupIndexBuild();
  if (index.byId.has(raw)) return index.byId.get(raw);
  const slug = raw.replace(/^tv_m3u_/, '');
  if (index.bySlug.has(slug)) return index.bySlug.get(slug);
  const byName = index.byName.get(normalizeText(raw));
  return byName || null;
}

/* ------------------------------------------------------------------ *
 * Normalización
 * ------------------------------------------------------------------ */

function integer(value, fallback, min, max) {
  const parsed = Number.parseInt(value, 10);
  if (!Number.isFinite(parsed)) return fallback;
  return Math.max(min, Math.min(max, parsed));
}

function pickNearest(value, options, fallback) {
  const parsed = Number.parseInt(value, 10);
  if (!Number.isFinite(parsed)) return fallback;
  if (options.includes(parsed)) return parsed;
  return options.reduce((best, option) => (
    Math.abs(option - parsed) < Math.abs(best - parsed) ? option : best
  ), fallback);
}

function oneOf(value, keys, fallback) {
  const raw = String(value ?? '').trim().toLowerCase();
  return keys.includes(raw) ? raw : fallback;
}

/** Lista de cadenas únicas; la validación de claves la hace quien la consume. */
function stringList(value) {
  if (!Array.isArray(value)) return null;
  const out = [];
  const seen = new Set();
  for (const item of value) {
    const key = typeof item === 'string' ? item.trim() : '';
    if (!key || seen.has(key)) continue;
    seen.add(key);
    out.push(key);
  }
  return out;
}

/**
 * Convierte cualquier objeto en una configuración válida y canónica.
 * Las claves desconocidas se descartan; los valores imposibles caen al defecto.
 */
function normalize(raw) {
  const input = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {};
  const cfg = { ...DEFAULTS };

  const allGroups = availableGroups();
  const knownGroups = new Set(allGroups.map((group) => group.id));
  // `omit` es la forma corta de decir «todo menos esto»: se usa cuando el
  // usuario desmarca pocos estantes, para que la URL siga siendo corta.
  const omitted = stringList(input.omit ?? input.exclude ?? input.hidden);
  let wantedGroups = stringList(input.groups ?? input.catalogs ?? input.shelves);
  if (!wantedGroups && omitted) {
    const dropped = new Set(omitted.map((value) => resolveGroup(value)).filter(Boolean).map((g) => g.id));
    wantedGroups = allGroups.map((group) => group.id).filter((id) => !dropped.has(id));
  }
  if (wantedGroups) {
    // Orden canónico: el editorial de la lista M3U. Así el mismo conjunto de
    // estantes produce siempre el mismo segmento, venga de donde venga.
    const order = new Map(allGroups.map((group, index) => [group.id, index]));
    const ids = [];
    for (const value of wantedGroups) {
      const group = resolveGroup(value);
      if (group && !ids.includes(group.id)) ids.push(group.id);
    }
    ids.sort((a, b) => order.get(a) - order.get(b));
    // Selección vacía o completa = todos los estantes (nada que serializar).
    cfg.groups = ids.length && ids.length < knownGroups.size
      ? ids.filter((id) => knownGroups.has(id))
      : null;
    if (cfg.groups && !cfg.groups.length) cfg.groups = null;
  }

  const country = resolveGroup(input.country ?? input.region ?? input.priority ?? '');
  cfg.country = country && (!cfg.groups || cfg.groups.includes(country.id)) ? country.id : null;

  cfg.verified = input.verified === true || input.verified === '1' || input.verifiedOnly === true;
  cfg.sort = oneOf(input.sort ?? input.order, SORT_KEYS, DEFAULTS.sort);
  cfg.perPage = pickNearest(input.perPage ?? input.limit ?? input.page, PER_PAGE_OPTIONS, DEFAULTS.perPage);
  cfg.signals = integer(input.signals ?? input.sources, DEFAULTS.signals, SIGNALS_MIN, SIGNALS_MAX);
  cfg.audio = oneOf(input.audio ?? input.lang ?? input.language, AUDIO_KEYS, DEFAULTS.audio);
  cfg.quality = oneOf(input.quality ?? input.maxQuality, QUALITY_KEYS, DEFAULTS.quality);

  const knownProviders = new Set(PROVIDER_KEYS);
  const omittedProviders = stringList(input.omitProviders ?? input.noProviders);
  let wantedProviders = stringList(input.providers ?? input.streams ?? input.sources);
  if (!wantedProviders && omittedProviders) {
    const dropped = new Set(omittedProviders.map((key) => PROVIDER_ALIAS.get(key) || key));
    wantedProviders = PROVIDER_KEYS.filter((key) => !dropped.has(key));
  }
  if (wantedProviders) {
    const keys = wantedProviders
      .map((key) => PROVIDER_ALIAS.get(key) || key)
      .filter((key, index, list) => knownProviders.has(key) && list.indexOf(key) === index)
      .sort((a, b) => PROVIDER_KEYS.indexOf(a) - PROVIDER_KEYS.indexOf(b));
    // Un array explícito conserva «ninguna» o «todas». Si un enlace antiguo
    // solo nombra fuentes ya retiradas, vuelve al default en vez de apagarlas.
    cfg.providers = keys.length || wantedProviders.length === 0 ? keys : null;
  }

  // Estantes de películas/series (TMDB). La clave en la URL es `vod`, no
  // `shelves`: `shelves` ya era un alias histórico de `groups` (los estantes de
  // países de la lista M3U) y reutilizarla se comía la selección de países.
  // Las claves que no pasen el filtro de slug se descartan: un enlace mal
  // copiado no debe añadir filas fantasma al manifest. Que el estante exista de
  // verdad lo comprueba `lib/catalogs.js`, que es quien los conoce.
  // `stringList` devuelve null cuando el campo no viene: ahí los estantes son
  // ninguno, que es el valor por defecto (no «todos», como pasa con los grupos).
  const wantedShelves = stringList(input.vod ?? input.vodShelves ?? input.tmdb) || [];
  cfg.shelves = wantedShelves
    .map((key) => String(key).trim().toLowerCase())
    .filter((key) => SHELF_KEY_RE.test(key))
    .filter((key, index, list) => list.indexOf(key) === index);

  return cfg;
}

/** Configuración por defecto (addon completo, sin personalizar). */
function defaults() {
  return { ...DEFAULTS };
}

function isDefault(cfg) {
  if (!cfg) return true;
  return Object.keys(DEFAULTS).every((key) => {
    const a = cfg[key];
    const b = DEFAULTS[key];
    if (Array.isArray(a) || Array.isArray(b)) {
      return Array.isArray(a) && Array.isArray(b)
        && a.length === b.length && a.every((value, i) => value === b[i]);
    }
    return a === b;
  });
}

/** Solo las claves que cambian algo, en orden estable (URL corta y reproducible). */
function compact(cfg) {
  const source = cfg || DEFAULTS;
  const out = {};
  if (source.groups) {
    const known = availableGroups().map((group) => group.id);
    const selected = new Set(source.groups);
    const missing = known.filter((id) => !selected.has(id));
    if (missing.length && missing.length < source.groups.length) {
      out.omit = missing.map((id) => String(id).replace(/^tv_m3u_/, ''));
    } else {
      out.groups = source.groups.map((id) => String(id).replace(/^tv_m3u_/, ''));
    }
  }
  if (source.country) out.country = String(source.country).replace(/^tv_m3u_/, '');
  if (source.verified) out.verified = true;
  if (source.sort !== DEFAULTS.sort) out.sort = source.sort;
  if (source.perPage !== DEFAULTS.perPage) out.perPage = source.perPage;
  if (source.signals !== DEFAULTS.signals) out.signals = source.signals;
  if (source.audio !== DEFAULTS.audio) out.audio = source.audio;
  if (source.quality !== DEFAULTS.quality) out.quality = source.quality;
  if (source.providers) {
    const selected = new Set(source.providers);
    const missing = PROVIDER_KEYS.filter((key) => !selected.has(key));
    // Igual que con los estantes: se publica la lista más corta.
    if (missing.length && missing.length < source.providers.length) out.omitProviders = missing;
    else out.providers = [...source.providers];
  }
  // Los estantes TMDB siempre se publican como lista explícita y con la clave
  // `vod`: no hay forma corta de decir «todos menos estos» porque activarlos
  // todos no cabe en los 8 KB del manifest.
  if (source.shelves && source.shelves.length) out.vod = [...source.shelves];
  return out;
}

/* ------------------------------------------------------------------ *
 * base64url (Node y Workers: atob/btoa + TextEncoder/TextDecoder)
 * ------------------------------------------------------------------ */

function bytesToBase64Url(bytes) {
  let binary = '';
  for (let i = 0; i < bytes.length; i += 1) binary += String.fromCharCode(bytes[i]);
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function base64UrlToBytes(segment) {
  const standard = String(segment).replace(/-/g, '+').replace(/_/g, '/');
  const padded = standard + '='.repeat((4 - (standard.length % 4)) % 4);
  const binary = atob(padded); // lanza InvalidCharacterError si no es base64
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

/** Codifica una configuración como segmento de URL ('' si es la por defecto). */
function encodeConfig(cfg) {
  const payload = compact(cfg);
  if (!Object.keys(payload).length) return '';
  const bytes = new TextEncoder().encode(JSON.stringify(payload));
  return bytesToBase64Url(bytes);
}

/** Firma corta y estable de la configuración, para claves de caché. */
function signature(cfg) {
  const segment = encodeConfig(cfg);
  if (!segment) return '';
  let hash = 2166136261;
  for (let i = 0; i < segment.length; i += 1) {
    hash ^= segment.charCodeAt(i);
    hash = Math.imul(hash, 16777619) >>> 0;
  }
  return `:cfg-${hash.toString(36)}`;
}

/**
 * Clasifica un segmento de URL.
 *
 * @returns {{kind: 'none'|'config'|'invalid', cfg?: object, segment?: string}}
 *  - `none`: no parece una configuración (ruta antigua, prefijo cualquiera) →
 *    se sirve el addon por defecto.
 *  - `config`: JSON decodificado → configuración normalizada.
 *  - `invalid`: sí es base64url/UTF-8 pero no es un objeto JSON → 404.
 */
function decodeSegment(segment) {
  const raw = String(segment || '').trim();
  if (!SEGMENT_RE.test(raw)) return { kind: 'none' };
  let bytes;
  try {
    bytes = base64UrlToBytes(raw);
  } catch {
    return { kind: 'none' };
  }
  let text;
  try {
    text = new TextDecoder('utf-8', { fatal: true }).decode(bytes);
  } catch {
    return { kind: 'none' }; // bytes sueltos: no era una configuración
  }
  const trimmed = text.trim();
  // Solo un texto que intenta ser un objeto JSON cuenta como configuración:
  // lo demás (arreglos de cookies antiguos, rutas sueltas) se deja pasar.
  if (!trimmed.startsWith('{')) return { kind: 'none' };
  let parsed;
  try {
    parsed = JSON.parse(trimmed);
  } catch {
    return { kind: 'invalid', segment: raw };
  }
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    return { kind: 'invalid', segment: raw };
  }
  return { kind: 'config', cfg: normalize(parsed), segment: raw };
}

/* ------------------------------------------------------------------ *
 * Aplicación de la configuración
 * ------------------------------------------------------------------ */

/** Opciones de catálogo derivadas de la configuración. */
function catalogOptions(cfg) {
  const source = cfg || DEFAULTS;
  return {
    verifiedOnly: Boolean(source.verified),
    sort: SORT_KEYS.includes(source.sort) ? source.sort : 'default',
    limit: PER_PAGE_OPTIONS.includes(source.perPage) ? source.perPage : DEFAULTS.perPage,
  };
}

/** Opciones de resolución de señales de un canal. */
function streamOptions(cfg) {
  const source = cfg || DEFAULTS;
  return {
    signals: integer(source.signals, DEFAULTS.signals, SIGNALS_MIN, SIGNALS_MAX),
    verifiedOnly: Boolean(source.verified),
  };
}

/** ¿Está activo este estante para la configuración dada? */
function groupEnabled(cfg, groupIdOrName) {
  const source = cfg || DEFAULTS;
  if (!source.groups) return true;
  const group = resolveGroup(groupIdOrName);
  if (!group) return false;
  return source.groups.includes(group.id);
}

/** Claves de estantes TMDB activados, en el orden en que se pidieron. */
function enabledShelves(cfg) {
  const source = cfg || DEFAULTS;
  return Array.isArray(source.shelves) ? source.shelves : [];
}

/**
 * ¿Está activo este catálogo de películas/series?
 *
 * Un estante produce dos ids (`cine_netflix` y `tv_netflix`) que comparten la
 * clave `netflix`, así que se acepta el id completo o el id sin prefijo.
 */
function shelfEnabled(cfg, catalogId) {
  const id = String(catalogId || '');
  const key = id.replace(/^(?:cine|tv)_/, '');
  const shelves = enabledShelves(cfg);
  return shelves.includes(id) || shelves.includes(key);
}

/** Estantes visibles, con el país prioritario delante. */
function visibleGroups(cfg) {
  const source = cfg || DEFAULTS;
  const all = availableGroups();
  const selected = source.groups
    ? all.filter((group) => source.groups.includes(group.id))
    : all;
  if (!source.country) return selected;
  const priority = selected.find((group) => group.id === source.country);
  if (!priority) return selected;
  return [priority, ...selected.filter((group) => group.id !== priority.id)];
}

/** Etiqueta corta para el nombre del manifest («RamdonLatam · México»). */
function label(cfg) {
  const source = cfg || DEFAULTS;
  if (source.country) {
    const group = resolveGroup(source.country);
    if (group) return group.name;
  }
  if (source.verified) return 'Verificados';
  if (source.groups) {
    const count = source.groups.length;
    return `${count} ${count === 1 ? 'estante' : 'estantes'}`;
  }
  if (source.audio !== DEFAULTS.audio) {
    const option = AUDIO_OPTIONS.find((item) => item.key === source.audio);
    if (option) return option.label;
  }
  return '';
}

/** Resumen legible de la configuración, para la página y el manifest. */
function summarize(cfg) {
  const source = cfg || DEFAULTS;
  const groups = availableGroups();
  const chosen = source.groups
    ? groups.filter((group) => source.groups.includes(group.id))
    : groups;
  const channels = chosen.reduce((total, group) => total + (group.count || 0), 0);
  const verified = chosen.reduce((total, group) => total + (group.verified || 0), 0);
  const parts = [];
  parts.push(`${chosen.length} de ${groups.length} estantes`);
  parts.push(`${channels.toLocaleString('es')} canales`);
  if (source.verified) parts.push(`${verified.toLocaleString('es')} verificados`);
  if (source.country) {
    const country = resolveGroup(source.country);
    if (country) parts.push(`${country.name} primero`);
  }
  if (source.sort !== DEFAULTS.sort) {
    const option = SORT_OPTIONS.find((item) => item.key === source.sort);
    if (option) parts.push(`orden ${option.label.toLowerCase()}`);
  }
  if (source.perPage !== DEFAULTS.perPage) parts.push(`${source.perPage} por página`);
  if (source.signals !== DEFAULTS.signals) {
    parts.push(`${source.signals} ${source.signals === 1 ? 'señal' : 'señales'} por canal`);
  }
  const vod = [];
  if (source.audio !== DEFAULTS.audio) {
    const option = AUDIO_OPTIONS.find((item) => item.key === source.audio);
    if (option) vod.push(`audio ${option.label.toLowerCase()}`);
  }
  if (source.quality !== DEFAULTS.quality) {
    const option = QUALITY_OPTIONS.find((item) => item.key === source.quality);
    if (option) vod.push(option.label.toLowerCase());
  }
  if (source.providers) vod.push(`${source.providers.length} fuentes VOD`);
  return { groups: chosen.length, channels, verified, parts, vod };
}

/** Clave canónica de la fuente de un enlace resuelto. */
function providerKeyOf(hit) {
  const raw = String(hit?.provider || '').trim().toLowerCase();
  return PROVIDER_ALIAS.get(raw) || raw;
}

/** Lista efectiva de fuentes para la configuración (null = defaults). */
function activeProviderKeys(cfg) {
  const input = cfg && typeof cfg === 'object' ? cfg : {};
  const requested = Array.isArray(input.providers) ? input.providers
    : (Array.isArray(input.streams) ? input.streams : null);
  if (requested === null) return [...DEFAULT_PROVIDER_KEYS];
  const selected = new Set(requested.map((value) => {
    const key = String(value || '').trim().toLowerCase();
    return PROVIDER_ALIAS.get(key) || key;
  }));
  return PROVIDER_KEYS.filter((key) => selected.has(key));
}

/**
 * Aplica «fuentes» y «calidad máxima» a los enlaces de películas/series.
 *
 * Nunca deja la lista vacía si había enlaces: si el filtro de calidad no
 * deja ninguno, se conserva todo (mejor una opción que ninguna). Las fuentes
 * son estrictas; con configuración por defecto solo se usan las habituales,
 * y una lista explícita (también vacía o completa) se respeta literalmente.
 */
function filterVodHits(hits, cfg) {
  const list = Array.isArray(hits) ? hits : [];
  const source = cfg || DEFAULTS;
  const allowed = new Set(activeProviderKeys(source));
  let out = list.filter((hit) => allowed.has(providerKeyOf(hit)));
  const maxRank = QUALITY_RANK.get(source.quality) ?? Infinity;
  if (Number.isFinite(maxRank) && out.length) {
    const capped = out.filter((hit) => qualityRankOf(hit) <= maxRank);
    if (capped.length) out = capped;
  }
  return out;
}

/** Rango de calidad del enlace, sin depender de `spinoffAddon` (evita ciclos). */
function qualityRankOf(hit) {
  const raw = [hit?.resolution, hit?.embedQuality, hit?.quality].filter(Boolean).join(' ').toLowerCase();
  if (/(2160p|4k|uhd)/.test(raw)) return 5;
  if (/(1440p|2k|qhd)/.test(raw)) return 4;
  if (/(1080p|1080i|full ?hd|fhd|1920x1080)/.test(raw)) return 3;
  if (/(720p|1280x720)/.test(raw)) return 2;
  if (/(480p|854x480|640x480|\bsd\b)/.test(raw)) return 1;
  if (/(360p)/.test(raw)) return 0.8;
  if (/(hdcam|camrip|\bcam\b|telesync|hdts)/.test(raw)) return 0.3;
  return 1.5;
}

/** 0 = audio preferido (va delante), 1 = el resto. Orden estable. */
function audioPreferenceRank(hit, cfg) {
  const source = cfg || DEFAULTS;
  if (source.audio === 'all') return 0;
  const raw = String(hit?.audioLabel || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  const isSub = /\bsub/.test(raw);
  const isLat = /\b(?:latino|latam|lat)\b/.test(raw);
  const isCast = /\b(?:cast|espana)/.test(raw);
  const isPt = /\b(?:dub|dublado|portugues|pt|ptb)\b/.test(raw);
  const isEn = /\b(?:ingles|english|eng|ing)\b/.test(raw);
  const isOther = /\b(?:frances|french|francais|aleman|german|deutsch|italiano|italian|polaco|polish|japones|japanese|coreano|korean|chino|chinese|hindi|ruso|russian|turco|turkish|neerlandes|dutch|arabe|arabic|sueco|swedish|danes|danish|noruego|norwegian|finlandes|finnish|checo|czech|hungaro|hungarian|rumano|romanian|ucraniano|ukrainian|griego|greek|hebreo|hebrew|tailandes|thai|vietnamita|vietnamese|indonesio|indonesian|malayo|malay|bengali|bangla|tamil|telugu|malayalam|persa|persian|farsi|urdu|filipino|tagalog|serbio|serbian|croata|croatian|bulgaro|bulgarian)\b/.test(raw);
  if (source.audio === 'lat') return isLat && !isSub ? 0 : 1;
  if (source.audio === 'cast') return isCast && !isSub ? 0 : 1;
  if (source.audio === 'sub') return isSub ? 0 : 1;
  if (source.audio === 'pt') return isPt && !isSub ? 0 : 1;
  if (source.audio === 'en') return isEn ? 0 : 1;
  if (source.audio === 'other') return isOther ? 0 : 1;
  return 0;
}

module.exports = {
  DEFAULTS,
  SORT_OPTIONS,
  AUDIO_OPTIONS,
  QUALITY_OPTIONS,
  PER_PAGE_OPTIONS,
  SIGNALS_MIN,
  SIGNALS_MAX,
  VOD_PROVIDERS,
  PROVIDER_GROUPS,
  PROVIDER_KEYS,
  DEFAULT_DISABLED_PROVIDER_KEYS,
  DEFAULT_PROVIDER_KEYS,
  SORT_KEYS,
  AUDIO_KEYS,
  QUALITY_KEYS,
  availableGroups,
  resolveGroup,
  normalize,
  defaults,
  isDefault,
  compact,
  encodeConfig,
  decodeSegment,
  signature,
  catalogOptions,
  streamOptions,
  groupEnabled,
  enabledShelves,
  shelfEnabled,
  visibleGroups,
  label,
  summarize,
  providerKeyOf,
  activeProviderKeys,
  filterVodHits,
  audioPreferenceRank,
  qualityRankOf,
};
