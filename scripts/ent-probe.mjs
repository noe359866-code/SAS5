#!/usr/bin/env node
/**
 * Sonda ampliada de canales ENT Pack / 40media Group / Elektamedia / NeoTV.
 *
 * Qué cubre:
 *  1. Los 8 canales del paquete ENT de 40media Group (`ENT Channel`, `ENT Family`,
 *     `ENT Movies`, `ENT Drama`, `ENT Classic`, `ENT Life`, `ENT Extreme`,
 *     `ENT Comedy`) probados en los 3 CDNs del grupo (`cdn.40mediagroup.com`,
 *     `cdn.global.elektamedia.com`, `stream.elektamedia.com`) y sus variantes de
 *     manifiesto (`master.m3u8`, `playlist.m3u8`, `tracks-v1a1/mono.ts.m3u8`).
 *  2. Todos los canales hermanos de la red Elektamedia / 40media (`Spark`,
 *     `TL+`, `TL+ Santa Ana`, `Primired`, `ONR`, `SportMax`, `Z Sound`,
 *     `Totalmusic`, `Totalmusic 80s`, `Totalmusic 00s`, `Totalmusic Concerts`,
 *     `Totalmusic Dance`).
 *  3. Autodescubrimiento en `40mediagroup.com/canales`, candidatos `ENT_*` /
 *     `Totalmusic_*` en `c7eds` y `c4eds`, y canales de entretenimiento/cine/anime
 *     del listado comunitario Elektamedia/NeoTV (`amazeyourself/m3u/elektamedia.m3u`).
 *  4. Verificación estricta de cadena HLS completa (maestra → variante → primer
 *     segmento con bytes de vídeo MPEG-TS/fMP4/HLS cifrado) con reintento ante
 *     microcortes del CDN. Todos quedan bajo el grupo dedicado «ENT».
 */

import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const fs = require('node:fs');

const { cleanChannelName } = require('../lib/liveChannelNames');
const { badChannelReason } = require('../lib/liveChannelFilter');
const { thematicCategoryOf } = require('../lib/liveTopics');
const { enrichSeedWithLogos, enrichSeedFromLocalLogos } = require('./live-logos.cjs');
const probe = require('../lib/channelProbe');
const seedUtil = require('../lib/channelSeed');

const QUARANTINE_PATH = '.probe/channels-quarantine.json';
const LEDGER_PATH = '.probe/channels-health.json';

const GENERIC_UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';
const TIMEOUT_MS = 9_000;
const CONCURRENCY = 20;

const HOSTS = [
  'cdn.40mediagroup.com',
  'cdn.global.elektamedia.com',
  'stream.elektamedia.com',
];

const ENTRY_FILES = [
  'master.m3u8',
  'tracks-v1a1/mono.ts.m3u8',
  'tracks-v1a1/mono.m3u8',
  'playlist.m3u8',
];

const ELEKTAMEDIA_M3U_URL = 'https://raw.githubusercontent.com/amazeyourself/m3u/main/elektamedia.m3u';
const FOURTYMEDIA_PAGES = [
  'https://www.40mediagroup.com/canales',
  'https://40mediagroup.com/canales',
];

const OUT_JSON = 'lib/data/liveChannelsEntSeed.json';
const OUT_MD = '.probe/ent-channels.md';

