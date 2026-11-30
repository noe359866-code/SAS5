#!/usr/bin/env node
/**
 * Sonda de los visores de la lista `OPAQUE`: ¿de verdad no se pueden abrir?
 *
 *   npm run probe:opacos                # los tres sembrados 'none' + Voe/PowVideo de control
 *   npm run probe:opacos -- <embed>…    # los enlaces que quieras medir
 *
 * Por qué existe: `OPAQUE` corta **antes** de hacer ninguna petición, así que
 * estar dentro cuesta cero y equivocarse cuesta un `no-extractor` en la cara de
 * quien aporta. Ya pasó tres veces —VidHide, PowVideo y Voe estaban ahí sin una
 * sonda que lo sostuviera—, y cada vez se descubrió por un reporte de usuario.
 * Esto lo convierte en un comando.
 *
 * Qué mide, por enlace:
 *   1. el HTML del embed: bytes, título, si hay medio o `<iframe>` dentro;
 *   2. los `<script src>` propios (los de Cloudflare y CDNs públicos no cuentan);
 *   3. cada uno de esos scripts: bytes, si es un packer de Dean Edwards y si, ya
 *      desempaquetado, aparece un `.m3u8`/`.mp4`, una llamada a `/dl?op=…` o una
 *      API (`/api/…`);
 *   4. veredicto: `extraíble` (hay medio), `hay-api` (queda trabajo pero hay por
 *      dónde) o `opaco` (ni una cosa ni otra).
 *
 * Sin dependencias y sin escribir en el repo más que el informe: es la misma
 * receta que usan `lib/extractors.js` y `.probe/players-probe.json`, para que lo
 * medido aquí sea comparable con lo que ya hay anotado.
 *
 * Recuerda que esto va por red: si el anfitrión está detrás de Cloudflare desde
 * la IP donde corras, un 403 no dice nada del visor. En ese caso se anota como
 * `sin-medida`, no como `opaco`.
 */
import fs from 'node:fs';

const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';
const TIMEOUT = 15_000;
const MAX_BYTES = 512 * 1024;

/**
 * Embeds de referencia: los tres que la base siembra 'none' y los dos visores
 * que salieron de la lista por falta de medida.
 *
 * Van varios candidatos por anfitrión a propósito: los embeds anotados en
 * `.probe/` caducan, y un 404 no mide el reproductor. Basta con que uno siga
 * vivo. (`https://voe.sx/e/xgbyls7nylgd` ya devolvió 404 el 30-11-2026, que es
 * justo la trampa que lo condenó a `none` cuando no había nada medido.)
 */
const DEFAULT_EMBEDS = [
  'https://streamwish.to/e/bxv60pjdnzpx',
  'https://hglink.to/e/m10cltm3xblk',
  'https://hgcloud.to/e/aiy9yqjwoul5',
  'https://voe.sx/e/e5vwmitwpit9',
  'https://voe.sx/e/jktrpj39mfzh',
  'https://voe.sx/e/nlxuec3rrl5q',
  'https://powvideo.org/embed-99ess8o65y66-800x400.html',
  'https://powvideo.org/embed-av39kc9o0w11-800x400.html',
];

