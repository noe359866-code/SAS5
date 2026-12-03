'use strict';
const { resolutionToken } = require('./resolution');

/** Stream directos en español para Stremio. */

const config = require('./config');
const cache = require('./cache');
const cinemeta = require('./cinemeta');
const tmdb = require('./tmdb');
const tvmaze = require('./tvmaze');
const { searchFanpelis } = require('./fanpelis');
const { searchSpinFlix } = require('./spinflix');
const { searchCuevanas3 } = require('./sites/cuevanas3');
const { searchAllpeliculas } = require('./sites/allpeliculas');
const { searchLamovie } = require('./sites/lamovie');
const { searchHackstore } = require('./sites/hackstore');
const { searchAllcalidad } = require('./sites/allcalidad');
const { searchMovienerds } = require('./sites/movienerds');
const { searchPelis182 } = require('./sites/pelis182');
const { searchAnimeFlv } = require('./sites/animeflv');
const { searchAnimeAv1 } = require('./sites/animeav1');
const { searchOtakusTv } = require('./sites/otakustv');
const { searchSeriesBl } = require('./sites/seriesbl');
const { searchFuegoCine } = require('./sites/fuegocine');
const { searchPelisJuanita } = require('./sites/pelisjuanita');
const { searchDoramasYt } = require('./sites/doramasyt');
const { searchVideoApi } = require('./sites/videoapi');
const { searchPomfy } = require('./sites/pomfy');
const comunidad = require('./comunidad');
const { searchComunidad } = comunidad;
const { isDirectMedia } = require('./directMedia');
const { hitMatches } = require('./streamChoices');
const { badgeLine } = require('./badges');
const { channelById } = require('./sportsChannels');
const iptvOrg = require('./iptvOrg');
const liveChannels = require('./liveChannels');

