'use strict';

/**
 * Política de salud de los canales: decide qué se conserva y qué se descarta.
 *
 * El verificador (`lib/channelProbe.js`) dice si una señal está viva, muerta o
 * sin veredicto. Este módulo decide qué hacer con ese veredicto, y la regla
 * central es que **descartar es irreversible y por eso exige acumular
 * evidencia**:
 *
 *   - `alive`    → se conserva y se olvida cualquier historial de fallos.
 *   - `unknown`  → se conserva. No suma ni resta: un timeout, un 429 o un 403
 *                  no dicen nada sobre el canal, solo sobre la red de CI.
 *   - `dead`     → suma un strike. El canal solo se descarta cuando acumula
 *                  `strikesHard` (evidencia dura) o `strikesSoft` (evidencia
 *                  blanda) strikes, y el último veredicto sigue siendo `dead`.
 *
 * El historial vive en un libro mayor (`.probe/channels-health.json`) que se
 * versiona junto con las semillas: sin libro mayor no hay descartes, porque los
 * strikes no llegan a acumularse. Es un fallo seguro por diseño.
 *
 * Lo descartado no se pierde: va a una cuarentena
 * (`.probe/channels-quarantine.json`) con la entrada original, el motivo y la
 * fecha, y `scripts/channels-quarantine.mjs` la puede devolver a su semilla.
 *
 * Todo lo de aquí es puro (sin red ni reloj propio) para poder probarlo.
 */

const fs = require('node:fs');
const { writeJsonAtomicSync } = require('./atomicFile');
const { hostOf, isLoopbackHost } = require('./channelProbe');

const DEFAULT_POLICY = Object.freeze({
  /** Muertes con evidencia dura (404, playlist vacía, segmento fantasma…). */
  strikesHard: 2,
  /** Muertes con evidencia blanda (DNS, conexión rechazada, TLS, 401). */
  strikesSoft: 3,
  /** Olvida URLs que llevan este tiempo sin aparecer en ninguna semilla. */
  forgetAfterDays: 45,
});

/** Un host con muchas URLs y ninguna viva es un proveedor caído, no N canales
 *  muertos: sus veredictos `dead` no suman strikes. */
const DEFAULT_HOST_RULE = Object.freeze({ minProbes: 5, deadRatio: 0.8 });

/** Un host que devuelve exactamente los mismos bytes de segmento para muchas
 *  URLs distintas está sirviendo una placa/bucle wildcard (p. ej. cuenta
 *  caducada), no canales reales en vivo. */
const DEFAULT_SLATE_RULE = Object.freeze({ minUrls: 12, minShare: 0.8 });

const iso = (ms) => new Date(ms).toISOString();
const urlKey = (url) => String(url || '').trim();

/* ── Libro mayor ─────────────────────────────────────────────────────────── */

function sanitizeCursors(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const out = {};
  for (const [k, v] of Object.entries(raw)) {
    const n = Number(v);
    if (Number.isInteger(n) && n >= 0) out[k] = n;
  }
  return Object.keys(out).length ? out : null;
}

function emptyLedger(now = Date.now()) {
  return { version: 1, updatedAt: iso(now), urls: {} };
}

function loadLedger(filePath, now = Date.now(), { strict = false } = {}) {
  let raw;
  try {
    raw = JSON.parse(fs.readFileSync(filePath, 'utf8'));
  } catch (err) {
    if (strict && err.code !== 'ENOENT') {
      throw new Error(`No se pudo leer el libro mayor ${filePath}: ${err.message}`);
    }
    // Sin libro mayor o corrupto: el modo histórico empieza de cero (sin
    // descartes). El verificador usa `strict` para no ocultar una corrupción.
    return emptyLedger(now);
  }
  const valid = raw && typeof raw === 'object' && !Array.isArray(raw)
    && raw.urls && typeof raw.urls === 'object' && !Array.isArray(raw.urls);
  if (!valid) {
    if (strict) throw new Error(`Libro mayor inválido en ${filePath}: se esperaba un objeto con la propiedad urls.`);
    return emptyLedger(now);
  }
  const ledger = { version: 1, updatedAt: raw.updatedAt || iso(now), urls: { ...raw.urls } };
  const cursors = sanitizeCursors(raw.cursors);
  if (cursors) ledger.cursors = cursors;
  return ledger;
}

