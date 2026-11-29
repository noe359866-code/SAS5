#!/usr/bin/env node
/**
 * Sonda rápida de sitios en español que publican visores MP4 extraíbles
 * (`mp4upload`, `streamtape`, `mixdrop`, `yourupload`, `uqload`, `ok.ru`, `.mp4` directo)
 * para películas y series.
 */

import fs from 'node:fs';

const OUT = '.probe/mp4-servers-live.md';
const lines = [];
const say = (s = '') => { lines.push(s); console.log(s); };
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';

async function probeUrl(label, url, headers = {}) {
  const t0 = Date.now();
  try {
    const res = await fetch(url, {
      redirect: 'follow',
      headers: { 'User-Agent': UA, 'Accept-Language': 'es-MX,es;q=0.9', ...headers },
      signal: AbortSignal.timeout(8000),
    });
    const cf = res.headers.get('cf-mitigated') || '';
    const text = await res.text();
    const hosts = [...new Set(
      [...text.matchAll(/https?:\/\/([a-z0-9.-]+\.[a-z]{2,})\/[^\s"'<>\\)]*/gi)]
        .map((m) => m[1].toLowerCase())
        .filter((h) => /mp4upload|streamtape|mixdrop|mxdrop|yourupload|uqload|ok\.ru|odnoklassniki|byse|vimeos|mediafire|pixeldrain|gofile|sendvid|sibnet|dailymotion|megaup|vidcache|blogger|googleapis/.test(h)),
    )];
    const mp4s = [...text.matchAll(/https?:\/\/[^\s"'<>\\]+\.mp4[^\s"'<>\\]*/gi)].length;
    return `- **${label}** (\`${url}\`): HTTP **${res.status}**${cf ? ` [CF:${cf}]` : ''} (${Date.now() - t0}ms, ${text.length}B) · mp4=${mp4s} · hosts=${JSON.stringify(hosts)}`;
  } catch (err) {
    return `- **${label}** (\`${url}\`): ERR \`${err?.message || err}\``;
  }
}

(async () => {
  say('# Sonda de fuentes MP4 adicionales para películas y series');
  say(`Fecha: ${new Date().toISOString()}`);
  say('');

  const targets = [
    ['Cuevana.biz buscar deadpool', 'https://cuevana.biz/search?q=deadpool'],
    ['Cuevana.is buscar deadpool', 'https://cuevana.is/search?q=deadpool'],
    ['Cuevana3.ch buscar deadpool', 'https://ww3.cuevana3.to/?s=deadpool'],
    ['PelisPlusHD buscar deadpool', 'https://pelisplushd.bz/search?s=deadpool'],
    ['PelisForte buscar deadpool', 'https://pelisforte.se/?s=deadpool'],
    ['SeriesLan buscar power rangers', 'https://serieslan.com/b.php?s=power+rangers'],
    ['LaCartoons buscar power rangers', 'https://www.lacartoons.com/?utf8=%E2%9C%93&Titulo=power+rangers'],
    ['PeliculasFlix buscar deadpool', 'https://peliculasflix.co/?s=deadpool'],
    ['CineCalidad buscar deadpool', 'https://www.cinecalidad.gg/?s=deadpool'],
    ['VerPeliculasUltra buscar deadpool', 'https://verpeliculasultra.com/?s=deadpool'],
    ['SoloLatino buscar deadpool', 'https://sololatino.net/?s=deadpool'],
    ['SeriesRetro buscar power rangers', 'https://seriesretro.com/?s=power+rangers'],
  ];

  const results = await Promise.all(targets.map(([l, u]) => probeUrl(l, u)));
  for (const r of results) say(r);

  // Probar también si `megaup.net` o `lamovie.org` HTML expone reproductores extra
  say('');
  say('## Detalle HTML de `lamovie.org` y `seriesretro.com`');
  for (const [l, u] of [
    ['lamovie.org pelicula deadpool', 'https://lamovie.org/peliculas/deadpool-wolverine-2024/'],
    ['seriesretro power rangers', 'https://seriesretro.com/series/power-rangers/'],
  ]) {
    say(await probeUrl(l, u));
  }
})().finally(() => {
  fs.mkdirSync('.probe', { recursive: true });
  fs.writeFileSync(OUT, lines.join('\n') + '\n');
});
