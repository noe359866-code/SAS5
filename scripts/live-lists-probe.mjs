#!/usr/bin/env node
/**
 * Sonda ampliada de listas públicas de canales en vivo (cadena HLS completa + segmento).
 *
 * Fuentes:
 *  - Magma TV e IPTVSV completo (JMigue85/IPTV-SV)
 *  - Cinecity (CINECITY2023/cinecity)
 *  - Novamax150/TV, luiski90/luiskitv, angeldeathz/iptv y davplm/Listas
 *  - iptv-org por países hispanohablantes + Brasil + Puerto Rico
 *  - Canales FAST en español (Pluto TV MX/ES, Rakuten TV ES, Canela TV, Samsung TV Plus MX/ES, Multimedios)
 *
 * Cada canal se verifica de extremo a extremo:
 *   maestra (200/206 + #EXTM3U con entradas) → variante → primer segmento con
 *   bytes reales de vídeo/audio (MPEG-TS 0x47, fMP4 ftyp/moof, AAC/ID3 o HLS cifrado),
 *   cancelando la lectura en cuanto llegan los primeros bytes para no colgarse en
 *   flujos continuos.
 */

import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const fs = require('node:fs');
const { writeFileAtomicSync, writeJsonAtomicSync } = require('../lib/atomicFile');
const { enrichSeedWithLogos, enrichSeedFromLocalLogos } = require('./live-logos.cjs');
const { cleanChannelName } = require('../lib/liveChannelNames');
const { badChannelReason } = require('../lib/liveChannelFilter');
const { thematicCategoryOf } = require('../lib/liveTopics');
const probe = require('../lib/channelProbe');
const health = require('../lib/channelHealth');
const seedUtil = require('../lib/channelSeed');

const QUARANTINE_PATH = '.probe/channels-quarantine.json';
const LEDGER_PATH = '.probe/channels-health.json';
const SEED_PATH = 'lib/data/liveChannelsSeed.json';

const TIMEOUT = 7_500;
const CONCURRENCY = 64;

