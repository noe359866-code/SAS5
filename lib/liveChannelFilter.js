'use strict';

/**
 * Filtros deterministas y de frescura para descartar canales malos, caídos,
 * decorativos, de relleno o de eventos deportivos ya vencidos.
 *
 * Se comparte entre:
 *  - los constructores y sondas de CI (`scripts/iptvgo-*.mjs`,
 *    `scripts/channels-prune-probe.mjs`), que aplican tanto las reglas
 *    estáticas como las dependientes de fecha (`isExpiredEvent`);
 *  - `lib/livePlaylist.js`, que aplica solo `staticBadChannelReason` para
 *    mantener `playlistChannels()` 100 % determinista respecto a las semillas.
 */

const BLOCKED_HOST_RE = /(^|\.)m3uts\.xyz$/i;

const ADULT_RE = /\b(?:xxx|adult|porn|playboy|hustler|brazzers|onlyfans|red ?light|venus|erotic|babes|private ?tv|sex|mature|hot ?tv)\b/i;

const DECORATION_RE = /[☆▁▂▄▅▆▇█▀]|={3,}|\|{3,}|-{4,}/;

/** Tarjetas de corte de emisión, pruebas o carátulas «info» sin señal real. */
const PLACEHOLDER_RE = /\b(?:no\s*(?:scheduled\s*)?events?|sin\s*eventos?(?:\s*programados?)?|no\s*game|off\s*air|offline|no\s*signal|sin\s*se[ñn]al|coming\s*soon|test\s*channel|test\s*card|test\s*pattern|dummy|placeholder|canal\s*de\s*prueba)\b|\b(?:originals?|series?|premiere|replay|events?|ppv|24\/7|vip|pack)\s+info(?:\s+(?:hd|fhd|uhd|4k|sd))?$/i;

/** Nombres anónimos autogenerados por barrido de IDs (p. ej. «tvclub 12345» o «stream 4»). */
const ANONYMOUS_PANEL_RE = /^(?:tvclub|channel|ch|stream|server|feed|backup|iptv|link|video|live|opc(?:i[oó]n)?|se[ñn]al|test|prueba)\s*#?\d+(?:\s+(?:hd|fhd|uhd|4k|sd|sdt))?$/i;

/** Etiquetas explícitas de ausencia de nombre. */
const UNNAMED_RE = /^(?:sin\s*(?:nombre|t[ií]tulo)|no\s*(?:name|title)|unnamed|unknown|untitled|desconocido|n\/a|null|undefined|none|empty|vac[ií]o|default|new\s*channel)$/i;

