#!/usr/bin/env node
'use strict';

/**
 * Regenera la lista M3U canónica a partir de las mismas semillas que usa el
 * addon. La validación y las guardas evitan publicar una lista truncada o una
 * reducción masiva causada por una semilla defectuosa.
 *
 *   node scripts/m3u-export.mjs                 # valida y escribe atómicamente
 *   node scripts/m3u-export.mjs --dry-run       # muestra el cambio sin escribir
 *   node scripts/m3u-export.mjs --check         # falla si el archivo está obsoleto
 *   node scripts/m3u-export.mjs --allow-large-change  # cambios de gran tamaño intencionales
 */

import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
const require = createRequire(import.meta.url);
const fs = require('node:fs');
const path = require('node:path');
const { writeFileAtomicSync } = require('../lib/atomicFile');
const {
  countM3uEntries,
  normalizeGeneratedM3u,
  validateGeneratedM3u,
  guardM3uChange,
} = require('../lib/channelRegenerator');
const { buildM3U, playlistChannels } = require('../lib/livePlaylist');

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const DEFAULT_OUT = path.join(ROOT, 'listas', 'ramdonlatam-tv.m3u');

function parseArgs(argv) {
  const opts = {
    check: false,
    dryRun: false,
    allowLargeChange: false,
    output: DEFAULT_OUT,
    maxDropPct: process.env.CHANNELS_M3U_MAX_DROP_PCT === undefined
      ? 50 : Number(process.env.CHANNELS_M3U_MAX_DROP_PCT),
    maxGrowthFactor: process.env.CHANNELS_M3U_MAX_GROWTH_FACTOR === undefined
      ? 4 : Number(process.env.CHANNELS_M3U_MAX_GROWTH_FACTOR),
    help: false,
  };
  for (let i = 0; i < argv.length; i++) {
    const raw = argv[i];
    if (!raw.startsWith('--')) throw new Error(`argumento desconocido: ${raw}`);
    const eq = raw.indexOf('=');
    const flag = eq < 0 ? raw.slice(2) : raw.slice(2, eq);
    let value = eq < 0 ? undefined : raw.slice(eq + 1);
    const readValue = () => {
      if (value !== undefined) return value;
      if (i + 1 >= argv.length || argv[i + 1].startsWith('--')) {
        throw new Error(`--${flag} requiere un valor`);
      }
      value = argv[++i];
      return value;
    };
    switch (flag) {
      case 'check': opts.check = true; break;
      case 'dry-run': opts.dryRun = true; break;
      case 'allow-large-change': opts.allowLargeChange = true; break;
      case 'output': opts.output = readValue(); break;
      case 'max-drop-pct': opts.maxDropPct = Number(readValue()); break;
      case 'max-growth-factor': opts.maxGrowthFactor = Number(readValue()); break;
      case 'help': case 'h': opts.help = true; break;
      default: throw new Error(`argumento desconocido: ${raw}`);
    }
  }
  if (!Number.isFinite(opts.maxDropPct) || opts.maxDropPct < 0 || opts.maxDropPct > 100) {
    throw new Error('--max-drop-pct debe estar entre 0 y 100');
  }
  if (!(opts.maxGrowthFactor > 0) || Number.isNaN(opts.maxGrowthFactor)) {
    throw new Error('--max-growth-factor debe ser mayor que 0');
  }
  if (opts.check && opts.dryRun) throw new Error('--check y --dry-run son modos excluyentes');
  opts.output = path.resolve(ROOT, opts.output);
  return opts;
}

function usage() {
  console.log(`Uso: node scripts/m3u-export.mjs [opciones]

  --check                   comprueba que la M3U existente coincide con las semillas
  --dry-run                 muestra el resultado sin escribir
  --output=RUTA             ruta destino (por defecto listas/ramdonlatam-tv.m3u)
  --max-drop-pct=N           máximo de reducción permitida frente a la M3U actual (50)
  --max-growth-factor=N      máximo de crecimiento frente a la M3U actual (4)
  --allow-large-change       omite las guardas de cambio masivo
  --help                     muestra esta ayuda

Variables: CHANNELS_M3U_MAX_DROP_PCT y CHANNELS_M3U_MAX_GROWTH_FACTOR.`);
}

function main(argv) {
  const opts = parseArgs(argv);
  if (opts.help) { usage(); return; }

  const channels = playlistChannels();
  const { m3u, entries } = buildM3U(channels, { generatedAt: new Date().toISOString() });
  const totals = validateGeneratedM3u(channels, m3u, entries);
  const outputPath = opts.output;
  const exists = fs.existsSync(outputPath);
  const previous = exists ? fs.readFileSync(outputPath, 'utf8') : '';
  const previousEntries = countM3uEntries(previous);
  const same = exists && normalizeGeneratedM3u(previous) === normalizeGeneratedM3u(m3u);
  const change = guardM3uChange(previous, entries, {
    maxDropPct: opts.maxDropPct,
    maxGrowthFactor: opts.maxGrowthFactor,
    allowLargeChange: opts.allowLargeChange,
  });

  const unverified = channels.filter((channel) => channel.unverified).length;
  const header = `canales: ${totals.channels} · señales M3U: ${totals.entries} (${unverified} canales sin verificar)`;

  if (opts.check) {
    if (same) {
      console.log(`M3U actualizada y válida · ${header}`);
      return;
    }
    console.error(`M3U desactualizada o inexistente: ${path.relative(ROOT, outputPath)} · ${header}`);
    process.exitCode = 1;
    return;
  }

  if (same) {
    console.log(`M3U sin cambios; se conserva su fecha de generación · ${header}`);
    return;
  }
  if (!change.ok) {
    throw new Error(`regeneración bloqueada para proteger ${path.relative(ROOT, outputPath)}: ${change.reason}. `
      + 'Revisa las semillas o usa --allow-large-change para autorizarlo expresamente.');
  }

  const changeSummary = exists
    ? `${previousEntries} → ${entries} señales`
    : `${entries} señales nuevas`;
  if (opts.dryRun) {
    console.log(`DRY-RUN: se escribiría ${path.relative(ROOT, outputPath)} (${changeSummary}) · ${header}`);
    return;
  }

  writeFileAtomicSync(outputPath, m3u);
  console.log(`M3U escrita en ${path.relative(ROOT, outputPath)} (${changeSummary}) · ${header}`);
}

try {
  main(process.argv.slice(2));
} catch (err) {
  console.error(`ERROR: ${err.message}`);
  process.exitCode = 1;
}