const SOURCES = [
  { id: 'magma', url: 'https://raw.githubusercontent.com/JMigue85/IPTV-SV/main/Magma%20TV%20-Titan2022_XD.m3u' },
  { id: 'iptvsv', url: 'https://raw.githubusercontent.com/JMigue85/IPTV-SV/main/IPTVSV.m3u' },
  { id: 'cinecity', url: 'https://raw.githubusercontent.com/CINECITY2023/cinecity/cinecity.net/principal.m3u' },
  { id: 'novamax', url: 'https://raw.githubusercontent.com/Novamax150/TV/main/TV.m3u' },
  { id: 'luiskitv', url: 'https://raw.githubusercontent.com/luiski90/luiskitv/main/lista.m3u' },
  { id: 'angeldeathz', url: 'https://raw.githubusercontent.com/angeldeathz/iptv/main/official.m3u', stripNumbering: true },
  { id: 'davplm-cine', url: 'https://raw.githubusercontent.com/davplm/Listas/main/CANALES%20CINE.m3u' },
  { id: 'pluto-mx', url: 'https://raw.githubusercontent.com/iptv-org/iptv/master/streams/mx_pluto.m3u', thematicByChannelName: true },
  { id: 'pluto-es', url: 'https://raw.githubusercontent.com/iptv-org/iptv/master/streams/es_pluto.m3u', thematicByChannelName: true },
  { id: 'rakuten-es', url: 'https://raw.githubusercontent.com/iptv-org/iptv/master/streams/es_rakuten.m3u', thematicByChannelName: true },
  { id: 'canela-tv', url: 'https://raw.githubusercontent.com/iptv-org/iptv/master/streams/us_canelatv.m3u', thematicByChannelName: true },
  { id: 'samsung-mx', url: 'https://raw.githubusercontent.com/iptv-org/iptv/master/streams/mx_samsung.m3u', thematicByChannelName: true },
  { id: 'samsung-es', url: 'https://raw.githubusercontent.com/iptv-org/iptv/master/streams/es_samsung.m3u', thematicByChannelName: true },
  { id: 'multimedios-mx', url: 'https://raw.githubusercontent.com/iptv-org/iptv/master/streams/mx_multimedios.m3u', defaultGroup: 'México' },
  { id: 'iptvorg-ni', url: 'https://iptv-org.github.io/iptv/countries/ni.m3u', defaultGroup: 'Nicaragua' },
  { id: 'iptvorg-mx', url: 'https://iptv-org.github.io/iptv/countries/mx.m3u', defaultGroup: 'México' },
  { id: 'iptvorg-ar', url: 'https://iptv-org.github.io/iptv/countries/ar.m3u', defaultGroup: 'Argentina' },
  { id: 'iptvorg-co', url: 'https://iptv-org.github.io/iptv/countries/co.m3u', defaultGroup: 'Colombia' },
  { id: 'iptvorg-cl', url: 'https://iptv-org.github.io/iptv/countries/cl.m3u', defaultGroup: 'Chile' },
  { id: 'iptvorg-pe', url: 'https://iptv-org.github.io/iptv/countries/pe.m3u', defaultGroup: 'Perú' },
  { id: 'iptvorg-es', url: 'https://iptv-org.github.io/iptv/countries/es.m3u', defaultGroup: 'España' },
  { id: 'iptvorg-cr', url: 'https://iptv-org.github.io/iptv/countries/cr.m3u', defaultGroup: 'Costa Rica' },
  { id: 'iptvorg-sv', url: 'https://iptv-org.github.io/iptv/countries/sv.m3u', defaultGroup: 'El Salvador' },
  { id: 'iptvorg-gt', url: 'https://iptv-org.github.io/iptv/countries/gt.m3u', defaultGroup: 'Guatemala' },
  { id: 'iptvorg-hn', url: 'https://iptv-org.github.io/iptv/countries/hn.m3u', defaultGroup: 'Honduras' },
  { id: 'iptvorg-pa', url: 'https://iptv-org.github.io/iptv/countries/pa.m3u', defaultGroup: 'Panamá' },
  { id: 'iptvorg-do', url: 'https://iptv-org.github.io/iptv/countries/do.m3u', defaultGroup: 'República Dominicana' },
  { id: 'iptvorg-pr', url: 'https://iptv-org.github.io/iptv/countries/pr.m3u', defaultGroup: 'Puerto Rico' },
  { id: 'iptvorg-ec', url: 'https://iptv-org.github.io/iptv/countries/ec.m3u', defaultGroup: 'Ecuador' },
  { id: 'iptvorg-bo', url: 'https://iptv-org.github.io/iptv/countries/bo.m3u', defaultGroup: 'Bolivia' },
  { id: 'iptvorg-py', url: 'https://iptv-org.github.io/iptv/countries/py.m3u', defaultGroup: 'Paraguay' },
  { id: 'iptvorg-uy', url: 'https://iptv-org.github.io/iptv/countries/uy.m3u', defaultGroup: 'Uruguay' },
  { id: 'iptvorg-ve', url: 'https://iptv-org.github.io/iptv/countries/ve.m3u', defaultGroup: 'Venezuela' },
  { id: 'iptvorg-br', url: 'https://iptv-org.github.io/iptv/countries/br.m3u', defaultGroup: 'Brasil' },
];

const SKIP_IPTVORG_MARKER = /\[(?:Geo-blocked|Not?\s*24\/7|Offline|Fuera de aire)\]/i;

/** Hosts gestionados por su propia sonda dedicada (ENT Pack) o bloqueados por tokens efímeros. */
const SKIP_DEDICATED_OR_BLOCKED_HOST = /(?:^|\.)(?:m3uts\.xyz|40mediagroup\.com|elektamedia\.com)$/i;

