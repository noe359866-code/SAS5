#!/usr/bin/env node
// Sonda de diagnóstico ampliada para flixlatam.com en GitHub Actions.
const fs = require('node:fs');

const BASE = 'https://flixlatam.com';
const URLS = [
  `${BASE}/`,
  `${BASE}/serie/trinity-YL3Mgt`,
  `${BASE}/wp-json/`,
  `${BASE}/api/`,
];

const headers = {
  'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
  Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
  'Accept-Language': 'es-ES,es;q=0.9,en;q=0.8',
};

async function probeUrl(url) {
  try {
    const res = await fetch(url, { headers, signal: AbortSignal.timeout(20000) });
    const text = await res.text();
    const scripts = [...text.matchAll(/<script[^>]+src=["']([^"']+)["']/gi)].map(m => m[1]).slice(0, 10);
    const apiHints = [...new Set((text.match(/\/(?:api|wp-api|wp-json|player|embed)[^"'\s<)]*/gi) || []))].slice(0, 15);
    return {
      url,
      status: res.status,
      server: res.headers.get('server'),
      cfMitigated: res.headers.get('cf-mitigated'),
      contentType: res.headers.get('content-type'),
      length: text.length,
      scripts,
      apiHints,
    };
  } catch (err) {
    return { url, error: err.message };
  }
}

async function main() {
  const results = [];
  for (const url of URLS) {
    results.push(await probeUrl(url));
  }
  const out = JSON.stringify(results, null, 2);
  console.log(out);
  if (process.env.GITHUB_STEP_SUMMARY) {
    fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, `### Sonda FlixLatam\n\`\`\`json\n${out}\n\`\`\`\n`);
  }
}

main();
