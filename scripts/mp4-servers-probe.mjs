#!/usr/bin/env node
/**
 * Sonda focalizada en extracción de MP4 directos desde:
 *   1. `vimeos.net/d/<code>` (`download_video` → `/d/<code>_<mode>` → enlace `.mp4` directo)
 *   2. `lamovie.org/wp-api/v1/player?postId=...` completo (9 KB: ver si trae `downloads` u otros servidores)
 *   3. `mp4upload.com/embed-...html` (usado en AnimeAV1 / AnimeFLV / OtakusTV)
 */

import fs from 'node:fs';

const OUT = '.probe/mp4-servers-live.md';
const lines = [];
const say = (s = '') => { lines.push(s); console.log(s); };
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';

function redact(s) {
  return String(s || '').replace(/([?&](?:t|token|sig|key|hash)=)[^&"'\s]+/gi, '$1<redacted>');
}

async function get(url, opts = {}) {
  const res = await fetch(url, {
    method: opts.method || 'GET',
    redirect: opts.redirect || 'manual',
    headers: { 'User-Agent': UA, ...(opts.headers || {}) },
    body: opts.body,
    signal: AbortSignal.timeout(12000),
  });
  const loc = res.headers.get('location') || '';
  const ct = res.headers.get('content-type') || '';
  const cl = res.headers.get('content-length') || '';
  const cr = res.headers.get('content-range') || '';
  let text = '';
  if (!opts.headOnly) {
    text = await res.text();
  } else {
    await res.body?.cancel().catch(() => {});
  }
  return { status: res.status, loc, ct, cl, cr, text };
}

(async () => {
  say('# Sonda MP4 directo: Vimeos `/d/`, LaMovie `player` completo y MP4Upload');
  say(`Fecha: ${new Date().toISOString()}`);
  say('');

  // 1. Inspeccionar HTML completo de `vimeos.net/d/4ogasa29n4hf` y `vimeos.net/d/tmbjqufb955w`
  for (const code of ['4ogasa29n4hf', 'tmbjqufb955w', 'ky1em8h3h8jt']) {
    say(`## 1. Vimeos \`/d/${code}\``);
    const dPage = await get(`https://vimeos.net/d/${code}`, {
      redirect: 'follow',
      headers: { Referer: `https://vimeos.net/embed-${code}.html` },
    });
    say(`- HTTP ${dPage.status} (${dPage.text.length}B)`);
    // Buscar funciones download_video(...), enlaces /d/, formularios, urls mp4
    const dlCalls = [...dPage.text.matchAll(/download_video\([^)]+\)/gi)].map((m) => m[0]);
    const hrefs = [...dPage.text.matchAll(/href=["']([^"']+)["']/gi)].map((m) => m[1]).filter((h) => !h.startsWith('#') && !/bootstrap|fontawesome|favicon|css/i.test(h));
    const forms = [...dPage.text.matchAll(/<form[\s\S]*?<\/form>/gi)].map((m) => m[0].replace(/\s+/g, ' '));
    const scripts = [...dPage.text.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/gi)].map((m) => m[1].trim()).filter(Boolean);
    say(`- download_video calls: ${JSON.stringify(dlCalls)}`);
    say(`- hrefs: ${JSON.stringify(hrefs.slice(0, 15))}`);
    say(`- forms: ${JSON.stringify(forms.slice(0, 5))}`);
    say(`- inline scripts (${scripts.length}):`);
    for (const sc of scripts.slice(0, 4)) {
      say('```js');
      say(redact(sc).slice(0, 1200));
      say('```');
    }

    // Si hay download_video('code','mode','hash'), probar GET /dl?op=download_orig&id=...&mode=...&hash=...
    const m = /download_video\(['"]([^'"]+)['"]\s*,\s*['"]([^'"]*)['"]\s*,\s*['"]([^'"]+)['"]\)/.exec(dPage.text);
    if (m) {
      const [, id, mode, hash] = m;
      const step2Url = `https://vimeos.net/dl?op=download_orig&id=${encodeURIComponent(id)}&mode=${encodeURIComponent(mode)}&hash=${encodeURIComponent(hash)}`;
      const step2 = await get(step2Url, {
        redirect: 'follow',
        headers: { Referer: `https://vimeos.net/d/${code}` },
      });
      const directMp4 = [...step2.text.matchAll(/https?:\/\/[^\s"'<>\\]+\.mp4[^\s"'<>\\]*/gi)].map((x) => x[0]);
      const directHrefs = [...step2.text.matchAll(/href=["'](https?:\/\/[^"']+)["']/gi)].map((x) => x[1]);
      say(`- Step 2 \`/dl?op=download_orig\` (mode=${mode}): HTTP ${step2.status} (${step2.text.length}B)`);
      say(`  - mp4 encontrados: ${JSON.stringify(directMp4.map(redact))}`);
      say(`  - hrefs externos: ${JSON.stringify(directHrefs.map(redact).slice(0, 10))}`);
      say(`  - muestra step2: \`${redact(step2.text.replace(/\s+/g, ' ')).slice(0, 700)}\``);
      const targetMp4 = directMp4[0];
      if (targetMp4) {
        const rangeCheck = await get(targetMp4, {
          redirect: 'manual',
          headOnly: true,
          headers: { Range: 'bytes=0-1023', Referer: 'https://vimeos.net/' },
        });
        const rangeNoRef = await get(targetMp4, {
          redirect: 'manual',
          headOnly: true,
          headers: { Range: 'bytes=0-1023' },
        });
        say(`  - Prueba Range MP4 (con Referer): HTTP **${rangeCheck.status}** ct=\`${rangeCheck.ct}\` cr=\`${rangeCheck.cr}\``);
        say(`  - Prueba Range MP4 (SIN Referer / Web-ready!): HTTP **${rangeNoRef.status}** ct=\`${rangeNoRef.ct}\` cr=\`${rangeNoRef.cr}\``);
      }
    }
  }

  // 2. JSON completo de `lamovie.org/wp-api/v1/player?postId=19173&demo=0` y HTML de la página
  say('## 2. `lamovie.org/wp-api/v1/player?postId=19173&demo=0` completo');
  const lm = await get('https://lamovie.org/wp-api/v1/player?postId=19173&demo=0', {
    redirect: 'follow',
    headers: { Referer: 'https://lamovie.org/' },
  });
  say('```json');
  say(redact(lm.text).slice(0, 4500));
  say('```');

  // 3. `mp4upload.com/embed-w0q0ii7iqe9o.html` (AnimeAV1 DUB)
  say('## 3. `mp4upload.com/embed-w0q0ii7iqe9o.html`');
  const mp4u = await get('https://www.mp4upload.com/embed-w0q0ii7iqe9o.html', {
    redirect: 'follow',
    headers: { Referer: 'https://animeav1.com/' },
  });
  say(`- HTTP ${mp4u.status} (${mp4u.text.length}B)`);
  say('```html');
  say(redact(mp4u.text).slice(0, 2500));
  say('```');
  const srcMatch = /player\.src\(\s*\{[^}]*src:\s*["']([^"']+\.mp4[^"']*)["']/i.exec(mp4u.text)
    || /src:\s*["'](https?:\/\/[^"']+\.mp4[^"']*)["']/i.exec(mp4u.text);
  if (srcMatch) {
    const mp4Url = srcMatch[1];
    const rc = await get(mp4Url, {
      redirect: 'manual',
      headOnly: true,
      headers: { Range: 'bytes=0-1023', Referer: 'https://www.mp4upload.com/' },
    });
    say(`- MP4Upload directo encontrado: \`${redact(mp4Url)}\` → Range HTTP **${rc.status}** ct=\`${rc.ct}\` cr=\`${rc.cr}\``);
  }
})().catch((err) => {
  say(`ERROR: ${err.message}`);
}).finally(() => {
  fs.mkdirSync('.probe', { recursive: true });
  fs.writeFileSync(OUT, lines.join('\n') + '\n');
});
