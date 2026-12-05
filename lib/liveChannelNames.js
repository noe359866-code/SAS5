'use strict';

/**
 * Nombre visible de un canal en vivo.
 *
 * El panel iptvgo.cc decora los nombres con letras pequeñas Unicode
 * («Eʟɪɪɴʀɪs 2026», «Cˡʳ S | …», «Uʜ»), marcas «®», superíndices «¹»,
 * prefijos de sección («KIDS | », «MX | », «CINE: », «Cultura · »),
 * prefijos de país con espacio («MX HBO HD», «USA CNN»), emoticonos «:)»
 * y MAYÚSCULAS sostenidas. Esta limpieza se aplica dos veces: al cargar las
 * semillas (lib/liveChannels.js) y al construir la semilla semanal
 * (scripts/iptvgo-seed-build.mjs), así la tarjeta se ve igual aunque la
 * lista cruda empeore. Es idempotente: un nombre ya limpio no cambia.
 *
 * Módulo puro: sin red ni imports pesados, usable en servidor, worker y CI.
 */

// Letras pequeñas/modificadoras Unicode → su letra normal. El panel las usa
// como mayúsculas decorativas («Uʜ» = UHD, «Eʳ» = ER, «Cˡʳ S» = CLR S).
const SMALL = {
  // Small caps (falsas mayúsculas)
  ᴀ: 'A', ʙ: 'B', ᴄ: 'C', ᴅ: 'D', ᴇ: 'E', ꜰ: 'F', ɢ: 'G', ʜ: 'H', ɪ: 'I', ᴊ: 'J',
  ᴋ: 'K', ʟ: 'L', ᴍ: 'M', ɴ: 'N', ᴏ: 'O', ᴘ: 'P', ꞯ: 'Q', ʀ: 'R', ꜱ: 'S', ᴛ: 'T',
  ᴜ: 'U', ᴠ: 'V', ᴡ: 'W', ʏ: 'Y', ᴢ: 'Z',
  // Modificadoras en posición de mayúscula («ᵁᴴᴰ», «LᴵGA»)
  ᴬ: 'A', ᴮ: 'B', ᴰ: 'D', ᴱ: 'E', ᴳ: 'G', ᴴ: 'H', ᴶ: 'J', ᴷ: 'K', ᴸ: 'L', ᴹ: 'M',
  ᴺ: 'N', ᴼ: 'O', ᴾ: 'P', ᴿ: 'R', ᵀ: 'T', ᵁ: 'U', ⱽ: 'V', ᵂ: 'W', ᴵ: 'I',
  // Modificadoras minúsculas
  ᵃ: 'a', ᵇ: 'b', ᶜ: 'c', ᵈ: 'd', ᵉ: 'e', ᶠ: 'f', ᵍ: 'g', ʰ: 'h', ᶦ: 'i', ⁱ: 'i',
  ʲ: 'j', ᵏ: 'k', ˡ: 'l', ᵐ: 'm', ⁿ: 'n', ᵒ: 'o', ᵖ: 'p', ʳ: 'r', ˢ: 's', ᵗ: 't',
  ᵘ: 'u', ᵛ: 'v', ʷ: 'w', ˣ: 'x', ʸ: 'y', ᶻ: 'z', ʱ: 'h', ʴ: 'r', ʵ: 'r', ʶ: 'r',
  ˠ: 'g', ʻ: "'", ʾ: "'", ʿ: "'", ʼ: "'",
};
const SMALL_RE = new RegExp(`[${Object.keys(SMALL).join('')}]`, 'gu');

/** Marcas y superíndices que solo son adorno («®», «¹», «™»). */
const DROP_RE = /[®™©⁰¹²³⁴⁵⁶⁷⁸⁹‍️]/g;

/**
 * Códigos de país usados como prefijo («MX | », «ARG: », «PRI: », «Panamá · »).
 * Sin backslashes: los espacios se escriben «[ ]» para no pelear con escapes.
 */
