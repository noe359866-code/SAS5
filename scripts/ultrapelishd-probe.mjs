#!/usr/bin/env node
import fs from 'node:fs';

const BASE = 'https://ultrapelishd.com';
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';

const lines = [];
const log = (s = '') => { lines.push(s); console.log(s); };

async function req(url, opts = {}) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), opts.timeoutMs || 12000);
  const t0 = Date.now();
  try {
    const res = await fetch(url, {
      method: opts.method || 'GET',
      redirect: opts.redirect || 'follow',
      headers: {
        'User-Agent': UA,
        Accept: opts.accept || 'text/html,application/xhtml+xml,application/json;q=0.9,*/*;q=0.8',
        'Accept-Language': 'es-MX,es;q=0.9,en;q=0.8',
        ...(opts.headers || {}),
      },
      body: opts.body,
      signal: controller.signal,
    });
    const text = await res.text();
    const setCookies = typeof res.headers.getSetCookie === 'function'
      ? res.headers.getSetCookie()
      : [];
    return {
      ok: res.ok,
      status: res.status,
      finalUrl: res.url,
      ms: Date.now() - t0,
      ct: res.headers.get('content-type') || '',
      setCookies,
      text,
    };
  } catch (err) {
    return { ok: false, status: 0, ms: Date.now() - t0, error: `${err?.name}: ${err?.message}`, text: '', setCookies: [] };
  } finally {
    clearTimeout(timer);
  }
}

