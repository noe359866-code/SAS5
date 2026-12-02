#!/usr/bin/env node
/**
 * Verificador y descartador de canales en vivo (GitHub Actions o a mano).
 *
 * Qué hace, en orden:
 *   1. Deportes curados (`lib/sportsChannels.js` + listas `iptv-org`): verifica
 *      la cadena HLS completa y escribe `lib/data/liveChannelsSportsSeed.json`
 *      con las señales vivas. Las que ya estaban y esta vez no dan veredicto se
 *      conservan marcadas «sin verificar»; solo caen las muertas confirmadas.
 *   2. Semillas directas (`liveChannelsSeed.json`, `liveChannelsTvclubSeed.json`,
 *      `liveChannelsEntSeed.json`): limpia entradas basura y verifica la cadena
 *      HLS completa de cada URL única.
 *   3. Semillas de `iptvgo.cc` (`liveChannelsUnverifiedSeed.json` y
 *      `liveChannelsMegaSeed.json`): limpia eventos vencidos, casillas vacías y
 *      placeholders, y sondea cada playlist con un pool adaptativo que se frena
 *      si el panel limita conexiones.
 *   4. Escribe el informe en `.probe/channels-prune.md` y `.probe/channels-prune.json`.
 *
 * Reglas de descarte (lo que hace seguro este script):
 *
 *   - Solo se descarta con un veredicto `dead` de `lib/channelProbe.js`, que
 *     exige dos sondas independientes de acuerdo en la misma ejecución.
 *   - Cada muerte suma un strike en el libro mayor
 *     (`.probe/channels-health.json`); el canal cae al acumular
 *     `strikesHard` (evidencia dura) o `strikesSoft` (evidencia blanda).
 *   - Lo transitorio (timeout, 403, 429, 5xx, red caída, reto de Cloudflare) es
 *     `unknown`: se conserva y no suma ni resta strikes.
 *   - Un host con muchas URLs y ninguna viva se considera caído: sus muertes no
 *     cuentan. Un fallo masivo de proveedor no es «N canales muertos».
 *   - Guardas por semilla: porcentaje máximo de descarte y piso absoluto. Si se
 *     superan, la semilla se queda como estaba y el informe lo dice.
 *   - Lo descartado va a `.probe/channels-quarantine.json` con su entrada
 *     original; `scripts/channels-quarantine.mjs restore` lo devuelve.
 *
 * Uso:
 *   node scripts/channels-prune-probe.mjs
 *   node scripts/channels-prune-probe.mjs --dry-run
 *   node scripts/channels-prune-probe.mjs --only=direct,iptvgo
 *   node scripts/channels-prune-probe.mjs --strikes-hard=3 --max-discard-pct=10
 *   node scripts/channels-prune-probe.mjs --skip-iptvgo-http
 *
 * Variables de entorno equivalentes: `SKIP_IPTVGO_HTTP=1`, `IPTVGO_BUDGET_MS`,
 * `CHANNELS_PRUNE_BUDGET_MS`, `CHANNELS_PRUNE_CONCURRENCY`,
 * `CHANNELS_PRUNE_TIMEOUT_MS`, `CHANNELS_PRUNE_CONFIRM_MS`.
 * `CHANNELS_PRUNE_SPORTS_LISTS` sustituye las listas de iptv-org (espejos) y
 * `CHANNELS_PRUNE_SPORTS_FALLBACKS=0` no añade las URL de respaldo.
 */

import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const fs = require('node:fs');

const { cleanChannelName } = require('../lib/liveChannelNames');
const { badChannelReason } = require('../lib/liveChannelFilter');
const { SPORTS_CHANNELS, CHANNEL_LOGOS } = require('../lib/sportsChannels');
const probe = require('../lib/channelProbe');
const health = require('../lib/channelHealth');

const OUT_MD = '.probe/channels-prune.md';
const OUT_JSON = '.probe/channels-prune.json';
const LEDGER_PATH = '.probe/channels-health.json';
const QUARANTINE_PATH = '.probe/channels-quarantine.json';
const SPORTS_SEED_PATH = 'lib/data/liveChannelsSportsSeed.json';
const IPTVGO_UNV_PATH = 'lib/data/liveChannelsUnverifiedSeed.json';
const IPTVGO_MEGA_PATH = 'lib/data/liveChannelsMegaSeed.json';

/** Semillas que se verifican con cadena HLS completa (maestra → segmento). */
const DIRECT_SEEDS = [
  { path: 'lib/data/liveChannelsSeed.json', minFloor: 50, label: 'listas públicas' },
  { path: 'lib/data/liveChannelsTvclubSeed.json', minFloor: 50, label: 'tvcluboficial' },
  { path: 'lib/data/liveChannelsEntSeed.json', minFloor: 2, label: 'ENT Pack / Totalmusic' },
];

const IPTVORGS_SPORTS_LISTS = (process.env.CHANNELS_PRUNE_SPORTS_LISTS
  ? process.env.CHANNELS_PRUNE_SPORTS_LISTS.split(',').map((s) => s.trim()).filter(Boolean)
  : [
    'https://iptv-org.github.io/iptv/categories/sports.m3u',
    'https://iptv-org.github.io/iptv/countries/ar.m3u',
    'https://iptv-org.github.io/iptv/countries/mx.m3u',
    'https://iptv-org.github.io/iptv/countries/co.m3u',
    'https://iptv-org.github.io/iptv/countries/cl.m3u',
    'https://iptv-org.github.io/iptv/countries/pe.m3u',
    'https://iptv-org.github.io/iptv/countries/es.m3u',
    'https://iptv-org.github.io/iptv/countries/us.m3u',
  ]);
const SKIP_IPTVORG_MARKER = /\[(?:Geo-blocked|Not 24\/7|Offline)\]/i;

/** El panel de iptvgo.cc limita conexiones: tiempo corto y sin reintentos. */
const IPTVGO_TIMEOUT_MS = 6000;
const IPTVGO_INITIAL_WORKERS = 8;
const IPTVGO_MAX_WORKERS = 24;
const IPTVGO_WINDOW = 40;
/** Un panel que dice «no existe» para más de la mitad de lo sondeado no es
 *  creíble: se anota, pero no se descarta nada con esa tanda. */
