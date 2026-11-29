#!/usr/bin/env node
/**
 * Sonda rápida de https://spinoff.link/pelis/ y su API backend:
 * descubre rutas del bundle JS, catálogos (películas, series, anime),
 * búsqueda, ficha de Power Rangers (1993), episodios, idiomas y /streamurl.
 */

import fs from 'node:fs';

const OUT = '.probe/spinoff-live.md';
const lines = [];
const say = (s = '') => { lines.push(s); console.log(s); };

async function get(url, headers = {}, timeoutMs = 12_000) {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), timeoutMs);
  const t0 = Date.now();
  try {
    const r = await fetch(url, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
        Accept: 'application/json, text/html, */*',
        Referer: 'https://spinoff.link/',
        ...headers,
      },
      signal: ctrl.signal,
    });
    const text = await r.text();
    let json = null;
    try { json = JSON.parse(text); } catch {}
    return { ok: r.ok, status: r.status, ms: Date.now() - t0, ct: r.headers.get('content-type') || '', cors: r.headers.get('access-control-allow-origin') || '', text, json };
  } catch (e) {
    return { ok: false, status: 0, ms: Date.now() - t0, error: e.message, text: '', json: null };
  } finally {
    clearTimeout(t);
  }
}

(async () => {
  say('# Sonda en vivo: spinoff.link/pelis/');
  say(`Fecha: ${new Date().toISOString()}`);
  say('');

  // 1. HTML de spinoff.link/pelis/ + bundles JS
  const htmlRes = await get('https://spinoff.link/pelis/');
  say(`## 1. HTML \`https://spinoff.link/pelis/\``);
  say(`- HTTP: **${htmlRes.status}** (${htmlRes.ms} ms) · bytes=${htmlRes.text.length}`);
  const scripts = [...htmlRes.text.matchAll(/<script[^>]+src=["']([^"']+)["']/gi)].map((m) => new URL(m[1], 'https://spinoff.link/pelis/').href);
  const inlineUrls = [...new Set([...htmlRes.text.matchAll(/https?:\/\/[a-z0-9.-]+(?:workers\.dev|spinoff\.link|vimeos|lamovie|api)[a-z0-9./_-]*/gi)].map((m) => m[0]))];
  say(`- Scripts: ${JSON.stringify(scripts)}`);
  say(`- URLs inline: ${JSON.stringify(inlineUrls.slice(0, 20))}`);

  const discoveredBases = new Set(['https://lamoviebot.tvymas.workers.dev']);
  for (const sUrl of scripts.slice(0, 4)) {
    const js = await get(sUrl);
    const urls = [...new Set([...js.text.matchAll(/https?:\/\/[a-z0-9.-]+\.[a-z]{2,}(?:\/[a-z0-9._:-]*)?/gi)].map((m) => m[0]))]
      .filter((u) => /worker|api|movie|spinoff|tvymas|vimeos|tmdb|imdb/i.test(u));
    const apiPaths = [...new Set([...js.text.matchAll(/["'`](\/(?:pelicula|peliculas|serie|series|anime|animes|search|home|trending|genero|genres|catalogo|list|latest|popular|streamurl|movies|tvshows)[a-z0-9/_?=${}-]*)["'`]/gi)].map((m) => m[1]))];
    say(`### Bundle \`${sUrl}\` (${js.status}, ${js.text.length} B)`);
    say(`- Hosts detectados: ${JSON.stringify(urls.slice(0, 25))}`);
    say(`- Rutas API detectadas: ${JSON.stringify(apiPaths.slice(0, 40))}`);
    for (const u of urls) {
      if (/workers\.dev/i.test(u)) discoveredBases.add(new URL(u).origin);
    }
  }
  say('');

  const apiBase = [...discoveredBases][0];
  say(`## 2. Endpoints de catálogo y búsqueda en \`${apiBase}\``);
  const testPaths = [
    '/',
    '/home',
    '/peliculas?page=1',
    '/series?page=1',
    '/animes?page=1',
    '/movies?page=1',
    '/tvshows?page=1',
    '/catalog?type=movies&page=1',
    '/trending',
    '/latest',
    '/search?q=Power%20Rangers&page=1',
    '/search?q=Naruto&page=1',
    '/search?q=Deadpool&page=1',
  ];
  for (const p of testPaths) {
    const r = await get(`${apiBase}${p}`);
    const keys = r.json && typeof r.json === 'object' ? Object.keys(r.json) : [];
    let sample = '';
    if (r.json) {
      const arr = Array.isArray(r.json) ? r.json : (r.json.results || r.json.items || r.json.data || r.json.movies || r.json.series || r.json.animes);
      if (Array.isArray(arr) && arr[0]) {
        sample = `len=${arr.length} first=${JSON.stringify(arr[0]).slice(0, 260)}`;
      } else {
        sample = JSON.stringify(r.json).slice(0, 260);
      }
    } else {
      sample = r.text.slice(0, 140).replace(/\s+/g, ' ');
    }
    say(`- \`${p}\` → HTTP **${r.status}** (${r.ms} ms) keys=${JSON.stringify(keys)} · ${sample}`);
  }
  say('');

  // 3. Ficha exacta del ejemplo del usuario: /serie/power-rangers-1993 + episodio 1x1 + un anime + una película
  say('## 3. Detalle de `power-rangers-1993`, episodio 1x1, anime y película');
  for (const detailPath of [
    '/serie/power-rangers-1993',
    '/serie/power-rangers-1993/1/1',
  ]) {
    const r = await get(`${apiBase}${detailPath}`);
    say(`### \`${detailPath}\` → HTTP **${r.status}** (${r.ms} ms)`);
    say('```json');
    say(r.json ? JSON.stringify(r.json, null, 2).slice(0, 2200) : r.text.slice(0, 600));
    say('```');
    if (r.json?.embeds?.video?.length) {
      const emb = r.json.embeds.video[0];
      if (emb.link) {
        const sr = await get(`${apiBase}/streamurl?url=${encodeURIComponent(emb.link)}`);
        say(`- \`/streamurl\` para \`${emb.link}\` (${emb.language}): HTTP **${sr.status}** (${sr.ms} ms) → \`${JSON.stringify(sr.json || sr.text).slice(0, 500)}\``);
      }
    }
  }

  // Probar primer anime y primera película encontrados en búsqueda
  for (const [label, q] of [['Anime (Naruto)', 'Naruto'], ['Película (Deadpool)', 'Deadpool']]) {
    const s = await get(`${apiBase}/search?q=${encodeURIComponent(q)}&page=1`);
    const items = s.json?.results || s.json?.items || [];
    const first = items[0];
    say(`### Muestra ${label}: ${JSON.stringify(first || null).slice(0, 350)}`);
    if (first) {
      const kind = first.type === 'movies' ? 'pelicula' : first.type === 'animes' ? 'anime' : 'serie';
      const slug = first.slug || (String(first.url || '').match(/\/(?:pelicula|serie|anime)\/([^/?#]+)/) || [])[1];
      if (slug) {
        const dPath = kind === 'pelicula' ? `/${kind}/${slug}` : `/${kind}/${slug}/1/1`;
        const dr = await get(`${apiBase}${dPath}`);
        say(`- \`${dPath}\` → HTTP **${dr.status}** · embeds=${JSON.stringify((dr.json?.embeds?.video || []).slice(0, 4))}`);
        const emb0 = dr.json?.embeds?.video?.[0];
        if (emb0?.link) {
          const sr = await get(`${apiBase}/streamurl?url=${encodeURIComponent(emb0.link)}`);
          say(`- \`/streamurl\` → HTTP **${sr.status}** · \`${JSON.stringify(sr.json || sr.text).slice(0, 400)}\``);
        }
      }
    }
  }
})().catch((e) => {
  say(`FATAL: ${e.message}`);
  process.exitCode = 1;
}).finally(() => {
  fs.mkdirSync('.probe', { recursive: true });
  fs.writeFileSync(OUT, lines.join('\n') + '\n');
});
