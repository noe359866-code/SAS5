#!/usr/bin/env node
// Sonda de diagnóstico: no imprime URLs, tokens, cabeceras ni respuestas completas.
const BASE = 'https://movienerds.site';
const API = 'https://api.movienerds.online/api/stream';
const headers = { 'User-Agent': 'Mozilla/5.0', Accept: 'text/html,*/*' };
async function get(url, opts = {}) {
  return fetch(url, { ...opts, redirect: 'error', signal: AbortSignal.timeout(45000) });
}
function safeLanguage(value) {
  const v = String(value || '').trim().toLowerCase();
  return /^(?:en|eng|english|es|spa|spanish|lat|latino|pt|por|portuguese|multi|original|und|hi|hin|hindi)(?:-[a-z]{2})?$/.test(v) ? v : null;
}
function summarize(source) {
  const url = String(source?.url || '');
  return {
    keys: Object.keys(source || {}).filter(k => /^[a-zA-Z][a-zA-Z0-9_]{0,30}$/.test(k)).slice(0, 40),
    type: ['hls', 'mp4', 'embed'].includes(source?.type) ? source.type : 'other',
    direct: source?.isDirect === true ? true : source?.isDirect === false ? false : null,
    requiresProxy: source?.requiresProxy === true,
    format: /\.m3u8(?:[?#]|$)/i.test(url) ? 'm3u8' : /\.mp4(?:[?#]|$)/i.test(url) ? 'mp4' : 'other',
    language: safeLanguage(source?.language || source?.lang),
    hasHeaders: Boolean(source?.headers && Object.keys(source.headers).length),
  };
}
async function main() {
  const page = await get(BASE, { headers });
  if (!page.ok) throw new Error(`homepage HTTP ${page.status}`);
  const html = await page.text();
  const asset = html.match(/src=["'](\/assets\/index-[^"']+\.js)["']/)?.[1];
  if (!asset) throw new Error('No se encontró el JavaScript principal');
  const bundleResponse = await get(new URL(asset, BASE), { headers });
  if (!bundleResponse.ok) throw new Error(`bundle HTTP ${bundleResponse.status}`);
  const bundle = await bundleResponse.text();
  // El sitio incluye una clave de aplicación pública en su cliente; no se imprime.
  const key = bundle.match(/["']x-app-key["']\s*:\s*[`"']([^`"']+)[`"']/)?.[1];
  if (!key) throw new Error('No se encontró el identificador público de la aplicación');
  let succeeded = 0;
  for (const sample of [
    { name: 'película', tmdbId: '550', type: 'movie' },
    { name: 'serie', tmdbId: '1399', type: 'tv', season: '1', episode: '1' },
  ]) {
    const { name, ...params } = sample;
    params.lang = 'es'; params.fast = '1';
    try {
      const response = await get(`${API}?${new URLSearchParams(params)}`, { headers: {
        'User-Agent': headers['User-Agent'], Accept: 'application/json',
        'x-client-app': 'movienerds', 'x-app-key': key, Referer: `${BASE}/`, Origin: BASE,
      } });
      console.log(`\n${name}: HTTP ${response.status}`);
      if (!response.ok) continue;
      const data = await response.json();
      if (!Array.isArray(data.sources)) { console.log('Respuesta sin lista sources'); continue; }
      succeeded++;
      console.log(JSON.stringify({ success: data.success === true, count: data.sources.length,
        sources: data.sources.slice(0, 12).map(summarize),
        subtitleCount: Array.isArray(data.subtitles) ? data.subtitles.length : 0,
      }, null, 2));
    } catch (err) { console.log(`${name}: fallo de red o respuesta inválida (${err.name})`); }
  }
  if (!succeeded) process.exitCode = 1;
}
main().catch(err => { console.error(`Sonda fallida: ${err.message}`); process.exitCode = 1; });