const IPTVGO_MIN_PROBES_FOR_MASS_CHECK = 20;

const PHASES = ['sports', 'direct', 'iptvgo'];
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/* ── Utilidades ──────────────────────────────────────────────────────────── */

function clampInt(value, min, max, fallback) {
  const n = Number(value);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(min, Math.min(max, Math.round(n)));
}

function parseArgs(argv) {
  const env = process.env;
  const opts = {
    dryRun: false,
    help: false,
    only: [...PHASES],
    strikesHard: health.DEFAULT_POLICY.strikesHard,
    strikesSoft: health.DEFAULT_POLICY.strikesSoft,
    maxDiscardPct: 20,
    maxDeadRatio: 0.5,
    budgetMs: Number(env.CHANNELS_PRUNE_BUDGET_MS) || 22 * 60 * 1000,
    iptvgoBudgetMs: Number(env.IPTVGO_BUDGET_MS) || 8 * 60 * 1000,
    concurrency: Number(env.CHANNELS_PRUNE_CONCURRENCY) || 36,
    perHost: 6,
    timeoutMs: Number(env.CHANNELS_PRUNE_TIMEOUT_MS) || 9000,
    confirmMs: Number(env.CHANNELS_PRUNE_CONFIRM_MS) || 1500,
    skipIptvgoHttp: env.SKIP_IPTVGO_HTTP === '1',
    sportsFallbacks: env.CHANNELS_PRUNE_SPORTS_FALLBACKS !== '0',
  };
  for (const raw of argv) {
    if (!raw.startsWith('--')) throw new Error(`argumento desconocido: ${raw}`);
    const eq = raw.indexOf('=');
    const flag = (eq < 0 ? raw.slice(2) : raw.slice(2, eq));
    const value = eq < 0 ? undefined : raw.slice(eq + 1);
    const num = (fallback) => (value === undefined || value === '' ? fallback : Number(value));
    switch (flag) {
      case 'dry-run': opts.dryRun = true; break;
      case 'skip-iptvgo-http': opts.skipIptvgoHttp = true; break;
      case 'help': case 'h': opts.help = true; break;
      case 'only': {
        const phases = String(value || '').split(',').map((s) => s.trim()).filter(Boolean);
        const unknown = phases.filter((p) => !PHASES.includes(p));
        if (!phases.length || unknown.length) {
          throw new Error(`--only admite: ${PHASES.join(', ')} (recibido: ${value})`);
        }
        opts.only = phases;
        break;
      }
      case 'strikes-hard': opts.strikesHard = num(opts.strikesHard); break;
      case 'strikes-soft': opts.strikesSoft = num(opts.strikesSoft); break;
      case 'max-discard-pct': opts.maxDiscardPct = num(opts.maxDiscardPct); break;
      case 'max-dead-ratio': opts.maxDeadRatio = num(opts.maxDeadRatio); break;
      case 'budget-ms': opts.budgetMs = num(opts.budgetMs); break;
      case 'iptvgo-budget-ms': opts.iptvgoBudgetMs = num(opts.iptvgoBudgetMs); break;
      case 'concurrency': opts.concurrency = num(opts.concurrency); break;
      case 'per-host': opts.perHost = num(opts.perHost); break;
      case 'timeout-ms': opts.timeoutMs = num(opts.timeoutMs); break;
      case 'confirm-ms': opts.confirmMs = num(opts.confirmMs); break;
      default: throw new Error(`argumento desconocido: ${raw}`);
    }
  }
  opts.strikesHard = clampInt(opts.strikesHard, 1, 10, health.DEFAULT_POLICY.strikesHard);
  opts.strikesSoft = clampInt(opts.strikesSoft, 1, 10, health.DEFAULT_POLICY.strikesSoft);
  opts.maxDiscardPct = clampInt(opts.maxDiscardPct, 1, 100, 20);
  opts.maxDeadRatio = Math.max(0.05, Math.min(1, Number(opts.maxDeadRatio) || 0.5));
  opts.budgetMs = clampInt(opts.budgetMs, 60_000, 3 * 3600_000, 22 * 60 * 1000);
  opts.iptvgoBudgetMs = clampInt(opts.iptvgoBudgetMs, 30_000, 2 * 3600_000, 8 * 60 * 1000);
  opts.concurrency = clampInt(opts.concurrency, 1, 96, 36);
  opts.perHost = clampInt(opts.perHost, 1, 32, 6);
  opts.timeoutMs = clampInt(opts.timeoutMs, 500, 60_000, 9000);
  opts.confirmMs = clampInt(opts.confirmMs, 0, 60_000, 1500);
  return opts;
}