function saveLedger(filePath, ledger, now = Date.now()) {
  ledger.updatedAt = iso(now);
  writeJsonAtomicSync(filePath, ledger);
}

function getCursor(ledger, key) {
  const n = Number(ledger?.cursors?.[key]);
  return Number.isInteger(n) && n >= 0 ? n : 0;
}

function advanceCursor(ledger, key, startCursor, advanced, poolSize) {
  if (!ledger || !key) return 0;
  const next = poolSize > 0 ? (Math.max(0, startCursor) + Math.max(0, advanced)) % poolSize : 0;
  if (!ledger.cursors || typeof ledger.cursors !== 'object') ledger.cursors = {};
  ledger.cursors[key] = next;
  return next;
}

/**
 * Ordena las URLs a sondear evitando la inanición cuando hay límite de tiempo:
 *   1. URLs con strikes pendientes en el libro mayor (para cerrar su veredicto
 *      en la siguiente tanda y no dejarlas en observación indefinidamente).
 *   2. URLs fijadas (`isPinned`, p. ej. Nicaragua).
 *   3. Resto del catálogo, ordenado por `tierOf` y rotado desde el cursor
 *      persistido en el libro mayor (~25 bytes de estado total).
 */
function rotateWithPriority(urls, {
  ledger = null,
  cursorKey = '',
  isPinned = () => false,
  tierOf = () => 0,
  interleavePending = false,
} = {}) {
  const unique = [...new Set(urls)];
  const pending = [];
  const pinned = [];
  const pool = [];
  for (const url of unique) {
    const entry = ledger?.urls?.[urlKey(url)];
    if (entry && entry.strikes > 0) pending.push(url);
    else if (isPinned(url)) pinned.push(url);
    else pool.push(url);
  }
  const byTier = (a, b) => (tierOf(a) - tierOf(b));
  pending.sort(byTier);
  pinned.sort(byTier);
  pool.sort(byTier);

  const startCursor = pool.length && cursorKey ? getCursor(ledger, cursorKey) % pool.length : 0;
  const rotatedPool = startCursor > 0
    ? [...pool.slice(startCursor), ...pool.slice(0, startCursor)]
    : pool;

  let ordered;
  if (interleavePending && pending.length && rotatedPool.length) {
    // Intercala URLs sanas con URLs con strikes pendientes (2:1) para que un
    // host con ≥12 canales muertos y muchos vivos no dispare falsamente el
    // cortacircuitos de `HostGate` antes de ver ninguna señal viva.
    ordered = [...pinned];
    let pi = 0;
    let ri = 0;
    while (pi < pending.length || ri < rotatedPool.length) {
      if (ri < rotatedPool.length) ordered.push(rotatedPool[ri++]);
      if (ri < rotatedPool.length) ordered.push(rotatedPool[ri++]);
      if (pi < pending.length) ordered.push(pending[pi++]);
    }
  } else {
    ordered = [...pending, ...pinned, ...rotatedPool];
  }
  return {
    ordered,
    poolSet: new Set(pool),
    pendingCount: pending.length,
    pinnedCount: pinned.length,
    poolSize: pool.length,
    startCursor,
  };
}

/**
 * Aplica un veredicto a una URL y devuelve la decisión.
 *
 * @param {object} ledger   libro mayor (se muta)
 * @param {string} url
 * @param {object|null} result  veredicto de la sonda, o null si no se sondeó
 * @param {object} [opts]
 * @param {boolean} [opts.hostDown]  el host se considera caído: no suma strikes
 * @returns {{action: 'keep'|'discard', strikes: number, need: number, hostDown: boolean, entry: object|null}}
 */