/** group-title → categoría del addon (null = no entra). */
const CATEGORY_BY_GROUP = [
  [/^(ESPN|FOX Sports|DSports|Deportes)$/i, 'deportes'],
  [/deport/i, 'deportes'],
  [/infantil|kids|niñ/i, 'infantil'],
  [/anime|animaci/i, 'anime'],
  [/m[uú]sica|music|radio/i, 'musica'],
  [/informativ|noticias|news/i, 'noticias'],
  [/documental|cultura/i, 'documentales'],
  [/religi/i, 'religion'],
  [/^(?:cine|pel[ií]culas?|cine\s*\/\s*pel[ií]culas?(?:\s+premium)?|clasicos)$/i, 'cine'],
  [/novela|reality|comedia|entretenimiento|entreten|series|variedades|24\/7/i, 'entretenimiento'],
  [/cine|pel[ií]cula|movies?/i, 'cine'],
  [/espa[ñn]a|spain/i, 'espana'],
  [/m[eé]xico|mexico/i, 'mexico'],
  [/argentina|buenos aires|provincia/i, 'argentina'],
  [/colombia/i, 'colombia'],
  [/chile|nacionales|regionales/i, 'chile'],
  [/per[uú]/i, 'peru'],
  [/bolivia/i, 'bolivia'],
  [/brasil|brazil/i, 'brasil'],
  [/costa rica|america central/i, 'costarica'],
  [/dominicana/i, 'dominicana'],
  [/ecuador/i, 'ecuador'],
  [/el salvador/i, 'elsalvador'],
  [/guatemala/i, 'guatemala'],
  [/honduras/i, 'honduras'],
  [/nicaragua/i, 'nicaragua'],
  [/panam[aá]/i, 'panama'],
  [/paraguay/i, 'paraguay'],
  [/puerto rico/i, 'puertorico'],
  [/uruguay/i, 'uruguay'],
  [/venezuela/i, 'venezuela'],
  [/estados unidos|usa|ee\.?\s*uu/i, 'usa'],
];

function categoryOf(group, name = '', { thematicByChannelName = false } = {}) {
  const g = String(group || '').trim();
  if (/\+18|adult|xxx|porno|erot/i.test(g)) return null;
  if (thematicByChannelName && !g) {
    return thematicCategoryOf(name, '');
  }
  if (/entretenimiento.*cine|cine.*series/i.test(g)) {
    return thematicCategoryOf(name, '');
  }
  for (const [re, cat] of CATEGORY_BY_GROUP) {
    if (re.test(g)) return cat;
  }
  return null;
}

const slugOf = (name) => String(name || '')
  .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
  .toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60);

const sanitizeLogo = (raw) => seedUtil.sanitizeLogo(raw, { httpsOnly: true });
const { streamUrlKey, cleanStreamUrl, isNonStreamPageUrl } = seedUtil;

const out = [];
const say = (line = '') => { out.push(line); console.log(line); };
const redact = probe.redactUrl;

function looksLikeBarePlayUrl(rawUrl) {
  try {
    const u = new URL(rawUrl);
    return /\/play\/[a-z0-9_-]+$/i.test(u.pathname) && !u.search;
  } catch {
    return false;
  }
}

/**
 * Verifica cadena completa reutilizando `lib/channelProbe.js` (variantes en
 * cascada, respaldo del último segmento ante 404 por ventana deslizante,
 * huella `segHash` y perfiles de cabecera UA/Referer/Origin).
 * Para URLs `/play/<id>` sin extensión (Astra/Flussonic), prueba además
 * `${url}/index.m3u8`.
 */
async function verify(entry, gate) {
  const result = await gate.run(entry.url, async () => {
    const direct = await probe.verifyHlsChain(entry.url, {
      ua: entry.ua || '',
      ref: entry.ref || '',
      timeoutMs: TIMEOUT,
      retries: 0,
      confirmDelayMs: 0,
    });
    if (direct.verdict === 'alive' || !looksLikeBarePlayUrl(entry.url)) {
      return { ...direct, resolvedUrl: entry.url };
    }
    const hlsUrl = `${entry.url}/index.m3u8`;
    const viaHls = await probe.verifyHlsChain(hlsUrl, {
      ua: entry.ua || '',
      ref: entry.ref || '',
      timeoutMs: TIMEOUT,
      retries: 0,
      confirmDelayMs: 0,
    });
    return viaHls.verdict === 'alive'
      ? { ...viaHls, resolvedUrl: hlsUrl }
      : { ...direct, resolvedUrl: entry.url };
  });

  const resolvedUrl = result?.resolvedUrl || entry.url;
  if (result?.verdict === 'alive') {
    const fmt = (result.segFormat || 'hls').toUpperCase();
    const vars = result.variants ? ` ${result.variants}v` : '';
    return {
      ok: true,
      result,
      resolvedUrl,
      ua: result.uaUsed === entry.ua ? entry.ua : '',
      ref: result.refUsed || entry.ref || '',
      state: `HLS VÁLIDO${vars} · ${fmt} · ${result.ms} ms`,
    };
  }
  const st = result?.status ? `HTTP ${result.status} ` : '';
  return {
    ok: false,
    result,
    resolvedUrl: entry.url,
    ua: '',
    ref: '',
    state: `${st}${result?.reason || 'sin-respuesta'} · ${result?.ms || 0} ms`,
  };
}

