#!/usr/bin/env node
/**
 * Semilla SIN VERIFICAR de iptvgo.cc (petición del usuario, 24-11-2026).
 *
 * La sonda 14 midió: playlist abierta sin UA y player_api Xtream activa
 * (33.020 canales con nombre y logo), pero los segmentos devuelven 403 desde
 * IPs de datacenter — el vídeo no se puede verificar desde CI. El usuario
 * decide incluirlo igual, marcado «⚠️ sin verificar».
 *
 * Este script NO verifica streams (esa es la idea): consulta la player_api,
 * se queda con las categorías latinas/españolas, limpia nombres, aplica tope
 * por categoría y escribe `.probe/iptvgo-channels.json` (el workflow lo copia
 * a `lib/data/liveChannelsUnverifiedSeed.json` con guarda del 80 %).
 * Además vuelca TODAS las categorías del panel a `.probe/iptvgo-categories.md`
 * para ajustar el filtro en futuras revisiones.
 *
 * No se imprimen credenciales; las URLs del informe se redactan.
 */

import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const fs = require('node:fs');
const { writeFileAtomicSync, writeJsonAtomicSync } = require('../lib/atomicFile');
const seedUtil = require('../lib/channelSeed');
const health = require('../lib/channelHealth');

const QUARANTINE_PATH = '.probe/channels-quarantine.json';
const SEED_PATH = 'lib/data/liveChannelsUnverifiedSeed.json';

const GENERIC_UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';
const TIMEOUT = 30_000;

// Credencial compartida por el usuario en la URL de ejemplo.
const BASE = 'http://iptvgo.cc';
const AUTH = 'Will1/Will1';
const qs = 'username=Will1&password=Will1';

/** Categorías del panel que entran: Latinoamérica, España, canales de
 *  plataforma («USA | Netflix Series Originals», «USA | HBOMax Original»…),
 *  FAST (Tubi, Samsung TV+, Plex) y la tanda navideña (Xmas) — petición del
 *  usuario, 25-11-2026: «más canales como el canal de Netflix». */
const CATEGORY_INCLUDE = /spain|espa|latino|latam|latin|mexic|argentin|chile|chili|colombia|peru|per[uú]|venezu|ecuador|guatemal|hondura|salvador|nicaragua|costa.?rica|panam|dominic|puerto|bolivia|paraguay|uruguay|caraib|caribbean|cine|pel[ií]cula|novela|deportes?.*(latin|esp|mx)|dwho|netflix|hbomax|hbo max|prime ?video|disney\+|disneyplus|apple ?tv|appletv|hulu|peacock|paramount\+|tubi|samsung ?tv\+?|plex|xmas|hallmark/i;

/** Categoría del panel → etiqueta de país (va como género de la tarjeta). */
const PANEL_COUNTRY = [
  [/espa|spain/i, 'España'], [/mexic/i, 'México'], [/argentin/i, 'Argentina'],
  [/bolivia/i, 'Bolivia'], [/chile|chili/i, 'Chile'], [/colombia/i, 'Colombia'],
  [/costa.?rica/i, 'Costa Rica'], [/dominic/i, 'Rep. Dominicana'],
  [/ecuador/i, 'Ecuador'], [/salvador/i, 'El Salvador'], [/guatemal/i, 'Guatemala'],
  [/hondura/i, 'Honduras'], [/nicaragua/i, 'Nicaragua'], [/paraguay/i, 'Paraguay'],
  [/peru|per[uú]/i, 'Perú'], [/puerto|caraib|caribbean/i, 'Puerto Rico'],
  [/venezu/i, 'Venezuela'], [/panam/i, 'Panamá'], [/uruguay/i, 'Uruguay'],
  [/^usa|\busa\b/i, 'EE. UU.'], [/canada/i, 'Canadá'],
];

/**
 * Tema del addon: la sonda de plataformas («USA | Netflix Series Originals»)
 * y 24/7 se reparten entre cine y entretenimiento; el resto lo decide
 * lib/liveTopics.js por el nombre del canal (regla compartida con el addon).
 */
const PANEL_TOPIC = [
  [/premiere|movies|movie|cinema|hallmark/i, 'cine'],
  [/netflix|hbomax|hbo max|prime ?video|disney\+|apple ?tv|appletv|hulu|peacock|paramount\+|tubi|samsung ?tv|plex|series|original|xmas|24\/7|247/i, 'entretenimiento'],
];

// 150 por categoría (petición del usuario: «más canales», 25-11-2026).
const CAP_PER_CATEGORY = 150;

const out = [];
const say = (line) => { out.push(line); console.log(line); };

const slugOf = (name) => String(name || '')
  .normalize('NFD').replace(/[̀-ͯ]/g, '')
  .toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60);