/** Títulos que solo contienen palabras genéricas o de calidad, sin marca real (conserva «Canal 5», «TV 3», «FX», «Extra HD»). */
const GENERIC_BARE_NAME_RE = /^(?:(?:tv|fm|am|hd|fhd|uhd|4k|8k|sd|sdt|hevc|h265|live|vivo|en\s*vivo|radio|canal|channel|ch|stream|server|feed|video|link|backup|iptv|vip|raw|test|prueba|default|otros?)(?:\s*(?:hd|fhd|uhd|4k|8k|sd|sdt|hevc|h265|#\d+|\[opc\.?\s*\d+\]|\([^)]*\)))*)$/i;

/** URLs, rutas `.m3u8` o direcciones IP usadas por error como nombre del canal. */
const URL_AS_NAME_RE = /^(?:https?:\/\/|www\.|\d{1,3}(?:\.\d{1,3}){3}(?::\d+)?$|.*\.(?:m3u8?|ts|mpd)(?:\?.*)?$)/i;

const LOOPBACK_LOGO_HOST_RE = /^(?:localhost|127(?:\.\d{1,3}){3}|0\.0\.0\.0|\[?::1\]?)$/i;
const MAX_LOGO_URL_LEN = 1024;

/**
 * Casillas numeradas de eventos/ligas que solo emiten durante un partido
 * puntual y permanecen sin señal cuando no llevan encuentro asignado.
 */
const EMPTY_EVENT_SLOT_RE = /^(?:(?:us|usa|ca|can|es|esp|uk|latam)\s+)?(?:max\s+es|max\s+sports|peacock\s+events?|fubo(?:\s+canada|\s+sports)?|espn\+|tsn\+|sportsnet\+|victory\+|flo\s*(?:hockey|hoops|football|wrestling|baseball|racing|cheer|college|sports?)|disney\+\s*sports|sec\+(?:\s*&\s*accnx)?|accnx|btn\+|ncaa(?:f|b(?:\s*[mw])?|\s*conference\+|\s*march\s*madness)?|milb|ahl|nll|wnba|chl|cfl|dirtvision|fox\s+one(?:\s+sports)?|ppv\s+events?|live\s+events?|hockeyettan|viaplay(?:\s+events?(?:\s+vip)?)?|tv2play(?:\s+events?(?:\s+vip)?)?|teliaplay(?:\s+events?)?|ruutu(?:\s+events?)?|mtv\s+katsomo|expressen\s+play|sky\s+sports?\s+events?|amazon\s+events?|tod\s+events?|stan\s+sports|kayo)\s*#?\d+(?:\s+(?:hd|fhd|uhd|4k|sd))?$/i;

const MONTHS = {
  jan: 0, ene: 0,
  feb: 1,
  mar: 2,
  apr: 3, abr: 3,
  may: 4,
  jun: 5,
  jul: 6,
  aug: 7, ago: 7,
  sep: 8, set: 8,
  oct: 9,
  nov: 10,
  dec: 11, dic: 11,
};

function isBlockedChannelUrl(rawUrl) {
  const s = String(rawUrl || '').trim();
  if (!/^https?:\/\/[^\s/$.?#].[^\s]*$/i.test(s)) return true;
  if (!s.toLowerCase().includes('m3uts.xyz')) return false;
  try {
    return BLOCKED_HOST_RE.test(new URL(s).hostname);
  } catch {
    return true;
  }
}

/**
 * Detecta eventos puntuales cuya fecha en el título («@ Nov 21 3:30 PM») ya
 * pasó (con margen de 14 h tras el cierre del día UTC para cubrir husos de
 * América).
 */
function isExpiredEvent(name, nowMs = Date.now()) {
  const text = String(name || '');
  const match = /@\s*(Jan|Ene|Feb|Mar|Apr|Abr|May|Jun|Jul|Aug|Ago|Sep|Set|Oct|Nov|Dec|Dic)[a-z]*\.?\s+(\d{1,2})\b/i.exec(text);
  if (!match) return false;
  const month = MONTHS[match[1].slice(0, 3).toLowerCase()];
  const day = Number(match[2]);
  if (month === undefined || !day || day > 31) return false;

  const now = new Date(nowMs);
  const currentYear = now.getUTCFullYear();
  // Si la fecha caería a más de 180 días en el futuro, pertenece al año anterior (p. ej. Dic leído en Ene).
  let eventDayEnd = Date.UTC(currentYear, month, day, 23, 59, 59) + 14 * 3600 * 1000;
  if (eventDayEnd - nowMs > 180 * 86400 * 1000) {
    eventDayEnd = Date.UTC(currentYear - 1, month, day, 23, 59, 59) + 14 * 3600 * 1000;
  }
  return nowMs > eventDayEnd;
}

function isEmptyEventSlot(cleanName, rawName = '') {
  // En paneles Xtream la plantilla «<Partido> :<Paquete NN>» sin partido empieza por « :Paquete NN».
  if (/^\s*:\s*[A-Za-z0-9]/.test(String(rawName || ''))) return true;
  return EMPTY_EVENT_SLOT_RE.test(String(cleanName || '').trim());
}

/**
 * Normaliza y valida la URL de logo/imagen de un canal.
 *
 * - Corrige erratas frecuentes (`hhttps://` → `https://`, `hhttp://` → `http://`).
 * - Codifica espacios internos (`%20`) para no romper imágenes válidas.
 * - Rechaza `data:` (base64 incrustado), texto no-URL (`"CAR: A&E"`), hosts
 *   locales, URLs sin ruta ni query (`https://ejemplo.com/`), caracteres de
 *   control/comillas y URLs de más de 1.024 caracteres.
 * - Con `httpsOnly: true` (por defecto) rechaza `http://` para evitar bloqueos
 *   de contenido mixto (imagen en blanco en Stremio Web y reproductores HTTPS).
 */
function sanitizeChannelLogo(raw, { httpsOnly = true } = {}) {
  const s = String(raw || '').trim();
  if (!s || s.length > MAX_LOGO_URL_LEN) return '';
  if (/[\u0000-\u001F\u007F"'<>\\]/.test(s)) return '';
  const fixed = s
    .replace(/^h+ttps?:\/\//i, (m) => (m.toLowerCase().includes('https') ? 'https://' : 'http://'))
    .replace(/ /g, '%20');
  if (httpsOnly ? !/^https:\/\//i.test(fixed) : !/^https?:\/\//i.test(fixed)) return '';
  try {
    const u = new URL(fixed);
    if (httpsOnly ? u.protocol !== 'https:' : (u.protocol !== 'https:' && u.protocol !== 'http:')) return '';
    const host = (u.hostname || '').toLowerCase();
    if (!host || !host.includes('.') || LOOPBACK_LOGO_HOST_RE.test(host)) return '';
    if ((!u.pathname || u.pathname === '/') && !u.search) return '';
    return fixed;
  } catch {
    return '';
  }
}

function hasValidChannelLogo(raw, opts) {
  return Boolean(sanitizeChannelLogo(raw, opts));
}

/**
 * Reglas deterministas (sin reloj): aptas tanto para semillas como para
 * `lib/livePlaylist.js`. Devuelve el motivo de descarte o `null` si es válido.
 *
 * Con `requireLogo: true` exige además una URL de imagen válida (`https://` por
 * defecto, configurable con `httpsLogoOnly`).
 */
function staticBadChannelReason({
  name = '',
  rawName = '',
  category = '',
  url = '',
  logo = '',
  isAdult = false,
  unverified = true,
  requireLogo = false,
  httpsLogoOnly = true,
} = {}) {
  if (url && isBlockedChannelUrl(url)) return 'url-bloqueada-o-invalida';
  const probeRaw = String(rawName || name || '');
  const probeClean = String(name || '').trim();
  if (isAdult || String(isAdult) === '1' || ADULT_RE.test(probeRaw) || ADULT_RE.test(String(category || ''))) {
    return 'adulto';
  }
  if (DECORATION_RE.test(probeRaw) || DECORATION_RE.test(probeClean)) {
    return 'decoracion';
  }
  if (URL_AS_NAME_RE.test(probeClean)) {
    return 'nombre-invalido';
  }
  const letters = (probeClean.match(/[a-záéíóúüàâãçêîôõñ]/gi) || []).length;
  const alnum = (probeClean.match(/[a-z0-9áéíóúüàâãçêîôõñ]/gi) || []).length;
  if (letters < 1 || alnum < 2) {
    return 'nombre-invalido';
  }
  if (PLACEHOLDER_RE.test(probeRaw) || PLACEHOLDER_RE.test(probeClean)) {
    return 'placeholder';
  }
  if (
    UNNAMED_RE.test(probeClean)
    || UNNAMED_RE.test(probeRaw.trim())
    || ANONYMOUS_PANEL_RE.test(probeClean)
    || ANONYMOUS_PANEL_RE.test(probeRaw.trim())
    || GENERIC_BARE_NAME_RE.test(probeClean)
  ) {
    return 'nombre-generico';
  }
  if (unverified && isEmptyEventSlot(probeClean, probeRaw)) {
    return 'slot-evento-vacio';
  }
  if (requireLogo && !hasValidChannelLogo(logo, { httpsOnly: httpsLogoOnly })) {
    return 'sin-imagen';
  }
  return null;
}

/**
 * Evaluación completa para constructores y sondas de CI (incluye caducidad de
 * eventos por fecha). Devuelve el motivo de descarte o `null`.
 */
function badChannelReason(entry = {}, nowMs = Date.now()) {
  const staticReason = staticBadChannelReason(entry);
  if (staticReason) return staticReason;
  if (isExpiredEvent(entry.rawName || entry.name || '', nowMs)) {
    return 'evento-vencido';
  }
  return null;
}

/**
 * Valida si el comienzo de una respuesta HTTP parece un manifiesto HLS con
 * entradas. La sonda lee solo los primeros bytes (para no quedarse colgada en
 * flujos continuos), así que una playlist larga puede llegar truncada antes de
 * su primera URI: si ya anuncia segmentos o variantes, cuenta como válida.
 */
function isValidHlsManifest(bodyText) {
  const text = String(bodyText || '').replace(/^\uFEFF/, '');
  if (!/#EXTM3U/i.test(text)) return false;
  const lines = text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  // Debe anunciar al menos una variante o un segmento/URI no comentado.
  const hasUri = lines.some((l) => !l.startsWith('#'));
  const hasStreamInf = lines.some((l) => /^#EXT-X-STREAM-INF/i.test(l));
  // Una playlist vacía («#EXTM3U» + cabecera y nada más) no vale: eso es un
  // canal sin emisión, no una playlist truncada.
  const announcesEntries = lines.some((l) => /^#EXT(?:INF|-X-PART|-X-PRELOAD-HINT)/i.test(l));
  return hasUri || hasStreamInf || announcesEntries;
}

module.exports = {
  BLOCKED_HOST_RE,
  ADULT_RE,
  DECORATION_RE,
  PLACEHOLDER_RE,
  ANONYMOUS_PANEL_RE,
  UNNAMED_RE,
  GENERIC_BARE_NAME_RE,
  URL_AS_NAME_RE,
  EMPTY_EVENT_SLOT_RE,
  isBlockedChannelUrl,
  sanitizeChannelLogo,
  hasValidChannelLogo,
  isExpiredEvent,
  isEmptyEventSlot,
  staticBadChannelReason,
  badChannelReason,
  isValidHlsManifest,
};
