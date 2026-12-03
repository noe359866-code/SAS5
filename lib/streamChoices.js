'use strict';
// Las listas de proveedor son orientativas: sus pistas reales varían por obra.
const TYPES = ['direct'];
// Doblajes en español y, desde el 19-11-2026, anime subtitulado al español:
// las fuentes «sub» sirven audio original con subtítulos en español. Desde el
// 29-11-2026 también portugués brasileño («pt»), que declara el maestro HLS de
// Pomfy (`#EXT-X-MEDIA … LANGUAGE="pt",NAME="Português"`).
const LANGUAGES = ['lat', 'es', 'sub', 'pt'];
// Solo las fuentes que publican un medio utilizable en las validaciones en
// vivo; las retiradas (docs/fuentes-retiradas.md) ya no están registradas.
// 'comunidad' va al final, en el mismo orden que el registro de lib/streams.js:
// providerRegistry.test.js compara ambas listas posición a posición. Sus
// idiomas son todos (LANGUAGES) porque el donante declara lo que aporta y puede
// ser cualquier cosa; cuando no lo declara, el hit sale sin audioLabel y cuenta
// como «Latino (sin verificar)».
const DIRECT = ['fanpelis', 'spinflix', 'cuevanas3', 'allpeliculas', 'lamovie', 'hackstore', 'allcalidad', 'movienerds', 'pelis182', 'animeflv', 'animeav1', 'otakustv', 'seriesbl', 'fuegocine', 'pelisjuanita', 'doramasyt', 'videoapi', 'pomfy', 'comunidad'];
// animeflv.or.at es solo subtitulado: no publica doblaje al español.
const SUBBED_ONLY = ['animeflv', 'otakustv', 'seriesbl'];
// pomfy.my es brasileña: doblaje portugués y, en algunas obras, una pista latina
// en el mismo maestro. Nunca castellano ni subtitulado en español.
const PT_DUBBED = ['pomfy'];
// Pelis182 etiqueta su extensión como es-MX y el reproductor publica pistas
// HLS/MP4 de esa web; solo se presenta como Latino, no como castellano/sub.
const LATINO_ONLY = ['pelis182'];
const PROVIDER_LANGUAGES = Object.fromEntries(DIRECT.map((key) => [
  key,
  SUBBED_ONLY.includes(key) ? ['sub']
    : (PT_DUBBED.includes(key) ? ['pt', 'lat']
      : (LATINO_ONLY.includes(key) ? ['lat'] : LANGUAGES)),
]));
function providerType(key) { return DIRECT.includes(key) ? 'direct' : null; }
// Solo etiquetas explícitas fuera del título; los subtítulos se marcan como
// `sub` (audio original, texto en español) y nunca como doblaje.
function hitLanguages(hit) {
  let text = String(hit.audioLabel || '');
  if (!text && !hit.url) {
    text = String(hit.title || '');
    for (const title of hit.titles || []) if (title) text = text.replace(new RegExp(String(title).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'ig'), ' ');
    if (/\b(?:subs?|subtitulado|vostfr)\b/i.test(text) && !/\b(?:audio|dual|dub|doblado|latino|castellano)\b/i.test(text)) return ['unknown'];
  }
  text = text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  // Subtitulado sin doblaje: se admite como idioma propio, no como latino/es.
  if (/\b(?:sub|subs|subtitulad[oa]|subbed|vose)\b/.test(text)
    && !/\b(?:audio|dual|dub|doblado|latino|castellano)\b/.test(text)) return ['sub'];
  const patterns = {lat:/\b(?:latino|latam|lat)\b/, es:/\b(?:castellano|spanish|espanol|esp|spa)\b/, en:/\b(?:english|ingles|eng)\b/, fr:/\b(?:french|frances|vff|vfq|fra)\b/, de:/\b(?:german|aleman|deu|ger)\b/, it:/\b(?:italian|italiano|ita)\b/, pt:/\b(?:portugues|portuguese|brazilian|dublado|ptb|por)\b/, pl:/\b(?:polish|polski|polaco|pol)\b/, ja:/\b(?:japanese|japones|jpn)\b/, ko:/\b(?:korean|coreano|kor)\b/, zh:/\b(?:chinese|chino|zho|chi)\b/, hi:/\b(?:hindi|hin)\b/, ru:/\b(?:russian|ruso|rus)\b/, tr:/\b(?:turkish|turco|tur)\b/};
  const matches = Object.keys(patterns).filter(k => patterns[k].test(text));
  if (/\bespanol\s+latino\b/.test(text) && !/\bcastellano\b/.test(text)) {
    const index = matches.indexOf('es');
    if (index !== -1) matches.splice(index, 1);
  }
  return matches.length ? matches : ['unknown'];
}
function hitMatches(hit, cfg) {
  const languages = hitLanguages(hit);
  // El inglés sigue fuera y un «Latino + Inglés» no es un doblaje limpio.
  if (languages.includes('en') || languages.includes('dual')) return false;
  return LANGUAGES.some((lang) => languages.includes(lang)
    && (!Array.isArray(cfg?.streamLanguages) || cfg.streamLanguages.includes(lang)));
}
module.exports = { TYPES, LANGUAGES, SUBBED_ONLY, PROVIDER_LANGUAGES, providerType, hitLanguages, hitMatches };