const COUNTRY = 'ARG?|BRA?|MEX|MX|CHI|CL|COL|CO|PER|PE|VEN|VE|ECU|EC|GUA|GTM|GT|HON|HND|HN|SLV|SAL|NIC|NI|COS|CR|PANAM[AÁ]|PAN|PA|DOM|DO|PUR|PRI|PR|BOL|BO|PAR|PY|URU|UY|ESP|ES|LAT|LAM|CAR|USA|SUR[ ]?AMERICA|LATAM';

/**
 * Prefijos de país inequívocos que se quitan incluso con espacio simple
 * («MX HBO HD», «USA CNN Español»). Los códigos cortos ambiguos («PA», «ES»)
 * solo se quitan cuando coinciden con la categoría (stripCategoryCountry).
 */
const COUNTRY_PREFIX_SPACE = 'ARG|MEX|MX|CHI|COL|PER|VEN|ECU|GUA|GTM|HON|HND|SLV|SAL|NIC|COS|PANAM[AÁ]|PAN|DOM|PUR|PRI|BOL|PAR|URU|ESP|LATAM|USA';

/** Marcas cortas que sobreviven en mayúsculas dentro del título final. */
const KEEP_UPPER = new Set([
  'HD', 'FHD', 'SD', 'SDT', 'UHD', '4K', '8K', 'TV', 'PPV', 'PPVS', 'HBO', 'ESPN',
  'CNN', 'FOX', 'TNT', 'TBS', 'AMC', 'AXN', 'MTV', 'VH1', 'BBC', 'NBC', 'ABC', 'CBS',
  'CW', 'ATV', 'UCV', 'RPP', 'TCM', 'TLC', 'HLN', 'CNBC', 'DW', 'RT', 'RAI', 'RTP',
  'TVN', 'TVE', 'TYC', 'ATB', 'RTVD', 'CBBA', 'APE', 'ERTV', 'ITV', 'PBC', 'TVA',
  'TVC', 'FM', 'AM', 'JR', 'MX', 'ER', 'ECDF', 'ENT', 'ONR',
]);

/** Palabras que el panel escribe raro y tienen forma propia conocida. */
const WORD_FIXES = [
  [/^\s*ELIINRIS\b/i, 'Eliminatorias'],       // «Eʟɪɪɴʀɪs 2026» = Eliminatorias 2026
  [/^\s*ELIMINATORIAS\b/i, 'Eliminatorias'],  // «ELIMINATORIAs 2026 HD · …»
  [/\bGOLTV\b/i, 'GolTV'],
  [/\bGOL\b/, 'Gol'],
  [/\bCINE\b/, 'Cine'],
  [/\bEr\b/g, 'ER'],                           // «Eʳ» transliterado queda «Er»
  [/\bDIRECTV\b/i, 'DirecTV'],
  [/\bDirectTV\b/i, 'DirecTV'],
  [/\bCEXTRA\b/i, 'Extra'],
  [/\bUH\b/, 'UHD'],                           // «Uʜ» transliterado queda «UH»
  [/\bPrIMera\b/i, 'Primera'],                 // «PrᴵMera»
];

/** Palabras cortas que en un título en español van en minúscula. */
const SMALL_WORDS = new Set(['DE', 'LA', 'LAS', 'LOS', 'EL', 'DEL', 'EN', 'Y', 'CON', 'A']);

/** Un token del título: siglas y calidades no se destripan. */
function titleToken(token, index, total) {
  if (token.startsWith('(')) return token;    // el matiz entre paréntesis manda
  const core = token.replace(/[^0-9A-Za-zÁÉÍÓÚÑÜ]/g, '');
  const letters = core.replace(/[^A-Za-zÁÉÍÓÚÑÜ]/g, '');
  if (!letters) return token;
  // «de/la/el» solo en medio del nombre («A&E LA» conserva su «LA» final)
  if (index > 0 && index < total - 1 && SMALL_WORDS.has(core.toUpperCase()) && !/\d/.test(core)) return token.toLowerCase();
  if (/\d/.test(core) || letters.length <= 3 || KEEP_UPPER.has(core.toUpperCase())) return token;
  return token.replace(/[A-ZÁÉÍÓÚÑÜ]+/g, (run) => run[0] + run.slice(1).toLowerCase());
}

