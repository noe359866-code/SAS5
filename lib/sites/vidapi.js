'use strict';

/**
 * Familia de sitios «vidapi» (tema `popr`) con API REST `/api/rest/v1` y
 * reproductor `videoapp.mov` → visor `vimeos.net`:
 *   - `pelisjuanita.org`
 *   - `allcalidad.cc`
 *   - `cinehax.org`
 *   - `cuevana3.fi`
 *   - `pelispedia.nl`
 *
 * Todos exponen el mismo contrato:
 *   1. `GET /api/rest/v1/search?q=<título>&page=<N>` → `{ items: [{ kind, slug, title, year, tmdb_id, catalog_item_id }] }`
 *   2. Series: `/api/rest/v1/episode-seasons?item_id=<id>` y `/api/rest/v1/episodes?item_id=<id>&season=<N>` → `player_url`
 *   3. Películas: `https://videoapp.mov/e/movie/<tmdb_id>` con `Referer: <base>/`
 *   4. Visor Vimeos (`<iframe id="frame">`) → HLS firmado (`master.m3u8`), `subDub` y `default_subs`.
 */

const config = require('../config');
const { providerHttp, isNotFound } = require('../providerHttp');
const { UA } = require('../extractors');
const { titleScore, catalogYear } = require('../providerTitles');
const { allowedVideoUrl, extractFromEmbedHtml, fetchVimeosEmbedHtml, vimeosMedia } = require('../vimeos');
const { decodeEntities } = require('./vimeosJson');

const PLAYER = 'https://videoapp.mov';
const HEADERS = {
  'User-Agent': UA,
  Accept: 'application/json,text/html;q=0.9,*/*;q=0.8',
  'Accept-Language': 'es-MX,es;q=0.9',
};
const MAX_JSON = 1024 * 1024;
const MAX_HTML = 1024 * 1024;

const SERIES_KINDS = new Set(['serie', 'series', 'anime', 'tv']);
const AUDIO_LABELS = {
  sub: 'Subtitulado',
  subtitulado: 'Subtitulado',
  subs: 'Subtitulado',
  lat: 'Latino',
  latino: 'Latino',
  dub: 'Latino',
  doblado: 'Latino',
  cas: 'Castellano',
  castellano: 'Castellano',
};

const kindOf = (value) => String(value || '').toLowerCase().trim();

function audioOf(value) {
  return AUDIO_LABELS[kindOf(value)] || '';
}

function candidatesOf(payload) {
  const items = payload?.items || payload?.data?.items;
  if (!Array.isArray(items)) return [];
  return items.map((item) => ({
    url: item.url || null,
    title: decodeEntities(item.title).trim(),
    year: catalogYear(item),
    kind: SERIES_KINDS.has(kindOf(item.kind)) ? 'series' : 'movie',
    tmdbId: Number(item.tmdb_id) || null,
    itemId: Number(item.catalog_item_id) || null,
    slug: item.slug || null,
  })).filter((item) => item.title && (item.tmdbId || item.itemId));
}

function pick(candidates, resolved) {
  if (!Array.isArray(candidates)) return null;
  const wanted = [
    resolved?.title,
    resolved?.altTitle,
    ...(Array.isArray(resolved?.aliases) ? resolved.aliases : []),
  ].map((value) => String(value || '').trim()).filter(Boolean);
  const wantedTmdb = Number(resolved?.tmdbId);
  const hasTmdb = Number.isSafeInteger(wantedTmdb) && wantedTmdb > 0;
  if (!wanted.length && !hasTmdb) return null;
  const kind = resolved.mediaType === 'movie' ? 'movie' : 'series';
  const year = Number(resolved.year) || null;
  if (hasTmdb) {
    const exactId = candidates.find((item) => item.kind === kind && item.tmdbId === wantedTmdb);
    if (exactId) return exactId;
  }
  let best = null;
  for (const item of candidates) {
    if (item.kind !== kind) continue;
    const score = titleScore([item.title], wanted);
    if (score === 0) continue;
    const distance = year && item.year ? Math.abs(item.year - year) : 99;
    if (score < 2 && distance > 1) continue;
    const rank = score * 100 - distance;
    if (!best || rank > best.rank) best = { item, rank };
  }
  if (best && year && best.item.year && Math.abs(best.item.year - year) > 1) return null;
  return best?.item || null;
}

function playerUrlOf(candidate, playerBase = PLAYER) {
  const id = Number(candidate?.tmdbId);
  return Number.isSafeInteger(id) && id > 0 ? `${playerBase}/e/movie/${id}` : null;
}

