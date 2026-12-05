'use strict';

/**
 * Servidores adicionales y extracción directa de MP4 / P2P para VOD:
 *
 *   1. `fetchLaMovieExtras(postId, resolved, timeoutMs)`:
 *      Consulta `lamovie.org/wp-api/v1/player?postId=<post_id>&demo=0` (mismo
 *      backend que origina `spinoff.link/pelis/`) para extraer:
 *        - Enlaces `.mp4` directos publicados en `downloads` (si existen).
 *        - Espejo `videoapp.zip` (`Referer: https://lamovie.org/`) cuando
 *          entrega un CDN distinto.
 *        - Torrents P2P (`magnet:?xt=urn:btih:…`) en `1080p` y `4K HDR` Dual
 *          Latino para el motor nativo de Stremio.
 *
 *   2. `searchLaCartoonsMp4(resolved, timeoutMs)`:
 *      Extrae vídeo `.mp4` directo en Español Latino desde `lacartoons.com`
 *      (`ok.ru/videoembed/…`, `mp4upload`, `streamtape`, `mixdrop`) para series
 *      clásicas y animadas (p.ej. *Power Rangers*).
 *
 *   3. `searchAnimeMp4Servers(resolved, timeoutMs)`:
 *      Extrae servidores `.mp4` reales (`MP4Upload` HTTP 206, `Streamtape`,
 *      `Mixdrop`) y espejos secundarios (`Byse`) en Latino (`DUB`) y
 *      Subtitulado (`SUB`) desde `animeav1.com` y `otakustv2.com`.
 */

const config = require('./config');
const { providerHttp, isNotFound } = require('./providerHttp');
const { extractEmbed, extractorFor, UA } = require('./extractors');
const { isDirectMedia } = require('./directMedia');
const { mediaKind, audioFromLabel } = require('./mediaParse');
const { resolveVimeosEmbed } = require('./vimeos');
const { titleScore, titleQueries } = require('./providerTitles');
const animeav1 = require('./sites/animeav1');
const { titleVariants, slugify } = require('./sites/animeflv');

const LAMOVIE_BASE = 'https://lamovie.org';
const LACARTOONS_BASE = 'https://www.lacartoons.com';
const HTML_HEADERS = {
  'User-Agent': UA,
  Accept: 'text/html,application/xhtml+xml,application/json;q=0.9,*/*;q=0.8',
  'Accept-Language': 'es-MX,es;q=0.9',
};
const MAX_HTML = 2 * 1024 * 1024;

function decodeBase32Hex(b32) {
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
  let bits = '';
  for (const ch of String(b32 || '').toUpperCase()) {
    const idx = alphabet.indexOf(ch);
    if (idx < 0) return null;
    bits += idx.toString(2).padStart(5, '0');
  }
  if (bits.length < 160) return null;
  let hex = '';
  for (let i = 0; i < 160; i += 4) {
    hex += parseInt(bits.slice(i, i + 4), 2).toString(16);
  }
  return hex;
}

function parseMagnet(uri) {
  const raw = String(uri || '').trim();
  if (!/^magnet:\?/i.test(raw)) return null;
  const btih = /[?&]xt=urn:btih:([a-z0-9]{32,40})\b/i.exec(raw)?.[1] || '';
  let infoHash = '';
  if (/^[a-f0-9]{40}$/i.test(btih)) {
    infoHash = btih.toLowerCase();
  } else if (/^[a-z2-7]{32}$/i.test(btih)) {
    infoHash = decodeBase32Hex(btih) || '';
  }
  if (!infoHash) return null;
  const trackers = [];
  try {
    const qs = raw.slice(raw.indexOf('?') + 1);
    const params = new URLSearchParams(qs);
    for (const tr of params.getAll('tr')) {
      if (/^(?:udp|https?):\/\//i.test(tr) && !trackers.includes(`tracker:${tr}`)) {
        trackers.push(`tracker:${tr}`);
      }
    }
  } catch { /* ignore */ }
  return { infoHash, sources: trackers.slice(0, 12) };
}