function applyVerdict(ledger, url, result, { now = Date.now(), policy = DEFAULT_POLICY, hostDown = false } = {}) {
  const key = urlKey(url);
  if (!key) return { action: 'keep', strikes: 0, need: 0, hostDown, entry: null };
  const entry = ledger.urls[key] ? { ...ledger.urls[key] } : { strikes: 0, last: null };

  if (hostDown || !result || result.verdict === 'unknown') {
    // Sin veredicto no se toca el contador: lo transitorio ni suma ni resta.
    // Y si la URL no tenía historial, no se crea ninguno: el libro mayor solo
    // guarda lo que ha fallado, no los miles de URLs que no se miraron.
    if (!ledger.urls[key]) return { action: 'keep', strikes: 0, need: 0, hostDown, entry: null };
    entry.lastSeenAt = iso(now);
    entry.lastUnknownReason = result?.reason || (hostDown ? 'host-caido' : 'no-sondeada');
    ledger.urls[key] = entry;
    return { action: 'keep', strikes: entry.strikes, need: 0, hostDown, entry };
  }

  if (result.verdict === 'alive') {
    delete ledger.urls[key];
    return { action: 'keep', strikes: 0, need: 0, hostDown: false, entry: null };
  }

  // dead
  entry.strikes = (entry.strikes || 0) + 1;
  entry.last = 'dead';
  entry.kind = result.hard ? 'hard' : 'soft';
  entry.reason = result.reason || null;
  entry.status = result.status ?? 0;
  entry.lastFailAt = iso(now);
  entry.lastSeenAt = iso(now);
  entry.firstFailAt = entry.firstFailAt || iso(now);
  delete entry.lastUnknownReason;
  const need = result.hard ? policy.strikesHard : policy.strikesSoft;
  const action = entry.strikes >= need ? 'discard' : 'keep';
  ledger.urls[key] = entry;
  return { action, strikes: entry.strikes, need, hostDown: false, entry };
}

/** Decide una sola vez por URL única (una URL puede estar en varias semillas). */
function decideAll(urls, verdicts, ledger, { now = Date.now(), policy = DEFAULT_POLICY, downHosts = new Set() } = {}) {
  const decisions = new Map();
  for (const url of new Set(urls)) {
    const result = verdicts.get(url) || null;
    decisions.set(url, applyVerdict(ledger, url, result, {
      now, policy, hostDown: downHosts.has(hostOf(url)),
    }));
  }
  return decisions;
}

/**
 * Salud por host. Un host con al menos `minProbes` sondas, ninguna viva y
 * `deadRatio` de fallos se marca caído: sus muertes se tratan como `unknown`.
 */
function summarizeHosts(verdicts, { minProbes = DEFAULT_HOST_RULE.minProbes, deadRatio = DEFAULT_HOST_RULE.deadRatio } = {}) {
  const hosts = new Map();
  for (const [url, result] of verdicts) {
    const host = hostOf(url);
    if (!host) continue;
    let s = hosts.get(host);
    if (!s) { s = { probes: 0, alive: 0, dead: 0, unknown: 0 }; hosts.set(host, s); }
    s.probes += 1;
    if (result?.verdict === 'alive') s.alive += 1;
    else if (result?.verdict === 'dead') s.dead += 1;
    else s.unknown += 1;
  }
  const down = new Set();
  for (const [host, s] of hosts) {
    if (s.probes >= minProbes && s.alive === 0 && (s.dead + s.unknown) / s.probes >= deadRatio) down.add(host);
  }
  return { hosts, down };
}

/**
 * Detecta hosts que sirven la misma placa/bucle de vídeo (`segHash` idéntico)
 * para muchas URLs distintas (incidente wildcard como el de tvcluboficial el
 * 03-12-2026: 25.000 IDs devolviendo HTTP 200 y el mismo MPEG-TS).
 *
 * Omite hosts locales (`127.0.0.1` / `localhost`) salvo `includeLoopback: true`
 * para no interferir con servidores de prueba que sirven un buffer fijo.
 */
