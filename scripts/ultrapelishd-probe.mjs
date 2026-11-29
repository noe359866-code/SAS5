#!/usr/bin/env node
import fs from 'node:fs';

const BASE = 'https://ultrapelishd.com';
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';

const lines = [];
const log = (s = '') => { lines.push(s); console.log(s); };

// Simple in-memory cookie jar (never logs secret values)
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
    for (const kv of m[2].matchAll(/([a-zA-Z0-9_$]+)\s*:\s*(0x[0-9a-fA-F]+|\d+)/g)) {
      map[kv[1]] = Number(kv[2]);
    }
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
      if (dot && aliasMaps[dot[1]] && aliasMaps[dot[1]][dot[2]] != null) {
        return cand[aliasMaps[dot[1]][dot[2]] - baseOffset] ?? '';
      }
      return '';
    };

    // Verificar que alguna concatenación en elseBlock forme `display:none;`
    let hasDisplayNone = false;
    let candidateHex = null;
    for (const expr of elseBlock.matchAll(/=\s*((?:(?:[a-zA-Z0-9_$]+\([^)]+\)|["'][^"']*["'])\s*\+\s*)+(?:[a-zA-Z0-9_$]+\([^)]+\)|["'][^"']*["']))/g)) {
      const parts = expr[1].split('+').map((p) => p.trim());
      let built = '';
      for (const p of parts) {
        const lit = /^["']([^"']*)["']$/.exec(p);
        if (lit) built += lit[1];
        else {
          const call = /^[a-zA-Z0-9_$]+\(([^)]+)\)$/.exec(p);
          if (call) built += e(call[1]);
        }
      }
      if (built === 'display:none;') hasDisplayNone = true;
      if (/^[0-9a-f]{32}$/i.test(built)) candidateHex = built;
    }
    if (hasDisplayNone && candidateHex) {
      passId = candidateHex;
      break;
    }
  }
  if (!passId) return null;

  const nums = [...html.matchAll(/\+\(\([!+\[\]\s()]+\)\)/g)].map((m) => evalJsfuckNumber(m[0]));
  if (nums.length < 2) return null;
  const actionPath = /["'](\/z[0-9a-f]{20,60})["']/.exec(html)?.[1];
  const pdata = /=\s*["'](https?%3A%2F%2F[^"']+)["']/.exec(html)?.[1];
  const ts = /\bname["'\]]*\s*=\s*["']ts["'][\s\S]{0,80}?=\s*["'](\d{9,12})["']/.exec(html)?.[1]
    || /["']ts["']\s*,\s*["'](\d{9,12})["']/.exec(html)?.[1];
  if (!actionPath || !pdata || !ts) return null;
  return {
    actionPath,
    params: {
      wsidchk: String(nums[0] + nums[1]),
      pdata,
      id: passId,
      ts,
      cttl: '0',
    },
  };
}

async function rawFetch(url, opts = {}) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), opts.timeoutMs || 12000);
  const t0 = Date.now();
  try {
    const ck = cookieHeader();
    const res = await fetch(url, {
      method: opts.method || 'GET',
      redirect: opts.redirect || 'manual',
      headers: {
        'User-Agent': UA,
        Accept: opts.accept || 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
        'Accept-Language': 'es-MX,es;q=0.9,en;q=0.8',
        ...(ck ? { Cookie: ck } : {}),
        ...(opts.headers || {}),
      },
      body: opts.body,
      signal: controller.signal,
    });
    const setCookies = typeof res.headers.getSetCookie === 'function' ? res.headers.getSetCookie() : [];
    mergeSetCookies(setCookies);
    const text = await res.text();
    return {
      ok: res.ok,
      status: res.status,
      location: res.headers.get('location') || '',
      ms: Date.now() - t0,
      ct: res.headers.get('content-type') || '',
      cookieNames: setCookies.map((c) => c.split('=')[0]),
      text,
    };
  } finally {
    clearTimeout(timer);
  }
}

async function smartFetch(url, opts = {}) {
  let cur = url;
  for (let hop = 0; hop < 5; hop++) {
    const r = await rawFetch(cur, opts);
    if (r.status >= 300 && r.status < 400 && r.location) {
      cur = new URL(r.location, cur).href;
      continue;
    }
    const solved = solveImunify360(r.text);
    if (solved) {
      const qs = new URLSearchParams(solved.params).toString();
      const solveUrl = `${new URL(cur).origin}${solved.actionPath}?${qs}`;
      const sr = await rawFetch(solveUrl, { headers: { Referer: cur } });
      log(`> [Imunify360 solved] status=${sr.status} cookies=${JSON.stringify(sr.cookieNames)} loc=${sr.location}`);
      continue;
    }
    // Si una ruta JSON devolvió 403 Imunify360 sin HTML challenge, abrir portada HTML primero para resolver challenge!
    if (r.status === 403 && /Imunify360/i.test(r.text) && hop === 0) {
      const warm = await rawFetch(`${BASE}/`);
      const warmSolved = solveImunify360(warm.text);
      if (warmSolved) {
        const qs = new URLSearchParams(warmSolved.params).toString();
        const sr = await rawFetch(`${BASE}${warmSolved.actionPath}?${qs}`, { headers: { Referer: `${BASE}/` } });
        log(`> [Imunify360 warm-solved] status=${sr.status} cookies=${JSON.stringify(sr.cookieNames)}`);
        continue;
      }
    }
    return { ...r, finalUrl: cur };
  }
  return rawFetch(cur, opts);
}