function resolutionFromText(text) {
  const raw = String(text || '');
  if (/\b(?:2160p|4k|uhd)\b/i.test(raw)) return '2160p';
  const m = /\b(1440|1080|720|480|360)p\b/i.exec(raw);
  if (m) return `${m[1]}p`;
  if (/\bfull\s*hd\b/i.test(raw)) return '1080p';
  if (/\bhd\b/i.test(raw)) return '720p';
  return null;
}

/**
 * 1. Extras de `lamovie.org` usando el `post_id` devuelto por SpinFlix:
 *    descargas MP4 directas, espejo `videoapp.zip` y magnets P2P 1080p/4K.
 */
async function fetchLaMovieExtras(postId, resolved = {}, timeoutMs = 4500) {
  const id = Number(postId);
  if (!Number.isFinite(id) || id <= 0) return { hits: [] };
  const http = providerHttp(timeoutMs, 4);
  let payload;
  try {
    payload = await http.json(`${LAMOVIE_BASE}/wp-api/v1/player?postId=${id}&demo=0`, {
      headers: { ...HTML_HEADERS, Referer: `${LAMOVIE_BASE}/` },
      maxBytes: 256 * 1024,
    });
  } catch {
    return { hits: [] };
  }
  const data = payload?.data || payload;
  if (!data || typeof data !== 'object') return { hits: [] };

  const hits = [];
  const episodeTag = resolved.mediaType !== 'movie' && resolved.season && resolved.episode
    ? ` S${resolved.season}E${resolved.episode}`
    : '';
  const baseTitle = `${resolved.title || 'Vídeo'}${episodeTag}`;

  // 1a. Espejo `videoapp.zip` (segundo servidor en `spinoff.link/pelis/`)
  const embeds = Array.isArray(data.embeds) ? data.embeds : [];
  const videoApp = embeds.find((e) => /videoapp\.zip/i.test(String(e?.url || '')));
  if (videoApp?.url) {
    try {
      const appHtml = await http.text(videoApp.url, {
        headers: { ...HTML_HEADERS, Referer: `${LAMOVIE_BASE}/` },
        maxBytes: 256 * 1024,
      });
      const vimeosFrame = /<iframe[^>]+src=["'](https?:\/\/[^"']*vimeos\.[^"']+)["']/i.exec(appHtml)?.[1];
      if (vimeosFrame) {
        const media = await resolveVimeosEmbed(vimeosFrame, videoApp.url, http);
        if (media?.master && isDirectMedia(media.master)) {
          const audio = audioFromLabel(videoApp.language || videoApp.lang || '') || 'Latino';
          hits.push({
            provider: 'videoapp',
            serverLabel: 'VideoApp',
            playbackOrigin: new URL(vimeosFrame).origin,
            title: `${baseTitle} · VideoApp`,
            url: media.master,
            quality: 'HLS',
            resolution: resolutionFromText(videoApp.quality),
            audioLabel: audio,
            ...(media.expiresAt ? { expiresAt: media.expiresAt } : {}),
            ...(media.subtitles?.length ? { subtitles: media.subtitles } : {}),
          });
        }
      }
    } catch { /* opcional */ }
  }

  // 1b. Descargas directas MP4 y enlaces P2P (BitTorrent 1080p / 4K HDR)
  const downloads = Array.isArray(data.downloads) ? data.downloads : [];
  const seenHash = new Set();
  for (const dl of downloads) {
    if (!dl || typeof dl.url !== 'string') continue;
    const audio = audioFromLabel(dl.language || dl.lang || '') || 'Latino';
    const res = resolutionFromText(dl.quality);
    const qualNote = String(dl.quality || '').trim();

    if (/^https?:\/\//i.test(dl.url) && isDirectMedia(dl.url) && mediaKind(dl.url) === 'mp4') {
      hits.push({
        provider: 'spinflix',
        serverLabel: `SpinFlix · ${dl.server || 'Directo'}`,
        title: `${baseTitle}${qualNote ? ` · ${qualNote}` : ''}`,
        url: dl.url,
        quality: 'MP4',
        resolution: res,
        audioLabel: audio,
      });
      continue;
    }

    const magnet = parseMagnet(dl.url);
    if (magnet && !seenHash.has(magnet.infoHash)) {
      seenHash.add(magnet.infoHash);
      hits.push({
        provider: 'spinflix_p2p',
        serverLabel: 'SpinFlix · P2P',
        title: `${baseTitle}${qualNote ? ` · ${qualNote}` : ''}`,
        infoHash: magnet.infoHash,
        sources: magnet.sources,
        quality: 'P2P',
        resolution: res,
        audioLabel: audio,
      });
    }
  }

  return { hits };
}

