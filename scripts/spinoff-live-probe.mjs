#!/usr/bin/env node
/**
 * Sonda E2E en vivo de `worker.mjs` (v2.3.0) contra `spinoff.link/pelis/`
 * (LaMovieBot), Cinemeta y Kitsu para películas, series y anime.
 */

import fs from 'node:fs';
import worker from '../worker.mjs';

const ORIGIN = 'https://ramdonlatam.noe359866.workers.dev';
const OUT = '.probe/spinoff-live.md';
const lines = [];
const say = (s = '') => { lines.push(s); console.log(s); };

function redact(u) {
  try {
    const parsed = new URL(u);
    return `${parsed.origin}${parsed.pathname}${parsed.search ? '?<firmado>' : ''}`;
  } catch {
    return String(u || '').slice(0, 80);
  }
}

async function callWorker(pathname) {
  const t0 = Date.now();
  const res = await worker.fetch(new Request(`${ORIGIN}${pathname}`), {}, { waitUntil() {} });
  const json = await res.json();
  return { status: res.status, ms: Date.now() - t0, json };
}

(async () => {
  say('# Sonda E2E en vivo: Worker v2.3.0 + SpinFlix (`spinoff.link/pelis/`)');
  say(`Fecha: ${new Date().toISOString()}`);
  say('');

  // 1. Manifest
  const mf = await callWorker('/manifest.json');
  say('## 1. `/manifest.json`');
  say(`- HTTP **${mf.status}** (${mf.ms} ms) · version=\`${mf.json.version}\` · types=\`${JSON.stringify(mf.json.types)}\` · catalogs=**${mf.json.catalogs?.length}**`);
  say('');

  // 2. Los 3 catálogos SpinFlix (Películas, Series, Anime)
  say('## 2. Catálogos en vivo (`Películas`, `Series`, `Anime`)');
  for (const [type, id] of [['movie', 'spfx_peliculas'], ['series', 'spfx_series'], ['series', 'spfx_animes']]) {
    const c = await callWorker(`/catalog/${type}/${id}.json`);
    const metas = c.json?.metas || [];
    const first = metas[0];
    say(`- \`/catalog/${type}/${id}.json\` → HTTP **${c.status}** (${c.ms} ms) · metas=**${metas.length}** · primero=\`${first?.name || '—'}\` (\`${first?.id || '—'}\`)`);
  }
  say('');

  // 3. Ficha /meta de Power Rangers (spfx:serie:power-rangers-1993)
  const metaPR = await callWorker('/meta/series/spfx:serie:power-rangers-1993.json');
  const videosPR = metaPR.json?.meta?.videos || [];
  say('## 3. Ficha `/meta/series/spfx:serie:power-rangers-1993.json`');
  say(`- HTTP **${metaPR.status}** (${metaPR.ms} ms) · name=\`${metaPR.json?.meta?.name}\` · episodios=**${videosPR.length}** · primero=\`${videosPR[0]?.id}\``);
  say('');

  // 4. Resolución de streams en vivo (Películas, Series y Anime por ID nativo, Cinemeta IMDb y Kitsu)
  say('## 4. Resolución de `/stream` en vivo (Películas, Series y Anime)');
  const streamCases = [
    ['Serie directa (Power Rangers 1x1)', '/stream/series/spfx:serie:power-rangers-1993:1:1.json'],
    ['Serie vía Cinemeta IMDb (tt0106064:1:1 → Power Rangers)', '/stream/series/tt0106064:1:1.json'],
    ['Película vía Cinemeta IMDb (tt6263850 → Deadpool & Wolverine)', '/stream/movie/tt6263850.json'],
    ['Anime directo (Boruto 1x1)', '/stream/series/spfx:anime:boruto-naruto-next-generations-2017:1:1.json'],
    ['Anime vía Kitsu (kitsu:13569:1 → Boruto 1x1)', '/stream/series/kitsu:13569:1.json'],
  ];

  let failures = 0;
  for (const [label, path] of streamCases) {
    const s = await callWorker(path);
    const streams = s.json?.streams || [];
    const s0 = streams[0];
    if (!streams.length) failures++;
    say(`- **${label}** (\`${path}\`): HTTP **${s.status}** (${s.ms} ms) · streams=**${streams.length}**${s0 ? ` · \`${s0.name}\` · \`${redact(s0.url)}\`` : ' · SIN STREAMS'}`);
  }

  if (failures > 0) {
    say(`\nADVERTENCIA: ${failures} caso(s) sin streams.`);
    process.exitCode = 1;
  }
})().catch((err) => {
  say(`ERROR FATAL: ${err.message}`);
  process.exitCode = 1;
}).finally(() => {
  fs.mkdirSync('.probe', { recursive: true });
  fs.writeFileSync(OUT, lines.join('\n') + '\n');
});
