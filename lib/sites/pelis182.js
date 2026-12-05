'use strict';

/**
 * Pelis182 — catálogo y servidores con audio multilenguaje, player Paulinito.
 *
 * Recorrido observado en la web y contrastado con la extensión pública de
 * CloudStream-Latino (28-11-2026):
 *   buscar `/?s=<título>` → fichas WordPress `article.watch-page` →
 *   iframe `paulinito.com/player/<id>/` → `sources` HLS/MP4 en el reproductor.
 *
 * No usa Vimeos/Vimeus, ni intenta resolver retos anti-bot. Si el sitio devuelve
 * un challenge, `providerHttp` lo rechaza como al resto de los proveedores.
 */

const { load } = require('cheerio');
const config = require('../config');
const requestScope = require('../requestScope');
const { providerHttp, stopProvider, isNotFound } = require('../providerHttp');
const { titleScore, titleQueries } = require('../providerTitles');
const { isDirectMedia } = require('../directMedia');
const { UA } = require('../extractors');

const BASE = 'https://pelis182.net';
const PLAYER_HOST = /^(?:www\.)?paulinito\.com$/i;
const MAX_HTML = 2 * 1024 * 1024;
const MAX_HLS_MANIFEST = 512 * 1024;
const MAX_PLAYER_EMBEDS = 6;
const HLS_MANIFEST_HOSTS = new Set(['paulinito.com', '9bg.net']);
const AUDIO_CODE_LABELS = {
  lat: 'Latino', es: 'Español', en: 'Inglés', fr: 'Francés', de: 'Alemán', it: 'Italiano',
  pt: 'Portugués', pl: 'Polaco', ja: 'Japonés', ko: 'Coreano', zh: 'Chino', hi: 'Hindi',
  ru: 'Ruso', tr: 'Turco', nl: 'Neerlandés', ar: 'Árabe', sv: 'Sueco', da: 'Danés',
  no: 'Noruego', fi: 'Finés', cs: 'Checo', hu: 'Húngaro', ro: 'Rumano', uk: 'Ucraniano',
  el: 'Griego', he: 'Hebreo', th: 'Tailandés', vi: 'Vietnamita', id: 'Indonesio',
  ms: 'Malayo', bn: 'Bengalí', ta: 'Tamil', te: 'Telugu', ml: 'Malayalam', fa: 'Persa',
  ur: 'Urdu', fil: 'Filipino', sr: 'Serbio', hr: 'Croata', bg: 'Búlgaro',
  spa: 'Español', esp: 'Castellano', eng: 'Inglés', fra: 'Francés', fre: 'Francés',
  deu: 'Alemán', ger: 'Alemán', por: 'Portugués', pol: 'Polaco', jpn: 'Japonés',
  kor: 'Coreano', zho: 'Chino', chi: 'Chino', hin: 'Hindi', rus: 'Ruso', tur: 'Turco',
};
const AUDIO_NAME_RULES = [
  [/\b(?:english|ingles|ing|eng)\b/, 'Inglés'],
  [/\b(?:french|frances|francais|fra|fre|vff|vfq)\b/, 'Francés'],
  [/\b(?:german|aleman|deutsch|deu|ger)\b/, 'Alemán'],
  [/\b(?:italian|italiano|ita)\b/, 'Italiano'],
  [/\b(?:portugues|portuguese|brazilian portuguese|portugues(?: do)? brasil|pt br|ptb|por)\b/, 'Portugués'],
  [/\b(?:polish|polski|polaco|pol)\b/, 'Polaco'],
  [/\b(?:japanese|japones|jpn)\b/, 'Japonés'],
  [/\b(?:korean|coreano|kor)\b/, 'Coreano'],
  [/\b(?:chinese|chino|mandarin|zho|chi)\b/, 'Chino'],
  [/\b(?:hindi|hin)\b/, 'Hindi'],
  [/\b(?:russian|ruso|rus)\b/, 'Ruso'],
  [/\b(?:turkish|turco|tur)\b/, 'Turco'],
  [/\b(?:dutch|neerlandes|holandes|nld|dut)\b/, 'Neerlandés'],
  [/\b(?:arabic|arabe|ara)\b/, 'Árabe'],
  [/\b(?:swedish|sueco|swe)\b/, 'Sueco'],
  [/\b(?:danish|danes|dan)\b/, 'Danés'],
  [/\b(?:norwegian|noruego|nor)\b/, 'Noruego'],
  [/\b(?:finnish|finlandes|fin)\b/, 'Finés'],
  [/\b(?:czech|checo|ces|cze)\b/, 'Checo'],
  [/\b(?:hungarian|hungaro|hun)\b/, 'Húngaro'],
  [/\b(?:romanian|rumano|ron|rum)\b/, 'Rumano'],
  [/\b(?:ukrainian|ucraniano|ukr)\b/, 'Ucraniano'],
  [/\b(?:greek|griego|ell|gre)\b/, 'Griego'],
  [/\b(?:hebrew|hebreo|heb)\b/, 'Hebreo'],
  [/\b(?:thai|tailandes|tha)\b/, 'Tailandés'],
  [/\b(?:vietnamese|vietnamita|vie)\b/, 'Vietnamita'],
  [/\b(?:indonesian|indonesio|ind)\b/, 'Indonesio'],
  [/\b(?:malay|malayo|msa)\b/, 'Malayo'],
  [/\b(?:bengali|bangla|ben)\b/, 'Bengalí'],
  [/\b(?:tamil|tam)\b/, 'Tamil'],
  [/\b(?:telugu|tel)\b/, 'Telugu'],
  [/\b(?:malayalam|mal)\b/, 'Malayalam'],
  [/\b(?:persian|farsi|persa|fas|per)\b/, 'Persa'],
  [/\b(?:urdu|urd)\b/, 'Urdu'],
  [/\b(?:filipino|tagalog|fil)\b/, 'Filipino'],
  [/\b(?:serbian|serbio|srpski|srp)\b/, 'Serbio'],
  [/\b(?:croatian|croata|hrv)\b/, 'Croata'],
  [/\b(?:bulgarian|bulgaro|bul)\b/, 'Búlgaro'],
];
const HEADERS = {
  'User-Agent': UA,
  Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
  'Accept-Language': 'es-419,es;q=0.9,en;q=0.8',
};

