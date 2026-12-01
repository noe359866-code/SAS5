'use strict';

/**
 * Aportes: la ruta `/aportar` de punta a punta (formulario + envío).
 *
 * El navegador POSTea al addon y es el addon quien llama a `submit_link()` con
 * la clave `anon`, así que la clave no se expone. Además valida antes de gastar
 * la petición: las reglas son las mismas que las de la base de datos
 * (`supabase/comunidad.sql`), que sigue siendo la autoridad —aquí solo se
 * rechaza pronto lo que la base rechazaría igual.
 *
 * Todo lo que entra nace `status = 'pending'`: esta ruta nunca aprueba nada.
 */
const config = require('./config');
const comunidad = require('./comunidad');
const pruneDispatch = require('./pruneDispatch');
const { renderAportarPage, LANGUAGE_OPTIONS, QUALITY_OPTIONS } = require('./aportarPage');

/** Anfitriones de respaldo, copiados del seed de `supabase/comunidad.sql`.
 *  `test/aportar.test.js` compara esta lista con el seed, así que no puede
 *  divergir en silencio: si cambia la base, cambia aquí y falla el test. */
const HOSTS_FALLBACK = [
  { code: 'byse', name: 'Byse', baseUrl: null, mode: 'dedicated' },
  { code: 'mixdrop', name: 'Mixdrop', baseUrl: 'https://mixdrop.co', mode: 'dedicated' },
  { code: 'mp4upload', name: 'Mp4upload', baseUrl: 'https://mp4upload.com', mode: 'dedicated' },
  { code: 'okru', name: 'Ok.ru', baseUrl: 'https://ok.ru', mode: 'dedicated' },
  { code: 'streamtape', name: 'Streamtape', baseUrl: 'https://streamtape.com', mode: 'dedicated' },
  { code: 'videohel', name: 'Videohel', baseUrl: null, mode: 'dedicated' },
  { code: 'vidhide', name: 'VidHide', baseUrl: null, mode: 'dedicated' },
  { code: 'vidhidepro', name: 'VidHide Pro', baseUrl: null, mode: 'dedicated' },
  { code: 'filelions', name: 'FileLions', baseUrl: null, mode: 'dedicated' },
  { code: 'filemoon', name: 'Filemoon', baseUrl: 'https://filemoon.sx', mode: 'generic' },
  { code: 'vihidrive', name: 'Vihidrive', baseUrl: 'https://vihidrive.cc', mode: 'generic' },
  { code: 'vimeos', name: 'Vimeos', baseUrl: 'https://vimeos.net', mode: 'generic' },
  { code: 'videasy', name: 'Videasy', baseUrl: 'https://videasy.net', mode: 'generic' },
  { code: 'doodstream', name: 'Doodstream', baseUrl: null, mode: 'generic' },
  { code: 'uqload', name: 'Uqload', baseUrl: null, mode: 'generic' },
  { code: 'yourupload', name: 'YourUpload', baseUrl: null, mode: 'generic' },
  { code: 'dropload', name: 'Dropload', baseUrl: null, mode: 'generic' },
  { code: 'netu', name: 'Netu', baseUrl: null, mode: 'generic' },
  { code: 'dhcplay', name: 'DHC Play', baseUrl: null, mode: 'generic' },
  { code: 'dsvplay', name: 'DSVPlay', baseUrl: null, mode: 'generic' },
  { code: 'luluvid', name: 'Luluvid', baseUrl: null, mode: 'generic' },
  { code: 'upnshare', name: 'UPNShare', baseUrl: null, mode: 'generic' },
  { code: 'embed69', name: 'Embed69', baseUrl: null, mode: 'generic' },
  { code: 'firestream', name: 'Firestream', baseUrl: null, mode: 'generic' },
  // Los cinco medidos como no extraíbles (`.probe/opacos.md`): Streamwish, HgLink
  // y HgCloud son un shell de 819 B con su main.js; Voe cifra el medio y solo
  // publica un clip de relleno; PowVideo responde con un reto de Cloudflare.
  { code: 'streamwish', name: 'Streamwish', baseUrl: null, mode: 'none' },
  { code: 'voe', name: 'Voe', baseUrl: null, mode: 'none' },
  { code: 'powvideo', name: 'PowVideo', baseUrl: null, mode: 'none' },
  { code: 'hglink', name: 'HgLink', baseUrl: null, mode: 'none' },
  { code: 'hgcloud', name: 'HgCloud', baseUrl: null, mode: 'none' },
];