function detectSlateHosts(verdicts, {
  minUrls = DEFAULT_SLATE_RULE.minUrls,
  minShare = DEFAULT_SLATE_RULE.minShare,
  includeLoopback = false,
} = {}) {
  const byHost = new Map();
  for (const [url, result] of verdicts) {
    if (!result || result.verdict !== 'alive' || !result.segHash) continue;
    const host = hostOf(url);
    if (!host) continue;
    if (!includeLoopback && isLoopbackHost(host)) continue;
    let bucket = byHost.get(host);
    if (!bucket) { bucket = { alive: 0, hashes: new Map() }; byHost.set(host, bucket); }
    bucket.alive += 1;
    bucket.hashes.set(result.segHash, (bucket.hashes.get(result.segHash) || 0) + 1);
  }
  const slateHosts = new Map();
  for (const [host, bucket] of byHost) {
    if (bucket.alive < minUrls) continue;
    let topHash = '';
    let topCount = 0;
    for (const [hash, count] of bucket.hashes) {
      if (count > topCount) { topHash = hash; topCount = count; }
    }
    const share = topCount / bucket.alive;
    if (topCount >= minUrls && share >= minShare) {
      slateHosts.set(host, { alive: bucket.alive, topCount, share, segHash: topHash });
    }
  }
  return slateHosts;
}

/** Olvida las URLs que ya no están en ninguna semilla y llevan tiempo sin verse. */
function pruneLedger(ledger, seenUrls, { now = Date.now(), forgetAfterDays = DEFAULT_POLICY.forgetAfterDays } = {}) {
  const seen = seenUrls instanceof Set ? seenUrls : new Set(seenUrls);
  const cutoff = now - forgetAfterDays * 86400 * 1000;
  let removed = 0;
  for (const [url, entry] of Object.entries(ledger.urls)) {
    if (seen.has(url)) continue;
    const last = Date.parse(entry?.lastSeenAt || entry?.lastFailAt || '') || 0;
    if (last < cutoff) { delete ledger.urls[url]; removed += 1; }
  }
  return removed;
}

/* ── Cuarentena ──────────────────────────────────────────────────────────── */

function emptyQuarantine(now = Date.now()) {
  return { version: 1, updatedAt: iso(now), items: [] };
}

function loadQuarantine(filePath, now = Date.now(), { strict = false } = {}) {
  let raw;
  try {
    raw = JSON.parse(fs.readFileSync(filePath, 'utf8'));
  } catch (err) {
    if (strict && err.code !== 'ENOENT') {
      throw new Error(`No se pudo leer la cuarentena ${filePath}: ${err.message}`);
    }
    return emptyQuarantine(now);
  }
  const valid = raw && typeof raw === 'object' && !Array.isArray(raw) && Array.isArray(raw.items);
  if (!valid) {
    if (strict) throw new Error(`Cuarentena inválida en ${filePath}: se esperaba un objeto con la propiedad items.`);
    return emptyQuarantine(now);
  }
  return { version: 1, updatedAt: raw.updatedAt || iso(now), items: [...raw.items] };
}

function saveQuarantine(filePath, quarantine, now = Date.now()) {
  quarantine.updatedAt = iso(now);
  writeJsonAtomicSync(filePath, quarantine);
}

function quarantineAdd(quarantine, item, { now = Date.now(), max = 5000 } = {}) {
  const key = `${item.seed}|${item.url}`;
  const at = iso(now);
  const idx = quarantine.items.findIndex((q) => `${q.seed}|${q.url}` === key);
  if (idx >= 0) quarantine.items[idx] = { ...quarantine.items[idx], ...item, at };
  else quarantine.items.push({ ...item, at });
  if (quarantine.items.length > max) quarantine.items.splice(0, quarantine.items.length - max);
  quarantine.updatedAt = at;
}

/** Saca de la cuarentena lo que casa con el filtro y lo devuelve. */
function quarantineTake(quarantine, { seed = null, url = null, reason = null } = {}) {
  const taken = [];
  const rest = [];
  const reasonNeedle = reason ? String(reason).toLowerCase() : null;
  for (const item of quarantine.items) {
    const match = (seed === null || item.seed === seed)
      && (url === null || item.url === url)
      && (reasonNeedle === null || String(item.reason || '').toLowerCase().includes(reasonNeedle));
    if (match) taken.push(item); else rest.push(item);
  }
  quarantine.items = rest;
  return taken;
}

/* ── Semillas ────────────────────────────────────────────────────────────── */

/**
 * Reparte una semilla entre lo que se queda y lo que se descarta.
 *
 * @param {object[]} items
 * @param {object} opts
 * @param {Map} opts.decisions      url → decisión de `decideAll`
 * @param {Map} [opts.verdicts]     url → veredicto de la sonda
 * @param {Function} [opts.staticReasonOf]  item → motivo estático o null
 * @param {string} [opts.seedPath]  ruta de la semilla (para la cuarentena)
 * @param {object} [opts.quarantine]
 */