function episodeOf(episodes, resolved) {
  const list = Array.isArray(episodes) ? episodes : [];
  const season = Number(resolved?.season);
  const episode = Number(resolved?.episode);
  if (!(season > 0 && episode > 0)) return null;
  const found = list.find((item) => Number(item.season) === season && Number(item.episode) === episode);
  if (!found || found.playable === false) return null;
  const url = typeof found.player_url === 'string' ? found.player_url : '';
  return /^https:\/\/videoapp\.(?:mov|zip)\/e\//.test(url) ? { url, title: found.title || null } : null;
}

function seasonOf(payload, resolved) {
  const list = Array.isArray(payload?.seasons) ? payload.seasons : [];
  const season = Number(resolved?.season);
  if (!(season > 0) || !list.length) return null;
  return list.find((item) => Number(item.season) === season) || null;
}

function frameOf(html) {
  const text = String(html || '');
  const match = /<iframe\b[^>]*\bid\s*=\s*["']frame["'][^>]*>/i.exec(text)
    || /<iframe\b[^>]*\bsrc\s*=\s*["']([^"']*vimeos[^"']*)["']/i.exec(text);
  if (!match) return null;
  const src = (match[1] || (/\bsrc\s*=\s*["']([^"']+)["']/i.exec(match[0]) || [])[1] || '').replace(/&amp;/g, '&');
  return src && allowedVideoUrl(src) ? src : null;
}

function subDubOf(html) {
  const match = /["']?subDub["']?\s*:\s*["']([a-z]{2,12})["']/i.exec(String(html || ''));
  return match ? match[1] : '';
}

function subtitlesOfEmbed(html) {
  const out = [];
  const re = /\{[^{}]*?"(?:url|file)"\s*:\s*"(https?:[^"]+\.vtt[^"]*)"[^{}]*?\}/gi;
  let match;
  while ((match = re.exec(String(html || ''))) !== null) {
    if (!allowedVideoUrl(match[1])) continue;
    const block = match[0];
    if (/"kind"\s*:\s*"thumbnails?"/i.test(block) || /(?:^|[/?_-])(?:thumbnails?|thumbs?|sprites?)\.vtt(?:[?#]|$)/i.test(match[1])) continue;
    const label = (/"lang"\s*:\s*"([^"]+)"/i.exec(block) || /"label"\s*:\s*"([^"]+)"/i.exec(block) || [])[1] || '';
    const code = /span|esp|latino|castellano/i.test(label) ? 'es' : /ingl|engl/i.test(label) ? 'en' : 'und';
    if (!out.some((entry) => entry.url === match[1])) out.push({ url: match[1], lang: code, title: label || 'Subtítulos' });
  }
  return out;
}

function mediaOfEmbed(html) {
  const { hls, subtitles } = extractFromEmbedHtml(html);
  const all = subtitles.length ? subtitles.filter((entry) => allowedVideoUrl(entry.url)) : subtitlesOfEmbed(html);
  for (const master of hls.slice(0, 2)) {
    const media = vimeosMedia(master);
    if (media) return { ...media, subtitles: all };
  }
  return null;
}

const unwrap = (payload) => payload?.data ?? payload;

function createVidapiProvider({ key, name, base, player = PLAYER, maxRequests = 8 }) {
  async function search(_query, resolved, queryTitle, timeoutMs = config.streamProviderTimeoutMs) {
    if (!resolved) return { skipped: 'identity-required' };
    if (queryTitle && queryTitle !== resolved.title) return { skipped: 'alternative-already-checked' };
    const series = resolved.mediaType !== 'movie';
    if (series && !(Number(resolved.season) > 0 && Number(resolved.episode) > 0)) return { skipped: 'episode-required' };
    const titles = [resolved.title, resolved.altTitle].map((value) => String(value || '').trim()).filter(Boolean);
    if (!titles.length) return { skipped: 'identity-required' };
    const http = providerHttp(timeoutMs, maxRequests);

    let chosen = null;
    for (const title of titles.slice(0, 2)) {
      for (const page of [1, 2]) {
        const url = `${base}/api/rest/v1/search?q=${encodeURIComponent(title)}&page=${page}`;
        let text;
        try {
          text = await http.text(url, { headers: { ...HEADERS, Accept: 'application/json' }, maxBytes: MAX_JSON });
        } catch (err) {
          if (isNotFound(err, url)) continue;
          throw err;
        }
        let payload = null;
        try { payload = JSON.parse(text); } catch { payload = null; }
        chosen = pick(candidatesOf(payload), resolved);
        if (chosen) break;
        if (!payload?.pagination?.has_next) break;
      }
      if (chosen) break;
    }
    if (!chosen) return { hits: [], reason: 'no-match' };

    let targetPlayerUrl = null;
    if (!series) {
      targetPlayerUrl = playerUrlOf(chosen, player);
      if (!targetPlayerUrl) return { hits: [], reason: 'no-tmdb-id' };
    } else {
      if (!chosen.itemId) return { hits: [], reason: 'no-identity' };
      const seasonsUrl = `${base}/api/rest/v1/episode-seasons?item_id=${chosen.itemId}`;
      let seasonsText;
      try {
        seasonsText = await http.text(seasonsUrl, { headers: { ...HEADERS, Accept: 'application/json' }, maxBytes: MAX_JSON });
      } catch (err) {
        if (isNotFound(err, seasonsUrl)) return { hits: [], reason: 'no-season' };
        throw err;
      }
      let seasons = null;
      try { seasons = JSON.parse(seasonsText); } catch { seasons = null; }
      if (!seasonOf(unwrap(seasons), resolved)) return { hits: [], reason: 'no-season' };
      const pageSize = 30;
      const wantedEp = Number(resolved.episode);
      const estimatedPage = Math.max(1, Math.ceil(wantedEp / pageSize));
      const candidatePages = [...new Set([estimatedPage, 1, estimatedPage + 1, estimatedPage > 1 ? estimatedPage - 1 : 2])].filter((p) => p >= 1);
      let episode = null;
      for (const epPage of candidatePages.slice(0, 3)) {
        const episodesUrl = `${base}/api/rest/v1/episodes?item_id=${chosen.itemId}&season=${Number(resolved.season)}&limit=${pageSize}&page=${epPage}`;
        let episodesText;
        try {
          episodesText = await http.text(episodesUrl, { headers: { ...HEADERS, Accept: 'application/json' }, maxBytes: MAX_JSON });
        } catch (err) {
          if (isNotFound(err, episodesUrl)) {
            if (epPage === 1) return { hits: [], reason: 'no-episode' };
            continue;
          }
          throw err;
        }
        let episodes = null;
        try { episodes = JSON.parse(episodesText); } catch { episodes = null; }
        const body = unwrap(episodes) || {};
        episode = episodeOf(body.episodes, resolved);
        if (episode) break;
        const listLen = Array.isArray(body.episodes) ? body.episodes.length : 0;
        if (epPage === 1 && listLen < pageSize && !episodes?.pagination?.has_next) break;
      }
      if (!episode) return { hits: [], reason: 'no-episode' };
      targetPlayerUrl = episode.url;
    }

    let page;
    try {
      page = await http.text(targetPlayerUrl, { headers: { ...HEADERS, Accept: 'text/html', Referer: `${base}/` }, maxBytes: MAX_HTML });
    } catch (err) {
      if (isNotFound(err, targetPlayerUrl)) return { hits: [], reason: 'no-players' };
      throw err;
    }
    const frame = frameOf(page);
    if (!frame) return { hits: [], reason: 'no-players' };

    let embed;
    try {
      embed = await fetchVimeosEmbedHtml(frame, `${player}/`, http, { ...HEADERS, Accept: 'text/html' });
    } catch (err) {
      if (isNotFound(err, frame)) return { hits: [], reason: 'no-extractable-embed' };
      throw err;
    }
    const audio = audioOf(subDubOf(embed));
    const media = mediaOfEmbed(embed);
    if (!media) return { hits: [], reason: 'no-extractable-embed' };
    if (!audio) return { hits: [], reason: 'audio-unverified', notes: { subDub: subDubOf(embed) || null } };

    const ep = series ? ` S${String(resolved.season).padStart(2, '0')}E${String(resolved.episode).padStart(2, '0')}` : '';
    return {
      hits: [{
        provider: key,
        title: `${resolved.title}${ep} ${name}`,
        url: media.master,
        quality: 'HLS',
        playbackOrigin: new URL(frame).origin,
        resolution: media.resolution || null,
        audioLabel: audio,
        ...(media.expiresAt ? { expiresAt: media.expiresAt } : {}),
        subtitles: media.subtitles || [],
      }],
    };
  }

  return { key, name, BASE: base, PLAYER: player, search };
}

module.exports = {
  PLAYER,
  audioOf,
  candidatesOf,
  pick,
  playerUrlOf,
  episodeOf,
  seasonOf,
  frameOf,
  subDubOf,
  subtitlesOfEmbed,
  mediaOfEmbed,
  createVidapiProvider,
};
