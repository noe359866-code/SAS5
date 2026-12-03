#!/usr/bin/env node
// Sonda de diagnóstico para flixlatam.com en GitHub Actions.
const fs = require('node:fs');

const BASE = 'https://flixlatam.com';
const SAMPLE = `${BASE}/serie/trinity-YL3Mgt`;
const headers = { 'User-Agent': 'Mozilla/5.0', Accept: 'text/html,*/*' };

async function get(url) {
  return fetch(url, { headers, signal: AbortSignal.timeout(30000) });
}

async function main() {
  const res = await get(SAMPLE);
  const html = await res.text();
  const scripts = [...html.matchAll(/<script[^>]+src=["']([^"']+)["']/gi)].map(m => m[1]);
  const apiHints = [...new Set((html.match(/\/(?:api|wp-api|wp-json|player|embed)[^"'\s<)]*/gi) || []))].slice(0, 20);
  const dataAttrs = [...new Set((html.match(/data-(?:id|post|tmdb|imdb|episode|season|url|src|embed)=["'][^"']+["']/gi) || []))].slice(0, 20);

  const summary = {
    status: res.status,
    htmlLength: html.length,
    scriptsCount: scripts.length,
    scriptsSample: scripts.slice(0, 10),
    apiHints,
    dataAttrs,
  };

  const text = JSON.stringify(summary, null, 2);
  console.log(text);
  if (process.env.GITHUB_STEP_SUMMARY) {
    fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, `### Sonda FlixLatam\n\`\`\`json\n${text}\n\`\`\`\n`);
  }
}

main().catch(err => {
  console.error('Sonda FlixLatam fallida:', err.message);
  process.exitCode = 1;
});
