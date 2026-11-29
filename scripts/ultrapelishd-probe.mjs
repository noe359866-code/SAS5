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
      ? res.headers.getSetCookie().map((c) => c.split(';')[0].replace(/=.*/, '=<redacted>'))
      : [];
    return {
      ok: res.ok,
      status: res.status,
      finalUrl: res.url,
      ms: Date.now() - t0,
      ct: res.headers.get('content-type') || '',
      server: res.headers.get('server') || '',
      cfRay: res.headers.get('cf-ray') || '',
      setCookies,
      text,
    };
  } catch (err) {
    return { ok: false, status: 0, ms: Date.now() - t0, error: `${err?.name}: ${err?.message}`, text: '' };
  } finally {
    clearTimeout(timer);
  }
}

function summarizeHtml(label, r) {
  log(`## ${label}`);
  log(`- status: **${r.status}** · finalUrl: \`${r.finalUrl || '—'}\` · ms: ${r.ms} · ct: \`${r.ct}\` · server: \`${r.server}\` · cf-ray: \`${r.cfRay}\``);
  if (r.error) log(`- error: \`${r.error}\``);
  if (r.setCookies?.length) log(`- set-cookie: \`${JSON.stringify(r.setCookies)}\``);
  const html = r.text || '';
  log(`- length: ${html.length} chars`);
  const title = /<title[^>]*>([\s\S]*?)<\/title>/i.exec(html)?.[1]?.replace(/\s+/g, ' ').trim();
  const gen = /<meta[^>]+name=["']generator["'][^>]+content=["']([^"']+)["']/i.exec(html)?.[1];
  log(`- title: \`${title || '—'}\` · generator: \`${gen || '—'}\``);

  const scripts = [...html.matchAll(/<script[^>]+src=["']([^"']+)["']/gi)].map((m) => m[1]).slice(0, 25);
  log(`- external scripts (${scripts.length}): ${scripts.map((s) => `\`${s}\``).join(', ')}`);

  const hrefs = [...new Set([...html.matchAll(/<a[^>]+href=["']([^"']+)["']/gi)].map((m) => m[1]))]
    .filter((h) => h.startsWith('/') || h.includes('ultrapelis'))
    .slice(0, 40);
  log(`- sample internal hrefs (${hrefs.length}):`);
  for (const h of hrefs.slice(0, 25)) log(`  - \`${h}\``);

  const mmMatches = [...html.matchAll(/.{0,60}\bmm_[a-z0-9_]+.{0,80}/gi)].map((m) => m[0].replace(/\s+/g, ' ').trim()).slice(0, 15);
  if (mmMatches.length) {
    log(`- mm_* references in HTML:`);
    for (const m of mmMatches) log(`  - \`${m}\``);
  }
  log('');
}

