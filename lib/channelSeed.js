'use strict';

/**
 * Utilidades compartidas para la ingesta y fusión incremental de semillas de
 * canales en vivo (solo las usan los scripts CLI y las pruebas; el Worker no
 * importa este módulo).
 *
 * Centraliza cuatro piezas que antes estaban duplicadas y con fallos en los
 * cinco constructores:
 *   1. `parseM3U`: soporta comas dentro del nombre del canal, `#EXTGRP:`,
 *      `#EXTVLCOPT:http-user-agent=` / `http-referrer=` y cabeceras en línea
 *      estilo Kodi (`url|User-Agent=...&Referer=...`).
 *   2. `cleanStreamUrl` / `streamUrlKey`: elimina parámetros de seguimiento
 *      (`PlaylistM3UCL`, `utm_*`) mediante `URL.searchParams` sin romper el `?`
 *      cuando era el primer parámetro.
 *   3. `mergeSeedEntries`: fusión aditiva que evita sobrescrituras destructivas
 *      (mantiene los canales previos para que la poda actúe con strikes y
 *      cuarentena, conserva `playlistOk: true` en paneles y respeta la
 *      cuarentena).
 *   4. `loadFreshVerdicts` / `saveFreshVerdicts`: puente efímero (`.probe/fresh-verdicts.json`)
 *      para que los constructores compartan sus veredictos `alive` recientes
 *      con `channels-prune-probe.mjs` dentro de la misma ejecución de CI sin
 *      resondear dos veces las mismas URLs.
 */

const fs = require('node:fs');
const path = require('node:path');
const { writeJsonAtomicSync } = require('./atomicFile');
const { loadLedger, saveLedger, loadQuarantine, saveQuarantine, quarantineTake } = require('./channelHealth');
const { sanitizeChannelLogo } = require('./liveChannelFilter');

const DEFAULT_FRESH_MAX_AGE_MS = 45 * 60 * 1000;

/** Lee una semilla JSON como arreglo; solo trata como vacía una ruta ausente. */
function readJsonArrayFile(filePath, { missingOk = true } = {}) {
  let text;
  try {
    text = fs.readFileSync(filePath, 'utf8');
  } catch (err) {
    if (missingOk && err.code === 'ENOENT') return [];
    throw new Error(`No se pudo leer ${filePath}: ${err.message}`);
  }
  let value;
  try {
    value = JSON.parse(text);
  } catch (err) {
    throw new Error(`JSON inválido en ${filePath}: ${err.message}`);
  }
  if (!Array.isArray(value)) throw new Error(`Formato inválido en ${filePath}: se esperaba un arreglo JSON.`);
  return value;
}

/** Dominios de páginas web (no manifiestos HLS directos) frecuentes en listas M3U comunitarias. */
const NON_STREAM_PAGE_HOST_RE = /(?:^|\.)(?:twitch\.tv|dailymotion\.com|youtube\.com|youtu\.be|facebook\.com|fb\.watch|instagram\.com|tiktok\.com|kick\.com|vimeo\.com|twitter\.com|x\.com|reddit\.com)$/i;

/** Parámetros de consulta de seguimiento/exportación a limpiar. */
const STRIP_PARAM_RE = /^(?:playlistm3ucl|utm_[a-z0-9_]+)$/i;

/** Emojis/banderas/marcadores iniciales típicos en listas M3U comunitarias. */
const LEADING_DECOR_RE = /^[\u{1F1E6}-\u{1F1FF}\u{1F300}-\u{1FAFF}\u2600-\u27BF•·|\s]+/gu;

function slugOf(name) {
  return String(name || '')
    .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '') || 'canal';
}

function safeDecode(raw) {
  try { return decodeURIComponent(String(raw || '')); } catch { return String(raw || ''); }
}

/** Corrige erratas (`hhttps://`), codifica espacios y descarta base64/texto no-URL/hosts locales. */
function sanitizeLogo(raw, { httpsOnly = false } = {}) {
  return sanitizeChannelLogo(raw, { httpsOnly });
}

/** ¿La URL apunta a una página web social/player y no a un flujo de vídeo? */
function isNonStreamPageUrl(rawUrl) {
  try {
    const u = new URL(String(rawUrl || '').trim());
    return NON_STREAM_PAGE_HOST_RE.test(u.hostname);
  } catch {
    return false;
  }
}