function partitionSeed(items, {
  decisions, verdicts = new Map(), staticReasonOf = () => null,
  seedPath = '', quarantine = null, now = Date.now(),
} = {}) {
  const kept = [];
  const discarded = [];
  const stats = {
    total: items.length, kept: 0,
    static: 0,   // descartados por un filtro determinista
    dead: 0,     // descartados por muerte con los strikes necesarios
    pending: 0,  // muertos, pero aún sin strikes suficientes: en observación
    alive: 0, unknown: 0, unprobed: 0, hostDown: 0,
  };
  for (const item of items) {
    const staticReason = staticReasonOf(item);
    if (staticReason) {
      stats.static += 1;
      discarded.push({ item, reason: staticReason, kind: 'estatico', strikes: 0, status: 0 });
      continue;
    }
    const result = verdicts.get(item.url) || null;
    const decision = decisions.get(item.url) || { action: 'keep', strikes: 0, need: 0, hostDown: false };
    if (decision.action === 'discard') {
      stats.dead += 1;
      const kind = result?.hard ? 'muerte-dura' : 'muerte-blanda';
      discarded.push({
        item, reason: result?.reason || 'muerto', kind,
        strikes: decision.strikes, status: result?.status || 0,
      });
      if (quarantine) {
        quarantineAdd(quarantine, {
          seed: seedPath,
          name: item.name || '',
          url: item.url,
          reason: result?.reason || 'muerto',
          kind,
          status: result?.status || 0,
          strikes: decision.strikes,
          entry: item,
        }, { now });
      }
      continue;
    }
    if (!result) stats.unprobed += 1;
    else if (result.verdict === 'alive') stats.alive += 1;
    else if (result.verdict === 'dead') stats.pending += 1;
    else stats.unknown += 1;
    if (decision.hostDown) stats.hostDown += 1;
    kept.push(item);
  }
  stats.kept = kept.length;
  return { kept, discarded, stats };
}

/**
 * Guardas antes de escribir una semilla. Un descarte masivo casi siempre es un
 * problema del proveedor o de la red de CI, no N canales muertos a la vez: si
 * se supera el porcentaje o el piso, la semilla se queda como estaba.
 */
function writeGuard({
  before, after, discarded, minFloor = 1, maxDiscardPct = 20, maxGrowthFactor = Infinity,
}) {
  if (after < minFloor) {
    return { ok: false, reason: `umbral mínimo: quedarían ${after} < ${minFloor}` };
  }
  const pct = before > 0 ? (discarded / before) * 100 : 0;
  if (pct > maxDiscardPct) {
    return { ok: false, reason: `descarte excesivo: ${pct.toFixed(1)} % > ${maxDiscardPct} %` };
  }
  if (Number.isFinite(maxGrowthFactor) && before > 0 && after > before * maxGrowthFactor) {
    return {
      ok: false,
      reason: `crecimiento anómalo: ${before} → ${after} (>${maxGrowthFactor}×; posible panel wildcard)`,
    };
  }
  return { ok: true, reason: '' };
}

/** Resumen por motivo, ordenado de más a menos frecuente. */
function countReasons(discarded) {
  const counts = new Map();
  for (const d of discarded) {
    const key = d.kind === 'estatico' ? d.reason : `${d.kind}:${d.reason}`;
    counts.set(key, (counts.get(key) || 0) + 1);
  }
  return [...counts.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
}

module.exports = {
  DEFAULT_POLICY,
  DEFAULT_HOST_RULE,
  DEFAULT_SLATE_RULE,
  emptyLedger,
  loadLedger,
  saveLedger,
  getCursor,
  advanceCursor,
  rotateWithPriority,
  applyVerdict,
  decideAll,
  summarizeHosts,
  detectSlateHosts,
  pruneLedger,
  emptyQuarantine,
  loadQuarantine,
  saveQuarantine,
  quarantineAdd,
  quarantineTake,
  partitionSeed,
  writeGuard,
  countReasons,
};
