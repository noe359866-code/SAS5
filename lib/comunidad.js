'use strict';

/**
 * Aportes de la comunidad (Supabase · `supabase/comunidad.sql`).
 *
 * Lee los enlaces aportados por usuarios que el bot dio por buenos y los
 * convierte en hits del fan-out, igual que cualquier web del registro:
 *
 *   - **torrent** → hit P2P (`infoHash` + trackers). Cero peticiones extra: el
 *     addon ya sabe emitir `infoHash` de 40 hexadecimales con `sources` de
 *     prefijo `tracker:`, y eso sale como stream P2P.
 *   - **embed** → si la URL ya es medio directo (`.m3u8`/`.mp4`) se publica tal
 *     cual; si no, se abre con `lib/extractors.js`. Tienen extractor dedicado
 *     Byse, Mixdrop, Mp4upload, Ok.ru, Streamtape y Videohel; del resto se
 *     encarga `extractGeneric()`, que busca el medio en el HTML del visor.
 *
 * Solo se lee, y con la clave `anon`: el RLS de la tabla limita la lectura a
 * `status = 'approved' and is_working = true`. Escribir no se puede desde aquí
 * — los aportes entran por `submit_link()` y las verificaciones por
 * `record_check()`, las dos en la base de datos.
 *
 * Presupuesto del Worker: una petición para las filas y, como mucho,
 * `MAX_EXTRACT` aperturas de embed. Los torrents y el medio directo no gastan
 * nada, así que van primero.
 */
const config = require('./config');
const requestScope = require('./requestScope');
const { isDirectMedia } = require('./directMedia');
const { extractEmbed, extractGeneric, extractorFor } = require('./extractors');

const IMDB_RE = /^tt\d+$/i;

/** Filas que se piden a PostgREST por título. */
const MAX_ROWS = 40;
/** Cuántos embeds se abren como mucho: cada uno gasta 2-4 subpeticiones. */
const MAX_EXTRACT = 3;
/** El addon solo usa los 12 primeros trackers (mismo tope que la base). */
const MAX_TRACKERS = 12;
/** Columnas que hacen falta; pedir `*` traería el historial de moderación. */
const SELECT = [
  'id', 'link_kind', 'scope', 'season', 'episode',
  'host_code', 'embed_url', 'info_hash', 'trackers',
  'quality', 'language', 'server_label',
].join(',');

/** ¿Está configurado el origen de la comunidad? */
function configured() {
  return Boolean(config.supabaseUrl && config.supabaseAnonKey);
}

/**
 * ¿Participa en el fan-out de `spinoffAddon`?
 *
 * `configured()` solo mira las claves. Aquí además se respeta la selección de
 * fuentes del usuario: si en `/configure` desactivó la comunidad, no se gasta la
 * petición a PostgREST para acabar tirando los hits en `filterVodHits`.
 * `cfg.providers === null` significa «todas», que es el valor por defecto.
 */
function enabledFor(cfg) {
  if (!configured()) return false;
  if (cfg && Array.isArray(cfg.providers)) return cfg.providers.includes('comunidad');
  return true;
}

/**
 * ¿Conviene consultar la base para esta obra?
 *
 * Es el criterio que usa el fan-out de `spinoffAddon`: además de que la fuente
 * esté encendida, hace falta una identidad, porque la consulta va por
 * `imdb_id`/`tmdb_id` y no por título. Sin id no hay nada que preguntar y se
 * ahorra la petición.
 */
function shouldQuery(resolved, cfg) {
  if (!enabledFor(cfg)) return false;
  if (!resolved || typeof resolved !== 'object') return false;
  if (typeof resolved.imdbId === 'string' && IMDB_RE.test(resolved.imdbId.trim())) return true;
  const tmdbId = Number(resolved.tmdbId);
  return Number.isSafeInteger(tmdbId) && tmdbId > 0;
}

/**
 * Grupos del filtro `or=` de PostgREST.
 *
 * Un aporte puede tener tres alcances y el addon pide los tres a la vez, porque
 * un pack de temporada o de serie completa también sirve para el episodio
 * concreto que se está buscando:
 *
 *   episode → temporada y número exactos
 *   season  → pack de la temporada (sin número)
 *   title   → la obra entera (una película, o una serie completa)
 *
 * Se busca por IMDb y por TMDB cuando se conocen los dos.
 */
function identityGroups(resolved) {
  const ids = [];
  const rawImdb = typeof resolved.imdbId === 'string' ? resolved.imdbId.trim() : '';
  if (rawImdb && IMDB_RE.test(rawImdb)) ids.push(['imdb_id', rawImdb.toLowerCase()]);
  const tmdbId = Number(resolved.tmdbId);
  if (Number.isSafeInteger(tmdbId) && tmdbId > 0) ids.push(['tmdb_id', String(tmdbId)]);
  if (!ids.length) return [];

  const series = resolved.mediaType !== 'movie';
  const season = Number(resolved.season);
  const episode = Number(resolved.episode);
  const groups = [];

  for (const [column, value] of ids) {
    if (!series) {
      groups.push(`and(media_type.eq.movie,scope.eq.title,${column}.eq.${value})`);
      continue;
    }
    if (season > 0 && episode > 0) {
      groups.push(`and(media_type.eq.series,scope.eq.episode,${column}.eq.${value},season.eq.${season},episode.eq.${episode})`);
    }
    if (season > 0) {
      groups.push(`and(media_type.eq.series,scope.eq.season,${column}.eq.${value},season.eq.${season})`);
    }
    groups.push(`and(media_type.eq.series,scope.eq.title,${column}.eq.${value})`);
  }
  return groups;
}