/** Catálogo oficial ENT Pack + Elektamedia / 40media Group. */
const CORE_CHANNELS = [
  {
    name: 'ENT Channel',
    paths: ['c7eds/ENT_Channel'],
    topic: 'entretenimiento',
    logo: 'https://www.40mediagroup.com/images/channels/ent-channel.png',
  },
  {
    name: 'ENT Family',
    paths: ['c7eds/ENT_Family'],
    topic: 'entretenimiento',
    logo: 'https://www.40mediagroup.com/images/channels/ent-family.png',
  },
  {
    name: 'ENT Movies',
    paths: ['c7eds/ENT_Movies'],
    topic: 'cine',
    logo: 'https://www.40mediagroup.com/images/channels/ent-movies.png',
  },
  {
    name: 'ENT Drama',
    paths: ['c7eds/ENT_Drama'],
    topic: 'cine',
    logo: 'https://www.40mediagroup.com/images/channels/ent-drama.png',
  },
  {
    name: 'ENT Classic',
    paths: ['c7eds/ENT_Classics', 'c7eds/ENT_Classic'],
    topic: 'cine',
    logo: 'https://www.40mediagroup.com/images/channels/ent-classic.png',
  },
  {
    name: 'ENT Life',
    paths: ['c7eds/ENT_Life', 'c4eds/ENT_Life'],
    topic: 'cine',
    logo: 'https://www.40mediagroup.com/images/channels/ent-life.png',
  },
  {
    name: 'ENT Extreme',
    paths: ['c7eds/ENT_Extreme', 'c4eds/ENT_Extreme'],
    fallbackPaths: ['c7eds/Totalmusic_Concerts'],
    topic: 'entretenimiento',
    logo: 'https://www.40mediagroup.com/images/channels/ent-extreme.png',
  },
  {
    name: 'ENT Comedy',
    paths: ['c7eds/ENT_Comedy', 'c4eds/ENT_Comedy'],
    fallbackPaths: ['c7eds/Totalmusic_Dance'],
    topic: 'cine',
    logo: 'https://www.40mediagroup.com/images/channels/ent-comedy.png',
  },
  {
    name: 'Spark',
    paths: ['c4eds/Spark', 'c7eds/Spark'],
    topic: 'entretenimiento',
    logo: 'https://arc.cms.elektamedia.com/media/uploads/channel/spark/spark.png',
  },
  {
    name: 'TL+',
    paths: ['c7eds/TLMasSV', 'c4eds/TLMasSV'],
    topic: 'entretenimiento',
    logo: 'https://arc.cms.elektamedia.com/media/uploads/channel/51b63550-8da5-41c0-a22b-7cf6324e8aeb/channel-icon/2026/03/08/1773000093297-kyp1tw-tlmaslogo.png',
  },
  {
    name: 'TL+ Santa Ana',
    paths: ['c7eds/TLMasSV_SantaAna'],
    topic: 'entretenimiento',
    logo: 'https://arc.cms.elektamedia.com/media/uploads/channel/a3505eb4-dd18-4e9a-a06f-121c6317dc80/channel-icon/2026/03/08/1773008328214-m22o95-tlmas_santa_ana.png',
  },
  {
    name: 'Primired',
    paths: ['c7eds/Primired', 'c4eds/Primired'],
    topic: 'entretenimiento',
    logo: 'https://arc.cms.elektamedia.com/media/uploads/channel/96f47b4f-6559-4b01-b3cb-4e5ea5d3ae36/channel-icon/2026/03/23/1774305986670-qtfeqq-primired.png',
  },
  {
    name: 'ONR',
    paths: ['c7eds/ONR', 'c4eds/ONR'],
    topic: 'entretenimiento',
    logo: 'https://arc.cms.elektamedia.com/media/uploads/channel/674f24d0-eafa-4b3c-824f-653f83d9ad64/channel-icon/2026/04/06/1775516992077-zglgon-icon2.png',
  },
  {
    name: 'SportMax',
    paths: ['c7eds/SportMax_AR_Feed1', 'c7eds/SportMax_AR_Feed2', 'c7eds/SportMax'],
    topic: 'deportes',
    logo: 'https://arc.cms.elektamedia.com/media/uploads/channel/ef4cd7cc-89a7-499e-9c04-49249d56db9f/channel-icon/2026/03/23/1774306183054-uhirfw-favicon-1.png',
  },
  {
    name: 'Z Sound',
    paths: ['c7eds/Z_Sound', 'c4eds/Z_Sound'],
    topic: 'musica',
    logo: 'https://static.elektamedia.com/ch/tmc_main.png',
  },
  {
    name: 'Totalmusic',
    paths: ['c7eds/Totalmusic'],
    topic: 'musica',
    logo: 'https://static.elektamedia.com/ch/tmc_main.png',
  },
  {
    name: 'Totalmusic 80s',
    paths: ['c7eds/Totalmusic_80s'],
    topic: 'musica',
    logo: 'https://static.elektamedia.com/ch/tmc_80s.png',
  },
  {
    name: 'Totalmusic 00s',
    paths: ['c7eds/Totalmusic_00s'],
    topic: 'musica',
    logo: 'https://static.elektamedia.com/ch/tmc_00s.png',
  },
  {
    name: 'Totalmusic Concerts',
    paths: ['c7eds/Totalmusic_Concerts'],
    topic: 'musica',
    logo: 'https://static.elektamedia.com/ch/tmc_concerts.png',
  },
  {
    name: 'Totalmusic Dance',
    paths: ['c7eds/Totalmusic_Dance'],
    topic: 'musica',
    logo: 'https://static.elektamedia.com/ch/tmc_dance.png',
  },
];

