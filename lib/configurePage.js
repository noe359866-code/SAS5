'use strict';

/**
 * Página de configuración del addon (`/configure`).
 *
 * Es la única página web del proyecto y se sirve desde el mismo código en los
 * tres despliegues (Node/Vercel vía `api/index.js` y Cloudflare Worker vía
 * `worker.mjs`), así que no hay dos versiones que puedan divergir.
 *
 * Cómo funciona de punta a punta:
 *  1. El servidor inyecta los datos reales del addon (estantes de la M3U con su
 *     recuento de canales, fuentes VOD, valores por defecto y la configuración
 *     actual si la URL trae un segmento `/<cfg>/configure`).
 *  2. La página traduce la selección a un JSON compacto, lo codifica en
 *     base64url (`lib/userConfig.js` hace lo mismo en el cliente) y arma la URL
 *     `https://host/<segmento>/manifest.json`.
 *  3. «Instalar en Stremio» abre esa URL con el esquema `stremio://`; el addon
 *     aplica el segmento en cada petición (manifest, catálogos y streams).
 *
 * Sin dependencias externas ni peticiones de red: funciona en cualquier host y
 * no filtra nada del usuario (la configuración vive en su propia URL).
 */

const config = require('./config');
const userConfig = require('./userConfig');
const catalogs = require('./catalogs');

const M3U_URL = 'https://raw.githubusercontent.com/noe359866-code/SAS5/main/listas/ramdonlatam-tv.m3u';

/** Banderas/emoji de cada estante (países por ISO, temas por icono). */
const ISO_BY_GROUP = {
  Argentina: 'AR', Bolivia: 'BO', Brasil: 'BR', Canadá: 'CA', Chile: 'CL',
  Colombia: 'CO', 'Costa Rica': 'CR', Ecuador: 'EC', 'El Salvador': 'SV',
  España: 'ES', Guatemala: 'GT', Honduras: 'HN', México: 'MX', Nicaragua: 'NI',
  Panamá: 'PA', Paraguay: 'PY', Perú: 'PE', 'Puerto Rico': 'PR',
  'Rep. Dominicana': 'DO', Uruguay: 'UY', Venezuela: 'VE', 'EE. UU.': 'US',
};

const ICON_BY_GROUP = {
  Caribe: '🌴', Latinoamérica: '🌎', ENT: '🎶', Navidad: '🎄', Otros: '📡',
  Anime: '🎌', Cine: '🎬', Deportes: '⚽', Documentales: '🌍',
  Entretenimiento: '📺', Infantil: '🧸', Música: '🎵', Noticias: '📰',
  Religión: '🙏', '24/7': '♾️', Eventos: '🎟️', Plataformas: '🍿',
};

const KIND_LABELS = { pais: 'Países y regiones', tema: 'Temáticas', especial: 'Especiales' };

/** Icono por bloque de estantes TMDB en /configure. */
const SHELF_ICONS = { tmdb_base: '🎬', tmdb_platform: '📺', tmdb_genre: '🎭' };

function flagOf(iso) {
  const code = String(iso || '').toUpperCase();
  if (!/^[A-Z]{2}$/.test(code)) return '📡';
  return [...code].map((char) => String.fromCodePoint(0x1f1e6 + char.charCodeAt(0) - 65)).join('');
}

function iconForGroup(name) {
  if (Object.hasOwn(ICON_BY_GROUP, name)) return ICON_BY_GROUP[name];
  const iso = ISO_BY_GROUP[name];
  return iso ? flagOf(iso) : '📡';
}

function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/** JSON seguro dentro de `<script type="application/json">`. */
function jsonForScript(value) {
  return JSON.stringify(value)
    .replace(/</g, '\\u003c')
    .replace(/>/g, '\\u003e')
    .replace(/&/g, '\\u0026')
    .replace(/\u2028/g, '\\u2028')
    .replace(/\u2029/g, '\\u2029');
}

/** Datos reales del addon que consume la página. */
function pageData({ origin = '', cfg = null, version = '', addonName = '' } = {}) {
  const groups = userConfig.availableGroups().map((group) => ({
    id: group.id,
    name: group.name,
    count: group.count,
    verified: group.verified,
    kind: group.kind,
    icon: iconForGroup(group.name),
  }));
  const totals = groups.reduce(
    (acc, group) => ({
      groups: acc.groups + 1,
      channels: acc.channels + group.count,
      verified: acc.verified + group.verified,
    }),
    { groups: 0, channels: 0, verified: 0 },
  );
  return {
    addonName: addonName || config.addonName || 'RamdonLatam',
    version: version || '2.5.0',
    origin: String(origin || '').replace(/\/+$/, ''),
    current: cfg ? userConfig.compact(cfg) : null,
    defaults: userConfig.compact(userConfig.defaults()),
    groups,
    totals,
    kinds: KIND_LABELS,
    providers: userConfig.VOD_PROVIDERS.map(({ key, name, group }) => ({ key, name, group })),
    providerGroups: userConfig.PROVIDER_GROUPS,
    // Estantes de películas/series (TMDB). Se sirven agrupados para que la
    // página los pinte por bloques: generales, plataformas y géneros.
    shelfGroups: catalogs.SHELF_GROUPS.map((group) => ({
      id: group.id,
      label: group.label,
      hint: group.hint,
      shelves: group.shelves.map((shelf) => ({ key: shelf.key, label: shelf.label })),
    })),
    // Sin claves en el despliegue las filas saldrían vacías: la página lo avisa
    // en vez de dejar al usuario marcando casillas que no hacen nada.
    tmdbConfigured: Boolean(config.tmdbConfigured),
    options: {
      sort: userConfig.SORT_OPTIONS,
      audio: userConfig.AUDIO_OPTIONS,
      quality: userConfig.QUALITY_OPTIONS,
      perPage: userConfig.PER_PAGE_OPTIONS,
      signals: { min: userConfig.SIGNALS_MIN, max: userConfig.SIGNALS_MAX },
    },
    links: {
      manifest: `${String(origin || '').replace(/\/+$/, '')}/manifest.json`,
      health: `${String(origin || '').replace(/\/+$/, '')}/healthz`,
      m3u: M3U_URL,
    },
  };
}

/* ------------------------------------------------------------------ *
 * Estilos
 * ------------------------------------------------------------------ */

