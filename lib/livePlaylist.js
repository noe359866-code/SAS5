'use strict';

/**
 * Lista M3U de todos los canales, ORDENADA POR PAÍS.
 *
 * Esta es la fuente de verdad tanto para la lista M3U como para los
 * catálogos de canales de Stremio: cada `group-title` genera una colección
 * paginada con sus mismos canales, nombres y logos. La lista se publica en
 * `listas/ramdonlatam-tv.m3u` y se alimenta de la mega-sonda de iptvgo.cc
 * (+13.000 canales de LATAM, Brasil, España, EE. UU., eventos/PPV, 24/7 y
 * plataformas tipo Netflix/HBO Max/Disney+…). La genera
 * `scripts/m3u-export.mjs` y la Action semanal la regenera junto a las
 * semillas.
 *
 * Fuentes fusionadas:
 *  - lib/data/liveChannelsSeed.json (verificados por sonda),
 *  - lib/data/liveChannelsUnverifiedSeed.json (iptvgo latam),
 *  - lib/data/liveChannelsMegaSeed.json (iptvgo completo por países),
 *  - lib/data/liveChannelsTvclubSeed.json (panel tvcluboficial, latino),
 *  - lib/data/liveChannelsEntSeed.json (ENT Pack/Totalmusic de 40media Group,
 *    verificado en CI — petición del usuario, 26-11-2026),
 *  - lib/sportsChannels.js (deportes curados con URL de respaldo).
 *
 * Reglas: group-title = país (o tema si el canal no tiene país: «Deportes»,
 * «Música»…); nombres limpios sin marcas (petición del usuario, 25-11-2026:
 * nada de «⚠️ sin verificar»); las señales alternativas del mismo canal
 * entran como «Nombre · señal N»; EXTVLCOPT cuando la fuente declara
 * UA/referer.
 */

const config = require('./config');
const { cleanChannelName } = require('./liveChannelNames');
const { staticBadChannelReason } = require('./liveChannelFilter');
const { TOPIC_LABELS, thematicCategoryOf, countryLabelOf } = require('./liveTopics');
const { SPORTS_CHANNELS, CHANNEL_LOGOS } = require('./sportsChannels');

const verifiedSeed = require('./data/liveChannelsSeed.json');
const unverifiedSeed = require('./data/liveChannelsUnverifiedSeed.json');
let megaSeed = [];
try {
  megaSeed = require('./data/liveChannelsMegaSeed.json');
} catch {
  // La mega-sonda aún no ha corrido en CI; la lista sale con las demás fuentes.
}
let tvclubSeed = [];
try {
  tvclubSeed = require('./data/liveChannelsTvclubSeed.json');
} catch {
  // La sonda de tvcluboficial aún no ha corrido en CI.
}
let entSeed = [];
try {
  entSeed = require('./data/liveChannelsEntSeed.json');
} catch {
  // La sonda de ENT Pack (40media Group) aún no ha corrido en CI.
}
let sportsSeed = null;
try {
  sportsSeed = require('./data/liveChannelsSportsSeed.json');
} catch {
  // La sonda de deportes curados aún no ha corrido en CI; cae a SPORTS_CHANNELS.
}

const GENERATED_NOTE = '# Generada por scripts/m3u-export.mjs — no editar a mano';

/** Orden de temas dentro de cada grupo de país. */
const TOPIC_ORDER = ['deportes', 'noticias', 'entretenimiento', 'cine', 'infantil',
  'anime', 'musica', 'documentales', 'religion'];
const topicOrder = new Map(TOPIC_ORDER.map((t, i) => [t, i]));
const TOPIC_GROUP_LABELS = new Set(Object.values(TOPIC_LABELS)); // «Deportes», «Cine»…
const PANEL_EXTRA_LABELS = new Set(['24/7', 'Eventos', 'Plataformas']);
const esCollator = new Intl.Collator('es');

function groupTier(group) {
  if (PANEL_EXTRA_LABELS.has(group)) return 2;
  if (TOPIC_GROUP_LABELS.has(group)) return 1;
  return 0;
}

const slugOf = (name) => String(name || '')
  .normalize('NFD').replace(/[̀-ͯ]/g, '')
  .toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60);

