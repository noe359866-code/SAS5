#!/usr/bin/env node
/**
 * Añade y verifica canales en vivo (uno a uno o importando una lista M3U local
 * o remota) sin sobrescribir la semilla existente ni saltarse filtros.
 *
 * Ejemplos:
 *   npm run channels:add -- --name="Canal 10" --url="https://host/live.m3u8" --category="nicaragua"
 *   npm run channels:add -- --m3u=mi-lista.m3u --default-category=nicaragua --export
 *   npm run channels:add -- --m3u=https://ejemplo.com/latam.m3u --seed=direct --dry-run
 *
 * Opciones:
 *   --name=<texto>            Nombre del canal (alta individual)
 *   --url=<http(s)://...>     URL del stream (alta individual)
 *   --m3u=<ruta|url>          Lista M3U/M3U8 local o remota (alta por lotes)
 *   --seed=<alias|ruta.json>  direct (defecto), tvclub, ent, unverified o ruta JSON
 *   --category=<slug>         Categoría para semillas direct/unverified (p. ej. nicaragua, cine)
 *   --default-category=<slug> Categoría de respaldo al importar M3U
 *   --country=<texto>         País para semillas tvclub/ent (p. ej. Nicaragua, México)
 *   --default-country=<texto> País de respaldo al importar M3U (defecto: Latinoamérica)
 *   --topic=<slug>            Temática para semillas tvclub/ent (p. ej. deportes, cine)
 *   --default-topic=<slug>    Temática de respaldo al importar M3U
 *   --logo=<https://...>      Logo explícito (alta individual)
 *   --ua=<texto>              User-Agent requerido por el origen
 *   --ref=<url>               Referer requerido por el origen
 *   --source=<etiqueta>       Etiqueta de origen (defecto: manual o nombre del M3U)
 *   --verify=chain|playlist|none  Tipo de verificación (defecto: chain; playlist en unverified)
 *   --allow-unknown           Acepta 403/timeout/5xx como `unverified: true`
 *   --allow-mpegts            Acepta flujos HTTP MPEG-TS continuos sin .m3u8
 *   --allow-no-logo           Permite añadir canales sin imagen/logo HTTPS (por defecto se exigen)
 *   --skip-cross-seed         Omite URLs ya presentes en otra semilla distinta
 *   --enrich-logos            Intenta rellenar logos faltantes desde iptv-org/database
 *   --require-add             Falla si no se añade ningún canal nuevo aceptado
 *   --concurrency=N           Concurrencia de sonda (defecto: 16)
 *   --max-per-host=N          Máximo simultáneo por host (defecto: 6)
 *   --timeout-ms=N            Timeout por petición HTTP (defecto: 9000)
 *   --confirm-ms=N            Pausa antes de confirmar `dead` (defecto: 1000)
 *   --slate-min-urls=N        Mínimo de URLs con igual segHash para bloquear placa (defecto: 12)
 *   --slate-check-local       Activa detección de placa también en 127.0.0.1/localhost
 *   --max=N                   Tope de canales nuevos a añadir en esta llamada
 *   --ledger=<ruta>           Libro mayor (defecto: .probe/channels-health.json)
 *   --quarantine=<ruta>       Cuarentena (defecto: .probe/channels-quarantine.json)
 *   --fresh-verdicts=<ruta>   Guarda veredictos `alive` en caché compartida
 *   --export                  Regenera listas/ramdonlatam-tv.m3u tras guardar
 *   --dry-run                 Verifica y muestra el resumen sin escribir ficheros
 *   --json                    Imprime el resumen en JSON en stdout
 */

import { createRequire } from 'node:module';
import { execFileSync } from 'node:child_process';
import path from 'node:path';

const require = createRequire(import.meta.url);
const fs = require('node:fs');
const { writeJsonAtomicSync } = require('../lib/atomicFile');

const { cleanChannelName } = require('../lib/liveChannelNames');
const { badChannelReason } = require('../lib/liveChannelFilter');
const { thematicCategoryOf, COUNTRY_LABELS } = require('../lib/liveTopics');
const { buildLocalLogoIndex, pickLocalLogo } = require('./live-logos.cjs');
const probe = require('../lib/channelProbe');
const health = require('../lib/channelHealth');
const seedUtil = require('../lib/channelSeed');

