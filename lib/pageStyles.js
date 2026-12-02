'use strict';

/**
 * Hoja de estilo compartida de las páginas del addon (`/configure`, `/aportar`).
 *
 * Vive sola para que dos páginas no carguen el mismo CSS dos veces en el bundle
 * del Worker: son ~370 líneas y, con el gzip del deploy, la diferencia se nota.
 * Literal puro, sin interpolaciones —las páginas añaden lo suyo aparte.
 */
const BASE_STYLES = `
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
    /* Sistema visual compartido: superficies sobrias, contraste y jerarquía. */
    :root {
      --bg: #090b13; --bg-soft: #101321;
      --card: rgba(255,255,255,.045); --card-strong: rgba(255,255,255,.085);
      --line: rgba(200,207,235,.13); --line-strong: rgba(200,207,235,.26);
      --text: #f6f6fb; --muted: #b2b8cb; --faint: #929aaf;
      --accent: #8d7aff; --accent-2: #9fe6e0;
      --grad: linear-gradient(115deg, #df617b, #b271d7 55%, #877bff);
      --shadow: 0 18px 60px rgba(0,0,0,.22);
    }
    html { scroll-behavior: smooth; scroll-padding-top: 105px; }
    body { background: var(--bg); }
    .aurora span { opacity: .25; filter: blur(110px); }
    .grid-overlay { opacity: .22; }
    .shell { width: min(1240px, 100%); padding-top: 20px; }
    .topbar { border-radius: 18px; background: rgba(16,19,33,.9); box-shadow: 0 12px 40px rgba(0,0,0,.2); }
    .mark { border-radius: 12px; }
    .topbar h1 { font-weight: 750; }
    .topbar .tag { color: var(--muted); }
    .hero {
      position: relative; max-width: none; overflow: hidden;
      margin: 0 0 24px; padding: clamp(26px, 4.5vw, 54px);
      border: 1px solid var(--line); border-radius: 26px;
      background: radial-gradient(ellipse at 90% 0%, rgba(141,122,255,.17), transparent 45%),
        linear-gradient(125deg, #171a2a, #10131e 70%);
      box-shadow: var(--shadow);
    }
    .hero::after { content: ""; position: absolute; width: 220px; height: 220px; right: -75px; top: -100px;
      border: 1px solid rgba(180,169,255,.16); border-radius: 50%; box-shadow: 0 0 0 32px rgba(180,169,255,.025), 0 0 0 64px rgba(180,169,255,.025); pointer-events: none; }
    .eyebrow { display: inline-flex; align-items: center; gap: 8px; margin: 0 0 16px;
      color: #d0c5ff; text-transform: uppercase; letter-spacing: .14em; font-size: .69rem; font-weight: 750; }
    .eyebrow::before { content: ""; width: 20px; height: 2px; background: #c79cff; }
    .hero h2 { max-width: 760px; font-size: clamp(2rem, 4.8vw, 3.8rem); letter-spacing: -.045em; line-height: 1.04; }
    .hero p { max-width: 670px; color: #bbc1d2; line-height: 1.7; }
    .layout { gap: 22px; }
    .stack { gap: 16px; }
    .card { background: linear-gradient(155deg, rgba(27,30,46,.98), rgba(16,19,30,.98)); border-color: var(--line); padding: 24px; }
    .card::after { background: linear-gradient(90deg, transparent, rgba(177,165,255,.3), transparent); }
    .card-head { gap: 14px; margin-bottom: 22px; }
    .card-head h3 { font-size: 1.13rem; font-weight: 720; }
    .card-head p { line-height: 1.5; }
    .card-head .num { width: 36px; height: 36px; border-radius: 12px; box-shadow: none; }
    .label { color: #b6bdd0; font-size: .72rem; }
    .segmented, .switch, select, .search, .stat, .url-box { background-color: rgba(7,9,17,.46); }
    .chip { background: rgba(8,10,19,.42); }
    .chip:has(input:checked), .chip.is-on { border-color: rgba(176,147,255,.65); background: rgba(139,112,220,.17); }
    .btn { min-height: 46px; border-radius: 13px; }
    .btn-primary { animation: none; background-size: auto; box-shadow: 0 12px 28px rgba(161,99,180,.2); }
    .mini { min-height: 36px; }
    .aside .card { border-color: rgba(180,165,255,.2); }
    .dock { background: rgba(13,16,27,.94); }
    .section-nav { display: flex; flex-wrap: wrap; gap: 8px; margin: 0 0 20px; }
    .section-nav a { display: inline-flex; align-items: center; gap: 8px; min-height: 40px; padding: 8px 14px;
      border: 1px solid var(--line); border-radius: 12px; background: rgba(255,255,255,.035);
      color: var(--muted); text-decoration: none; font-size: .82rem; font-weight: 650; }
    .section-nav a:hover { color: var(--text); border-color: var(--line-strong); background: var(--card-strong); }
    .section-nav a:focus-visible, .skip-link:focus-visible { outline: 2px solid var(--accent-2); outline-offset: 3px; }
    .section-nav span { color: #cbb5ff; font-size: .73rem; }
    .skip-link { position: fixed; z-index: 100; top: 8px; left: 12px; padding: 12px 16px;
      transform: translateY(-160%); color: #fff; background: #3d2c72; border-radius: 10px; text-decoration: none; }
    .skip-link:focus { transform: translateY(0); }
    @media (max-width: 620px) {
      .hero { border-radius: 20px; padding: 26px 20px; }
      .hero h2 { font-size: clamp(1.85rem, 8vw, 2.5rem); }
      .hero p { font-size: .93rem; }
      .card { padding: 18px; }
      .section-nav { flex-wrap: nowrap; overflow-x: auto; padding-bottom: 5px; }
      .section-nav a { white-space: nowrap; flex: 0 0 auto; }
    }
    @media (prefers-reduced-motion: reduce) { html { scroll-behavior: auto; } }

`;

module.exports = { BASE_STYLES };