function readExistingSeed() {
  let text;
  try { text = fs.readFileSync(SEED_PATH, 'utf8'); } catch (err) {
    if (err.code === 'ENOENT') return [];
    throw err;
  }
  let parsed;
  try { parsed = JSON.parse(text); } catch (err) {
    throw new Error(`Semilla existente inválida en ${SEED_PATH}: ${err.message}`);
  }
  if (!Array.isArray(parsed)) throw new Error(`Semilla inválida en ${SEED_PATH}: se esperaba un arreglo JSON.`);
  return parsed;
}

function regenerationMaxDropPct() {
  const raw = process.env.CHANNELS_REGEN_MAX_DISCARD_PCT;
  if (raw === undefined || raw === '') return 50;
  const value = Number(raw);
  if (!Number.isFinite(value) || value < 0 || value > 100) {
    throw new Error('CHANNELS_REGEN_MAX_DISCARD_PCT debe estar entre 0 y 100.');
  }
  return value;
}

// Limpieza compartida con el addon (lib/liveChannelNames.js): letras
// pequeñas del panel, prefijos de sección/país/operador, MAYÚSCULAS fijas.
const { cleanChannelName: cleanName } = require('../lib/liveChannelNames');
const { badChannelReason } = require('../lib/liveChannelFilter');
const { thematicCategoryOf } = require('../lib/liveTopics');
const { enrichSeedWithLogos, enrichSeedFromLocalLogos } = require('./live-logos.cjs');

/** Filas decorativas del panel («===|||-Puerto Rico-|||===», «▂ ▄ ☆ PAÍS ☆ ▄ ▂»). */
const BANNER = /[☆▁▂▄▅▆▇█▀]|={3,}|\|{3,}|-{4,}/;
const isDecoration = (raw) => BANNER.test(String(raw || ''));

async function api(action = '') {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT);
  try {
    const res = await fetch(`${BASE}/player_api.php?${qs}${action}`, {
      headers: { 'User-Agent': GENERIC_UA }, signal: controller.signal,
    });
    const text = await res.text();
    return { status: res.status, json: JSON.parse(text) };
  } finally { clearTimeout(timer); }
}

