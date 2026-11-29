#!/usr/bin/env node
/**
 * Sonda en vivo de servidores adicionales y enlaces MP4 / descargas en:
 *   1. lamoviebot.tvymas.workers.dev (`/?uso`, `embeds` completos, `downloads`, `/streamurl` completo)
 *   2. `vimeos.net` (`/embed-...`, `/d/...`) y `videoapp.zip` con Referer `lamovie.org`
 *   3. Proveedores adicionales del repo (`fanpelis`, `cuevanas3`, `allpeliculas`, `hackstore`,
 *      `allcalidad`, `pelisjuanita`, `videoapi`, `fuegocine`, `animeav1`, `animeflv`, `otakustv`)
 */

import fs from 'node:fs';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const OUT = '.probe/mp4-servers-live.md';
const lines = [];
const say = (s = '') => { lines.push(s); console.log(s); };
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';

async function rawGet(url, headers = {}, timeoutMs = 10000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  const t0 = Date.now();
  try {
    const res = await fetch(url, {
      redirect: 'follow',
      headers: { 'User-Agent': UA, ...headers },
      signal: controller.signal,
    });
    const text = await res.text();
    let json = null;
    try { json = JSON.parse(text); } catch {}
    return { status: res.status, ms: Date.now() - t0, ct: res.headers.get('content-type') || '', text, json };
  } catch (err) {
    return { status: 0, ms: Date.now() - t0, error: err?.message || String(err), text: '', json: null };
  } finally {
    clearTimeout(timer);
  }
}

