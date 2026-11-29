#!/usr/bin/env node
import { createRequire } from 'node:module';
import fs from 'node:fs/promises';

const require = createRequire(import.meta.url);
const { resolveVimeosEmbed } = require('../lib/vimeos.js');
const { extractEmbed } = require('../lib/extractors.js');
const { providerHttp } = require('../lib/providerHttp.js');
const { searchLamovie } = require('../lib/sites/lamovie.js');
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

async function probeVimeusNet() {
  const candidates = [
    { name: 'miColita-selfRef', key: '1yb-YttxSw44eJDtfo4dj4zFrY8AkREChMdcEtURohE', ref: 'https://vimeus.net/' },
    { name: 'piru-piruRef', key: 'KThsRRoYzOilpZpoAf-eQMKv1cN3ULOBQxPk6QmeL-A', ref: 'https://piru-tv.vercel.app/' },
    { name: 'piru-selfRef', key: 'KThsRRoYzOilpZpoAf-eQMKv1cN3ULOBQxPk6QmeL-A', ref: 'https://vimeus.net/' },
    { name: 'canal-canalRef', key: '-cDmA0w7jgrm91zCZcpj_o9BzcP4hxnBqAOTh1ckDUM', ref: 'https://canal-sable.vercel.app/' },
    { name: 'canal-selfRef', key: '-cDmA0w7jgrm91zCZcpj_o9BzcP4hxnBqAOTh1ckDUM', ref: 'https://vimeus.net/' },
    { name: 'lolapp-selfRef', key: 'KUDU-EYQ76rbZwNu7hun16C4HX0K6qy77hZw4CaveiI', ref: 'https://vimeus.net/' },
    { name: 'juampi-selfRef', key: 'ttapaNFkp2YbIFMawxmnqCPcs0pRVzbjrI5r1-da5M4', ref: 'https://vimeus.net/' },
  ];

  const keyTests = await Promise.all(candidates.map(async (c) => {
    const url = `https://vimeus.net/e/movie?tmdb=533535&view_key=${encodeURIComponent(c.key)}`;
    const r = await rawGet(url, { Referer: c.ref });
    const data = parseVimeusData(r.text);
    return {
      name: c.name,
      status: r.status,
      bytes: r.text.length,
      hasData: Boolean(data),
      title: data?.title || null,
      embeds: (data?.embeds || []).map((e) => ({ server: e.server, url: e.url })),
      snippet: data ? undefined : r.text.slice(0, 160).replace(/\s+/g, ' '),
    };
  }));

  // Pick first working candidate to test movie(imdb), serie(tmdb/imdb), anime(tmdb/imdb), and full embed resolution!
  const winner = candidates.find((_, idx) => keyTests[idx].hasData) || candidates[0];
  const http = providerHttp(8000, 10);

  const endpointUrls = {
    movieTmdb: `https://vimeus.net/e/movie?tmdb=533535&view_key=${encodeURIComponent(winner.key)}`,
    movieImdb: `https://vimeus.net/e/movie?imdb=tt6263850&view_key=${encodeURIComponent(winner.key)}`,
    serieTmdb: `https://vimeus.net/e/serie?tmdb=1396&se=1&ep=1&view_key=${encodeURIComponent(winner.key)}`,
    serieImdb: `https://vimeus.net/e/serie?imdb=tt0903747&se=1&ep=1&view_key=${encodeURIComponent(winner.key)}`,
    animeTmdb: `https://vimeus.net/e/anime?tmdb=95479&se=1&ep=1&view_key=${encodeURIComponent(winner.key)}`,
    animeImdb: `https://vimeus.net/e/anime?imdb=tt12343534&se=1&ep=1&view_key=${encodeURIComponent(winner.key)}`,
    animeOnSerieTmdb: `https://vimeus.net/e/serie?tmdb=95479&se=1&ep=1&view_key=${encodeURIComponent(winner.key)}`,
    missing404: `https://vimeus.net/e/movie?tmdb=999999999&view_key=${encodeURIComponent(winner.key)}`,
  };

  const endpointEntries = await Promise.all(Object.entries(endpointUrls).map(async ([k, u]) => {
    const r = await rawGet(u, { Referer: winner.ref });
    const data = parseVimeusData(r.text);
    const resolvedEmbeds = [];
    for (const emb of (data?.embeds || []).slice(0, 5)) {
      if (/vimeos/i.test(emb.url)) {
        const v = await resolveVimeosEmbed(emb.url, 'https://vimeus.net/', http).catch((e) => ({ err: e.message }));
        resolvedEmbeds.push({ server: emb.server, url: emb.url.slice(0, 65), ok: Boolean(v?.master), master: v?.master?.slice(0, 75), subs: v?.subtitles?.length || 0, err: v?.err });
      } else {
        const ex = await extractEmbed(emb.url, { timeoutMs: 6000, referer: 'https://vimeus.net/' }).catch((e) => ({ ok: false, err: e.message }));
        resolvedEmbeds.push({ server: emb.server, url: emb.url.slice(0, 65), ok: Boolean(ex?.ok), sources: ex?.sources?.map((s) => ({ kind: s.kind, url: s.url.slice(0, 70) })) });
      }
    }
    return [k, { status: r.status, dataKeys: data ? Object.keys(data) : null, title: data?.title || null, embedsRaw: data?.embeds || [], resolvedEmbeds }];
  }));

  return { keyTests, winnerName: winner.name, endpoints: Object.fromEntries(endpointEntries) };
}

