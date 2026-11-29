#!/usr/bin/env node
import fs from 'node:fs';

const BASE = 'https://ultrapelishd.com';
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';

const lines = [];
const log = (s = '') => { lines.push(s); console.log(s); };

const jar = new Map();
function mergeSetCookies(setCookieHeaders = []) {
  for (const raw of setCookieHeaders) {
    const first = String(raw || '').split(';')[0];
    const eq = first.indexOf('=');
    if (eq > 0) {
      const k = first.slice(0, eq).trim();
      const v = first.slice(eq + 1).trim();
      if (v && v !== 'deleted') jar.set(k, v);
    }
  }
}
function cookieHeader() {
  return [...jar.entries()].map(([k, v]) => `${k}=${v}`).join('; ');
}
function evalJsfuckNumber(expr) {
  const groups = [...expr.matchAll(/\(([^()]+)\)/g)].map((m) => m[1]);
  return Number(groups.map((g) => (g.match(/!\+\[\]|!!\[\]/g) || []).length).join(''));
}
function solveImunify360(html) {
  if (!/wsidchk/.test(html)) return null;
  const arrMatch = /var\s+[a-zA-Z0-9_$]+\s*=\s*\[((?:["'][^"']*["']\s*,?\s*)+)\]/.exec(html);
  const subMatch = /=\s*[a-zA-Z0-9_$]+\s*-\s*(0x[0-9a-fA-F]+|\d+)/.exec(html);
  if (!arrMatch || !subMatch) return null;
  const rawArr = [...arrMatch[1].matchAll(/["']([^"']*)["']/g)].map((m) => m[1]);
  const baseOffset = Number(subMatch[1]);
  const aliasMaps = {};
  for (const m of html.matchAll(/var\s+([a-zA-Z0-9_$]+)\s*=\s*\{((?:[a-zA-Z0-9_$]+\s*:\s*(?:0x[0-9a-fA-F]+|\d+)\s*,?\s*)+)\}/g)) {
    const map = {};
    for (const kv of m[2].matchAll(/([a-zA-Z0-9_$]+)\s*:\s*(0x[0-9a-fA-F]+|\d+)/g)) map[kv[1]] = Number(kv[2]);
    aliasMaps[m[1]] = map;
  }
  const elseIdx = html.indexOf('}else ');
  const elseBlock = elseIdx >= 0 ? html.slice(elseIdx) : html;
  let passId = null;
  for (let shift = 0; shift < rawArr.length; shift++) {
    const cand = rawArr.slice(shift).concat(rawArr.slice(0, shift));
    const e = (ref) => {
      const t = ref.trim();
      if (/^(?:0x[0-9a-fA-F]+|\d+)$/.test(t)) return cand[Number(t) - baseOffset] ?? '';
      const dot = /^([a-zA-Z0-9_$]+)\.([a-zA-Z0-9_$]+)$/.exec(t);
      if (dot && aliasMaps[dot[1]] && aliasMaps[dot[1]][dot[2]] != null) return cand[aliasMaps[dot[1]][dot[2]] - baseOffset] ?? '';
      return '';
    };
    let hasDisplayNone = false;
    let candidateHex = null;
    for (const expr of elseBlock.matchAll(/=\s*((?:(?:[a-zA-Z0-9_$]+\([^)]+\)|["'][^"']*["'])\s*\+\s*)+(?:[a-zA-Z0-9_$]+\([^)]+\)|["'][^"']*["']))/g)) {
      let built = '';
      for (const p of expr[1].split('+').map((x) => x.trim())) {
        const lit = /^["']([^"']*)["']$/.exec(p);
        if (lit) built += lit[1];
        else { const call = /^[a-zA-Z0-9_$]+\(([^)]+)\)$/.exec(p); if (call) built += e(call[1]); }
      }
      if (built === 'display:none;') hasDisplayNone = true;
      if (/^[0-9a-f]{32}$/i.test(built)) candidateHex = built;
    }
    if (hasDisplayNone && candidateHex) { passId = candidateHex; break; }
  }
  if (!passId) return null;
  const nums = [...html.matchAll(/\+\(\([!+\[\]\s()]+\)\)/g)].map((m) => evalJsfuckNumber(m[0]));
  const actionPath = /["'](\/z[0-9a-f]{20,60})["']/.exec(html)?.[1];
  const pdata = /=\s*["'](https?%3A%2F%2F[^"']+)["']/.exec(html)?.[1];
  const ts = /\bname["'\]]*\s*=\s*["']ts["'][\s\S]{0,80}?=\s*["'](\d{9,12})["']/.exec(html)?.[1]
    || /["']ts["']\s*,\s*["'](\d{9,12})["']/.exec(html)?.[1];
  if (!actionPath || !pdata || !ts || nums.length < 2) return null;
  return { actionPath, params: { wsidchk: String(nums[0] + nums[1]), pdata, id: passId, ts, cttl: '0' } };
}
async function rawFetch(url, opts = {}) {
  const ck = cookieHeader();
  const res = await fetch(url, {
    method: opts.method || 'GET',
    redirect: 'manual',
    headers: {
      'User-Agent': UA,
      Accept: opts.accept || 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
      'Accept-Language': 'es-MX,es;q=0.9,en;q=0.8',
      ...(ck ? { Cookie: ck } : {}),
      ...(opts.headers || {}),
    },
    body: opts.body,
  });
  const setCookies = typeof res.headers.getSetCookie === 'function' ? res.headers.getSetCookie() : [];
  mergeSetCookies(setCookies);
  const text = await res.text();
  return { status: res.status, location: res.headers.get('location') || '', ct: res.headers.get('content-type') || '', text };
}
async function smartFetch(url, opts = {}) {
  let cur = url;
  for (let hop = 0; hop < 5; hop++) {
    const r = await rawFetch(cur, opts);
    if (r.status >= 300 && r.status < 400 && r.location) { cur = new URL(r.location, cur).href; continue; }
    const solved = solveImunify360(r.text);
    if (solved) {
      const qs = new URLSearchParams(solved.params).toString();
      await rawFetch(`${new URL(cur).origin}${solved.actionPath}?${qs}`, { headers: { Referer: cur } });
      continue;
    }
    return { ...r, finalUrl: cur };
  }
  return rawFetch(cur, opts);
}

(async () => {
  log('# Sonda 4: Todos los scripts y mecanismo `watch-api-*` / `watch-source-*`');
  log('');

  for (const pagePath of [
    '/movie/la-odisea-2026',
    '/movie/deadpool-wolverine-2024',
    '/series/breaking-bad/season/1/episode/1',
  ]) {
    const p = await smartFetch(`${BASE}${pagePath}`);
    log(`## Página \`${pagePath}\` (status=${p.status}, len=${p.text.length})`);

    // 1. Todas las ocurrencias de watch-api o watch-source
    const watchRefs = [...p.text.matchAll(/.{0,120}(?:watch-api|watch-source|data-embed|data-pass|\/api\/watch|\/api\/source|\/api\/embed|\/api\/player).{0,180}/gi)]
      .map((m) => m[0].replace(/\s+/g, ' ').trim());
    log(`### Referencias watch/embed (${watchRefs.length}):`);
    for (const r of watchRefs.slice(0, 25)) log(`- \`${r}\``);

    // 2. Todos los <script> (con src o inline) de la página!
    const scripts = [...p.text.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)];
    log(`### Todos los <script> (${scripts.length}):`);
    for (let i = 0; i < scripts.length; i++) {
      const attrs = scripts[i][1].trim();
      const body = scripts[i][2].trim();
      if (attrs.includes('application/ld+json')) continue;
      log(`#### Script #${i} \`<script ${attrs}>\` (${body.length}c)`);
      if (body) {
        log('```js');
        log(body.slice(0, 4000));
        log('```');
      }
    }
    log('');
  }

  // 3. Descargar todos los scripts externos propios referenciados en /movie/la-odisea-2026
  const odisea = await smartFetch(`${BASE}/movie/la-odisea-2026`);
  const extUrls = new Set();
  for (const m of odisea.text.matchAll(/(?:src|import\s*\()\s*["']([^"']+\.js[^"']*)["']/gi)) {
    const u = new URL(m[1], BASE).href;
    if (u.startsWith(BASE) && !/main\.js|player\.js|search\.js|lists\.js|members\.js|mmz\.js/.test(u)) {
      extUrls.add(u);
    }
  }
  for (const u of extUrls) {
    const jr = await smartFetch(u, { accept: '*/*' });
    log(`## Script externo \`${u}\` (${jr.status} · ${jr.text.length}c)`);
    log('```js');
    log(jr.text.slice(0, 25000));
    log('```');
    log('');
  }
})().catch((err) => {
  log(`FATAL: ${err?.stack || err?.message}`);
  process.exitCode = 1;
}).finally(() => {
  fs.mkdirSync('.probe', { recursive: true });
  fs.writeFileSync('.probe/ultrapelishd.md', lines.join('\n') + '\n');
});
