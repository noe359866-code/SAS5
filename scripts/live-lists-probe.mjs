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
const { enrichSeedWithLogos } = require('./live-logos.cjs');
const { cleanChannelName } = require('../lib/liveChannelNames');
const { badChannelReason, isValidHlsManifest } = require('../lib/liveChannelFilter');
const { thematicCategoryOf } = require('../lib/liveTopics');

const GENERIC_UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';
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

const sanitizeLogo = (raw) => {
  const s = String(raw || '').trim().replace(/^hhttps:\/\//i, 'https://');
  return /^https:\/\//i.test(s) ? s : '';
};

function streamUrlKey(rawUrl) {
  const s = String(rawUrl || '').trim();
  try {
    const u = new URL(s);
    u.searchParams.delete('PlaylistM3UCL');
    for (const k of [...u.searchParams.keys()]) {
      if (/^utm_/i.test(k)) u.searchParams.delete(k);
    }
    const qs = u.searchParams.toString();
    return `${u.origin}${u.pathname}${qs ? `?${qs}` : ''}`;
  } catch {
    return s.split('?')[0];
  }
}

const out = [];
const say = (line = '') => { out.push(line); console.log(line); };
const redact = (raw) => {
  try {
    const url = new URL(String(raw));
    const cleanPath = url.pathname.replace(/\/live\/[^/]+\/[^/]+\//i, '/live/<cred>/');
    return `${url.hostname}${cleanPath.slice(0, 50)}${url.search ? `?(${url.search.length} B)` : ''}`;
  } catch { return String(raw || '').slice(0, 70); }
};

async function fetchHeadBytes(url, { headers = {}, maxBytes = 16384, timeoutMs = TIMEOUT, useRange = false } = {}) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  const t0 = Date.now();
  try {
    const reqHeaders = { 'User-Agent': GENERIC_UA, ...headers };
    if (useRange && !reqHeaders.Range) {
      reqHeaders.Range = `bytes=0-${Math.max(255, maxBytes - 1)}`;
    }
    const res = await fetch(url, { redirect: 'follow', signal: controller.signal, headers: reqHeaders });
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
      url: res.url || url,
      contentType: res.headers.get('content-type') || '',
      buf: Buffer.concat(chunks).subarray(0, maxBytes),
      ms: Date.now() - t0,
    };
  } catch (err) {
    return {
      status: 0,
      url,
      contentType: '',
      buf: Buffer.alloc(0),
      ms: Date.now() - t0,
      error: `${err?.name || 'err'}:${err?.cause?.code || ''}`,
    };
  } finally {
    clearTimeout(timer);
  }
}

function looksLikeVideoSegment(buf, { encrypted = false, contentType = '' } = {}) {
  if (!buf || buf.length < 64) return false;
  const headAscii = buf.subarray(0, 96).toString('utf8').trimStart();
  if (/^(?:<!doctype\s+html|<html|<head|<body|<\?xml|\{"error")/i.test(headAscii)) return false;
  if (buf[0] === 0x47) return true;
  for (let i = 0; i + 188 < Math.min(buf.length, 376); i++) {
    if (buf[i] === 0x47 && buf[i + 188] === 0x47) return true;
  }
  const boxWindow = buf.subarray(0, 32).toString('latin1');
  if (boxWindow.includes('ftyp') || boxWindow.includes('styp') || boxWindow.includes('moof') || boxWindow.includes('sidx')) {
    return true;
  }
  if (headAscii.startsWith('ID3') || (buf[0] === 0xff && (buf[1] & 0xf0) === 0xf0)) return true;
  if (encrypted && buf.length >= 128 && !/text\/html|application\/json/i.test(contentType)) return true;
  return false;
}

/** Quita marcas de la lista («✔️», banderas, «🎬») del nombre visible. */
const cleanRawLabel = (name) => String(name || '')
  .replace(/^(?:[\u{1F1E6}-\u{1F1FF}]{2}|[\u{2600}-\u{27BF}]|[\u{1F300}-\u{1FAFF}]|\u200D|\uFE0F|\s)+/u, '')
  .replace(/\s+/g, ' ')
  .trim();

function parseM3U(text, source) {
  const entries = [];
  const lines = String(text || '').split(/\r?\n/);
  let pendingUa = '';
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].trim();
    if (line.startsWith('#EXTVLCOPT:http-user-agent=')) { pendingUa = line.slice(27).trim(); continue; }
    if (!line.startsWith('#EXTINF')) continue;
    const name = (line.split(',').pop() || '').trim();
    const logo = sanitizeLogo((/tvg-logo="([^"]+)"/.exec(line) || [])[1] || '');
    const group = (/group-title="([^"]+)"/.exec(line) || [])[1] || '';
    let url = '', ua = pendingUa;
    for (let j = i + 1; j < Math.min(i + 5, lines.length); j++) {
      const l = lines[j].trim();
      if (!l) continue;
      if (l.startsWith('#EXTVLCOPT:http-user-agent=')) { ua = l.slice(27).trim(); continue; }
      if (l.startsWith('#')) continue;
      url = l;
      break;
    }
    pendingUa = '';
    if (name && /^https?:\/\//i.test(url)) entries.push({ name: cleanRawLabel(name), logo, group, url, ua, source });
  }
  return entries;
}