const normName = (value) => String(value || '')
  .normalize('NFD').replace(/[̀-ͯ]/g, '')
  .toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();

const baseNameOf = (name) => String(name || '').replace(/\s*\[Opc\.?\s*\d+\]\s*$/i, '').trim();

const esc = (value) => String(value || '').replace(/"/g, "'").trim();

/** Clave de deduplicación de URL: conserva parámetros de canal (?network_id=…) pero ignora marcas de lista. */
function streamUrlKey(rawUrl) {
  const s = String(rawUrl || '').trim();
  if (!s.includes('?')) return s;
  try {
    const u = new URL(s);
    u.searchParams.delete('PlaylistM3UCL');
    for (const k of [...u.searchParams.keys()]) {
      if (/^utm_/i.test(k)) u.searchParams.delete(k);
    }
    const qs = u.searchParams.toString();
    return `${u.origin}${u.pathname}${qs ? `?${qs}` : ''}`;
  } catch {
    return s.split('?')[0];
  }
}

/** Una entrada EXTINF por URL; las señales extra llevan « · señal N». */
function entryLines({ name, slug, logo, group, url, ua, ref, suffix }) {
  const lines = [
    `#EXTINF:-1 tvg-id="${esc(slug)}" tvg-logo="${esc(logo)}" group-title="${esc(group)}",${esc(name)}${suffix || ''}`,
  ];
  if (ua) lines.push(`#EXTVLCOPT:http-user-agent=${ua}`);
  if (ref) lines.push(`#EXTVLCOPT:http-referrer=${ref}`);
  lines.push(url);
  return lines;
}

/**
 * Texto M3U completo. `channels` llega ya ordenado de playlistChannels()
 * (cada canal trae `group`, `urls`, `logo` y `unverified`).
 */
function buildM3U(channels, { generatedAt } = {}) {
  const lines = ['#EXTM3U', GENERATED_NOTE];
  if (generatedAt) lines.push(`# Fecha: ${generatedAt}`);
  let entries = 0;
  for (const ch of channels) {
    ch.urls.forEach((u, i) => {
      lines.push(...entryLines({
        name: ch.name,
        slug: i === 0 ? ch.slug : `${ch.slug}-senal-${i + 1}`,
        logo: ch.logo,
        group: ch.group,
        url: u.url,
        ua: u.ua,
        ref: u.ref,
        suffix: i === 0 ? '' : ` · señal ${i + 1}`,
      }));
      entries += 1;
    });
  }
  return { m3u: lines.join('\n') + '\n', entries, channels: channels.length };
}

/** Fusiona una entrada cruda en el mapa «grupo|nombre» (varias señales por canal). */
function mergeInto(merged, raw, { unverified, segmentVerified = false, topicFixed, countryFixed } = {}) {
  const country = countryFixed !== undefined
    ? countryFixed
    : (raw.country || countryLabelOf(raw.category) || '');
  const clean = cleanChannelName(baseNameOf(raw.name), country || topicFixed || raw.category);
  const badReason = staticBadChannelReason({
    name: clean,
    rawName: raw.name,
    category: raw.category,
    url: raw.url,
    isAdult: raw.is_adult,
    unverified: Boolean(unverified),
  });
  if (badReason) return;
  const topic = topicFixed || thematicCategoryOf(clean, raw.category);
  const group = country || TOPIC_LABELS[topic] || 'Otros';
  const norm = normName(clean);
  const key = `${group}|${norm}`;
  const entry = { url: raw.url, ua: raw.ua || '', ref: raw.ref || '', seg: Boolean(segmentVerified) };
  if (!entry.url) return;
  const existing = merged.get(key);
  if (existing) {
    const entryKey = streamUrlKey(entry.url);
    if (!existing.urls.some((u) => streamUrlKey(u.url) === entryKey)) {
      existing.urls.push(entry);
    }
    if (!existing.logo && raw.logo) existing.logo = raw.logo;
    if (existing.unverified && !unverified) existing.unverified = false;
    if (!existing.segmentVerified && segmentVerified) existing.segmentVerified = true;
    return;
  }
  merged.set(key, {
    name: clean,
    norm,
    slug: slugOf(clean),
    topic,
    group,
    logo: raw.logo || '',
    urls: [entry],
    unverified,
    segmentVerified: Boolean(segmentVerified),
  });
}

function qualityTier(channel) {
  if (channel.segmentVerified) return 0;
  if (!channel.unverified) return 1;
  return 2;
}

/**
 * Lista completa en orden editorial: primero los grupos de país/región en
 * alfabético (Argentina, Bolivia, …, ENT, España, México, Nicaragua…), luego
 * los grupos temáticos («Deportes», «Música»…) y al final los bloques crudos de
 * panel («24/7», «Eventos», «Plataformas»). Dentro de cada grupo van siempre
 * primero los canales verificados hasta segmento real de vídeo.
 */
function buildPlaylistChannels() {
  const merged = new Map();
  // Primero las fuentes verificadas por segmento para que la señal 1 de cada
  // canal sea siempre la comprobada y las listas sin segmento entren de respaldo.
  for (const raw of verifiedSeed) mergeInto(merged, raw, { unverified: false, segmentVerified: true });
  for (const raw of tvclubSeed) {
    const unv = raw.unverified === true;
    mergeInto(merged, raw, { unverified: unv, segmentVerified: !unv, topicFixed: raw.topic, countryFixed: raw.country });
  }
  for (const raw of entSeed) {
    const unv = raw.unverified !== false;
    mergeInto(merged, raw, { unverified: unv, segmentVerified: !unv, topicFixed: raw.topic, countryFixed: raw.country });
  }
  if (Array.isArray(sportsSeed) && sportsSeed.length > 0) {
    for (const raw of sportsSeed) {
      mergeInto(merged, raw, { unverified: false, segmentVerified: true, topicFixed: 'deportes', countryFixed: raw.country || '' });
    }
  } else {
    // Respaldo inicial si aún no existe semilla verificada de deportes.
    for (const c of SPORTS_CHANNELS) {
      if (!c.fallback) continue;
      mergeInto(merged, { name: c.name, logo: CHANNEL_LOGOS[c.key] || '', url: c.fallback },
        { unverified: false, segmentVerified: true, topicFixed: 'deportes', countryFixed: '' });
    }
  }
  for (const raw of unverifiedSeed) mergeInto(merged, raw, { unverified: raw.unverified !== false, segmentVerified: false });
  for (const raw of megaSeed) {
    mergeInto(merged, raw, { unverified: raw.unverified !== false, segmentVerified: false, topicFixed: raw.topic, countryFixed: raw.country });
  }
  return [...merged.values()]
    .sort((a, b) =>
      groupTier(a.group) - groupTier(b.group)
      || esCollator.compare(a.group, b.group)
      || qualityTier(a) - qualityTier(b)
      || (topicOrder.get(a.topic) ?? 99) - (topicOrder.get(b.topic) ?? 99)
      || esCollator.compare(a.name, b.name))
    .map((ch) => ({
      ...ch,
      urls: ch.urls.length > 1
        ? [...ch.urls].sort((a, b) =>
            (b.seg ? 1 : 0) - (a.seg ? 1 : 0)
            || (/^https:/i.test(b.url) ? 1 : 0) - (/^https:/i.test(a.url) ? 1 : 0))
        : ch.urls,
    }));
}

let cachedPlaylist;
let channelById;
let channelBySlug;
let groupsById;
function ensurePlaylistIndex() {
  if (cachedPlaylist) return;
  const channels = buildPlaylistChannels();
  const groupSlugs = new Map();
  const usedIds = new Set();
  channelById = new Map();
  channelBySlug = new Map();
  groupsById = new Map();
  cachedPlaylist = channels.map((ch) => {
    if (!groupSlugs.has(ch.group)) groupSlugs.set(ch.group, slugOf(ch.group));
    const groupSlug = groupSlugs.get(ch.group) || 'otros';
    const base = ch.slug || slugOf(ch.name) || 'canal';
    let slug = base;
    let suffix = 2;
    let id = `rlch:m3u:${groupSlug}:${slug}`;
    while (usedIds.has(id)) {
      slug = `${base}-${suffix++}`;
      id = `rlch:m3u:${groupSlug}:${slug}`;
    }
    usedIds.add(id);
    const entry = { ...ch, id, groupSlug };
    channelById.set(id, entry);
    const prev = channelBySlug.get(base);
    if (!prev || qualityTier(entry) < qualityTier(prev)) {
      channelBySlug.set(base, entry);
    }
    if (!groupsById.has(ch.group)) groupsById.set(ch.group, []);
    groupsById.get(ch.group).push(entry);
    return entry;
  });
}

function playlistChannels() {
  ensurePlaylistIndex();
  return cachedPlaylist;
}

function playlistGroups() {
  ensurePlaylistIndex();
  return [...groupsById.entries()].map(([name, channels]) => ({
    name, id: `tv_m3u_${channels[0].groupSlug}`, count: channels.length,
  }));
}

function playlistMeta(channel) {
  const posterFallback = config.addonBaseUrl
    ? `${config.addonBaseUrl}/assets/logo.png`
    : 'https://raw.githubusercontent.com/noe359866-code/SAS5/main/assets/logo.png';
  return {
    id: channel.id,
    type: 'tv',
    name: channel.name,
    description: `${channel.name} en vivo · ${channel.group}.`,
    genres: ['TV en vivo', channel.group],
    poster: channel.logo || posterFallback,
    posterShape: 'square',
    logo: channel.logo || undefined,
    background: channel.logo || posterFallback,
  };
}

function playlistMetas(groupName, { skip = 0, limit = 100, search = '' } = {}) {
  ensurePlaylistIndex();
  let channels = groupsById.get(groupName) || [];
  const q = normName(search);
  if (q) {
    // Si buscan desde cualquier estante, priorizar coincidencias del grupo y luego globales.
    const inGroup = channels.filter((ch) => (ch.norm || normName(ch.name)).includes(q));
    if (inGroup.length > 0) {
      channels = inGroup;
    } else {
      channels = cachedPlaylist.filter((ch) => (ch.norm || normName(ch.name)).includes(q));
    }
  }
  const start = Math.max(0, Number(skip) || 0);
  const end = start + Math.max(0, Number(limit) || 0);
  return channels.slice(start, end).map(playlistMeta);
}

function playlistChannelById(id) {
  ensurePlaylistIndex();
  const raw = String(id || '');
  const exact = channelById.get(raw);
  if (exact) return exact;
  // Compatibilidad con favoritos/biblioteca antiguos: rlch:<slug> o rlch:lv:<cat>:<slug>
  if (raw.startsWith('rlch:')) {
    const parts = raw.split(':');
    const legacySlug = slugOf(parts[parts.length - 1]);
    if (legacySlug && channelBySlug.has(legacySlug)) return channelBySlug.get(legacySlug);
  }
  return null;
}

function playlistStreams(id) {
  const channel = playlistChannelById(id);
  if (!channel) return [];
  const binge = `ramdonlatam-m3u-${channel.groupSlug}-${channel.slug || slugOf(channel.name)}`;
  return channel.urls.slice(0, 8).map((source, index) => {
    const reqHeaders = {
      ...(source.ua ? { 'User-Agent': source.ua } : {}),
      ...(source.ref ? { Referer: source.ref } : {}),
    };
    const hasHeaders = Object.keys(reqHeaders).length > 0;
    // notWebReady: true es indispensable en Stremio para que los HLS http:// y
    // los manifiestos sin CORS en segmentos pasen por el Streaming Server local
    // o el reproductor nativo en lugar de fallar por Mixed Content/CORS en la WebView HTTPS.
    const behaviorHints = {
      notWebReady: true,
      bingeGroup: binge,
      ...(hasHeaders ? { proxyHeaders: { request: reqHeaders } } : {}),
    };
    return {
      name: channel.name,
      title: ['🔴 En vivo', index ? `Opción ${index + 1}` : '', channel.group].filter(Boolean).join(' · '),
      url: source.url,
      behaviorHints,
    };
  });
}

module.exports = {
  buildM3U, playlistChannels, playlistGroups, playlistMetas, playlistMeta,
  playlistChannelById, playlistStreams, GENERATED_NOTE,
};
