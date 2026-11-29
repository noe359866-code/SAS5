#!/usr/bin/env node
import { createRequire } from 'node:module';
import fs from 'node:fs/promises';

const require = createRequire(import.meta.url);
const { resolveVimeosEmbed } = require('../lib/vimeos.js');
const { providerHttp } = require('../lib/providerHttp.js');
const { searchLaMovie } = require('../lib/sites/lamovie.js');
const { searchAllcalidad } = require('../lib/sites/allcalidad.js');
const { searchFanpelis } = require('../lib/fanpelis.js');
const { createVimeosJsonProvider } = require('../lib/sites/vimeosJson.js');

const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';

async function rawGet(url, headers = {}, timeoutMs = 9000) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      headers: {
        'User-Agent': UA,
        Accept: 'text/html,application/json,*/*;q=0.8',
        'Accept-Language': 'es-MX,es;q=0.9',
        ...headers,
      },
      redirect: 'follow',
      signal: ctrl.signal,
    });
    const text = await res.text();
    return { ok: res.ok, status: res.status, finalUrl: res.url, text };
  } catch (err) {
    return { ok: false, status: 0, error: err?.message || String(err), text: '' };
  } finally {
    clearTimeout(timer);
  }
}

function parseVimeusData(html) {
  const m = /<script[^>]*id=["']data["'][^>]*>([\s\S]*?)<\/script>/i.exec(html || '');
  if (!m) return null;
  try {
    return JSON.parse(m[1].trim());
  } catch {
    return null;
  }
}

async function probePeelinkForViewKeys() {
  const out = { foundUrls: [], viewKeys: [], searchTest: null };
  const pages = [
    'https://www.peelink2.com/',
    'https://www.peelink2.com/2012/11/pagina-2-estrenos.html',
    'https://www.peelink2.com/?s=Breaking+Bad',
    'https://www.peelink2.com/?s=Stranger+Things',
    'https://www.peelink2.com/?s=Deadpool',
    'https://www.peelink2.com/inicio',
  ];
  const linkSet = new Set();
  for (const p of pages) {
    const r = await rawGet(p);
    for (const m of r.text.matchAll(/https?:\/\/(?:www\.)?vimeus\.com\/[^\s"'<>\\]+/gi)) {
      out.foundUrls.push(m[0]);
    }
    for (const m of r.text.matchAll(/href=["'](https?:\/\/(?:www\.)?peelink2\.com\/(?!inicio|category|tag|page|\d{4}\/\d{2}\/pagina)[^"'#?]+\.html)["']/gi)) {
      if (linkSet.size < 10) linkSet.add(m[1]);
    }
    if (p.includes('?s=Deadpool')) {
      out.searchTest = { status: r.status, len: r.text.length, links: [...linkSet].slice(0, 5) };
    }
  }
  const detailPages = await Promise.all([...linkSet].slice(0, 8).map((u) => rawGet(u)));
  for (const d of detailPages) {
    for (const m of d.text.matchAll(/https?:\/\/(?:www\.)?vimeus\.com\/[^\s"'<>\\]+/gi)) {
      const clean = m[0].replace(/&amp;/g, '&');
      out.foundUrls.push(clean);
      try {
        const vk = new URL(clean).searchParams.get('view_key');
        if (vk && !out.viewKeys.includes(vk)) out.viewKeys.push(vk);
      } catch {}
    }
    // Also check base64 encoded iframes on peelink2
    for (const b64 of d.text.matchAll(/atob\(["']([A-Za-z0-9+/=]{24,})["']\)/g)) {
      try {
        const dec = Buffer.from(b64[1], 'base64').toString('utf8');
        for (const m of dec.matchAll(/https?:\/\/(?:www\.)?vimeus\.com\/[^\s"'<>\\]+/gi)) {
          const clean = m[0].replace(/&amp;/g, '&');
          out.foundUrls.push(clean);
          const vk = new URL(clean).searchParams.get('view_key');
          if (vk && !out.viewKeys.includes(vk)) out.viewKeys.push(vk);
        }
      } catch {}
    }
  }
  out.foundUrls = [...new Set(out.foundUrls)].slice(0, 10);
  return out;
}

async function probeVimeusDirect(extraKeys = []) {
  const keys = [...new Set([
    ...extraKeys,
    'KUDU-EYQ76rbZwNu7hun16C4HX0K6qy77hZw4CaveiI',
    'ttapaNFkp2YbIFMawxmnqCPcs0pRVzbjrI5r1-da5M4',
    '',
  ])];
  const results = [];
  const http = providerHttp(8000, 6);

  for (const key of keys) {
    const movieUrl = key
      ? `https://vimeus.com/e/movie?tmdb=533535&view_key=${encodeURIComponent(key)}`
      : 'https://vimeus.com/e/movie?tmdb=533535';
    const serieUrl = key
      ? `https://vimeus.com/e/serie?tmdb=1396&se=1&ep=1&view_key=${encodeURIComponent(key)}`
      : 'https://vimeus.com/e/serie?tmdb=1396&se=1&ep=1';
    const animeUrl = key
      ? `https://vimeus.com/e/anime?tmdb=95479&se=1&ep=1&view_key=${encodeURIComponent(key)}`
      : 'https://vimeus.com/e/anime?tmdb=95479&se=1&ep=1';

    const [mRes, sRes, aRes] = await Promise.all([
      rawGet(movieUrl, { Referer: 'https://cinesrc.st/' }),
      rawGet(serieUrl, { Referer: 'https://cinesrc.st/' }),
      rawGet(animeUrl, { Referer: 'https://cinesrc.st/' }),
    ]);

    const mData = parseVimeusData(mRes.text);
    const sData = parseVimeusData(sRes.text);
    const aData = parseVimeusData(aRes.text);

    let resolvedVimeos = null;
    const sampleEmbed = (mData?.embeds || sData?.embeds || []).find((e) => /vimeos/i.test(e?.url || ''));
    if (sampleEmbed?.url) {
      resolvedVimeos = await resolveVimeosEmbed(sampleEmbed.url, 'https://vimeus.com/', http).catch((e) => ({ err: e.message }));
    }

    results.push({
      key: key ? `${key.slice(0, 12)}...(${key.length})` : '(empty)',
      fullKey: key,
      movie: {
        status: mRes.status,
        bytes: mRes.text.length,
        title: mData?.title || null,
        embeds: (mData?.embeds || []).map((e) => ({ server: e.server, host: (() => { try { return new URL(e.url).hostname; } catch { return e.url; } })(), urlSample: String(e.url || '').slice(0, 70) })),
        snippet: mData ? undefined : mRes.text.slice(0, 180).replace(/\s+/g, ' '),
      },
      serie: {
        status: sRes.status,
        bytes: sRes.text.length,
        title: sData?.title || null,
        embedsCount: sData?.embeds?.length || 0,
        servers: (sData?.embeds || []).map((e) => e.server),
      },
      anime: {
        status: aRes.status,
        bytes: aRes.text.length,
        title: aData?.title || null,
        embedsCount: aData?.embeds?.length || 0,
        servers: (aData?.embeds || []).map((e) => e.server),
      },
      vimeosResolved: resolvedVimeos
        ? { ok: Boolean(resolvedVimeos.master), masterHost: resolvedVimeos.master ? new URL(resolvedVimeos.master).hostname : null, subs: resolvedVimeos.subtitles?.length || 0, err: resolvedVimeos.err }
        : null,
    });
  }
  return results;
}

async function probeTmdbHubs() {
  const http = providerHttp(8000, 6);
  const targets = [
    { label: 'videoapi.la movie', url: 'https://videoapi.la/e/movie/533535', ref: 'https://videoapi.la/' },
    { label: 'videoapi.la tv', url: 'https://videoapi.la/e/tv/1396/1/1', ref: 'https://videoapi.la/' },
    { label: 'videoapi.la anime (95479 JJK)', url: 'https://videoapi.la/e/anime/95479/1/1', ref: 'https://videoapi.la/' },
    { label: 'videoapi.la tv (95479 JJK)', url: 'https://videoapi.la/e/tv/95479/1/1', ref: 'https://videoapi.la/' },
    { label: 'videoapp.mov movie (self ref)', url: 'https://videoapp.mov/e/movie/533535', ref: 'https://videoapp.mov/' },
    { label: 'videoapp.mov tv (self ref)', url: 'https://videoapp.mov/e/tv/1396/1/1', ref: 'https://videoapp.mov/' },
    { label: 'videoapp.mov anime (95479)', url: 'https://videoapp.mov/e/anime/95479/1/1', ref: 'https://videoapp.mov/' },
    { label: 'videoapp.zip movie', url: 'https://videoapp.zip/e/movie/533535', ref: 'https://videoapp.zip/' },
    { label: 'cinesrc.st movie', url: 'https://cinesrc.st/embed/movie/533535', ref: 'https://cinesrc.st/' },
  ];

  return Promise.all(targets.map(async (t) => {
    const r = await rawGet(t.url, { Referer: t.ref });
    const iframes = [...r.text.matchAll(/<iframe[^>]+src=["']([^"']+)["']/gi)].map((m) => m[1]);
    let vimeosOk = false;
    let subDub = null;
    if (iframes[0] && /vimeos/i.test(iframes[0])) {
      const embHtml = await rawGet(iframes[0], { Referer: t.ref });
      const sd = /\bsubDub\s*=\s*["']([^"']+)["']/.exec(embHtml.text);
      subDub = sd ? sd[1] : null;
      const v = await resolveVimeosEmbed(iframes[0], t.ref, http).catch(() => null);
      vimeosOk = Boolean(v?.master);
    }
    return {
      label: t.label,
      status: r.status,
      bytes: r.text.length,
      iframes: iframes.map((u) => u.slice(0, 75)),
      subDub,
      vimeosOk,
    };
  }));
}

async function probePoprRestV1Sites() {
  const sites = [
    'https://pelisjuanita.org',
    'https://allcalidad.cc',
    'https://cinehax.org',
    'https://cuevana3.fi',
    'https://pelispedia.nl',
  ];
  const http = providerHttp(8000, 6);
  return Promise.all(sites.map(async (base) => {
    const sRes = await rawGet(`${base}/api/rest/v1/search?q=Deadpool`, { Referer: `${base}/` });
    let json = null;
    try { json = JSON.parse(sRes.text); } catch {}
    const items = json?.data?.items || json?.items || [];
    const first = items.find((i) => i.kind === 'movie') || items[0];
    let playerUrl = null;
    let frame = null;
    let vimeosOk = false;
    if (first?.slug) {
      const cRes = await rawGet(`${base}/api/rest/v1/content/${first.kind || 'movie'}/${encodeURIComponent(first.slug)}`, { Referer: `${base}/` });
      try {
        const cJson = JSON.parse(cRes.text);
        const detail = cJson?.data || cJson;
        playerUrl = detail?.player_url || (detail?.embeds?.[0]?.url) || null;
        if (playerUrl) {
          const pOrigin = new URL(playerUrl).origin;
          const pHtml = await rawGet(playerUrl, { Referer: `${base}/` });
          const m = /<iframe[^>]+src=["']([^"']+)["']/i.exec(pHtml.text);
          frame = m ? m[1] : (pHtml.text.includes('vimeos') ? playerUrl : null);
          if (frame && /vimeos/i.test(frame)) {
            const v = await resolveVimeosEmbed(frame, `${pOrigin}/`, http).catch(() => null);
            vimeosOk = Boolean(v?.master);
          }
        }
      } catch {}
    }
    return {
      base,
      searchStatus: sRes.status,
      itemsCount: items.length,
      firstSlug: first?.slug || null,
      firstTmdb: first?.tmdb_id || null,
      playerUrl: playerUrl ? playerUrl.slice(0, 70) : null,
      frame: frame ? frame.slice(0, 70) : null,
      vimeosOk,
    };
  }));
}

async function probeVimeosJsonSites() {
  const movieResolved = { mediaType: 'movie', title: 'Deadpool & Wolverine', altTitle: 'Deadpool y Lobezno', year: 2024, tmdbId: 533535 };
  const serieResolved = { mediaType: 'series', title: 'Breaking Bad', year: 2008, season: 1, episode: 1, tmdbId: 1396 };

  const mega1080 = createVimeosJsonProvider({
    key: 'mega1080',
    name: 'Mega1080',
    base: 'https://mega1080.me',
    api: 'https://mega1080.me/api/rest',
    dialect: 'rest',
    maxRequests: 10,
  });

  const checks = [
    { name: 'lamovie.org (movie)', fn: () => searchLaMovie(movieResolved.title, movieResolved, movieResolved.title, 8000) },
    { name: 'lamovie.org (series)', fn: () => searchLaMovie(serieResolved.title, serieResolved, serieResolved.title, 8000) },
    { name: 'allcalidad.re (movie)', fn: () => searchAllcalidad(movieResolved.title, movieResolved, movieResolved.title, 8000) },
    { name: 'allcalidad.re (series)', fn: () => searchAllcalidad(serieResolved.title, serieResolved, serieResolved.title, 8000) },
    { name: 'fanpelis.to (movie)', fn: () => searchFanpelis(movieResolved.title, movieResolved, movieResolved.title, 8000) },
    { name: 'fanpelis.to (series)', fn: () => searchFanpelis(serieResolved.title, serieResolved, serieResolved.title, 8000) },
    { name: 'mega1080.me (movie)', fn: () => mega1080.search(movieResolved.title, movieResolved, movieResolved.title, 8000) },
  ];

  // Also check raw mega1080 embeds & seriesyonkis.cx
  const rawChecksPromise = Promise.all([
    rawGet('https://mega1080.me/api/rest/search?post_type=movies&query=Deadpool&posts_per_page=5', { Referer: 'https://mega1080.me/' }),
    rawGet('https://seriesyonkis.cx/wp-api/v1/search?q=Breaking+Bad&page=1&postType=any&postsPerPage=5', { Referer: 'https://seriesyonkis.cx/' }),
    rawGet('https://fanpelis.to/api/rest/listing?page=1&posts_per_page=3&post_type=movies', { Referer: 'https://fanpelis.to/' }),
  ]);

  const [providerResults, rawChecks] = await Promise.all([
    Promise.all(checks.map(async (c) => {
      try {
        const out = await c.fn();
        return {
          name: c.name,
          hits: out?.hits?.length || 0,
          reason: out?.reason || out?.skipped || null,
          notes: out?.notes || null,
          sample: out?.hits?.[0] ? { url: out.hits[0].url.slice(0, 70), audio: out.hits[0].audioLabel, quality: out.hits[0].quality } : null,
        };
      } catch (err) {
        return { name: c.name, error: err?.message || String(err) };
      }
    })),
    rawChecksPromise,
  ]);

  // Inspect mega1080 player raw if search worked
  let megaPlayerSample = null;
  try {
    const mj = JSON.parse(rawChecks[0].text);
    const firstId = mj?.data?.posts?.[0]?._id;
    if (firstId) {
      const mp = await rawGet(`https://mega1080.me/api/rest/player?post_id=${firstId}&_any=1`, { Referer: 'https://mega1080.me/' });
      megaPlayerSample = mp.text.slice(0, 350);
    }
  } catch {}

  return {
    providerResults,
    rawStatuses: [
      { site: 'mega1080.me search', status: rawChecks[0].status, snippet: rawChecks[0].text.slice(0, 180), playerSample: megaPlayerSample },
      { site: 'seriesyonkis.cx wp-api', status: rawChecks[1].status, snippet: rawChecks[1].text.slice(0, 180) },
      { site: 'fanpelis.to listing', status: rawChecks[2].status, snippet: rawChecks[2].text.slice(0, 180) },
    ],
  };
}

const peelink = await probePeelinkForViewKeys();
const [vimeus, hubs, poprSites, jsonSites] = await Promise.all([
  probeVimeusDirect(peelink.viewKeys),
  probeTmdbHubs(),
  probePoprRestV1Sites(),
  probeVimeosJsonSites(),
]);

const report = { timestamp: new Date().toISOString(), peelink, vimeus, hubs, poprSites, jsonSites };
const text = JSON.stringify(report, null, 2);
console.log('=== VIMEUS ECOSYSTEM PROBE START ===');
console.log(text);
console.log('=== VIMEUS ECOSYSTEM PROBE END ===');

await fs.mkdir('.probe', { recursive: true });
await fs.writeFile('.probe/vimeus-ecosystem.json', text, 'utf8');