/**
 * Verifica cadena completa: maestra → variante → segmento con bytes reales de vídeo/audio.
 */
async function verify(entry) {
  const tries = entry.ua && entry.ua !== GENERIC_UA
    ? [{ 'User-Agent': entry.ua }, { 'User-Agent': GENERIC_UA }]
    : [{ 'User-Agent': GENERIC_UA }];
  let last = 'sin respuesta';

  const attempt = async (headers) => {
    const master = await fetchHeadBytes(entry.url, { headers, maxBytes: 16384, useRange: false });
    const head = master.buf.toString('utf8');
    if ((master.status !== 200 && master.status !== 206) || !isValidHlsManifest(head)) {
      return { status: master.status, fail: `HTTP ${master.status}${master.error ? ` ${master.error}` : ''} · ${master.ms} ms` };
    }

    let mediaUrl = master.url || entry.url;
    let body = head;
    const variants = (head.match(/#EXT-X-STREAM-INF/gi) || []).length;
    if (variants) {
      const lines = head.split(/\r?\n/).map((l) => l.trim());
      const idx = lines.findIndex((l) => /^#EXT-X-STREAM-INF/i.test(l));
      let rel = '';
      for (let j = idx + 1; j < lines.length; j++) {
        if (!lines[j] || lines[j].startsWith('#')) continue;
        rel = lines[j];
        break;
      }
      if (!rel) return { status: 200, fail: 'maestra sin variante legible' };
      try { mediaUrl = new URL(rel, mediaUrl).toString(); } catch { return { status: 200, fail: 'variante malformada' }; }
      const media = await fetchHeadBytes(mediaUrl, { headers, maxBytes: 16384, useRange: false });
      const mediaText = media.buf.toString('utf8');
      if ((media.status !== 200 && media.status !== 206) || !isValidHlsManifest(mediaText)) {
        return { status: media.status, fail: `variante HTTP ${media.status}` };
      }
      mediaUrl = media.url || mediaUrl;
      body = mediaText;
    }

    const encrypted = /#EXT-X-KEY:[^\n]*METHOD=(?!NONE)/i.test(body);
    const mediaLines = body.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
    let segLine = mediaLines.find((l) => !l.startsWith('#')) || '';
    if (!segLine) {
      const mapMatch = /#EXT-X-MAP:[^\n]*URI="([^"]+)"/i.exec(body);
      if (mapMatch) segLine = mapMatch[1];
    }
    if (!segLine) return { status: 200, fail: 'playlist sin segmentos' };

    let segUrl;
    try { segUrl = new URL(segLine, mediaUrl).toString(); } catch { return { status: 200, fail: 'segmento malformado' }; }
    const seg = await fetchHeadBytes(segUrl, { headers, maxBytes: 1024, useRange: true });
    if ((seg.status === 200 || seg.status === 206) && looksLikeVideoSegment(seg.buf, { encrypted, contentType: seg.contentType })) {
      const fmt = seg.buf[0] === 0x47 ? 'TS' : (encrypted ? 'AES' : 'fMP4');
      return { ok: true, state: `HLS VÁLIDO${variants ? ` ${variants}v` : ''} · ${fmt} · ${master.ms} ms` };
    }
    return { status: seg.status, fail: `segmento HTTP ${seg.status} (fantasma)` };
  };

  for (let i = 0; i < tries.length; i++) {
    const headers = tries[i];
    const r = await attempt(headers);
    if (r.ok) {
      return {
        ok: true,
        ua: headers['User-Agent'] === entry.ua ? entry.ua : '',
        ref: headers.Referer || '',
        state: r.state,
      };
    }
    last = r.fail;
    if (r.status === 403 && !tries.some((t) => t.Referer)) {
      try { tries.push({ 'User-Agent': headers['User-Agent'], Referer: `${new URL(entry.url).origin}/` }); } catch {}
    }
  }
  return { ok: false, ua: '', ref: '', state: last };
}

async function mapLimit(items, limit, fn) {
  const results = new Array(items.length);
  let idx = 0;
  const workers = Math.max(1, Math.min(limit, items.length || 1));
  await Promise.all(Array.from({ length: workers }, async () => {
    while (idx < items.length) {
      const i = idx++;
      results[i] = await fn(items[i], i);
    }
  }));
  return results;
}

(async () => {
  try {
    say('# Sonda ampliada de listas públicas (cadena HLS completa + segmento)');
    say('');
    say(`Fecha: ${new Date().toISOString()}`);
    say('');

    // Descargar todas las listas fuente en paralelo controlado
    const listFetches = await mapLimit(SOURCES, 8, async (src) => {
      const res = await fetchHeadBytes(src.url, { maxBytes: 4_000_000, timeoutMs: 12_000, useRange: false });
      return { src, res };
    });

    const all = [];
    for (const { src, res } of listFetches) {
      say(`lista ${src.id}: HTTP ${res.status} · ${res.buf.length} B`);
      if (res.status !== 200) continue;
      const parsed = parseM3U(res.buf.toString('utf8'), src.id);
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
    for (const e of all) {
      const category = categoryOf(e.group, e.name, { thematicByChannelName: e.thematicByChannelName });
      if (!category) continue;
      let host = '';
      try { host = new URL(e.url).hostname; } catch { continue; }
      if (SKIP_DEDICATED_OR_BLOCKED_HOST.test(host)) continue;
      // Descartar credenciales privadas personales embebidas en query
      if (/[?&](?:username|password)=/i.test(e.url)) continue;
      const cleaned = cleanChannelName(e.name, category);
      if (badChannelReason({ name: cleaned, rawName: e.name, category: e.group || category, url: e.url, unverified: false })) {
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
    say(`canales candidatos a verificar: **${wanted.length}** (de ${all.length} entradas en crudo)`);
    say(`por categoría: ${Object.entries(byCat).map(([k, v]) => `${k}:${v}`).join(' · ')}`);
    say('');

    const checks = await mapLimit(wanted, CONCURRENCY, async (e) => ({ e, r: await verify(e) }));

    const valid = [];
    const rows = { ok: [], bad: [] };
    for (let i = 0; i < wanted.length; i++) {
      const { category, name, logo, group, source } = wanted[i];
      const { ok, ua, ref, state } = checks[i].r;
      const line = `| ${name} | ${category} | ${group || '—'} | ${source} | ${redact(wanted[i].url)} | ${state}${ua ? ' · UA propio' : ''}${ref ? ' · +Referer' : ''} |`;
      if (ok) rows.ok.push(line);
      else if (rows.bad.length < 250) rows.bad.push(line);
      const isTvclub = /(^|\.)m3u\.tvcluboficial\.com$/.test(new URL(wanted[i].url).hostname);
      const cleanUrl = wanted[i].url.replace(/[?&]PlaylistM3UCL\b/g, '');
      if (ok) valid.push({ name, slug: slugOf(name), category, logo, url: cleanUrl, ua: isTvclub ? '' : (ua || ''), ref: ref || '' });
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

    try {
      let prev = [];
      try { prev = JSON.parse(fs.readFileSync('lib/data/liveChannelsSeed.json', 'utf8')); } catch {}
      const withLogo = await enrichSeedWithLogos(seed, prev);
      for (const s of seed) s.logo = sanitizeLogo(s.logo);
      say('');
      say(`logos iptv-org: ${withLogo}/${seed.length} canales con logo`);
    } catch (err) {
      say('');
      say(`logos iptv-org: no disponibles (${err && err.message})`);
    }

    const CAT_ORDER = [
      'deportes', 'entretenimiento', 'cine', 'infantil', 'anime', 'musica', 'noticias', 'documentales', 'religion',
      'espana', 'mexico', 'argentina', 'bolivia', 'brasil', 'chile', 'colombia', 'costarica', 'dominicana', 'ecuador',
      'elsalvador', 'guatemala', 'honduras', 'nicaragua', 'panama', 'paraguay', 'peru', 'puertorico', 'uruguay', 'venezuela', 'usa',
    ];
    const orderIdx = (c) => {
      const i = CAT_ORDER.indexOf(c);
      return i === -1 ? 999 : i;
    };
    seed.sort((a, b) => orderIdx(a.category) - orderIdx(b.category)
      || String(a.name).localeCompare(String(b.name), 'es'));

    fs.writeFileSync('.probe/live-channels.json', JSON.stringify(seed, null, 1) + '\n');
    console.log(`\n.probe/live-channels.json (${seed.length} canales válidos)`);
    if (seed.length >= 80) {
      fs.writeFileSync('lib/data/liveChannelsSeed.json', JSON.stringify(seed, null, 1) + '\n');
      console.log(`lib/data/liveChannelsSeed.json actualizada (${seed.length} canales verificados)`);
    }
  } catch (err) {
    say(`\nERROR de sonda: ${err && err.message}`);
  } finally {
    fs.mkdirSync('.probe', { recursive: true });
    fs.writeFileSync('.probe/live-lists.md', out.join('\n') + '\n');
    console.log('\n.probe/live-lists.md');
  }
})();