const PROVIDERS = [
  { key: 'fanpelis', name: 'Fanpelis', url: 'https://fanpelis.to', libre: true },
  { key: 'spinflix', name: 'SpinFlix', url: 'https://spinoff.link/pelis/#/', libre: true },
  // API JSON propia (Laravel) con el idioma y la calidad ya resueltos; los
  // visores llegan por un salto intermedio y en las fichas revisadas fueron
  // Vimeos, que ya se resuelve sin abrir el manifiesto.
  { key: 'cuevanas3', name: 'Cuevana 3', url: 'https://cuevanas3.pro', libre: true },
  // Mismo CMS que Cuevana 3 (`/wp-api/v1`) y mismo visor Vimeos, con otro
  // catálogo: la API ya declara idioma y calidad.
  { key: 'allpeliculas', name: 'Allpelículas', url: 'https://allpeliculas.la', libre: true },
  { key: 'lamovie', name: 'LaMovie', url: 'https://lamovie.org', libre: true },
  // Otras dos instancias del mismo CMS y visor Vimeos, medidas el 24-11-2026
  // con los controles del addon: catálogos distintos, misma resolución barata.
  { key: 'hackstore', name: 'HackStore', url: 'https://hackstore.mx', libre: true },
  { key: 'allcalidad', name: 'AllCalidad', url: 'https://allcalidad.re', libre: true },
  { key: 'movienerds', name: 'MovieNerds', url: 'https://movienerds.site', libre: true },
  // CMS WordPress en español latino; publica el reproductor Paulinito con HLS/MP4 directos.
  { key: 'pelis182', name: 'Pelis182', url: 'https://pelis182.net', libre: true },
  // Anime subtitulado al español: HLS del player propio y Byse.
  { key: 'animeflv', name: 'AnimeFLV (subtitulado)', url: 'https://animeflv.or.at', libre: true },
  // Anime con doblaje latino **y** subtitulado: la ficha declara el grupo
  // (`embeds: {SUB, DUB}`) y el visor propio sirve un HLS por idioma.
  { key: 'animeav1', name: 'AnimeAV1 (latino y subtitulado)', url: 'https://animeav1.com', libre: true },
  // Numeración absoluta de episodios y visor Byse extraíble; la ficha declara
  // el audio (en las revisadas, «Sub Español»).
  { key: 'otakustv', name: 'OtakusTV (anime subtitulado)', url: 'https://otakustv2.com', libre: true },
  // Series_BL: ficha con año, episodios SxE y DooPlay → relé → Byse.
  { key: 'seriesbl', name: 'SeriesBL (subtitulado)', url: 'https://seriesbl.net', libre: true },
  // Buscador propio y visor que declara el audio («latino»/«subtitulado») y
  // publica un HLS por idioma; el resto de sus servidores son opacos.
  { key: 'fuegocine', name: 'FuegoCine', url: 'https://fuegocine.com', libre: true },
  // API REST propia; el visor declara la versión («sub»/«lat») y entrega un
  // HLS firmado de Vimeos.
  { key: 'pelisjuanita', name: 'PelisJuanita', url: 'https://pelisjuanita.org', libre: true },
  // Doramas con doblaje latino **y** subtitulado: la ficha enlaza capítulos
  // `/ver/<slug>-latino-episodio-N`, los botones `data-player` llevan a
  // `/reproductor?video=` y de ahí a un visor Byse/Mixdrop (sonda 24-11-2026).
  { key: 'doramasyt', name: 'DoramasYT (doramas)', url: 'https://www.doramasyt.com', libre: true },
  // Embeds directos por TMDb ID (`/e/movie/<id>` y `/e/tv/<id>/<S>/<E>`);
  // comparte el visor Vimeos con `subDub` y `default_subs`.
  { key: 'videoapi', name: 'VideoAPI', url: 'https://videoapi.la', libre: true },
  // Portugués brasileño: API por TMDB (`/api/watch-sources`) cuyo visor Byse
  // exige prueba de trabajo y entrega un sello AES-256-GCM. El CDN sirve el
  // maestro sin `Referer` y declara el audio en él (sondas 29-11-2026).
  { key: 'pomfy', name: 'Pomfy (dublado PT-BR)', url: 'https://pomfy.my', libre: true },
  // Enlaces aportados por la comunidad y aprobados por el bot (Supabase). No es
  // una web: se consulta por id de obra, y sirve tanto embeds como torrents P2P.
  // Solo entra al fan-out si el despliegue configura SUPABASE_URL y
  // SUPABASE_ANON_KEY; ver `lib/comunidad.js` y `supabase/comunidad.sql`.
  { key: 'comunidad', name: 'Comunidad', url: null, libre: true },
];
const PROVIDER_KEYS = PROVIDERS.map(({ key }) => key);
const PROVIDER_NAMES = Object.fromEntries(PROVIDERS.map(({ key, name }) => [key, name]));
// Proveedor solo de canales en vivo (tipo tv): no participa en el fan-out
// por título de películas/series, pero su nombre se usa al pintar el stream.
PROVIDER_NAMES.iptvorg = 'IPTV-org';
PROVIDER_NAMES.livelists = 'Listas en vivo';
const SEARCHERS = {
  fanpelis: searchFanpelis,
  spinflix: searchSpinFlix,
  cuevanas3: searchCuevanas3,
  allpeliculas: searchAllpeliculas,
  lamovie: searchLamovie,
  hackstore: searchHackstore,
  allcalidad: searchAllcalidad,
  movienerds: searchMovienerds,
  pelis182: searchPelis182,
  animeflv: searchAnimeFlv,
  animeav1: searchAnimeAv1,
  otakustv: searchOtakusTv,
  seriesbl: searchSeriesBl,
  fuegocine: searchFuegoCine,
  pelisjuanita: searchPelisJuanita,
  doramasyt: searchDoramasYt,
  videoapi: searchVideoApi,
  pomfy: searchPomfy,
  comunidad: searchComunidad,
};
const STREAM_TTL_SECONDS = 300;
const UNVERIFIED_TTL_SECONDS = 30;
const PAUSE_AFTER_FAILURES = 3;
const SIGNATURE_MARGIN_SECONDS = 30;
const providerHealth = new Map();
const PAUSED = { paused: true };