(async () => {
 try {
  say('# Semilla iptvgo.cc (SIN VERIFICAR, player_api Xtream)');
  say('');
  say(`Fecha: ${new Date().toISOString()}`);
  say('');

  const login = await api('');
  const status = login.json?.user_info?.status || '—';
  say(`login: HTTP ${login.status} · status ${status}`);
  if (String(status).toLowerCase() !== 'active') throw new Error(`login no activo: ${status}`);

  const [cats, streams] = await Promise.all([api('&action=get_live_categories'), api('&action=get_live_streams')]);
  const catName = new Map((Array.isArray(cats.json) ? cats.json : []).map((c) => [String(c.category_id), c.category_name]));
  const all = Array.isArray(streams.json) ? streams.json : [];
  say(`panel: ${all.length} canales · ${catName.size} categorías`);

  // Volcado completo de categorías para revisión humana
  const countByCat = new Map();
  for (const c of all) countByCat.set(String(c.category_id), (countByCat.get(String(c.category_id)) || 0) + 1);
  const dump = ['# Categorías del panel iptvgo.cc (player_api)', '', `Fecha: ${new Date().toISOString()}`, '',
    '| Categoría | Canales | ¿Entra al filtro? |', '|---|---|---|'];
  for (const [id, name] of [...catName.entries()].sort((a, b) => String(a[1]).localeCompare(String(b[1])))) {
    dump.push(`| ${name} | ${countByCat.get(id) || 0} | ${CATEGORY_INCLUDE.test(name) ? 'SÍ' : 'no'} |`);
  }
  fs.mkdirSync('.probe', { recursive: true });
  writeFileAtomicSync('.probe/iptvgo-categories.md', `${dump.join('\n')}\n`);

  // Filtro + mapeo + limpieza
  const picked = [];
  const seen = new Set();
  for (const ch of all) {
    const cat = catName.get(String(ch.category_id)) || '';
    if (!CATEGORY_INCLUDE.test(cat)) continue;
    // País como etiqueta (género), ya no como estante
    let country = '';
    for (const [re, label] of PANEL_COUNTRY) if (re.test(cat)) { country = label; break; }
    // Tema: primero la regla de la categoría del panel (plataformas, Xmas…),
    // luego el clasificador compartido por nombre del canal
    let category = '';
    for (const [re, topic] of PANEL_TOPIC) if (re.test(cat)) { category = topic; break; }
    if (isDecoration(ch.name)) continue;
    const name = cleanName(ch.name, country || category || undefined);
    if (!category) category = thematicCategoryOf(name, cat);
    const url = `${BASE}/live/${AUTH}/${ch.stream_id}.m3u8`;
    if (badChannelReason({
      name,
      rawName: ch.name,
      category: cat,
      url,
      isAdult: ch.is_adult,
      unverified: true,
    })) continue;
    const key = `${category}:${slugOf(name)}`;
    if (seen.has(key)) continue; // un canal por nombre y tema
    seen.add(key);
    picked.push({
      name,
      slug: slugOf(name),
      category,
      country,
      logo: seedUtil.sanitizeLogo(ch.stream_icon || '', { httpsOnly: true }),
      url,
      ua: '',
      ref: '',
      unverified: true,
    });
  }

  const prev = readExistingSeed();
  const extraSeeds = ['liveChannelsSeed.json', 'liveChannelsEntSeed.json', 'liveChannelsMegaSeed.json']
    .map((f) => seedUtil.readJsonArrayFile(`lib/data/${f}`));
  try {
    await enrichSeedWithLogos(picked, prev, null, { extraSeeds });
  } catch {
    enrichSeedFromLocalLogos(picked, [prev, ...extraSeeds]);
  }
  const beforeLogo = picked.length;
  const pickedWithLogo = picked.filter((c) => {
    c.logo = seedUtil.sanitizeLogo(c.logo, { httpsOnly: true });
    return !badChannelReason({
      name: c.name, rawName: c.name, category: c.category, url: c.url, logo: c.logo, unverified: true, requireLogo: true,
    });
  });
  say(`sin imagen HTTPS omitidos: ${beforeLogo - pickedWithLogo.length}`);

  // Tope por categoría, orden alfabético
  const perCat = new Map();
  const seed = [];
  for (const ch of pickedWithLogo.sort((a, b) => a.name.localeCompare(b.name, 'es'))) {
    const n = perCat.get(ch.category) || 0;
    if (n >= CAP_PER_CATEGORY) continue;
    perCat.set(ch.category, n + 1);
    seed.push(ch);
  }

  say('');
  say('## Semilla resultante (sin verificar)');
  say('');
  const byCat = {};
  for (const c of seed) byCat[c.category] = (byCat[c.category] || 0) + 1;
  for (const [cat, n] of Object.entries(byCat).sort((a, b) => b[1] - a[1])) say(`- ${cat}: ${n}`);
  say(`- total: ${seed.length}`);

  const quarantinedUrls = seedUtil.loadQuarantineUrlSet(QUARANTINE_PATH);
  const mergeRes = seedUtil.mergeSeedEntries(prev, seed, {
    preserveMissing: false,
    preservePlaylistOk: true,
    preferIncoming: true,
    quarantinedUrls,
    allowRevive: false,
  });
  const finalSeed = mergeRes.merged;
  const keptOk = finalSeed.filter((e) => e.playlistOk).length;
  say(`cuarentena omitida: ${mergeRes.skippedQuarantined} · playlistOk preservados: ${keptOk}`);
  writeJsonAtomicSync('.probe/iptvgo-channels.json', finalSeed);
  console.log(`\n.probe/iptvgo-channels.json (${finalSeed.length} canales sin verificar)`);
  const guard = health.writeGuard({
    before: prev.length,
    after: finalSeed.length,
    discarded: Math.max(0, prev.length - finalSeed.length),
    minFloor: 200,
    maxDiscardPct: regenerationMaxDropPct(),
    maxGrowthFactor: prev.length >= 100 ? 4 : Infinity,
  });
  if (guard.ok) {
    writeJsonAtomicSync(SEED_PATH, finalSeed);
    console.log(`${SEED_PATH} actualizada (${prev.length} → ${finalSeed.length} canales · ${keptOk} playlistOk preservados · ${mergeRes.skippedQuarantined} en cuarentena omitidos)`);
  } else {
    say(`semilla iptvgo NO escrita: ${guard.reason} (conservada la semilla previa)`);
  }
 } catch (err) {
  say(`\nERROR: ${err && err.message}`);
  // Ante un error de fuente, se conserva la semilla previa y se publica una
  // copia diagnóstica intacta para que el resto del workflow pueda continuar.
  fs.mkdirSync('.probe', { recursive: true });
  try {
    writeFileAtomicSync('.probe/iptvgo-channels.json', fs.readFileSync(SEED_PATH));
  } catch {
    writeFileAtomicSync('.probe/iptvgo-channels.json', '[]\n');
  }
  process.exitCode = 1;
 } finally {
  fs.mkdirSync('.probe', { recursive: true });
  writeFileAtomicSync('.probe/iptvgo-seed.md', `${out.join('\n')}\n`);
  console.log('\n.probe/iptvgo-seed.md');
 }
})();