const STYLES = `
    :root {
      --bg: #06070b;
      --bg-soft: #0b0d14;
      --card: rgba(255, 255, 255, 0.045);
      --card-strong: rgba(255, 255, 255, 0.075);
      --line: rgba(255, 255, 255, 0.09);
      --line-strong: rgba(255, 255, 255, 0.18);
      --text: #f4f6fb;
      --muted: #99a1b3;
      --faint: #6b7385;
      --live: #ff4757;
      --accent: #7c5cff;
      --accent-2: #22d3ee;
      --ok: #2ee6a8;
      --radius: 22px;
      --radius-sm: 14px;
      --shadow: 0 30px 70px -30px rgba(0, 0, 0, 0.9);
      --grad: linear-gradient(120deg, var(--live), #ff8a5c 45%, var(--accent));
    }
    *, *::before, *::after { box-sizing: border-box; }
    html { -webkit-text-size-adjust: 100%; }
    body {
      margin: 0;
      min-height: 100vh;
      color: var(--text);
      font-family: ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto,
        "Helvetica Neue", Arial, "Noto Sans", sans-serif;
      font-size: 15px;
      line-height: 1.5;
      background: var(--bg);
      -webkit-font-smoothing: antialiased;
      text-rendering: optimizeLegibility;
      overflow-x: hidden;
    }
    /* Fondo: aurora en movimiento + rejilla técnica muy tenue. */
    .aurora { position: fixed; inset: 0; z-index: -2; overflow: hidden; pointer-events: none; }
    .aurora span {
      position: absolute; display: block; border-radius: 50%;
      filter: blur(90px); opacity: 0.55; mix-blend-mode: screen;
    }
    .aurora .a1 { width: 46rem; height: 46rem; left: -12rem; top: -18rem;
      background: radial-gradient(circle at 30% 30%, #ff4757, transparent 62%);
      animation: drift1 26s ease-in-out infinite; }
    .aurora .a2 { width: 40rem; height: 40rem; right: -10rem; top: -6rem;
      background: radial-gradient(circle at 60% 40%, #7c5cff, transparent 62%);
      animation: drift2 32s ease-in-out infinite; }
    .aurora .a3 { width: 34rem; height: 34rem; left: 24%; bottom: -16rem;
      background: radial-gradient(circle at 50% 50%, #22d3ee, transparent 65%);
      opacity: 0.32; animation: drift3 38s ease-in-out infinite; }
    .grid-overlay {
      position: fixed; inset: 0; z-index: -1; pointer-events: none; opacity: 0.5;
      background-image:
        linear-gradient(rgba(255,255,255,0.028) 1px, transparent 1px),
        linear-gradient(90deg, rgba(255,255,255,0.028) 1px, transparent 1px);
      background-size: 64px 64px;
      mask-image: radial-gradient(ellipse 90% 60% at 50% 0%, #000 20%, transparent 78%);
      -webkit-mask-image: radial-gradient(ellipse 90% 60% at 50% 0%, #000 20%, transparent 78%);
    }
    @keyframes drift1 { 50% { transform: translate3d(6rem, 4rem, 0) scale(1.12); } }
    @keyframes drift2 { 50% { transform: translate3d(-7rem, 6rem, 0) scale(1.06); } }
    @keyframes drift3 { 50% { transform: translate3d(4rem, -6rem, 0) scale(1.15); } }

    .shell { width: min(1180px, 100%); margin: 0 auto; padding: 22px 20px 96px; }

    /* Cabecera */
    .topbar {
      position: sticky; top: 12px; z-index: 30;
      display: flex; align-items: center; gap: 14px;
      padding: 12px 16px; margin-bottom: 22px;
      border: 1px solid var(--line); border-radius: 999px;
      background: rgba(9, 11, 18, 0.72);
      backdrop-filter: blur(22px) saturate(160%);
      -webkit-backdrop-filter: blur(22px) saturate(160%);
      box-shadow: var(--shadow);
    }
    .mark {
      width: 42px; height: 42px; flex: 0 0 auto; border-radius: 13px;
      object-fit: cover; background: var(--card-strong);
      border: 1px solid var(--line);
      box-shadow: 0 8px 22px rgba(0,0,0,.5);
    }
    .topbar h1 { margin: 0; font-size: 1.02rem; font-weight: 650; letter-spacing: -0.01em; }
    .topbar .tag { margin: 1px 0 0; color: var(--muted); font-size: 0.78rem; }
    .topbar .spacer { flex: 1 1 auto; }
    .pill {
      display: inline-flex; align-items: center; gap: 7px;
      padding: 6px 12px; border-radius: 999px; font-size: 0.74rem; font-weight: 600;
      color: var(--muted); border: 1px solid var(--line); background: var(--card);
      white-space: nowrap;
    }
    .pill.live { color: #ffd7db; border-color: rgba(255,71,87,.4); background: rgba(255,71,87,.14); }
    .dot { width: 7px; height: 7px; border-radius: 50%; background: var(--live); box-shadow: 0 0 0 0 rgba(255,71,87,.6); animation: pulse 2.4s infinite; }
    @keyframes pulse { 70% { box-shadow: 0 0 0 8px rgba(255,71,87,0); } 100% { box-shadow: 0 0 0 0 rgba(255,71,87,0); } }

    /* Hero */
    .hero { margin: 4px 0 24px; max-width: 46rem; }
    .hero h2 {
      margin: 0 0 10px; font-size: clamp(1.9rem, 4.4vw, 2.9rem); line-height: 1.06;
      font-weight: 720; letter-spacing: -0.03em;
    }
    .hero h2 em {
      font-style: normal; background: var(--grad);
      -webkit-background-clip: text; background-clip: text; color: transparent;
    }
    .hero p { margin: 0; color: var(--muted); font-size: 1rem; max-width: 40rem; }

    .layout { display: grid; gap: 20px; grid-template-columns: minmax(0, 1fr); align-items: start; }
    @media (min-width: 1000px) { .layout { grid-template-columns: minmax(0, 1fr) 358px; } }

    .stack { display: grid; gap: 18px; min-width: 0; }

    .card {
      border: 1px solid var(--line); border-radius: var(--radius);
      background: linear-gradient(180deg, rgba(255,255,255,.055), rgba(255,255,255,.02));
      box-shadow: var(--shadow);
      padding: 20px;
      position: relative;
      overflow: hidden;
    }
    .card::after {
      content: ""; position: absolute; inset: 0 0 auto 0; height: 1px;
      background: linear-gradient(90deg, transparent, rgba(255,255,255,.22), transparent);
    }
    .card-head { display: flex; align-items: flex-start; gap: 12px; margin-bottom: 16px; }
    .card-head .num {
      flex: 0 0 auto; width: 30px; height: 30px; border-radius: 10px;
      display: grid; place-items: center; font-size: 0.8rem; font-weight: 700;
      color: #fff; background: var(--grad); box-shadow: 0 6px 18px rgba(124,92,255,.35);
    }
    .card-head h3 { margin: 0; font-size: 1.02rem; font-weight: 650; letter-spacing: -0.01em; }
    .card-head p { margin: 2px 0 0; color: var(--muted); font-size: 0.84rem; }

    .field { margin-bottom: 16px; }
    .field:last-child { margin-bottom: 0; }
    .label {
      display: flex; align-items: baseline; justify-content: space-between; gap: 10px;
      font-size: 0.75rem; font-weight: 650; letter-spacing: 0.07em;
      text-transform: uppercase; color: var(--faint); margin-bottom: 9px;
    }
    .label .hint { text-transform: none; letter-spacing: 0; font-weight: 500; color: var(--muted); font-size: 0.78rem; }
    .hint-inline { margin: 8px 0 0; color: var(--faint); font-size: 0.78rem; }

    /* Controles segmentados */
    .segmented { display: flex; flex-wrap: wrap; gap: 6px; padding: 5px; border-radius: 16px;
      background: rgba(0,0,0,.35); border: 1px solid var(--line); }
    .segmented label {
      position: relative; flex: 1 1 auto; text-align: center; cursor: pointer;
      padding: 9px 12px; border-radius: 12px; font-size: 0.86rem; font-weight: 560;
      color: var(--muted); transition: color .18s ease, background .18s ease, transform .18s cubic-bezier(.2,.8,.2,1);
      user-select: none; white-space: nowrap;
    }
    .segmented label:hover { color: var(--text); background: rgba(255,255,255,.05); }
    .segmented input { position: absolute; opacity: 0; width: 1px; height: 1px; }
    .segmented input:checked + span { color: #fff; }
    .segmented label:has(input:checked), .segmented label.is-on {
      background: var(--card-strong); color: #fff;
      box-shadow: inset 0 0 0 1px var(--line-strong), 0 8px 20px -12px rgba(0,0,0,.9);
    }
    .segmented label.is-on span { color: #fff; }
    .segmented label:has(input:focus-visible) { outline: 2px solid var(--accent-2); outline-offset: 2px; }

    /* Select */
    select {
      width: 100%; appearance: none; cursor: pointer;
      padding: 12px 40px 12px 14px; border-radius: var(--radius-sm);
      border: 1px solid var(--line); background: rgba(0,0,0,.35); color: var(--text);
      font: inherit; font-size: 0.92rem; transition: border-color .18s ease, background .18s ease;
      background-image: url("data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='16' height='16' viewBox='0 0 24 24' fill='none' stroke='%2399a1b3' stroke-width='2.4' stroke-linecap='round'><path d='M6 9l6 6 6-6'/></svg>");
      background-repeat: no-repeat; background-position: right 14px center;
    }
    select:hover { border-color: var(--line-strong); }
    select:focus-visible { outline: 2px solid var(--accent-2); outline-offset: 2px; }
    option { background: #10131c; color: var(--text); }

    /* Switch */
    .switch { display: flex; align-items: center; gap: 14px; cursor: pointer; user-select: none;
      padding: 13px 15px; border-radius: var(--radius-sm);
      border: 1px solid var(--line); background: rgba(0,0,0,.25);
      transition: border-color .18s ease, background .18s ease; }
    .switch:hover { border-color: var(--line-strong); background: rgba(255,255,255,.045); }
    .switch input { position: absolute; opacity: 0; width: 1px; height: 1px; }
    .switch .track {
      position: relative; flex: 0 0 auto; width: 46px; height: 27px; border-radius: 999px;
      background: rgba(255,255,255,.14); border: 1px solid var(--line);
      transition: background .22s ease, border-color .22s ease;
    }
    .switch .track::after {
      content: ""; position: absolute; top: 2px; left: 2px; width: 21px; height: 21px;
      border-radius: 50%; background: #fff; box-shadow: 0 2px 6px rgba(0,0,0,.5);
      transition: transform .22s cubic-bezier(.2,.8,.2,1);
    }
    .switch input:checked + .track, .switch.is-on .track { background: var(--grad); border-color: transparent; }
    .switch input:checked + .track::after, .switch.is-on .track::after { transform: translateX(19px); }
    .switch input:focus-visible + .track { outline: 2px solid var(--accent-2); outline-offset: 3px; }
    .switch .copy { min-width: 0; }
    .switch .copy strong { display: block; font-size: 0.92rem; font-weight: 600; }
    .switch .copy span { display: block; color: var(--muted); font-size: 0.8rem; }

    /* Slider */
    .slider-row { display: flex; align-items: center; gap: 16px; }
    input[type="range"] { flex: 1 1 auto; appearance: none; height: 26px; background: transparent; cursor: pointer; }
    input[type="range"]::-webkit-slider-runnable-track { height: 6px; border-radius: 999px;
      background: linear-gradient(90deg, var(--live), var(--accent)); opacity: .85; }
    input[type="range"]::-moz-range-track { height: 6px; border-radius: 999px;
      background: linear-gradient(90deg, var(--live), var(--accent)); opacity: .85; }
    input[type="range"]::-webkit-slider-thumb { appearance: none; width: 20px; height: 20px; margin-top: -7px;
      border-radius: 50%; background: #fff; border: 1px solid rgba(0,0,0,.2);
      box-shadow: 0 4px 12px rgba(0,0,0,.55); transition: transform .16s ease; }
    input[type="range"]::-moz-range-thumb { width: 20px; height: 20px; border-radius: 50%; background: #fff;
      border: 1px solid rgba(0,0,0,.2); box-shadow: 0 4px 12px rgba(0,0,0,.55); }
    input[type="range"]:active::-webkit-slider-thumb { transform: scale(1.14); }
    input[type="range"]:focus-visible { outline: 2px solid var(--accent-2); outline-offset: 4px; border-radius: 999px; }
    .bubble {
      flex: 0 0 auto; min-width: 54px; text-align: center; padding: 7px 10px;
      border-radius: 12px; font-weight: 700; font-size: 0.9rem;
      background: var(--card-strong); border: 1px solid var(--line-strong);
      font-variant-numeric: tabular-nums;
    }

    /* Buscador + acciones rápidas */
    .toolbar { display: flex; flex-wrap: wrap; gap: 8px; align-items: center; margin-bottom: 14px; }
    .search { position: relative; flex: 1 1 210px; min-width: 0; }
    .search input {
      width: 100%; padding: 11px 14px 11px 38px; border-radius: 999px;
      border: 1px solid var(--line); background: rgba(0,0,0,.35); color: var(--text);
      font: inherit; font-size: 0.9rem;
    }
    .search input::placeholder { color: var(--faint); }
    .search input:focus-visible { outline: 2px solid var(--accent-2); outline-offset: 2px; }
    .search svg { position: absolute; left: 13px; top: 50%; transform: translateY(-50%); opacity: .55; }
    .mini {
      cursor: pointer; border: 1px solid var(--line); background: var(--card);
      color: var(--muted); font: inherit; font-size: 0.8rem; font-weight: 600;
      padding: 9px 13px; border-radius: 999px; transition: all .18s ease; white-space: nowrap;
    }
    .mini:hover { color: var(--text); border-color: var(--line-strong); background: var(--card-strong); transform: translateY(-1px); }
    .mini:focus-visible { outline: 2px solid var(--accent-2); outline-offset: 2px; }

    .kind { margin-bottom: 16px; }
    .kind:last-child { margin-bottom: 0; }
    .kind-title { display: flex; align-items: center; gap: 9px; margin-bottom: 9px;
      font-size: 0.74rem; font-weight: 650; letter-spacing: .08em; text-transform: uppercase; color: var(--faint); }
    .kind-title .count { color: var(--muted); font-weight: 600; letter-spacing: 0; text-transform: none; }
    .chips { display: grid; gap: 8px; grid-template-columns: repeat(auto-fill, minmax(158px, 1fr)); }
    .chip {
      position: relative; display: flex; align-items: center; gap: 10px; cursor: pointer;
      padding: 10px 12px; border-radius: var(--radius-sm);
      border: 1px solid var(--line); background: rgba(255,255,255,.03);
      transition: transform .16s cubic-bezier(.2,.8,.2,1), border-color .16s ease, background .16s ease, box-shadow .16s ease;
      user-select: none;
    }
    .chip:hover { transform: translateY(-2px); border-color: var(--line-strong); background: var(--card); }
    .chip input { position: absolute; opacity: 0; width: 1px; height: 1px; }
    .chip .ico { font-size: 1.05rem; line-height: 1; flex: 0 0 auto; filter: saturate(1.1); }
    .chip .txt { min-width: 0; flex: 1 1 auto; }
    .chip .txt b { display: block; font-size: 0.86rem; font-weight: 580; letter-spacing: -0.01em;
      white-space: nowrap; overflow: hidden; text-overflow: ellipsis; color: var(--muted); transition: color .16s ease; }
    .chip .txt small { display: block; font-size: 0.71rem; color: var(--faint); font-variant-numeric: tabular-nums; }
    .chip .tick {
      flex: 0 0 auto; width: 19px; height: 19px; border-radius: 6px;
      border: 1px solid var(--line-strong); background: rgba(0,0,0,.3);
      display: grid; place-items: center; transition: all .16s ease;
    }
    .chip .tick svg { opacity: 0; transform: scale(.6); transition: all .16s ease; }
    .chip:has(input:checked), .chip.is-on {
      border-color: rgba(255,71,87,.55);
      background: linear-gradient(180deg, rgba(255,71,87,.16), rgba(124,92,255,.12));
      box-shadow: 0 10px 26px -16px rgba(255,71,87,.8);
    }
    .chip:has(input:checked) .txt b, .chip.is-on .txt b { color: #fff; }
    .chip:has(input:checked) .tick, .chip.is-on .tick { background: var(--grad); border-color: transparent; }
    .chip:has(input:checked) .tick svg, .chip.is-on .tick svg { opacity: 1; transform: scale(1); }
    .chip:has(input:focus-visible) { outline: 2px solid var(--accent-2); outline-offset: 2px; }
    .chip[hidden] { display: none; }

    /* Panel lateral de instalación */
    .aside { position: relative; }
    @media (min-width: 1000px) { .aside { position: sticky; top: 86px; } }
    .install { display: grid; gap: 14px; }
    .summary { display: grid; gap: 10px; }
    .stat { display: flex; align-items: center; justify-content: space-between; gap: 10px;
      padding: 10px 13px; border-radius: var(--radius-sm);
      background: rgba(0,0,0,.28); border: 1px solid var(--line); }
    .stat span { color: var(--muted); font-size: 0.82rem; }
    .stat b { font-size: 0.95rem; font-weight: 680; font-variant-numeric: tabular-nums; }
    .stat b.grad { background: var(--grad); -webkit-background-clip: text; background-clip: text; color: transparent; }
    .active-filters { display: flex; flex-wrap: wrap; gap: 6px; min-height: 4px; }
    .tag-filter {
      display: inline-flex; align-items: center; gap: 6px;
      padding: 5px 10px; border-radius: 999px; font-size: 0.74rem; font-weight: 600;
      color: #ffe3e6; background: rgba(255,71,87,.16); border: 1px solid rgba(255,71,87,.35);
    }
    .url-box {
      display: flex; align-items: center; gap: 8px; padding: 10px 12px;
      border-radius: var(--radius-sm); border: 1px solid var(--line);
      background: rgba(0,0,0,.45);
      font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
      font-size: 0.72rem; color: var(--muted); word-break: break-all; line-height: 1.45;
      max-height: 92px; overflow: auto;
    }
    .btn {
      position: relative; display: inline-flex; align-items: center; justify-content: center; gap: 9px;
      width: 100%; padding: 14px 18px; border-radius: 999px; cursor: pointer;
      font: inherit; font-size: 0.95rem; font-weight: 650; text-decoration: none;
      border: 1px solid transparent; transition: transform .16s cubic-bezier(.2,.8,.2,1), box-shadow .18s ease, background .18s ease, opacity .18s ease;
    }
    .btn:active { transform: scale(.985); }
    .btn:focus-visible { outline: 2px solid var(--accent-2); outline-offset: 3px; }
    .btn-primary { color: #fff; background: var(--grad); background-size: 160% 160%;
      box-shadow: 0 16px 34px -16px rgba(255,71,87,.85); animation: sheen 9s ease infinite; }
    @keyframes sheen { 50% { background-position: 100% 50%; } }
    .btn-primary:hover { transform: translateY(-2px); box-shadow: 0 22px 40px -16px rgba(255,71,87,.95); }
    .btn-ghost { color: var(--text); background: var(--card); border-color: var(--line); }
    .btn-ghost:hover { background: var(--card-strong); border-color: var(--line-strong); transform: translateY(-2px); }
    .btn-row { display: grid; gap: 9px; grid-template-columns: 1fr 1fr; }
    .status { min-height: 18px; margin: 0; text-align: center; font-size: 0.8rem; color: var(--ok); }
    .status[data-tone="warn"] { color: #ffd479; }
    .steps { margin: 4px 0 0; padding: 0 0 0 18px; color: var(--muted); font-size: 0.82rem; }
    .steps li { margin-bottom: 5px; }
    .steps li::marker { color: var(--live); font-weight: 700; }

    .foot { margin-top: 22px; display: flex; flex-wrap: wrap; gap: 10px 18px; align-items: center;
      color: var(--faint); font-size: 0.8rem; }
    .foot a { color: var(--muted); text-decoration: none; border-bottom: 1px dashed rgba(255,255,255,.18); }
    .foot a:hover { color: var(--text); border-bottom-color: var(--text); }

    /* Barra inferior en móvil */
    .dock {
      position: fixed; left: 0; right: 0; bottom: 0; z-index: 40;
      display: grid; grid-template-columns: 1fr auto; gap: 10px; align-items: center;
      padding: 12px 16px calc(12px + env(safe-area-inset-bottom));
      background: rgba(7,8,13,.86); border-top: 1px solid var(--line);
      backdrop-filter: blur(20px) saturate(160%);
      -webkit-backdrop-filter: blur(20px) saturate(160%);
    }
    .dock .btn { width: auto; padding: 13px 20px; }
    .dock-info { min-width: 0; }
    .dock-info b { display: block; font-size: 0.86rem; font-weight: 640;
      white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .dock-info span { display: block; font-size: 0.73rem; color: var(--muted);
      white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    @media (min-width: 1000px) { .dock { display: none; } .shell { padding-bottom: 40px; } }

    code { font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
      font-size: 0.86em; padding: 1px 5px; border-radius: 6px;
      background: rgba(255,255,255,.07); border: 1px solid var(--line); color: var(--muted); }

    .noscript { margin: 0 0 18px; padding: 14px 16px; border-radius: var(--radius-sm);
      border: 1px solid rgba(255,212,121,.4); background: rgba(255,212,121,.1);
      color: #ffe6b0; font-size: 0.88rem; }
    .noscript code { color: #fff; }

    @media (max-width: 620px) {
      .shell { padding: 14px 12px 96px; }
      .topbar { border-radius: 20px; padding: 10px 12px; gap: 10px; top: 8px; }
      .topbar .pill, .topbar .tag { display: none; }
      .topbar h1 { font-size: 0.95rem; }
      .card { padding: 16px; border-radius: 18px; }
      .chips { grid-template-columns: repeat(auto-fill, minmax(138px, 1fr)); }
      .segmented label { padding: 9px 10px; font-size: 0.82rem; }
      .btn-row { grid-template-columns: 1fr; }
    }

    @media (prefers-reduced-motion: reduce) {
      *, *::before, *::after { animation-duration: .001ms !important; animation-iteration-count: 1 !important;
        transition-duration: .001ms !important; }
    }
`;