function parseStreamId(type, id) {
  let raw = String(id || '');
  try { raw = decodeURIComponent(raw); } catch (_) { /* invalid encoding */ }
  const match = /^(tt\d+|tmdb:(?:movie|tv|series):\d+|tmdb:\d+|tvmaze:\d+)(?::(\d+):(\d+))?$/.exec(raw);
  const season = type === 'series' && match && match[2] ? Number(match[2]) : null;
  const episode = type === 'series' && match && match[3] ? Number(match[3]) : null;
  return { raw, baseId: match ? match[1] : raw, season, episode };
}

function activeProviders(cfg) {
  const configured = config.streamProviders;
  let keys = configured ? PROVIDER_KEYS.filter((key) => configured.includes(key)) : PROVIDER_KEYS;
  // Una lista antigua que solo contiene fuentes retiradas vuelve al defecto.
  // STREAM_PROVIDERS=off y una selección personal vacía sí apagan las fuentes.
  if (configured?.length && !keys.length) keys = PROVIDER_KEYS;
  if (config.fanpelisEnabled === false) keys = keys.filter((key) => key !== 'fanpelis');
  // Sin Supabase la fuente no tiene nada que leer: fuera del fan-out, para no
  // gastar una llamada por título en devolver «no configurado».
  if (!comunidad.configured()) keys = keys.filter((key) => key !== 'comunidad');
  // La selección de fuentes del usuario. `filterVodHits` ya descartaba los hits
  // de fuentes no elegidas, pero el fan-out las consultaba todas igual: en el
  // Worker, donde el presupuesto de subpeticiones es lo que escasea, elegir dos
  // fuentes y pagar dieciséis era el gasto más evitable del camino.
  // `cfg.streams` se sigue aceptando: es el nombre antiguo de la misma lista.
  const wanted = cfg && Array.isArray(cfg.providers) ? cfg.providers
    : (cfg && Array.isArray(cfg.streams) ? cfg.streams : null);
  if (wanted) keys = keys.filter((key) => wanted.includes(key));
  return keys;
}

function isPaused(key, now = Date.now()) {
  const state = providerHealth.get(key);
  return Boolean(state && state.pausedUntil > now);
}
function pausedProviders() {
  return PROVIDER_KEYS.filter((key) => isPaused(key));
}
function recordProviderResult(key, error) {
  const cooldown = config.streamProviderCooldownSeconds || 0;
  const blocked = error?.challenge || [429, 521].includes(error?.status);
  const transient = blocked || error?.timeout || error?.status >= 500;
  if (!transient) {
    providerHealth.delete(key);
    return;
  }
  const state = providerHealth.get(key) || { failures: 0, pausedUntil: 0 };
  state.failures += 1;
  if (cooldown > 0 && (blocked || state.failures >= PAUSE_AFTER_FAILURES)) {
    state.pausedUntil = Date.now() + cooldown * 1000;
  }
  providerHealth.set(key, state);
}

function errorReport(error) {
  const status = error?.status;
  const reason = error?.challenge ? 'challenge' : error?.timeout ? 'timeout' : error?.requestLimit ? 'request-budget'
    : status === 401 || status === 403 ? 'access-denied' : status === 429 ? 'rate-limited'
      : status >= 500 ? 'upstream-error' : status >= 300 && status < 400 ? 'redirect'
        : status ? 'http-error' : 'fetch-or-parse-error';
  // No reenviar excepciones de JSON ni URLs firmadas de terceros al diagnóstico.
  return { ok: false, reason, ...(status ? { status } : {}), error: status ? `${reason} (HTTP ${status})` : reason };
}

function secondsBeforeExpiry(hits) {
  const now = Date.now();
  return hits.reduce((seconds, hit) => hit.expiresAt
    ? Math.min(seconds, Math.max(0, Math.floor((hit.expiresAt - now) / 1000) - SIGNATURE_MARGIN_SECONDS)) : seconds, Infinity);
}

