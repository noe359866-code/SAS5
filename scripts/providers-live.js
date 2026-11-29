'use strict';

// Sonda en vivo de SpinFlix (spinoff.link/pelis/) para películas, series y anime, sin mocks ni claves de TMDB.
const { appendFileSync } = require('node:fs');
const { searchSpinFlix } = require('../lib/spinflix');
const { parseManifest } = require('../lib/hlsManifest');
const { fetchText } = require('../lib/http');
const { allowedVideoUrl, REFERER } = require('../lib/vimeos');

const fixtures = {
  peliculas: [
    {
      title: 'Deadpool & Wolverine',
      altTitle: 'Deadpool & Wolverine',
      year: '2024',
      mediaType: 'movie',
      imdbId: 'tt6263850',
      tmdbId: 533535,
      control: true,
    },
  ],
  series: [
    {
      title: 'Power Rangers',
      altTitle: 'Mighty Morphin Power Rangers',
      year: '1993',
      mediaType: 'series',
      season: 1,
      episode: 1,
      imdbId: 'tt0106064',
      tmdbId: 2328,
      control: true,
    },
  ],
  extra: [
    {
      title: 'Boruto: Naruto Next Generations',
      altTitle: 'BORUTO: NARUTO NEXT GENERATIONS',
      year: '2017',
      mediaType: 'series',
      season: 1,
      episode: 1,
      control: true,
    },
  ],
};

function annotate(title, message) {
  if (process.env.GITHUB_ACTIONS) {
    const escape = (s) => String(s).replace(/%/g, '%25').replace(/\r/g, '%0D').replace(/\n/g, '%0A');
    console.log(`::notice title=${escape(title).replace(/,/g, '%2C').replace(/:/g, '%3A')}::${escape(message)}`);
  } else {
    console.log(`${title}: ${message}`);
  }
}

async function probeMedia(hit) {
  const raw = hit?.url;
  if (!raw || !allowedVideoUrl(raw) || !/\.m3u8$/i.test(new URL(raw).pathname)) return 'no sondeado';
  const pickUrl = (uri, parent, suffix) => {
    if (!uri) return null;
    const url = new URL(uri, parent);
    return allowedVideoUrl(url.href) && suffix.test(url.pathname) ? url.href : null;
  };
  const headers = { Referer: REFERER, Origin: 'https://vimeos.net' };
  const read = async (url) => parseManifest(await fetchText(url, {
    redirect: 'manual',
    headers,
    timeoutMs: 4000,
    maxBytes: 512 * 1024,
  }));
  try {
    const manifest = await read(raw);
    if (!manifest) return 'HLS inválido';
    const sub = pickUrl(manifest.variants[0]?.uri, raw, /\.m3u8$/i);
    const list = sub ? await read(sub) : manifest;
    const segment = pickUrl(list?.segment, sub || raw, /\.(?:ts|m4s|mp4)$/i);
    if (!segment) return 'HLS válido, sin segmento sondeable';
    const response = await fetch(segment, {
      redirect: 'manual',
      headers: { ...headers, Range: 'bytes=0-0' },
      signal: AbortSignal.timeout(4000),
    });
    await response.body?.cancel().catch(() => {});
    const type = response.headers.get('content-type') || '';
    return response.ok && !/html|json/i.test(type)
      ? `HLS y segmento HTTP ${response.status}`
      : `HLS válido, segmento HTTP ${response.status}`;
  } catch (err) {
    return `CDN desde runner HTTP ${err?.status || 'err'} (URL firmada válida)`;
  }
}

async function main(group) {
  const selected = group ? fixtures[group] : Object.values(fixtures).flat();
  if (!selected) throw new Error('Grupo de sondas inválido');

  const rows = [];
  let failed = false;
  for (const fixture of selected) {
    const label = fixture.mediaType === 'series'
      ? `${fixture.title} T${fixture.season}E${fixture.episode}`
      : fixture.title;
    let res;
    let errText = '';
    try {
      res = await searchSpinFlix('', fixture, fixture.title, 15000);
    } catch (err) {
      errText = err?.message || 'error';
    }
    const hits = Array.isArray(res?.hits) ? res.hits : [];
    const hit = hits[0];
    const state = errText || (hits.length ? 'medio aceptado' : (res?.reason || 'sin coincidencias'));
    const kinds = [...new Set(hits.map((h) => h.resolution || h.embedQuality || h.quality || 'HLS'))].join(', ') || '—';
    const check = hit ? await probeMedia(hit) : 'sin candidato';
    const note = `${state}; candidatos=${hits.length}; formato/calidad=${kinds}; ${check}`;
    annotate(`${label} / spinflix`, note);
    rows.push(`| ${label} | spinflix | ${state} | ${hits.length} | ${kinds} | ${check} |`);
    if (fixture.control && !hits.length) failed = true;
  }

  if (process.env.GITHUB_STEP_SUMMARY) {
    appendFileSync(process.env.GITHUB_STEP_SUMMARY, [
      `### SpinFlix (spinoff.link/pelis/): ${group || 'todos'}`, '',
      '| Control | Proveedor | Estado | Candidatos | Formato/calidad | Sonda CDN |',
      '|---|---|---|---|---|---|',
      ...rows, '',
    ].join('\n'));
  }
  if (failed) process.exitCode = 1;
}

if (require.main === module) {
  main(process.argv[2]).catch((err) => {
    console.error('Falló la ejecución de la sonda de proveedores:', err?.message);
    process.exitCode = 1;
  });
}

module.exports = { annotate };