(async () => {
  try {
    say('# Sonda ampliada de listas públicas (cadena HLS completa + segmento)');
    say('');
    say(`Fecha: ${new Date().toISOString()}`);
    say('');

    // Descargar todas las listas fuente en paralelo controlado
    const listFetches = await probe.mapLimit(SOURCES, 8, async (src) => {
      const res = await probe.fetchHead(src.url, { maxBytes: 4_000_000, timeoutMs: 12_000, useRange: false });
      return { src, res };
    });

    const all = [];
    for (const { src, res } of listFetches) {
      say(`lista ${src.id}: HTTP ${res.status} · ${res.buf.length} B`);
      if (res.status !== 200) continue;
      const parsed = seedUtil.parseM3U(res.buf.toString('utf8'), { source: src.id, httpsLogoOnly: true });
      for (const item of parsed) {
        if (SKIP_IPTVORG_MARKER.test(item.name)) continue;
        if (src.stripNumbering) {
          item.name = item.name.replace(/^\d{1,3}\s+/, '').replace(/\s+[123]$/, '').trim();
        }
        if (src.defaultGroup && !item.group) item.group = src.defaultGroup;
        item.name = item.name.replace(/\s*\(\d{3,4}p\)\s*/gi, ' ').replace(/\s+/g, ' ').trim();
        item.thematicByChannelName = Boolean(src.thematicByChannelName);
        all.push(item);
      }
    }

    // Dedupe por URL normalizada (conservando parámetros de canal como ?network_id=…)
    const seen = new Set();
    const wanted = [];
    let skippedWebPages = 0;
    for (const e of all) {
      const category = categoryOf(e.group, e.name, { thematicByChannelName: e.thematicByChannelName });
      if (!category) continue;
      let host = '';
      try { host = new URL(e.url).hostname; } catch { continue; }
      if (SKIP_DEDICATED_OR_BLOCKED_HOST.test(host)) continue;
      if (isNonStreamPageUrl(e.url)) { skippedWebPages += 1; continue; }
      // Descartar credenciales privadas personales embebidas en query
      if (/[?&](?:username|password)=/i.test(e.url)) continue;
      const cleaned = cleanChannelName(e.name, category);
      if (badChannelReason({ name: cleaned, rawName: e.rawName || e.name, category: e.group || category, url: e.url, unverified: false })) {
        continue;
      }
      const key = streamUrlKey(e.url);
      if (seen.has(key)) continue;
      seen.add(key);
      wanted.push({ ...e, name: cleaned, category, slug: slugOf(cleaned) });
    }

    const byCat = {};
    for (const e of wanted) byCat[e.category] = (byCat[e.category] || 0) + 1;
    say('');
    say(`canales candidatos a verificar: **${wanted.length}** (de ${all.length} entradas en crudo; páginas web omitidas: ${skippedWebPages})`);
    say(`por categoría: ${Object.entries(byCat).map(([k, v]) => `${k}:${v}`).join(' · ')}`);
    say('');

    const gate = new probe.HostGate({ maxPerHost: 8, circuitMinProbes: 14 });
    const checks = await probe.mapLimit(wanted, CONCURRENCY, async (e) => ({ e, r: await verify(e, gate) }));

    // Detectar hosts sirviendo placas/bucles wildcard (segHash repetido) para
    // no incorporar falsos canales vivos a la semilla.
    const aliveVerdicts = new Map();
    for (let i = 0; i < wanted.length; i++) {
      const c = checks[i].r;
      if (!c.ok) continue;
      const cleanUrl = cleanStreamUrl(c.resolvedUrl);
      aliveVerdicts.set(cleanUrl, c.result);
    }
    const slateHosts = health.detectSlateHosts(aliveVerdicts, { minUrls: 12, minShare: 0.8 });
    if (slateHosts.size) {
      for (const [host, info] of slateHosts) {
        say(`⚠️ Host con placa/bucle wildcard omitido: \`${host}\` (${info.topCount}/${info.alive} URLs con segHash \`${info.segHash}\`)`);
      }
      say('');
    }

    const valid = [];
    const freshToSave = new Map();
    const rows = { ok: [], bad: [] };
    for (let i = 0; i < wanted.length; i++) {
      const { category, name, logo, group, source } = wanted[i];
      const { ok, ua, ref, state, resolvedUrl, result } = checks[i].r;
      const cleanUrl = cleanStreamUrl(resolvedUrl);
      const isSlate = ok && slateHosts.has(probe.hostOf(cleanUrl));
      const line = `| ${name} | ${category} | ${group || '—'} | ${source} | ${redact(cleanUrl)} | ${isSlate ? 'OMITIDO: host-bucle-placeholder' : state}${ua ? ' · UA propio' : ''}${ref ? ' · +Referer' : ''} |`;
      if (ok && !isSlate) rows.ok.push(line);
      else if (rows.bad.length < 250) rows.bad.push(line);
      if (ok && !isSlate) {
        const isTvclub = /(^|\.)m3u\.tvcluboficial\.com$/.test(new URL(cleanUrl).hostname);
        valid.push({ name, slug: slugOf(name), category, logo, url: cleanUrl, ua: isTvclub ? '' : (ua || ''), ref: ref || '' });
        freshToSave.set(cleanUrl, result);
      }
    }

    say(`## Válidos verificados por segmento (${rows.ok.length})`);
    say('');
    say('| Canal | Categoría | Grupo | Lista | URL | Verificación |');
    say('|---|---|---|---|---|---|');
    for (const l of rows.ok.slice(0, 600)) say(l);
    if (rows.ok.length > 600) say(`| … (${rows.ok.length - 600} canales verificados adicionales) | | | | | |`);
    say('');
    say(`## Sin señal válida (muestra de ${rows.bad.length} sobre ${wanted.length - rows.ok.length} descartados)`);
    say('');
    say('| Canal | Categoría | Grupo | Lista | URL | Verificación |');
    say('|---|---|---|---|---|---|');
    for (const l of rows.bad) say(l);
    say('');

    const sumCat = {};
    for (const v of valid) sumCat[v.category] = (sumCat[v.category] || 0) + 1;
    say('## Resumen de válidos por categoría');
    say('');
    for (const [cat, n] of Object.entries(sumCat).sort((a, b) => b[1] - a[1])) say(`- ${cat}: ${n}`);

    fs.mkdirSync('.probe', { recursive: true });
    const seedSeen = new Set();
    const seed = valid.filter((v) => {
      const k = `${v.category}:${v.slug}:${streamUrlKey(v.url)}`;
      if (seedSeen.has(k)) return false;
      seedSeen.add(k);
      return true;
    });

    const prev = seedUtil.readJsonArrayFile(SEED_PATH);

    // Fusión incremental: nunca sobrescribir destructivamente canales previos
    // que hayan fallado una vez o cuya lista fuente diera 503; los retira
    // `channels-prune-probe.mjs` con strikes, confirmación y cuarentena.
    const quarantinedUrls = seedUtil.loadQuarantineUrlSet(QUARANTINE_PATH);
    const mergeRes = seedUtil.mergeSeedEntries(prev, seed, {
      preserveMissing: true,
      preferIncoming: true,
      quarantinedUrls,
      allowRevive: true,
      keepExisting: (item) => {
        if (!item?.url) return false;
        try {
          if (SKIP_DEDICATED_OR_BLOCKED_HOST.test(new URL(item.url).hostname)) return false;
        } catch { return false; }
        return !badChannelReason({
          name: cleanChannelName(item.name, item.category),
          rawName: item.name,
          category: item.category,
          url: item.url,
          unverified: false,
        });
      },
    });
    let finalSeed = mergeRes.merged;

    try {
      const extraSeeds = ['liveChannelsSportsSeed.json', 'liveChannelsEntSeed.json', 'liveChannelsUnverifiedSeed.json', 'liveChannelsMegaSeed.json']
        .map((f) => seedUtil.readJsonArrayFile(`lib/data/${f}`));
      const withLogo = await enrichSeedWithLogos(finalSeed, prev, null, { extraSeeds });
      say('');
      say(`logos iptv-org/locales: ${withLogo}/${finalSeed.length} canales con logo HTTPS`);
    } catch (err) {
      const extraSeeds = ['liveChannelsSportsSeed.json', 'liveChannelsEntSeed.json', 'liveChannelsUnverifiedSeed.json', 'liveChannelsMegaSeed.json']
        .map((f) => seedUtil.readJsonArrayFile(`lib/data/${f}`));
      const withLogo = enrichSeedFromLocalLogos(finalSeed, [prev, ...extraSeeds]);
      say('');
      say(`logos iptv-org: no disponibles (${err && err.message}); respaldo local: ${withLogo}/${finalSeed.length}`);
    }
    const beforeLogoFilter = finalSeed.length;
    finalSeed = finalSeed.filter((s) => {
      s.logo = sanitizeLogo(s.logo);
      return !badChannelReason({
        name: s.name,
        rawName: s.name,
        category: s.category,
        url: s.url,
        logo: s.logo,
        unverified: false,
        requireLogo: true,
      });
    });
    const droppedNoLogo = beforeLogoFilter - finalSeed.length;
    if (droppedNoLogo > 0) say(`descartados sin nombre/imagen HTTPS válida: ${droppedNoLogo}`);

    const CAT_ORDER = [
      'deportes', 'entretenimiento', 'cine', 'infantil', 'anime', 'musica', 'noticias', 'documentales', 'religion',
      'espana', 'mexico', 'argentina', 'bolivia', 'brasil', 'chile', 'colombia', 'costarica', 'dominicana', 'ecuador',
      'elsalvador', 'guatemala', 'honduras', 'nicaragua', 'panama', 'paraguay', 'peru', 'puertorico', 'uruguay', 'venezuela', 'usa',
    ];
    const orderIdx = (c) => {
      const i = CAT_ORDER.indexOf(c);
      return i === -1 ? 999 : i;
    };
    finalSeed.sort((a, b) => orderIdx(a.category) - orderIdx(b.category)
      || String(a.name).localeCompare(String(b.name), 'es'));

    writeJsonAtomicSync('.probe/live-channels.json', finalSeed);
    console.log(`\n.probe/live-channels.json (${finalSeed.length} canales con nombre e imagen HTTPS · ${seed.length} sondeados en esta pasada)`);
    const totalRemoved = Math.max(0, prev.length - finalSeed.length);
    const writeGuard = health.writeGuard({
      before: prev.length,
      after: finalSeed.length,
      discarded: totalRemoved,
      minFloor: 80,
      maxDiscardPct: Number(process.env.CHANNELS_REGEN_MAX_DISCARD_PCT) || 20,
      maxGrowthFactor: prev.length >= 50 ? 4 : Infinity,
    });
    if (seed.length < 80) {
      say(`semilla pública NO escrita: solo ${seed.length} señales vivas en esta pasada (< 80)`);
    } else if (!writeGuard.ok) {
      say(`semilla pública NO escrita: ${writeGuard.reason}`);
    } else {
      writeJsonAtomicSync(SEED_PATH, finalSeed);
      seedUtil.reviveFromHealth(mergeRes.revivedUrls, { ledgerPath: LEDGER_PATH, quarantinePath: QUARANTINE_PATH });
      if (process.env.FRESH_VERDICTS_PATH && freshToSave.size) {
        seedUtil.saveFreshVerdicts(process.env.FRESH_VERDICTS_PATH, freshToSave, { source: 'live-lists' });
      }
      say(`fusión incremental: ${prev.length} → ${finalSeed.length} (+${mergeRes.added} nuevos · ${mergeRes.updated} verificados · ${mergeRes.preserved} preservados)`);
      console.log(`${SEED_PATH} actualizada (${prev.length} → ${finalSeed.length}, +${mergeRes.added} nuevos, ${mergeRes.preserved} preservados)`);
    }
  } catch (err) {
    say(`\nERROR de sonda: ${err && err.message}`);
    process.exitCode = 1;
  } finally {
    fs.mkdirSync('.probe', { recursive: true });
    writeFileAtomicSync('.probe/live-lists.md', `${out.join('\n')}\n`);
    console.log('\n.probe/live-lists.md');
  }
})();