async function resolveTitle(type, id) {
  const parsed = parseStreamId(type, id);
  const mediaType = type === 'series' ? 'series' : 'movie';
  let baseId = parsed.baseId;
  if (/^tmdb:\d+$/.test(baseId)) {
    baseId = `tmdb:${mediaType === 'series' ? 'tv' : 'movie'}:${baseId.split(':').pop()}`;
  }
  let title = '';
  let altTitle = null;
  let year = '';
  let imdbId = /^tt\d+$/.test(baseId) ? baseId : null;
  let tmdbId = null;
  let tmdbType = null;

  if (imdbId) {
    const found = await tmdb.findByImdbId(imdbId, config.tmdbLanguage, config.streamProviderTimeoutMs).catch(() => null);
    const item = found && (mediaType === 'movie' ? found.movie || found.tv : found.tv || found.movie);
    if (item) {
      title = item.title || item.name || item.original_title || item.original_name || '';
      altTitle = item.original_title || item.original_name || null;
      year = String(item.release_date || item.first_air_date || '').slice(0, 4);
      tmdbId = Number(item.id) || null;
      tmdbType = item === found.movie ? 'movie' : 'tv';
    }
    if (!title && mediaType === 'series') {
      const show = await tvmaze.showLookupByImdb(imdbId, config.streamProviderTimeoutMs).catch(() => null);
      if (show && show.name) {
        title = show.name;
        year = String(show.premiered || '').slice(0, 4);
      }
    }
    if (!title) {
      const meta = await cinemeta.lookup(mediaType, imdbId, config.streamProviderTimeoutMs);
      if (meta) {
        title = meta.name || '';
        year = String(meta.releaseInfo || meta.year || '').slice(0, 4);
      }
    }
  } else if (/^tmdb:(?:movie|tv|series):\d+$/.test(baseId)) {
    const parts = baseId.split(':');
    tmdbType = parts[1] === 'movie' ? 'movie' : 'tv';
    tmdbId = Number(parts[2]);
    // Las fichas /tv de TMDB, a diferencia de /movie, no incluyen imdb_id por defecto.
    const params = tmdbType === 'tv' ? { append_to_response: 'external_ids' } : {};
    const data = await tmdb.tmdbGet(`/${tmdbType}/${tmdbId}`, params, 24 * 3600, config.tmdbLanguage, config.streamProviderTimeoutMs).catch(() => null);
    if (data) {
      title = data.title || data.name || '';
      altTitle = data.original_title || data.original_name || null;
      year = String(data.release_date || data.first_air_date || '').slice(0, 4);
      const externalId = data.imdb_id || data.external_ids?.imdb_id;
      if (/^tt\d+$/.test(externalId || '')) imdbId = externalId;
    }
  } else if (/^tvmaze:\d+$/.test(baseId)) {
    const show = await tvmaze.showById(baseId.split(':').pop()).catch(() => null);
    if (show) {
      title = show.name || '';
      year = String(show.premiered || '').slice(0, 4);
      imdbId = show.externals && show.externals.imdb || null;
    }
  }
  if (!title) return null;
  if (altTitle === title) altTitle = null;
  return { title, altTitle, year, season: parsed.season, episode: parsed.episode, mediaType, imdbId, tmdbId, tmdbType };
}

function buildQuery(resolved, title = resolved.title) {
  const year = resolved.year ? ` ${resolved.year}` : '';
  if (resolved.mediaType === 'series' && resolved.season && resolved.episode) {
    return `${title} S${String(resolved.season).padStart(2, '0')}E${String(resolved.episode).padStart(2, '0')}`;
  }
  return `${title}${year}`;
}

/**
 * El addon ya no comprueba el medio: no descarga manifiestos HLS ni MP4 ni
 * sondea segmentos. Una URL que respeta el filtro local (`isDirectMedia`)
 * se publica tal cual, y el cliente decide si reproduce.
 *
 * Consecuencia práctica: una fuente rota se descubre al abrir el enlace, no
 * al pedir la lista. A cambio, cada búsqueda gasta menos peticiones (menos
 * cuota de Worker y menos latencia) y el addon no toca el CDN del proveedor.
 */

