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
// Pelis182 puede publicar botones/servidores en varios idiomas. Estos códigos
// solo amplían esa fuente: el resto mantiene la política de audio del addon.
const PELIS182_LANGUAGES = [
  ...LANGUAGES, 'en', 'fr', 'de', 'it', 'pl', 'ja', 'ko', 'zh', 'hi', 'ru', 'tr',
  'nl', 'ar', 'sv', 'da', 'no', 'fi', 'cs', 'hu', 'ro', 'uk', 'el', 'he', 'th',
  'vi', 'id', 'ms', 'bn', 'ta', 'te', 'ml', 'fa', 'ur', 'fil', 'sr', 'hr', 'bg',
];
const PROVIDER_LANGUAGES = Object.fromEntries(DIRECT.map((key) => [
  key,
  SUBBED_ONLY.includes(key) ? ['sub']
    : (PT_DUBBED.includes(key) ? ['pt', 'lat']
      : (key === 'pelis182' ? PELIS182_LANGUAGES : LANGUAGES)),
]));
const AUDIO_CODE_ALIASES = {
  lat: 'lat', es: 'es', en: 'en', eng: 'en', fr: 'fr', fra: 'fr', fre: 'fr',
  de: 'de', deu: 'de', ger: 'de', it: 'it', ita: 'it', pt: 'pt', por: 'pt',
  pl: 'pl', pol: 'pl', ja: 'ja', jpn: 'ja', ko: 'ko', kor: 'ko', zh: 'zh',
  zho: 'zh', chi: 'zh', hi: 'hi', hin: 'hi', ru: 'ru', rus: 'ru', tr: 'tr',
  tur: 'tr', nl: 'nl', nld: 'nl', dut: 'nl', ar: 'ar', ara: 'ar', sv: 'sv',
  swe: 'sv', da: 'da', dan: 'da', no: 'no', nor: 'no', fi: 'fi', fin: 'fi',
  cs: 'cs', ces: 'cs', cze: 'cs', hu: 'hu', hun: 'hu', ro: 'ro', ron: 'ro',
  rum: 'ro', uk: 'uk', ukr: 'uk', el: 'el', ell: 'el', gre: 'el', he: 'he',
  heb: 'he', th: 'th', tha: 'th', vi: 'vi', vie: 'vi', id: 'id', ms: 'ms',
  msa: 'ms', bn: 'bn', ben: 'bn', ta: 'ta', tam: 'ta', te: 'te', tel: 'te',
  ml: 'ml', fa: 'fa', fas: 'fa', per: 'fa', ur: 'ur', urd: 'ur', fil: 'fil',
  sr: 'sr', srp: 'sr', hr: 'hr', hrv: 'hr', bg: 'bg', bul: 'bg',
};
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
  const explicitTag = /^([a-z]{2,3})(?:-([a-z0-9]{2,4}))?$/.exec(text.trim());
  if (explicitTag) {
    const [, base, region = ''] = explicitTag;
    if (base === 'es' && /^(?:mx|419|lat|la|ar|bo|br|bz|cl|co|cr|cu|do|ec|gt|hn|ni|pa|pe|pr|py|sv|uy|ve)$/.test(region)) return ['lat'];
    const mapped = AUDIO_CODE_ALIASES[base] || (base === 'spa' || base === 'esp' ? 'es' : null);
    if (mapped) return [mapped];
  }
  // Subtitulado sin doblaje: se admite como idioma propio, no como latino/es.
  if (/\b(?:sub|subs|subtitulad[oa]|subbed|vose)\b/.test(text)
    && !/\b(?:audio|dual|dub|doblado|latino|castellano)\b/.test(text)) return ['sub'];
  const patterns = {
    lat: /\b(?:latino|latam|lat)\b/,
    es: /\b(?:castellano|cast|cas|spanish|espanol|esp|spa)\b/,
    en: /\b(?:english|ingles|ing|eng)\b/,
    fr: /\b(?:french|frances|francais|vff|vfq|fra|fre)\b/,
    de: /\b(?:german|aleman|deutsch|deu|ger)\b/,
    it: /\b(?:italian|italiano|ita)\b/,
    pt: /\b(?:portugues|portuguese|brazilian|dublado|ptb|por)\b/,
    pl: /\b(?:polish|polski|polaco|pol)\b/,
    ja: /\b(?:japanese|japones|jpn)\b/,
    ko: /\b(?:korean|coreano|kor)\b/,
    zh: /\b(?:chinese|chino|mandarin|zho|chi)\b/,
    hi: /\b(?:hindi|hin)\b/,
    ru: /\b(?:russian|ruso|rus)\b/,
    tr: /\b(?:turkish|turco|tur)\b/,
    nl: /\b(?:dutch|neerlandes|holandes|nld|dut)\b/,
    ar: /\b(?:arabic|arabe|ara)\b/,
    sv: /\b(?:swedish|sueco|swe)\b/,
    da: /\b(?:danish|danes|dan)\b/,
    no: /\b(?:norwegian|noruego|nor)\b/,
    fi: /\b(?:finnish|finlandes|fin)\b/,
    cs: /\b(?:czech|checo|ces|cze)\b/,
    hu: /\b(?:hungarian|hungaro|hun)\b/,
    ro: /\b(?:romanian|rumano|ron|rum)\b/,
    uk: /\b(?:ukrainian|ucraniano|ukr)\b/,
    el: /\b(?:greek|griego|ell|gre)\b/,
    he: /\b(?:hebrew|hebreo|heb)\b/,
    th: /\b(?:thai|tailandes|tha)\b/,
    vi: /\b(?:vietnamese|vietnamita|vie)\b/,
    id: /\b(?:indonesian|indonesio)\b/,
    ms: /\b(?:malay|malayo|msa)\b/,
    bn: /\b(?:bengali|bangla|ben)\b/,
    ta: /\b(?:tamil|tam)\b/,
    te: /\b(?:telugu|tel)\b/,
    ml: /\b(?:malayalam|mal)\b/,
    fa: /\b(?:persian|farsi|persa|fas|per)\b/,
    ur: /\b(?:urdu|urd)\b/,
    fil: /\b(?:filipino|tagalog|fil)\b/,
    sr: /\b(?:serbian|serbio|srpski|srp)\b/,
    hr: /\b(?:croatian|croata|hrv)\b/,
    bg: /\b(?:bulgarian|bulgaro|bul)\b/,
  };
  const matches = Object.keys(patterns).filter(k => patterns[k].test(text));
  if (/\bespanol\s+latino\b/.test(text) && !/\bcastellano\b/.test(text)) {
    const index = matches.indexOf('es');
    if (index !== -1) matches.splice(index, 1);
  }
  return matches.length ? matches : ['unknown'];
}
function hitMatches(hit, cfg) {
  const languages = hitLanguages(hit);
  const provider = String(hit?.provider || '').toLowerCase();
  const supported = PROVIDER_LANGUAGES[provider] || LANGUAGES;
  // El audio inglés y los idiomas adicionales se exponen solo cuando el propio
  // adaptador declara esa capacidad; no cambia el filtro de las otras fuentes.
  if (provider !== 'pelis182' && (languages.includes('en') || languages.includes('dual'))) return false;
  const configured = Array.isArray(cfg?.streamLanguages) ? cfg.streamLanguages : supported;
  return supported.some((lang) => languages.includes(lang) && configured.includes(lang));
}
module.exports = { TYPES, LANGUAGES, SUBBED_ONLY, PROVIDER_LANGUAGES, providerType, hitLanguages, hitMatches };