/** «AMERICA TV HD» → «America TV HD», segmento a segmento (« · »). */
function titleCaseAllCaps(name) {
  return name.split(' · ').map((segment) => {
    // El test de mayúsculas ignora el matiz entre paréntesis («(HatunTV)»).
    const probe = segment.replace(/\([^)]*\)/g, '');
    if (!/[A-ZÁÉÍÓÚÑ]/.test(probe) || /[a-záéíóúñ]/.test(probe)) return segment;
    const letters = (probe.match(/[A-ZÁÉÍÓÚÑ]/g) || []).length;
    // Una palabra corta y «a pelo» («ESPN», «MEGA», «3ABN») se queda como
    // está; en cuanto lleva matiz («PERU (solo eventos)») sí se normaliza.
    if (letters < 5 && /^[A-ZÁÉÍÓÚÑ0-9.]+$/.test(segment.trim())) return segment;
    const words = segment.split(' ');
    return words.map((token, i) => titleToken(token, i, words.length)).join(' ');
  }).join(' · ');
}

/**
 * Códigos y nombres de país por categoría: el panel etiqueta «MX HBO HD»,
 * «Telefe (ARG)»… redundante cuando el catálogo ya es el del país. Se quita
 * solo el prefijo/sufijo que coincide con la categoría del canal.
 */
const CATEGORY_COUNTRY = {
  mexico: ['MX', 'MEX', 'MEXICO'], argentina: ['AR', 'ARG', 'ARGENTINA'],
  chile: ['CL', 'CHI', 'CHILE'], peru: ['PE', 'PER', 'PERU'],
  colombia: ['CO', 'COL', 'COLOMBIA'], venezuela: ['VE', 'VEN', 'VENEZUELA'],
  ecuador: ['EC', 'ECU', 'ECUADOR'], guatemala: ['GT', 'GUA', 'GUATEMALA'],
  honduras: ['HN', 'HON', 'HONDURAS'], elsalvador: ['SV', 'SLV', 'SALVADOR'],
  nicaragua: ['NI', 'NIC', 'NICARAGUA'], costarica: ['CR', 'COSTA[ ]RICA'],
  dominicana: ['DO', 'DOM', 'RD'], paraguay: ['PY', 'PAR', 'PARAGUAY'],
  puertorico: ['PR', 'PUR', 'PRI'], bolivia: ['BO', 'BOL', 'BOLIVIA'],
  espana: ['ES', 'ESP', 'SPAIN'], uruguay: ['UY', 'URU', 'URUGUAY'],
  panama: ['PA', 'PAN', 'PANAMA'], canada: ['CA', 'CAN', 'CANADA'],
  brasil: ['BR', 'BRA', 'BRASIL', 'BRAZIL'], usa: ['US', 'USA'],
};

const CATEGORY_ALIASES = {
  'eeuu': 'usa',
  'repdominicana': 'dominicana',
  'republicadominicana': 'dominicana',
};

function normalizeCategoryKey(category) {
  const norm = String(category || '')
    .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .toLowerCase().replace(/[^a-z0-9]+/g, '');
  return CATEGORY_ALIASES[norm] || norm;
}

const COUNTRY_PREFIX_SPACE_RE = new RegExp(`^(?:${COUNTRY_PREFIX_SPACE})[ ]+(?=\\S)`, 'i');
const COUNTRY_DELIM_PREFIX_RE = new RegExp(`^(?:${COUNTRY})\\s*[|·:]\\s*`, 'i');
const CATEGORY_REGEX_CACHE = new Map();

