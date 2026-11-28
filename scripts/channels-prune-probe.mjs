#!/usr/bin/env node
/**
 * Auditoría integral y descarte de canales malos (en vivo desde GitHub Actions).
 *
 * Qué hace:
 *  1. Deportes curados (`lib/sportsChannels.js` + listas públicas `iptv-org`):
 *     verifica la cadena HLS completa (maestra → variante → primer segmento de
 *     vídeo) y escribe `lib/data/liveChannelsSportsSeed.json` solo con señales
 *     vivas, descartando fallbacks caídos.
 *  2. Semillas verificadas (`liveChannelsSeed.json`, `liveChannelsTvclubSeed.json`,
 *     `liveChannelsEntSeed.json`): limpia entradas basura/bloqueadas y verifica
 *     la cadena HLS completa de todas sus URLs únicas; descarta maestras caídas
 *     y canales fantasma (maestra 200 con segmentos 404/vacíos).
 *  3. Semillas de `iptvgo.cc` (`liveChannelsUnverifiedSeed.json` y
 *     `liveChannelsMegaSeed.json`):
 *      - Pass A: descarta eventos vencidos («@ Nov 21…»), casillas vacías de
 *        eventos («MAX ES 02», «Peacock Event 14», «Fubo Canada 20»…),
 *        placeholders/dummy/carátulas «info» y nombres inválidos.
 *      - Pass B: verifica por HTTP cada `.m3u8` contra `iptvgo.cc` (con canarios
 *        anti-rate-limit y prioridad para Nicaragua, LATAM, España y Plataformas)
 *        y descarta todo canal que responda 404/405/5xx, timeout o playlist vacía.
 *  4. Escribe el informe completo en `.probe/channels-prune.md` (sin credenciales).
 */

import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const fs = require('node:fs');

const { cleanChannelName } = require('../lib/liveChannelNames');
const {
  badChannelReason,
  isValidHlsManifest,
} = require('../lib/liveChannelFilter');
const { SPORTS_CHANNELS, CHANNEL_LOGOS } = require('../lib/sportsChannels');

const GENERIC_UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';
const DIRECT_TIMEOUT_MS = 9_000;
const DIRECT_CONCURRENCY = 36;

const IPTVGO_TIMEOUT_MS = 3_000;
const IPTVGO_INITIAL_CONCURRENCY = 44;
const IPTVGO_BUDGET_MS = Number(process.env.IPTVGO_BUDGET_MS) || 13 * 60 * 1000;

const OUT_MD = '.probe/channels-prune.md';
const SPORTS_SEED_PATH = 'lib/data/liveChannelsSportsSeed.json';

const IPTVORGS_SPORTS_LISTS = [
  'https://iptv-org.github.io/iptv/categories/sports.m3u',
  'https://iptv-org.github.io/iptv/countries/ar.m3u',
  'https://iptv-org.github.io/iptv/countries/mx.m3u',
  'https://iptv-org.github.io/iptv/countries/co.m3u',
  'https://iptv-org.github.io/iptv/countries/cl.m3u',
  'https://iptv-org.github.io/iptv/countries/pe.m3u',
  'https://iptv-org.github.io/iptv/countries/es.m3u',
  'https://iptv-org.github.io/iptv/countries/us.m3u',
];
const SKIP_IPTVORG_MARKER = /\[(?:Geo-blocked|Not 24\/7|Offline)\]/i;

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function redactUrl(raw) {
  try {
    const u = new URL(String(raw || ''));
    const cleanPath = u.pathname.replace(/\/live\/[^/]+\/[^/]+\//i, '/live/<cred>/');
    return `${u.hostname}${cleanPath.slice(0, 56)}${u.search ? '?…' : ''}`;
  } catch {
    return String(raw || '').slice(0, 72);
  }
}

function readJsonSafe(filePath) {
  try {
    return JSON.parse(fs.readFileSync(filePath, 'utf8'));
  } catch {
    return [];
  }
}

/**
 * Lee como máximo `maxBytes` del cuerpo y cancela el stream de inmediato para
 * no quedar colgado en flujos continuos ni retener conexiones abiertas.
 */
async function fetchHeadBytes(url, { headers = {}, maxBytes = 8192, timeoutMs = DIRECT_TIMEOUT_MS, useRange = true } = {}) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  const t0 = Date.now();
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
    const buf = Buffer.concat(chunks).subarray(0, maxBytes);
    return {
      status: res.status,
      finalUrl: res.url || url,
      contentType: res.headers.get('content-type') || '',
      buf,
      ms: Date.now() - t0,
    };
  } catch (err) {
    return {
      status: 0,
      finalUrl: url,
      contentType: '',
      buf: Buffer.alloc(0),
      ms: Date.now() - t0,
      error: `${err?.name || 'err'}:${err?.cause?.code || err?.message || ''}`.slice(0, 48),
    };
  } finally {
    clearTimeout(timer);
  }
}

