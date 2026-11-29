#!/usr/bin/env node
import fs from 'node:fs';

const OUT = '.probe/mp4-servers-live.md';
const lines = [];
const say = (s = '') => { lines.push(s); console.log(s); };
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';

async function get(url, ref) {
  const res = await fetch(url, {
    redirect: 'follow',
    headers: { 'User-Agent': UA, ...(ref ? { Referer: ref } : {}) },
    signal: AbortSignal.timeout(9000),
  });
  return { status: res.status, text: await res.text() };
}

(async () => {
  // 1. PelisPlusHD: buscar deadpool -> abrir primera pelicula -> listar video[...] / data-video / iframes
  say('## 1. PelisPlusHD (`pelisplushd.bz`)');
  const s1 = await get('https://pelisplushd.bz/search?s=deadpool');
  const links1 = [...new Set([...s1.text.matchAll(/href=["'](https?:\/\/pelisplushd\.bz\/(?:pelicula|serie|anime)\/[^"']+)["']/gi)].map((m) => m[1]))];
  say(`- Search HTTP ${s1.status} · fichas=${JSON.stringify(links1.slice(0, 5))}`);
  if (links1[0]) {
    const p1 = await get(links1[0], 'https://pelisplushd.bz/');
    const videoArr = [...p1.text.matchAll(/video\[\d+\]\s*=\s*['"]([^'"]+)['"]/gi)].map((m) => m[1]);
    const dataVid = [...p1.text.matchAll(/data-(?:video|src|player|url)=['"]([^'"]+)['"]/gi)].map((m) => m[1]);
    const iframes = [...p1.text.matchAll(/<iframe[^>]+src=['"]([^'"]+)['"]/gi)].map((m) => m[1]);
    say(`- Ficha \`${links1[0]}\` HTTP ${p1.status} (${p1.text.length}B)`);
    say(`  - video[i]: ${JSON.stringify(videoArr)}`);
    say(`  - data-*: ${JSON.stringify(dataVid.slice(0, 12))}`);
    say(`  - iframes: ${JSON.stringify(iframes)}`);
  }

  // 2. LaCartoons: buscar power rangers -> abrir serie -> abrir episodio 1 -> listar iframes / reproductores
  say('## 2. LaCartoons (`lacartoons.com`)');
  const s2 = await get('https://www.lacartoons.com/?utf8=%E2%9C%93&Titulo=power+rangers');
  const links2 = [...new Set([...s2.text.matchAll(/href=["'](\/serie\/[^"']+)["']/gi)].map((m) => `https://www.lacartoons.com${m[1]}`))];
  say(`- Search HTTP ${s2.status} · series=${JSON.stringify(links2.slice(0, 5))}`);
  if (links2[0]) {
    const serie = await get(links2[0], 'https://www.lacartoons.com/');
    const eps = [...new Set([...serie.text.matchAll(/href=["'](\/serie\/capitulo\/\d+[^"']*)["']/gi)].map((m) => `https://www.lacartoons.com${m[1]}`))];
    say(`- Serie \`${links2[0]}\` HTTP ${serie.status} · caps=${JSON.stringify(eps.slice(0, 5))}`);
    if (eps[0]) {
      const cap = await get(eps[0], links2[0]);
      const iframes = [...cap.text.matchAll(/<iframe[^>]+src=["']([^"']+)["']/gi)].map((m) => m[1]);
      const allUrls = [...new Set([...cap.text.matchAll(/https?:\/\/[^\s"'<>\\]+/gi)].map((m) => m[0]).filter((u) => !/lacartoons|googleapis|gstatic|cloudflare|facebook|twitter|jquery|bootstrap/i.test(u)))];
      say(`- Capítulo \`${eps[0]}\` HTTP ${cap.status}`);
      say(`  - iframes: ${JSON.stringify(iframes)}`);
      say(`  - urls externas: ${JSON.stringify(allUrls.slice(0, 15))}`);
      // Si hay sendvid / ok.ru / uqload / mp4upload, probar extraer MP4!
      for (const u of [...iframes, ...allUrls].slice(0, 4)) {
        try {
          const emb = await get(u.startsWith('//') ? `https:${u}` : u, 'https://www.lacartoons.com/');
          const mp4 = [...emb.text.matchAll(/https?:\/\/[^\s"'<>\\]+\.mp4[^\s"'<>\\]*/gi)].map((m) => m[0].slice(0, 90));
          say(`  - Embed \`${u.slice(0, 80)}\` → HTTP ${emb.status} (${emb.text.length}B) · mp4=${JSON.stringify(mp4.slice(0, 3))}`);
        } catch {}
      }
    }
  }
})().finally(() => {
  fs.mkdirSync('.probe', { recursive: true });
  fs.writeFileSync(OUT, lines.join('\n') + '\n');
});
