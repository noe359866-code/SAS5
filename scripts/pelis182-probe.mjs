#!/usr/bin/env node
'use strict';

// Live probe for the Pelis182 adapter. It deliberately logs only provider,
// host, format, and status—not media URLs or signed query parameters.
import fs from 'node:fs';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { searchPelis182 } = require('../lib/sites/pelis182.js');
const { UA } = require('../lib/extractors.js');

const samples = [
  { title: 'La caída de la ballena', mediaType: 'movie' },
  { title: 'Black Mirror', year: 2025, mediaType: 'series', season: 7, episode: 1 },
];

function mediaKind(url) {
  try {
    const parsed = new URL(url);
    const path = parsed.pathname.toLowerCase();
    if (/\.m3u8$/.test(path) || [...parsed.searchParams.values()].includes('.m3u8')) return 'hls';
    if (/\.(?:mp4|m4v)$/.test(path)) return 'mp4';
  } catch { /* invalid candidate */ }
  return 'other';
}

async function readPrefix(response, maxBytes = 32768) {
  if (!response?.body) return '';
  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let text = '';
  let bytes = 0;
  try {
    while (bytes < maxBytes) {
      const { done, value } = await reader.read();
      if (done) break;
      bytes += value.byteLength;
      text += decoder.decode(value, { stream: true });
    }
  } finally {
    await reader.cancel().catch(() => {});
  }
  return text + decoder.decode();
}

async function main() {
  const rows = [];
  for (const sample of samples) {
    let result;
    try {
      result = await searchPelis182(sample.title, sample, sample.title, 18000);
    } catch (err) {
      result = { hits: [], reason: err?.challenge ? 'challenge' : err?.status ? `http-${err.status}` : 'fetch-error' };
    }
    const hits = Array.isArray(result?.hits) ? result.hits : [];
    const summaries = [];
    for (const hit of hits.slice(0, 4)) {
      const kind = mediaKind(hit.url);
      let manifest = 'not-checked';
      if (kind === 'hls') {
        try {
          const response = await fetch(hit.url, {
            headers: { 'User-Agent': UA, Accept: '*/*', Referer: 'https://paulinito.com/' },
            signal: AbortSignal.timeout(8000),
          });
          const prefix = await readPrefix(response);
          manifest = !response.ok ? `http-${response.status}` : /#EXTM3U/.test(prefix) ? 'hls-playlist' : 'not-m3u8';
        } catch (err) { manifest = err?.name === 'TimeoutError' ? 'timeout' : 'fetch-error'; }
      }
      let host = 'unknown';
      try { host = new URL(hit.url).hostname; } catch { /* keep unknown */ }
      summaries.push({ host, format: kind, quality: hit.resolution || hit.quality || 'unspecified', audio: hit.audioLabel || 'unknown', manifest });
    }
    rows.push({ title: sample.title, type: sample.mediaType, hits: hits.length, reason: result?.reason || result?.skipped || null, sources: summaries });
  }

  const output = JSON.stringify(rows, null, 2);
  console.log(output);
  if (process.env.GITHUB_STEP_SUMMARY) {
    fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, `### Pelis182 live probe\n\`\`\`json\n${output}\n\`\`\`\n`);
  }
}

main().catch((err) => {
  console.error('Pelis182 live probe failed:', err?.name || 'error');
  process.exitCode = 1;
});