async function runProviders(keys, query, resolved, queryTitle, report, timeoutMs = config.streamProviderTimeoutMs, options = {}) {
  const { ignorePause = false, deadline = Infinity } = options;
  // Plan gratuito: como máximo `streamMaxConcurrent` fuentes a la vez y un
  // reloj compartido para toda la búsqueda. Las fuentes posteriores se marcan
  // como omitidas en vez de lanzarse contra un plazo ya agotado.
  const concurrent = Math.max(1, config.streamMaxConcurrent || 4);
  const settled = [];
  for (let index = 0; index < keys.length; index += concurrent) {
    const batch = keys.slice(index, index + concurrent);
    const pending = batch.map(async (key) => {
      if (!ignorePause && isPaused(key)) return PAUSED;
      const remaining = deadline === Infinity ? timeoutMs : Math.min(timeoutMs, deadline - Date.now());
      if (remaining <= 0) return { hits: [], reason: 'budget', skipped: true };
      return SEARCHERS[key](query, resolved, queryTitle, remaining);
    });
    settled.push(...await Promise.allSettled(pending));
  }
  const preferred = new Map();
  const titles = [resolved.title, resolved.altTitle].filter(Boolean);
  settled.forEach((result, index) => {
    const key = keys[index];
    if (result.status !== 'fulfilled') {
      recordProviderResult(key, result.reason);
      if (report) report[key] = errorReport(result.reason);
      return;
    }
    if (result.value === PAUSED) {
      if (report) report[key] = { ok: true, paused: true };
      return;
    }
    recordProviderResult(key, null);
    const response = Array.isArray(result.value) ? { hits: result.value } : result.value || {};
    if (response.skipped) {
      if (report) report[key] = { ok: true, skipped: response.skipped, reason: response.reason };
      return;
    }
    const accepted = new Set();
    for (const hit of response.hits || []) {
      if (!hit || !hit.url || !isDirectMedia(hit.url)) continue;
      if (hit.relevant === false || !hitMatches(hit, null) || !secondsBeforeExpiry([hit])) continue;
      accepted.add(hit.url);
      // La primera fuente que entrega una URL se queda con ella: ya no hay
      // «mejor comprobada» que desempate.
      if (!preferred.has(hit.url)) preferred.set(hit.url, { hit, key });
    }
    if (report) report[key] = {
      ok: true, raw: (response.hits || []).length, accepted: accepted.size, relevant: 0,
      ...(response.reason ? { reason: response.reason } : {}), ...(response.query ? { query: response.query } : {}),
    };
  });
  return [...preferred.values()].map(({ hit, key }) => {
    if (report) report[key].relevant += 1;
    return { ...hit, provider: hit.provider || key, titles };
  });
}

// Palabras que los proveedores pegan al título en su nombre sintético
// («Interestelar 2014 1080p WEB-DL Latino Fanpelis»). Se recortan para que la
// fila de Stremio muestre solo la obra.
const NAME_NOISE = /\s+(?:S\d{1,2}\s*E\d{1,2}|(?:19|20)\d{2}|\d{3,4}[pi]|WEB[- ]?DL|WEBRip|BluRay|BDRip|BRRip|HDRip|HDTV|REMUX|CAM|TS|HLS|MP4|Latino|Lat|Castellano|Subtitulado|Sub|Dual|Dublado|Legendado|Portugués|Pomfy|Pelis182|Fanpelis|SpinFlix|GnulaHD|PelisPlus|VideoApp|TubeOnLine|MirandoGratis|Gnula(?:One)?|Ultra|Gnula)\b[\s\S]*$/i;

/**
 * Nombre visible del stream: el título de la obra, no la calidad.
 *
 * Stremio muestra `name` como encabezado de la fuente. Antes decía «▶ 1080p»
 * y el título quedaba escondido en la descripción; ahora la fila dice
 * «Interestelar» y la calidad deja de ser lo único que se ve.
 */
