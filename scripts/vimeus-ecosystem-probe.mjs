#!/usr/bin/env node
import { createRequire } from 'node:module';
import fs from 'node:fs/promises';
import worker from '../worker.mjs';

const require = createRequire(import.meta.url);
const cache = require('../lib/cache.js');

const realFetch = globalThis.fetch;

const cases = [
  { label: 'Movie IMDb (Deadpool & Wolverine)', path: '/stream/movie/tt6263850.json' },
  { label: 'Movie TMDB direct without API key (Matrix)', path: '/stream/movie/tmdb%3Amovie%3A603.json' },
  { label: 'Series IMDb (Breaking Bad S1E1)', path: '/stream/series/tt0903747%3A1%3A1.json' },
  { label: 'Series TMDB direct without API key (Breaking Bad S1E1)', path: '/stream/series/tmdb%3Atv%3A1396%3A1%3A1.json' },
  { label: 'Series SpinFlix (Power Rangers S1E1)', path: '/stream/series/spfx%3Aserie%3Apower-rangers-1993%3A1%3A1.json' },
  { label: 'Anime Kitsu (Jujutsu Kaisen E1)', path: '/stream/series/kitsu%3A42765%3A1.json' },
];

const results = [];
for (const c of cases) {
  cache.deletePrefix('');
  let subrequests = 0;
  const hosts = new Map();
  globalThis.fetch = async (input, init) => {
    subrequests += 1;
    try {
      const h = new URL(typeof input === 'string' ? input : input.url).hostname;
      hosts.set(h, (hosts.get(h) || 0) + 1);
    } catch {}
    return realFetch(input, init);
  };

  const t0 = Date.now();
  const res = await worker.fetch(new Request(`https://ramdonlatam.noe359866.workers.dev${c.path}`), {}, {});
  const elapsedMs = Date.now() - t0;
  const body = await res.json();
  const streams = body?.streams || [];
  results.push({
    label: c.label,
    status: res.status,
    elapsedMs,
    coldSubrequests: subrequests,
    underCloudflare50Limit: subrequests < 50,
    streamCount: streams.length,
    streamNames: streams.map((s) => s.name),
    hosts: Object.fromEntries(hosts),
  });
}
globalThis.fetch = realFetch;

const report = { timestamp: new Date().toISOString(), results };
await fs.mkdir('.probe', { recursive: true });
await fs.writeFile('.probe/vimeus-ecosystem.json', JSON.stringify(report, null, 2), 'utf8');
console.log(JSON.stringify(report, null, 2));

if (results.some((r) => r.status !== 200 || !r.underCloudflare50Limit || r.streamCount === 0)) {
  process.exitCode = 1;
}