/** Qué puede hacer el addon con un visor de cada anfitrión. */
const MODES = ['dedicated', 'generic', 'none'];

/**
 * Modos que se ofrecen para aportar: los que el addon puede abrir.
 *
 * `none` está medido como no extraíble (`.probe/opacos.md`): PowVideo responde
 * con un reto de Cloudflare, Voe cifra el medio y solo publica un clip de
 * relleno, y Streamwish/HgLink/HgCloud son un shell JS de 819 B. Ofrecerlos en
 * el selector solo genera aportes que el verificador rechaza, así que se
 * descartan: no salen en el desplegable y un POST que los nombre se rechaza
 * antes de gastar la petición a la base. Las filas se conservan en
 * `video_hosts` (inactivas) para documentar la medida y para que los enlaces
 * directos ya aprobados sigan leyendo su `host_code`.
 */
const USABLE_MODES = ['dedicated', 'generic'];

/** ¿Se puede aportar con este anfitrión? Solo `dedicated` y `generic`. */
function isUsableHost(host) {
  return Boolean(host) && USABLE_MODES.includes(host.mode);
}

/** Filtra una lista a los anfitriones ofrecibles (sin los descartados). */
function usableHosts(hosts) {
  return (Array.isArray(hosts) ? hosts : []).filter(isUsableHost);
}

/**
 * Anfitrión descartado nombrado por un aporte, o `null`.
 *
 * Se busca en la lista de respaldo, que trae los cinco medidos como `none`.
 * Un anfitrión nuevo con `none` que aún no esté ahí lo rechaza la base con
 * `no-extractor` (o `unknown-host` si ya se desactivó), así que no hace falta
 * preguntar a la base para el caso conocido.
 */
function discardedHost(input) {
  const code = String(input?.hostCode || '').trim().toLowerCase();
  if (!code) return null;
  const known = HOSTS_FALLBACK.find((host) => host.code === code);
  return known && known.mode === 'none' ? known : null;
}

/** Mensaje de `host-discarded`, con el anfitrión a la vista. */
function discardedMessage(host) {
  const name = host?.name || host?.code || 'Ese anfitrión';
  return `El anfitrión ${name} está descartado: el addon no puede abrir su visor (medido como no extraíble). Elige uno de los recomendados de la lista.`;
}

/** La lista de anfitriones se cachea: cambia poco y se lee en cada visita. */
const HOSTS_TTL_MS = 10 * 60 * 1000;
let hostsCache = { at: 0, hosts: null };
// De dónde salió la última lista: 'db' o 'fallback'. Se informa en la página
// porque una lista de respaldo disimula una base desactualizada: pinta 29
// anfitriones con aspecto de estar bien mientras la tabla tiene 10, y el donante
// se come un `unknown-host` sin entender de dónde sale. El fallo no debe ser
// silencioso.
let lastHostsSource = null;

/** Límite propio por IP. El de verdad está en la base (10 aportes/hora por
 *  alias); este solo evita que un solo cliente sature la ruta. En el Worker es
 *  por instancia, así que es orientativo y se dice como tal. */
const RATE_WINDOW_MS = 10 * 60 * 1000;
const RATE_MAX = 6;
const RATE_BUCKETS = 500;
const rateHits = new Map();

/** Errores de `submit_link()` traducidos. Los que no están aquí se muestran con
 *  un mensaje genérico: el código siempre va, para poder diagnosticar. */