function looksLikeVideoSegment(buf, { encrypted = false, contentType = '' } = {}) {
  if (!buf || buf.length < 64) return false;
  const headAscii = buf.subarray(0, 96).toString('utf8').trimStart();
  if (/^(?:<!doctype\s+html|<html|<head|<body|<\?xml|\{"error")/i.test(headAscii)) {
    return false;
  }
  // MPEG-TS sync byte 0x47 (en offset 0 o con zancada de 188 bytes)
  if (buf[0] === 0x47) return true;
  for (let i = 0; i + 188 < Math.min(buf.length, 376); i++) {
    if (buf[i] === 0x47 && buf[i + 188] === 0x47) return true;
  }
  // fMP4 / MP4 boxes
  const boxWindow = buf.subarray(0, 32).toString('latin1');
  if (boxWindow.includes('ftyp') || boxWindow.includes('styp') || boxWindow.includes('moof') || boxWindow.includes('sidx')) {
    return true;
  }
  // Audio AAC ADTS / ID3 en HLS
  if (headAscii.startsWith('ID3') || (buf[0] === 0xff && (buf[1] & 0xf0) === 0xf0)) {
    return true;
  }
  // Segmento HLS cifrado con #EXT-X-KEY (AES-128 / SAMPLE-AES)
  if (encrypted && buf.length >= 128 && !/text\/html|application\/json/i.test(contentType)) {
    return true;
  }
  return false;
}

/**
 * Verificación de cadena HLS completa:
 *   maestra (200/206 + #EXTM3U) → variante (si hay) → primer segmento con bytes válidos.
 */
async function verifyFullHlsChain(url, { ua = '', ref = '' } = {}) {
  const headerProfiles = [];
  const baseHeaders = {};
  if (ua) baseHeaders['User-Agent'] = ua;
  if (ref) baseHeaders.Referer = ref;
  headerProfiles.push(baseHeaders);
  if (ua || ref) headerProfiles.push({});

  let lastReason = 'sin-respuesta';

  const tryWithHeaders = async (headers) => {
    const master = await fetchHeadBytes(url, { headers, maxBytes: 16384, useRange: false });
    if ((master.status !== 200 && master.status !== 206) || !isValidHlsManifest(master.buf.toString('utf8'))) {
      return {
        ok: false,
        status: master.status,
        reason: master.status ? `maestra-http-${master.status}` : `maestra-timeout`,
      };
    }

    let mediaUrl = master.finalUrl || url;
    let mediaText = master.buf.toString('utf8');
    if (/#EXT-X-STREAM-INF/i.test(mediaText)) {
      const lines = mediaText.split(/\r?\n/).map((l) => l.trim());
      const infIdx = lines.findIndex((l) => /^#EXT-X-STREAM-INF/i.test(l));
      let variantRef = '';
      for (let j = infIdx + 1; j < lines.length; j++) {
        if (!lines[j]) continue;
        if (lines[j].startsWith('#')) continue;
        variantRef = lines[j];
        break;
      }
      if (!variantRef) return { ok: false, status: 200, reason: 'maestra-sin-variante' };
      let variantUrl;
      try {
        variantUrl = new URL(variantRef, mediaUrl).toString();
      } catch {
        return { ok: false, status: 200, reason: 'variante-malformada' };
      }
      const media = await fetchHeadBytes(variantUrl, { headers, maxBytes: 16384, useRange: false });
      if ((media.status !== 200 && media.status !== 206) || !isValidHlsManifest(media.buf.toString('utf8'))) {
        return {
          ok: false,
          status: media.status,
          reason: media.status ? `variante-http-${media.status}` : 'variante-timeout',
        };
      }
      mediaUrl = media.finalUrl || variantUrl;
      mediaText = media.buf.toString('utf8');
    }

    const encrypted = /#EXT-X-KEY:[^\n]*METHOD=(?!NONE)/i.test(mediaText);
    const mediaLines = mediaText.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
    let segRef = mediaLines.find((l) => !l.startsWith('#')) || '';
    if (!segRef) {
      const mapMatch = /#EXT-X-MAP:[^\n]*URI="([^"]+)"/i.exec(mediaText);
      if (mapMatch) segRef = mapMatch[1];
    }
    if (!segRef) return { ok: false, status: 200, reason: 'playlist-sin-segmentos' };

    let segUrl;
    try {
      segUrl = new URL(segRef, mediaUrl).toString();
    } catch {
      return { ok: false, status: 200, reason: 'segmento-malformado' };
    }

    const seg = await fetchHeadBytes(segUrl, { headers, maxBytes: 1024 });
    if ((seg.status === 200 || seg.status === 206) && looksLikeVideoSegment(seg.buf, { encrypted, contentType: seg.contentType })) {
      return { ok: true, refUsed: headers.Referer || '' };
    }
    return {
      ok: false,
      status: seg.status,
      reason: seg.status ? `segmento-http-${seg.status}` : 'segmento-timeout',
    };
  };

  for (let i = 0; i < headerProfiles.length; i++) {
    const h = headerProfiles[i];
    let r = await tryWithHeaders(h);
    if (!r.ok && (r.status === 0 || r.status >= 500)) {
      await sleep(200);
      r = await tryWithHeaders(h);
    }
    if (r.ok) return r;
    lastReason = r.reason;
    if (r.status === 403 && !h.Referer && headerProfiles.length < 4) {
      try {
        const origin = new URL(url).origin;
        headerProfiles.push({ ...h, Origin: origin, Referer: `${origin}/` });
      } catch {
        // URL inválida
      }
    }
  }
  return { ok: false, reason: lastReason };
}

async function mapLimit(items, limit, workerFn) {
  const results = new Array(items.length);
  let next = 0;
  const count = Math.max(1, Math.min(limit, items.length || 1));
  await Promise.all(Array.from({ length: count }, async () => {
    while (next < items.length) {
      const i = next++;
      results[i] = await workerFn(items[i], i);
    }
  }));
  return results;
}

function parseSimpleM3U(text) {
  const entries = [];
  const lines = String(text || '').split(/\r?\n/);
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].trim();
    if (!line.startsWith('#EXTINF')) continue;
    const name = (line.split(',').pop() || '').trim();
    const logo = (/tvg-logo="([^"]+)"/.exec(line) || [])[1] || '';
    let url = '';
    for (let j = i + 1; j < Math.min(i + 5, lines.length); j++) {
      const l = lines[j].trim();
      if (!l || l.startsWith('#')) continue;
      url = l;
      break;
    }
    if (name && /^https?:\/\//i.test(url)) entries.push({ name, logo, url });
  }
  return entries;
}