/**
 * Separa una URL de sus cabeceras en línea estilo Kodi (`url|User-Agent=...&Referer=...`).
 */
function splitPipeHeaders(rawLine) {
  const trimmed = String(rawLine || '').trim();
  const pipe = trimmed.indexOf('|');
  if (pipe < 0) return { url: trimmed, ua: '', ref: '' };
  const url = trimmed.slice(0, pipe).trim();
  const tail = trimmed.slice(pipe + 1).trim();
  let ua = '';
  let ref = '';
  for (const part of tail.split('&')) {
    const eq = part.indexOf('=');
    if (eq <= 0) continue;
    const key = part.slice(0, eq).trim().toLowerCase();
    const val = safeDecode(part.slice(eq + 1).trim()).replace(/^["']|["']$/g, '');
    if (!val) continue;
    if (key === 'user-agent' || key === 'http-user-agent') ua = val;
    else if (key === 'referer' || key === 'referrer' || key === 'http-referrer') ref = val;
  }
  return { url, ua, ref };
}

/**
 * Limpia parámetros de seguimiento (`PlaylistM3UCL`, `utm_*`) sin alterar URLs
 * firmadas que no los contienen y sin romper el `?` cuando era el primer parámetro.
 */
function cleanStreamUrl(rawUrl) {
  const trimmed = String(rawUrl || '').trim();
  if (!trimmed) return '';
  if (!trimmed.includes('?')) return trimmed;
  try {
    const u = new URL(trimmed);
    const toDelete = [];
    for (const key of u.searchParams.keys()) {
      if (STRIP_PARAM_RE.test(key)) toDelete.push(key);
    }
    if (!toDelete.length) return trimmed;
    for (const key of toDelete) u.searchParams.delete(key);
    return u.toString();
  } catch {
    return trimmed;
  }
}

/** Clave canónica de deduplicación de URLs de stream. */
function streamUrlKey(rawUrl) {
  const cleaned = cleanStreamUrl(rawUrl);
  if (!cleaned) return '';
  try {
    const u = new URL(cleaned);
    const entries = [...u.searchParams.entries()].sort((a, b) => (
      a[0] === b[0] ? a[1].localeCompare(b[1]) : a[0].localeCompare(b[0])
    ));
    const qs = entries.length ? `?${new URLSearchParams(entries).toString()}` : '';
    return `${u.origin.toLowerCase()}${u.pathname}${qs}`;
  } catch {
    return cleaned;
  }
}

/**
 * Encuentra la coma que separa los atributos `#EXTINF` del nombre visible del
 * canal (la primera coma fuera de comillas dobles).
 */
function findExtinfComma(line) {
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"' && line[i - 1] !== '\\') inQuotes = !inQuotes;
    else if (ch === ',' && !inQuotes) return i;
  }
  return -1;
}

function readAttr(header, name) {
  const re = new RegExp(`(?:^|\\s)${name}="([^"]*)"`, 'i');
  return (re.exec(header) || [])[1] || '';
}

/**
 * Parsea un documento `#EXTM3U` respetando comas en los nombres de canal,
 * `#EXTGRP:`, `#EXTVLCOPT:` (User-Agent y Referer) y cabeceras `|Header=...`.
 */
function parseM3U(text, { source = '', httpsLogoOnly = false, stripLeadingDecor = true } = {}) {
  const entries = [];
  const lines = String(text || '').replace(/^\uFEFF/, '').split(/\r?\n/);
  let cur = null;
  let pendingUa = '';
  let pendingRef = '';

  const applyVlcOpt = (opt, target) => {
    const eq = opt.indexOf('=');
    if (eq <= 0) return;
    const key = opt.slice(0, eq).trim().toLowerCase();
    const val = opt.slice(eq + 1).trim().replace(/^["']|["']$/g, '');
    if (!val) return;
    if (key === 'http-user-agent') target.ua = val;
    else if (key === 'http-referrer' || key === 'http-referer') target.ref = val;
    else if (key === 'http-origin' && !target.ref) target.ref = val.endsWith('/') ? val : `${val}/`;
  };

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line) continue;

    if (/^#EXTINF:/i.test(line)) {
      const comma = findExtinfComma(line);
      const header = comma >= 0 ? line.slice(0, comma) : line;
      const rawName = (comma >= 0 ? line.slice(comma + 1) : '').trim();
      const name = stripLeadingDecor ? rawName.replace(LEADING_DECOR_RE, '').trim() : rawName;
      cur = {
        name,
        rawName,
        tvgId: readAttr(header, 'tvg-id').trim(),
        tvgName: readAttr(header, 'tvg-name').trim(),
        logo: sanitizeLogo(readAttr(header, 'tvg-logo'), { httpsOnly: httpsLogoOnly }),
        group: readAttr(header, 'group-title').trim(),
        ua: readAttr(header, 'http-user-agent').trim() || pendingUa,
        ref: readAttr(header, 'http-referrer').trim() || pendingRef,
        source,
      };
      pendingUa = '';
      pendingRef = '';
      continue;
    }

    if (/^#EXTGRP:/i.test(line) && cur) {
      const grp = line.slice(8).trim();
      if (grp && !cur.group) cur.group = grp;
      continue;
    }

    if (/^#EXTVLCOPT:/i.test(line)) {
      const opt = line.slice(11).trim();
      if (cur) {
        applyVlcOpt(opt, cur);
      } else {
        const tmp = { ua: pendingUa, ref: pendingRef };
        applyVlcOpt(opt, tmp);
        pendingUa = tmp.ua;
        pendingRef = tmp.ref;
      }
      continue;
    }

    if (line.startsWith('#')) continue;

    if (cur && /^https?:\/\//i.test(line)) {
      const piped = splitPipeHeaders(line);
      const url = cleanStreamUrl(piped.url);
      if (url && /^https?:\/\//i.test(url)) {
        const displayName = cur.name || cur.tvgName || '';
        if (displayName) {
          entries.push({
            ...cur,
            name: displayName,
            url,
            ua: cur.ua || piped.ua || '',
            ref: cur.ref || piped.ref || '',
          });
        }
      }
      cur = null;
    } else if (/^https?:\/\//i.test(line)) {
      cur = null;
    }
  }
  return entries;
}

/**
 * Fusión incremental/aditiva de una semilla de canales.
 *
 * - Deduplica por `streamUrlKey(url)`.
 * - Si `preserveMissing` es true (recomendado para semillas directas), conserva
 *   las entradas previas que no aparecieron en esta pasada para que solo
 *   `channels-prune-probe.mjs` pueda retirarlas tras strikes y cuarentena.
 * - Conserva `playlistOk: true` cuando el panel se regenera sin resondear.
 * - Respeta `quarantinedUrls`:
 *     - `allowRevive = false` (semillas sin verificar como `iptvgo`): omite
 *       las URLs actualmente en cuarentena para no resucitar canales muertos.
 *     - `allowRevive = true` (constructores con verificación de segmento real):
 *       reincorpora la URL viva y la devuelve en `revivedUrls`.
 */
function mergeSeedEntries(existing = [], incoming = [], {
  preserveMissing = true,
  preservePlaylistOk = true,
  preferIncoming = true,
  quarantinedUrls = null,
  allowRevive = false,
  keepExisting = null,
} = {}) {
  const existingByKey = new Map();
  const existingOrder = [];
  for (const item of existing) {
    if (!item || !item.url) continue;
    const key = streamUrlKey(item.url);
    if (!key || existingByKey.has(key)) continue;
    existingByKey.set(key, item);
    existingOrder.push(key);
  }

  const isQuarantined = (url, key) => Boolean(
    quarantinedUrls && (quarantinedUrls.has(url) || quarantinedUrls.has(key)),
  );

  const mergedByKey = new Map();
  const order = [];
  const revivedUrls = [];
  let added = 0;
  let updated = 0;
  let preserved = 0;
  let skippedQuarantined = 0;

  for (const rawInc of incoming) {
    if (!rawInc || !rawInc.url) continue;
    const key = streamUrlKey(rawInc.url);
    if (!key || mergedByKey.has(key)) continue;

    const prev = existingByKey.get(key);
    if (!prev && isQuarantined(rawInc.url, key)) {
      if (!allowRevive) {
        skippedQuarantined += 1;
        continue;
      }
      revivedUrls.push(rawInc.url);
    }

    if (prev) {
      const next = preferIncoming
        ? { ...prev, ...rawInc }
        : { ...rawInc, ...prev };
      // Nunca borrar un logo válido ya conocido con vacío o con un logo inválido/inseguro.
      const nextHttpsLogo = sanitizeChannelLogo(next.logo, { httpsOnly: true });
      const prevHttpsLogo = sanitizeChannelLogo(prev.logo, { httpsOnly: true });
      if (!nextHttpsLogo && prevHttpsLogo) next.logo = prevHttpsLogo;
      else if (nextHttpsLogo) next.logo = nextHttpsLogo;
      else if (!next.logo && prev.logo) next.logo = prev.logo;
      if (!next.ua && prev.ua) next.ua = prev.ua;
      if (!next.ref && prev.ref) next.ref = prev.ref;
      // Si la entrada nueva viene verificada (`!rawInc.unverified`), retirar el
      // indicador `unverified` heredado de `prev`.
      if (rawInc.unverified === false || (preferIncoming && !rawInc.unverified && prev.unverified)) {
        delete next.unverified;
      }
      // En paneles sin verificar, conservar `playlistOk: true` si ya lo tenía.
      if (preservePlaylistOk && prev.playlistOk === true && rawInc.playlistOk === undefined) {
        next.playlistOk = true;
      }
      mergedByKey.set(key, next);
      order.push(key);
      updated += 1;
    } else {
      mergedByKey.set(key, { ...rawInc });
      order.push(key);
      added += 1;
    }
  }

  if (preserveMissing) {
    for (const key of existingOrder) {
      if (mergedByKey.has(key)) continue;
      const prev = existingByKey.get(key);
      if (typeof keepExisting === 'function' && !keepExisting(prev)) continue;
      mergedByKey.set(key, { ...prev });
      order.push(key);
      preserved += 1;
    }
  }

  return {
    merged: order.map((k) => mergedByKey.get(k)),
    added,
    updated,
    preserved,
    skippedQuarantined,
    revivedUrls,
  };
}

/** Devuelve un `Set` con URLs y claves canónicas actualmente en cuarentena. */
function loadQuarantineUrlSet(quarantinePath) {
  const set = new Set();
  if (!quarantinePath) return set;
  const q = loadQuarantine(quarantinePath, Date.now(), { strict: true });
  for (const item of q.items) {
    if (!item?.url) continue;
    set.add(item.url);
    const key = streamUrlKey(item.url);
    if (key) set.add(key);
  }
  return set;
}

/**
 * Retira de la cuarentena y limpia strikes en el libro mayor para URLs que
 * acaban de pasar una verificación real de vídeo (`alive`).
 */
function reviveFromHealth(urls, { ledgerPath = '', quarantinePath = '', now = Date.now() } = {}) {
  const unique = [...new Set((urls || []).filter(Boolean))];
  if (!unique.length) return { clearedQuarantine: 0, clearedLedger: 0 };
  const keySet = new Set(unique.map((u) => streamUrlKey(u)));
  let clearedQuarantine = 0;
  let clearedLedger = 0;

  if (quarantinePath && fs.existsSync(quarantinePath)) {
    const q = loadQuarantine(quarantinePath, now, { strict: true });
    for (const item of [...q.items]) {
      if (unique.includes(item.url) || keySet.has(streamUrlKey(item.url))) {
        clearedQuarantine += quarantineTake(q, { url: item.url }).length;
      }
    }
    if (clearedQuarantine > 0) saveQuarantine(quarantinePath, q, now);
  }

  if (ledgerPath && fs.existsSync(ledgerPath)) {
    const ledger = loadLedger(ledgerPath, now, { strict: true });
    for (const url of Object.keys(ledger.urls)) {
      if (unique.includes(url) || keySet.has(streamUrlKey(url))) {
        delete ledger.urls[url];
        clearedLedger += 1;
      }
    }
    if (clearedLedger > 0) saveLedger(ledgerPath, ledger, now);
  }

  return { clearedQuarantine, clearedLedger };
}

/**
 * Lee veredictos `alive` frescos generados minutos antes por los constructores
 * en la misma ejecución de CI. Nunca devuelve `dead` ni `unknown`.
 */
function loadFreshVerdicts(filePath, { now = Date.now(), maxAgeMs = DEFAULT_FRESH_MAX_AGE_MS } = {}) {
  const out = new Map();
  if (!filePath) return out;
  try {
    const raw = JSON.parse(fs.readFileSync(filePath, 'utf8'));
    const entries = raw?.entries && typeof raw.entries === 'object' ? raw.entries : {};
    for (const [url, rec] of Object.entries(entries)) {
      if (!rec || rec.verdict !== 'alive') continue;
      const age = now - Number(rec.ts || 0);
      if (!Number.isFinite(age) || age < 0 || age > maxAgeMs) continue;
      out.set(url, {
        verdict: 'alive',
        reason: rec.reason || 'ok-fresco',
        status: Number(rec.status || 200),
        hard: false,
        confirmed: false,
        refUsed: rec.refUsed || '',
        uaUsed: rec.uaUsed || '',
        segHash: rec.segHash || '',
        segUrl: rec.segUrl || '',
        segFormat: rec.segFormat || '',
        ms: Number(rec.ms || 0),
        attempts: 0,
        fresh: true,
        source: rec.source || '',
      });
    }
  } catch { /* sin caché o corrupta: se sondea normalmente */ }
  return out;
}

/**
 * Fusiona nuevos veredictos `alive` en el fichero efímero de caché compartida.
 * `records` puede ser un `Map<url, verdict>` o un array de `[url, verdict]`.
 */
function saveFreshVerdicts(filePath, records, {
  now = Date.now(), maxAgeMs = DEFAULT_FRESH_MAX_AGE_MS, source = '',
} = {}) {
  if (!filePath) return 0;
  let existing = {};
  try {
    const raw = JSON.parse(fs.readFileSync(filePath, 'utf8'));
    if (raw?.entries && typeof raw.entries === 'object') {
      for (const [url, rec] of Object.entries(raw.entries)) {
        const age = now - Number(rec?.ts || 0);
        if (rec?.verdict === 'alive' && Number.isFinite(age) && age >= 0 && age <= maxAgeMs) {
          existing[url] = rec;
        }
      }
    }
  } catch { existing = {}; }

  let added = 0;
  const iter = records instanceof Map ? records.entries() : (records || []);
  for (const [url, rec] of iter) {
    if (!url || !rec || rec.verdict !== 'alive') continue;
    existing[url] = {
      verdict: 'alive',
      reason: rec.reason || 'ok',
      status: Number(rec.status || 200),
      refUsed: rec.refUsed || '',
      uaUsed: rec.uaUsed || '',
      segHash: rec.segHash || '',
      segUrl: rec.segUrl || '',
      segFormat: rec.segFormat || '',
      ms: Number(rec.ms || 0),
      ts: now,
      source: rec.source || source || '',
    };
    added += 1;
  }

  writeJsonAtomicSync(filePath, { version: 1, updatedAt: new Date(now).toISOString(), entries: existing });
  return added;
}

/** Lee un argumento `--flag=valor` o `--flag valor` (respetando `=` dentro del valor, p. ej. URLs). */
function readCliArg(argv, name, fallback = null) {
  const eqPrefix = `--${name}=`;
  const exact = `--${name}`;
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a.startsWith(eqPrefix)) return a.slice(eqPrefix.length);
    if (a === exact && i + 1 < argv.length && !argv[i + 1].startsWith('--')) return argv[i + 1];
  }
  return fallback;
}

module.exports = {
  DEFAULT_FRESH_MAX_AGE_MS,
  readJsonArrayFile,
  NON_STREAM_PAGE_HOST_RE,
  slugOf,
  sanitizeLogo,
  isNonStreamPageUrl,
  splitPipeHeaders,
  cleanStreamUrl,
  streamUrlKey,
  findExtinfComma,
  parseM3U,
  mergeSeedEntries,
  loadQuarantineUrlSet,
  reviveFromHealth,
  loadFreshVerdicts,
  saveFreshVerdicts,
  readCliArg,
};