(async () => {
  log('# Sonda 3: Imunify360 + player.js + APIs + Episodios en vivo');
  log(`- Fecha: ${new Date().toISOString()}`);
  log('');

  // 1. Portada y main.js
  const home = await smartFetch(`${BASE}/`);
  log(`## 1. Portada: status=${home.status} len=${home.text.length} jarKeys=${JSON.stringify([...jar.keys()])}`);
  const mainJsPath = /src=["']([^"']*\/theme\/main\.js[^"']*)["']/i.exec(home.text)?.[1] || '/content/cache/assets/theme/main.js';
  const mainJs = await smartFetch(new URL(mainJsPath, BASE).href, { accept: '*/*' });
  log(`### main.js (\`${mainJsPath}\` · ${mainJs.status} · ${mainJs.text.length}c)`);
  log('```js');
  log(mainJs.text);
  log('```');

  // Extraer cómo main.js resuelve load('player.js')
  const themeBase = new URL(mainJsPath, BASE).href.replace(/\/main\.js(?:\?.*)?$/, '');
  for (const mod of ['player.js', 'search.js', 'lists.js']) {
    // Buscar también si en main.js hay ruta exacta o hash para player.js
    const inMain = new RegExp(`["']([^"']*${mod.replace('.', '\\.')}[^"']*)["']`).exec(mainJs.text)?.[1];
    const candidates = [
      inMain ? new URL(inMain, new URL(mainJsPath, BASE).href).href : null,
      `${themeBase}/${mod}`,
      `${BASE}/content/themes/uph-custom/assets/${mod}`,
      `${BASE}/content/themes/default/assets/${mod}`,
    ].filter(Boolean);
    for (const u of candidates) {
      const mr = await smartFetch(u, { accept: '*/*' });
      if (mr.status === 200 && !mr.text.trim().startsWith('<!DOCTYPE')) {
        log(`## Módulo \`${u}\` (${mr.status} · ${mr.text.length}c)`);
        log('```js');
        log(mr.text.slice(0, 30000));
        log('```');
        break;
      }
    }
  }

  // 2. /api/suggest
  for (const q of ['Deadpool', 'Breaking Bad', 'Solo Leveling']) {
    const sug = await smartFetch(`${BASE}/api/suggest?q=${encodeURIComponent(q)}`, {
      accept: 'application/json',
      headers: { Referer: `${BASE}/`, 'X-Requested-With': 'XMLHttpRequest' },
    });
    log(`## 2. /api/suggest?q=${q} (${sug.status} · ct=${sug.ct})`);
    log('```json');
    log(sug.text.slice(0, 2500));
    log('```');
  }

  // 3. Película completa: /movie/deadpool-wolverine-2024
  const movie = await smartFetch(`${BASE}/movie/deadpool-wolverine-2024`);
  log(`## 3. /movie/deadpool-wolverine-2024 (${movie.status} · len=${movie.text.length} · jarKeys=${JSON.stringify([...jar.keys()])})`);
  const pIdx = movie.text.indexOf('data-player');
  if (pIdx >= 0) {
    log('### HTML alrededor de `data-player` (12 000 chars):');
    log('```html');
    log(movie.text.slice(Math.max(0, pIdx - 400), pIdx + 12000));
    log('```');
  }
  const templates = [...movie.text.matchAll(/<template\b[^>]*>[\s\S]*?<\/template>/gi)].map((m) => m[0]);
  log(`### <template> tags (${templates.length}):`);
  for (const t of templates) {
    log('```html');
    log(t.slice(0, 2000));
    log('```');
  }

  // 4. Serie completa: /series/breaking-bad
  const serie = await smartFetch(`${BASE}/series/breaking-bad`);
  log(`## 4. /series/breaking-bad (${serie.status} · len=${serie.text.length})`);
  const serieLinks = [...new Set([...serie.text.matchAll(/<a[^>]+href=["']([^"']+)["']/gi)].map((m) => m[1]))]
    .filter((h) => h.includes('breaking-bad') || /season|episode|temporada|episodio|1x1/i.test(h));
  log(`- enlaces serie (${serieLinks.length}): ${serieLinks.slice(0, 30).map((l) => `\`${l}\``).join(', ')}`);

  // Buscar cualquier script o bloque con episodios o player en /series/breaking-bad
  for (const kw of ['data-player', 'data-season', 'data-episode', 'seasons', 'episodes', 'temporada']) {
    const idx = serie.text.toLowerCase().indexOf(kw);
    if (idx >= 0) {
      log(`### Bloque \`${kw}\` en /series/breaking-bad (5000 chars):`);
      log('```html');
      log(serie.text.slice(Math.max(0, idx - 200), idx + 5000));
      log('```');
      break;
    }
  }

  // 5. members.js
  const memPath = /import\(["']([^"']*members\.js[^"']*)["']\)/i.exec(home.text)?.[1];
  if (memPath) {
    const memJs = await smartFetch(new URL(memPath, BASE).href, { accept: '*/*' });
    log(`## 5. members.js (${memJs.status} · ${memJs.text.length}c)`);
    log('```js');
    log(memJs.text.slice(0, 10000));
    log('```');
  }
})().catch((err) => {
  log(`FATAL: ${err?.stack || err?.message}`);
  process.exitCode = 1;
}).finally(() => {
  fs.mkdirSync('.probe', { recursive: true });
  fs.writeFileSync('.probe/ultrapelishd.md', lines.join('\n') + '\n');
});