/**
 * 1. Actualiza y verifica `lib/data/liveChannelsSportsSeed.json` probando
 *    las coincidencias de `iptv-org` + los `fallback` de `SPORTS_CHANNELS`.
 */
async function buildVerifiedSportsSeed(directCache) {
  const m3uResults = await Promise.all(
    IPTVORGS_SPORTS_LISTS.map((u) => fetchHeadBytes(u, { maxBytes: 2_500_000, useRange: false, timeoutMs: 12_000 })),
  );
  const rawEntries = [];
  for (const res of m3uResults) {
    if (res.status === 200) {
      rawEntries.push(...parseSimpleM3U(res.buf.toString('utf8')).filter((e) => !SKIP_IPTVORG_MARKER.test(e.name)));
    }
  }

  const candidates = [];
  const seenUrl = new Set();
  for (const ch of SPORTS_CHANNELS) {
    const matches = rawEntries.filter((e) => ch.match.test(e.name));
    for (const m of matches.slice(0, 4)) {
      const key = `${ch.key}|${m.url.split('?')[0]}`;
      if (seenUrl.has(key)) continue;
      seenUrl.add(key);
      candidates.push({
        channelKey: ch.key,
        name: ch.name,
        logo: CHANNEL_LOGOS[ch.key] || m.logo || '',
        url: m.url,
        source: 'iptv-org',
      });
    }
    if (ch.fallback) {
      const key = `${ch.key}|${ch.fallback.split('?')[0]}`;
      if (!seenUrl.has(key)) {
        seenUrl.add(key);
        candidates.push({
          channelKey: ch.key,
          name: ch.name,
          logo: CHANNEL_LOGOS[ch.key] || '',
          url: ch.fallback,
          source: 'fallback',
        });
      }
    }
  }

  const verified = [];
  const discarded = [];
  const perChannelCount = new Map();

  const probeResults = await mapLimit(candidates, 16, async (cand) => {
    let check = directCache.get(cand.url);
    if (!check) {
      check = await verifyFullHlsChain(cand.url);
      directCache.set(cand.url, check);
    }
    return { cand, check };
  });

  for (const { cand, check } of probeResults) {
    if (check.ok) {
      const currentCount = perChannelCount.get(cand.channelKey) || 0;
      if (currentCount < 3) {
        perChannelCount.set(cand.channelKey, currentCount + 1);
        verified.push({
          name: cand.name,
          slug: cand.channelKey,
          topic: 'deportes',
          country: '',
          logo: cand.logo,
          url: cand.url,
          ref: check.refUsed || '',
          unverified: false,
        });
      }
    } else {
      discarded.push({ name: cand.name, url: cand.url, reason: check.reason, source: cand.source });
    }
  }

  if (verified.length >= 3) {
    fs.writeFileSync(SPORTS_SEED_PATH, JSON.stringify(verified, null, 1) + '\n');
  }
  return { candidates: candidates.length, verified, discarded };
}

