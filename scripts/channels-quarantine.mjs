#!/usr/bin/env node
/**
 * Cuarentena de canales: lo que el verificador descartó, con su motivo y su
 * entrada original, para poder revisarlo y devolverlo a su semilla.
 *
 * El verificador (`scripts/channels-prune-probe.mjs`) nunca borra sin dejar
 * rastro: cada canal descartado por muerte confirmada va a
 * `.probe/channels-quarantine.json`. Este script la gestiona.
 *
 *   node scripts/channels-quarantine.mjs list
 *   node scripts/channels-quarantine.mjs list --seed=lib/data/liveChannelsSeed.json
 *   node scripts/channels-quarantine.mjs restore --seed=lib/data/liveChannelsTvclubSeed.json
 *   node scripts/channels-quarantine.mjs restore --url='http://host/live/a.m3u8'
 *   node scripts/channels-quarantine.mjs restore --all --dry-run
 *   node scripts/channels-quarantine.mjs purge --older-than-days=60
 *
 * `restore` reinserta la entrada original en su semilla (si la URL no está ya
 * y si no vuelve a caer en un filtro estático) y borra su historial de strikes
 * para que la próxima auditoría lo juzgue desde cero. `--dry-run` no escribe.
 */

import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const fs = require('node:fs');
const { writeJsonAtomicSync } = require('../lib/atomicFile');

const { cleanChannelName } = require('../lib/liveChannelNames');
const { badChannelReason } = require('../lib/liveChannelFilter');
const { redactUrl } = require('../lib/channelProbe');
const { readCliArg } = require('../lib/channelSeed');
const health = require('../lib/channelHealth');

const DEFAULT_QUARANTINE_PATH = '.probe/channels-quarantine.json';
const DEFAULT_LEDGER_PATH = '.probe/channels-health.json';

function hasFlag(argv, name) {
  return argv.includes(`--${name}`) || argv.some((a) => a.startsWith(`--${name}=true`));
}

function findCommand(argv) {
  const valueFlags = new Set(['--seed', '--url', '--reason', '--older-than-days', '--quarantine', '--ledger']);
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (valueFlags.has(a)) { i += 1; continue; }
    if (a.startsWith('--')) continue;
    return a;
  }
  return 'list';
}

function readJsonSafe(filePath) {
  let text;
  try {
    text = fs.readFileSync(filePath, 'utf8');
  } catch (err) {
    if (err.code === 'ENOENT') return [];
    throw new Error(`No se pudo leer la semilla ${filePath}: ${err.message}`);
  }
  let parsed;
  try {
    parsed = JSON.parse(text);
  } catch (err) {
    throw new Error(`Semilla JSON inválida en ${filePath}: ${err.message}`);
  }
  if (!Array.isArray(parsed)) throw new Error(`Semilla inválida en ${filePath}: se esperaba un arreglo JSON.`);
  return parsed;
}

/** Las semillas de iptvgo.cc se filtran con las reglas de «sin verificar». */
const isIptvgoSeed = (seedPath) => /Unverified|Mega/.test(String(seedPath || ''));

function staticReasonOf(item, seedPath) {
  const clean = cleanChannelName(item.name, item.country || item.category);
  return badChannelReason({
    name: clean,
    rawName: item.name,
    category: item.category,
    url: item.url,
    unverified: isIptvgoSeed(seedPath),
  });
}

function list(quarantine, { seed, reason }) {
  const reasonNeedle = reason ? String(reason).toLowerCase() : null;
  const items = quarantine.items.filter((q) => (
    (!seed || q.seed === seed)
    && (!reasonNeedle || String(q.reason || '').toLowerCase().includes(reasonNeedle))
  ));
  if (!items.length) {
    console.log('La cuarentena está vacía.');
    return;
  }
  const bySeed = new Map();
  for (const item of items) bySeed.set(item.seed, (bySeed.get(item.seed) || 0) + 1);
  console.log(`${items.length} entradas en cuarentena:`);
  for (const [seedPath, count] of bySeed) console.log(`  ${seedPath}: ${count}`);
  console.log('');
  for (const item of items.slice(0, 200)) {
    console.log(`- ${item.at} · ${item.seed}`);
    console.log(`  ${item.name || '(sin nombre)'} · ${redactUrl(item.url)}`);
    console.log(`  motivo: ${item.reason} (${item.kind}${item.status ? ` · HTTP ${item.status}` : ''}) · strikes: ${item.strikes}`);
  }
  if (items.length > 200) console.log(`… y ${items.length - 200} más`);
}