/** URL de PostgREST para un título. `null` si no hay identidad que buscar. */
function buildQuery(resolved) {
  const groups = identityGroups(resolved);
  if (!groups.length) return null;
  const base = String(config.supabaseUrl || '').replace(/\/+$/, '');
  const params = new URLSearchParams({
    select: SELECT,
    is_working: 'eq.true',
    status: 'eq.approved',
    or: `(${groups.join(',')})`,
    limit: String(MAX_ROWS),
  });
  return `${base}/rest/v1/video_host_links?${params.toString()}`;
}

/**
 * Prioridad de una fila: lo que no cuesta ninguna petición va primero, y dentro
 * de los embeds, el alcance más exacto. Así el presupuesto del Worker se gasta
 * en lo que tiene más probabilidades de servir.
 */
const SCOPE_RANK = { episode: 0, season: 1, title: 2 };

function rowRank(row) {
  const scope = SCOPE_RANK[row.scope] ?? 3;
  if (row.link_kind === 'torrent') return scope;
  if (row.embed_url && isDirectMedia(row.embed_url)) return 10 + scope;
  const kind = row.embed_url ? extractorFor(row.embed_url) : null;
  if (kind && kind !== 'opaque') return 20 + scope;
  if (kind === 'opaque') return 40 + scope;
  // Anfitrión sin extractor dedicado: se intenta antes que los opacos con el escáner
  // genérico, que es más costoso que un extractor dedicado.
  return 30 + scope;
}

/** Etiqueta de audio tal como la guarda el donante; vacío = sin verificar. */
function audioOf(row) {
  const raw = String(row.language || '').trim();
  return raw || null;
}

function labelOf(row, resolved) {
  const ep = resolved.mediaType !== 'movie' && Number(resolved.season) > 0
    ? ` S${String(resolved.season).padStart(2, '0')}${Number(resolved.episode) > 0 ? `E${String(resolved.episode).padStart(2, '0')}` : ''}`
    : '';
  const scopeNote = row.scope === 'season' ? ' · pack de temporada'
    : row.scope === 'title' && resolved.mediaType !== 'movie' ? ' · pack completo'
      : '';
  const host = row.link_kind === 'torrent' ? 'P2P' : (row.server_label || row.host_code || 'Comunidad');
  return `${resolved.title || 'Comunidad'}${ep} · ${host}${scopeNote}`;
}

/** Hit P2P a partir de una fila de torrent. */
function torrentHit(row, resolved) {
  const infoHash = String(row.info_hash || '').toLowerCase();
  if (!/^[a-f0-9]{40}$/.test(infoHash)) return null;
  const trackers = Array.isArray(row.trackers) ? row.trackers : [];
  const sources = trackers
    .filter((tracker) => typeof tracker === 'string' && tracker.trim())
    .slice(0, MAX_TRACKERS)
    .map((tracker) => `tracker:${tracker.trim()}`);
  return {
    provider: 'comunidad',
    title: labelOf(row, resolved),
    name: 'Comunidad P2P',
    infoHash,
    ...(sources.length ? { sources } : {}),
    ...(row.quality ? { quality: row.quality } : {}),
    ...(audioOf(row) ? { audioLabel: audioOf(row) } : {}),
  };
}

/**
 * Hit de un embed que ya es medio directo. No gasta ninguna petición: el donante
 * aportó el `.m3u8` o el `.mp4` en vez de la página del visor.
 *
 * La calidad que declara el donante manda: Stremio distingue los enlaces por
 * ella, y el formato (MP4/HLS) se sigue deduciendo de la URL para el pill.
 * «No lo sé» (`row.quality` vacía) cae al formato, como antes.
 */