/**
 * 2. Verifica y limpia una semilla directa (cualquier URL debe pasar cadena HLS completa).
 */
async function pruneDirectSeed(filePath, directCache, { minFloor = 1 } = {}) {
  const before = readJsonSafe(filePath);
  if (!before.length) return { before: 0, after: 0, discarded: [], skippedWrite: false };

  const discarded = [];
  const prefiltered = [];
  for (const item of before) {
    const clean = cleanChannelName(item.name, item.country || item.category);
    const bad = badChannelReason({
      name: clean,
      rawName: item.name,
      category: item.category,
      url: item.url,
      unverified: false,
    });
    if (bad) {
      discarded.push({ name: item.name, url: item.url, reason: bad });
      continue;
    }
    prefiltered.push(item);
  }

  const uniqueUrls = [...new Set(prefiltered.map((i) => i.url))];
  const toProbe = uniqueUrls.filter((u) => !directCache.has(u));
  const byUrlMeta = new Map(prefiltered.map((i) => [i.url, { ua: i.ua || '', ref: i.ref || '' }]));

  await mapLimit(toProbe, DIRECT_CONCURRENCY, async (url) => {
    const meta = byUrlMeta.get(url) || {};
    const res = await verifyFullHlsChain(url, meta);
    directCache.set(url, res);
  });

  const after = [];
  for (const item of prefiltered) {
    const res = directCache.get(item.url);
    if (res && res.ok) {
      after.push(res.refUsed && !item.ref ? { ...item, ref: res.refUsed } : item);
    } else {
      discarded.push({ name: item.name, url: item.url, reason: res?.reason || 'fallo-hls' });
    }
  }

  let skippedWrite = false;
  if (after.length >= minFloor) {
    fs.writeFileSync(filePath, JSON.stringify(after, null, 1) + '\n');
  } else {
    skippedWrite = true;
  }
  return { before: before.length, after: skippedWrite ? before.length : after.length, discarded, skippedWrite };
}