function streamName(hit) {
  const titles = (Array.isArray(hit.titles) ? hit.titles : [])
    .map((value) => (typeof value === 'string' ? value.trim() : ''))
    .filter(Boolean);
  // `titles[0]` es el título resuelto de la obra: se publica tal cual. No se
  // recorta nada aquí, porque un año puede ser parte del título
  // («Wonder Woman 1984», «1917»).
  if (titles[0]) return titles[0].replace(/\s+/g, ' ');
  // Solo el nombre sintético del proveedor («El Origen 2010 720p Castellano»)
  // se recorta hasta la obra.
  const synthetic = String(hit.title || '').replace(/\s+/g, ' ').trim();
  if (!synthetic) return 'Stream';
  return synthetic.replace(NAME_NOISE, '').trim() || synthetic;
}

function toDirectStream(hit, cfg, index = 0, total = 1) {
  const badges = badgeLine(hit.title, hit.titles, cfg && cfg.badges);
  const audio = hit.audioLabel || '';
  const format = resolutionToken(hit.resolution, hit.quality) || hit.quality || (/\.mp4(?:$|[?#])/i.test(hit.url) ? 'MP4' : 'HLS');
  // En series el nombre es el de la serie, así que el capítulo tiene que verse
  // en la descripción: «T1E2».
  const episode = /\bS(\d{1,2})\s*E(\d{1,3})\b/i.exec(String(hit.title || ''));
  const ep = episode ? `T${Number(episode[1])}E${Number(episode[2])}` : '';
  // Descripción: capítulo y audio; debajo, los distintivos de calidad (o el
  // formato si el usuario apagó los distintivos). Auriculares para doblaje;
  // lápiz para subtítulos: el audio es el original.
  // El proveedor NO se muestra (petición del usuario): la fila habla de la
  // señal, no de quién la sirve.
  const audioLine = audio && audio !== 'En vivo'
    ? `${/subtitulad|\bsubs?\b/i.test(audio) ? '📝' : '🎧'} ${audio}` : '';
  // Canal en vivo: la tarjeta ya nombra el canal; la fila distingue señales.
  if (hit.channelKey) {
    const option = hit.option > 1 ? `Opción ${hit.option}` : '';
    // «Sin verificar» = nada comprobado. «Playlist comprobada» = el panel
    // respondió con un manifiesto HLS, pero el segmento no se pudo verificar.
    const warning = hit.verified === false
      ? (hit.playlistOk ? '🟡 Playlist comprobada' : '⚠️ Sin verificar')
      : '';
    const headline = ['🔴 En vivo', option, audioLine, warning].filter(Boolean).join(' · ');
    return {
      name: String(hit.channelName || streamName(hit)).replace(/\s+/g, ' '),
      title: [headline, badges || format].filter(Boolean).join('\n'),
      url: hit.url,
      ...(Array.isArray(hit.subtitles) && hit.subtitles.length ? { subtitles: hit.subtitles } : {}),
      behaviorHints: behaviorHintsOf(hit),
    };
  }
  const headline = [ep, audioLine || '🎧 Audio no indicado'].filter(Boolean).join(' · ');
  const details = [badges || format, badges && /^(?:HLS|MP4)$/i.test(String(hit.quality || '')) ? hit.quality.toUpperCase() : '',
    Array.isArray(hit.subtitles) && hit.subtitles.length ? '💬 Subtítulos' : '',
    total > 1 ? `Opción ${index + 1}` : ''].filter(Boolean).join(' · ');
  return {
    name: streamName(hit),
    title: [headline, details].filter(Boolean).join('\n'),
    url: hit.url,
    ...(Array.isArray(hit.subtitles) && hit.subtitles.length ? { subtitles: hit.subtitles } : {}),
    behaviorHints: behaviorHintsOf(hit),
  };
}

function behaviorHintsOf(hit) {
  return {
    notWebReady: true,
    // Un objeto vacío también solicita el proxy sin inventar cabeceras.
    // Solo se envía Origin/Referer cuando el adaptador conoce el visor.
    proxyHeaders: { request: (() => {
      const headers = hit.playbackOrigin
        ? { Origin: hit.playbackOrigin, Referer: `${hit.playbackOrigin}/` } : {};
      // Canales en vivo cuya lista declara #EXTVLCOPT:http-user-agent.
      if (hit.userAgent) headers['User-Agent'] = hit.userAgent;
      return headers;
    })() },
    bingeGroup: hit.channelKey
      ? `catalogos-plus-canal-${hit.channelKey}`
      : `catalogos-plus-${hit.provider || 'direct'}-${hit.quality || 'hls'}`,
  };
}
function toStream(hit, cfg) { return hit && hit.url ? toDirectStream(hit, cfg) : null; }

// Orden de la lista de streams: mejor calidad primero; a igualdad, audio
// latino → castellano → dual → subtitulado → resto. Estable dentro de cada
// grupo, así la diversidad de fuentes no se pierde.
const AUDIO_ORDER = [/latino|\blat\b|doblad(?!o)/i, /castellan|español/i, /dual|multi/i, /subtitulad|\bsubs?\b/i, /dublado|portugu[ée]s|\bpt\b/i];
function audioRankOf(hit) {
  const audio = String(hit.audioLabel || '');
  const index = AUDIO_ORDER.findIndex((re) => re.test(audio));
  return index < 0 ? AUDIO_ORDER.length : index;
}
function qualityRankOf(hit) {
  const token = resolutionToken(hit.resolution, hit.quality, hit.title);
  return token ? parseInt(token, 10) : 0;
}
const byQualityThenAudio = (a, b) => qualityRankOf(b) - qualityRankOf(a) || audioRankOf(a) - audioRankOf(b);

async function collectProviders(keys, resolved, options) {
  const report = {};
  const deadline = Date.now() + config.streamRequestBudgetMs;
  const budgeted = { ...options, deadline };
  let hits = await runProviders(keys, buildQuery(resolved), resolved, resolved.title, report, undefined, budgeted);
  if (!hits.length && resolved.altTitle && Date.now() < deadline) {
    const retry = keys.filter((key) => report[key]?.ok && !report[key].paused && !report[key].skipped);
    const alternative = {};
    hits = await runProviders(retry, buildQuery(resolved, resolved.altTitle), resolved, resolved.altTitle,
      alternative, config.streamFallbackTimeoutMs, budgeted);
    for (const [key, detail] of Object.entries(alternative)) if (!detail.skipped) report[key] = detail;
  }
  return { hits, report };
}

async function loadPool(cacheKey, keys, resolved) {
  const { hits, report } = await collectProviders(keys, resolved);
  const partial = Object.values(report).some((entry) => !entry.ok);
  const loaded = { hits, partial, paused: Object.values(report).some((entry) => entry.paused) };
  if (hits.length) {
    // Las fuentes con error se reintentan pronto, pero no fuerzan a repetir
    // todo el fan-out en cada petición de un título que sí dio resultados.
    const remaining = secondsBeforeExpiry(hits);
    const ttl = Math.min(STREAM_TTL_SECONDS, partial ? UNVERIFIED_TTL_SECONDS : Infinity,
      loaded.paused ? config.streamProviderCooldownSeconds || 60 : Infinity, remaining);
    const staleSeconds = partial || loaded.paused ? 0 : Math.min(config.streamStaleSeconds || 0, remaining - ttl);
    if (ttl > 0) cache.set(cacheKey, loaded, ttl, { staleSeconds });
  }
  return loaded;
}

async function searchStreams(type, id, cfg, status = {}, runtime = {}) {
  if (type === 'tv') return searchChannelStreams(id, status, runtime);
  const keys = activeProviders(cfg);
  if (!keys.length) return [];
  const resolved = await resolveTitle(type, id);
  if (!resolved) { status.partial = true; return []; }
  const cacheKey = `direct-streams:${keys.join(',')}:${type}:${decodeURIComponent(String(id || ''))}`;
  let loaded = cache.get(cacheKey);
  if (loaded === undefined) {
    const stale = cache.getStale(cacheKey);
    const refresh = cache.coalesce(cacheKey, () => loadPool(cacheKey, keys, resolved));
    if (stale !== undefined) {
      loaded = stale;
      status.stale = true;
      const promise = refresh.catch(() => {});
      if (runtime && typeof runtime.waitUntil === 'function') runtime.waitUntil(promise);
    } else loaded = await refresh;
  }
  if (loaded.partial) status.partial = true;
  if (loaded.paused) status.paused = true;
  // Sin sondeos no hay orden que dar por «comprobado»: se respeta el orden de
  // las fuentes y los enlaces con vencimiento conocido se retiran antes de
  // tiempo (secondsBeforeExpiry) para que el cliente no reciba una firma seca.
  const available = loaded.hits.filter((hit) => secondsBeforeExpiry([hit]) > 0)
    .sort(byQualityThenAudio)
    .slice(0, config.streamMaxResults || 30);
  status.maxAge = secondsBeforeExpiry(available);
  return available.map((hit, index) => toDirectStream(hit, cfg, index, available.length));
}

/**
 * Streams de un canal de deportes (id `rlch:<clave>`). Las señales en vivo
 * rotan: se cachean 4 minutos como mucho, y una respuesta vacía solo 1.
 */
async function searchChannelStreams(id, status = {}, runtime = {}) {
  const channel = channelById(id) || liveChannels.liveChannelById(id);
  if (!channel) return [];
  const isLive = Boolean(liveChannels.liveChannelById(id));
  const cacheKey = `direct-channel:v1:${isLive ? `lv-${channel.category}-${channel.slug}` : channel.key}`;
  let loaded = cache.get(cacheKey);
  if (loaded === undefined) {
    const stale = cache.getStale(cacheKey);
    const refresh = cache.coalesce(cacheKey, async () => {
      let hits = isLive
        ? await liveChannels.resolveLiveChannel(channel)
        : await iptvOrg.resolveChannel(channel);
      if (!isLive && channel.match) {
        // La lista viva puede traer más señales del mismo canal (Opc.2/3…).
        const extra = await liveChannels.resolveByMatch(channel.match, channel.key);
        const seen = new Set(hits.map((h) => h.url.split('?')[0]));
        hits = hits.concat(extra.filter((h) => !seen.has(h.url.split('?')[0]))).slice(0, 8);
      }
      return { hits };
    });
    if (stale !== undefined) {
      loaded = stale;
      status.stale = true;
      const promise = refresh.then((fresh) => {
        cache.set(cacheKey, fresh, fresh.hits.length ? 240 : 60);
      }).catch(() => {});
      if (runtime && typeof runtime.waitUntil === 'function') runtime.waitUntil(promise);
    } else {
      loaded = await refresh;
      cache.set(cacheKey, loaded, loaded.hits.length ? 240 : 60);
    }
  }
  status.maxAge = loaded.hits.length ? 240 : 60;
  return loaded.hits.slice(0, 8).map((hit) => toDirectStream(hit, null));
}

async function diagnose(type, id, cfg) {
  if (type === 'tv') {
    const channel = channelById(id);
    if (!channel) return { ok: false, stage: 'channel', type, id: String(id || ''), providers: ['iptvorg'] };
    const hits = await iptvOrg.resolveChannel(channel);
    return { ok: hits.length > 0, stage: 'channel', type, id: String(id || ''), resolved: { title: channel.name },
      providers: { iptvorg: { ok: hits.length > 0, raw: hits.length, accepted: hits.length } }, totalStreams: hits.length };
  }
  const keys = activeProviders(cfg);
  if (!keys.length) return { ok: false, stage: 'providers', providers: [], totalStreams: 0 };
  const resolved = await resolveTitle(type, id);
  if (!resolved) return { ok: false, stage: 'resolveTitle', type, id: String(id || ''), providers: keys };
  const { hits, report: providers } = await collectProviders(keys, resolved, { ignorePause: true });
  return { ok: hits.length > 0, stage: 'search', type, id: String(id || ''), resolved, query: buildQuery(resolved), providers,
    pausedProviders: pausedProviders(), totalStreams: hits.length, mediaProbed: false };
}

module.exports = {
  PROVIDERS, PROVIDER_KEYS, PROVIDER_NAMES, SEARCHERS,
  activeProviders, pausedProviders, searchStreams, diagnose, resolveTitle,
  parseStreamId, buildQuery, runProviders, toStream, toDirectStream, searchChannelStreams,
};