/** Slugs candidatos extra para descubrir nuevos canales ENT / Totalmusic si 40media los activa. */
const DISCOVERY_CANDIDATES = [
  { name: 'ENT Action', slug: 'ENT_Action', topic: 'cine', logo: 'https://www.40mediagroup.com/images/channels/ent-action.png' },
  { name: 'ENT Series', slug: 'ENT_Series', topic: 'entretenimiento', logo: 'https://www.40mediagroup.com/images/channels/ent-series.png' },
  { name: 'ENT Kids', slug: 'ENT_Kids', topic: 'infantil', logo: 'https://www.40mediagroup.com/images/channels/ent-kids.png' },
  { name: 'ENT Retro', slug: 'ENT_Retro', topic: 'entretenimiento', logo: 'https://www.40mediagroup.com/images/channels/ent-retro.png' },
  { name: 'ENT Horror', slug: 'ENT_Horror', topic: 'cine', logo: 'https://www.40mediagroup.com/images/channels/ent-horror.png' },
  { name: 'ENT Sci-Fi', slug: 'ENT_SciFi', topic: 'cine', logo: '' },
  { name: 'ENT Romance', slug: 'ENT_Romance', topic: 'cine', logo: '' },
  { name: 'ENT Anime', slug: 'ENT_Anime', topic: 'anime', logo: '' },
  { name: 'ENT Docs', slug: 'ENT_Docs', topic: 'documentales', logo: '' },
  { name: 'ENT Sports', slug: 'ENT_Sports', topic: 'deportes', logo: '' },
  { name: 'ENT Plus', slug: 'ENT_Plus', topic: 'entretenimiento', logo: '' },
  { name: 'Totalmusic 90s', slug: 'Totalmusic_90s', topic: 'musica', logo: '' },
  { name: 'Totalmusic 70s', slug: 'Totalmusic_70s', topic: 'musica', logo: '' },
  { name: 'Totalmusic Hits', slug: 'Totalmusic_Hits', topic: 'musica', logo: '' },
  { name: 'Totalmusic Rock', slug: 'Totalmusic_Rock', topic: 'musica', logo: '' },
  { name: 'Totalmusic Pop', slug: 'Totalmusic_Pop', topic: 'musica', logo: '' },
  { name: 'Totalmusic Latin', slug: 'Totalmusic_Latin', topic: 'musica', logo: '' },
];