/**
 * Sondeo ligero de una URL `.m3u8` de `iptvgo.cc`.
 * Devuelve:
 *   - { state: 'alive' } si responde 200/206 con manifiesto HLS con entradas
 *   - { state: 'dead', reason } si responde 404/405/410 o 200 sin manifiesto válido
 *   - { state: 'error', status, reason } en timeout / 403 / 429 / 5xx
 */
async function checkIptvgoPlaylist(url) {
  const res = await fetchHeadBytes(url, {
    maxBytes: 2048,
    timeoutMs: IPTVGO_TIMEOUT_MS,
    useRange: false,
  });
  if (res.status === 200 || res.status === 206) {
    const text = res.buf.toString('utf8');
    if (isValidHlsManifest(text)) return { state: 'alive', ms: res.ms };
    return { state: 'dead', status: res.status, reason: 'playlist-vacia-o-no-hls' };
  }
  if (res.status === 404 || res.status === 405 || res.status === 410) {
    return { state: 'dead', status: res.status, reason: `http-${res.status}` };
  }
  return {
    state: 'error',
    status: res.status,
    reason: res.status ? `http-${res.status}` : 'timeout',
  };
}

function priorityOfIptvgoItem(item, fromUnverifiedSeed = false) {
  const g = String(item.country || item.category || '').toLowerCase();
  if (/nicaragua/.test(g)) return 0;
  if (fromUnverifiedSeed) return 1;
  if (/m[eé]xico|mexico|latino|espa|spain|argentin|colombia|chile|per[uú]|costa|salvador|guatemal|hondura|panam|dominic|puerto|bolivia|ecuador|paraguay|uruguay|venezu|brasil|caribe|plataformas|eventos|navidad/.test(g)) {
    return 1;
  }
  if (/24\/7/.test(g)) return 2;
  return 3;
}

/**
 * 3. Limpia y sondea las dos semillas de `iptvgo.cc` con circuito canario
 *    para no borrar canales sanos si el panel aplica rate-limit temporal.
 */