async function probeOtherVimeusSites() {
  const mega1080 = createVimeosJsonProvider({
    key: 'mega1080', name: 'Mega1080', base: 'https://mega1080.me', api: 'https://mega1080.me/api/rest', dialect: 'rest', maxRequests: 10,
  });
  const seriesyonkis = createVimeosJsonProvider({
    key: 'seriesyonkis', name: 'SeriesYonkis', base: 'https://seriesyonkis.cx', api: 'https://seriesyonkis.cx/wp-api/v1', dialect: 'wpa', maxRequests: 10,
  });

  const movieDeadpool = { mediaType: 'movie', title: 'Deadpool & Wolverine', altTitle: 'Deadpool y Lobezno', year: 2024, tmdbId: 533535 };
  const movieInception = { mediaType: 'movie', title: 'Inception', altTitle: 'El Origen', year: 2010, tmdbId: 27205 };
  const serieBB = { mediaType: 'series', title: 'Breaking Bad', year: 2008, season: 1, episode: 1, tmdbId: 1396 };
  const animeJJK = { mediaType: 'series', title: 'Jujutsu Kaisen', year: 2020, season: 1, episode: 1, tmdbId: 95479 };

  const tasks = [
    ['lamovie:movie', () => searchLamovie(movieDeadpool.title, movieDeadpool, movieDeadpool.title, 8000)],
    ['lamovie:serie', () => searchLamovie(serieBB.title, serieBB, serieBB.title, 8000)],
    ['lamovie:anime', () => searchLamovie(animeJJK.title, animeJJK, animeJJK.title, 8000)],
    ['allcalidad.re:movie', () => searchAllcalidad(movieDeadpool.title, movieDeadpool, movieDeadpool.title, 8000)],
    ['allcalidad.re:serie', () => searchAllcalidad(serieBB.title, serieBB, serieBB.title, 8000)],
    ['mega1080:movie', () => mega1080.search(movieDeadpool.title, movieDeadpool, movieDeadpool.title, 8000)],
    ['mega1080:serie', () => mega1080.search(serieBB.title, serieBB, serieBB.title, 8000)],
    ['seriesyonkis:movie', () => seriesyonkis.search(movieDeadpool.title, movieDeadpool, movieDeadpool.title, 8000)],
    ['seriesyonkis:serie', () => seriesyonkis.search(serieBB.title, serieBB, serieBB.title, 8000)],
    ['fanpelis:inception', () => searchFanpelis(movieInception.title, movieInception, movieInception.title, 8000)],
    ['fanpelis:serie', () => searchFanpelis(serieBB.title, serieBB, serieBB.title, 8000)],
  ];

  const [siteResults, pjCom, syRawPlayer] = await Promise.all([
    Promise.all(tasks.map(async ([label, fn]) => {
      try {
        const out = await fn();
        return {
          label,
          hits: out?.hits?.length || 0,
          reason: out?.reason || null,
          sample: (out?.hits || []).slice(0, 2).map((h) => ({ url: h.url.slice(0, 75), audio: h.audioLabel, quality: h.quality })),
        };
      } catch (e) {
        return { label, error: e.message };
      }
    })),
    rawGet('https://pelisjuanita.com/'),
    rawGet('https://seriesyonkis.cx/wp-api/v1/player?postId=28520', { Referer: 'https://seriesyonkis.cx/' }),
  ]);

  const pjComVimeus = [...pjCom.text.matchAll(/https?:\/\/[^\s"'<>]*vimeus[^\s"'<>]*/gi)].map((m) => m[0]);
  return {
    siteResults,
    pelisjuanitaCom: { status: pjCom.status, bytes: pjCom.text.length, vimeusMatches: pjComVimeus, title: (/<title>([^<]+)<\/title>/i.exec(pjCom.text) || [])[1] || null },
    seriesyonkisRawPlayer: { status: syRawPlayer.status, snippet: syRawPlayer.text.slice(0, 350) },
  };
}

const [vimeusNet, others] = await Promise.all([
  probeVimeusNet(),
  probeOtherVimeusSites(),
]);

const report = { timestamp: new Date().toISOString(), vimeusNet, others };
await fs.mkdir('.probe', { recursive: true });
await fs.writeFile('.probe/vimeus-ecosystem.json', JSON.stringify(report, null, 2), 'utf8');
console.log('Done probe v2');