function getCategoryRegexes(category) {
  const key = String(category || '');
  if (CATEGORY_REGEX_CACHE.has(key)) return CATEGORY_REGEX_CACHE.get(key);
  const codes = CATEGORY_COUNTRY[normalizeCategoryKey(key)];
  if (!codes) {
    CATEGORY_REGEX_CACHE.set(key, null);
    return null;
  }
  const re = codes.join('|');
  const compiled = [
    new RegExp(`^(?:${re})[ ]+(?=\\S)`, 'i'),                                 // «MX HBO HD»
    new RegExp(`[ ]*\\((?:${re})\\)[ ]*$`, 'i'),                              // «Telefe (ARG)»
    new RegExp(`[ ]+(?:${re})$`, 'i'),                                        // «Bandamax MX»
    new RegExp(`[ ]+(?:${re})(?=[ ]+(?:HD|FHD|UHD|4K|SD|SDT)\\b)`, 'i'),      // «Garage TV MX UHD»
  ];
  CATEGORY_REGEX_CACHE.set(key, compiled);
  return compiled;
}

/**
 * Tokens genéricos/de calidad que, solos tras quitar el país, dejan al canal
 * sin identidad («TV Perú» → «TV», «Bolivia TV HD» → «TV HD», «Honduras FM» → «FM»).
 */