async function pruneIptvgoSeeds() {
  const unvPath = 'lib/data/liveChannelsUnverifiedSeed.json';
  const megaPath = 'lib/data/liveChannelsMegaSeed.json';

  const unvBefore = readJsonSafe(unvPath);
  const megaBefore = readJsonSafe(megaPath);

  const staticReasons = new Map();
  const bumpReason = (r) => staticReasons.set(r, (staticReasons.get(r) || 0) + 1);
  const sampleDiscarded = [];
  const noteDiscard = (label, reason) => {
    bumpReason(reason);
    if (sampleDiscarded.length < 35) sampleDiscarded.push(`${label} → ${reason}`);
  };

  const filterList = (list) => {
    const kept = [];
    for (const item of list) {
      const clean = cleanChannelName(item.name, item.country || item.category);
      const bad = badChannelReason({
        name: clean,
        rawName: item.name,
        category: item.category,
        url: item.url,
        unverified: true,
      });
      if (bad) {
        noteDiscard(`[${item.country || item.category || 'iptvgo'}] ${item.name}`, bad);
        continue;
      }
      kept.push({ ...item, name: clean });
    }
    return kept;
  };

  let unvFiltered = filterList(unvBefore);
  let megaFiltered = filterList(megaBefore);

  // Índice de todas las URLs únicas con su prioridad de sondeo
  const urlPriority = new Map();
  const urlLabel = new Map();
  for (const item of unvFiltered) {
    const p = priorityOfIptvgoItem(item, true);
    if (!urlPriority.has(item.url) || p < urlPriority.get(item.url)) {
      urlPriority.set(item.url, p);
      urlLabel.set(item.url, `[${item.country || item.category}] ${item.name}`);
    }
  }
  for (const item of megaFiltered) {
    const p = priorityOfIptvgoItem(item, false);
    if (!urlPriority.has(item.url) || p < urlPriority.get(item.url)) {
      urlPriority.set(item.url, p);
      urlLabel.set(item.url, `[${item.country || 'iptvgo'}] ${item.name}`);
    }
  }

  const orderedUrls = [...urlPriority.keys()].sort((a, b) => urlPriority.get(a) - urlPriority.get(b));

  const httpStats = {
    totalUniqueUrls: orderedUrls.length,
    probed: 0,
    alive: 0,
    dead: 0,
    unprobed: 0,
    canariesFound: 0,
    throttledEvents: 0,
    stoppedReason: '',
  };

  const deadUrls = new Set();
  const aliveUrls = new Set();

  if (process.env.SKIP_IPTVGO_HTTP === '1' || orderedUrls.length === 0) {
    httpStats.stoppedReason = process.env.SKIP_IPTVGO_HTTP === '1' ? 'SKIP_IPTVGO_HTTP=1' : 'sin-urls';
    httpStats.unprobed = orderedUrls.length;
  } else {
    // Descubrir hasta 3 canarios vivos antes de abrir concurrencia
    const canaries = [];
    const stride = Math.max(1, Math.floor(Math.min(orderedUrls.length, 400) / 20));
    for (let i = 0; i < Math.min(orderedUrls.length, 400) && canaries.length < 3; i += stride) {
      const candidate = orderedUrls[i];
      const check = await checkIptvgoPlaylist(candidate);
      if (check.state === 'alive') {
        canaries.push(candidate);
        aliveUrls.add(candidate);
      }
    }
    httpStats.canariesFound = canaries.length;

    const canariesHealthy = async () => {
      for (const cUrl of canaries) {
        const c = await checkIptvgoPlaylist(cUrl);
        if (c.state === 'alive') return true;
      }
      return false;
    };

    if (canaries.length === 0) {
      httpStats.stoppedReason = 'sin-canarios-vivos (panel inaccesible o bloqueando IP de CI)';
      httpStats.unprobed = orderedUrls.length;
    } else {
      const deadline = Date.now() + IPTVGO_BUDGET_MS;
      // Autocalibración frente a max_connections del panel: probamos 16 lecturas paralelas del canario.
      const burst = await Promise.all(Array.from({ length: 16 }, () => checkIptvgoPlaylist(canaries[0])));
      const burstAlive = burst.filter((b) => b.state === 'alive').length;
      let maxWorkers = burstAlive >= 14 ? IPTVGO_INITIAL_CONCURRENCY : Math.max(4, Math.min(12, burstAlive));
      httpStats.calibratedConcurrency = maxWorkers;

      // Pool continuo sin barreras por lote, por debajo del límite limit_conn de Nginx (~60 conexiones/IP).
      let cursor = 0;
      let inFlight = 0;
      let aborted = false;
      let gate = Promise.resolve();
      let checkingGate = false;
      const ring = [];
      const RING_SIZE = 80;

      const maybeTripCanary = async (triggeredByRateCode) => {
        if (checkingGate || aborted) {
          await gate;
          return;
        }
        checkingGate = true;
        let release;
        gate = new Promise((res) => { release = res; });
        try {
          // Drenar conexiones abiertas antes de comprobar canarios para no disparar 503 limit_conn
          const drainDeadline = Date.now() + 4_500;
          while (inFlight > 1 && Date.now() < drainDeadline) {
            await sleep(100);
          }
          await sleep(400);
          const panelOk = await canariesHealthy();
          if (panelOk) {
            ring.length = 0;
            if (triggeredByRateCode) maxWorkers = Math.max(16, Math.floor(maxWorkers * 0.7));
            return;
          }
          httpStats.throttledEvents += 1;
          await sleep(8_000);
          maxWorkers = 16;
          const recovered = await canariesHealthy();
          ring.length = 0;
          if (!recovered) {
            aborted = true;
            httpStats.stoppedReason = 'rate-limit-panel (canarios dejaron de responder; se conservan los restantes)';
          }
        } finally {
          checkingGate = false;
          release();
        }
      };

      const runWorker = async (workerIdx) => {
        while (!aborted) {
          if (workerIdx >= maxWorkers) {
            await sleep(500);
            if (workerIdx >= maxWorkers) return;
          }
          await gate;
          if (aborted) return;
          if (Date.now() >= deadline) {
            if (!httpStats.stoppedReason) {
              httpStats.stoppedReason = `presupuesto-tiempo (${Math.round(IPTVGO_BUDGET_MS / 1000)} s)`;
            }
            aborted = true;
            return;
          }
          const idx = cursor++;
          if (idx >= orderedUrls.length) return;
          const url = orderedUrls[idx];

          inFlight += 1;
          let r;
          try {
            r = await checkIptvgoPlaylist(url);
            // Reintentar errores HTTP rápidos (5xx/429) tras breve pausa, nunca timeouts de 3 s
            if (r.state === 'error' && (r.status === 429 || r.status >= 500)) {
              await sleep(350);
              r = await checkIptvgoPlaylist(url);
            }
          } finally {
            inFlight -= 1;
          }

          const rateCode = r.status === 403 || r.status === 429 || r.status === 503;
          ring.push(r.state === 'alive' ? 1 : 0);
          if (ring.length > RING_SIZE) ring.shift();
          const recentFails = ring.length >= 40 ? ring.reduce((acc, v) => acc + (v === 0 ? 1 : 0), 0) : 0;

          if (rateCode || (ring.length >= 60 && recentFails / ring.length >= 0.9)) {
            if (r.status === 403 || r.status === 429 || (ring.length >= 60 && recentFails / ring.length >= 0.9)) {
              await maybeTripCanary(rateCode);
              if (aborted) {
                httpStats.unprobed += 1;
                return;
              }
              // Si el fallo vino por saturación momentánea (503/429), dar una última oportunidad limpia
              if (r.status === 429 || r.status === 503) {
                inFlight += 1;
                try { r = await checkIptvgoPlaylist(url); } finally { inFlight -= 1; }
              }
            }
          }

          httpStats.probed += 1;
          if (r.state === 'alive') {
            httpStats.alive += 1;
            aliveUrls.add(url);
          } else {
            httpStats.dead += 1;
            deadUrls.add(url);
            noteDiscard(urlLabel.get(url) || redactUrl(url), `iptvgo-${r.reason}`);
          }
        }
      };

      await Promise.all(Array.from({ length: maxWorkers }, (_, idx) => runWorker(idx)));
      httpStats.unprobed += Math.max(0, orderedUrls.length - cursor);
    }
  }

  const markIptvgoVerification = (item) => (aliveUrls.has(item.url)
    ? { ...item, unverified: false }
    : { ...item, unverified: item.unverified !== false });

  const unvAfter = unvFiltered.filter((item) => !deadUrls.has(item.url)).map(markIptvgoVerification);
  const megaAfter = megaFiltered.filter((item) => !deadUrls.has(item.url)).map(markIptvgoVerification);

  if (unvAfter.length >= 50) {
    fs.writeFileSync(unvPath, JSON.stringify(unvAfter, null, 1) + '\n');
  }
  if (megaAfter.length >= 500) {
    fs.writeFileSync(megaPath, JSON.stringify(megaAfter, null, 1) + '\n');
  }

  return {
    unvBefore: unvBefore.length,
    unvAfter: unvAfter.length >= 50 ? unvAfter.length : unvBefore.length,
    megaBefore: megaBefore.length,
    megaAfter: megaAfter.length >= 500 ? megaAfter.length : megaBefore.length,
    reasons: Object.fromEntries([...staticReasons.entries()].sort((a, b) => b[1] - a[1])),
    httpStats,
    sampleDiscarded,
  };
}

