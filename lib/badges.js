'use strict';

/**
 * Distintivos de calidad de un enlace.
 *
 * `lib/streams.js#toDirectStream` publica el título de la obra como nombre de la
 * fila y deja la calidad para la descripción. De ahí sale esta línea: del nombre
 * sintético del proveedor («Interestelar 2014 1080p WEB-DL Latino Fanpelis») se
 * leen la resolución, el origen de la copia y el audio, y se anuncian como
 * «1080p · WEB-DL · LAT». El proveedor no se muestra: la fila habla de la señal,
 * no de quién la sirve.
 *
 * `enabled` acota qué distintivos se publican, por su clave (`resolution`,
 * `source`, `hdr`, `audio`). Sin él se publican todos; con una lista vacía no se
 * publica ninguno y la fila anuncia entonces el formato (HLS o MP4), que es lo
 * único que se sabe sin leer el manifiesto.
 *
 * Todo se deduce del texto: ni el título ni la URL prueban la calidad real del
 * medio, así que un distintivo es una declaración del proveedor, no una medida.
 */

const { resolutionToken } = require('./resolution');

/** Claves aceptadas en `enabled`, en el orden en que se publican. */
const KINDS = ['resolution', 'hdr', 'source', 'audio'];

/** Origen de la copia, en el orden en que se prefiere anunciarlo. */
const SOURCES = [
  [/web[- ]?dl/i, 'WEB-DL'],
  [/web[- ]?rip/i, 'WEBRip'],
  [/hdcam/i, 'HDCAM'],
  [/cam[- ]?rip|\bcam\b/i, 'CAM'],
  [/telesync|\bhdts\b|\bts\b/i, 'HDTS'],
  [/remux/i, 'REMUX'],
  [/blu[- ]?ray|\bbd[- ]?rip\b|\bbr[- ]?rip\b/i, 'BluRay'],
  [/dvd[- ]?rip|\bdvd\b/i, 'DVD'],
  [/\bhdtv\b/i, 'HDTV'],
  [/\bhd[- ]?rip\b/i, 'HDRip'],
  [/\bscreener\b|\bscr\b/i, 'SCR'],
  [/\bweb\b/i, 'WEB'],
];

/** Rango dinámico declarado en el nombre de la fuente. */
const HDR = [
  [/dolby\s*vision|\bdovi\b/i, 'Dolby Vision'],
  [/hdr10\+/i, 'HDR10+'],
  [/\bhdr10\b|\bhdr\b/i, 'HDR'],
];

/** Audio: el subtitulado manda (es versión original), luego dual y doblajes. */
const AUDIO = [
  [/subtitulad|\bsubs?\b|\bvose\b|\bvostfr\b/i, 'SUB'],
  [/\bdual\b|\bmulti\b/i, 'DUAL'],
  [/castellan|español|espanol|\bespana\b|\besp\b|\bspa\b/i, 'CAST'],
  [/latino|latam|\blat\b/i, 'LAT'],
  [/dublado|portugu[ée]s|\bpt\b|\bpor\b/i, 'PT'],
  [/\bingl[ée]s\b|\beng\b/i, 'EN'],
];

const escapeRe = (value) => String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** Quita del nombre sintético los títulos de la obra, para no leerlos como calidad. */
function withoutTitles(title, titles) {
  let text = String(title || '').replace(/\s+/g, ' ').trim();
  for (const name of Array.isArray(titles) ? titles : []) {
    const clean = String(name || '').replace(/\s+/g, ' ').trim();
    if (!clean) continue;
    text = text.replace(new RegExp(escapeRe(clean), 'gi'), ' ');
  }
  return text.replace(/\s{2,}/g, ' ').trim();
}

/** Primer distintivo de una tabla que aparezca en el texto. */
const firstMatch = (text, table) => (table.find(([re]) => re.test(text)) || [])[1] || '';

/**
 * Línea de distintivos de un enlace: `'1080p · WEB-DL · LAT'`, o `''` si el
 * nombre sintético no declara nada (o el usuario los apagó todos).
 */
function badgeLine(title, titles, enabled) {
  const allowed = Array.isArray(enabled) ? enabled.map((kind) => String(kind || '').trim().toLowerCase()) : null;
  if (allowed && !allowed.length) return '';
  const text = withoutTitles(title, titles);
  if (!text) return '';
  const on = (kind) => !allowed || allowed.includes(kind);

  const parts = [];
  if (on('resolution')) {
    const token = resolutionToken(text);
    if (token) parts.push(token);
  }
  if (on('hdr')) {
    const hdr = firstMatch(text, HDR);
    if (hdr) parts.push(hdr);
  }
  if (on('source')) {
    const source = firstMatch(text, SOURCES);
    if (source) parts.push(source);
  }
  if (on('audio')) {
    const audio = firstMatch(text, AUDIO);
    if (audio) parts.push(audio);
  }
  return parts.join(' · ');
}

module.exports = { KINDS, badgeLine, withoutTitles };