function decodeHtmlEntities(value) {
  return String(value || '')
    .replace(/&quot;/gi, '"').replace(/&#0*34;/gi, '"')
    .replace(/&apos;/gi, "'").replace(/&#0*39;/gi, "'")
    .replace(/&lt;/gi, '<').replace(/&#0*60;/gi, '<')
    .replace(/&gt;/gi, '>').replace(/&#0*62;/gi, '>')
    .replace(/&amp;/gi, '&').replace(/&#0*38;/gi, '&');
}

function decodeJsString(value) {
  return decodeHtmlEntities(String(value || ''))
    .replace(/\\\//g, '/')
    .replace(/\\u0026/gi, '&')
    .replace(/\\x26/gi, '&')
    .replace(/\\n/g, '');
}

function languageTagLabel(raw) {
  const tag = String(raw || '').trim().toLowerCase().replace(/_/g, '-');
  if (!tag) return '';
  if (/^es-(?:mx|419|lat|la|ar|bo|br|bz|cl|co|cr|cu|do|ec|gt|hn|ni|pa|pe|pr|py|sv|uy|ve)(?:-|$)/.test(tag)) return 'Latino';
  if (/^es-(?:es|eu)(?:-|$)/.test(tag)) return 'Castellano';
  if (/^sub(?:-|$)/.test(tag)) return 'Subtitulado';
  const code = /^([a-z]{2,3})(?:-|$)/.exec(tag)?.[1];
  return AUDIO_CODE_LABELS[code] || '';
}

function normalizeAudioLabel(value, languageTag = '') {
  const raw = String(value || '').trim();
  const text = decodeHtmlEntities(raw).normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .toLowerCase().replace(/[_-]+/g, ' ').replace(/\s+/g, ' ');
  const labels = [];
  const add = (label) => { if (label && !labels.includes(label)) labels.push(label); };
  const latino = /\b(?:lat(?:ino|am)?|latin(?:o)?(?: american)?|mexicano|es\s+(?:mx|419)|spanish latino)\b/.test(text);
  const castellano = /\b(?:castellano|cast|esp|espanol(?: de)? espana|spanish(?: from)? spain|european spanish|es es)\b/.test(text);
  if (latino) add('Latino');
  else if (castellano) add('Castellano');
  else if (/\b(?:espanol|spanish|spa)\b/.test(text)) add('Español');
  for (const [pattern, label] of AUDIO_NAME_RULES) if (pattern.test(text)) add(label);
  if (/\b(?:sub|subs|subtitulado|subtitulos|subbed|vose|vostfr)\b/.test(text)) add('Subtitulado');
  const taggedLabel = languageTagLabel(languageTag) || languageTagLabel(raw);
  if (taggedLabel && labels.includes('Español') && ['Latino', 'Castellano'].includes(taggedLabel)) {
    labels[labels.indexOf('Español')] = taggedLabel;
  }
  if (labels.length) return labels.join(' + ');
  return taggedLabel;
}

function absoluteUrl(raw, base = BASE) {
  const value = decodeJsString(raw).trim();
  if (!value || /^(?:javascript|data|about):/i.test(value)) return null;
  try {
    const url = new URL(value, base);
    if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password) return null;
    return url.href;
  } catch {
    return null;
  }
}

function siteUrl(raw, base = BASE) {
  const href = absoluteUrl(raw, base);
  if (!href) return null;
  try {
    const url = new URL(href);
    if (!/^www\.pelis182\.net$|^pelis182\.net$/i.test(url.hostname)) return null;
    url.protocol = 'https:';
    url.hostname = 'pelis182.net';
    return url.href;
  } catch {
    return null;
  }
}

function seasonNumber(text, url = '') {
  const byText = /\btemporada\s+(\d+)\b/i.exec(String(text || ''))?.[1];
  const byUrl = /-temporada-(\d+)(?:\/|$)/i.exec(String(url || ''))?.[1];
  const value = Number(byText || byUrl);
  return Number.isInteger(value) && value > 0 ? value : null;
}

function stripSeasonSuffix(title) {
  const raw = String(title || '').trim();
  return raw
    .replace(/\s*\(\s*(?:19|20)\d{2}\s*\)\s*$/, '')
    .replace(/\s*[–—\-:|]+\s*temporada\s+\d+.*$/i, '')
    .trim() || raw;
}

function bestImage(img, baseUrl) {
  if (!img) return null;
  const srcset = String(img.attr('srcset') || '').split(',').map((entry) => {
    const parts = entry.trim().split(/\s+/);
    const url = absoluteUrl(parts[0], baseUrl);
    const width = Number.parseInt(String(parts[1] || '').replace(/\D/g, ''), 10) || 0;
    return url ? { url, width } : null;
  }).filter(Boolean).sort((a, b) => b.width - a.width)[0]?.url;
  const raw = srcset || img.attr('data-src') || img.attr('data-lazy-src') || img.attr('src');
  const href = absoluteUrl(raw, baseUrl);
  if (!href) return null;
  try {
    const url = new URL(href);
    if (/^image\.tmdb\.org$/i.test(url.hostname)) {
      url.pathname = url.pathname.replace(/\/t\/p\/(?:w\d+|original)\//, '/t/p/w500/');
    }
    return url.href;
  } catch {
    return href;
  }
}

function parseCatalogCard(card, baseUrl = BASE) {
  const $ = load('<div></div>');
  const root = $(card);
  const anchor = root.find('a[href]').first();
  const url = siteUrl(anchor.attr('href'), baseUrl);
  if (!url) return null;
  const title = root.find('h3').first().text().trim()
    || anchor.attr('aria-label')?.trim()
    || anchor.attr('title')?.trim()
    || '';
  if (!title) return null;

  const badge = root.find('.p182-card__badge').first().text().trim();
  const season = seasonNumber(title, url);
  const isSeries = /serie|series|episodio/i.test(badge) || season !== null;
  const meta = root.find('.p182-card__meta span').toArray().map((el) => $(el).text().trim()).filter(Boolean);
  const year = meta.map((part) => /\b((?:19|20)\d{2})\b/.exec(part)?.[1]).find(Boolean);
  const rating = meta.map((part) => Number.parseFloat(part.replace(',', '.')))
    .find((value) => Number.isFinite(value) && value > 0 && value <= 10);

  return {
    title,
    url,
    posterUrl: bestImage(root.find('img').first(), baseUrl),
    year: year ? Number(year) : null,
    rating: rating || null,
    isSeries,
    season,
  };
}

function parseCatalogPage(html, baseUrl = BASE) {
  const $ = load(String(html || ''));
  let cards = $('section.catalog-shell article.p182-card, .card-grid article.p182-card').toArray()
    .filter((el) => !$(el).closest('section.related').length);
  if (!cards.length) {
    cards = $('article.p182-card').toArray().filter((el) => !$(el).closest('section.related').length);
  }
  const seen = new Set();
  const items = [];
  for (const card of cards) {
    const parsed = parseCatalogCard(card, baseUrl);
    if (!parsed) continue;
    const key = parsed.url.replace(/\/$/, '').toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      items.push(parsed);
    }
  }
  const next = $('a.next.page-numbers[href], link[rel="next"][href]').first();
  return { items, hasNext: Boolean(siteUrl(next.attr('href'), baseUrl)), nextUrl: siteUrl(next.attr('href'), baseUrl) };
}

function pick(candidates, resolved) {
  if (!Array.isArray(candidates) || !resolved) return null;
  const wanted = [resolved.title, resolved.altTitle, ...(Array.isArray(resolved.aliases) ? resolved.aliases : [])]
    .map((name) => String(name || '').trim()).filter(Boolean);
  if (!wanted.length) return null;
  const series = resolved.mediaType !== 'movie';
  const matched = candidates.flatMap((item) => {
    if (!item || Boolean(item.isSeries) !== series) return [];
    const score = titleScore([stripSeasonSuffix(item.title)], wanted);
    if (!score) return [];
    const requestedYear = Number(resolved.year) || null;
    const yearMatch = Boolean(requestedYear && item.year && requestedYear === item.year);
    return [{ item, score, yearMatch }];
  });
  if (!matched.length) return null;

  let pool = matched;
  if (!series && Number(resolved.year) > 0) {
    const exactYear = pool.filter(({ item }) => item.year === Number(resolved.year));
    const unknownYear = pool.filter(({ item }) => !item.year);
    if (exactYear.length) pool = exactYear;
    else if (unknownYear.length) pool = unknownYear;
    else return null;
  }
  if (series && Number(resolved.season) > 0) {
    const exactSeason = pool.filter(({ item }) => item.season === Number(resolved.season));
    // Some older/single-page series have no season suffix in their catalog card.
    // Use those only if the site did not return an explicit matching season.
    pool = exactSeason.length ? exactSeason : pool.filter(({ item }) => item.season === null);
    if (!pool.length) return null;
  }

  pool.sort((a, b) => b.score - a.score || Number(b.yearMatch) - Number(a.yearMatch));
  return pool[0]?.item || null;
}

function parseIframeTarget(raw, baseUrl = BASE) {
  const value = decodeHtmlEntities(String(raw || '').trim());
  if (!value) return null;
  let candidate = absoluteUrl(value, baseUrl);
  const isPlayer = (href) => {
    try {
      const url = new URL(href);
      return PLAYER_HOST.test(url.hostname) && url.pathname.startsWith('/player/') ? url.href : null;
    } catch { return null; }
  };
  if (candidate && isPlayer(candidate)) return isPlayer(candidate);
  const $ = load(value);
  const iframe = $('iframe').first();
  candidate = absoluteUrl(iframe.attr('data-uvpi-src') || iframe.attr('src'), baseUrl);
  return candidate ? isPlayer(candidate) : null;
}

function parseEpisodeNumbers(label, defaultSeason, fallbackEpisode) {
  const value = String(label || '').trim();
  const pair = /\bT?(\d{1,2})\s*[xX]\s*(\d{1,3})\b/i.exec(value);
  if (pair) return { season: Number(pair[1]), episode: Number(pair[2]) };
  const episode = /\b(?:episodio|cap[ií]tulo|ep|e)\s*#?\s*(\d+)\b/i.exec(value)?.[1]
    || (/^\d+$/.test(value) ? value : null);
  return { season: Number(defaultSeason) || 1, episode: Number(episode) || Number(fallbackEpisode) || 1 };
}

function parseDetail(html, pageUrl = BASE) {
  const $ = load(String(html || ''));
  const article = $('article.watch-page').first().length
    ? $('article.watch-page').first() : $('main#main-content').first();
  if (!article.length) return null;
  const rawTitle = article.find('h1.watch-title').first().text().trim()
    || article.find('h1').first().text().trim()
    || $('title').first().text().replace(/\s+online.*$/i, '').trim();
  if (!rawTitle) return null;
  const title = stripSeasonSuffix(rawTitle);
  const seasonText = article.find('.watch-season').first().text().trim();
  const season = seasonNumber(seasonText || rawTitle, pageUrl);
  const kicker = article.find('.watch-kicker').first().text().trim();
  const episodeButtons = article.find('.server-row.episode-row button.server-button[data-iframe]').toArray();
  const isSeries = /serie|series/i.test(kicker) || season !== null || episodeButtons.length > 0
    || article.find(".breadcrumbs a[href*='/category/series/'], .breadcrumbs a[href*='/category/anime/']").length > 0;

  const theater = article.find('#p182-theater');
  const theaterFrame = theater.find('iframe[data-uvpi-src], iframe[src]').toArray()
    .map((el) => parseIframeTarget($(el).attr('data-uvpi-src') || $(el).attr('src'), pageUrl))
    .find(Boolean) || null;
  const readButtons = (selector) => article.find(selector).toArray().map((el, index) => {
    const node = $(el);
    const url = parseIframeTarget(node.attr('data-iframe'), pageUrl);
    if (!url) return null;
    const label = node.text().trim() || node.attr('aria-label') || node.attr('title') || '';
    const languageTag = node.attr('data-audio-language') || node.attr('data-audio-lang')
      || node.attr('data-language') || node.attr('data-lang') || '';
    const audioLabel = normalizeAudioLabel([
      label, node.attr('data-audio'), node.attr('data-audio-label'), node.attr('data-audio-language'),
      node.attr('data-audio-lang'), node.attr('data-language'), node.attr('data-lang'),
      node.attr('aria-label'), node.attr('title'),
    ].filter(Boolean).join(' '), languageTag);
    return { label, url, index, audioLabel: audioLabel || null };
  }).filter(Boolean);

  if (isSeries) {
    const effSeason = season || 1;
    let episodes = readButtons('.server-row.episode-row button.server-button[data-iframe]')
      .map(({ label, url, index, audioLabel }) => ({
        ...parseEpisodeNumbers(label, effSeason, index + 1), label, url, audioLabel,
      }));
    if (!episodes.length && theaterFrame) episodes = [{ season: effSeason, episode: 1, label: 'Episodio 1', url: theaterFrame }];
    return { title, url: siteUrl(pageUrl, BASE) || pageUrl, isSeries: true, season: effSeason, episodes, movieEmbeds: [] };
  }

  const embeds = readButtons('#p182-theater .server-row:not(.episode-row) button.server-button[data-iframe]')
    .map(({ url, label, audioLabel }) => ({ url, label: label || 'Pelis182', audioLabel }));
  if (theaterFrame && !embeds.some((item) => item.url === theaterFrame)) {
    embeds.push({ url: theaterFrame, label: 'Pelis182', audioLabel: null });
  }
  return { title, url: siteUrl(pageUrl, BASE) || pageUrl, isSeries: false, season: null, episodes: [], movieEmbeds: embeds };
}

function decodeBase64Utf8(encoded) {
  try {
    const compact = String(encoded || '').replace(/\s+/g, '');
    if (!compact || typeof atob !== 'function') return '';
    const binary = atob(compact);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
    return new TextDecoder().decode(bytes);
  } catch {
    return '';
  }
}

function decodeJuicyCodes(html) {
  const original = decodeJsString(html);
  const decoded = [];
  const re = /JuicyCodes\.Run\(\s*(["'])([A-Za-z0-9+/=\s]+)\1\s*\)/gi;
  for (const match of original.matchAll(re)) {
    const text = decodeBase64Utf8(match[2]);
    if (text) decoded.push(text);
  }
  return [original, ...decoded].join('\n');
}

function balancedBlocks(text, openIndex, opening = '[', closing = ']') {
  const blocks = [];
  let depth = 0;
  let quote = '';
  let escaped = false;
  let start = -1;
  for (let i = openIndex; i < text.length; i += 1) {
    const ch = text[i];
    if (quote) {
      if (escaped) escaped = false;
      else if (ch === '\\') escaped = true;
      else if (ch === quote) quote = '';
      continue;
    }
    if (ch === '"' || ch === "'") { quote = ch; continue; }
    if (ch === opening) {
      if (depth === 0) start = i;
      depth += 1;
    } else if (ch === closing) {
      depth -= 1;
      if (depth === 0 && start >= 0) {
        blocks.push(text.slice(start, i + 1));
        break;
      }
    }
  }
  return blocks;
}

function arrayBlocks(text, key) {
  const out = [];
  const re = new RegExp(`\\b${key}\\s*:\\s*\\[`, 'gi');
  for (const match of text.matchAll(re)) {
    const open = match.index + match[0].lastIndexOf('[');
    out.push(...balancedBlocks(text, open));
  }
  return out;
}

function objectBlocks(arrayText) {
  const out = [];
  let start = -1;
  let depth = 0;
  let quote = '';
  let escaped = false;
  for (let i = 0; i < arrayText.length; i += 1) {
    const ch = arrayText[i];
    if (quote) {
      if (escaped) escaped = false;
      else if (ch === '\\') escaped = true;
      else if (ch === quote) quote = '';
      continue;
    }
    if (ch === '"' || ch === "'") { quote = ch; continue; }
    if (ch === '{') {
      if (depth === 0) start = i;
      depth += 1;
    } else if (ch === '}') {
      depth -= 1;
      if (depth === 0 && start >= 0) {
        out.push(arrayText.slice(start, i + 1));
        start = -1;
      }
    }
  }
  return out;
}

function fieldFromObject(objectText, key) {
  try {
    const parsed = JSON.parse(objectText);
    const value = parsed?.[key];
    if (typeof value === 'string' || typeof value === 'number') return String(value);
  } catch { /* el reproductor usa objetos JS, no JSON estricto */ }
  const re = new RegExp(`(?:["']?${key}["']?)\\s*:\\s*(["'])([\\s\\S]*?)\\1`, 'i');
  const match = re.exec(objectText);
  return match ? decodeJsString(match[2]) : '';
}

function cleanMediaUrl(raw, baseUrl) {
  const value = decodeJsString(raw).trim().replace(/[),;]+$/, '');
  const url = absoluteUrl(value, baseUrl);
  return url && isDirectMedia(url) ? url : null;
}

function extractArrayObjects(text, key) {
  const out = [];
  for (const block of arrayBlocks(text, key)) {
    try {
      const parsed = JSON.parse(block);
      if (Array.isArray(parsed)) out.push(...parsed.filter((item) => item && typeof item === 'object'));
    } catch {
      out.push(...objectBlocks(block).map((objectText) => ({
        file: fieldFromObject(objectText, 'file'),
        src: fieldFromObject(objectText, 'src'),
        label: fieldFromObject(objectText, 'label'),
        type: fieldFromObject(objectText, 'type'),
        kind: fieldFromObject(objectText, 'kind'),
        audioLabel: fieldFromObject(objectText, 'audioLabel'),
        audioLanguage: fieldFromObject(objectText, 'audioLanguage'),
        languageLabel: fieldFromObject(objectText, 'languageLabel'),
        audio: fieldFromObject(objectText, 'audio'),
        language: fieldFromObject(objectText, 'language'),
        lang: fieldFromObject(objectText, 'lang'),
      })));
    }
  }
  return out;
}

function resolutionOf(label) {
  const match = /\b(2160|1440|1080|720|480|360|240)\s*p?\b/i.exec(String(label || ''));
  return match ? `${match[1]}p` : null;
}

function parsePaulinitoConfig(html, playerUrl = 'https://paulinito.com/') {
  const text = decodeJuicyCodes(html).replace(/\\\//g, '/');
  const sources = [];
  const seenSources = new Set();
  for (const item of extractArrayObjects(text, 'sources')) {
    const url = cleanMediaUrl(item.file || item.src || '', playerUrl);
    if (!url || seenSources.has(url)) continue;
    seenSources.add(url);
    const label = String(item.label || '').trim() || null;
    const declaredLanguage = item.audioLanguage || item.language || item.lang || '';
    const audioText = [item.audioLabel, item.languageLabel, item.audio, declaredLanguage, label].filter(Boolean).join(' ');
    const audioLabel = normalizeAudioLabel(audioText, declaredLanguage);
    sources.push({ url, label, type: String(item.type || '').trim() || null, audioLabel: audioLabel || null });
  }
  if (!sources.length) {
    const directPattern = /https?:\/\/[^\s"'`<>\\]+?\.(?:m3u8|mp4|m4v)(?:\?[^\s"'`<>\\]*)?/gi;
    for (const match of text.matchAll(directPattern)) {
      const url = cleanMediaUrl(match[0], playerUrl);
      if (!url || seenSources.has(url)) continue;
      seenSources.add(url);
      sources.push({ url, label: null, type: null, audioLabel: null });
      if (sources.length >= 8) break;
    }
  }

  const subtitles = [];
  const seenSubtitles = new Set();
  for (const item of extractArrayObjects(text, 'tracks')) {
    const raw = String(item.file || '').trim();
    if (!raw || /thumbnail\.vtt/i.test(raw) || /thumbnails/i.test(String(item.kind || ''))) continue;
    const url = absoluteUrl(raw, playerUrl);
    if (!url || !/\.(?:srt|vtt)(?:[?#]|$)/i.test(url) || seenSubtitles.has(url)) continue;
    seenSubtitles.add(url);
    const label = String(item.label || '').trim();
    const lang = /span|espa|latino|castellano|\bes\b/i.test(label) ? 'es'
      : /english|\beng\b/i.test(label) ? 'en' : 'und';
    subtitles.push({ url, lang, title: label || 'Subtítulos' });
    if (subtitles.length >= 6) break;
  }
  return { sources: sources.slice(0, 8), subtitles };
}

/** Lee solo etiquetas de audio declaradas en #EXT-X-MEDIA, nunca subtítulos. */
function parseHlsAudioLabel(manifest) {
  const labels = [];
  for (const line of String(manifest || '').split(/\r?\n/)) {
    const tag = /^\s*#EXT-X-MEDIA\s*:\s*(.*)$/i.exec(line);
    if (!tag) continue;
    const attributes = {};
    const attributePattern = /(?:^|,)\s*([A-Z0-9-]+)\s*=\s*(?:"([^"]*)"|([^,]*))/gi;
    for (const match of tag[1].matchAll(attributePattern)) {
      attributes[match[1].toUpperCase()] = String(match[2] ?? match[3] ?? '').trim();
    }
    if (String(attributes.TYPE || '').toUpperCase() !== 'AUDIO') continue;
    const language = attributes.LANGUAGE || '';
    const label = normalizeAudioLabel(attributes.NAME || '', language);
    if (label && label !== 'Subtitulado' && !labels.includes(label)) labels.push(label);
  }
  return labels.join(' + ');
}

function inspectableHlsUrl(raw) {
  try {
    const url = new URL(String(raw || ''));
    const hostname = url.hostname.toLowerCase().replace(/^www\./, '');
    return url.protocol === 'https:' && !url.username && !url.password && !url.port
      && [...HLS_MANIFEST_HOSTS].some((host) => hostname === host || hostname.endsWith(`.${host}`));
  } catch { return false; }
}

async function hlsAudioLabel(http, sources, playerUrl) {
  const playlist = (sources || []).find((source) => inspectableHlsUrl(source?.url)
    && /\.m3u8(?:[?#]|$)/i.test(String(source?.url || '')));
  if (!playlist) return '';
  try {
    const manifest = await http.text(playlist.url, {
      headers: {
        ...HEADERS,
        Accept: 'application/vnd.apple.mpegurl, application/x-mpegURL, text/plain;q=0.9, */*;q=0.8',
        Referer: playerUrl,
      },
      maxBytes: MAX_HLS_MANIFEST,
    });
    return parseHlsAudioLabel(manifest);
  } catch {
    // Un manifiesto inaccesible no invalida el medio ni se usa para inventar audio.
    return '';
  }
}

function mergeAudioEvidence(manifestLabel, sourceLabel, buttonLabel) {
  if (!manifestLabel) return sourceLabel || buttonLabel || null;
  const labels = manifestLabel.split(/\s*\+\s*/).filter(Boolean);
  const specificSpanish = [sourceLabel, buttonLabel]
    .flatMap((value) => String(value || '').split(/\s*\+\s*/))
    .find((label) => label === 'Latino' || label === 'Castellano');
  if (specificSpanish && labels.includes('Español')) {
    labels[labels.indexOf('Español')] = specificSpanish;
  }
  return [...new Set(labels)].join(' + ') || sourceLabel || buttonLabel || null;
}

function buildSearchUrl(query, page = 1) {
  const base = BASE.replace(/\/$/, '');
  const path = page > 1 ? `/page/${Number(page)}/` : '/';
  return `${base}${path}?s=${encodeURIComponent(String(query || '').trim())}`;
}

async function fetchSiteText(http, url, referer = `${BASE}/`) {
  return http.text(url, { headers: { ...HEADERS, Referer: referer }, maxBytes: MAX_HTML });
}

function searchTerms(resolved) {
  const names = [resolved?.title, resolved?.altTitle].map((value) => String(value || '').trim()).filter(Boolean);
  const variants = names[0] ? titleQueries([names[0]]) : [];
  return [...new Set([...names, ...variants])].slice(0, 3);
}

function pickEpisode(episodes, resolved) {
  const season = Number(resolved?.season);
  const episode = Number(resolved?.episode);
  return (Array.isArray(episodes) ? episodes : []).find((item) => item.season === season && item.episode === episode) || null;
}

async function searchPelis182(_query, resolved, queryTitle, timeoutMs = config.streamProviderTimeoutMs) {
  if (!resolved) return { skipped: 'identity-required' };
  if (queryTitle && resolved.title && queryTitle !== resolved.title) return { skipped: 'alternative-already-checked' };
  const isSeries = resolved.mediaType !== 'movie';
  if (isSeries && !(Number(resolved.season) > 0 && Number(resolved.episode) > 0)) {
    return { skipped: 'episode-required' };
  }
  const titles = [resolved.title, resolved.altTitle].map((value) => String(value || '').trim()).filter(Boolean);
  if (!titles.length) return { skipped: 'identity-required' };

  const boundedWorker = Number.isFinite(requestScope.remainingSubrequests());
  const maxEmbeds = boundedWorker ? Math.min(3, MAX_PLAYER_EMBEDS) : MAX_PLAYER_EMBEDS;
  const http = providerHttp(timeoutMs, boundedWorker ? 10 : 18, HEADERS);
  let chosen = null;
  for (const term of searchTerms(resolved)) {
    const searchUrl = buildSearchUrl(term);
    let html;
    try {
      html = await fetchSiteText(http, searchUrl);
    } catch (err) {
      if (isNotFound(err, searchUrl)) continue;
      if (stopProvider(err)) throw err;
      return { hits: [], reason: 'search-error' };
    }
    chosen = pick(parseCatalogPage(html, searchUrl).items, resolved);
    if (chosen) break;
  }
  if (!chosen) return { hits: [], reason: 'no-match' };

  let detailHtml;
  try {
    detailHtml = await fetchSiteText(http, chosen.url);
  } catch (err) {
    if (isNotFound(err, chosen.url)) return { hits: [], reason: 'no-detail' };
    if (stopProvider(err)) throw err;
    return { hits: [], reason: 'detail-error' };
  }
  const detail = parseDetail(detailHtml, chosen.url);
  if (!detail) return { hits: [], reason: 'no-detail' };

  let streamTitle = resolved.title;
  let playerTargets;
  if (isSeries) {
    if (!detail.isSeries) return { hits: [], reason: 'not-series' };
    const seasonNum = Number(resolved.season);
    const epNum = Number(resolved.episode);
    const matchingEpisodes = (Array.isArray(detail.episodes) ? detail.episodes : [])
      .filter((item) => item.season === seasonNum && item.episode === epNum);
    if (!matchingEpisodes.length) return { hits: [], reason: 'no-episode' };
    streamTitle += ` S${String(resolved.season).padStart(2, '0')}E${String(resolved.episode).padStart(2, '0')}`;
    playerTargets = matchingEpisodes.map((episode) => ({
      url: episode.url, label: episode.label, audioLabel: episode.audioLabel,
    }));
  } else {
    if (detail.isSeries) return { hits: [], reason: 'not-movie' };
    playerTargets = detail.movieEmbeds;
  }
  if (!playerTargets?.length) return { hits: [], reason: 'no-players' };

  // Cada botón del catálogo puede ser una pista/servidor en otro idioma.
  // Si varios botones apuntan al mismo player, conserva la etiqueta más útil.
  const targetsByUrl = new Map();
  for (const target of playerTargets) {
    if (!target?.url) continue;
    const prior = targetsByUrl.get(target.url);
    if (!prior || (!prior.audioLabel && target.audioLabel)) targetsByUrl.set(target.url, target);
  }
  const targets = [...targetsByUrl.values()]
    .sort((a, b) => Number(Boolean(b.audioLabel || normalizeAudioLabel(b.label)))
      - Number(Boolean(a.audioLabel || normalizeAudioLabel(a.label))))
    .slice(0, maxEmbeds);
  if (!targets.length) return { hits: [], reason: 'no-players' };

  const playerPages = await Promise.all(targets.map(async (target) => {
    try {
      return { target, html: await fetchSiteText(http, target.url, chosen.url) };
    } catch (error) {
      return { target, error };
    }
  }));

  const resolvedPlayers = await Promise.all(playerPages.map(async ({ target, html: playerHtml, error }) => {
    if (error) return { target, error };
    const player = parsePaulinitoConfig(playerHtml, target.url);
    const manifestLabel = await hlsAudioLabel(http, player.sources, target.url);
    const buttonLabel = target.audioLabel || normalizeAudioLabel(target.label);
    return { target, player, manifestLabel, buttonLabel };
  }));

  const hits = [];
  const seenHits = new Set();
  let fatalPlayerError = null;
  for (const { target, player, manifestLabel, buttonLabel, error } of resolvedPlayers) {
    if (error) {
      if (stopProvider(error)) fatalPlayerError ||= error;
      continue;
    }
    let playbackOrigin;
    try { playbackOrigin = new URL(target.url).origin; } catch { playbackOrigin = 'https://paulinito.com'; }
    for (const source of player.sources) {
      const audioLabel = mergeAudioEvidence(manifestLabel, source.audioLabel, buttonLabel);
      const hitKey = `${source.url}|${audioLabel || ''}`;
      if (seenHits.has(hitKey)) continue;
      seenHits.add(hitKey);
      const isHls = (source.type && /mpegurl|hls/i.test(source.type)) || /\.m3u8(?:[?#]|$)/i.test(source.url);
      hits.push({
        provider: 'pelis182',
        playbackOrigin,
        title: `${streamTitle} Pelis182`,
        url: source.url,
        quality: source.label || (isHls ? 'HLS' : 'MP4'),
        resolution: resolutionOf(source.label),
        ...(audioLabel ? { audioLabel } : {}),
        ...(player.subtitles.length ? { subtitles: player.subtitles } : {}),
      });
    }
  }
  if (hits.length) return { hits };
  if (fatalPlayerError) throw fatalPlayerError;
  return { hits: [], reason: 'no-extractable-media' };
}

module.exports = {
  BASE,
  PLAYER_HOST,
  buildSearchUrl,
  parseCatalogCard,
  parseCatalogPage,
  pick,
  parseIframeTarget,
  parseEpisodeNumbers,
  parseDetail,
  normalizeAudioLabel,
  decodeJuicyCodes,
  parsePaulinitoConfig,
  parseHlsAudioLabel,
  resolutionOf,
  pickEpisode,
  searchPelis182,
};