const SEED_ALIASES = {
  direct: { path: 'lib/data/liveChannelsSeed.json', schema: 'category' },
  tvclub: { path: 'lib/data/liveChannelsTvclubSeed.json', schema: 'topic-country' },
  ent: { path: 'lib/data/liveChannelsEntSeed.json', schema: 'topic-country' },
  unverified: { path: 'lib/data/liveChannelsUnverifiedSeed.json', schema: 'category', unverified: true },
};

const ALL_KNOWN_SEEDS = [
  'lib/data/liveChannelsSportsSeed.json',
  'lib/data/liveChannelsSeed.json',
  'lib/data/liveChannelsTvclubSeed.json',
  'lib/data/liveChannelsEntSeed.json',
  'lib/data/liveChannelsUnverifiedSeed.json',
  'lib/data/liveChannelsMegaSeed.json',
];

const COUNTRY_NAME_BY_SLUG = Object.fromEntries(
  Object.entries(COUNTRY_LABELS || {}).map(([slug, label]) => [seedUtil.slugOf(slug), label]),
);
const COUNTRY_SLUG_BY_NAME = Object.fromEntries(
  Object.entries(COUNTRY_LABELS || {}).map(([slug, label]) => [seedUtil.slugOf(label), slug]),
);

function hasFlag(argv, name) {
  return argv.includes(`--${name}`) || argv.includes(`--${name}=true`);
}

function intArg(argv, name, fallback, min = 0) {
  const raw = seedUtil.readCliArg(argv, name);
  if (raw === null) return fallback;
  const n = Number(raw);
  return Number.isFinite(n) ? Math.max(min, Math.floor(n)) : fallback;
}

function printHelp() {
  console.log(`Uso:
  node scripts/channels-add.mjs --name="Canal" --url="https://host/live.m3u8" [--category=nicaragua]
  node scripts/channels-add.mjs --m3u=lista.m3u [--default-category=nicaragua] [--seed=direct] [--export]

Opciones principales:
  --seed=direct|tvclub|ent|unverified|<ruta.json>
  --verify=chain|playlist|none     (defecto: chain; playlist en unverified)
  --allow-unknown                  acepta 403/timeout/5xx como unverified: true
  --allow-mpegts                   acepta flujos HTTP MPEG-TS continuos
  --allow-no-logo                  permite añadir canales sin logo HTTPS válido
  --skip-cross-seed                omite URLs ya presentes en otra semilla
  --enrich-logos                   rellena logos desde iptv-org/database
  --require-add                    falla si no se añade ningún canal nuevo aceptado
  --export                         regenera listas/ramdonlatam-tv.m3u
  --dry-run                        no escribe cambios
  --json                           imprime resumen estructurado en JSON`);
}

function readJsonArray(filePath) {
  return seedUtil.readJsonArrayFile(filePath);
}

function resolveTarget(seedArg) {
  const key = String(seedArg || 'direct').trim();
  if (SEED_ALIASES[key]) return { ...SEED_ALIASES[key], alias: key };
  const existing = readJsonArray(key);
  const sample = existing[0] || {};
  const schema = sample.topic && sample.country && !sample.category ? 'topic-country' : 'category';
  const unverified = /Unverified|Mega/.test(key);
  return { path: key, schema, unverified, alias: path.basename(key) };
}

function inferCategory(entry, { explicitCategory, defaultCategory, country }) {
  if (explicitCategory) return seedUtil.slugOf(explicitCategory);
  const groupSlug = seedUtil.slugOf(entry.group || '');
  if (COUNTRY_NAME_BY_SLUG[groupSlug]) return COUNTRY_SLUG_BY_NAME[seedUtil.slugOf(COUNTRY_NAME_BY_SLUG[groupSlug])] || groupSlug;
  if (COUNTRY_SLUG_BY_NAME[groupSlug]) return COUNTRY_SLUG_BY_NAME[groupSlug];
  if (country) {
    const cSlug = COUNTRY_SLUG_BY_NAME[seedUtil.slugOf(country)];
    if (cSlug) return cSlug;
  }
  const thematic = thematicCategoryOf(entry.name, entry.group || '');
  if (thematic && thematic !== 'entretenimiento') return thematic;
  if (defaultCategory) return seedUtil.slugOf(defaultCategory);
  return thematic || 'entretenimiento';
}

