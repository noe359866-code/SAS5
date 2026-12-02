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
 * Reglas deterministas (sin reloj): aptas tanto para semillas como para
 * `lib/livePlaylist.js`. Devuelve el motivo de descarte o `null` si es válido.
 */
function staticBadChannelReason({ name = '', rawName = '', category = '', url = '', isAdult = false, unverified = true } = {}) {
  if (url && isBlockedChannelUrl(url)) return 'url-bloqueada-o-invalida';
  const probeRaw = String(rawName || name || '');
  const probeClean = String(name || '').trim();
  if (isAdult || String(isAdult) === '1' || ADULT_RE.test(probeRaw) || ADULT_RE.test(String(category || ''))) {
    return 'adulto';
  }
  if (DECORATION_RE.test(probeRaw) || DECORATION_RE.test(probeClean)) {
    return 'decoracion';
  }
  const letters = (probeClean.match(/[a-záéíóúñ]/gi) || []).length;
  const alnum = (probeClean.match(/[a-z0-9áéíóúñ]/gi) || []).length;
  if (letters < 1 || alnum < 2) {
    return 'nombre-invalido';
  }
  if (PLACEHOLDER_RE.test(probeRaw) || PLACEHOLDER_RE.test(probeClean)) {
    return 'placeholder';
  }
  if (unverified && isEmptyEventSlot(probeClean, probeRaw)) {
    return 'slot-evento-vacio';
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
  EMPTY_EVENT_SLOT_RE,
  isBlockedChannelUrl,
  isExpiredEvent,
  isEmptyEventSlot,
  staticBadChannelReason,
  badChannelReason,
  isValidHlsManifest,
};
