'use strict';

/**
 * videoapi.la (y espejos `videoapp.mov` / `videoapp.zip`) — API de embeds por
 * TMDb ID (`/e/movie/<id>`, `/e/tv/<id>/<S>/<E>` y `/e/anime/<id>/<S>/<E>`).
 *
 * Comparte el mismo reproductor y visor Vimeos que `pelisjuanita.js`:
 *   1. `GET https://videoapi.la/e/movie/<tmdb_id>` (o `/e/tv/<tmdb_id>/<S>/<E>`)
 *      con `Referer: https://videoapi.la/` → `<iframe id="frame">` de `vimeos.net`.
 *   2. El embed de Vimeos entrega el HLS firmado (`master.m3u8?t=…&e=…`),
 *      declara la versión en `subDub` (`sub`, `lat`, `dub`, `cas`) y publica los
 *      subtítulos `.vtt` en `default_subs`.
 *   3. Si `videoapi.la` sufre un fallo de red o 5xx (distinto de 404), cae a
 *      `videoapp.mov` / `videoapp.zip` con su `Referer` correspondiente.
 */

const config = require('../config');
const { providerHttp, isNotFound } = require('../providerHttp');
const { UA } = require('../extractors');
const { fetchVimeosEmbedHtml } = require('../vimeos');
const { audioOf, frameOf, subDubOf, mediaOfEmbed } = require('./pelisjuanita');

const BASE = 'https://videoapi.la';
const MIRRORS = [BASE, 'https://videoapp.mov', 'https://videoapp.zip'];
const HEADERS = {
  'User-Agent': UA,
  Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
  'Accept-Language': 'es-MX,es;q=0.9',
};
const MAX_HTML = 1024 * 1024;

function playerUrlOf(resolved, base = BASE, kindOverride = null) {
  const tmdbId = Number(resolved?.tmdbId);
  if (!Number.isSafeInteger(tmdbId) || tmdbId <= 0) return null;
  if (resolved.mediaType === 'movie') return `${base}/e/movie/${tmdbId}`;
  const season = Number(resolved?.season);
  const episode = Number(resolved?.episode);
  if (!(season > 0 && episode > 0)) return null;
  const routeKind = kindOverride || 'tv';
  return `${base}/e/${routeKind}/${tmdbId}/${season}/${episode}`;
}

async function fetchFrameFromHubs(http, resolved, routeKind) {
  let lastError = null;
  for (const hub of MIRRORS) {
    const url = playerUrlOf(resolved, hub, routeKind);
    if (!url) return null;
    try {
      const page = await http.text(url, { headers: { ...HEADERS, Referer: `${hub}/` }, maxBytes: MAX_HTML });
      const frame = frameOf(page);
      if (frame) return { frame, referer: `${hub}/` };
      // Página vacía o lander sin aviso de «no encontrado»: intentar el espejo.
      if (/not\s+found|no\s+encontrad/i.test(String(page || ''))) return { frame: null, referer: `${hub}/` };
      if (String(page || '').trim().length > 0) return { frame: null, referer: `${hub}/` };
    } catch (err) {
      if (isNotFound(err, url)) return { frame: null, referer: `${hub}/` };
      lastError = err;
    }
  }
  if (lastError) throw lastError;
  return { frame: null, referer: `${BASE}/` };
}

async function searchVideoApi(_query, resolved, queryTitle, timeoutMs = config.streamProviderTimeoutMs) {
  if (!resolved) return { skipped: 'identity-required' };
  if (queryTitle && resolved.title && queryTitle !== resolved.title) return { skipped: 'alternative-already-checked' };
  const series = resolved.mediaType !== 'movie';
  if (series && !(Number(resolved.season) > 0 && Number(resolved.episode) > 0)) return { skipped: 'episode-required' };
  const playerUrl = playerUrlOf(resolved);
  if (!playerUrl) return { hits: [], reason: 'no-tmdb-id' };

  const http = providerHttp(timeoutMs, 6);

  let found = await fetchFrameFromHubs(http, resolved, 'tv');
  if (!found?.frame && series && resolved.isAnime) {
    found = await fetchFrameFromHubs(http, resolved, 'anime');
  }
  if (!found?.frame) return { hits: [], reason: 'no-players' };

  let embed;
  try {
    embed = await fetchVimeosEmbedHtml(found.frame, found.referer, http, { ...HEADERS, Accept: 'text/html' });
  } catch (err) {
    if (isNotFound(err, found.frame)) return { hits: [], reason: 'no-extractable-embed' };
    throw err;
  }

  const audio = audioOf(subDubOf(embed));
  const media = mediaOfEmbed(embed);
  if (!media) return { hits: [], reason: 'no-extractable-embed' };
  if (!audio) return { hits: [], reason: 'audio-unverified', notes: { subDub: subDubOf(embed) || null } };

  const ep = series ? ` S${String(resolved.season).padStart(2, '0')}E${String(resolved.episode).padStart(2, '0')}` : '';
  return {
    hits: [{
      provider: 'videoapi',
      playbackOrigin: new URL(found.frame).origin,
      title: `${resolved.title || 'VideoAPI'}${ep} VideoAPI`,
      url: media.master,
      quality: 'HLS',
      resolution: media.resolution || null,
      audioLabel: audio,
      ...(media.expiresAt ? { expiresAt: media.expiresAt } : {}),
      subtitles: media.subtitles || [],
    }],
  };
}

module.exports = {
  BASE,
  MIRRORS,
  playerUrlOf,
  searchVideoApi,
};
