#!/usr/bin/env node
/**
 * Verificación end-to-end en vivo del Worker `v2.4.0` (`worker.mjs`)
 * midiendo subrequests reales (límite Cloudflare Free < 50), formatos
 * entregados (MP4 / HLS / P2P) y respuesta HTTP Range en los enlaces MP4.
 */

import fs from 'node:fs';
import worker from '../worker.mjs';
import cache from '../lib/cache.js';

const OUT = '.probe/mp4-servers-live.md';
const lines = [];
const say = (s = '') => { lines.push(s); console.log(s); };
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';

const realFetch = globalThis.fetch;

async function callWorkerCounted(pathname) {
  cache.deletePrefix('');
  let subrequests = 0;
  globalThis.fetch = async (input, init) => {
    subrequests += 1;
    return realFetch(input, init);
  };
  const t0 = Date.now();
  try {
    const res = await worker.fetch(
      new Request(`https://ramdonlatam.noe359866.workers.dev${pathname}`),
      {},
      { waitUntil() {} },
    );
    const data = await res.json();
    return { status: res.status, ms: Date.now() - t0, subrequests, data };
  } finally {
    globalThis.fetch = realFetch;
  }
}

async function verifyMp4Range(stream) {
  const headers = {
    'User-Agent': UA,
    Range: 'bytes=0-1023',
    ...(stream?.behaviorHints?.proxyHeaders?.request || {}),
  };
  try {
    const res = await realFetch(stream.url, {
      redirect: 'follow',
      headers,
      signal: AbortSignal.timeout(8000),
    });
    const ct = res.headers.get('content-type') || '';
    const cr = res.headers.get('content-range') || '';
    await res.body?.cancel?.();
    return `HTTP ${res.status} ct="${ct}" cr="${cr}"`;
  } catch (err) {
    return `ERR ${err?.message || err}`;
  }
}

(async () => {
  say('# Verificación en vivo de `worker.mjs` v2.4.0 (MP4 + Multi-Servidor + P2P)');
  say(`Fecha: ${new Date().toISOString()}`);
  say('');

  const cases = [
    ['Película (SpinFlix ID): Deadpool & Wolverine', '/stream/movie/spfx:pelicula:deadpool-wolverine-2024.json'],
    ['Serie (SpinFlix ID): Power Rangers 1x1', '/stream/series/spfx:serie:power-rangers-1993:1:1.json'],
    ['Serie (IMDb ID): Power Rangers tt0106064:1:1', '/stream/series/tt0106064:1:1.json'],
    ['Anime (IMDb ID): Naruto tt0409591:1:1', '/stream/series/tt0409591:1:1.json'],
    ['Anime (Kitsu ID): Solo Leveling kitsu:46231:1', '/stream/series/kitsu:46231:1.json'],
  ];

  for (const [label, path] of cases) {
    say(`## ${label} (\`${path}\`)`);
    const out = await callWorkerCounted(path);
    const streams = out.data?.streams || [];
    say(`- HTTP **${out.status}** en **${out.ms} ms** · subrequests=**${out.subrequests}/50** · streams=**${streams.length}**`);
    for (const s of streams) {
      const host = s.url ? (() => { try { return new URL(s.url).hostname; } catch { return ''; } })() : `btih:${s.infoHash?.slice(0, 12)}…`;
      const firstTitleLine = String(s.title || '').replace(/\n/g, ' | ');
      let probeNote = '';
      if (s.url && s.name.includes('MP4')) {
        probeNote = ` → **[Range: ${await verifyMp4Range(s)}]**`;
      }
      say(`  - \`${s.name}\` · \`${host}\` · ${firstTitleLine}${probeNote}`);
    }
    say('');
  }
})().finally(() => {
  fs.mkdirSync('.probe', { recursive: true });
  fs.writeFileSync(OUT, lines.join('\n') + '\n');
});
