'use strict';

const cache = require('./cache');
const requestScope = require('./requestScope');
const { isDirectMedia } = require('./directMedia');
const { allPacked } = require('./mediaParse');

const VIMEOS_HOSTS = ['vimeos.net', 'vimeos.com', 'vimeos.zip', 'vimeos.xyz', 'vimeos.site', 'vimeos.org'];
const REFERER = 'https://vimeos.net/';
const HEADERS = { Referer: REFERER, Accept: '*/*' };
const THUMBNAIL_VTT_RE = /(?:^|[/?_-])(?:thumbnails?|thumbs?|sprites?|preview|storyboard)\.vtt(?:[?#]|$)/i;

function allowedVideoUrl(raw, extraHosts = []) {
  try {
    const url = new URL(raw);
    return url.protocol === 'https:' && !url.username && !url.password && !url.port && !url.hash
      && [...VIMEOS_HOSTS, ...extraHosts].some((host) => url.hostname === host || url.hostname.endsWith(`.${host}`));
  } catch { return false; }
}

/** Desempaquetador de Dean Edwards (el `eval(function(p,a,c,k,e,d)…)` de vimeos.net). */
function unpackPacked(html) {
  // La sustitución es O(n) en una pasada: permite embeds JWPlayer grandes (> 8M en count*len)
  // y páginas HTML de hasta 1 MiB (mismo límite que `fetchVimeosEmbedHtml`).
  const blocks = allPacked(html, 6, { maxInputBytes: 1024 * 1024, maxWork: 64 * 1024 * 1024 });
  return blocks.length ? blocks.join('\n') : '';
}

function isThumbnailTrack(block, url) {
  return /"kind"\s*:\s*"thumbnails?"/i.test(block) || THUMBNAIL_VTT_RE.test(String(url || ''));
}

/** .m3u8 y subtítulos .vtt dentro del JS desempaquetado (y respaldo del HTML crudo). */
function extractFromEmbedHtml(html) {
  const raw = String(html || '');
  const unpacked = unpackPacked(raw);
  const sources = unpacked ? [unpacked, raw] : [raw];
  const hlsSet = new Set();
  const subtitles = [];
  const subUrls = new Set();

  for (const chunk of sources) {
    const text = chunk.replace(/\\\//g, '/');
    for (const m of text.matchAll(/https?:\/\/[^\s"'\\<>]+\.m3u8[^\s"'\\<>]*/g)) {
      if (isDirectMedia(m[0])) hlsSet.add(m[0]);
    }
    for (const m of text.matchAll(/\{[^{}]*"file"\s*:\s*"(https?:\/\/[^"]+\.vtt[^"]*)"[^{}]*\}/g)) {
      const subUrl = m[1];
      if (subUrls.has(subUrl) || isThumbnailTrack(m[0], subUrl)) continue;
      subUrls.add(subUrl);
      const label = (m[0].match(/"label"\s*:\s*"([^"]*)"/) || [])[1] || 'Subtítulos';
      const lang = /span|esp|latino|castellano/i.test(label) ? 'es'
        : /ingl|engl/i.test(label) ? 'en' : 'und';
      subtitles.push({ url: subUrl, lang, title: label });
    }
    if (hlsSet.size && subtitles.length) break;
  }
  return { hls: [...hlsSet], subtitles };
}

// La firma declara instante de emisión (s) y validez en segundos (e).
function expiryOf(raw) {
  const params = new URL(raw).searchParams;
  const issued = Number(params.get('s'));
  const duration = Number(params.get('e'));
  return issued > 1e9 && duration > 0 && duration <= 7 * 86400 ? (issued + duration) * 1000 : null;
}
// Validación local (sin red) antes de gastar uno de los intentos de HLS.
function hlsCandidate(master) {
  if (typeof master !== 'string' || !allowedVideoUrl(master) || !isDirectMedia(master)
    || !/\.m3u8$/i.test(new URL(master).pathname)) return null;
  const expiresAt = expiryOf(master);
  return expiresAt && expiresAt <= Date.now() + 30_000 ? null : { master, expiresAt };
}

/**
 * Candidato sin sondeo.
 *
 * El addon ya no descarga manifiestos ni segmentos: solo valida la forma de la
 * URL (host conocido, extensión `.m3u8`, sin credenciales y con firma viva).
 * Así una búsqueda no gasta peticiones en el CDN y tampoco se descarta un
 * enlace que el CDN sirve al cliente pero niega al Worker.
 */
function vimeosMedia(master) {
  const candidate = hlsCandidate(master);
  return candidate ? { ...candidate, resolution: null } : null;
}

/**
 * Descarga el HTML de un embed Vimeos compartiendo caché y coalescencia entre
 * todos los proveedores (`spinflix`, `vimeus`, `videoapi`, familia `vidapi` y
 * los 7 sitios `vimeosJson`), evitando repetir 5-8 veces la misma subpetición.
 */
async function fetchVimeosEmbedHtml(embed, referer, http, headers = HEADERS) {
  const scoped = requestScope.flights('vimeos:html', null);
  if (scoped && scoped.has(embed)) return scoped.get(embed);
  return cache.coalesce(`load:vimeos:html:${embed}`, async () => {
    if (scoped && scoped.has(embed)) return scoped.get(embed);
    const html = await http.text(embed, { headers: { ...headers, Referer: referer }, maxBytes: 1024 * 1024 });
    if (scoped && typeof html === 'string' && html.length) {
      scoped.set(embed, html);
    }
    return html;
  });
}

function pickMediaFromParsed(parsed, tried) {
  if (!parsed || !Array.isArray(parsed.hls)) return null;
  for (const master of parsed.hls.filter((url) => !tried.has(url)).slice(0, 2)) {
    const media = vimeosMedia(master);
    if (!media) continue;
    return { ...media, subtitles: (parsed.subtitles || []).filter((entry) => allowedVideoUrl(entry.url)) };
  }
  return null;
}

/** Embed de Vimeos → primer `.m3u8` válido del HTML, sin abrir el manifiesto. */
async function resolveVimeosEmbed(embed, referer, http, tried = new Set()) {
  if (!allowedVideoUrl(embed, ['lamovie.link'])) return null;
  const scoped = requestScope.flights('vimeos:embed', null);
  if (scoped && scoped.has(embed)) {
    const picked = pickMediaFromParsed(scoped.get(embed), tried);
    if (picked) return picked;
  }
  const parsed = await cache.coalesce(`load:vimeos:embed:${embed}`, async () => {
    const html = await fetchVimeosEmbedHtml(embed, referer, http);
    const extracted = extractFromEmbedHtml(html);
    if (scoped && extracted.hls.length) {
      scoped.set(embed, extracted);
    }
    return extracted;
  });
  return pickMediaFromParsed(parsed, tried);
}

function vimeosCacheSeconds(expiresAt) {
  const remaining = expiresAt ? Math.floor((expiresAt - Date.now()) / 1000) - 30 : Infinity;
  return Math.max(0, Math.min(900, remaining));
}

module.exports = {
  REFERER, allowedVideoUrl, unpackPacked, extractFromEmbedHtml,
  hlsCandidate, vimeosMedia, fetchVimeosEmbedHtml, resolveVimeosEmbed, vimeosCacheSeconds,
};