/** Canales directos adicionales de entretenimiento y cine web asociados al bloque ENT. */
const EXTRA_DIRECT_ENT = [
  { name: 'zén!th', topic: 'entretenimiento', logo: 'https://iptv.toonix.ink/channelLogos/Custom/Webchannel/ZEN1TH.png', url: 'https://live.azenagroup.com/zenith/index.m3u8' },
  { name: 'MyTime Movie Network', topic: 'cine', logo: 'https://i.imgur.com/aiGQtzI.png', url: 'https://appletree-mytime-samsungmexico.amagi.tv/playlist720_p.m3u8' },
  { name: 'Orbit TV', topic: 'cine', logo: 'https://www.vivalivetv.com/public/files/shows/0/1/2405-640x360-FFFFFF.jpg', url: 'https://edge.essastream.com/orbittv/tracks-v1a1/mono.m3u8' },
  { name: 'Megacine TV', topic: 'cine', logo: '', url: 'https://cnn.hostlagarto.com/megacinetv/playlist.m3u8' },
  { name: 'Onda TV', topic: 'cine', logo: 'https://i.imgur.com/RUIyD9a.png', url: 'https://cnn.hostlagarto.com/ondatv/index.m3u8' },
  { name: 'Xtrema Acción', topic: 'cine', logo: 'https://i.imgur.com/z5NwizH.png', url: 'https://stmv6.voxtvhd.com.br/cineaccion/cineaccion/playlist.m3u8' },
  { name: 'Xtrema Cartoons', topic: 'infantil', logo: 'https://i.imgur.com/X2d8y4e.png', url: 'https://stmv6.voxtvhd.com.br/xtremacartoons/xtremacartoons/playlist.m3u8' },
  { name: 'El Chavo TV', topic: 'entretenimiento', logo: '', url: 'https://live20.bozztv.com/giatvplayout7/giatv-211465/playlist.m3u8' },
];

const slugOf = (name) => String(name || '')
  .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
  .toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60);

const sanitizeLogo = (raw) => seedUtil.sanitizeLogo(raw, { httpsOnly: true });

async function fetchHeadBytes(url, { headers = {}, maxBytes = 12288, timeoutMs = TIMEOUT_MS, useRange = true } = {}) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const reqHeaders = { 'User-Agent': GENERIC_UA, ...headers };
    if (useRange && !reqHeaders.Range) {
      reqHeaders.Range = `bytes=0-${Math.max(255, maxBytes - 1)}`;
    }
    const res = await fetch(url, {
      redirect: 'follow',
      headers: reqHeaders,
      signal: controller.signal,
    });
    const chunks = [];
    let total = 0;
    if (res.body && typeof res.body.getReader === 'function') {
      const reader = res.body.getReader();
      try {
        while (total < maxBytes) {
          const { done, value } = await reader.read();
          if (done || !value) break;
          chunks.push(Buffer.from(value));
          total += value.byteLength;
          if (total >= maxBytes) break;
        }
      } finally {
        await reader.cancel().catch(() => {});
      }
    } else {
      const ab = await res.arrayBuffer();
      chunks.push(Buffer.from(ab).subarray(0, maxBytes));
    }
    return {
      status: res.status,
      finalUrl: res.url || url,
      contentType: res.headers.get('content-type') || '',
      buf: Buffer.concat(chunks).subarray(0, maxBytes),
    };
  } catch {
    return { status: 0, finalUrl: url, contentType: '', buf: Buffer.alloc(0) };
  } finally {
    clearTimeout(timer);
  }
}

const freshAliveVerdicts = new Map();

/** Verifica cadena HLS completa reutilizando `lib/channelProbe.js` (con reintento en transitorios). */
async function verifyWithRetry(url) {
  const res = await probe.verifyHlsChain(url, {
    timeoutMs: TIMEOUT_MS,
    retries: 1,
    retryBaseMs: 250,
    confirmDelayMs: 0,
  });
  if (res.verdict === 'alive') {
    freshAliveVerdicts.set(url, res);
    return true;
  }
  return false;
}

const mapLimit = probe.mapLimit;

/** Busca una URL viva en un host dado probando `paths` y `ENTRY_FILES`. */
async function findLiveOnHost(host, paths) {
  for (const p of paths) {
    for (const entry of ENTRY_FILES) {
      const url = `https://${host}/live/${p}/SA_LIVE_hls_enc/${entry}`;
      if (await verifyWithRetry(url)) return url;
    }
  }
  return '';
}

const parseM3U = (text) => seedUtil.parseM3U(text, { httpsLogoOnly: true, stripLeadingDecor: false });