/* ------------------------------------------------------------------ *
 * Marcado
 * ------------------------------------------------------------------ */

const TICK_SVG = '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round"><path d="M20 6L9 17l-5-5"/></svg>';
const SEARCH_SVG = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2.2" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><path d="M20 20l-3.2-3.2"/></svg>';

function segmented({ name, options, selected, legend }) {
  const items = options.map((option) => `
          <label title="${escapeHtml(option.hint || option.label)}">
            <input type="radio" name="${escapeHtml(name)}" value="${escapeHtml(option.key)}"${option.key === selected ? ' checked' : ''}>
            <span>${escapeHtml(option.label)}</span>
          </label>`).join('');
  return `
        <div class="field">
          <div class="label"><span>${escapeHtml(legend)}</span></div>
          <div class="segmented" role="radiogroup" aria-label="${escapeHtml(legend)}">${items}
          </div>
        </div>`;
}

/** Pliega diacríticos para que «mexi» encuentre «México» al buscar. */
function fold(value) {
  return String(value ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
}

function chipItem({ name, value, checked, icon, meta, field }) {
  return `
            <label class="chip" data-search="${escapeHtml(fold(`${name} ${meta}`))}">
              <input type="checkbox" name="${escapeHtml(field)}" value="${escapeHtml(value)}"${checked ? ' checked' : ''}>
              <span class="ico" aria-hidden="true">${escapeHtml(icon)}</span>
              <span class="txt"><b>${escapeHtml(name)}</b><small>${escapeHtml(meta)}</small></span>
              <span class="tick" aria-hidden="true">${TICK_SVG}</span>
            </label>`;
}


function groupSection(kind, title, groups, selectedIds) {
  if (!groups.length) return '';
  return `
          <div class="kind" data-kind="${escapeHtml(kind)}">
            <div class="kind-title">${escapeHtml(title)} <span class="count">· ${groups.length}</span></div>
            <div class="chips">${groups.map((group) => chipItem({
              field: 'groups',
              name: group.name,
              value: group.id,
              checked: selectedIds.has(group.id),
              icon: group.icon,
              meta: `${group.count.toLocaleString('es')} canales · ${group.verified.toLocaleString('es')} verificados`,
            })).join('')}
            </div>
          </div>`;
}

/**
 * HTML completo de `/configure`.
 *
 * @param {object} options
 * @param {string} options.origin origen público (para armar las URLs)
 * @param {object|null} options.cfg configuración actual de la URL
 * @param {string} options.version versión del addon
 */
function renderConfigurePage({ origin = '', cfg = null, version = '', addonName = '' } = {}) {
  const data = pageData({ origin, cfg, version, addonName });
  const normalized = cfg ? userConfig.normalize(cfg) : userConfig.defaults();
  const selectedGroups = new Set(
    normalized.groups ? normalized.groups : data.groups.map((group) => group.id),
  );
  const selectedProviders = new Set(
    normalized.providers ? normalized.providers : data.providers.map((provider) => provider.key),
  );
  // A diferencia de los grupos y las fuentes, aquí el valor por defecto es
  // «ninguno»: los estantes TMDB se activan a propósito y solo caben unos
  // cuantos en el manifest (tope de 8 KB del addonCollection API).
  const selectedShelves = new Set(userConfig.enabledShelves(normalized));
  const byKind = (kind) => data.groups.filter((group) => group.kind === kind);
  const countryGroups = byKind('pais');
  const providerSections = data.providerGroups
    .map((section) => ({
      ...section,
      items: data.providers.filter((provider) => provider.group === section.key),
    }))
    .filter((section) => section.items.length);

  const html = `<!DOCTYPE html>
<html lang="es">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
  <meta name="color-scheme" content="dark">
  <meta name="robots" content="noindex, nofollow">
  <meta name="description" content="Configura tu addon RamdonLatam para Stremio: elige países, temáticas, calidad y fuentes, e instálalo con un clic.">
  <title>Configurar · ${escapeHtml(data.addonName)}</title>
  <link rel="icon" href="${escapeHtml(data.origin)}/assets/logo.png">
  <style>${STYLES}
  </style>
</head>
<body>
  <div class="aurora" aria-hidden="true"><span class="a1"></span><span class="a2"></span><span class="a3"></span></div>
  <div class="grid-overlay" aria-hidden="true"></div>

  <div class="shell">
    <header class="topbar">
      <img class="mark" src="${escapeHtml(data.origin)}/assets/logo.png" alt="" width="42" height="42"
        onerror="this.style.visibility='hidden'">
      <div>
        <h1>${escapeHtml(data.addonName)}</h1>
        <p class="tag">Configurador del addon para Stremio · v${escapeHtml(data.version)}</p>
      </div>
      <div class="spacer"></div>
      <span class="pill live" title="Canales en vivo disponibles"><span class="dot"></span>${data.totals.channels.toLocaleString('es')} canales</span>
      <button class="mini" type="button" id="resetTop">Restablecer</button>
    </header>

    <section class="hero">
      <h2>Arma tu addon <em>a medida</em> y llévatelo a Stremio.</h2>
      <p>Elige qué estantes de TV en vivo quieres ver, prioriza tu país y decide cómo se resuelven las películas y series. Tu selección viaja codificada en la URL: sin cuentas, sin servidores que guardar nada.</p>
    </section>

    <noscript>
      <p class="noscript">Este configurador necesita JavaScript para generar tu URL personalizada.
      Puedes instalar el addon completo ahora mismo con <code>${escapeHtml(data.origin)}/manifest.json</code>
      (en Stremio: <code>stremio://${escapeHtml(String(data.origin).replace(/^https?:\/\//i, ''))}/manifest.json</code>).</p>
    </noscript>

    <div class="layout">
      <form class="stack" id="configForm" autocomplete="off">
        <section class="card">
          <div class="card-head">
            <span class="num" aria-hidden="true">1</span>
            <div>
              <h3>TV en vivo</h3>
              <p>Cómo se ven los estantes de canales y sus señales.</p>
            </div>
          </div>

          <div class="field">
            <div class="label"><span>País o región principal</span><span class="hint" id="countryHint">Va primero en Stremio</span></div>
            <select id="country" name="country">
              <option value="">Sin prioridad (orden de la lista)</option>
${countryGroups.map((group) => `              <option value="${escapeHtml(group.id)}"${normalized.country === group.id ? ' selected' : ''}>${escapeHtml(`${group.icon} ${group.name} · ${group.count.toLocaleString('es')} canales`)}</option>`).join('\n')}
            </select>
          </div>
${segmented({ name: 'sort', legend: 'Orden de los canales', options: data.options.sort, selected: normalized.sort })}
${segmented({ name: 'perPage', legend: 'Canales por página', options: data.options.perPage.map((value) => ({ key: String(value), label: String(value), hint: `${value} canales por estante` })), selected: String(normalized.perPage) })}

          <div class="field">
            <div class="label"><span>Señales por canal</span><span class="hint">Opciones alternativas al reproducir</span></div>
            <div class="slider-row">
              <input type="range" id="signals" name="signals" min="${data.options.signals.min}" max="${data.options.signals.max}" step="1" value="${normalized.signals}">
              <output class="bubble" id="signalsOut" for="signals">${normalized.signals}</output>
            </div>
            <p class="hint-inline">Menos señales = lista de reproducción más corta; más señales = más respaldos si una falla.</p>
          </div>

          <div class="field">
            <label class="switch" for="verified">
              <input type="checkbox" id="verified" name="verified"${normalized.verified ? ' checked' : ''}>
              <span class="track" aria-hidden="true"></span>
              <span class="copy">
                <strong>Solo señales verificadas</strong>
                <span>Oculta canales cuya emisión no se pudo comprobar (${data.totals.verified.toLocaleString('es')} de ${data.totals.channels.toLocaleString('es')} verificados)</span>
              </span>
            </label>
          </div>
        </section>

        <section class="card">
          <div class="card-head">
            <span class="num" aria-hidden="true">2</span>
            <div>
              <h3>Estantes del addon</h3>
              <p>Cada estante seleccionado aparece como catálogo en Stremio.</p>
            </div>
          </div>

          <div class="toolbar">
            <div class="search">
              ${SEARCH_SVG}
              <input type="search" id="groupSearch" placeholder="Buscar país o temática…" aria-label="Buscar estante">
            </div>
            <button class="mini" type="button" id="allGroups">Todos</button>
            <button class="mini" type="button" id="latamGroups">Solo LatAm</button>
            <button class="mini" type="button" id="topicGroups">Solo temáticas</button>
            <button class="mini" type="button" id="noneGroups">Ninguno</button>
          </div>

          <div id="groupPicker">
${groupSection('pais', KIND_LABELS.pais, byKind('pais'), selectedGroups)}
${groupSection('tema', KIND_LABELS.tema, byKind('tema'), selectedGroups)}
${groupSection('especial', KIND_LABELS.especial, byKind('especial'), selectedGroups)}
          </div>
          <p class="hint-inline" id="groupNote"></p>
        </section>

        <section class="card">
          <div class="card-head">
            <span class="num" aria-hidden="true">3</span>
            <div>
              <h3>Películas y series</h3>
              <p>El addon también aporta enlaces a fichas de Cinemeta (<code>tt…</code>).</p>
            </div>
          </div>

          <div class="field">
            <div class="label">
              <span>Estantes en tu manifest</span>
              <span class="hint"><button class="mini" type="button" id="noShelves" style="padding:4px 9px">Ninguno</button></span>
            </div>
            <div id="shelfPicker">
${data.shelfGroups.map((section) => `
              <div class="kind">
                <div class="kind-title">${escapeHtml(section.label)} <span class="count">· ${section.shelves.length}</span></div>
                ${section.hint ? `<p class="hint-inline" style="margin:0 0 8px">${escapeHtml(section.hint)}</p>` : ''}
                <div class="chips">${section.shelves.map((shelf) => chipItem({
                  field: 'vod',
                  name: shelf.label,
                  value: shelf.key,
                  checked: selectedShelves.has(shelf.key),
                  icon: SHELF_ICONS[section.id] || '🎬',
                  meta: shelf.key,
                })).join('')}
                </div>
              </div>`).join('')}
            </div>
            <p class="hint-inline" id="shelfNote"></p>
${data.tmdbConfigured ? '' : `            <p class="hint-inline" style="color:#ffd479">Este despliegue no tiene <code>TMDB_API_KEY</code>: los estantes que marques saldrán vacíos hasta que se configure la clave.</p>`}
          </div>
${segmented({ name: 'audio', legend: 'Idioma preferido', options: data.options.audio, selected: normalized.audio })}
${segmented({ name: 'quality', legend: 'Calidad máxima', options: data.options.quality, selected: normalized.quality })}

          <div class="field">
            <div class="label"><span>Fuentes activas</span><span class="hint"><button class="mini" type="button" id="allProviders" style="padding:4px 9px">Todas</button></span></div>
            <div id="providerPicker">
${providerSections.map((section) => `
              <div class="kind">
                <div class="kind-title">${escapeHtml(section.label)} <span class="count">· ${section.items.length}</span></div>
                <div class="chips">${section.items.map((provider) => chipItem({
                  field: 'providers',
                  name: provider.name,
                  value: provider.key,
                  checked: selectedProviders.has(provider.key),
                  icon: '🛰️',
                  meta: provider.key,
                })).join('')}
                </div>
              </div>`).join('')}
            </div>
            <p class="hint-inline">Si ninguna fuente cumple tus filtros, el addon sigue ofreciendo lo que tenga: nunca te quedarás sin reproducción por configuración.</p>
          </div>
        </section>
      </form>

      <aside class="aside">
        <section class="card install">
          <div class="card-head">
            <span class="num" aria-hidden="true">✓</span>
            <div>
              <h3 id="addonTitle">${escapeHtml(data.addonName)}</h3>
              <p>Así se verá en Stremio.</p>
            </div>
          </div>

          <div class="summary" aria-live="polite">
            <div class="stat"><span>Estantes activos</span><b id="statGroups">—</b></div>
            <div class="stat"><span>Canales disponibles</span><b id="statChannels" class="grad">—</b></div>
            <div class="stat"><span>Fuentes VOD</span><b id="statProviders">—</b></div>
            <div class="active-filters" id="activeFilters"></div>
          </div>

          <div>
            <div class="label"><span>URL de instalación</span></div>
            <div class="url-box" id="urlBox" aria-live="polite">—</div>
          </div>

          <a class="btn btn-primary" id="installBtn" href="#" rel="noopener">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3v12"/><path d="M7 10l5 5 5-5"/><path d="M5 21h14"/></svg>
            Instalar en Stremio
          </a>
          <div class="btn-row">
            <button class="btn btn-ghost" type="button" id="copyBtn">Copiar URL</button>
            <a class="btn btn-ghost" id="manifestBtn" href="#" target="_blank" rel="noopener">Ver manifest</a>
          </div>
          <p class="status" id="status" role="status" aria-live="polite"></p>

          <ol class="steps">
            <li>Pulsa <b>Instalar en Stremio</b> (o copia la URL).</li>
            <li>En Stremio: <b>Addons → Community → pegar URL</b> si no se abre solo.</li>
            <li>Los estantes elegidos aparecen al instante en <b>Descubrir → TV</b>.</li>
          </ol>
        </section>
      </aside>
    </div>

    <footer class="foot">
      <span>La configuración vive en tu URL: nada se guarda en el servidor.</span>
      <a href="${escapeHtml(data.links.manifest)}">manifest.json</a>
      <a href="${escapeHtml(data.links.health)}">healthz</a>
      <a href="${escapeHtml(data.links.m3u)}" target="_blank" rel="noopener">Lista M3U pública</a>
    </footer>
  </div>

  <div class="dock">
    <div class="dock-info"><b id="dockTitle">${escapeHtml(data.addonName)}</b><span id="dockSummary">—</span></div>
    <a class="btn btn-primary" id="dockInstall" href="#" rel="noopener">Instalar</a>
  </div>

  <script id="rl-configure-data" type="application/json">${jsonForScript(data)}</script>
  <script>${CLIENT_SCRIPT}</script>
</body>
</html>
`;
  return html;
}

/* ------------------------------------------------------------------ *
 * Lógica del cliente (vainilla, sin dependencias ni red)
 * ------------------------------------------------------------------ */

const CLIENT_SCRIPT = `
(function () {
  'use strict';

  var dataEl = document.getElementById('rl-configure-data');
  var DATA = null;
  try { DATA = dataEl ? JSON.parse(dataEl.textContent) : null; } catch (err) { DATA = null; }
  if (!DATA || !Array.isArray(DATA.groups)) {
    var box = document.getElementById('urlBox');
    if (box) box.textContent = 'No se pudieron cargar los datos del addon. Recarga la página.';
    return;
  }

  var $ = function (id) { return document.getElementById(id); };
  var form = $('configForm');
  var groupInputs = Array.prototype.slice.call(document.querySelectorAll('#groupPicker input[type="checkbox"]'));
  var providerInputs = Array.prototype.slice.call(document.querySelectorAll('#providerPicker input[type="checkbox"]'));
  var shelfInputs = Array.prototype.slice.call(document.querySelectorAll('#shelfPicker input[type="checkbox"]'));
  var countryEl = $('country');
  var verifiedEl = $('verified');
  var signalsEl = $('signals');
  var signalsOut = $('signalsOut');
  var searchEl = $('groupSearch');
  var urlBox = $('urlBox');
  var installBtn = $('installBtn');
  var dockInstall = $('dockInstall');
  var manifestBtn = $('manifestBtn');
  var copyBtn = $('copyBtn');
  var statusEl = $('status');
  var statGroups = $('statGroups');
  var statChannels = $('statChannels');
  var statProviders = $('statProviders');
  var activeFilters = $('activeFilters');
  var addonTitle = $('addonTitle');
  var dockTitle = $('dockTitle');
  var dockSummary = $('dockSummary');
  var groupNote = $('groupNote');
  var shelfNote = $('shelfNote');

  var groupsById = {};
  DATA.groups.forEach(function (g) { groupsById[g.id] = g; });
  var providersByKey = {};
  DATA.providers.forEach(function (p) { providersByKey[p.key] = p; });

  var LATAM = ['argentina','bolivia','brasil','caribe','chile','colombia','costa-rica','ecuador',
    'el-salvador','espana','guatemala','honduras','latinoamerica','mexico','nicaragua','panama',
    'paraguay','peru','puerto-rico','rep-dominicana','uruguay','venezuela','ent','navidad'];

  function slugOf(id) { return String(id || '').replace(/^tv_m3u_/, ''); }

  function fold(value) {
    return String(value == null ? '' : value)
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase();
  }

  // UTF-8 ↔ base64url con respaldo para navegadores/webviews sin TextEncoder:
  // el configurador debe funcionar en cualquier navegador, no solo en modernos.
  function toUtf8Bytes(text) {
    if (typeof TextEncoder !== 'undefined') return new TextEncoder().encode(text);
    var escaped = unescape(encodeURIComponent(text));
    var bytes = new Uint8Array(escaped.length);
    for (var i = 0; i < escaped.length; i++) bytes[i] = escaped.charCodeAt(i);
    return bytes;
  }

  function fromUtf8Bytes(bytes) {
    if (typeof TextDecoder !== 'undefined') return new TextDecoder('utf-8').decode(bytes);
    var binary = '';
    for (var i = 0; i < bytes.length; i++) binary += String.fromCharCode(bytes[i]);
    return decodeURIComponent(escape(binary));
  }

  function base64Url(bytes) {
    var binary = '';
    for (var i = 0; i < bytes.length; i++) binary += String.fromCharCode(bytes[i]);
    return btoa(binary).replace(/\\+/g, '-').replace(/\\//g, '_').replace(/=+$/, '');
  }

  function encodeConfig(cfg) {
    if (!Object.keys(cfg).length) return '';
    return base64Url(toUtf8Bytes(JSON.stringify(cfg)));
  }

  function decodeSegment(segment) {
    try {
      var std = String(segment).replace(/-/g, '+').replace(/_/g, '/');
      while (std.length % 4) std += '=';
      var binary = atob(std);
      var bytes = new Uint8Array(binary.length);
      for (var i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
      return JSON.parse(fromUtf8Bytes(bytes));
    } catch (err) { return null; }
  }

  function radio(name) {
    var el = form && form.querySelector('input[name="' + name + '"]:checked');
    return el ? el.value : '';
  }

  function checkedValues(inputs) {
    return inputs.filter(function (i) { return i.checked; }).map(function (i) { return i.value; });
  }

  /** Recoge la selección actual como objeto compacto (solo lo que cambia algo). */
  function collect() {
    var cfg = {};
    var groups = checkedValues(groupInputs);
    if (groups.length && groups.length < groupInputs.length) {
      // Se serializa la lista más corta: marcar o desmarcar unos pocos estantes
      // no debe convertir la URL en un texto interminable.
      var missing = groupInputs
        .filter(function (input) { return !input.checked; })
        .map(function (input) { return slugOf(input.value); });
      // Sin ordenar: el DOM ya va en el orden canónico de la lista M3U.
      if (missing.length < groups.length) cfg.omit = missing;
      else cfg.groups = groups.map(slugOf);
    }
    var country = countryEl ? countryEl.value : '';
    if (country) cfg.country = slugOf(country);
    if (verifiedEl && verifiedEl.checked) cfg.verified = true;
    var sort = radio('sort');
    if (sort && sort !== 'default') cfg.sort = sort;
    var perPage = parseInt(radio('perPage'), 10);
    if (perPage && perPage !== 100) cfg.perPage = perPage;
    var signals = signalsEl ? parseInt(signalsEl.value, 10) : 8;
    if (signals && signals !== 8) cfg.signals = signals;
    var audio = radio('audio');
    if (audio && audio !== 'all') cfg.audio = audio;
    var quality = radio('quality');
    if (quality && quality !== 'all') cfg.quality = quality;
    var providers = checkedValues(providerInputs);
    if (providers.length && providers.length < providerInputs.length) {
      var offProviders = providerInputs
        .filter(function (input) { return !input.checked; })
        .map(function (input) { return input.value; });
      if (offProviders.length < providers.length) cfg.omitProviders = offProviders;
      else cfg.providers = providers.slice();
    }
    // Estantes TMDB: siempre lista explícita y con la clave «vod». No hay forma
    // corta de «todos menos algunos» porque activarlos todos no cabe en los
    // 8 KB del manifest, y el orden del DOM ya es el editorial.
    var shelves = checkedValues(shelfInputs);
    if (shelves.length) cfg.vod = shelves.slice();
    return cfg;
  }

  function manifestUrl() {
    var segment = encodeConfig(collect());
    var origin = DATA.origin || window.location.origin;
    return origin + (segment ? '/' + segment : '') + '/manifest.json';
  }

  function fmt(n) { return Number(n || 0).toLocaleString('es'); }

  function addonName() {
    var base = DATA.addonName || 'RamdonLatam';
    var country = countryEl ? countryEl.value : '';
    if (country && groupsById[country]) return base + ' · ' + groupsById[country].name;
    if (verifiedEl && verifiedEl.checked) return base + ' · Verificados';
    var groups = checkedValues(groupInputs);
    if (groups.length && groups.length < groupInputs.length) {
      return base + ' · ' + groups.length + (groups.length === 1 ? ' estante' : ' estantes');
    }
    return base;
  }

  function filters() {
    var out = [];
    var groups = checkedValues(groupInputs);
    if (!groups.length) out.push('Sin estantes activos');
    else if (groups.length < groupInputs.length) out.push(groups.length + ' de ' + groupInputs.length + ' estantes');
    if (verifiedEl && verifiedEl.checked) out.push('Solo verificados');
    var sort = radio('sort');
    if (sort && sort !== 'default') {
      var opt = (DATA.options.sort || []).filter(function (o) { return o.key === sort; })[0];
      out.push('Orden: ' + (opt ? opt.label : sort));
    }
    var perPage = radio('perPage');
    if (perPage && perPage !== '100') out.push(perPage + ' por página');
    var signals = signalsEl ? signalsEl.value : '';
    if (signals && signals !== '8') out.push(signals + ' señales/canal');
    var audio = radio('audio');
    if (audio && audio !== 'all') {
      var a = (DATA.options.audio || []).filter(function (o) { return o.key === audio; })[0];
      out.push('Audio: ' + (a ? a.label : audio));
    }
    var quality = radio('quality');
    if (quality && quality !== 'all') {
      var q = (DATA.options.quality || []).filter(function (o) { return o.key === quality; })[0];
      out.push(q ? q.label : quality);
    }
    var providers = checkedValues(providerInputs);
    if (providers.length && providers.length < providerInputs.length) {
      out.push(providers.length + ' fuentes VOD');
    }
    return out;
  }

  /** Respaldo para navegadores sin :has() — marca la etiqueta del input activo. */
  function markSelected() {
    var inputs = document.querySelectorAll('#configForm input[type="checkbox"], #configForm input[type="radio"]');
    Array.prototype.forEach.call(inputs, function (input) {
      var label = input.closest ? input.closest('label') : null;
      if (!label) return;
      if (input.checked) label.classList.add('is-on');
      else label.classList.remove('is-on');
    });
  }

  function sync() {
    markSelected();
    var url = manifestUrl();
    var groups = checkedValues(groupInputs);
    var channels = groups.reduce(function (total, id) {
      var g = groupsById[id];
      return total + (g ? g.count : 0);
    }, 0);
    var verified = groups.reduce(function (total, id) {
      var g = groupsById[id];
      return total + (g ? g.verified : 0);
    }, 0);
    var usable = verifiedEl && verifiedEl.checked ? verified : channels;
    var providers = checkedValues(providerInputs);

    if (urlBox) urlBox.textContent = url;
    if (installBtn) installBtn.href = url.replace(/^https?:/i, 'stremio:');
    if (dockInstall) dockInstall.href = installBtn ? installBtn.href : url;
    if (manifestBtn) manifestBtn.href = url;
    if (statGroups) statGroups.textContent = groups.length + ' / ' + groupInputs.length;
    if (statChannels) statChannels.textContent = fmt(usable);
    if (statProviders) statProviders.textContent = providers.length + ' / ' + providerInputs.length;
    var name = addonName();
    if (addonTitle) addonTitle.textContent = name;
    if (dockTitle) dockTitle.textContent = name;
    if (dockSummary) dockSummary.textContent = groups.length + ' estantes · ' + fmt(usable) + ' canales';
    if (signalsOut) signalsOut.textContent = signalsEl ? signalsEl.value : '8';
    if (groupNote) {
      groupNote.textContent = groups.length
        ? groups.length + ' estantes seleccionados · ' + fmt(usable) + ' canales en tu addon.'
        : 'Selecciona al menos un estante: sin estantes el addon no muestra catálogos.';
      groupNote.style.color = groups.length ? '' : '#ffd479';
    }
    if (shelfNote) {
      var shelves = checkedValues(shelfInputs);
      shelfNote.textContent = shelves.length
        ? shelves.length + (shelves.length === 1 ? ' estante marcado' : ' estantes marcados')
          + ' · cada uno añade hasta dos filas (películas y series). Stremio corta el manifest'
          + ' a 8 KB: si marcas demasiados, los últimos no aparecerán.'
        : 'Ningún estante de películas o series: tu addon se queda solo con los canales de TV.';
      shelfNote.style.color = '';
    }
    if (activeFilters) {
      var list = filters();
      activeFilters.textContent = '';
      list.forEach(function (text) {
        var span = document.createElement('span');
        span.className = 'tag-filter';
        span.textContent = text;
        activeFilters.appendChild(span);
      });
    }
    var disabled = !groups.length;
    if (installBtn) installBtn.setAttribute('aria-disabled', disabled ? 'true' : 'false');
    if (dockInstall) dockInstall.setAttribute('aria-disabled', disabled ? 'true' : 'false');

    // La URL de la página refleja la selección: recargar o compartir conserva todo.
    try {
      var segment = encodeConfig(collect());
      var target = '/' + (segment ? segment + '/' : '') + 'configure';
      if (window.location.pathname !== target) {
        window.history.replaceState(null, '', target + window.location.search);
      }
    } catch (err) { /* sin history (p. ej. archivo local): no pasa nada */ }
  }

  function flash(message, tone) {
    if (!statusEl) return;
    statusEl.textContent = message;
    statusEl.setAttribute('data-tone', tone === 'warn' ? 'warn' : 'ok');
    window.clearTimeout(flash.timer);
    flash.timer = window.setTimeout(function () {
      statusEl.textContent = '';
      statusEl.removeAttribute('data-tone');
    }, 3600);
  }

  function setAll(inputs, value) {
    inputs.forEach(function (input) { input.checked = value; });
    sync();
  }

  function setGroupSlugs(slugs) {
    var wanted = {};
    slugs.forEach(function (slug) { wanted[slug] = true; });
    groupInputs.forEach(function (input) {
      var slug = slugOf(input.value);
      var known = wanted[slug] !== undefined || wanted[input.value] !== undefined;
      input.checked = known;
    });
    sync();
  }

  /** Aplica una configuración (de la URL o de un enlace compartido). */
  function applyConfig(raw) {
    if (!raw || typeof raw !== 'object') return;
    if (Array.isArray(raw.groups)) {
      var wanted = {};
      raw.groups.forEach(function (g) { wanted[slugOf(g)] = true; wanted[g] = true; });
      groupInputs.forEach(function (input) {
        input.checked = Boolean(wanted[slugOf(input.value)] || wanted[input.value]);
      });
    }
    if (Array.isArray(raw.omit)) {
      var dropped = {};
      raw.omit.forEach(function (g) { dropped[slugOf(g)] = true; dropped[g] = true; });
      groupInputs.forEach(function (input) {
        input.checked = !(dropped[slugOf(input.value)] || dropped[input.value]);
      });
    }
    if (countryEl && raw.country) {
      var slug = slugOf(raw.country);
      var found = DATA.groups.filter(function (g) { return slugOf(g.id) === slug && g.kind === 'pais'; })[0];
      countryEl.value = found ? found.id : '';
    }
    if (verifiedEl) verifiedEl.checked = raw.verified === true;
    ['sort', 'audio', 'quality'].forEach(function (name) {
      if (!raw[name] || !form) return;
      var input = form.querySelector('input[name="' + name + '"][value="' + raw[name] + '"]');
      if (input) input.checked = true;
    });
    if (form && raw.perPage) {
      var perPageInput = form.querySelector('input[name="perPage"][value="' + String(raw.perPage) + '"]');
      if (perPageInput) perPageInput.checked = true;
    }
    if (signalsEl && raw.signals) {
      var value = Math.max(1, Math.min(8, parseInt(raw.signals, 10) || 8));
      signalsEl.value = String(value);
    }
    if (Array.isArray(raw.providers)) {
      var keys = {};
      raw.providers.forEach(function (key) { keys[key] = true; });
      providerInputs.forEach(function (input) { input.checked = Boolean(keys[input.value]); });
    }
    if (Array.isArray(raw.omitProviders)) {
      var off = {};
      raw.omitProviders.forEach(function (key) { off[key] = true; });
      providerInputs.forEach(function (input) { input.checked = !off[input.value]; });
    }
    // Los estantes TMDB no vienen marcados por defecto: si la URL no trae «vod»,
    // se desmarcan todos (un enlace compartido sin películas no debe inventarlas).
    var wantedShelves = {};
    if (Array.isArray(raw.vod) || Array.isArray(raw.vodShelves)) {
      (raw.vod || raw.vodShelves).forEach(function (key) { wantedShelves[String(key).toLowerCase()] = true; });
    }
    shelfInputs.forEach(function (input) { input.checked = Boolean(wantedShelves[input.value]); });
  }

  function segmentFromLocation() {
    var parts = window.location.pathname.split('/').filter(Boolean);
    if (!parts.length) return null;
    var candidate = parts[0];
    if (candidate === 'configure' || candidate === 'manifest.json') return null;
    if (parts.length < 2) return null;
    return decodeSegment(candidate);
  }

  // Estado inicial: la configuración inyectada por el servidor manda; si la
  // página se sirvió como archivo estático, se decodifica desde la URL.
  applyConfig(DATA.current || segmentFromLocation());
  if (!checkedValues(groupInputs).length) setAll(groupInputs, true);

  if (form) form.addEventListener('input', sync);
  if (form) form.addEventListener('change', sync);
  if (form) form.addEventListener('submit', function (event) { event.preventDefault(); sync(); });

  if (searchEl) {
    searchEl.addEventListener('input', function () {
      var q = fold(searchEl.value.trim());
      document.querySelectorAll('#groupPicker .chip').forEach(function (chip) {
        var haystack = chip.getAttribute('data-search') || '';
        chip.hidden = Boolean(q) && haystack.indexOf(q) === -1;
      });
      document.querySelectorAll('#groupPicker .kind').forEach(function (kind) {
        var visible = kind.querySelectorAll('.chip:not([hidden])').length;
        kind.hidden = visible === 0;
      });
    });
  }

  var bindings = [
    ['allGroups', function () { setAll(groupInputs, true); flash('Todos los estantes activados.'); }],
    ['noneGroups', function () { setAll(groupInputs, false); flash('Ningún estante activo: elige al menos uno.', 'warn'); }],
    ['latamGroups', function () { setGroupSlugs(LATAM); flash('Solo países y regiones en español.'); }],
    ['topicGroups', function () {
      setAll(groupInputs, false);
      groupInputs.forEach(function (input) {
        var g = groupsById[input.value];
        input.checked = Boolean(g && g.kind !== 'pais');
      });
      sync();
      flash('Solo estantes temáticos y especiales.');
    }],
    ['allProviders', function () { setAll(providerInputs, true); flash('Todas las fuentes activadas.'); }],
    ['noShelves', function () { setAll(shelfInputs, false); sync(); flash('Estantes de películas y series desactivados.'); }],
    ['resetTop', function () { reset(); }],
  ];
  bindings.forEach(function (pair) {
    var el = $(pair[0]);
    if (el) el.addEventListener('click', pair[1]);
  });

  function reset() {
    setAll(groupInputs, true);
    setAll(providerInputs, true);
    // Los estantes TMDB vuelven a su valor por defecto: ninguno.
    setAll(shelfInputs, false);
    if (countryEl) countryEl.value = '';
    if (verifiedEl) verifiedEl.checked = false;
    if (signalsEl) signalsEl.value = '8';
    if (form) {
      ['sort', 'audio', 'quality'].forEach(function (name) {
        var first = form.querySelector('input[name="' + name + '"]');
        if (first) first.checked = true;
      });
      var perPage = form.querySelector('input[name="perPage"][value="100"]');
      if (perPage) perPage.checked = true;
    }
    if (searchEl) { searchEl.value = ''; searchEl.dispatchEvent(new Event('input')); }
    sync();
    flash('Configuración restablecida.');
  }

  function copyUrl() {
    var url = manifestUrl();
    var done = function () { flash('URL copiada. Pégala en Stremio → Addons.'); };
    var fail = function () { flash('No se pudo copiar: selecciona la URL y copia manualmente.', 'warn'); };
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(url).then(done, fallbackCopy);
        return;
      }
    } catch (err) { /* seguir con el método clásico */ }
    fallbackCopy();

    function fallbackCopy() {
      try {
        var area = document.createElement('textarea');
        area.value = url;
        area.setAttribute('readonly', 'readonly');
        area.style.position = 'fixed';
        area.style.opacity = '0';
        document.body.appendChild(area);
        area.select();
        var ok = document.execCommand('copy');
        document.body.removeChild(area);
        if (ok) done(); else fail();
      } catch (err) { fail(); }
    }
  }
  if (copyBtn) copyBtn.addEventListener('click', copyUrl);

  [installBtn, dockInstall].forEach(function (btn) {
    if (!btn) return;
    btn.addEventListener('click', function (event) {
      if (!checkedValues(groupInputs).length) {
        event.preventDefault();
        flash('Activa al menos un estante para instalar el addon.', 'warn');
      }
    });
  });

  sync();
})();
`;

module.exports = { renderConfigurePage, pageData, iconForGroup, KIND_LABELS };