function restore(quarantine, ledger, { seed, url, reason, all, dryRun, quarantinePath, ledgerPath }) {
  const filter = {
    seed: all ? null : seed,
    url: all ? null : url,
    reason: all ? null : reason,
  };
  if (!all && !seed && !url && !reason) {
    console.error('restore necesita --seed=…, --url=…, --reason=… o --all');
    process.exit(2);
  }
  const taken = health.quarantineTake(quarantine, filter);
  if (!taken.length) {
    console.log('No hay nada que restaurar con ese filtro.');
    return;
  }
  const bySeed = new Map();
  for (const item of taken) {
    if (!bySeed.has(item.seed)) bySeed.set(item.seed, []);
    bySeed.get(item.seed).push(item);
  }

  let restored = 0;
  let skipped = 0;
  for (const [seedPath, items] of bySeed) {
    const current = readJsonSafe(seedPath);
    const present = new Set(current.map((entry) => entry.url));
    const additions = [];
    for (const item of items) {
      if (!item.entry || typeof item.entry !== 'object') { skipped += 1; continue; }
      if (present.has(item.url)) { skipped += 1; continue; }
      const staticReason = staticReasonOf(item.entry, seedPath);
      if (staticReason) {
        console.log(`  ✗ ${item.name || item.url}: sigue cayendo en un filtro estático (${staticReason})`);
        skipped += 1;
        continue;
      }
      // Las semillas de iptvgo.cc nunca se marcan como verificadas.
      const entry = isIptvgoSeed(seedPath) ? { ...item.entry, unverified: true } : item.entry;
      additions.push(entry);
      present.add(item.url);
      delete ledger.urls[item.url];
      restored += 1;
      console.log(`  + ${seedPath}: ${item.name || '(sin nombre)'} · ${redactUrl(item.url)}`);
    }
    if (additions.length && !dryRun) {
      writeJsonAtomicSync(seedPath, [...current, ...additions]);
    }
  }

  console.log('');
  console.log(`${dryRun ? 'DRY-RUN: ' : ''}restauradas: ${restored} · omitidas: ${skipped}`);
  if (dryRun) {
    // En seco no se toca ni la cuarentena ni el libro mayor.
    quarantine.items = [...quarantine.items, ...taken];
    return;
  }
  health.saveQuarantine(quarantinePath, quarantine);
  health.saveLedger(ledgerPath, ledger);
  console.log('Sus strikes se han borrado: la próxima auditoría los juzga desde cero.');
  console.log('Si la lista M3U depende de esas semillas, regenérala: node scripts/m3u-export.mjs');
}

function purge(quarantine, { olderThanDays, dryRun, quarantinePath }) {
  const days = Number(olderThanDays);
  if (!Number.isFinite(days) || days < 1) {
    console.error('purge necesita --older-than-days=N (N ≥ 1)');
    process.exit(2);
  }
  const cutoff = Date.now() - days * 86400 * 1000;
  const keep = [];
  let removed = 0;
  for (const item of quarantine.items) {
    const at = Date.parse(item.at || '') || 0;
    if (at && at < cutoff) removed += 1; else keep.push(item);
  }
  console.log(`${dryRun ? 'DRY-RUN: ' : ''}entradas de más de ${days} días: ${removed} (quedan ${keep.length})`);
  if (!dryRun && removed) {
    quarantine.items = keep;
    health.saveQuarantine(quarantinePath, quarantine);
  }
}

const argv = process.argv.slice(2);
const command = findCommand(argv);
const dryRun = hasFlag(argv, 'dry-run');
const quarantinePath = readCliArg(argv, 'quarantine', DEFAULT_QUARANTINE_PATH);
const ledgerPath = readCliArg(argv, 'ledger', DEFAULT_LEDGER_PATH);
const quarantine = health.loadQuarantine(quarantinePath, Date.now(), { strict: true });
const ledger = health.loadLedger(ledgerPath, Date.now(), { strict: true });

switch (command) {
  case 'list':
    list(quarantine, {
      seed: readCliArg(argv, 'seed'),
      reason: readCliArg(argv, 'reason'),
    });
    break;
  case 'restore':
    restore(quarantine, ledger, {
      seed: readCliArg(argv, 'seed'),
      url: readCliArg(argv, 'url'),
      reason: readCliArg(argv, 'reason'),
      all: hasFlag(argv, 'all'),
      dryRun,
      quarantinePath,
      ledgerPath,
    });
    break;
  case 'purge':
    purge(quarantine, {
      olderThanDays: readCliArg(argv, 'older-than-days'),
      dryRun,
      quarantinePath,
    });
    break;
  default:
    console.error(`comando desconocido: ${command} (usa list, restore o purge)`);
    process.exit(2);
}