const BARE_GENERIC_RE = /^(?:(?:tv|fm|am|hd|fhd|uhd|4k|8k|sd|sdt|hevc|h265|live|vivo|en\s*vivo|radio|canal|channel|ch|stream|server|feed|video|link|backup|iptv|vip|raw|test|default|nacional|internacional)(?:\s*(?:tv|fm|am|hd|fhd|uhd|4k|8k|sd|sdt|hevc|h265|#\d+|\[opc\.?\s*\d+\]|\([^)]*\)))*)$/i;

function hasDistinctiveName(candidate) {
  const s = String(candidate || '').replace(/\s+/g, ' ').trim();
  if (!s) return false;
  if (!/[a-záéíóúüàâãçêîôõñ]/i.test(s)) return false;
  return !BARE_GENERIC_RE.test(s);
}

function stripIfDistinctive(name, re) {
  const next = name.replace(re, '').replace(/\s+/g, ' ').trim();
  if (next === name) return name;
  return hasDistinctiveName(next) ? next : name;
}

function stripCategoryCountry(name, category) {
  const compiled = getCategoryRegexes(category);
  if (!compiled) return name;
  let out = name;
  for (const re of compiled) out = stripIfDistinctive(out, re);
  return out;
}

/** Quita los «)» sin «(» que el panel deja al cortar nombres («Amazonas) HD»). */
function balanceParens(name) {
  let opens = (name.match(/\(/g) || []).length;
  return name.replace(/\)/g, (m) => (opens-- > 0 ? ')' : ''));
}

/**
 * Limpia el nombre crudo de la lista/panel. Idempotente.
 * `category` (opcional) quita la etiqueta de país redundante («Telefe (ARG)»
 * en el catálogo de Argentina → «Telefe»).
 */
function cleanChannelName(raw, category) {
  let name = String(raw || '').replace(SMALL_RE, (ch) => SMALL[ch] || ch);
  name = name
    .replace(DROP_RE, '')
    .replace(/^(?:[🇦-🇿]{2}|[☀-➿]|[🌀-🫿]|\s)+/u, '')  // banderas y emoji iniciales
    .replace(/[▀-▟]+/gu, '')                              // bloques decorativos «▂ ▄ ▅»
    .replace(/\s*(?:\|\s*){2,}/g, ' | ')                  // «||» → «|»
    .replace(/^\|?[A-Z]{2,6}\|\s*/u, '')                 // etiqueta de grupo «|LAM| »
    .replace(/^\[[A-Z]{2,6}\]\s*/i, '')                  // prefijo «[US] », «[UK] », «[MX] »
    .replace(/\s*\[(?:sTV\+|Pluto\s*TV|Plex|Roku|Samsung\s*TV\+|Tubi|Xumo|Sling|LG)\]\s*$/i, '') // marca de FAST al final
    .replace(/^\d{1,3}\s*\|\s*/, '');                    // número de parrilla «14 | »
  // prefijo de país con espacio simple («MX HBO HD», «MX SPORTs · …»), solo si
  // lo que queda conserva identidad propia («PER TV» no se reduce a «TV»).
  name = stripIfDistinctive(name, COUNTRY_PREFIX_SPACE_RE);
  name = name
    // prefijos de sección, con calidad/etiqueta en medio («Pack Futbol HD · », «MUsIC HD · »)
    .replace(/^(?:KIDS?|INFANTIL|CINE|PELICULAS?|SERIES|DEPORTES?|MUSICA?|MUSIC|NOTICIAS|NEWS?|DOCUMENTALES|CENTRO|ANIME|NOVELAS?|CULTURA|SPA|SPORTS?|LIGA|LIGUE|PACK|PREMIUM)(?:\s+(?:HD|FHD|UHD|4K|SD|SDT|STD|PREMIUM|FUTBOL|MX|[A-Z]{2,3}))*\s*[|·:]\s*/i, '');
  // prefijos de país con «|», «·» o «:» («MX | », «ARG: », «BRA: », «Panamá · »),
  // solo si lo que queda conserva identidad propia («BRA: TV HD» no cae a «TV HD»).
  name = stripIfDistinctive(name, COUNTRY_DELIM_PREFIX_RE);
  name = name
    .replace(/^(?:CINE|PELICULAS?|SERIES|DEPORTES?)\s*:\s*/i, '') // «MX CINE: …» ya sin país
    // operador en pequeñitas ya transliterado: «CLR S | …», «CLARO | …», «MSI | …»
    .replace(/^(?:CLR|CLARO|MSI|MOVISTAR)(?:\s*S(?:PORTS)?)?\s*[|·:\-–—]\s*/i, '')
    .replace(/\(\s*only\s*events?\s*\)/i, '(solo eventos)')
    .replace(/\(\s*solo\s*eventos?\s*\)/i, '(solo eventos)')   // «(SOLO Eventos)»
    .replace(/\s*[:;8=]-?[)D(Pp]{1,2}(?=\s|$)/g, '')     // emoticonos «:) #3»
    .replace(/\s*#(\d+)\.?\s*$/, ' #$1')                 // «BOLIVISION #2.» → «#2»
    .replace(/[?¿!¡]+\s*$/, '')                          // «Carib 5 ??»
    .replace(/^CARIB\s+/i, '')                           // sello «Carib <canal>»
    .replace(/_/g, ' ')                                  // «Disney_Channel»
    .replace(/\s*\|\s*/g, ' · ')                         // separador restante
    // micro-prefijo de operador/sección que quedó como segmento («S · CNN…», «RD · …»)
    .replace(/^[A-Za-zÁÉÍÓÚÑñ]{1,3}(?:\s+[A-Za-z]{1,3})? · (?=\S)/, '')
    .replace(/\(\s+/g, '(').replace(/\s+\)/g, ')')
    .replace(/\s+/g, ' ')
    .replace(/^[\s·|.,;:—–-]+|(?:\s+\+|[\s*·|.,;:—–-])+$/g, '')
    .trim();
  name = stripCategoryCountry(name, category);
  name = balanceParens(name);
  name = titleCaseAllCaps(name);
  for (const [re, fixed] of WORD_FIXES) name = name.replace(re, fixed);
  return name.replace(/\s+/g, ' ').trim();
}

module.exports = { cleanChannelName, titleCaseAllCaps, stripCategoryCountry };