(async () => {
  log('# Sonda 2: Anatomía de player.js, APIs y episodios de ultrapelishd.com');
  log(`- Fecha: ${new Date().toISOString()}`);
  log('');

  // 1. Leer main.js completo para ver de dónde carga player.js y search.js
  const home = await req(`${BASE}/`);
  const mainJsPath = /src=["']([^"']*\/theme\/main\.js[^"']*)["']/i.exec(home.text)?.[1] || '/content/cache/assets/theme/main.js';
  const mainUrl = new URL(mainJsPath, BASE).href;
  const mainJs = await req(mainUrl, { accept: '*/*' });
  log(`## 1. main.js (\`${mainUrl}\` · ${mainJs.status} · ${mainJs.text.length}c)`);
  log('```js');
  log(mainJs.text);
  log('```');
  log('');

  // Derivar directorio base de módulos del tema
  const themeDir = mainUrl.replace(/\/main\.js(?:\?.*)?$/, '');
  // También buscar rutas /content/themes/.../player.js o /content/cache/assets/theme/player.js
  for (const modName of ['player.js', 'search.js', 'lists.js']) {
    for (const candidate of [
      `${themeDir}/${modName}`,
      `${BASE}/content/themes/uph-custom/assets/${modName}`,
      `${BASE}/content/themes/default/assets/${modName}`,
    ]) {
      const mr = await req(candidate, { accept: '*/*' });
      if (mr.status === 200 && mr.text.length > 20 && !mr.text.trim().startsWith('<!DOCTYPE')) {
        log(`## Módulo \`${candidate}\` (${mr.status} · ${mr.text.length}c)`);
        log('```js');
        log(mr.text.slice(0, 28000));
        log('```');
        log('');
        break;
      }
    }
  }

  // 2. Probar /api/suggest
  for (const q of ['Deadpool', 'Breaking Bad', 'Jujutsu Kaisen']) {
    const sug = await req(`${BASE}/api/suggest?q=${encodeURIComponent(q)}`, { accept: 'application/json' });
    log(`## 2. /api/suggest?q=${q} (${sug.status} · ct=${sug.ct})`);
    log('```json');
    log(sug.text.slice(0, 2500));
    log('```');
    log('');
  }

  // 3. Inspeccionar HTML completo del bloque .player + templates en /movie/deadpool-wolverine-2024
  const movie = await req(`${BASE}/movie/deadpool-wolverine-2024`);
  log(`## 3. /movie/deadpool-wolverine-2024 (${movie.status} · len=${movie.text.length} · setCookies=${JSON.stringify(movie.setCookies)})`);
  const playerIdx = movie.text.indexOf('data-player');
  if (playerIdx >= 0) {
    log('### Bloque alrededor de `data-player` (10 000 chars):');
    log('```html');
    log(movie.text.slice(Math.max(0, playerIdx - 500), playerIdx + 10000));
    log('```');
  }
  const templates = [...movie.text.matchAll(/<template\b[^>]*>[\s\S]*?<\/template>/gi)].map((m) => m[0]);
  log(`### <template> tags en movie (${templates.length}):`);
  for (const t of templates.slice(0, 12)) {
    log('```html');
    log(t.slice(0, 1500));
    log('```');
  }
  const allScriptsMovie = [...movie.text.matchAll(/<script[^>]*>([\s\S]*?)<\/script>/gi)].map((m) => m[0]);
  log(`### Scripts en movie (${allScriptsMovie.length}):`);
  for (const sc of allScriptsMovie) {
    if (/watch-|source|player|embed|episode|season|stream|mpAds|token|csrf|mm_mk|mm_member/i.test(sc)) {
      log('```html');
      log(sc.slice(0, 2500));
      log('```');
    }
  }
  log('');

  // 4. Inspeccionar /series/breaking-bad (temporadas, episodios y reproducción de episodio)
  const serie = await req(`${BASE}/series/breaking-bad`);
  log(`## 4. /series/breaking-bad (${serie.status} · len=${serie.text.length})`);
  const epHrefs = [...new Set([...serie.text.matchAll(/href=["']([^"']*breaking-bad[^"']*)["']/gi)].map((m) => m[1]))];
  log(`- hrefs de breaking-bad (${epHrefs.length}): ${epHrefs.slice(0, 30).map((h) => `\`${h}\``).join(', ')}`);
  const seasonAttrs = [...serie.text.matchAll(/<(?:section|div|button|a|select|option|li)\b[^>]*(?:season|episode|ep-|temporada|capitulo|data-ep|data-season|watch)[^>]*>/gi)]
    .map((m) => m[0]);
  log(`- elementos season/episode (${seasonAttrs.length}):`);
  for (const el of seasonAttrs.slice(0, 25)) log(`  - \`${el}\``);

  // Volcar sección de episodios en /series/breaking-bad
  const epIdx = serie.text.search(/temporada|episodio|season|episode/i);
  if (epIdx >= 0) {
    log('### Fragmento de temporadas/episodios en /series/breaking-bad (6000 chars):');
    log('```html');
    log(serie.text.slice(Math.max(0, epIdx - 200), epIdx + 6000));
    log('```');
  }

  // Si hay un enlace directo a 1x1, abrirlo también
  const ep1Url = epHrefs.find((h) => /1x1|s1e1|temporada-1|season-1|episode-1|\/1\/1\b/i.test(h));
  if (ep1Url) {
    const fullEpUrl = new URL(ep1Url, BASE).href;
    const epPage = await req(fullEpUrl);
    log(`## 4b. Episodio \`${fullEpUrl}\` (${epPage.status} · len=${epPage.text.length})`);
    const epPIdx = epPage.text.indexOf('data-player');
    if (epPIdx >= 0) {
      log('```html');
      log(epPage.text.slice(Math.max(0, epPIdx - 300), epPIdx + 6000));
      log('```');
    }
  }

  // 5. Ver también members.js por si explica mm_member / mm_mk
  const memJsPath = /import\(["']([^"']*members\.js[^"']*)["']\)/i.exec(home.text)?.[1];
  if (memJsPath) {
    const memJs = await req(new URL(memJsPath, BASE).href, { accept: '*/*' });
    log(`## 5. members.js (${memJs.status} · ${memJs.text.length}c)`);
    log('```js');
    log(memJs.text.slice(0, 8000));
    log('```');
  }
})().catch((err) => {
  log(`FATAL: ${err?.stack || err?.message}`);
  process.exitCode = 1;
}).finally(() => {
  fs.mkdirSync('.probe', { recursive: true });
  fs.writeFileSync('.probe/ultrapelishd.md', lines.join('\n') + '\n');
});