function directHit(row, resolved) {
  return {
    provider: 'comunidad',
    playbackOrigin: (() => { try { return new URL(row.embed_url).origin; } catch { return 'https://comunidad.local'; } })(),
    title: labelOf(row, resolved),
    url: row.embed_url,
    quality: row.quality || (/\.mp4(?:$|[?#])/i.test(row.embed_url) ? 'MP4' : 'HLS'),
    resolution: null,
    ...(audioOf(row) ? { audioLabel: audioOf(row) } : {}),
  };
}

/** Abre un embed con el extractor que le corresponda. */
async function extractedHits(row, resolved, timeoutMs) {
  let extracted = await extractEmbed(row.embed_url, { provider: 'comunidad', timeoutMs });
  // Sin extractor dedicado —Filemoon, Doodstream, Firestream y el resto de los
  // anfitriones 'generic'— se intenta con el escáner genérico de HTML. Una
  // petición más, y solo cuando la dedicada dijo «no conozco este visor»: si
  // respondió 403 o dio un medio, no tiene sentido insistir.
  if (!extracted.ok && extracted.reason === 'unsupported-host') {
    extracted = await extractGeneric(row.embed_url, { timeoutMs });
  }
  if (!extracted.ok || !Array.isArray(extracted.sources)) return [];
  const origin = (() => { try { return new URL(row.embed_url).origin; } catch { return 'https://comunidad.local'; } })();
  // El audio lo declara el donante; si no, lo que diga el visor. Sin ninguno de
  // los dos no se inventa: el hit sale sin `audioLabel`, que es como el resto
  // del addon marca «Latino (sin verificar)».
  const audio = audioOf(row) || extracted.audioLabel || null;
  const hits = [];
  for (const source of extracted.sources) {
    if (!source || typeof source.url !== 'string' || !/^https:\/\//.test(source.url)) continue;
    hits.push({
      provider: 'comunidad',
      playbackOrigin: origin,
      title: labelOf(row, resolved),
      url: source.url,
      // La calidad del donante manda sobre el formato: si dijo «1080p», la fila
      // dice 1080p; el formato se sigue viendo en el pill (MP4/HLS).
      quality: row.quality || (source.kind === 'mp4' ? 'MP4' : 'HLS'),
      resolution: source.label || null,
      ...(audio ? { audioLabel: audio } : {}),
      ...(extracted.subtitles?.length ? { subtitles: extracted.subtitles } : {}),
      ...(extracted.expiresAt ? { expiresAt: extracted.expiresAt } : {}),
    });
  }
  return hits;
}

/**
 * Buscador con el contrato del registro: devuelve `{ hits }` o `{ skipped }` /
 * `{ hits: [], reason }`. Nunca lanza por un fallo de la base o de un visor.
 */
async function searchComunidad(_query, resolved, queryTitle, timeoutMs = config.streamProviderTimeoutMs) {
  if (!configured()) return { skipped: 'not-configured' };
  if (!resolved) return { skipped: 'identity-required' };
  // El fan-out ya prueba el título alternativo con las webs; aquí la identidad
  // es un id, así que repetir la búsqueda no aportaría nada.
  if (queryTitle && resolved.title && queryTitle !== resolved.title) {
    return { skipped: 'alternative-already-checked' };
  }
  if (resolved.mediaType !== 'movie'
    && !(Number(resolved.season) > 0 && Number(resolved.episode) > 0)) {
    // Sin episodio concreto solo se puede servir un pack completo; se deja pasar
    // para no publicar una temporada entera cuando se pidió un capítulo.
    return { skipped: 'episode-required' };
  }

  const url = buildQuery(resolved);
  if (!url) return { skipped: 'identity-required' };
  const deadline = Date.now() + Math.max(1000, timeoutMs);

  let rows;
  try {
    requestScope.countSubrequest();
    const response = await fetch(url, {
      headers: {
        apikey: config.supabaseAnonKey,
        Authorization: `Bearer ${config.supabaseAnonKey}`,
        Accept: 'application/json',
      },
      signal: AbortSignal.timeout(Math.max(1000, timeoutMs)),
    });
    if (!response.ok) {
      return { hits: [], reason: response.status === 404 ? 'no-rows' : `http-${response.status}` };
    }
    rows = await response.json();
  } catch (err) {
    if (err?.requestLimit) return { hits: [], reason: 'budget-exhausted' };
    return { hits: [], reason: err?.name === 'TimeoutError' ? 'timeout' : 'fetch-error' };
  }

  if (!Array.isArray(rows) || !rows.length) return { hits: [], reason: 'no-rows' };
  rows.sort((a, b) => rowRank(a) - rowRank(b));

  const hits = [];
  let extractions = 0;
  for (const row of rows) {
    if (!row) continue;
    if (row.link_kind === 'torrent') {
      const hit = torrentHit(row, resolved);
      if (hit) hits.push(hit);
      continue;
    }
    if (typeof row.embed_url !== 'string' || !/^https?:\/\//.test(row.embed_url)) continue;
    if (isDirectMedia(row.embed_url)) {
      hits.push(directHit(row, resolved));
      continue;
    }
    if (extractorFor(row.embed_url) === 'opaque') continue;
    const remaining = deadline - Date.now();
    if (extractions >= MAX_EXTRACT || remaining <= 250) continue;
    extractions += 1;
    const extracted = await extractedHits(row, resolved, Math.min(timeoutMs, remaining)).catch(() => []);
    hits.push(...extracted);
  }

  if (hits.length) return { hits };
  return { hits: [], reason: extractions ? 'no-extractable-embed' : 'no-playable-link' };
}

module.exports = {
  MAX_ROWS,
  MAX_EXTRACT,
  configured,
  enabledFor,
  shouldQuery,
  identityGroups,
  buildQuery,
  rowRank,
  torrentHit,
  directHit,
  searchComunidad,
};
