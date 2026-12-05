'use strict';

/**
 * Extractores de visores (players) que aparecen detrás de los sitios.
 *
 * Cada sitio de películas no sirve el vídeo: publica un `<iframe>` de un visor
 * intermedio. Este módulo abre **un** nivel de visor y devuelve las fuentes
 * directas. Nada de aquí se ejecuta en el navegador ni usa un navegador headless:
 * son peticiones HTTP al HTML público y lecturas del texto.
 *
 * Visores cubiertos y coste real (medido con `scripts/sites-probe.mjs`):
 *
 * | visor       | peticiones | método                                            |
 * |-------------|-----------:|---------------------------------------------------|
 * | byse        | 1          | API JSON + AES-256-GCM (`playback.key_parts`)     |
 * | mixdrop     | 1          | packer Dean Edwards → `MDCore.wurl`               |
 * | videohel    | 1          | `vurl`/`sources` en el HTML + packer               |
 * | streamtape  | 2          | `robotlink` + `/get_video?id=…&dl=1`              |
 * | vidhide     | 1          | packer Dean Edwards → claves `hls4`/`hls2`        |
 * | hglink / hgcloud / streamwish | 0 | **descartado**: su embed es un JS ofuscado que pide redirecciones y un token de Cloudflare; el coste supera el presupuesto por búsqueda |
 * | voe         | 0          | **descartado (medido 30-11-2026)**: el medio va cifrado con rutina propia; el `.mp4` del HTML es un clip de muestra |
 * | powvideo    | 0          | **descartado (medido 30-11-2026)**: Cloudflare 403 «Just a moment…» desde IP de centro de datos |
 *
 * Presupuesto: cada visor recibe su propio `providerHttp` con un tope de
 * peticiones; si se agota devuelve `reason: 'budget'` en vez de lanzar.
 */

const config = require('./config');
const cache = require('./cache');
const { isDirectMedia } = require('./directMedia');
const { providerHttp, stopProvider } = require('./providerHttp');
const { allPacked, fromPacker, normalizeMediaUrl, mediaKind, parseHlsManifest, decryptPlayback, playbackSources } = require('./mediaParse');

