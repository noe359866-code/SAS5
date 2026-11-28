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
function mergeInto(merged, raw, { unverified, topicFixed, countryFixed } = {}) {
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
  const key = `${group}|${normName(clean)}`;
  const entry = { url: raw.url, ua: raw.ua || '', ref: raw.ref || '' };
  if (!entry.url) return;
  const existing = merged.get(key);
  if (existing) {
    const entryKey = streamUrlKey(entry.url);
    if (!existing.urls.some((u) => streamUrlKey(u.url) === entryKey)) {
      existing.urls.push(entry);
    }
    if (!existing.logo && raw.logo) existing.logo = raw.logo;
    if (existing.unverified && !unverified) existing.unverified = false;
    return;
  }
  merged.set(key, {
    name: clean,
    slug: slugOf(clean),
    topic,
    group,
    logo: raw.logo || '',
    urls: [entry],
    unverified,
  });
}

/**
 * Lista completa en orden editorial: primero los grupos de país/región en
 * alfabético (EE. UU., España, Latinoamérica, México, Nicaragua…), luego los
 * grupos temáticos sin país («Deportes», «Música»…, donde caen los canales
 * internacionales verificados y los curados). Dentro de cada grupo: tema en
 * TOPIC_ORDER, verificados primero, alfabético al final.
 */
function buildPlaylistChannels() {
  const merged = new Map();
  // Primero las fuentes verificadas por segmento para que la señal 1 de cada
  // canal sea siempre la comprobada y las listas sin segmento entren de respaldo.
  for (const raw of verifiedSeed) mergeInto(merged, raw, { unverified: false });
  for (const raw of tvclubSeed) {
    mergeInto(merged, raw, { unverified: raw.unverified === true, topicFixed: raw.topic, countryFixed: raw.country });
  }
  for (const raw of entSeed) {
    mergeInto(merged, raw, { unverified: raw.unverified !== false, topicFixed: raw.topic, countryFixed: raw.country });
  }
  if (Array.isArray(sportsSeed) && sportsSeed.length > 0) {
    for (const raw of sportsSeed) {
      mergeInto(merged, raw, { unverified: false, topicFixed: 'deportes', countryFixed: raw.country || '' });
    }
  } else {
    // Respaldo inicial si aún no existe semilla verificada de deportes.
    for (const c of SPORTS_CHANNELS) {
      if (!c.fallback) continue;
      mergeInto(merged, { name: c.name, logo: CHANNEL_LOGOS[c.key] || '', url: c.fallback },
        { unverified: false, topicFixed: 'deportes', countryFixed: '' });
    }
  }
  for (const raw of unverifiedSeed) mergeInto(merged, raw, { unverified: raw.unverified !== false });
  for (const raw of megaSeed) {
    mergeInto(merged, raw, { unverified: raw.unverified !== false, topicFixed: raw.topic, countryFixed: raw.country });
  }
  return [...merged.values()]
    .sort((a, b) =>
      (TOPIC_GROUP_LABELS.has(a.group) ? 1 : 0) - (TOPIC_GROUP_LABELS.has(b.group) ? 1 : 0)
      || a.group.localeCompare(b.group, 'es')
      || (topicOrder.get(a.topic) ?? 99) - (topicOrder.get(b.topic) ?? 99)
      || (a.unverified ? 1 : 0) - (b.unverified ? 1 : 0)
      || a.name.localeCompare(b.name, 'es'))
    .map((ch) => ({ ...ch }));
}

let cachedPlaylist;
let channelById;
let groupsById;
function ensurePlaylistIndex() {
  if (cachedPlaylist) return;
  const channels = buildPlaylistChannels();
  const groupSlugs = new Map();
  const usedIds = new Set();
  channelById = new Map();
  groupsById = new Map();
  cachedPlaylist = channels.map((ch) => {
    if (!groupSlugs.has(ch.group)) groupSlugs.set(ch.group, slugOf(ch.group));
    const groupSlug = groupSlugs.get(ch.group) || 'otros';
    const base = slugOf(ch.name) || 'canal';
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

function playlistMetas(groupName, { skip = 0, limit = 100 } = {}) {
  ensurePlaylistIndex();
  const channels = groupsById.get(groupName) || [];
  const start = Math.max(0, Number(skip) || 0);
  const end = start + Math.max(0, Number(limit) || 0);
  return channels.slice(start, end).map(playlistMeta);
}

function playlistChannelById(id) {
  ensurePlaylistIndex();
  return channelById.get(String(id || '')) || null;
}

function playlistStreams(id) {
  const channel = playlistChannelById(id);
  if (!channel) return [];
  return channel.urls.slice(0, 8).map((source, index) => {
    const reqHeaders = {
      ...(source.ua ? { 'User-Agent': source.ua } : {}),
      ...(source.ref ? { Referer: source.ref } : {}),
    };
    const hasHeaders = Object.keys(reqHeaders).length > 0;
    const behaviorHints = {
      bingeGroup: `ramdonlatam-m3u-${channel.groupSlug}-${slugOf(channel.name)}`,
      ...(hasHeaders ? { notWebReady: true, proxyHeaders: { request: reqHeaders } } : {}),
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
