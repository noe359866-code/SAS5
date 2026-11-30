'use strict';

// Filtro conservador de URLs. No verifica el contenido ni identifica anuncios
// insertados dentro de una playlist o del propio vídeo.
//
// Además de la extensión en la ruta se aceptan dos formas medidas en los
// sitios del registro (19-11-2026), porque el reproductor declara el formato en
// vez de la extensión:
//   · token bajo `/m3u8/…` — el player propio de AnimeFLV
//     (`player.zilla-networks.com/m3u8/<token>`, master `#EXTM3U` verificado);
//   · un parámetro que es solo la extensión — UnLimPlay lo pide como
//     `cps.php?t=…&e=…&s=…&x=.m3u8`.
// El valor del parámetro tiene que ser exactamente la extensión: un `?u=<url>`
// de un relé sigue sin pasar.
const EXT = /\.(?:m3u8|mp4|m4v|webm)$/;
const EXT_ONLY = /^\.(?:m3u8|mp4|m4v|webm)$/;
const TOKEN_PATH = /\/(?:m3u8|hls)\/[a-z0-9_-]{8,}$/;
const MOVIEMASTER_HOST = /(?:^|\.)moviemaster\.lat$/i;
// Clips de relleno. Varios visores pintan un vídeo de muestra mientras el real
// sigue cifrado: Voe publica Big Buck Bunny en su HTML (`test-videos.co.uk`) y lo
// deja ahí cuando la descarga real no se ha resuelto. Ese `.mp4` responde 200 y
// es vídeo de verdad, así que el verificador lo aprobaría y Stremio reproduciría
// el corto en lugar de la película. Un enlace rechazado se nota; esto no.
const DEMO_HOST = /^(?:test-videos\.co\.uk|sample-videos\.com|filesamples\.com|samplelib\.com|media\.w3\.org)$/i;
const DEMO_PATH = /big[_-]?buck[_-]?bunny|\/(?:samples?|demo|placeholder|ejemplo)\//i;
const MOVIEMASTER_MEDIA_PATH = /^\/(?:s|g|p)\/[a-z0-9_.-]{6,}$/i;

function isDirectMedia(raw) {
  let u;
  try { u = new URL(String(raw || '')); } catch { return false; }
  if (!['https:', 'http:'].includes(u.protocol) || u.username || u.password) return false;
  if (/(?:^|\.)(?:ads?|adserver|adservice|advertising|doubleclick|adsterra)(?:\.|$)/i.test(u.hostname)) return false;
  let path;
  try { path = decodeURIComponent(u.pathname).toLowerCase(); } catch { return false; }
  // Indicadores inequívocos en componentes completos, no palabras dentro del
  // nombre de una película (por ejemplo The Advertiser o Ad Astra).
  if (/(?:^|\/)(?:ads?|advert|adverts|advertising|preroll|pre-roll|vast|vpaid)(?:\/|$)/.test(path)) return false;
  if (DEMO_HOST.test(u.hostname) || DEMO_PATH.test(path)) return false;
  if (EXT.test(path)) return true;
  if (/(?:^|\.)(?:mycdn\.me|okcdn\.ru)$/i.test(u.hostname) && u.searchParams.has('expires')) return true;
  if (MOVIEMASTER_HOST.test(u.hostname) && (MOVIEMASTER_MEDIA_PATH.test(path) || (/^\/(?:s|g|p)$/i.test(path) && u.search.length > 3))) return true;
  for (const value of u.searchParams.values()) if (EXT_ONLY.test(value)) return true;
  return TOKEN_PATH.test(path);
}
module.exports = { isDirectMedia };