function inferCountry(entry, { explicitCountry, defaultCountry, category }) {
  if (explicitCountry) return explicitCountry;
  const groupSlug = seedUtil.slugOf(entry.group || '');
  if (COUNTRY_NAME_BY_SLUG[groupSlug]) return COUNTRY_NAME_BY_SLUG[groupSlug];
  if (category && COUNTRY_NAME_BY_SLUG[seedUtil.slugOf(category)]) {
    return COUNTRY_NAME_BY_SLUG[seedUtil.slugOf(category)];
  }
  return defaultCountry || 'Latinoamérica';
}

function inferTopic(entry, { explicitTopic, defaultTopic }) {
  if (explicitTopic) return seedUtil.slugOf(explicitTopic);
  const thematic = thematicCategoryOf(entry.name, entry.group || '');
  return thematic || (defaultTopic ? seedUtil.slugOf(defaultTopic) : 'entretenimiento');
}

async function loadM3uText(spec, timeoutMs) {
  if (/^https?:\/\//i.test(spec)) {
    const res = await fetch(spec, {
      redirect: 'follow',
      headers: { 'User-Agent': probe.GENERIC_UA, Accept: '*/*' },
      signal: AbortSignal.timeout(Math.max(timeoutMs, 15000)),
    });
    if (!res.ok) throw new Error(`HTTP ${res.status} al descargar ${probe.redactUrl(spec)}`);
    return res.text();
  }
  if (!fs.existsSync(spec)) throw new Error(`No existe el fichero M3U: ${spec}`);
  return fs.readFileSync(spec, 'utf8');
}

function looksLikeBarePlayUrl(rawUrl) {
  try {
    const u = new URL(rawUrl);
    return /\/play\/[a-z0-9_-]+$/i.test(u.pathname) && !u.search;
  } catch {
    return false;
  }
}

function formatEntry(cand, verdict, target, opts) {
  const baseName = cand.cleanName || cand.name;
  const slug = seedUtil.slugOf(baseName);
  const logo = seedUtil.sanitizeLogo(cand.logo || '', { httpsOnly: true });
  const ua = verdict?.uaUsed || cand.ua || '';
  const ref = verdict?.refUsed || cand.ref || '';
  const finalUrl = cand.resolvedUrl || cand.url;

  if (target.schema === 'topic-country') {
    const out = {
      name: baseName,
      slug,
      topic: cand.topic,
      country: cand.country,
      logo,
      url: finalUrl,
    };
    if (ua) out.ua = ua;
    if (ref) out.ref = ref;
    if (verdict && verdict.verdict !== 'alive') out.unverified = true;
    return out;
  }

  const out = {
    category: cand.category,
    slug,
    name: baseName,
    logo,
    url: finalUrl,
  };
  if (ua) out.ua = ua;
  if (ref) out.ref = ref;
  if (opts.source) out.source = opts.source;
  if (target.unverified) {
    out.unverified = true;
    if (verdict?.verdict === 'alive') out.playlistOk = true;
  } else if (verdict && verdict.verdict !== 'alive') {
    out.unverified = true;
  }
  return out;
}