function redactUrls(str) {
  return String(str || '').replace(/([?&](?:t|token|sig|key)=)[^&"'\s]+/gi, '$1<redacted>');
}

(async () => {
  say('# Sonda en vivo: MP4, descargas y servidores adicionales');
  say(`Fecha: ${new Date().toISOString()}`);
  say('');

  const API = 'https://lamoviebot.tvymas.workers.dev';

  // 1. Documentación completa de lamoviebot (/?uso y /)
  say('## 1. Endpoints documentados en `lamoviebot.tvymas.workers.dev`');
  for (const p of ['/', '/?uso']) {
    const r = await rawGet(`${API}${p}`, { Referer: 'https://spinoff.link/' });
    say(`### \`${p}\` → HTTP ${r.status} (${r.ms} ms)`);
    say('```json');
    say(redactUrls(r.json ? JSON.stringify(r.json, null, 2) : r.text).slice(0, 3500));
    say('```');
  }

  // 2. Estructura completa de `embeds` y campos de descarga en película, serie y anime
  say('## 2. Todos los campos de `embeds` / descargas en Película, Serie y Anime');
  for (const p of [
    '/pelicula/deadpool-wolverine-2024',
    '/pelicula/espias-a-escondidas-2019',
    '/serie/power-rangers-1993/1/1',
    '/anime/boruto-naruto-next-generations-2017/1/1',
  ]) {
    const r = await rawGet(`${API}${p}`, { Referer: 'https://spinoff.link/' });
    const j = r.json || {};
    say(`### \`${p}\` → HTTP ${r.status} (${r.ms} ms)`);
    say(`- Top keys: ${JSON.stringify(Object.keys(j))}`);
    say(`- embeds keys: ${JSON.stringify(Object.keys(j.embeds || {}))}`);
    say('```json');
    say(redactUrls(JSON.stringify({ embeds: j.embeds, downloads: j.downloads, links: j.links, servers: j.servers }, null, 2)).slice(0, 3000));
    say('```');
  }

  // 3. Respuesta íntegra de `/streamurl` y prueba de `/d/<code>` o MP4 en Vimeos + `videoapp.zip`
  say('## 3. `/streamurl` completo, `vimeos.net` HTML/descarga y `videoapp.zip`');
  const su = await rawGet(`${API}/streamurl?url=${encodeURIComponent('https://vimeos.net/embed-4ogasa29n4hf.html')}`, { Referer: 'https://spinoff.link/' });
  say(`### \`/streamurl\` completo → HTTP ${su.status}`);
  say('```json');
  say(redactUrls(JSON.stringify(su.json, null, 2)).slice(0, 2500));
  say('```');

  for (const [label, url, ref] of [
    ['vimeos embed HTML', 'https://vimeos.net/embed-4ogasa29n4hf.html', 'https://lamovie.org/'],
    ['vimeos /d/ download page', 'https://vimeos.net/d/4ogasa29n4hf', 'https://vimeos.net/'],
    ['vimeos file page', 'https://vimeos.net/4ogasa29n4hf.html', 'https://lamovie.org/'],
    ['videoapp.zip TV (Referer lamovie.org)', 'https://videoapp.zip/e/tv/2328/1/1', 'https://lamovie.org/'],
    ['videoapp.zip Movie (Referer lamovie.org)', 'https://videoapp.zip/e/movie/533535', 'https://lamovie.org/'],
    ['lamovie.org WP API player (post 19173)', 'https://lamovie.org/wp-api/v1/player?postId=19173&demo=0', 'https://lamovie.org/'],
    ['allpeliculas.la search deadpool', 'https://allpeliculas.la/wp-api/v1/search?q=Deadpool&page=1&postType=any&postsPerPage=5', 'https://allpeliculas.la/'],
    ['cuevanas3.pro search deadpool', 'https://cuevanas3.pro/wp-api/v1/search?q=Deadpool&page=1&postType=any&postsPerPage=5', 'https://cuevanas3.pro/'],
    ['hackstore.mx search deadpool', 'https://hackstore.mx/wp-api/v1/search?q=Deadpool&page=1&postType=any&postsPerPage=5', 'https://hackstore.mx/'],
  ]) {
    const r = await rawGet(url, { Referer: ref });
    const mp4Matches = [...r.text.matchAll(/https?:\/\/[^\s"'<>\\]+\.mp4[^\s"'<>\\]*/gi)].map((m) => redactUrls(m[0])).slice(0, 5);
    const iframeMatches = [...r.text.matchAll(/<iframe[^>]+src=["']([^"']+)["']/gi)].map((m) => m[1]).slice(0, 6);
    const hrefMatches = [...r.text.matchAll(/https?:\/\/(?:streamtape|mixdrop|mxdrop|mp4upload|mediafire|pixeldrain|mega|1fichier|byse|filemoon|voe|dood|uqload)[^\s"'<>\\]*/gi)].map((m) => m[0]).slice(0, 8);
    say(`- **${label}**: HTTP **${r.status}** (${r.ms} ms, ${r.text.length}B) · mp4=${JSON.stringify(mp4Matches)} · iframes=${JSON.stringify(iframeMatches)} · hosts=${JSON.stringify(hrefMatches)} · muestra=\`${redactUrls(r.text.slice(0, 320).replace(/\s+/g, ' '))}\``);
  }

  // 4. Probar todos los proveedores ya existentes en lib/ para Película, Serie y Anime
  say('');
  say('## 4. Proveedores adicionales del repositorio (en vivo)');
  const providers = [
    ['fanpelis', () => require('../lib/fanpelis').searchFanpelis],
    ['cuevanas3', () => require('../lib/sites/cuevanas3').searchCuevanas3],
    ['allpeliculas', () => require('../lib/sites/allpeliculas').searchAllpeliculas],
    ['lamovie', () => require('../lib/sites/lamovie').searchLamovie],
    ['hackstore', () => require('../lib/sites/hackstore').searchHackstore],
    ['allcalidad', () => require('../lib/sites/allcalidad').searchAllcalidad],
    ['pelisjuanita', () => require('../lib/sites/pelisjuanita').searchPelisJuanita],
    ['videoapi', () => require('../lib/sites/videoapi').searchVideoApi],
    ['fuegocine', () => require('../lib/sites/fuegocine').searchFuegoCine],
    ['animeav1', () => require('../lib/sites/animeav1').searchAnimeAv1],
    ['animeflv', () => require('../lib/sites/animeflv').searchAnimeFlv],
    ['otakustv', () => require('../lib/sites/otakustv').searchOtakusTv],
  ];

  const cases = [
    ['Deadpool & Wolverine (movie)', { title: 'Deadpool & Wolverine', altTitle: 'Deadpool & Wolverine', year: 2024, mediaType: 'movie', imdbId: 'tt6263850', tmdbId: 533535 }],
    ['Power Rangers 1x1 (series)', { title: 'Power Rangers', altTitle: 'Mighty Morphin Power Rangers', year: 1993, mediaType: 'series', season: 1, episode: 1, imdbId: 'tt0106064', tmdbId: 2328 }],
    ['Naruto 1x1 (anime)', { title: 'Naruto', altTitle: 'Naruto', year: 2002, mediaType: 'series', season: 1, episode: 1, imdbId: 'tt0409591', tmdbId: 46260 }],
  ];

  for (const [caseName, resolved] of cases) {
    say(`### ${caseName}`);
    const results = await Promise.all(providers.map(async ([name, getFn]) => {
      const t0 = Date.now();
      try {
        const fn = getFn();
        const res = await fn(resolved.title, resolved, resolved.title, 9000);
        const hits = res?.hits || [];
        return `- **${name}** (${Date.now() - t0} ms): hits=**${hits.length}** ${hits.length ? hits.map((h) => `[${h.quality || '?'}/${h.audioLabel || '?'} → ${new URL(h.url).hostname}${new URL(h.url).pathname.slice(-18)}]`).join(', ') : `(reason=${res?.reason || res?.skipped || 'empty'})`}`;
      } catch (err) {
        return `- **${name}** (${Date.now() - t0} ms): ERROR \`${err?.message || err}\``;
      }
    }));
    for (const line of results) say(line);
    say('');
  }
})().catch((err) => {
  say(`ERROR FATAL: ${err.message}`);
}).finally(() => {
  fs.mkdirSync('.probe', { recursive: true });
  fs.writeFileSync(OUT, lines.join('\n') + '\n');
});