(async () => {
  const t0 = Date.now();
  const out = [];
  const say = (line = '') => { out.push(line); console.log(line); };

  try {
    say('# Auditoría y descarte de canales malos');
    say('');
    say(`Fecha: ${new Date().toISOString()}`);
    say('');

    const directCache = new Map();

    // 1. Deportes curados + iptv-org
    say('## 1. Deportes curados (`liveChannelsSportsSeed.json`)');
    const sportsRes = await buildVerifiedSportsSeed(directCache);
    say(`- Candidatas probadas (HLS completo con segmento): **${sportsRes.candidates}**`);
    say(`- Señales deportivas vivas guardadas: **${sportsRes.verified.length}**`);
    say(`- Señales deportivas caídas descartadas: **${sportsRes.discarded.length}**`);
    if (sportsRes.discarded.length) {
      for (const d of sportsRes.discarded.slice(0, 12)) {
        say(`  - \`${d.name}\` (${d.source} · ${redactUrl(d.url)}): ${d.reason}`);
      }
    }
    say('');

    // 2. Semillas directas verificadas por segmento
    say('## 2. Semillas verificadas por segmento HLS');
    say('');
    say('| Semilla | Antes | Después | Descartados | Nota |');
    say('|---|---:|---:|---:|---|');
    const directSeeds = [
      ['lib/data/liveChannelsSeed.json', 50],
      ['lib/data/liveChannelsTvclubSeed.json', 50],
      ['lib/data/liveChannelsEntSeed.json', 2],
    ];
    const directDiscards = [];
    for (const [seedPath, minFloor] of directSeeds) {
      const r = await pruneDirectSeed(seedPath, directCache, { minFloor });
      say(`| \`${seedPath}\` | ${r.before} | **${r.after}** | **${r.discarded.length}** | ${r.skippedWrite ? 'conservada por umbral mínimo' : 'actualizada'} |`);
      for (const d of r.discarded.slice(0, 10)) {
        directDiscards.push(`- \`${d.name}\` (${redactUrl(d.url)}) → ${d.reason}`);
      }
    }
    say('');
    if (directDiscards.length) {
      say('### Muestra de señales directas descartadas');
      say('');
      for (const line of directDiscards.slice(0, 20)) say(line);
      say('');
    }

    // 3. Semillas de iptvgo.cc (eventos vencidos, casillas vacías y playlists muertas)
    say('## 3. Semillas de `iptvgo.cc` (metadatos + sondeo HTTP de playlists)');
    say('');
    const iptvgoRes = await pruneIptvgoSeeds();
    say(`- \`liveChannelsUnverifiedSeed.json\`: ${iptvgoRes.unvBefore} → **${iptvgoRes.unvAfter}** (descartados: **${iptvgoRes.unvBefore - iptvgoRes.unvAfter}**)`);
    say(`- \`liveChannelsMegaSeed.json\`: ${iptvgoRes.megaBefore} → **${iptvgoRes.megaAfter}** (descartados: **${iptvgoRes.megaBefore - iptvgoRes.megaAfter}**)`);
    say(`- URLs únicas de \`iptvgo.cc\` tras limpieza estática: **${iptvgoRes.httpStats.totalUniqueUrls}**`);
    say(`- Canarios vivos detectados: **${iptvgoRes.httpStats.canariesFound}** · concurrencia calibrada: **${iptvgoRes.httpStats.calibratedConcurrency || 0}**`);
    say(`- URLs sondeadas por HTTP: **${iptvgoRes.httpStats.probed}** (vivas: **${iptvgoRes.httpStats.alive}** · muertas descartadas: **${iptvgoRes.httpStats.dead}** · no sondeadas: ${iptvgoRes.httpStats.unprobed})`);
    if (iptvgoRes.httpStats.stoppedReason) {
      say(`- Nota de sondeo HTTP: ${iptvgoRes.httpStats.stoppedReason}`);
    }
    say('');

    if (Object.keys(iptvgoRes.reasons).length) {
      say('### Desglose de motivos de descarte (`iptvgo.cc`)');
      say('');
      for (const [reason, count] of Object.entries(iptvgoRes.reasons)) {
        say(`- **${reason}**: ${count}`);
      }
      say('');
    }

    if (iptvgoRes.sampleDiscarded.length) {
      say('### Muestra de canales malos descartados (`iptvgo.cc`)');
      say('');
      for (const s of iptvgoRes.sampleDiscarded) say(`- ${s}`);
      say('');
    }

    say(`Duración total de la auditoría: **${((Date.now() - t0) / 1000).toFixed(1)} s**`);
  } catch (err) {
    say(`ERROR: ${err?.stack || err?.message || err}`);
    process.exitCode = 1;
  } finally {
    fs.mkdirSync('.probe', { recursive: true });
    fs.writeFileSync(OUT_MD, out.join('\n') + '\n');
  }
})();