(async () => {
  log('# Sonda en vivo de https://ultrapelishd.com/');
  log(`- Fecha: ${new Date().toISOString()}`);
  log('');

  // 1. Portada sin cookies y con cookies sintéticas mmz_g_other=1; mm_in=1
  const home = await req(`${BASE}/`);
  summarizeHtml('1. Portada (GET / sin cookies)', home);

  const effectiveOrigin = home.finalUrl ? new URL(home.finalUrl).origin : BASE;

  // Buscar referencias mm_* en scripts propios del sitio
  const ownScripts = [...(home.text || '').matchAll(/<script[^>]+src=["']([^"']+)["']/gi)]
    .map((m) => {
      try { return new URL(m[1], effectiveOrigin).href; } catch { return null; }
    })
    .filter((u) => u && u.startsWith(effectiveOrigin))
    .slice(0, 8);

  for (const sUrl of ownScripts) {
    const sr = await req(sUrl, { accept: '*/*' });
    const hits = [...(sr.text || '').matchAll(/.{0,60}(?:mm_member|mm_mk|mm_in|mmz_g_other|dooplay|admin-ajax|embed|player|api\/).{0,90}/gi)]
      .map((m) => m[0].replace(/\s+/g, ' ').trim())
      .slice(0, 15);
    if (hits.length) {
      log(`### Script \`${sUrl}\` (${sr.status}, ${sr.text.length}c)`);
      for (const h of hits) log(`- \`${h}\``);
      log('');
    }
  }

  // 2. Probar rutas de búsqueda comunes
  for (const path of [
    '/?s=Deadpool',
    '/search?q=Deadpool',
    '/search?s=Deadpool',
    '/buscar?q=Deadpool',
    '/api/search?q=Deadpool',
    '/wp-json/dooplay/search/?keyword=Deadpool',
    '/?s=Breaking+Bad',
  ]) {
    const sr = await req(`${effectiveOrigin}${path}`);
    log(`## 2. Búsqueda \`${path}\``);
    log(`- status: **${sr.status}** · finalUrl: \`${sr.finalUrl || '—'}\` · ct: \`${sr.ct}\` · len: ${sr.text.length}`);
    if (sr.ct.includes('json') || sr.text.trim().startsWith('{') || sr.text.trim().startsWith('[')) {
      log('```json');
      log(sr.text.slice(0, 1500));
      log('```');
    } else {
      const links = [...new Set([...sr.text.matchAll(/<a[^>]+href=["']([^"']+)["']/gi)].map((m) => m[1]))]
        .filter((h) => /pelicula|movie|serie|tv|watch|ver|film|\d{4}/i.test(h))
        .slice(0, 15);
      log(`- candidate result links: ${links.map((l) => `\`${l}\``).join(', ')}`);
      // Dump snippet around first search result
      const articleMatch = /<(?:article|div)[^>]+class=["'][^"']*(?:result|item|post|movie|card|film)[^"']*["'][\s\S]{0,1200}/i.exec(sr.text);
      if (articleMatch) {
        log('```html');
        log(articleMatch[0].slice(0, 1000));
        log('```');
      }
    }
    log('');
  }

  // 3. Abrir primera película y primera serie detectadas en portada o búsqueda
  const allLinks = [
    ...[...(home.text || '').matchAll(/<a[^>]+href=["']([^"']+)["']/gi)].map((m) => m[1]),
  ].map((u) => {
    try { return new URL(u, effectiveOrigin).href; } catch { return null; }
  }).filter((u) => u && u.startsWith(effectiveOrigin));

  const samplePages = [];
  for (const rx of [/\/pelicula[s]?\//i, /\/movie[s]?\//i, /\/serie[s]?\//i, /\/tv\//i, /\/ver[-/]/i]) {
    const found = allLinks.find((u) => rx.test(new URL(u).pathname) && new URL(u).pathname.split('/').filter(Boolean).length >= 2);
    if (found && !samplePages.includes(found)) samplePages.push(found);
  }
  if (!samplePages.length) {
    for (const u of allLinks) {
      const p = new URL(u).pathname;
      if (p.length > 8 && !/^\/(?:category|genre|tag|page|login|register|wp-|assets|static)\b/i.test(p) && !samplePages.includes(u)) {
        samplePages.push(u);
        if (samplePages.length >= 3) break;
      }
    }
  }

  for (const pageUrl of samplePages.slice(0, 4)) {
    const pr = await req(pageUrl);
    log(`## 3. Ficha \`${pageUrl}\``);
    log(`- status: **${pr.status}** · len: ${pr.text.length}`);
    const iframes = [...pr.text.matchAll(/<iframe\b[^>]*>/gi)].map((m) => m[0]);
    log(`- iframes (${iframes.length}):`);
    for (const f of iframes.slice(0, 10)) log(`  - \`${f}\``);

    const dataAttrs = [...pr.text.matchAll(/<(?:li|div|button|a)\b[^>]*(?:data-(?:post|nume|type|embed|src|url|video|player|id|server)|dooplay_player_option)[^>]*>/gi)]
      .map((m) => m[0].replace(/\s+/g, ' ').trim());
    log(`- player option elements (${dataAttrs.length}):`);
    for (const d of dataAttrs.slice(0, 15)) log(`  - \`${d}\``);

    const inlineScripts = [...pr.text.matchAll(/<script(?![^>]*src=)[^>]*>([\s\S]*?)<\/script>/gi)]
      .map((m) => m[1].trim())
      .filter(Boolean);
    log(`- inline scripts (${inlineScripts.length}):`);
    for (const sc of inlineScripts.slice(0, 8)) {
      if (/player|embed|video|stream|iframe|ajax|dtAjax|doo|mm_|token|source|m3u8|mp4/i.test(sc)) {
        log('```js');
        log(sc.slice(0, 1200));
        log('```');
      }
    }

    // Si es DooPlay (data-post + data-nume + data-type), probar AJAX y REST player!
    const optMatch = /data-post=["'](\d+)["'][^>]*data-nume=["']([^"']+)["'][^>]*data-type=["']([^"']+)["']/i.exec(pr.text)
      || /data-type=["']([^"']+)["'][^>]*data-post=["'](\d+)["'][^>]*data-nume=["']([^"']+)["']/i.exec(pr.text);
    if (optMatch) {
      const dataPost = /data-post=["'](\d+)["']/i.exec(optMatch[0])?.[1];
      const dataNume = /data-nume=["']([^"']+)["']/i.exec(optMatch[0])?.[1];
      const dataType = /data-type=["']([^"']+)["']/i.exec(optMatch[0])?.[1];
      if (dataPost && dataNume) {
        const restPlayer = await req(`${effectiveOrigin}/wp-json/dooplay/player/?post=${dataPost}&nume=${encodeURIComponent(dataNume)}&type=${encodeURIComponent(dataType || 'movie')}`, {
          headers: { Referer: pageUrl },
        });
        log(`- DooPlay REST player: HTTP **${restPlayer.status}** -> \`${restPlayer.text.slice(0, 500)}\``);

        const ajaxPlayer = await req(`${effectiveOrigin}/wp-admin/admin-ajax.php`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8',
            Referer: pageUrl,
            Origin: effectiveOrigin,
            'X-Requested-With': 'XMLHttpRequest',
          },
          body: new URLSearchParams({ action: 'doo_player_ajax', post: dataPost, nume: dataNume, type: dataType || 'movie' }).toString(),
        });
        log(`- DooPlay admin-ajax: HTTP **${ajaxPlayer.status}** -> \`${ajaxPlayer.text.slice(0, 500)}\``);
      }
    }

    // Si no hubo iframes ni dooplay, volcar fragmento central del body para ver la estructura real
    if (!iframes.length && !dataAttrs.length) {
      const bodyMatch = /<body[^>]*>([\s\S]*?)<\/body>/i.exec(pr.text)?.[1] || pr.text;
      log('### Body snippet:');
      log('```html');
      log(bodyMatch.replace(/\s+/g, ' ').slice(0, 2500));
      log('```');
    }
    log('');
  }
})().catch((err) => {
  log(`FATAL: ${err?.stack || err?.message}`);
  process.exitCode = 1;
}).finally(() => {
  fs.mkdirSync('.probe', { recursive: true });
  fs.writeFileSync('.probe/ultrapelishd.md', lines.join('\n') + '\n');
});