const REDIRECT_STATUSES = new Set([301, 302, 303, 307, 308]);
const THUMBNAIL_VTT_RE = /(?:^|[/?_-])(?:thumbnails?|thumbs?|sprites?|preview|storyboard)\.vtt(?:[?#]|$)/i;

const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';
const HTML_HEADERS = { 'User-Agent': UA, Accept: 'text/html,application/json;q=0.9,*/*;q=0.8', 'Accept-Language': 'es-MX,es;q=0.9' };
const MAX_HTML = 1024 * 1024;

const HOSTS = {
  byse: /(?:^|\.)byse[a-z0-9-]*\.(?:com|to|net|xyz|site)$/i,
  mixdrop: /(?:^|\.)(?:mixdrop|mxdrop)[a-z0-9-]*\.(?:co|to|top|click|com|ag|bz)$/i,
  mp4upload: /(?:^|\.)mp4upload\.com$/i,
  okru: /(?:^|\.)(?:ok\.ru|odnoklassniki\.ru)$/i,
  streamtape: /(?:^|\.)streamtape\.(?:com|net|to)$/i,
  // VidHide, VidHide Pro y FileLions son el mismo reproductor bajo dominios que
  // rotan; la lista de alias sale de `VidHideExtractor.kt` del proyecto
  // streamflix-reborn2/streamflix, que los resuelve con la misma receta.
  vidhide: /(?:^|\.)(?:vidhide[a-z0-9-]*|filelions?|dhtpre|peytonepre|moflix-stream|dingtezuni|dintezuvio|minochinos|morencius)\.(?:com|to|pro|click|sx|net|org|link)$/i,
  videohel: /(?:^|\.)(?:vpge\.link|videohel\.[a-z]+)$/i,
};
// Reconocidos para no gastar peticiones en ellos. La regla para estar aquí es
// una **sonda en `.probe/`**, no una corazonada: estar en esta lista cuesta cero
// peticiones y cierra la puerta a todo lo que no sea un `.m3u8`/`.mp4` directo,
// así que una entrada inventada no protege de nada — rechaza aportes buenos con
// `no-extractor`.
//
// Los cinco que quedan están medidos en `.probe/opacos.md` (sonda del 30-11-2026,
// `npm run probe:opacos`), y son tres historias distintas:
//
//   · Streamwish, HgLink y HgCloud: el mismo reproductor. El embed responde
//     **819 bytes**, título «Loading…» y un único `/main.js?v=1.1.9`, sin medio,
//     ni `<iframe>`, ni script en línea. El vídeo lo monta ese main.js.
//   · Voe: la página carga entera (125 KB) y el medio va en un JSON cifrado con
//     rutina propia. El único `.mp4` que aparece es un clip de muestra (Big Buck
//     Bunny), y por eso `isDirectMedia()` descarta los clips de relleno: servirlo
//     pasaría la verificación y Stremio reproduciría el corto.
//   · PowVideo: Cloudflare devuelve 403 «Just a moment…» desde una IP de centro
//     de datos, así que no se ve ni el HTML.
//
// Salieron de aquí la familia VidHide (su medio está en un packer de Dean
// Edwards, ver `vidhide` más abajo) y, antes, entradas que nadie había medido.
// Estar en esta lista cuesta cero peticiones y cierra la puerta a todo lo que no
// sea un `.m3u8`/`.mp4` directo, así que **la regla es una sonda en `.probe/`**.
const OPAQUE = /(?:^|\.)(?:hglink|hgcloud|streamwish|voe|powvideo)\.(?:to|com|sx|link|pro|org|net)$/i;

function hostOf(url) {
  try { return new URL(url).hostname; } catch { return ''; }
}

/** Qué extractor corresponde a un embed, o `null` si se descarta. */
function extractorFor(url) {
  const host = hostOf(url);
  if (!host) return null;
  if (HOSTS.byse.test(host)) return 'byse';
  if (HOSTS.mixdrop.test(host)) return 'mixdrop';
  if (HOSTS.mp4upload.test(host)) return 'mp4upload';
  if (HOSTS.okru.test(host)) return 'okru';
  if (HOSTS.streamtape.test(host)) return 'streamtape';
  if (HOSTS.vidhide.test(host)) return 'vidhide';
  if (HOSTS.videohel.test(host)) return 'videohel';
  if (OPAQUE.test(host)) return 'opaque';
  return null;
}

function decodeEscapedUrl(raw) {
  return String(raw || '')
    .replace(/\\\//g, '/')
    .replace(/\\u0026/gi, '&')
    .replace(/\\x26/gi, '&');
}

function sourcesFromHtml(html, page) {
  const raw = String(html || '');
  const packed = allPacked(raw, 6);
  const chunks = packed.length ? [...packed, raw] : [raw];
  const found = new Map();
  // Mismo filtro conservador que usa el resto del addon (dominio y ruta).
  const allowed = (url) => isDirectMedia(url);
  for (const text of chunks) {
    for (const match of text.matchAll(/(?:file|src|url|hls\d?|source)\s*[:=]\s*["']([^"']{8,600})["']/gi)) {
      const url = normalizeMediaUrl(decodeEscapedUrl(match[1]), page);
      const kind = url && mediaKind(url);
      if (url && kind && allowed(url) && !found.has(url)) found.set(url, kind);
      if (found.size >= 4) break;
    }
    if (found.size >= 4) break;
  }
  if (!found.size) {
    for (const text of chunks) {
      for (const match of text.matchAll(/https?:\/\/[^\s"'\\<>]+?\.(?:m3u8|mp4)[^\s"'\\<>]*/gi)) {
        const url = normalizeMediaUrl(decodeEscapedUrl(match[0]), page);
        const kind = url && mediaKind(url);
        if (url && kind && allowed(url) && !found.has(url)) found.set(url, kind);
        if (found.size >= 4) break;
      }
      if (found.size >= 4) break;
    }
  }
  const subtitles = [];
  for (const text of chunks) {
    for (const match of text.matchAll(/\{[^{}]{0,600}?"kind"\s*:\s*"(?:captions|subtitles)"[^{}]{0,600}?\}/gi)) {
      const file = /"file"\s*:\s*"([^"]+)"/i.exec(match[0])?.[1];
      const label = /"label"\s*:\s*"([^"]*)"/i.exec(match[0])?.[1] || 'Subtítulos';
      const url = normalizeMediaUrl(decodeEscapedUrl(file), page);
      if (url && /\.vtt$/i.test(new URL(url).pathname) && !THUMBNAIL_VTT_RE.test(url) && !subtitles.some((s) => s.url === url)) {
        const lang = /span|espa|latino|castellano/i.test(label) ? 'es'
          : /ingl|engl/i.test(label) ? 'en' : 'und';
        subtitles.push({ url, lang, title: label.slice(0, 60) });
      }
      if (subtitles.length >= 6) break;
    }
    if (subtitles.length >= 6) break;
  }
  return { sources: [...found].map(([url, kind]) => ({ url, kind })), subtitles };
}

function parseExpiryMs(value) {
  if (typeof value === 'number' && Number.isFinite(value)) {
    if (value > 1e12) return value;
    if (value > 1e9) return value * 1000;
    return null;
  }
  if (typeof value === 'string' && value.trim()) {
    const num = Number(value);
    if (Number.isFinite(num)) return parseExpiryMs(num);
    const parsed = Date.parse(value);
    return Number.isFinite(parsed) && parsed > 1e12 ? parsed : null;
  }
  return null;
}

function tracksFromPayload(payload, base) {
  const raw = Array.isArray(payload?.tracks) ? payload.tracks : [];
  const out = [];
  for (const track of raw) {
    if (!track || String(track.kind || '').toLowerCase() === 'thumbnails') continue;
    const url = normalizeMediaUrl(track.url || track.file || track.src, base);
    if (!url || THUMBNAIL_VTT_RE.test(url) || out.some((s) => s.url === url)) continue;
    if (!/\.(?:vtt|srt)(?:[?#]|$)/i.test(url)) continue;
    const label = String(track.label || '').trim() || 'Subtítulos';
    const rawLang = String(track.language || track.lang || label).toLowerCase();
    const lang = /^(?:es|spa)|span|espa|latino|castellano/i.test(rawLang) ? 'es'
      : /^(?:pt|por)|portug/i.test(rawLang) ? 'pt'
        : /^(?:en|eng)|ingl/i.test(rawLang) ? 'en' : 'und';
    out.push({ url, lang, title: label.slice(0, 60) });
    if (out.length >= 6) break;
  }
  return out;
}

// ── Visores ──────────────────────────────────────────────────────────────

async function byse(embed, http) {
  // El código va tras `/e/` o `/embed/`; detrás puede venir el nombre del
  // archivo (`/e/<code>/sm1nda-1080-cas`), que no es el código.
  const parts = new URL(embed).pathname.split('/').filter(Boolean);
  const at = parts.findIndex((part) => /^(?:e|embed)$/i.test(part));
  const code = (at >= 0 ? parts[at + 1] : parts[parts.length - 1]) || '';
  if (!code || !/^[a-z0-9]{6,40}$/i.test(code)) return { sources: [], reason: 'no-code' };
  const origin = new URL(embed).origin;
  const data = await http.json(`${origin}/api/videos/${encodeURIComponent(code)}`, { headers: HTML_HEADERS, maxBytes: MAX_HTML });
  if (!data || !data.playback) return { sources: [], reason: 'no-playback' };
  const payload = await decryptPlayback(data.playback);
  if (!payload) return { sources: [], reason: 'undecryptable' };
  const sources = playbackSources(payload, embed);
  const subtitles = tracksFromPayload(payload, embed);
  const expiresAt = parseExpiryMs(data.playback.expires_at ?? payload.expires_at);
  return {
    sources,
    subtitles,
    ...(expiresAt ? { expiresAt } : {}),
    title: String(data.title || ''),
    reason: sources.length ? null : 'no-source',
  };
}

async function mixdrop(embed, http) {
  const html = await http.text(embed, { headers: { ...HTML_HEADERS, Referer: new URL(embed).origin + '/' }, maxBytes: MAX_HTML });
  const unpacked = allPacked(html, 6).join('\n') || html;
  const sources = [];
  const seen = new Set();
  for (const text of unpacked === html ? [html] : [unpacked, html]) {
    for (const key of ['wurl', 'furl']) {
      const raw = new RegExp(`MDCore\\.${key}\\s*=\\s*["']([^"']+)["']`).exec(text)?.[1];
      const url = normalizeMediaUrl(raw, embed);
      if (url && mediaKind(url) && isDirectMedia(url) && !seen.has(url)) {
        seen.add(url);
        sources.push({ url, kind: mediaKind(url) });
      }
    }
    if (sources.length) break;
  }
  return { sources, reason: sources.length ? null : 'no-source' };
}

function streamtapeRobotJs(html) {
  // Variantes modernas construyen `robotlink.innerHTML = '//host/get_video?...' + ('xcd...').substring(N)`.
  const m = /getElementById\(\s*['"](?:norobotlink|robotlink)['"]\s*\)\.innerHTML\s*=\s*['"]([^'"]+)['"]\s*\+\s*\(\s*['"]([^'"]+)['"]\s*\)\.substring\(\s*(\d+)\s*\)(?:\.substring\(\s*(\d+)\s*\))?/i.exec(String(html || ''));
  if (!m) return '';
  let suffix = m[2].slice(Number(m[3]) || 0);
  if (m[4] !== undefined) suffix = suffix.slice(Number(m[4]) || 0);
  return `${m[1]}${suffix}`;
}

async function streamtape(embed, http) {
  const origin = new URL(embed).origin;
  const html = await http.text(embed, { headers: { ...HTML_HEADERS, Referer: `${origin}/` }, maxBytes: MAX_HTML });
  const jsRobot = streamtapeRobotJs(html);
  const robot = jsRobot || /id="robotlink"[^>]*>([^<]*)</i.exec(html)?.[1] || '';
  const id = /\/e\/([a-z0-9]+)/i.exec(new URL(embed).pathname)?.[1] || '';
  const built = robot ? normalizeMediaUrl(robot.startsWith('http') ? robot : `https:${robot}`, embed) : null;
  if (built && mediaKind(built) && isDirectMedia(built)) {
    return { sources: [{ url: built, kind: mediaKind(built) }] };
  }
  // Segundo paso documentado: /get_video?id=<robot>&dl=1 devuelve el enlace final
  // (en cuerpo de texto plano o mediante 302 Location, ya que `providerHttp` usa `redirect: 'manual'`).
  let targetUrl = '';
  if (jsRobot && built && /[?&]token=/.test(built)) {
    targetUrl = `${built}${built.includes('?') ? '&' : '?'}stream=1`;
  } else {
    const token = /[?&]id=([^&]+)/.exec(robot || '')?.[1] || id;
    if (!token) return { sources: [], reason: 'no-robot' };
    targetUrl = `${origin}/get_video?id=${encodeURIComponent(token)}&dl=1`;
  }
  let rawFinal = '';
  try {
    rawFinal = await http.text(targetUrl, {
      headers: { ...HTML_HEADERS, Referer: embed }, maxBytes: 64 * 1024,
    });
  } catch (err) {
    if (REDIRECT_STATUSES.has(err?.status) && err.location) {
      rawFinal = err.location;
    } else {
      throw err;
    }
  }
  const url = normalizeMediaUrl(String(rawFinal || '').trim(), targetUrl);
  const valid = url && mediaKind(url) && isDirectMedia(url);
  return { sources: valid ? [{ url, kind: mediaKind(url) }] : [], reason: valid ? null : 'no-source' };
}

async function videohel(embed, http) {
  const html = await http.text(embed, { headers: { ...HTML_HEADERS, Referer: new URL(embed).origin + '/' }, maxBytes: MAX_HTML });
  const { sources, subtitles } = sourcesFromHtml(html, embed);
  // El reproductor rellena `vurl` desde su propia API; lo que trae el HTML
  // puede ser un ejemplo comentado. Si la URL no está clara, se descarta.
  // Se busca en el texto desempaquetado (y en el HTML crudo) para no descartar
  // enlaces legítimos que venían dentro de un packer Dean Edwards.
  if (!sources.length) return { sources: [], reason: 'no-source' };
  const unpacked = allPacked(html, 6).join('\n');
  const searchable = unpacked ? `${unpacked}\n${html}` : String(html || '');
  const usable = sources.filter((source) => {
    const needle = source.url.split('?')[0];
    const index = searchable.indexOf(needle);
    if (index < 0) return false;
    const before = searchable.slice(Math.max(0, index - 400), index);
    return !before.includes('/*') || before.lastIndexOf('*/') > before.lastIndexOf('/*');
  });
  return { sources: usable, subtitles, reason: usable.length ? null : 'commented-out' };
}

async function mp4upload(embed, http, referer) {
  const origin = new URL(embed).origin;
  const html = await http.text(embed, {
    headers: { ...HTML_HEADERS, Referer: referer || `${origin}/` },
    maxBytes: MAX_HTML,
  });
  const packed = allPacked(html, 6).join('\n');
  const text = packed ? `${packed}\n${html}` : String(html || '');
  const heightMatch = /\bheight\s*[:=]\s*["']?(2160|1440|1080|720|480|360)\b/i.exec(text)
    || /\b(2160|1440|1080|720|480|360)p\b/i.exec(String(html).slice(0, 4000));
  const resLabel = heightMatch ? `${heightMatch[1]}p` : '';
  const sources = [];
  const seen = new Set();
  for (const match of text.matchAll(/(?:src|file)\s*:\s*["'](https?:\/\/[^"']+\.(?:mp4|m3u8)[^"']*)["']/gi)) {
    const url = normalizeMediaUrl(decodeEscapedUrl(match[1]), embed);
    const kind = url && mediaKind(url);
    if (url && kind && isDirectMedia(url) && !seen.has(url)) {
      seen.add(url);
      sources.push({ url, kind, ...(resLabel ? { label: resLabel } : {}) });
    }
  }
  if (!sources.length) {
    const parsed = sourcesFromHtml(html, embed);
    for (const s of parsed.sources) {
      if (!seen.has(s.url)) {
        seen.add(s.url);
        sources.push({ ...s, ...(resLabel ? { label: resLabel } : {}) });
      }
    }
  }
  return { sources, reason: sources.length ? null : 'no-source' };
}

const OKRU_RANK = { ultra: 8, quad: 7, full: 6, hd: 5, sd: 4, low: 3, lowest: 2, mobile: 1 };
const OKRU_RES = { ultra: '2160p', quad: '1440p', full: '1080p', hd: '720p', sd: '480p', low: '360p', lowest: '240p', mobile: '144p' };

function decodeHtmlEntities(raw) {
  return String(raw || '')
    .replace(/&quot;/g, '"')
    .replace(/&#34;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&#39;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&');
}

async function okru(embed, http, referer) {
  const html = await http.text(embed, {
    headers: { ...HTML_HEADERS, Referer: referer || 'https://ok.ru/' },
    maxBytes: MAX_HTML,
  });
  const optAttr = /data-options="([^"]+)"/i.exec(html)?.[1] || /data-options='([^']+)'/i.exec(html)?.[1] || '';
  if (!optAttr) return { sources: [], reason: 'no-options' };
  let metadata = null;
  try {
    const outer = JSON.parse(decodeHtmlEntities(optAttr));
    const metaRaw = outer?.flashvars?.metadata;
    metadata = typeof metaRaw === 'string' ? JSON.parse(metaRaw) : metaRaw;
  } catch {
    return { sources: [], reason: 'bad-options' };
  }
  const videos = Array.isArray(metadata?.videos) ? metadata.videos : [];
  const ranked = videos
    .filter((v) => v && !v.disallowed && typeof v.url === 'string' && /^https?:\/\//.test(v.url))
    .sort((a, b) => (OKRU_RANK[String(b.name || '').toLowerCase()] || 0) - (OKRU_RANK[String(a.name || '').toLowerCase()] || 0));
  const sources = [];
  for (const v of ranked.slice(0, 2)) {
    const url = normalizeMediaUrl(v.url, embed);
    if (!url || !isDirectMedia(url)) continue;
    const key = String(v.name || '').toLowerCase();
    sources.push({ url, kind: 'mp4', label: OKRU_RES[key] || '' });
  }
  const hlsUrl = normalizeMediaUrl(metadata?.ondemandHls || metadata?.hlsManifestUrl || '', embed);
  if (!sources.length && hlsUrl && mediaKind(hlsUrl) === 'hls' && isDirectMedia(hlsUrl)) {
    sources.push({ url: hlsUrl, kind: 'hls', label: '' });
  }
  return { sources, reason: sources.length ? null : 'no-source' };
}

/**
 * VidHide y su familia (VidHide Pro, FileLions).
 *
 * El medio no aparece en el HTML: la página evalúa un packer de Dean Edwards y
 * el reproductor guarda ahí las variantes, bajo claves `hls1`…`hls4`. Se
 * desempaqueta con `fromPacker` —que ya vive en `lib/mediaParse.js` y trae sus
 * propios topes de CPU— y se leen esas claves de mayor a menor. La URL puede
 * venir relativa (`/hls/…`), así que se resuelve contra el embed.
 *
 * Receta tomada de `VidHideExtractor.kt` (streamflix-reborn2/streamflix), que
 * resuelve estos dominios en Android del mismo modo: packer + `hls4`/`hls2`. De
 * allí sale también el `Origin` de la cabecera, que algunos de estos visores
 * exigen para no devolver el reproductor vacío.
 *
 * Una petición. Sin WebView ni criptografía propia.
 */
async function vidhide(embed, http, referer) {
  const origin = new URL(embed).origin;
  const html = await http.text(embed, {
    headers: { ...HTML_HEADERS, Origin: origin, Referer: referer || `${origin}/` },
    maxBytes: MAX_HTML,
  });
  const blocks = allPacked(html, 6);
  const text = blocks.length ? blocks.join('\n') : fromPacker(html);
  // Sin packer no hay dónde rascar: sigue siendo el muro JS que se creía.
  if (!text) return { sources: [], reason: 'opaque-player' };
  const variants = [];
  const seen = new Set();
  for (const match of text.matchAll(/["'](hls)(\d+)["']\s*:\s*["']([^"']{8,600})["']/gi)) {
    const url = normalizeMediaUrl(decodeEscapedUrl(match[3]), embed);
    const kind = url && mediaKind(url);
    if (!url || !kind || !isDirectMedia(url) || seen.has(url)) continue;
    seen.add(url);
    variants.push({ rank: Number(match[2]) || 0, url, kind });
  }
  // `hls4` es la variante más alta que publica este reproductor, y el addon
  // sirve la primera fuente: el orden importa.
  variants.sort((a, b) => b.rank - a.rank);
  const parsed = sourcesFromHtml(text, embed);
  const sources = variants.length ? variants.map(({ url, kind }) => ({ url, kind })) : parsed.sources;
  const subtitles = parsed.subtitles || [];
  return { sources, subtitles, reason: sources.length ? null : 'no-source' };
}

const EXTRACTORS = { byse, mixdrop, mp4upload, okru, streamtape, vidhide, videohel };

/**
 * Intento genérico para un visor **sin** extractor dedicado.
 *
 * Abre la página y busca el medio con el mismo escáner que usa el resto del
 * addon (`sourcesFromHtml`, que además desempaqueta packers de Dean Edwards):
 * patrones `file:`/`src:`/`url:`/`hls:` cuya URL pase `isDirectMedia`. No
 * entiende de tokens ni de ofuscaciones, así que sirve para los visores que
 * publican el medio en el HTML y no para los que lo cargan por JavaScript —la
 * lista `OPAQUE`, que el repo ya midió y descartó.
 *
 * Es una función aparte y no un respaldo dentro de `extractEmbed()` a propósito:
 * cambiar el comportamiento de `extractEmbed` habría metido una petición extra en
 * cada fuente que ya la llama, con presupuestos medidos. Aquí la llama quien la
 * quiere —la fuente `comunidad` y el verificador de aportes.
 *
 * Una petición. Mismo contrato que `extractEmbed`: devuelve `{ ok, sources,
 * reason }` y relanza solo cuando `stopProvider` lo pide (403, timeout, reto),
 * para que quien llama pueda distinguir «enlace muerto» de «no encontré medio».
 */
async function extractGeneric(embed, { timeoutMs = config.streamProviderTimeoutMs, referer, headers } = {}) {
  const known = extractorFor(embed);
  if (known === 'opaque') return { ok: false, extractor: 'generic', sources: [], reason: 'opaque-player' };
  if (known) return { ok: false, extractor: known, sources: [], reason: 'has-dedicated-extractor' };

  const http = providerHttp(timeoutMs, 2);
  try {
    const origin = new URL(embed).origin;
    const html = await http.text(embed, {
      headers: { ...HTML_HEADERS, Referer: referer || `${origin}/`, ...(headers || {}) },
      maxBytes: MAX_HTML,
    });
    const parsed = sourcesFromHtml(html, embed);
    const sources = Array.isArray(parsed?.sources) ? parsed.sources : [];
    return {
      ok: sources.length > 0,
      extractor: 'generic',
      sources,
      subtitles: parsed?.subtitles || [],
      reason: sources.length ? null : 'no-source',
    };
  } catch (err) {
    if (stopProvider(err)) throw err;
    return {
      ok: false,
      extractor: 'generic',
      sources: [],
      reason: err?.status ? `http-${err.status}` : 'fetch-error',
    };
  }
}

/**
 * Extrae fuentes de un embed. Devuelve `{ ok, sources, reason }` y nunca lanza
 * por un fallo del visor: el proveedor decide qué hacer con el motivo.
 */
async function extractEmbed(embed, { provider = 'embed', timeoutMs = config.streamProviderTimeoutMs, referer, headers } = {}) {
  const name = extractorFor(embed);
  if (!name) return { ok: false, sources: [], reason: 'unsupported-host' };
  if (name === 'opaque') return { ok: false, sources: [], reason: 'opaque-player' };
  const flightKey = `extract:${name}:${embed}`;
  return cache.coalesce(flightKey, async () => {
    const http = providerHttp(timeoutMs, 4, headers || {});
    try {
      const result = await EXTRACTORS[name](embed, http, referer);
      return {
        ok: result.sources.length > 0,
        extractor: name,
        sources: result.sources,
        subtitles: result.subtitles || [],
        ...(result.expiresAt ? { expiresAt: result.expiresAt } : {}),
        reason: result.reason || null,
      };
    } catch (err) {
      if (stopProvider(err)) throw err;
      return { ok: false, extractor: name, sources: [], reason: err?.status ? `http-${err.status}` : 'fetch-error' };
    }
  });
}

/** Comprueba que un HLS responde y devuelve la variante de mayor calidad. */
async function probeHls(url, { timeoutMs = config.streamProviderTimeoutMs, referer, headers } = {}) {
  const http = providerHttp(timeoutMs, 2);
  // `headers` permite al verificador pedir el manifiesto con cabeceras de
  // navegador en sus reintentos; los llamadores de toda la vida no la pasan.
  const text = await http.text(url, { headers: { ...HTML_HEADERS, ...(referer ? { Referer: referer } : {}), ...(headers || {}) }, maxBytes: 256 * 1024 });
  const manifest = parseHlsManifest(text, url);
  if (!manifest) return { ok: false, reason: 'not-hls' };
  if (manifest.type === 'master') {
    return { ok: true, kind: 'hls', resolution: manifest.best?.height ? `${manifest.best.height}p` : null,
      audio: manifest.best?.audio?.map((a) => a.language) || [], variant: manifest.best?.uri || null };
  }
  return { ok: true, kind: 'hls', resolution: null, audio: [], segments: manifest.segments.length };
}

module.exports = { UA, HTML_HEADERS, extractorFor, extractEmbed, extractGeneric, sourcesFromHtml, probeHls, EXTRACTORS, HOSTS, OPAQUE };