const MESSAGES = {
  'bad-handle': 'El alias no vale: entre 2 y 32 caracteres, solo letras, números, punto, guion y guion bajo.',
  'blocked': 'Este alias tiene los aportes bloqueados.',
  'rate-limited': 'Demasiados aportes seguidos con ese alias. Espera un poco y vuelve a intentarlo.',
  'identity-required': 'Hace falta la obra: pega su enlace de IMDb o TMDB, o escribe el id (tt0133093).',
  'bad-media-type': 'El tipo de obra no es válido: película o serie.',
  'bad-scope': 'Elige qué cubre el enlace: un episodio, la temporada o la obra completa.',
  'episode-required': 'Para un episodio concreto hacen falta la temporada y el número.',
  'season-required': 'Para un pack de temporada hace falta decir qué temporada es.',
  'bad-link-kind': 'El tipo de aporte no es válido: enlace de una web o torrent.',
  'bad-hash': 'El info_hash son 40 caracteres hexadecimales. Está en el magnet, detrás de btih:.',
  'too-many-trackers': 'Demasiados trackers: 12 como máximo.',
  'embed-required': 'Un enlace de una web necesita el anfitrión y su URL.',
  'bad-url': 'La URL tiene que empezar por http:// o https://.',
  'unknown-host': 'Ese anfitrión no está en la lista. Elige uno de los que aparecen.',
  'host-discarded': 'Ese anfitrión está descartado: el addon no puede abrir su visor. Elige uno de los recomendados.',
  'no-extractor': 'De ese anfitrión el addon no sabe abrir el visor: pega directamente el .m3u8 o el .mp4.',
  'duplicate': 'Ese enlace ya está aportado. Si no aparece en Stremio es porque se rechazó; escribe a quien modera.',
};

const GENERIC = 'No se pudo guardar el aporte. Revisa los datos y vuelve a intentarlo.';

/** `String(v)` recortado, o `null` si queda vacío. */
function text(value) {
  const raw = String(value ?? '').trim();
  return raw || null;
}

/** Entero positivo o `null`. */
function positiveInt(value) {
  if (value === '' || value === null || value === undefined) return null;
  const num = Number(value);
  return Number.isInteger(num) && num > 0 ? num : null;
}

/**
 * Saca la identidad de un enlace o de un id suelto.
 * Acepta IMDb (`tt0133093`, en cualquier URL) y TMDB
 * (`themoviedb.org/movie/603`, `themoviedb.org/tv/1399`, `tmdb:603`).
 * De TMDB sale además el tipo, que es lo que evita equivocarse de obra.
 */
function parseIdentity(raw) {
  const value = String(raw ?? '').trim();
  if (!value) return {};
  const out = {};
  const imdb = value.match(/\b(tt\d{5,12})\b/i);
  if (imdb) out.imdbId = imdb[1].toLowerCase();
  const tmdbUrl = value.match(/themoviedb\.org\/(?:[a-z]{2}\/)?(movie|tv)\/(\d+)/i);
  if (tmdbUrl) {
    out.tmdbId = Number(tmdbUrl[2]);
    out.mediaType = tmdbUrl[1].toLowerCase() === 'tv' ? 'series' : 'movie';
  } else {
    const tmdbBare = value.match(/^\s*tmdb:?(\d+)\s*$/i);
    if (tmdbBare) out.tmdbId = Number(tmdbBare[1]);
  }
  return out;
}

/** Idioma declarado → la etiqueta que entiende el resto del addon. Fuera de la
 *  lista se descarta: un aporte en inglés no pasaría el filtro de idioma del
 *  usuario (`hitMatches`) y gastaría presupuesto para nada. */
function normalizeLanguage(raw) {
  const value = String(raw ?? '').trim();
  if (!value) return null;
  const flat = value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  if (/(^|\s)(latino|latam|lat)(\s|$)/.test(flat)) return 'Latino';
  if (/(castellano|espanol|esp|spa)/.test(flat)) return 'Castellano';
  if (/(subtitulad|subs?|vose)/.test(flat)) return 'Subtitulado';
  if (/(portugues|portuguese|dublado|pt-?br|brasil)/.test(flat)) return 'Portugués';
  return LANGUAGE_OPTIONS.find((option) => option.toLowerCase() === flat) || null;
}