async function discoverExtraFrom40MediaWeb() {
  const extraPaths = new Set();
  for (const pageUrl of FOURTYMEDIA_PAGES) {
    const res = await fetchHeadBytes(pageUrl, { maxBytes: 250_000, useRange: false, timeoutMs: 6_000 });
    if (res.status !== 200) continue;
    const html = res.buf.toString('utf8');
    for (const m of html.matchAll(/\/live\/(c\d+eds\/[A-Za-z0-9_-]+)\/SA_LIVE_hls_enc/g)) {
      extraPaths.add(m[1]);
    }
  }
  return [...extraPaths];
}

(async () => {
  const out = [];
  const say = (line = '') => { out.push(line); console.log(line); };

  try {
    say('# Sonda ampliada ENT Pack · 40media Group · Elektamedia · NeoTV');
    say('');
    say(`Fecha: ${new Date().toISOString()}`);
    say('');

    const rows = [];
    const knownPaths = new Set(
      CORE_CHANNELS.flatMap((c) => [...c.paths, ...(c.fallbackPaths || [])]),
    );
    const knownNames = new Set(CORE_CHANNELS.map((c) => slugOf(c.name)));

    // 1. Verificar canales oficiales del grupo en los 3 CDNs
    say('## 1. Red oficial 40media Group / Elektamedia');
    say('');
    say('| Canal | Tema | cdn.40mediagroup.com | cdn.global.elektamedia.com | stream.elektamedia.com |');
    say('|---|---|---|---|---|');

    let coreVerified = 0;
    for (const ch of CORE_CHANNELS) {
      const hostUrls = await Promise.all(HOSTS.map((host) => findLiveOnHost(host, ch.paths)));
      let activeUrls = hostUrls.filter(Boolean);
      let usedFallback = false;
      if (activeUrls.length === 0 && ch.fallbackPaths?.length) {
        const fbUrls = await Promise.all(HOSTS.slice(0, 2).map((host) => findLiveOnHost(host, ch.fallbackPaths)));
        activeUrls = fbUrls.filter(Boolean);
        usedFallback = activeUrls.length > 0;
      }
      const marks = HOSTS.map((_, idx) => {
        if (hostUrls[idx]) return '✅ viva';
        if (usedFallback && idx < activeUrls.length) return '✅ espejo';
        return '✖';
      });
      say(`| ${ch.name} | ${ch.topic} | ${marks[0]} | ${marks[1]} | ${marks[2]} |`);
      if (activeUrls.length > 0) coreVerified += 1;
      for (const url of activeUrls) {
        rows.push({
          name: ch.name,
          slug: slugOf(ch.name),
          topic: ch.topic,
          country: 'ENT',
          logo: sanitizeLogo(ch.logo),
          url,
          unverified: false,
        });
      }
    }
    say('');
    say(`Canales oficiales verificados: **${coreVerified}/${CORE_CHANNELS.length}**`);
    say('');

    // 2. Autodescubrimiento en 40mediagroup.com y slugs candidatos ENT_* / Totalmusic_*
    const webPaths = await discoverExtraFrom40MediaWeb();
    const candidateItems = [...DISCOVERY_CANDIDATES];
    for (const wp of webPaths) {
      if (knownPaths.has(wp)) continue;
      const slugPart = wp.split('/')[1] || wp;
      if (!candidateItems.some((c) => c.slug === slugPart)) {
        candidateItems.push({
          name: slugPart.replace(/_/g, ' '),
          slug: slugPart,
          customPath: wp,
          topic: thematicCategoryOf(slugPart.replace(/_/g, ' '), ''),
          logo: '',
        });
      }
    }

    const discovered = await mapLimit(candidateItems, 10, async (cand) => {
      const paths = cand.customPath ? [cand.customPath] : [`c7eds/${cand.slug}`, `c4eds/${cand.slug}`];
      const urls = (await Promise.all(HOSTS.slice(0, 2).map((h) => findLiveOnHost(h, paths)))).filter(Boolean);
      return { cand, urls };
    });

    let extraFound = 0;
    for (const { cand, urls } of discovered) {
      if (!urls.length) continue;
      const s = slugOf(cand.name);
      if (knownNames.has(s)) continue;
      knownNames.add(s);
      extraFound += 1;
      for (const url of urls) {
        rows.push({
          name: cand.name,
          slug: s,
          topic: cand.topic,
          country: 'ENT',
          logo: sanitizeLogo(cand.logo),
          url,
          unverified: false,
        });
      }
    }

    // 3. Canales asociados del paquete Elektamedia / NeoTV (entretenimiento, cine, anime, infantil, música)
    say('## 2. Paquete asociado Elektamedia / NeoTV (`elektamedia.m3u` + canales directos)');
    say('');
    const usedStreamUrls = new Set(rows.map((r) => r.url.split('?')[0]));
    const elektaRes = await fetchHeadBytes(ELEKTAMEDIA_M3U_URL, { maxBytes: 512_000, useRange: false });
    let partnerVerified = 0;
    const wantedPartners = [...EXTRA_DIRECT_ENT.map((e) => ({
      name: cleanChannelName(e.name, 'ENT'),
      slug: slugOf(cleanChannelName(e.name, 'ENT')),
      topic: e.topic,
      logo: sanitizeLogo(e.logo),
      url: e.url,
    }))];
    if (elektaRes.status === 200) {
      const parsed = parseM3U(elektaRes.buf.toString('utf8'));
      for (const entry of parsed) {
        // Excluir URLs ya cubiertas por la red oficial 40media/Elektamedia
        if (/40mediagroup\.com|elektamedia\.com/i.test(entry.url)) continue;
        if (seedUtil.isNonStreamPageUrl(entry.url)) continue;
        // Excluir radios puras y señales regionales locales; quedarnos con entretenimiento, cine, anime, retro, música, deportes
        if (/^radio$/i.test(entry.group)) continue;
        if (/^regional$/i.test(entry.group) && !/azenagroup/i.test(entry.url)) continue;
        // Evitar URLs con credenciales privadas incrustadas en query
        if (/[?&](?:username|password)=/i.test(entry.url)) continue;
        const clean = cleanChannelName(entry.name, 'ENT');
        const s = slugOf(clean);
        if (!clean || knownNames.has(s) || usedStreamUrls.has(entry.url.split('?')[0])) continue;
        if (badChannelReason({ name: clean, rawName: entry.name, category: entry.group, url: entry.url, unverified: false })) {
          continue;
        }
        let topic = 'entretenimiento';
        if (/anime/i.test(entry.group)) topic = 'anime';
        else if (/cine/i.test(entry.group)) topic = 'cine';
        else if (/music/i.test(entry.group)) topic = 'musica';
        else if (/deport/i.test(entry.group)) topic = 'deportes';
        else if (/retro/i.test(entry.group) && /magic kids/i.test(clean)) topic = 'infantil';
        else topic = thematicCategoryOf(clean, '');
        wantedPartners.push({ name: clean, slug: s, topic, logo: entry.logo, url: entry.url });
      }
    }

    const checkedPartners = await mapLimit(wantedPartners, CONCURRENCY, async (p) => ({
      p,
      ok: await verifyWithRetry(p.url),
    }));

    for (const { p, ok } of checkedPartners) {
      if (!ok || knownNames.has(p.slug) || usedStreamUrls.has(p.url.split('?')[0])) continue;
      knownNames.add(p.slug);
      usedStreamUrls.add(p.url.split('?')[0]);
      partnerVerified += 1;
      rows.push({
        name: p.name,
        slug: p.slug,
        topic: p.topic,
        country: 'ENT',
        logo: p.logo,
        url: p.url,
        unverified: false,
      });
      say(`- ✅ **${p.name}** (${p.topic})`);
    }
    say('');
    say(`Resumen total ENT: **${knownNames.size}** canales únicos (**${coreVerified}** red 40media/Elektamedia + **${extraFound}** autodescubiertos + **${partnerVerified}** socios Elektamedia/NeoTV) · **${rows.length}** señales verificadas`);

    // Si nada verifica (posible geo-bloqueo total a CI), conservar respaldo básico
    if (rows.length === 0) {
      say('AVISO: ningún canal verificó desde CI; se conservan las URLs principales.');
      for (const ch of CORE_CHANNELS) {
        rows.push({
          name: ch.name,
          slug: slugOf(ch.name),
          topic: ch.topic,
          country: 'ENT',
          logo: sanitizeLogo(ch.logo),
          url: `https://${HOSTS[0]}/live/${ch.paths[0]}/SA_LIVE_hls_enc/master.m3u8`,
          unverified: true,
        });
      }
    }

    let current = [];
    try { current = JSON.parse(fs.readFileSync(OUT_JSON, 'utf8')); } catch {}
    if (rows.length >= 4) {
      // Conservar filas previas que no aparecieron en esta pasada (para que la
      // poda decida con strikes y cuarentena en vez de perder señales por un microcorte).
      const hasFallbackOnly = rows.every((r) => r.unverified);
      if (hasFallbackOnly && current.length >= 4) {
        say(`semilla ENT preservada (${current.length} filas) al no poder verificar desde CI`);
      } else {
        const quarantinedUrls = seedUtil.loadQuarantineUrlSet(QUARANTINE_PATH);
        // ENT permite duplicados intencionales de fallback (dos nombres sobre el mismo espejo);
        // deduplicamos por `slug|streamUrlKey` en vez de colapsar espejos con distinto nombre.
        const presentPairs = new Set(rows.map((r) => `${r.slug}|${seedUtil.streamUrlKey(r.url)}`));
        const revived = rows.filter((r) => quarantinedUrls.has(r.url) || quarantinedUrls.has(seedUtil.streamUrlKey(r.url))).map((r) => r.url);
        const preserved = [];
        for (const prev of current) {
          if (!prev?.url) continue;
          const pk = `${prev.slug}|${seedUtil.streamUrlKey(prev.url)}`;
          if (presentPairs.has(pk)) continue;
          const cleanPrevLogo = sanitizeLogo(prev.logo);
          if (badChannelReason({ name: cleanChannelName(prev.name, 'ENT'), rawName: prev.name, category: prev.topic, url: prev.url, logo: cleanPrevLogo, unverified: false })) continue;
          presentPairs.add(pk);
          preserved.push({ ...prev, logo: cleanPrevLogo });
        }
        let merged = [...rows, ...preserved];
        const extraSeeds = ['liveChannelsSeed.json', 'liveChannelsUnverifiedSeed.json', 'liveChannelsMegaSeed.json']
          .map((f) => { try { return JSON.parse(fs.readFileSync(`lib/data/${f}`, 'utf8')); } catch { return []; } });
        try {
          await enrichSeedWithLogos(merged, current, null, { extraSeeds });
        } catch {
          enrichSeedFromLocalLogos(merged, [current, ...extraSeeds]);
        }
        const beforeLogo = merged.length;
        merged = merged.filter((r) => {
          r.logo = sanitizeLogo(r.logo);
          return !badChannelReason({
            name: r.name, rawName: r.name, category: r.topic, url: r.url, logo: r.logo, unverified: false, requireLogo: true,
          });
        });
        const droppedNoLogo = beforeLogo - merged.length;
        fs.writeFileSync(OUT_JSON, `${JSON.stringify(merged, null, 1)}\n`);
        seedUtil.reviveFromHealth(revived, { ledgerPath: LEDGER_PATH, quarantinePath: QUARANTINE_PATH });
        if (process.env.FRESH_VERDICTS_PATH && freshAliveVerdicts.size) {
          seedUtil.saveFreshVerdicts(process.env.FRESH_VERDICTS_PATH, freshAliveVerdicts, { source: 'ent-probe' });
        }
        say(`semilla ENT escrita (fusión incremental): ${current.length} -> ${merged.length} (${rows.length} verificadas · ${preserved.length} preservadas · ${droppedNoLogo} sin imagen HTTPS omitidas)`);
      }
    } else {
      say(`semilla ENT NO escrita: ${rows.length} < 4 (guarda)`);
    }
  } catch (err) {
    say(`ERROR: ${err.message}`);
    process.exitCode = 1;
  } finally {
    fs.mkdirSync('.probe', { recursive: true });
    fs.writeFileSync(OUT_MD, out.join('\n') + '\n');
  }
})();