async function main() {
  const argv = process.argv.slice(2);
  if (!argv.length || hasFlag(argv, 'help') || argv.includes('-h')) {
    printHelp();
    process.exit(0);
  }

  const singleName = seedUtil.readCliArg(argv, 'name');
  const singleUrl = seedUtil.readCliArg(argv, 'url');
  const m3uSpec = seedUtil.readCliArg(argv, 'm3u');
  if (!m3uSpec && !(singleName && singleUrl)) {
    console.error('Indica --m3u=<ruta|url> o bien --name="…" y --url="https://…". Usa --help para ver opciones.');
    process.exit(2);
  }

  const target = resolveTarget(seedUtil.readCliArg(argv, 'seed', 'direct'));
  const verifyMode = String(
    seedUtil.readCliArg(argv, 'verify', target.unverified ? 'playlist' : 'chain'),
  ).toLowerCase();
  if (!['chain', 'playlist', 'none'].includes(verifyMode)) {
    console.error(`--verify inválido: ${verifyMode} (usa chain, playlist o none)`);
    process.exit(2);
  }

  const explicitCategory = seedUtil.readCliArg(argv, 'category', '');
  const defaultCategory = seedUtil.readCliArg(argv, 'default-category', '');
  const explicitCountry = seedUtil.readCliArg(argv, 'country', '');
  const defaultCountry = seedUtil.readCliArg(argv, 'default-country', 'Latinoamérica');
  const explicitTopic = seedUtil.readCliArg(argv, 'topic', '');
  const defaultTopic = seedUtil.readCliArg(argv, 'default-topic', '');
  const sourceLabel = seedUtil.readCliArg(
    argv,
    'source',
    m3uSpec ? path.basename(m3uSpec.split('?')[0]).replace(/\.m3u8?$/i, '') || 'm3u-import' : 'manual',
  );
  const allowUnknown = hasFlag(argv, 'allow-unknown');
  const allowMpegTs = hasFlag(argv, 'allow-mpegts');
  const allowNoLogo = hasFlag(argv, 'allow-no-logo');
  const skipCrossSeed = hasFlag(argv, 'skip-cross-seed');
  const enrichLogos = hasFlag(argv, 'enrich-logos');
  const requireAdd = hasFlag(argv, 'require-add');
  const doExport = hasFlag(argv, 'export');
  const dryRun = hasFlag(argv, 'dry-run');
  const jsonOut = hasFlag(argv, 'json');
  const concurrency = intArg(argv, 'concurrency', 16, 1);
  const maxPerHost = intArg(argv, 'max-per-host', 6, 1);
  const timeoutMs = intArg(argv, 'timeout-ms', 9000, 500);
  const confirmMs = intArg(argv, 'confirm-ms', 1000, 0);
  const maxAdd = intArg(argv, 'max', 0, 0);
  const slateMinUrls = intArg(argv, 'slate-min-urls', 12, 2);
  const slateIncludeLocal = hasFlag(argv, 'slate-check-local');
  const ledgerPath = seedUtil.readCliArg(argv, 'ledger', '.probe/channels-health.json');
  const quarantinePath = seedUtil.readCliArg(argv, 'quarantine', '.probe/channels-quarantine.json');
  const freshVerdictsPath = seedUtil.readCliArg(argv, 'fresh-verdicts', process.env.FRESH_VERDICTS_PATH || '');

  // 1. Recoger candidatos
  const rawCandidates = [];
  if (singleName && singleUrl) {
    const piped = seedUtil.splitPipeHeaders(singleUrl);
    rawCandidates.push({
      name: singleName.trim(),
      rawName: singleName.trim(),
      url: seedUtil.cleanStreamUrl(piped.url),
      logo: seedUtil.sanitizeLogo(seedUtil.readCliArg(argv, 'logo', ''), { httpsOnly: true }),
      group: '',
      ua: seedUtil.readCliArg(argv, 'ua', '') || piped.ua || '',
      ref: seedUtil.readCliArg(argv, 'ref', '') || piped.ref || '',
    });
  }
  if (m3uSpec) {
    const text = await loadM3uText(m3uSpec, timeoutMs);
    rawCandidates.push(...seedUtil.parseM3U(text, { source: sourceLabel, httpsLogoOnly: true }));
  }

  // 2. Índices de duplicados y logos HTTPS locales (semilla destino + resto de semillas conocidas)
  const existing = readJsonArray(target.path);
  const targetKeys = new Set(existing.map((e) => seedUtil.streamUrlKey(e.url)).filter(Boolean));
  const otherKeys = new Map();
  const extraLogoSeeds = [existing];
  const absTarget = path.resolve(target.path);
  for (const sPath of ALL_KNOWN_SEEDS) {
    if (path.resolve(sPath) === absTarget || !fs.existsSync(sPath)) continue;
    const rows = readJsonArray(sPath);
    extraLogoSeeds.push(rows);
    for (const item of rows) {
      const k = seedUtil.streamUrlKey(item.url);
      if (k && !otherKeys.has(k)) otherKeys.set(k, sPath);
    }
  }
  const localLogoIdx = buildLocalLogoIndex(extraLogoSeeds);

  // 3. Limpieza, filtros estáticos y deduplicación previa
  const rejectedStatic = [];
  const rejectedNoLogo = [];
  const duplicates = [];
  const crossSeedHits = [];
  const toProbe = [];
  const seenBatch = new Set();
  let localLogosFilled = 0;

  for (const raw of rawCandidates) {
    const url = seedUtil.cleanStreamUrl(raw.url);
    if (!/^https?:\/\//i.test(url)) {
      rejectedStatic.push({ name: raw.name, url, reason: 'url-invalida' });
      continue;
    }
    if (seedUtil.isNonStreamPageUrl(url)) {
      rejectedStatic.push({ name: raw.name, url, reason: 'pagina-web' });
      continue;
    }
    const key = seedUtil.streamUrlKey(url);
    if (seenBatch.has(key) || targetKeys.has(key)) {
      duplicates.push({ name: raw.name, url, where: targetKeys.has(key) ? target.path : 'lote' });
      continue;
    }
    if (otherKeys.has(key)) {
      crossSeedHits.push({ name: raw.name, url, seed: otherKeys.get(key) });
      if (skipCrossSeed) continue;
    }
    const category = inferCategory(raw, { explicitCategory, defaultCategory, country: explicitCountry });
    const country = inferCountry(raw, { explicitCountry, defaultCountry, category });
    const topic = inferTopic(raw, { explicitTopic, defaultTopic });
    const cleanName = cleanChannelName(raw.name, target.schema === 'topic-country' ? country : category) || raw.name;
    let logo = seedUtil.sanitizeLogo(raw.logo || '', { httpsOnly: true });
    if (!logo) {
      const localMatch = pickLocalLogo(localLogoIdx, cleanName) || pickLocalLogo(localLogoIdx, raw.name);
      if (localMatch) {
        logo = localMatch;
        localLogosFilled += 1;
      }
    }
    const checkLogoNow = !allowNoLogo && !enrichLogos;
    const bad = badChannelReason({
      name: cleanName,
      rawName: raw.rawName || raw.name,
      category: target.schema === 'topic-country' ? topic : category,
      url,
      logo,
      unverified: Boolean(target.unverified),
      requireLogo: checkLogoNow,
    });
    if (bad) {
      if (bad === 'sin-imagen') rejectedNoLogo.push({ name: cleanName, url, reason: bad });
      else rejectedStatic.push({ name: raw.name, url, reason: bad });
      continue;
    }
    seenBatch.add(key);
    toProbe.push({ ...raw, url, key, logo, cleanName, category, country, topic });
  }

  // 4. Verificación en vivo
  const verdicts = new Map();
  const resolvedUrls = new Map();
  if (verifyMode !== 'none' && toProbe.length) {
    const gate = new probe.HostGate({ maxPerHost, circuitMinProbes: 12 });
    await probe.mapLimit(toProbe, concurrency, async (cand) => {
      const res = await gate.run(cand.url, async () => {
        if (verifyMode === 'playlist') {
          return probe.verifyPlaylist(cand.url, {
            ua: cand.ua, ref: cand.ref, timeoutMs, confirmDelayMs: Math.min(confirmMs, 500), confirm: confirmMs > 0,
          });
        }
        const direct = await probe.verifyHlsChain(cand.url, {
          ua: cand.ua, ref: cand.ref, timeoutMs, confirmDelayMs: confirmMs, allowDirectTs: allowMpegTs,
        });
        if (direct.verdict === 'alive' || !looksLikeBarePlayUrl(cand.url)) return direct;
        // Servidores Astra/Flussonic con /play/<id>: intentar el manifiesto HLS explícito.
        const hlsUrl = `${cand.url}/index.m3u8`;
        const viaHls = await probe.verifyHlsChain(hlsUrl, {
          ua: cand.ua, ref: cand.ref, timeoutMs, confirmDelayMs: 0,
        });
        if (viaHls.verdict === 'alive') {
          resolvedUrls.set(cand.url, hlsUrl);
          return viaHls;
        }
        return direct;
      });
      verdicts.set(cand.url, res);
    });
  }

  // 5. Detección de placas/bucles wildcard en los nuevos veredictos `alive`
  const slateHosts = verifyMode === 'chain'
    ? health.detectSlateHosts(verdicts, {
      minUrls: slateMinUrls,
      includeLoopback: slateIncludeLocal,
    })
    : new Map();
  if (slateHosts.size) {
    for (const [url, res] of verdicts) {
      if (res?.verdict === 'alive' && slateHosts.has(probe.hostOf(url))) {
        verdicts.set(url, {
          ...res,
          verdict: 'unknown',
          reason: 'host-bucle-placeholder',
        });
      }
    }
  }

  // 6. Selección de entradas aceptadas
  const accepted = [];
  const rejectedDead = [];
  const rejectedUnknown = [];
  const freshAlive = new Map();

  for (const cand of toProbe) {
    if (maxAdd > 0 && !enrichLogos && accepted.length >= maxAdd) break;
    const rUrl = resolvedUrls.get(cand.url) || cand.url;
    if (rUrl !== cand.url && targetKeys.has(seedUtil.streamUrlKey(rUrl))) {
      duplicates.push({ name: cand.cleanName, url: rUrl, where: target.path });
      continue;
    }
    const candFinal = { ...cand, resolvedUrl: rUrl };
    if (verifyMode === 'none') {
      accepted.push(formatEntry(candFinal, null, target, { source: sourceLabel }));
      continue;
    }
    const res = verdicts.get(cand.url);
    if (res?.verdict === 'alive') {
      accepted.push(formatEntry(candFinal, res, target, { source: sourceLabel }));
      if (verifyMode === 'chain') freshAlive.set(rUrl, res);
    } else if (res?.verdict === 'unknown' && allowUnknown && res.reason !== 'host-bucle-placeholder') {
      accepted.push(formatEntry(candFinal, res, target, { source: sourceLabel }));
    } else if (res?.verdict === 'dead') {
      rejectedDead.push({ name: cand.cleanName, url: cand.url, reason: res.reason, status: res.status });
    } else {
      rejectedUnknown.push({ name: cand.cleanName, url: cand.url, reason: res?.reason || 'unknown', status: res?.status || 0 });
    }
  }

  // 7. Enriquecimiento opcional de logos (iptv-org) y descarte final sin imagen HTTPS
  let logosAdded = localLogosFilled;
  if (enrichLogos && accepted.some((e) => !e.logo)) {
    try {
      const { enrichSeedWithLogos } = require('./live-logos.cjs');
      const beforeLogos = accepted.filter((e) => e.logo).length;
      const afterLogos = await enrichSeedWithLogos(accepted, existing, null, { extraSeeds: extraLogoSeeds });
      logosAdded += Math.max(0, afterLogos - beforeLogos);
    } catch (err) {
      if (!jsonOut) console.warn(`⚠ No se pudieron enriquecer logos: ${err.message}`);
    }
  }
  const finalAccepted = [];
  for (const entry of accepted) {
    entry.logo = seedUtil.sanitizeLogo(entry.logo || '', { httpsOnly: true });
    if (!allowNoLogo && !entry.logo) {
      rejectedNoLogo.push({ name: entry.name, url: entry.url, reason: 'sin-imagen' });
      freshAlive.delete(entry.url);
      continue;
    }
    if (maxAdd > 0 && finalAccepted.length >= maxAdd) break;
    finalAccepted.push(entry);
  }

  // 8. Fusión incremental + limpieza de cuarentena/strikes para reactivados
  const quarantinedUrls = seedUtil.loadQuarantineUrlSet(quarantinePath);
  const mergeRes = seedUtil.mergeSeedEntries(existing, finalAccepted, {
    preserveMissing: true,
    preservePlaylistOk: true,
    preferIncoming: true,
    quarantinedUrls,
    allowRevive: verifyMode === 'chain',
  });

  let revivedHealth = { clearedQuarantine: 0, clearedLedger: 0 };
  if (!dryRun && mergeRes.added > 0) {
    writeJsonAtomicSync(target.path, mergeRes.merged);
    if (verifyMode === 'chain') {
      const aliveUrls = finalAccepted.filter((a) => !a.unverified).map((a) => a.url);
      revivedHealth = seedUtil.reviveFromHealth(aliveUrls, { ledgerPath, quarantinePath });
      if (freshVerdictsPath && freshAlive.size) {
        seedUtil.saveFreshVerdicts(freshVerdictsPath, freshAlive, { source: `channels-add:${sourceLabel}` });
      }
    }
    if (doExport) {
      execFileSync(process.execPath, ['scripts/m3u-export.mjs'], { stdio: jsonOut ? 'pipe' : 'inherit' });
    }
  }

  const summary = {
    dryRun,
    seed: target.path,
    verify: verifyMode,
    input: rawCandidates.length,
    probed: verifyMode === 'none' ? 0 : toProbe.length,
    before: existing.length,
    after: dryRun ? existing.length + mergeRes.added : (mergeRes.added > 0 ? mergeRes.merged.length : existing.length),
    added: mergeRes.added,
    skippedQuarantined: mergeRes.skippedQuarantined,
    duplicates: duplicates.length,
    crossSeedHits: crossSeedHits.length,
    rejectedStatic: rejectedStatic.length,
    rejectedNoLogo: rejectedNoLogo.length,
    rejectedDead: rejectedDead.length,
    rejectedUnknown: rejectedUnknown.length,
    slateHosts: [...slateHosts.entries()].map(([host, info]) => ({ host, ...info })),
    logosAdded,
    revivedQuarantine: revivedHealth.clearedQuarantine,
    revivedLedger: revivedHealth.clearedLedger,
    addedItems: finalAccepted.slice(0, 50).map((e) => ({ name: e.name, url: probe.redactUrl(e.url), category: e.category || e.topic, logo: e.logo })),
  };

  const noNewChannels = requireAdd && summary.added === 0;
  if (noNewChannels) {
    console.error('ERROR: --require-add está activo, pero no se añadió ningún canal nuevo aceptado '
      + `(entrada: ${summary.input}; duplicados: ${summary.duplicates}; filtro estático: ${summary.rejectedStatic}; `
      + `sin logo HTTPS: ${summary.rejectedNoLogo}; muertos: ${summary.rejectedDead}; `
      + `sin veredicto: ${summary.rejectedUnknown}; cuarentena: ${summary.skippedQuarantined}).`);
  }

  if (jsonOut) {
    console.log(JSON.stringify(summary, null, 2));
    if (noNewChannels) process.exitCode = 1;
    return;
  }

  console.log(`${dryRun ? '[DRY-RUN] ' : ''}Semilla: ${target.path} (${summary.before} → ${summary.after}, +${summary.added} nuevos)`);
  console.log(`  Entrada: ${summary.input} · sondeados: ${summary.probed} · duplicados: ${summary.duplicates} · filtro estático: ${summary.rejectedStatic} · sin imagen HTTPS: ${summary.rejectedNoLogo}`);
  if (verifyMode !== 'none') {
    console.log(`  Descartados por sonda: ${summary.rejectedDead} muertos · ${summary.rejectedUnknown} sin veredicto`);
  }
  if (summary.skippedQuarantined) {
    console.log(`  Omitidos por estar en cuarentena: ${summary.skippedQuarantined}`);
  }
  if (summary.crossSeedHits) {
    console.log(`  Aviso: ${summary.crossSeedHits} URL(s) ya existían en otra semilla${skipCrossSeed ? ' (omitidas)' : ''}.`);
  }
  if (summary.slateHosts.length) {
    for (const s of summary.slateHosts) {
      console.warn(`  ⚠ Host con placa/bucle wildcard bloqueado: ${s.host} (${s.topCount}/${s.alive} con segHash ${s.segHash})`);
    }
  }
  if (revivedHealth.clearedQuarantine || revivedHealth.clearedLedger) {
    console.log(`  Reactivados: ${revivedHealth.clearedQuarantine} sacados de cuarentena · ${revivedHealth.clearedLedger} strikes limpiados`);
  }
  if (logosAdded) console.log(`  Logos HTTPS completados: ${logosAdded}`);
  for (const item of finalAccepted.slice(0, 20)) {
    console.log(`  + ${item.name} (${item.category || `${item.country}/${item.topic}`}) · ${probe.redactUrl(item.url)}${item.unverified ? ' [sin verificar]' : ''}`);
  }
  if (finalAccepted.length > 20) console.log(`  … y ${finalAccepted.length - 20} más`);
  if (!dryRun && mergeRes.added > 0 && !doExport) {
    console.log('Recuerda regenerar la lista M3U si procede: npm run m3u:export');
  }
  if (noNewChannels) process.exitCode = 1;
}

main().catch((err) => {
  console.error(err?.message || err);
  process.exit(1);
});