const MEDIA = /https?:\/\/[^\s"'\\<>]+?\.(?:m3u8|mp4)[^\s"'\\<>]*/gi;
/**
 * Clips de muestra. Varios visores (Voe entre ellos) pintan un vídeo de relleno
 * —Big Buck Bunny y compañía— mientras el real sigue cifrado. Contarlo como
 * «medio publicado» es un falso positivo que publicaría el relleno en Stremio,
 * que es peor que rechazar el enlace: el aporte pasa la verificación y el que
 * mira recibe un corto de 10 segundos.
 */
const DEMO = /(?:^|\.)(?:test-videos\.co\.uk|sample-videos\.com|w3schools\.com|commondatastorage\.googleapis\.com|media\.w3\.org|filesamples\.com)$|big_?buck_?bunny|sample|demo|placeholder|relleno/i;
const API = /\/(?:dl\?op=|api\/|ajax\/|embed\/?get|player\/api)[\w?=&/.-]*/gi;

const uniq = (list) => [...new Set(list)];

/**
 * Salto de HTML: `meta refresh` o `location.href = …` / `location.replace(…)`.
 *
 * Algunos visores no responden con un 301 sino con una página de 700 bytes que
 * dice «Redirecting…» y salta al dominio donde vive el reproductor de verdad
 * (`fetch` sigue los 3xx, no esto). Sin seguirlo se mide la portada del salto y
 * se concluye «opaco» sobre una página que solo era un portero.
 */
function redirectTarget(body, base) {
  const meta = /<meta[^>]+http-equiv=["']?refresh["']?[^>]*content=["'][^"']*url=([^"';>]+)/i.exec(body)?.[1];
  const js = /location(?:\.href)?\s*(?:=|replace\s*\()\s*["']([^"']+)["']/i.exec(body)?.[1];
  const raw = (meta || js || '').trim();
  if (!raw) return null;
  try {
    const url = new URL(raw, base).href;
    return url === base ? null : url;
  } catch { return null; }
}
const clean = (value, max = 160) => String(value || '').replace(/\s+/g, ' ').trim().slice(0, max);

async function req(url, referer) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT);
  try {
    const res = await fetch(url, {
      redirect: 'follow',
      signal: controller.signal,
      headers: {
        'User-Agent': UA,
        Accept: 'text/html,application/javascript,*/*;q=0.8',
        'Accept-Language': 'es-MX,es;q=0.9',
        ...(referer ? { Referer: referer } : {}),
      },
    });
    const buffer = new Uint8Array(await res.arrayBuffer());
    return {
      status: res.status,
      type: res.headers.get('content-type') || '',
      server: res.headers.get('server') || '',
      // Cloudflare lo pone cuando lo que devuelve es el reto, no la página.
      challenge: res.headers.get('cf-mitigated') === 'challenge',
      finalUrl: res.url || url,
      bytes: buffer.byteLength,
      body: new TextDecoder().decode(buffer.slice(0, MAX_BYTES)),
    };
  } catch (err) {
    return { status: 0, type: '', finalUrl: url, bytes: 0, body: '', error: String(err?.name || err?.message).slice(0, 60) };
  } finally {
    clearTimeout(timer);
  }
}

/** Packer de Dean Edwards, el mismo formato que desempaqueta `lib/mediaParse.js`. */
function unpack(source) {
  const match = /eval\(function\(p,a,c,k,e,d\)\{[\s\S]*?\}\(([\s\S]*?)\)\)\s*$/m.exec(source)
    || /eval\(function\(p,a,c,k,e,[dr]\)\{[\s\S]*?\}\(([\s\S]*?)\)\)/m.exec(source);
  if (!match) return null;
  const args = match[1];
  const strings = /\}\s*\(\s*(['"])([\s\S]*?)\1\s*,\s*(\d+)\s*,\s*(\d+)\s*,\s*(['"])([\s\S]*?)\5/.exec(`}(${args}`);
  if (!strings) return null;
  const payload = strings[2].replace(/\\'/g, "'").replace(/\\\\/g, '\\');
  const words = strings[6].split('|');
  const unpacked = payload.replace(/\b\w+\b/g, (token) => (Object.prototype.hasOwnProperty.call(words, token) ? words[token] : token));
  return unpacked.includes('m3u8') || unpacked.includes('mp4') || unpacked.includes('.src') ? unpacked : null;
}

/** Scripts propios del embed: ni CDNs públicos ni el beacon de Cloudflare. */
function ownScripts(html) {
  const externos = [...html.matchAll(/<script[^>]+src=["']([^"']+)["']/gi)].map((m) => m[1]);
  return uniq(externos)
    .filter((src) => !/cloudflareinsights|googletagmanager|googleapis|gstatic|cloudflare\.com|jsdelivr|unpkg|cdnjs|jquery/i.test(src))
    .slice(0, 4);
}

async function measure(embed) {
  let page = await req(embed);
  // El HTML se guarda para poder leerlo después sin volver a pedirlo: es donde
  // se ve si el medio va cifrado y con qué rutina.
  const guardar = (html) => {
    try {
      const u = new URL(embed);
      const nombre = `opacos-${u.hostname}-${u.pathname.replace(/[^a-z0-9]/gi, '-').slice(0, 40)}.html`;
      fs.mkdirSync('.probe/html', { recursive: true });
      fs.writeFileSync(`.probe/html/${nombre}`, html);
    } catch { /* el volcado es un extra: si falla, la medición sigue */ }
  };
  const row = { embed, page: null, scripts: [], verdict: 'sin-medida', detail: '' };

  // Un salto de HTML se sigue una sola vez: es donde vive el reproductor.
  const hop = page.status === 200 ? redirectTarget(page.body, page.finalUrl) : null;
  if (hop) {
    const next = await req(hop, embed);
    row.hop = { url: hop, status: next.status, bytes: next.bytes };
    // Si el salto funciona, se mide el destino; si no, se queda la página original.
    if (next.status && next.bytes) page = next;
  }

  if (!page.status) {
    row.detail = `el embed no responde (${page.error})`;
    return row;
  }
  const shell = page.bytes < 2000 && !/m3u8|mp4/i.test(page.body);
  // Pistas de que el medio existe pero no en claro. Sirven para distinguir
  // «no hay nada» de «hay algo cifrado, hace falta extractor dedicado».
  row.cifrado = ['atob(', 'JSON.parse', 'encrypted', '__NEXT_DATA__', 'jwplayer', 'DecryptHelper', 'fromCharCode']
    .filter((mark) => page.body.includes(mark));
  row.page = {
    status: page.status,
    bytes: page.bytes,
    title: /<title[^>]*>([^<]*)</i.exec(page.body)?.[1]?.trim() || '',
    hop: row.hop || null,
    media: uniq([...page.body.matchAll(MEDIA)].map((m) => m[0])).slice(0, 6),
    iframes: uniq([...page.body.matchAll(/<iframe[^>]+src=["']([^"']+)["']/gi)].map((m) => m[1])).slice(0, 4),
    api: uniq([...page.body.matchAll(API)].map((m) => m[0])).slice(0, 6),
    shell,
  };

  // Ojo con los dos errores que ya nos costaron una clasificación falsa:
  //
  //  · Un **403/503** es «no me dejan medir» (Cloudflare desde un runner es lo
  //    normal), no «es opaco». PowVideo devuelve «Just a moment…» aquí.
  //  · Un **404/410** es un enlace de referencia **caducado**: no dice nada del
  //    reproductor. Es exactamente lo que le pasó a Voe, cuya única «sonda» era
  //    un 404 que se leyó como «opaco».
  // Se guarda siempre: aunque el veredicto sea «reto de Cloudflare», el HTML es
  // lo que permite leer después qué hacía el visor.
  guardar(page.body);
  const titulo = row.page.title || '';
  if (page.challenge || /just a moment|attention required|checking your browser|verificando/i.test(titulo)) {
    row.detail = `reto de Cloudflare («${clean(titulo, 40)}»): no dice nada del visor desde esta IP`;
    return row;
  }
  if ([401, 403, 429, 503].includes(page.status)) {
    row.detail = `HTTP ${page.status}: bloqueo desde esta IP, no dice nada del visor`;
    return row;
  }
  if ([404, 410].includes(page.status)) {
    row.detail = `HTTP ${page.status}: el enlace de referencia está caducado, no mide el visor (prueba con otro)`;
    return row;
  }
  const reales = row.page.media.filter((url) => !DEMO.test(url));
  const muestras = row.page.media.filter((url) => DEMO.test(url));
  row.page.demo = muestras;

  if (reales.length) {
    row.verdict = 'extraíble';
    row.detail = `el medio ya está en el HTML: ${clean(reales[0], 90)}`;
    return row;
  }
  if (muestras.length) {
    // No es «extraíble»: es un señuelo. Se sigue mirando si hay algo más.
    row.verdict = 'muestra';
    row.detail = `el único medio del HTML es un clip de muestra (${clean(muestras[0], 60)}); el real sigue cifrado o va por JS`;
  }
  if (row.page.iframes.length) {
    row.verdict = 'hay-iframe';
    row.detail = `publica un iframe: ${clean(row.page.iframes[0], 90)}`;
    return row;
  }

  for (const src of ownScripts(page.body)) {
    let url;
    try { url = new URL(src, page.finalUrl).href; } catch { continue; }
    const script = await req(url, embed);
    const unpacked = unpack(script.body) || (script.body.length < 400_000 ? script.body : '');
    const media = uniq([...String(unpacked).matchAll(MEDIA)].map((m) => m[0])).slice(0, 4);
    const api = uniq([...String(unpacked).matchAll(API)].map((m) => m[0])).slice(0, 8);
    row.scripts.push({
      url,
      status: script.status,
      bytes: script.bytes,
      packed: Boolean(unpack(script.body)),
      media,
      api,
    });
  }

  const media = uniq(row.scripts.flatMap((script) => script.media)).filter((url) => !DEMO.test(url));
  const api = uniq(row.scripts.flatMap((script) => script.api));
  if (media.length) {
    row.verdict = 'extraíble';
    row.detail = `el medio está en un script: ${clean(media[0], 90)}`;
  } else if (api.length) {
    row.verdict = 'hay-api';
    row.detail = `pide ${api.slice(0, 3).join(', ')}: hay por dónde, falta el extractor`;
  } else if (row.verdict !== 'muestra') {
    row.verdict = 'opaco';
    row.detail = row.page.shell
      ? `shell de ${page.bytes} B sin medio ni endpoint en ${row.scripts.length} script(s)`
      : `${page.bytes} B, ni medio ni API en el HTML ni en sus ${row.scripts.length} script(s)`;
  }
  if (row.cifrado?.length) {
    row.detail += ` · cifrado/ofuscado a la vista: ${row.cifrado.join(', ')}`;
  }
  return row;
}

function toMarkdown(rows) {
  const lines = [
    '| Visor | HTTP | Bytes | Título | Scripts | Veredicto | Nota |',
    '| --- | ---: | ---: | --- | ---: | --- | --- |',
  ];
  for (const row of rows) {
    const page = row.page ? `${row.page.status}` : '—';
    const bytes = row.page ? `${row.page.bytes}` : '—';
    const title = clean(row.page?.title, 28) || '—';
    const destino = row.hop ? ` → ${new URL(row.hop.url).hostname}` : '';
    lines.push(`| ${new URL(row.embed).hostname}${destino} | ${page} | ${bytes} | ${title} | ${row.scripts.length} | ${row.verdict} | ${clean(row.detail, 150)} |`);
  }
  lines.push('');
  lines.push('Sonda de los visores de `OPAQUE`: solo HTTP y lectura de texto, sin ejecutar su JS.');
  return lines.join('\n');
}

const args = process.argv.slice(2).filter((arg) => /^https?:\/\//i.test(arg));
const embeds = args.length ? args : DEFAULT_EMBEDS;
console.log(`Midiendo ${embeds.length} visor(es)…`);
const rows = [];
for (const embed of embeds) {
  const row = await measure(embed);
  rows.push(row);
  console.log(`  ${row.verdict.padEnd(11)} ${new URL(embed).hostname} — ${row.detail}`);
}

const report = toMarkdown(rows);
fs.mkdirSync('.probe', { recursive: true });
fs.writeFileSync('.probe/opacos.md', `${report}\n`);
fs.writeFileSync('.probe/opacos.json', `${JSON.stringify(rows, null, 2)}\n`);
console.log(`\n${report}\n\nGuardado en .probe/opacos.md y .probe/opacos.json`);