/** `trackers` viene como texto, uno por línea (también se acepta coma). */
function parseTrackers(raw) {
  const value = String(raw ?? '').trim();
  if (!value) return null;
  const list = value.split(/[\r\n,]+/)
    .map((tracker) => tracker.trim())
    .filter((tracker) => /^(udp|http|https|ws|wss):\/\//i.test(tracker));
  return list.length ? [...new Set(list)].slice(0, 12) : null;
}

/** Lee el cuerpo del POST: `x-www-form-urlencoded` (formulario) o JSON. */
function parseSubmission(bodyText, contentType = '') {
  const raw = String(bodyText ?? '');
  if (!raw) return {};
  if (/application\/json/i.test(contentType)) {
    try {
      const parsed = JSON.parse(raw);
      return parsed && typeof parsed === 'object' ? parsed : {};
    } catch {
      return {};
    }
  }
  const out = {};
  for (const [key, value] of new URLSearchParams(raw)) {
    if (!(key in out)) out[key] = value;
  }
  return out;
}

/** Campos del formulario → la forma que espera `submit_link()`. */
function normalizeInput(form) {
  const identity = parseIdentity(form.work || form.identity || '');
  const kind = String(form.kind || form.link_kind || 'embed').trim().toLowerCase() === 'torrent'
    ? 'torrent' : 'embed';
  const explicitType = String(form.type || form.media_type || '').trim().toLowerCase();
  const mediaType = explicitType === 'series' || explicitType === 'movie'
    ? explicitType
    : (identity.mediaType || (explicitType === 'tv' ? 'series' : 'movie'));
  const scope = ['episode', 'season', 'title'].includes(String(form.scope || '').trim())
    ? String(form.scope).trim()
    : (mediaType === 'movie' ? 'title' : 'episode');

  return {
    handle: String(form.handle || '').trim().toLowerCase(),
    contact: text(form.contact),
    linkKind: kind,
    mediaType,
    scope: mediaType === 'movie' ? 'title' : scope,
    season: mediaType === 'series' && scope !== 'title' ? positiveInt(form.season) : null,
    episode: mediaType === 'series' && scope === 'episode' ? positiveInt(form.episode) : null,
    imdbId: identity.imdbId || text(form.imdb_id),
    tmdbId: Number.isSafeInteger(identity.tmdbId) && identity.tmdbId > 0
      ? identity.tmdbId
      : positiveInt(form.tmdb_id),
    hostCode: kind === 'embed' ? String(form.host || form.host_code || '').trim().toLowerCase() : null,
    embedUrl: kind === 'embed' ? text(form.url || form.embed_url) : null,
    infoHash: kind === 'torrent' ? String(form.hash || form.info_hash || '').trim().toLowerCase() : null,
    trackers: kind === 'torrent' ? parseTrackers(form.trackers) : null,
    quality: QUALITY_OPTIONS.includes(String(form.quality || '').trim()) ? String(form.quality).trim() : null,
    language: normalizeLanguage(form.lang || form.language),
    sourcePageUrl: text(form.page || form.source_page_url),
  };
}

/** Los mismos valores, con las claves del formulario, para repoblar la página. */
function formValues(form, input) {
  return {
    kind: input.linkKind,
    host: input.hostCode || '',
    url: input.embedUrl || '',
    hash: input.infoHash || '',
    trackers: Array.isArray(input.trackers) ? input.trackers.join('\n') : String(form.trackers || ''),
    work: String(form.work || form.identity || ''),
    type: input.mediaType,
    scope: input.scope,
    season: input.season ?? '',
    episode: input.episode ?? '',
    lang: input.language || '',
    quality: input.quality || '',
    page: input.sourcePageUrl || '',
    handle: input.handle || '',
    contact: input.contact || '',
  };
}

/** Validación previa. Devuelve `null` si está bien, o `{ error, message }`. */
function validate(input) {
  const fail = (error, message) => ({ error, message: message || MESSAGES[error] || GENERIC });

  if (!/^[a-z0-9._-]{2,32}$/.test(input.handle)) return fail('bad-handle');
  if (!input.imdbId && !input.tmdbId) return fail('identity-required');
  if (input.imdbId && !/^tt\d{5,12}$/.test(input.imdbId)) return fail('identity-required');

  if (input.linkKind === 'torrent') {
    if (!/^[a-f0-9]{40}$/.test(input.infoHash || '')) return fail('bad-hash');
  } else {
    if (!input.hostCode || !input.embedUrl) return fail('embed-required');
    if (!/^https?:\/\//i.test(input.embedUrl)) return fail('bad-url');
  }

  if (input.mediaType === 'movie') {
    if (input.scope !== 'title') return fail('bad-scope');
  } else if (input.scope === 'episode') {
    if (!input.season || !input.episode) return fail('episode-required');
  } else if (input.scope === 'season') {
    if (!input.season) return fail('season-required');
  } else if (input.scope !== 'title') {
    return fail('bad-scope');
  }
  return null;
}

/** ¿Puede enviar esta IP ahora? Devuelve `false` si se pasó del límite. */
function rateAllows(ip) {
  const key = String(ip || 'desconocida').slice(0, 64);
  const now = Date.now();
  const entry = rateHits.get(key);
  if (!entry || now - entry.at > RATE_WINDOW_MS) {
    if (rateHits.size >= RATE_BUCKETS) rateHits.clear();
    rateHits.set(key, { at: now, count: 1 });
    return true;
  }
  entry.count += 1;
  entry.at = now;
  return entry.count <= RATE_MAX;
}

/** Vacía la caché de anfitriones. Existe para los tests. */
function resetHostsCache() {
  hostsCache = { at: 0, hosts: null };
  lastHostsSource = null;
}

/** 'db' | 'fallback' | null. Para que la página pueda avisar. */
function hostsSource() {
  return lastHostsSource;
}

/**
 * Anfitriones ofrecibles para aportar. La base manda; si no responde, la lista
 * de respaldo. En los dos casos se descartan los `none` (PowVideo y compañía):
 * están medidos como no extraíbles y no se ofrecen en el selector.
 */
async function hostsFor(timeoutMs = 4000) {
  const now = Date.now();
  if (hostsCache.hosts && now - hostsCache.at < HOSTS_TTL_MS) return hostsCache.hosts;
  if (!comunidad.configured()) { lastHostsSource = 'fallback'; return usableHosts(HOSTS_FALLBACK); }

  const base = String(config.supabaseUrl || '').replace(/\/+$/, '');
  try {
    const response = await fetch(
      `${base}/rest/v1/video_hosts?select=host_code,name,has_extractor,extract_mode&is_active=eq.true&order=host_code.asc`,
      {
        headers: {
          apikey: config.supabaseAnonKey,
          Authorization: `Bearer ${config.supabaseAnonKey}`,
          Accept: 'application/json',
        },
        signal: AbortSignal.timeout(timeoutMs),
      },
    );
    if (!response.ok) { lastHostsSource = 'fallback'; return usableHosts(HOSTS_FALLBACK); }
    const rows = await response.json();
    if (!Array.isArray(rows) || !rows.length) { lastHostsSource = 'fallback'; return usableHosts(HOSTS_FALLBACK); }
    const hosts = usableHosts(rows
      .filter((row) => row && typeof row.host_code === 'string')
      // `torrent` no es un anfitrión de embed: no se ofrece en el formulario.
      .filter((row) => row.host_code !== 'torrent')
      .map((row) => ({
        code: row.host_code,
        name: String(row.name || row.host_code),
        // Si la base aún no se migró, `extract_mode` no viene: se deduce del
        // booleano antiguo en vez de dar por hecho que no se puede abrir.
        mode: MODES.includes(row.extract_mode)
          ? row.extract_mode
          : (row.has_extractor ? 'dedicated' : 'none'),
      })));
    lastHostsSource = hosts.length ? 'db' : 'fallback';
    hostsCache = { at: now, hosts: hosts.length ? hosts : usableHosts(HOSTS_FALLBACK) };
    return hostsCache.hosts;
  } catch {
    lastHostsSource = 'fallback';
    return usableHosts(HOSTS_FALLBACK);
  }
}

/** Llama a `submit_link()` vía PostgREST. Nunca lanza. */
async function submitLink(input, timeoutMs = 8000) {
  const base = String(config.supabaseUrl || '').replace(/\/+$/, '');
  try {
    const response = await fetch(`${base}/rest/v1/rpc/submit_link`, {
      method: 'POST',
      headers: {
        apikey: config.supabaseAnonKey,
        Authorization: `Bearer ${config.supabaseAnonKey}`,
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify({
        p_handle: input.handle,
        p_link_kind: input.linkKind,
        p_media_type: input.mediaType,
        p_scope: input.scope,
        p_season: input.season,
        p_episode: input.episode,
        p_imdb_id: input.imdbId,
        p_tmdb_id: input.tmdbId,
        p_host_code: input.hostCode,
        p_embed_url: input.embedUrl,
        p_info_hash: input.infoHash,
        p_trackers: input.trackers,
        p_quality: input.quality,
        p_language: input.language,
        p_source_page_url: input.sourcePageUrl,
        p_contact: input.contact,
      }),
      signal: AbortSignal.timeout(timeoutMs),
    });
    const body = await response.json().catch(() => null);
    if (!response.ok) {
      // PostgREST responde { code, message } cuando la función lanza.
      const code = body?.code ? String(body.code) : `http-${response.status}`;
      return { ok: false, error: code, message: body?.message || GENERIC };
    }
    if (!body || typeof body !== 'object') return { ok: false, error: 'empty-response', message: GENERIC };
    if (body.ok) return { ok: true, id: body.id, status: body.status || 'pending' };
    return { ok: false, error: String(body.error || 'unknown'), message: body.message || null };
  } catch (err) {
    return {
      ok: false,
      error: err?.name === 'TimeoutError' ? 'timeout' : 'fetch-error',
      message: 'No se pudo hablar con la base de datos. Inténtalo en unos minutos.',
    };
  }
}

/**
 * Mensaje de `no-extractor`, con el anfitrión a la vista.
 *
 * El de la base dice «de ese anfitrión», sin nombre: con el formulario delante y
 * veinte opciones en el desplegable, quien lo lee no sabe cuál está rechazando.
 * Aquí se nombra, se recuerda qué forma sí entra y —si el enlace ya *parece*
 * directo— se apunta a la causa probable: una base a la que le falta aplicar el
 * seed nuevo, que es justo el fallo que dejaba fuera un `.mp4#t=30`.
 */
function noExtractorMessage(input, hosts = HOSTS_FALLBACK) {
  // `hostsFor()` ya filtra los descartados, así que un `none` no aparece ahí:
  // se busca también en la lista completa para poder nombrarlo.
  const host = (Array.isArray(hosts) ? hosts : HOSTS_FALLBACK)
    .find((candidate) => candidate.code === input.hostCode)
    || HOSTS_FALLBACK.find((candidate) => candidate.code === input.hostCode);
  const name = host?.name || input.hostCode || 'ese anfitrión';
  const url = String(input.embedUrl || '');
  const looksDirect = /\.(?:m3u8|mp4)(?:[?#]|$)/i.test(url) || /\/(?:m3u8|hls)\/[a-z0-9_-]{8,}(?:[?#]|$)/i.test(url);
  const base = `El visor de ${name} está medido como no extraíble, así que de ahí el addon solo acepta el .m3u8 o el .mp4 directo (el archivo, no la página que lo reproduce).`;
  if (!looksDirect) return base;
  return `${base} Tu enlace ya parece un archivo directo: si te lo sigue rechazando, a esta instalación le falta aplicar el seed nuevo de supabase/comunidad.sql.`;
}

/** Resultado → banner de la página. */
function bannerOf(result) {
  if (result.ok) {
    return {
      ok: true,
      // `id` se conserva para que la página pueda pintarlo como ficha copiable:
      // el número va también en el mensaje, pero leerlo de ahí es peor.
      id: result.id ?? null,
      title: 'Aporte recibido',
      message: 'Se queda como pendiente y se comprueba solo. Si el enlace está vivo se publica y aparecerá en Stremio en cuanto alguien pida esa obra. Tu referencia es la #' + String(result.id ?? '?') + '.',
    };
  }
  const code = result.error || 'unknown';
  return {
    ok: false,
    title: 'No se pudo enviar',
    message: result.message || MESSAGES[code] || GENERIC,
    code: MESSAGES[code] ? code : undefined,
  };
}

/**
 * Procesa el POST de `/aportar`. Devuelve `{ status, json?, values, result }`;
 * quien enruta decide si pinta HTML o responde JSON.
 *
 * `afterAccept(promise)`: para los runtimes que pueden aparcar trabajo más
 * allá de la respuesta (el Worker con `ctx.waitUntil`). El aviso a GitHub
 * para podar los descartados va por ahí, fire-and-forget; si falta, el aviso
 * simplemente no se espera —el cron del workflow es la red de seguridad—.
 */
async function handleSubmission({ bodyText, contentType, ip, afterAccept } = {}) {
  const form = parseSubmission(bodyText, contentType);
  const input = normalizeInput(form);
  const values = formValues(form, input);

  if (!comunidad.configured()) {
    return { status: 503, values, result: { ok: false, error: 'not-configured', message: 'Esta instalación no tiene base de datos configurada.' } };
  }
  if (!rateAllows(ip)) {
    return { status: 429, values, result: { ok: false, error: 'rate-limited', message: 'Demasiados envíos seguidos desde aquí. Espera unos minutos.' } };
  }

  const invalid = validate(input);
  if (invalid) return { status: 400, values, result: invalid };

  // Anfitrión descartado (PowVideo y compañía): se rechaza aquí, sin gastar la
  // petición a la base. Vale también para un `.m3u8`/`.mp4` directo con ese
  // host: si tienes el archivo, pégalo con cualquier anfitrión recomendado,
  // que el addon lo sirve tal cual sin abrir ningún visor.
  const discarded = input.linkKind === 'embed' ? discardedHost(input) : null;
  if (discarded) {
    return { status: 400, values, result: { ok: false, error: 'host-discarded', message: discardedMessage(discarded) } };
  }

  const result = await submitLink(input);
  if (result.ok) {
    // El aporte ya está en la base; avisar a GitHub para podar los descartados
    // es un extra fire-and-forget (el cron del workflow y el paso final del
    // verificador lo hacen igualmente si este aviso se pierde). Nunca puede
    // tumbar ni retrasar el envío.
    const aviso = pruneDispatch.dispatchAporteRecibido().catch(() => ({ ok: false }));
    if (typeof afterAccept === 'function') afterAccept(aviso);
    return { status: 200, values: {}, result, input };
  }
  // `no-extractor` solo lo lanza la base y su mensaje no nombra el anfitrión.
  // `hostsFor()` ya está cacheado de la visita que pintó el formulario, así que
  // esto no añade una petición en el caso normal.
  if (result.error === 'no-extractor') {
    return { status: 400, values, result: { ...result, message: noExtractorMessage(input, await hostsFor()) } };
  }
  return { status: 400, values, result: { ...result, message: result.message || MESSAGES[result.error] || GENERIC } };
}

/** Página completa: GET, o el resultado de un POST. */
async function renderPage({ origin, addonName, version, values = {}, result = null } = {}) {
  const open = comunidad.configured();
  const hosts = open ? await hostsFor() : usableHosts(HOSTS_FALLBACK);
  return renderAportarPage({
    origin, addonName, version, hosts, values, result, open,
    missing: config.comunidadGap || [],
    // Solo importa con la instalación abierta: cerrada ya hay un aviso mayor.
    hostsStale: open && lastHostsSource !== 'db',
  });
}

module.exports = {
  HOSTS_FALLBACK,
  MODES,
  USABLE_MODES,
  isUsableHost,
  usableHosts,
  discardedHost,
  discardedMessage,
  MESSAGES,
  parseIdentity,
  parseTrackers,
  parseSubmission,
  normalizeLanguage,
  normalizeInput,
  validate,
  rateAllows,
  hostsFor,
  hostsSource,
  resetHostsCache,
  submitLink,
  noExtractorMessage,
  bannerOf,
  handleSubmission,
  renderPage,
};