function cleanText(htmlFragment) {
  return String(htmlFragment || '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * 2. Series en Español Latino con MP4 directo (`ok.ru`, `mp4upload`,
 *    `streamtape`, `mixdrop`) desde `lacartoons.com`.
 */
function parseLaCartoonsSearch(html, resolved) {
  const candidates = [
    resolved.title,
    resolved.altTitle,
    ...(Array.isArray(resolved.aliases) ? resolved.aliases : []),
  ].filter(Boolean);
  if (!candidates.length) return [];
  const matches = [];
  const seen = new Set();
  const cardRe = /<a\b[^>]*href=["'](\/serie\/\d+[^"']*)["'][^>]*>([\s\S]*?)<\/a>/gi;
  for (const m of String(html || '').matchAll(cardRe)) {
    const href = `${LACARTOONS_BASE}${m[1].split('?')[0]}`;
    if (seen.has(href)) continue;
    const body = m[2];
    const nameMatch = /class=["'][^"']*nombre-serie[^"']*["'][^>]*>([^<]+)</i.exec(body);
    const yearMatch = /\b(19\d{2}|20\d{2})\b/.exec(body);
    const cardTitle = cleanText(nameMatch ? nameMatch[1] : body.replace(/\b(19\d{2}|20\d{2})\b/g, ''));
    if (!cardTitle) continue;
    if (titleScore([cardTitle], candidates) < 2) continue;
    const cardYear = yearMatch ? Number(yearMatch[1]) : null;
    if (cardYear && resolved.year && Math.abs(cardYear - Number(resolved.year)) > 2) continue;
    seen.add(href);
    matches.push({ url: href, title: cardTitle, year: cardYear });
  }
  return matches;
}

function pickLaCartoonsEpisode(serieHtml, season, episode) {
  const wantedSeason = Number(season) || 1;
  const wantedEp = Number(episode) || 1;
  const bySeason = [];
  const linkRe = /<a\b[^>]*href=["'](\/serie\/capitulo\/\d+(?:\?[^"']*)?)["'][^>]*>([\s\S]*?)<\/a>/gi;
  for (const m of String(serieHtml || '').matchAll(linkRe)) {
    const rawHref = m[1].replace(/&amp;/g, '&');
    const url = `${LACARTOONS_BASE}${rawHref}`;
    const tParam = /[?&]t=(\d+)/i.exec(rawHref);
    const linkSeason = tParam ? Number(tParam[1]) : 1;
    if (linkSeason !== wantedSeason) continue;
    const label = cleanText(m[2]);
    const epNumMatch = /(?:cap[ií]tulo|episodio)\s*0*(\d+)\b/i.exec(label) || /^\s*0*(\d+)\b/.exec(label);
    const epNum = epNumMatch ? Number(epNumMatch[1]) : null;
    bySeason.push({ url, label, epNum });
  }
  if (!bySeason.length) return null;
  const exact = bySeason.find((item) => item.epNum === wantedEp);
  if (exact) return exact;
  if (bySeason.every((item) => item.epNum == null) && wantedEp >= 1 && wantedEp <= bySeason.length) {
    return bySeason[wantedEp - 1];
  }
  return null;
}

async function searchLaCartoonsMp4(resolved, timeoutMs = 5500) {
  if (!resolved || resolved.mediaType === 'movie') return { hits: [] };
  if (!(resolved.season >= 1 && resolved.episode >= 1)) return { hits: [] };
  const titles = [
    resolved.title,
    resolved.altTitle,
    ...(Array.isArray(resolved.aliases) ? resolved.aliases : []),
  ].filter(Boolean);
  if (!titles.length) return { hits: [] };

  const http = providerHttp(timeoutMs, 6);
  const deadline = Date.now() + timeoutMs;
  const queries = titleQueries(titles).slice(0, 2);
  let serieTarget = null;

  for (const q of queries) {
    try {
      const searchHtml = await http.text(
        `${LACARTOONS_BASE}/?utf8=%E2%9C%93&Titulo=${encodeURIComponent(q)}`,
        { headers: HTML_HEADERS, maxBytes: MAX_HTML },
      );
      const matches = parseLaCartoonsSearch(searchHtml, resolved);
      if (matches.length) {
        serieTarget = matches[0];
        break;
      }
    } catch { /* probar siguiente consulta */ }
  }
  if (!serieTarget) return { hits: [] };

  let serieHtml;
  try {
    serieHtml = await http.text(serieTarget.url, {
      headers: { ...HTML_HEADERS, Referer: `${LACARTOONS_BASE}/` },
      maxBytes: MAX_HTML,
    });
  } catch {
    return { hits: [] };
  }

  const ep = pickLaCartoonsEpisode(serieHtml, resolved.season, resolved.episode);
  if (!ep) return { hits: [] };

  let epHtml;
  try {
    epHtml = await http.text(ep.url, {
      headers: { ...HTML_HEADERS, Referer: serieTarget.url },
      maxBytes: MAX_HTML,
    });
  } catch {
    return { hits: [] };
  }

  const frames = [...new Set(
    [...epHtml.matchAll(/<iframe[^>]+src=["']([^"']+)["']/gi)]
      .map((m) => m[1].trim())
      .map((u) => (u.startsWith('//') ? `https:${u}` : u))
      .filter((u) => /^https?:\/\//i.test(u)),
  )];

  const hits = [];
  for (const frameUrl of frames.slice(0, 3)) {
    const remaining = deadline - Date.now();
    if (remaining <= 250) break;
    const kind = extractorFor(frameUrl);
    if (!kind || kind === 'opaque') continue;
    const extracted = await extractEmbed(frameUrl, { timeoutMs: remaining, referer: ep.url }).catch(() => null);
    if (!extracted?.ok) continue;
    const serverName = kind === 'okru' ? 'OK.ru' : kind === 'mp4upload' ? 'MP4Upload' : kind;
    for (const src of extracted.sources.slice(0, 2)) {
      if (!isDirectMedia(src.url)) continue;
      hits.push({
        provider: 'lacartoons',
        serverLabel: `LaCartoons · ${serverName}`,
        playbackOrigin: new URL(frameUrl).origin,
        title: `${resolved.title} S${resolved.season}E${resolved.episode}${src.label ? ` · ${src.label}` : ''} · LaCartoons`,
        url: src.url,
        quality: src.kind === 'mp4' ? 'MP4' : 'HLS',
        resolution: src.label || null,
        audioLabel: 'Latino',
        ...(extracted.expiresAt ? { expiresAt: extracted.expiresAt } : {}),
      });
    }
    if (hits.length >= 2) break;
  }

  return { hits };
}

/**
 * 3. Extracción de servidores `.mp4` directos (`MP4Upload`, `Streamtape`,
 *    `Mixdrop`) y espejos `Byse` en `animeav1.com` (tanto `Latino` como
 *    `Subtitulado`), complementando al HLS propio de Zilla.
 */
async function searchAnimeMp4Servers(resolved, timeoutMs = 5500) {
  if (!resolved) return { hits: [] };
  const series = resolved.mediaType !== 'movie';
  if (series && !(resolved.season >= 1 && resolved.episode >= 1)) return { hits: [] };
  const titles = [resolved.title, resolved.altTitle].filter(Boolean);
  if (!titles.length) return { hits: [] };

  const http = providerHttp(timeoutMs, 8);
  const deadline = Date.now() + timeoutMs;
  const queries = [...new Set([...titleQueries(titles), ...titleVariants(resolved)])].filter(Boolean).slice(0, 2);

  for (const q of queries) {
    if (Date.now() > deadline) break;
    let listing = '';
    try {
      listing = await animeav1.fetchText(http, `${animeav1.BASE}/catalogo?search=${encodeURIComponent(q)}`, `${animeav1.BASE}/`);
    } catch { listing = ''; }
    let pages = listing ? animeav1.listingMatches(listing, resolved, 2) : [];
    if (!pages.length) pages = [`${animeav1.BASE}/media/${slugify(q)}`];

    for (const page of pages) {
      if (Date.now() > deadline) break;
      let html = '';
      try {
        html = await animeav1.fetchText(http, page, `${animeav1.BASE}/`);
      } catch (err) {
        if (isNotFound(err, page)) continue;
        continue;
      }
      if (!animeav1.matchDetail(html, resolved)) continue;
      if (series) {
        const slugSeason = animeav1.seasonOfSlug(page);
        const declaredSeason = Number(/(?:season|temporada|part|parte)\s*(\d+)/i.exec(animeav1.detailTitle(html))?.[1]) || null;
        const wanted = Number(resolved.season);
        if (slugSeason && wanted && slugSeason !== wanted) continue;
        if (declaredSeason && wanted && declaredSeason !== wanted) continue;
        if (!slugSeason && !declaredSeason && wanted > 1) continue;
      }
      const list = animeav1.episodesOf(html, page);
      if (!list.length) continue;
      let episode = series ? animeav1.pickEpisode(list, resolved) : list[0];
      if (!episode && series) {
        episode = { number: Number(resolved.episode), url: `${page.replace(/\/+$/, '')}/${Number(resolved.episode)}` };
      }
      if (!episode) continue;

      let epHtml = '';
      try {
        epHtml = await animeav1.fetchText(http, episode.url, page);
      } catch {
        continue;
      }

      const servers = animeav1.serversOf(epHtml);
      const mp4AndExtra = servers.filter((srv) => {
        const kind = extractorFor(srv.url);
        return kind && kind !== 'opaque';
      });
      if (!mp4AndExtra.length) return { hits: [] };

      // Priorizar MP4 directos (`mp4upload`, `streamtape`, `mixdrop`) antes que `byse`, y DUB antes que SUB
      const rankKind = (srv) => {
        const k = extractorFor(srv.url);
        if (k === 'mp4upload' || k === 'streamtape' || k === 'mixdrop' || k === 'okru') return 0;
        return 1;
      };
      const ordered = [...mp4AndExtra].sort(
        (a, b) => rankKind(a) - rankKind(b) || (a.group === 'DUB' ? -1 : 1),
      );

      const hits = [];
      for (const srv of ordered.slice(0, 4)) {
        const remaining = deadline - Date.now();
        if (remaining <= 250) break;
        const kind = extractorFor(srv.url);
        const extracted = await extractEmbed(srv.url, { timeoutMs: Math.min(3500, remaining), referer: episode.url }).catch(() => null);
        if (!extracted?.ok) continue;
        const labelMap = { mp4upload: 'MP4Upload', streamtape: 'Streamtape', mixdrop: 'MixDrop', byse: 'Byse', okru: 'OK.ru' };
        const serverName = labelMap[kind] || srv.server || kind;
        for (const src of extracted.sources.slice(0, 1)) {
          if (!isDirectMedia(src.url)) continue;
          hits.push({
            provider: 'animeav1_extra',
            serverLabel: `AnimeAV1 · ${serverName}`,
            playbackOrigin: new URL(srv.url).origin,
            title: `${resolved.title}${series ? ` S${resolved.season}E${resolved.episode}` : ''} · ${serverName}`,
            url: src.url,
            quality: src.kind === 'mp4' ? 'MP4' : 'HLS',
            resolution: src.label || null,
            audioLabel: srv.audio || 'Subtitulado',
            ...(extracted.expiresAt ? { expiresAt: extracted.expiresAt } : {}),
            ...(extracted.subtitles?.length ? { subtitles: extracted.subtitles } : {}),
          });
        }
        if (hits.length >= 3) break;
      }
      return { hits };
    }
  }

  return { hits: [] };
}

module.exports = {
  fetchLaMovieExtras,
  searchLaCartoonsMp4,
  searchAnimeMp4Servers,
  parseMagnet,
  parseLaCartoonsSearch,
  pickLaCartoonsEpisode,
};