function readJsonSafe(filePath) {
  try {
    const parsed = JSON.parse(fs.readFileSync(filePath, 'utf8'));
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeJson(filePath, value) {
  fs.writeFileSync(filePath, `${JSON.stringify(value, null, 1)}\n`);
}

/** Nunca se imprimen credenciales: `/live/usuario/clave/` se redacta. */
function redactUrl(raw) {
  try {
    const u = new URL(String(raw || ''));
    const cleanPath = u.pathname.replace(/\/live\/[^/]+\/[^/]+\//i, '/live/<cred>/');
    return `${u.hostname}${cleanPath.slice(0, 56)}${u.search ? '?…' : ''}`;
  } catch {
    return String(raw || '').slice(0, 72);
  }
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

const VERDICT_RANK = { alive: 3, dead: 2, unknown: 1 };

/** Una URL probada con varios perfiles de cabecera vale lo mejor que dio. */
function mergeVerdict(a, b) {
  if (!a) return b;
  if (!b) return a;
  return (VERDICT_RANK[b.verdict] || 0) > (VERDICT_RANK[a.verdict] || 0) ? b : a;
}

/**
 * ¿La tanda dice «muerto» para más de `maxDeadRatio` de lo sondeado? Entonces
 * no se cree: se anota en el informe y no se aplica ningún strike.
 */
function massFailure(verdicts, maxDeadRatio, minProbes = 20) {
  const probed = [...verdicts.values()]
    .filter((r) => r && r.reason !== 'presupuesto-agotado' && r.reason !== 'host-caido');
  if (probed.length < minProbes) return null;
  const dead = probed.filter((r) => r.verdict === 'dead').length;
  const ratio = dead / probed.length;
  return ratio > maxDeadRatio ? { probed: probed.length, dead, ratio } : null;
}

function staticReasonOfDirect(item) {
  const clean = cleanChannelName(item.name, item.country || item.category);
  return badChannelReason({
    name: clean,
    rawName: item.name,
    category: item.category,
    url: item.url,
    unverified: false,
  });
}

function staticReasonOfIptvgo(item) {
  const clean = cleanChannelName(item.name, item.country || item.category);
  return badChannelReason({
    name: clean,
    rawName: item.name,
    category: item.category,
    url: item.url,
    unverified: true,
  });
}

/* ── Sondeo de URLs únicas ──────────────────────────────────────────────── */

/**
 * Verifica la cadena HLS completa de cada URL única. La caché es por
 * «url + UA + referer»: la misma URL con otras cabeceras es otra sonda.
 */
async function probeChain(entries, { gate, verdicts, deadline, concurrency, timeoutMs, confirmMs }) {
  const cache = new Map();
  const pending = [];
  for (const entry of entries) {
    const key = `${entry.url}\n${entry.ua || ''}\n${entry.ref || ''}`;
    if (cache.has(key)) continue;
    cache.set(key, null);
    pending.push({ ...entry, key });
  }
  await probe.mapLimit(pending, concurrency, async (entry) => {
    if (Date.now() >= deadline) return; // sin presupuesto: queda `unknown`
    const result = await gate.run(entry.url, () => probe.verifyHlsChain(entry.url, {
      ua: entry.ua, ref: entry.ref, deadline, timeoutMs, confirmDelayMs: confirmMs,
    }));
    cache.set(entry.key, result);
  });
  for (const entry of pending) {
    const result = cache.get(entry.key);
    if (!result) continue;
    verdicts.set(entry.url, mergeVerdict(verdicts.get(entry.url), result));
  }
}

/* ── 1. Deportes curados ──────────────────────────────────────────────────── */

async function buildSportsSeed(ctx) {
  const { opts, gate, deadline } = ctx;
  const previous = readJsonSafe(SPORTS_SEED_PATH);
  const byKey = new Map(SPORTS_CHANNELS.map((c) => [c.key, c]));

  const listResults = await Promise.all(IPTVORGS_SPORTS_LISTS.map((url) =>
    probe.fetchHead(url, { maxBytes: 2_500_000, useRange: false, timeoutMs: 12_000 })));
  const rawEntries = [];
  let listsOk = 0;
  for (const res of listResults) {
    if (res.status !== 200) continue;
    listsOk += 1;
    rawEntries.push(...parseSimpleM3U(res.buf.toString('utf8'))
      .filter((e) => !SKIP_IPTVORG_MARKER.test(e.name)));
  }

  const candidates = [];
  const seen = new Set();
  const add = (cand) => {
    const key = `${cand.channelKey}|${cand.url.split('?')[0]}`;
    if (seen.has(key)) return;
    seen.add(key);
    candidates.push(cand);
  };
  // Primero lo que ya estaba: la semilla no cambia de orden por una lista viva
  // que hoy trae otras URLs.
  for (const prev of previous) {
    const ch = byKey.get(prev.slug);
    add({
      channelKey: ch ? ch.key : prev.slug,
      name: ch ? ch.name : prev.name,
      logo: (ch && CHANNEL_LOGOS[ch.key]) || prev.logo || '',
      url: prev.url,
      ref: prev.ref || '',
      source: 'semilla-previa',
      known: true,
    });
  }
  for (const ch of SPORTS_CHANNELS) {
    for (const m of rawEntries.filter((e) => ch.match.test(e.name)).slice(0, 6)) {
      add({
        channelKey: ch.key, name: ch.name, logo: CHANNEL_LOGOS[ch.key] || m.logo || '',
        url: m.url, ref: '', source: 'iptv-org', known: false,
      });
    }
    if (ch.fallback && opts.sportsFallbacks) {
      add({
        channelKey: ch.key, name: ch.name, logo: CHANNEL_LOGOS[ch.key] || '',
        url: ch.fallback, ref: '', source: 'fallback', known: false,
      });
    }
  }

  const verdicts = new Map();
  await probe.mapLimit(candidates, 12, async (cand) => {
    if (Date.now() >= deadline) return;
    verdicts.set(cand.url, await gate.run(cand.url, () => probe.verifyHlsChain(cand.url, {
      deadline, timeoutMs: opts.timeoutMs, confirmDelayMs: opts.confirmMs,
    })));
  });

  // Las señales que ya estaban se juzgan con la misma política de strikes que
  // el resto de semillas: una muerte aislada no las saca de la lista.
  const { down } = health.summarizeHosts(verdicts);
  const knownUrls = candidates.filter((c) => c.known).map((c) => c.url);
  const decisions = health.decideAll(knownUrls, verdicts, ctx.ledger, {
    now: ctx.now, policy: ctx.policy, downHosts: down,
  });

  const MAX_URLS_PER_CHANNEL = 3;
  const perChannel = new Map();
  const next = [];
  const dropped = [];
  const carried = [];
  const takeSlot = (channelKey) => {
    const used = perChannel.get(channelKey) || 0;
    if (used >= MAX_URLS_PER_CHANNEL) return false;
    perChannel.set(channelKey, used + 1);
    return true;
  };
  const entryOf = (cand) => {
    const result = verdicts.get(cand.url);
    return {
      name: cand.name,
      slug: cand.channelKey,
      topic: 'deportes',
      country: '',
      logo: cand.logo,
      url: cand.url,
      ref: result?.refUsed || cand.ref || '',
    };
  };
  const drop = (cand, reason, strikes = 0) => {
    dropped.push({
      name: cand.name, url: cand.url, source: cand.source, reason,
      status: verdicts.get(cand.url)?.status ?? null, strikes,
    });
  };

  // 1) Las señales vivas primero. Una URL nueva que funciona no puede quedar
  //    fuera porque el canal ya tenga tres señales antiguas sin verificar.
  for (const cand of candidates) {
    if (verdicts.get(cand.url)?.verdict !== 'alive') continue;
    if (!takeSlot(cand.channelKey) && !cand.known) {
      drop(cand, 'cupo-del-canal: ya hay tres señales para este canal');
      continue;
    }
    next.push({ ...entryOf(cand), unverified: false });
  }
  // 2) Lo que ya estaba y esta vez no dio veredicto, o cuya muerte aún no
  //    acumula los strikes: se conserva marcado como sin verificar. No se
  //    pierde una señal por un mal día de red.
  for (const cand of candidates) {
    if (!cand.known) continue;
    const result = verdicts.get(cand.url);
    if (result?.verdict === 'alive') continue; // ya se colocó en el paso 1
    const decision = decisions.get(cand.url);
    if (decision?.action === 'discard') {
      drop(cand, result?.reason || 'no-sondeada', decision.strikes);
    } else {
      // El cupo limita candidatas nuevas, nunca elimina señales previas sin
      // muerte confirmada, aunque se supere temporalmente el límite.
      takeSlot(cand.channelKey);
      next.push({ ...entryOf(cand), unverified: true });
      carried.push({ name: cand.name, url: cand.url, reason: result?.reason || 'no-sondeada' });
    }
  }
  // 3) Candidatas nuevas que no respondieron: no entran en la lista.
  for (const cand of candidates) {
    if (cand.known) continue;
    const result = verdicts.get(cand.url);
    if (result?.verdict === 'alive') continue; // ya se colocó en el paso 1
    drop(cand, result?.reason || 'no-sondeada');
  }

  const alive = next.filter((e) => !e.unverified).length;
  let guard = health.writeGuard({
    before: previous.length,
    after: next.length,
    discarded: Math.max(0, previous.length - next.length),
    minFloor: 3,
    maxDiscardPct: 50,
  });
  if (guard.ok && candidates.length && alive === 0) {
    // Un día sin red no puede dejar toda la lista marcada «sin verificar».
    guard = { ok: false, reason: 'ninguna señal respondió viva: no se degrada la semilla' };
  }
  const written = Boolean(guard.ok && !opts.dryRun && next.length);
  if (written) {
    writeJson(SPORTS_SEED_PATH, next);
    // Lo que ya estaba y se descarta también queda en cuarentena, con su
    // entrada original, para poder devolverlo.
    const original = new Map(previous.map((e) => [e.url, e]));
    for (const d of dropped) {
      if (d.source !== 'semilla-previa') continue;
      health.quarantineAdd(ctx.quarantine, {
        seed: SPORTS_SEED_PATH,
        name: d.name,
        url: d.url,
        reason: d.reason,
        kind: 'deportes',
        status: d.status,
        strikes: d.strikes,
        entry: original.get(d.url) || null,
      }, { now: ctx.now });
    }
  }

  return {
    listsOk, listsTotal: IPTVORGS_SPORTS_LISTS.length,
    candidates: candidates.length,
    previous: previous.length,
    next: next.length,
    alive,
    dropped,
    // De las descartadas, las que ya estaban en la semilla (lo que la lista
    // pierde de verdad; el resto son candidatas nuevas que no entraron).
    droppedKnown: dropped.filter((d) => d.source === 'semilla-previa').length,
    carried, guard, written,
  };
}

/* ── 2. Semillas directas ───────────────────────────────────────────────── */

async function processDirectSeeds(ctx) {
  const { opts, ledger, quarantine, gate, now } = ctx;
  const deadline = Math.min(ctx.deadline, Date.now() + Math.max(60_000, Math.round(opts.budgetMs * 0.55)));
  const seeds = DIRECT_SEEDS.map((seed) => ({ ...seed, items: readJsonSafe(seed.path) }));

  const entries = new Map();
  for (const { items } of seeds) {
    for (const item of items) {
      if (staticReasonOfDirect(item)) continue;
      if (!entries.has(item.url)) {
        entries.set(item.url, { url: item.url, ua: item.ua || '', ref: item.ref || '' });
      }
    }
  }

  const verdicts = new Map();
  await probeChain([...entries.values()], {
    gate, verdicts, deadline, concurrency: opts.concurrency,
    timeoutMs: opts.timeoutMs, confirmMs: opts.confirmMs,
  });

  const urls = [...entries.keys()];
  const suspect = massFailure(verdicts, opts.maxDeadRatio);
  const { hosts, down } = health.summarizeHosts(verdicts);
  const decisions = suspect
    ? new Map()
    : health.decideAll(urls, verdicts, ledger, { now, policy: ctx.policy, downHosts: down });

  const out = [];
  for (const seed of seeds) {
    if (!seed.items.length) {
      out.push({ path: seed.path, label: seed.label, before: 0, after: 0, empty: true });
      continue;
    }
    const { kept, discarded, stats } = health.partitionSeed(seed.items, {
      decisions, verdicts, staticReasonOf: staticReasonOfDirect, seedPath: seed.path, now,
    });
    const enriched = kept.map((item) => {
      const result = verdicts.get(item.url);
      // Referer medido por la sonda: la fuente no lo traía y el host lo exige.
      return result?.verdict === 'alive' && result.refUsed && !item.ref
        ? { ...item, ref: result.refUsed }
        : item;
    });
    const guard = health.writeGuard({
      before: seed.items.length,
      after: enriched.length,
      discarded: stats.dead,
      minFloor: seed.minFloor,
      maxDiscardPct: opts.maxDiscardPct,
    });
    const written = Boolean(guard.ok && !opts.dryRun);
    if (written) {
      writeJson(seed.path, enriched);
      for (const d of discarded) {
        if (d.kind === 'estatico') continue;
        health.quarantineAdd(quarantine, {
          seed: seed.path,
          name: d.item.name || '',
          url: d.item.url,
          reason: d.reason,
          kind: d.kind,
          status: d.status,
          strikes: d.strikes,
          entry: d.item,
        }, { now });
      }
    }
    out.push({
      path: seed.path, label: seed.label, before: seed.items.length,
      after: written || opts.dryRun ? enriched.length : seed.items.length,
      stats, discarded, guard, written,
    });
  }

  return { seeds: out, hosts, down: [...down], suspect, probedUrls: urls.length };
}

/* ── 3. iptvgo.cc ───────────────────────────────────────────────────────── */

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
 * Sondeo de playlists de iptvgo.cc con pool adaptativo.
 *
 * El panel limita conexiones por IP: se arranca con pocos workers y se suben o
 * bajan según la proporción de respuestas vivas en la ventana reciente. Si los
 * canarios dejan de responder, se para: lo que queda sin mirar es `unknown` y
 * se conserva. Aquí no hay confirmaciones ni reintentos: cada URL se mira una
 * vez y la acumulación de strikes (dos ejecuciones) hace el resto.
 */
async function probeIptvgoUrls(urls, { verdicts, deadline, skip }) {
  const stats = {
    total: urls.length, probed: 0, alive: 0, dead: 0, unknown: 0, unprobed: 0,
    canaries: 0, maxWorkers: IPTVGO_INITIAL_WORKERS, stops: [],
  };
  if (!urls.length) return stats;
  if (skip) {
    stats.unprobed = urls.length;
    stats.stops.push('SKIP_IPTVGO_HTTP: solo limpieza estática');
    return stats;
  }

  const check = (url) => probe.verifyPlaylist(url, {
    timeoutMs: IPTVGO_TIMEOUT_MS, retries: 0, confirmDelayMs: 0, deadline,
  });
  const note = (url, result) => {
    verdicts.set(url, result);
    stats.probed += 1;
    if (result.verdict === 'alive') stats.alive += 1;
    else if (result.verdict === 'dead') stats.dead += 1;
    else stats.unknown += 1;
  };

  // Canarios: hasta 3 playlists vivas antes de abrir concurrencia.
  const canaries = [];
  const stride = Math.max(1, Math.floor(Math.min(urls.length, 400) / 20));
  for (let i = 0; i < Math.min(urls.length, 400) && canaries.length < 3; i += stride) {
    if (Date.now() >= deadline) break;
    const result = await check(urls[i]);
    note(urls[i], result);
    if (result.verdict === 'alive') canaries.push(urls[i]);
  }
  stats.canaries = canaries.length;
  if (!canaries.length) {
    stats.unprobed = urls.length - stats.probed;
    stats.stops.push('sin-canarios-vivos: panel inaccesible o bloqueando la IP de CI');
    return stats;
  }

  let workers = IPTVGO_INITIAL_WORKERS;
  let cursor = 0;
  let stop = false;
  let checkingCanary = false;
  const window = [];
  const canaryOk = async () => {
    if (checkingCanary) return true;
    checkingCanary = true;
    try {
      for (const url of canaries) {
        const result = await check(url);
        if (result.verdict === 'alive') return true;
      }
      return false;
    } finally {
      checkingCanary = false;
    }
  };

  const runWorker = async (index) => {
    while (!stop) {
      if (cursor >= urls.length) return;
      if (index >= workers) {
        await sleep(300);
        continue;
      }
      if (Date.now() >= deadline) {
        stop = true;
        stats.stops.push(`presupuesto-tiempo (${stats.probed} sondeadas)`);
        return;
      }
      const i = cursor++;
      if (i >= urls.length) return;
      const url = urls[i];
      if (verdicts.has(url)) continue; // ya se sondeó como canario
      const result = await check(url);
      note(url, result);

      window.push(result.verdict === 'alive' ? 1 : 0);
      if (window.length > IPTVGO_WINDOW) window.shift();
      if (result.status === 429 || result.status === 503) {
        workers = Math.max(2, Math.floor(workers / 2));
        await sleep(1500);
      } else if (window.length >= IPTVGO_WINDOW) {
        const rate = window.reduce((a, b) => a + b, 0) / window.length;
        if (rate >= 0.8) {
          workers = Math.min(IPTVGO_MAX_WORKERS, workers + 2);
        } else if (rate < 0.2) {
          workers = Math.max(2, Math.floor(workers / 2));
          if (rate < 0.1) {
            // ¿Es el panel o son los canales? Se pregunta a un canario.
            if (!(await canaryOk())) {
              stop = true;
              stats.stops.push('rate-limit-panel: los canarios dejaron de responder');
              return;
            }
          }
          window.length = 0;
        }
      }
      stats.maxWorkers = Math.max(stats.maxWorkers, workers);
    }
  };

  await Promise.all(Array.from({ length: IPTVGO_MAX_WORKERS }, (_, i) => runWorker(i)));
  stats.unprobed = Math.max(0, urls.length - stats.probed);
  return stats;
}

async function processIptvgoSeeds(ctx) {
  const { opts, ledger, quarantine, now } = ctx;
  const unvBefore = readJsonSafe(IPTVGO_UNV_PATH);
  const megaBefore = readJsonSafe(IPTVGO_MEGA_PATH);

  // Limpieza estática sobre el nombre CRUDO (la decoración y la fecha del
  // evento desaparecen al limpiar, así que el filtro va antes).
  const prepare = (list) => {
    const out = [];
    let staticCount = 0;
    for (const item of list) {
      if (staticReasonOfIptvgo(item)) { staticCount += 1; continue; }
      out.push({ ...item, name: cleanChannelName(item.name, item.country || item.category) });
    }
    return { items: out, staticCount };
  };
  const unvPrepared = prepare(unvBefore);
  const megaPrepared = prepare(megaBefore);
  const unvFiltered = unvPrepared.items;
  const megaFiltered = megaPrepared.items;

  const urlPriority = new Map();
  const urlLabel = new Map();
  const consider = (item, fromUnverified) => {
    const p = priorityOfIptvgoItem(item, fromUnverified);
    if (!urlPriority.has(item.url) || p < urlPriority.get(item.url)) {
      urlPriority.set(item.url, p);
      urlLabel.set(item.url, `[${item.country || item.category || 'iptvgo'}] ${item.name}`);
    }
  };
  for (const item of unvFiltered) consider(item, true);
  for (const item of megaFiltered) consider(item, false);
  const orderedUrls = [...urlPriority.keys()].sort((a, b) => urlPriority.get(a) - urlPriority.get(b));

  const verdicts = new Map();
  const deadline = Math.min(ctx.deadline, Date.now() + opts.iptvgoBudgetMs);
  const httpStats = await probeIptvgoUrls(orderedUrls, {
    verdicts, deadline, skip: opts.skipIptvgoHttp,
  });

  const suspect = massFailure(verdicts, opts.maxDeadRatio, IPTVGO_MIN_PROBES_FOR_MASS_CHECK);
  const { down } = health.summarizeHosts(verdicts, { minProbes: 20 });
  const decisions = suspect
    ? new Map()
    : health.decideAll(orderedUrls, verdicts, ledger, { now, policy: ctx.policy, downHosts: down });

  /**
   * Lo que se puede afirmar de iptvgo.cc desde CI es que la playlist responde,
   * no que el vídeo se vea (los segmentos dan 403 desde IPs de datacenter).
   * Por eso el canal sigue «sin verificar» y lo que se anota es `playlistOk`.
   */
  const mark = (item) => {
    const result = verdicts.get(item.url);
    return {
      ...item,
      unverified: true,
      playlistOk: result?.verdict === 'alive' ? true : item.playlistOk === true,
    };
  };

  const seedsOut = [];
  for (const [seedPath, before, prepared, minFloor] of [
    [IPTVGO_UNV_PATH, unvBefore, unvPrepared, 50],
    [IPTVGO_MEGA_PATH, megaBefore, megaPrepared, 500],
  ]) {
    const { kept, discarded, stats } = health.partitionSeed(prepared.items, {
      decisions, verdicts, seedPath, now,
    });
    stats.static = prepared.staticCount;
    const marked = kept.map(mark);
    const guard = health.writeGuard({
      before: before.length,
      after: marked.length,
      discarded: stats.dead,
      minFloor,
      maxDiscardPct: opts.maxDiscardPct,
    });
    const written = Boolean(guard.ok && !opts.dryRun);
    if (written) {
      writeJson(seedPath, marked);
      for (const d of discarded) {
        health.quarantineAdd(quarantine, {
          seed: seedPath,
          name: d.item.name || '',
          url: d.item.url,
          reason: d.reason,
          kind: d.kind,
          status: d.status,
          strikes: d.strikes,
          entry: d.item,
        }, { now });
      }
    }
    seedsOut.push({
      path: seedPath,
      before: before.length,
      after: written || opts.dryRun ? marked.length : before.length,
      stats, discarded, guard, written,
    });
  }

  return {
    seeds: seedsOut,
    httpStats,
    suspect,
    down: [...down],
    urlLabel,
    totalUniqueUrls: orderedUrls.length,
  };
}

/* ── Informe ─────────────────────────────────────────────────────────────── */

function pct(part, total) {
  if (!total) return '0 %';
  return `${((part / total) * 100).toFixed(1)} %`;
}

function buildReport(ctx, results) {
  const { opts } = ctx;
  const lines = [];
  const say = (line = '') => lines.push(line);
  const warnings = [];

  say('# Auditoría y descarte de canales');
  say('');
  say(`Fecha: ${new Date(ctx.now).toISOString()}`);
  say(`Modo: ${opts.dryRun ? '**DRY-RUN** (no se escribió ninguna semilla)' : 'normal'}`);
  say(`Política: ${ctx.policy.strikesHard} strikes para muerte dura · ${ctx.policy.strikesSoft} para muerte blanda · `
    + `tope de descarte ${opts.maxDiscardPct} % · presupuesto ${Math.round(opts.budgetMs / 60000)} min`);
  say('');
  say('> Solo se descarta un canal con **dos sondas de acuerdo** en que está muerto y con el strike '
    + 'acumulado en `.probe/channels-health.json`. Timeouts, 403, 429 y 5xx son «sin veredicto» y se conservan.');
  say('');

  const direct = results.direct;
  const iptvgo = results.iptvgo;
  const sports = results.sports;
  const skipped = PHASES.filter((phase) => !opts.only.includes(phase));
  if (skipped.length) {
    warnings.push(`fases omitidas por --only: ${skipped.join(', ')}`);
  }

  say('## Resumen');
  say('');
  say(`| Fase | Antes | Después${opts.dryRun ? ' (proyectado)' : ''} | Vivos | En observación | Sin veredicto | No sondeados | Descartados | Escrita |`);
  say('|---|---:|---:|---:|---:|---:|---:|---:|---|');
  if (sports) {
    say(`| Deportes curados | ${sports.previous} | **${sports.written || opts.dryRun ? sports.next : sports.previous}** | ${sports.alive} | — | ${sports.carried.length} | — | ${sports.droppedKnown} | ${sports.written ? 'sí' : 'no'} |`);
  }
  if (direct) {
    for (const s of direct.seeds) {
      if (s.empty) continue;
      say(`| \`${s.path}\` | ${s.before} | **${s.after}** | ${s.stats.alive} | ${s.stats.pending} | ${s.stats.unknown} | ${s.stats.unprobed} | ${s.discarded.length} | ${s.written ? 'sí' : 'no'} |`);
    }
  }
  if (iptvgo) {
    for (const s of iptvgo.seeds) {
      const descartados = s.discarded.length + s.stats.static;
      say(`| \`${s.path}\` | ${s.before} | **${s.after}** | ${s.stats.alive} | ${s.stats.pending} | ${s.stats.unknown} | ${s.stats.unprobed} | ${descartados} | ${s.written ? 'sí' : 'no'} |`);
    }
  }
  say('');
  say('«En observación» = la sonda lo vio muerto, pero aún no acumula los strikes necesarios para descartarlo.');
  if (opts.dryRun) say('En DRY-RUN, «Después» es el tamaño que tendría la semilla si se escribiera; no se escribió nada.');
  say('');

  if (sports) {
    say('## 1. Deportes curados (`liveChannelsSportsSeed.json`)');
    say('');
    say(`- Listas de iptv-org disponibles: **${sports.listsOk}/${sports.listsTotal}**`);
    say(`- Candidatas probadas (cadena HLS completa): **${sports.candidates}**`);
    say(`- Señales vivas: **${sports.alive}** · conservadas sin veredicto: **${sports.carried.length}** · descartadas: **${sports.dropped.length}** (${sports.droppedKnown} que ya estaban en la semilla)`);
    if (!sports.guard.ok) {
      warnings.push(`deportes: ${sports.guard.reason}`);
      say(`- ⚠️ Semilla NO escrita: ${sports.guard.reason}`);
    }
    for (const d of sports.dropped.slice(0, 12)) {
      say(`  - \`${d.name}\` (${d.source} · ${redactUrl(d.url)}): ${d.reason}${d.strikes ? ` · strike ${d.strikes}` : ''}`);
    }
    say('');
  }

  if (direct) {
    say('## 2. Semillas verificadas por segmento HLS');
    say('');
    if (direct.suspect) {
      warnings.push(`semillas directas: tanda sospechosa (${pct(direct.suspect.dead, direct.suspect.probed)} muerto); no se aplicaron strikes`);
      say(`- ⚠️ Tanda sospechosa: ${direct.suspect.dead}/${direct.suspect.probed} URLs muertas (${pct(direct.suspect.dead, direct.suspect.probed)}). No se aplicó ningún strike.`);
    }
    if (direct.down.length) {
      const conservadas = direct.seeds.reduce((n, s) => n + (s.stats?.hostDown || 0), 0);
      say(`- Hosts caídos (ninguna señal viva; no se descarta nada suyo): ${direct.down.slice(0, 12).map((h) => `\`${h}\``).join(', ')}`
        + `${conservadas ? ` — ${conservadas} señales conservadas` : ''}`);
    }
    for (const s of direct.seeds) {
      if (s.empty) {
        say(`- \`${s.path}\`: semilla vacía o ilegible; se conserva.`);
        continue;
      }
      if (!s.guard.ok) {
        warnings.push(`${s.path}: ${s.guard.reason}`);
        say(`- ⚠️ \`${s.path}\` NO escrita: ${s.guard.reason}`);
      }
    }
    const all = direct.seeds.flatMap((s) => s.discarded || []);
    const reasons = health.countReasons(all);
    if (reasons.length) {
      say('');
      say('### Motivos de descarte');
      say('');
      for (const [reason, count] of reasons) say(`- **${reason}**: ${count}`);
    }
    const sample = all.filter((d) => d.kind !== 'estatico').slice(0, 20);
    if (sample.length) {
      say('');
      say('### Muestra de señales descartadas');
      say('');
      for (const d of sample) {
        say(`- \`${d.item.name}\` (${redactUrl(d.item.url)}) → ${d.reason} · strike ${d.strikes}`);
      }
    }
    say('');
  }

  if (iptvgo) {
    say('## 3. Semillas de `iptvgo.cc` (metadatos + sondeo de playlists)');
    say('');
    const h = iptvgo.httpStats;
    say(`- URLs únicas tras la limpieza estática: **${iptvgo.totalUniqueUrls}**`);
    say(`- Canarios vivos: **${h.canaries}** · workers máximos: **${h.maxWorkers}**`);
    say(`- URLs sondeadas: **${h.probed}** (playlist viva: **${h.alive}** · muertas: **${h.dead}** · sin veredicto: **${h.unknown}** · no sondeadas: ${h.unprobed})`);
    for (const stop of h.stops) say(`- Nota de sondeo: ${stop}`);
    if (iptvgo.suspect) {
      warnings.push(`iptvgo: tanda sospechosa (${pct(iptvgo.suspect.dead, iptvgo.suspect.probed)} muerto); no se aplicaron strikes`);
      say(`- ⚠️ Tanda sospechosa: ${iptvgo.suspect.dead}/${iptvgo.suspect.probed} muertas. No se aplicó ningún strike.`);
    }
    for (const s of iptvgo.seeds) {
      say(`- \`${s.path}\`: ${s.before} → **${s.after}** (estáticos: ${s.stats.static} · muertos descartados: ${s.stats.dead} · en observación: ${s.stats.pending} · sin veredicto: ${s.stats.unknown})`);
      if (!s.guard.ok) {
        warnings.push(`${s.path}: ${s.guard.reason}`);
        say(`  - ⚠️ NO escrita: ${s.guard.reason}`);
      }
    }
    const all = iptvgo.seeds.flatMap((s) => s.discarded || []);
    const reasons = health.countReasons(all);
    if (reasons.length) {
      say('');
      say('### Motivos de descarte');
      say('');
      for (const [reason, count] of reasons) say(`- **${reason}**: ${count}`);
    }
    const sample = all.filter((d) => d.kind !== 'estatico').slice(0, 25);
    if (sample.length) {
      say('');
      say('### Muestra de canales descartados');
      say('');
      for (const d of sample) {
        const label = iptvgo.urlLabel.get(d.item.url) || `[iptvgo] ${d.item.name}`;
        say(`- ${label} → ${d.reason} · strike ${d.strikes}`);
      }
    }
    say('');
  }

  const quarantined = ctx.quarantine.items.length;
  say('## Cuarentena');
  say('');
  say(`- Entradas en \`.probe/channels-quarantine.json\`: **${quarantined}** `
    + '(cada una con su entrada original; `node scripts/channels-quarantine.mjs restore` las devuelve)');
  say(`- URLs con strikes pendientes en \`.probe/channels-health.json\`: **${Object.keys(ctx.ledger.urls).length}**`);
  say('');

  if (warnings.length) {
    say('## Avisos');
    say('');
    for (const w of warnings) say(`- ⚠️ ${w}`);
    say('');
  }

  say(`Duración total de la auditoría: **${((Date.now() - ctx.t0) / 1000).toFixed(1)} s**`);

  const json = {
    generatedAt: new Date(ctx.now).toISOString(),
    dryRun: opts.dryRun,
    policy: ctx.policy,
    options: {
      only: opts.only, maxDiscardPct: opts.maxDiscardPct, maxDeadRatio: opts.maxDeadRatio,
      budgetMs: opts.budgetMs, iptvgoBudgetMs: opts.iptvgoBudgetMs, concurrency: opts.concurrency,
    },
    sports: sports && {
      listsOk: sports.listsOk, candidates: sports.candidates, previous: sports.previous,
      next: sports.next, alive: sports.alive, written: sports.written, guard: sports.guard,
      droppedKnown: sports.droppedKnown,
      dropped: sports.dropped.map((d) => ({ name: d.name, url: redactUrl(d.url), source: d.source, reason: d.reason })),
      carried: sports.carried.map((d) => ({ name: d.name, url: redactUrl(d.url), reason: d.reason })),
    },
    direct: direct && {
      suspect: direct.suspect, downHosts: direct.down, probedUrls: direct.probedUrls,
      seeds: direct.seeds.map((s) => ({
        path: s.path, before: s.before, after: s.after, written: s.written, guard: s.guard,
        stats: s.stats,
        discarded: (s.discarded || []).map((d) => ({
          name: d.item.name, url: redactUrl(d.item.url), reason: d.reason, kind: d.kind,
          strikes: d.strikes, status: d.status,
        })),
      })),
    },
    iptvgo: iptvgo && {
      totalUniqueUrls: iptvgo.totalUniqueUrls, httpStats: iptvgo.httpStats,
      suspect: iptvgo.suspect, downHosts: iptvgo.down,
      seeds: iptvgo.seeds.map((s) => ({
        path: s.path, before: s.before, after: s.after, written: s.written, guard: s.guard,
        stats: s.stats,
        discarded: (s.discarded || []).map((d) => ({
          name: d.item.name, url: redactUrl(d.item.url), reason: d.reason, kind: d.kind,
          strikes: d.strikes, status: d.status,
        })),
      })),
    },
    quarantine: { total: quarantined, path: QUARANTINE_PATH },
    ledger: { urls: Object.keys(ctx.ledger.urls).length, path: LEDGER_PATH },
    warnings,
    durationMs: Date.now() - ctx.t0,
  };

  return { markdown: `${lines.join('\n')}\n`, json, warnings };
}

/* ── Orquestación ────────────────────────────────────────────────────────── */

function usage() {
  console.log(`Uso: node scripts/channels-prune-probe.mjs [opciones]

  --dry-run                 no escribe semillas, libro mayor ni cuarentena
  --only=sports,direct,iptvgo   fases a ejecutar (por defecto, todas)
  --strikes-hard=N          strikes para muerte con evidencia dura (2)
  --strikes-soft=N          strikes para muerte con evidencia blanda (3)
  --max-discard-pct=N       tope de descarte por semilla antes de bloquear la escritura (20)
  --max-dead-ratio=N        proporción de muertes a partir de la cual la tanda no se cree (0.5)
  --budget-ms=N             presupuesto total (22 min)
  --iptvgo-budget-ms=N      presupuesto del sondeo de iptvgo.cc (8 min)
  --concurrency=N           peticiones simultáneas en semillas directas (36)
  --per-host=N              máximo simultáneo por host (6)
  --timeout-ms=N            timeout por petición en semillas directas (9000)
  --confirm-ms=N            pausa antes de confirmar una muerte (1500)
  --skip-iptvgo-http        solo limpieza estática de iptvgo.cc

Variables de entorno: SKIP_IPTVGO_HTTP=1, IPTVGO_BUDGET_MS,
CHANNELS_PRUNE_BUDGET_MS, CHANNELS_PRUNE_CONCURRENCY, CHANNELS_PRUNE_TIMEOUT_MS,
CHANNELS_PRUNE_CONFIRM_MS, CHANNELS_PRUNE_SPORTS_LISTS (listas iptv-org, separadas
por comas), CHANNELS_PRUNE_SPORTS_FALLBACKS=0 (no añadir las URL de respaldo).`);
}

(async () => {
  let opts;
  try {
    opts = parseArgs(process.argv.slice(2));
  } catch (err) {
    console.error(`${err.message}\n`);
    usage();
    process.exit(2);
  }
  if (opts.help) { usage(); return; }

  const t0 = Date.now();
  const now = t0;
  // El libro mayor y la cuarentena viven en `.probe/`: se crea antes de nada
  // para que un checkout limpio no falle al guardar el estado.
  fs.mkdirSync('.probe', { recursive: true });
  const ctx = {
    opts,
    t0,
    now,
    deadline: t0 + opts.budgetMs,
    policy: { ...health.DEFAULT_POLICY, strikesHard: opts.strikesHard, strikesSoft: opts.strikesSoft },
    ledger: health.loadLedger(LEDGER_PATH, now),
    quarantine: health.loadQuarantine(QUARANTINE_PATH, now),
    gate: new probe.HostGate({ maxPerHost: opts.perHost, circuitMinProbes: 12 }),
  };

  const results = { sports: null, direct: null, iptvgo: null };
  let fatal = null;
  try {
    if (opts.only.includes('sports')) results.sports = await buildSportsSeed(ctx);
    if (opts.only.includes('direct')) results.direct = await processDirectSeeds(ctx);
    if (opts.only.includes('iptvgo')) results.iptvgo = await processIptvgoSeeds(ctx);

    // Lo que ya no está en ninguna semilla no debe envejecer en el libro mayor:
    // se olvida tras `forgetAfterDays` sin verse. Los descartados hace poco
    // conservan su historial (si la URL vuelve a una semilla, se reevalúa).
    const live = new Set();
    for (const path of [...DIRECT_SEEDS.map((s) => s.path), IPTVGO_UNV_PATH, IPTVGO_MEGA_PATH, SPORTS_SEED_PATH]) {
      for (const item of readJsonSafe(path)) live.add(item.url);
    }
    health.pruneLedger(ctx.ledger, live, { now, forgetAfterDays: ctx.policy.forgetAfterDays });
    if (!opts.dryRun) {
      health.saveLedger(LEDGER_PATH, ctx.ledger, now);
      health.saveQuarantine(QUARANTINE_PATH, ctx.quarantine, now);
    }
  } catch (err) {
    fatal = err;
  }

  const report = buildReport(ctx, results);
  fs.mkdirSync('.probe', { recursive: true });
  fs.writeFileSync(OUT_MD, report.markdown);
  fs.writeFileSync(OUT_JSON, `${JSON.stringify(report.json, null, 1)}\n`);
  process.stdout.write(report.markdown);

  if (report.warnings.length && process.env.GITHUB_ACTIONS === 'true') {
    for (const w of report.warnings) console.log(`::warning::${w}`);
  }
  if (fatal) {
    console.error(`ERROR: ${fatal?.stack || fatal?.message || fatal}`);
    process.exitCode = 1;
  }
})();
