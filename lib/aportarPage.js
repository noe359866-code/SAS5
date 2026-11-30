'use strict';

/**
 * Página pública de aportes: `/aportar`.
 *
 * Es la puerta de entrada a `submit_link()` (ver `supabase/comunidad.sql`). El
 * formulario envía por POST al propio addon y es el addon quien llama a la base
 * con la clave `anon`, así que la clave no se expone al navegador.
 *
 * Decisiones de diseño:
 *
 *   - **Sin cuenta y sin JavaScript obligatorio.** Un alias y listo; los campos
 *     condicionales se ocultan con una clase que añade el script, así que sin JS
 *     se ven todos y el servidor ignora los que no aplican.
 *   - **La obra se pide como enlace o id.** Nadie sabe de memoria un `tt0133093`,
 *     pero cualquiera puede copiar la URL de IMDb o TMDB; `lib/aportar.js` saca
 *     el id de ahí (y de paso el tipo, si viene de TMDB).
 *   - **Todo nace `pending`.** La página lo dice en vez de prometer publicación:
 *     se comprueba solo y se publica si está vivo.
 *
 * OJO: el script de cliente vive dentro de un *template literal*. No escribir
 * acentos graves en él.
 */
const { BASE_STYLES } = require('./pageStyles');

/** Idiomas que el filtro del usuario admite (`LANGUAGES` de streamChoices). */
const LANGUAGE_OPTIONS = ['Latino', 'Castellano', 'Subtitulado', 'Portugués'];
const QUALITY_OPTIONS = ['480p', '720p', '1080p', '4K'];

/** Lo que se le dice al donante según lo que el addon puede hacer con el visor. */
const HOST_MODE_HINT = {
  dedicated: '',
  generic: ' · sin extractor dedicado',
  none: ' · solo .m3u8 o .mp4 directo',
};
/** Los que mejor funcionan, arriba. */
const HOST_MODE_ORDER = { dedicated: 0, generic: 1, none: 2 };

function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

const APORTAR_STYLES = `
    input[type="text"], input[type="number"], input[type="url"], input[type="email"], textarea {
      width: 100%; padding: 13px 15px; border-radius: var(--radius-sm);
      background: rgba(255,255,255,.05); border: 1px solid var(--line);
      color: var(--text); font: inherit; font-size: 0.93rem;
      transition: border-color .16s ease, background .16s ease;
    }
    input::placeholder, textarea::placeholder { color: var(--faint); }
    input:hover, textarea:hover { border-color: var(--line-strong); }
    input:focus-visible, textarea:focus-visible, select:focus-visible {
      outline: 2px solid var(--accent-2); outline-offset: 2px;
    }
    textarea { resize: vertical; min-height: 84px; line-height: 1.5;
      font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; font-size: 0.82rem; }
    input[type="number"] { max-width: 132px; }
    input.bad, textarea.bad { border-color: #ff6b7a; background: rgba(255,71,87,.07); }
    input.good { border-color: rgba(46,230,168,.5); }

    .num-row { display: flex; flex-wrap: wrap; gap: 14px; }
    .num-row .field { flex: 0 0 auto; margin: 0; }

    .banner { display: flex; gap: 13px; align-items: flex-start; margin: 0 0 18px;
      padding: 15px 17px; border-radius: var(--radius-sm); border: 1px solid var(--line);
      background: var(--card); font-size: 0.9rem; line-height: 1.55; }
    .banner b { display: block; margin-bottom: 3px; font-size: 0.95rem; }
    .banner .ico { flex: 0 0 auto; font-size: 1.15rem; line-height: 1.3; }
    .banner.ok { border-color: rgba(46,230,168,.38); background: rgba(46,230,168,.08); }
    .banner.ok b { color: var(--ok); }
    .banner.err { border-color: rgba(255,71,87,.42); background: rgba(255,71,87,.08); }
    .banner.err b { color: #ff8a94; }
    .banner code { color: #fff; }

    .note { margin: 7px 0 0; font-size: 0.78rem; color: var(--faint); line-height: 1.5; }
    .note b { color: var(--muted); font-weight: 600; }
    /* Aviso de lista de respaldo: mismo ámbar que el resto de la página. */
    .note-warn { margin-top: 10px; padding: 9px 12px; border-radius: 10px;
      border: 1px solid rgba(255,196,87,.34); background: rgba(255,196,87,.08);
      color: #ffd79a; }
    .note-warn code { color: #fff; }

    .steps { display: grid; gap: 12px; margin: 0 0 20px;
      grid-template-columns: repeat(auto-fit, minmax(210px, 1fr)); }
    .step { padding: 15px 16px; border-radius: var(--radius-sm);
      background: var(--card); border: 1px solid var(--line); }
    .step b { display: flex; align-items: center; gap: 8px; font-size: 0.88rem; }
    .step b i { display: inline-flex; align-items: center; justify-content: center;
      width: 21px; height: 21px; border-radius: 50%; font-style: normal; font-size: 0.72rem;
      background: var(--grad); color: #fff; }
    .step p { margin: 6px 0 0; font-size: 0.79rem; color: var(--muted); line-height: 1.5; }

    .rules { margin: 0; padding: 0 0 0 17px; font-size: 0.82rem; color: var(--muted);
      line-height: 1.65; }
    .rules li { margin-bottom: 6px; }
    .rules li::marker { color: var(--accent); }

    /* Mejora progresiva: sin JS se ve todo, con JS solo el panel activo. */
    .js [data-only] { display: none; }
    .js [data-only].on { display: block; }

    .submit-row { display: flex; flex-wrap: wrap; gap: 12px; align-items: center;
      margin-top: 4px; }
    .submit-row .btn { width: auto; flex: 1 1 220px; }
    .submit-row .who { font-size: 0.78rem; color: var(--faint); flex: 1 1 180px; }

    @media (max-width: 640px) {
      .submit-row .btn { flex: 1 1 100%; }
    }
`;

/** Panel conmutador de dos opciones (embed / torrent, película / serie…). */
function segmented({ name, options, selected, legend, onchange }) {
  return `          <div class="field">
            <div class="label"><span>${escapeHtml(legend)}</span></div>
            <div class="segmented" data-seg="${escapeHtml(name)}"${onchange ? ` data-onchange="${escapeHtml(onchange)}"` : ''}>
${options.map((option) => `              <label><input type="radio" name="${escapeHtml(name)}" value="${escapeHtml(option.key)}"${String(selected) === String(option.key) ? ' checked' : ''}><span>${escapeHtml(option.label)}</span></label>`).join('\n')}
            </div>
          </div>`;
}

function field({ label, hint, inner, note, only, id }) {
  const onlyAttr = only ? ` data-only="${escapeHtml(only)}"` : '';
  return `          <div class="field"${onlyAttr}${id ? ` id="${escapeHtml(id)}"` : ''}>
            <div class="label"><span>${escapeHtml(label)}</span>${hint ? `<span class="hint">${escapeHtml(hint)}</span>` : ''}</div>
${inner}
${note ? `            <p class="note">${note}</p>` : ''}
          </div>`;
}

const CLIENT_SCRIPT = `
(function () {
  var root = document.documentElement;
  root.classList.add('js');
  var form = document.getElementById('aporteForm');
  if (!form) return;

  function q(sel) { return form.querySelector(sel); }
  function panels() { return form.querySelectorAll('[data-only]'); }

  /* Muestra solo el panel del grupo activo (kind, type, scope). */
  function sync(group) {
    var checked = form.querySelector('input[name="' + group + '"]:checked');
    var value = checked ? checked.value : '';
    var nodes = form.querySelectorAll('[data-only^="' + group + ':"]');
    for (var i = 0; i < nodes.length; i++) {
      var want = nodes[i].getAttribute('data-only') === group + ':' + value;
      nodes[i].classList.toggle('on', want);
    }
    /* Los campos de temporada/episodio solo tienen sentido en serie. */
    var serie = q('input[name="type"][value="series"]');
    var esSerie = serie && serie.checked;
    var numRow = document.getElementById('numRow');
    if (numRow) numRow.style.display = esSerie ? '' : 'none';
  }

  var radios = form.querySelectorAll('input[type="radio"]');
  for (var i = 0; i < radios.length; i++) {
    radios[i].addEventListener('change', function (ev) { sync(ev.target.name); });
  }
  ['kind', 'type', 'scope'].forEach(sync);

  /* La obra: acepta un enlace de IMDb/TMDB o el id suelto, y lo confirma. */
  var work = q('input[name="work"]');
  var workHint = document.getElementById('workHint');
  function previewWork() {
    if (!work || !workHint) return;
    var text = (work.value || '').trim();
    if (!text) { workHint.textContent = ''; work.classList.remove('good', 'bad'); return; }
    var imdb = text.match(/tt\\d{5,12}/);
    var tmdb = text.match(/themoviedb\\.org\\/(movie|tv)\\/(\\d+)/) || text.match(/^tmdb:(\\d+)$/i);
    if (imdb) {
      workHint.textContent = 'IMDb ' + imdb[0];
      work.classList.add('good'); work.classList.remove('bad');
      return;
    }
    if (tmdb) {
      var id = tmdb[2] || tmdb[1];
      workHint.textContent = 'TMDB ' + id + (tmdb[1] === 'tv' ? ' · serie' : tmdb[1] === 'movie' ? ' · película' : '');
      if (tmdb[1] === 'tv') { var s = q('input[name="type"][value="series"]'); if (s) { s.checked = true; sync('type'); } }
      if (tmdb[1] === 'movie') { var m = q('input[name="type"][value="movie"]'); if (m) { m.checked = true; sync('type'); } }
      work.classList.add('good'); work.classList.remove('bad');
      return;
    }
    workHint.textContent = 'No reconozco ese enlace: pega la URL de IMDb o TMDB, o escribe el id (tt0133093).';
    work.classList.add('bad'); work.classList.remove('good');
  }
  if (work) work.addEventListener('input', previewWork);
  previewWork();

  /* El info_hash son 40 hexadecimales: se dice al escribir, no al enviar. */
  var hash = q('input[name="hash"]');
  var hashHint = document.getElementById('hashHint');
  function previewHash() {
    if (!hash || !hashHint) return;
    var text = (hash.value || '').trim().replace(/^magnet:\\?\\?.*btih=([a-f0-9]{40}).*$/i, '$1');
    if (!text) { hashHint.textContent = ''; hash.classList.remove('good', 'bad'); return; }
    var ok = /^[a-f0-9]{40}$/i.test(text);
    hashHint.textContent = ok ? 'Correcto: ' + text.toLowerCase() : 'Faltan o sobran caracteres: son 40 hexadecimales (' + text.length + ').';
    hash.classList.toggle('good', ok); hash.classList.toggle('bad', !ok);
    if (ok && hash.value !== text.toLowerCase()) hash.value = text.toLowerCase();
  }
  if (hash) hash.addEventListener('input', previewHash);

  /* El alias se guarda en minúsculas: se normaliza mientras se escribe. */
  var handle = q('input[name="handle"]');
  var handleHint = document.getElementById('handleHint');
  function previewHandle() {
    if (!handle || !handleHint) return;
    var text = (handle.value || '').toLowerCase().replace(/[^a-z0-9._-]/g, '');
    if (text !== handle.value) handle.value = text;
    var ok = /^[a-z0-9._-]{2,32}$/.test(text);
    handleHint.textContent = text ? (ok ? 'Vale: aparecerá como ' + text : 'Entre 2 y 32 caracteres: letras, números, punto, guion y guion bajo.') : '';
    handle.classList.toggle('bad', Boolean(text) && !ok);
    handle.classList.toggle('good', ok);
  }
  if (handle) handle.addEventListener('input', previewHandle);

  /* La URL del embed debe ser http(s): aviso antes de gastar el envío. */
  var url = q('input[name="url"]');
  if (url) url.addEventListener('input', function () {
    var text = (url.value || '').trim();
    url.classList.toggle('bad', Boolean(text) && !/^https?:\\/\\//i.test(text));
  });
})();
`;

/**
 * Renderiza `/aportar`.
 *
 * @param {object} opts
 * @param {string} opts.origin      Origen absoluto (para el logo y los enlaces).
 * @param {string} opts.addonName   Nombre del addon, para la cabecera.
 * @param {string} opts.version     Versión, para la etiqueta.
 * @param {Array}  opts.hosts       `[{ code, name, hasExtractor }]` activos.
 * @param {object} [opts.values]    Campos a repoblar tras un fallo.
 * @param {object} [opts.result]    `{ ok, title, message, code }` para el banner.
 * @param {boolean} [opts.open]     `false` si Supabase no está configurado.
 * @param {string} [opts.action]    Destino del POST (por defecto `/aportar`).
 */
function renderAportarPage(opts = {}) {
  const {
    origin = '', addonName = 'RamdonLatam', version = '', hosts = [],
    values = {}, result = null, open = true, action = '/aportar', missing = [],
    hostsStale = false,
  } = opts;
  const v = values || {};
  const kind = v.kind === 'torrent' ? 'torrent' : 'embed';
  const type = v.type === 'series' ? 'series' : 'movie';
  const scope = ['episode', 'season', 'title'].includes(v.scope) ? v.scope : (type === 'movie' ? 'title' : 'episode');
  const lang = LANGUAGE_OPTIONS.includes(v.lang) ? v.lang : 'Latino';
  const quality = QUALITY_OPTIONS.includes(v.quality) ? v.quality : '';

  const hostOptions = (hosts.length ? hosts : [{ code: 'mixdrop', name: 'Mixdrop', mode: 'dedicated' }])
    .slice()
    .sort((a, b) => (HOST_MODE_ORDER[a.mode] ?? 3) - (HOST_MODE_ORDER[b.mode] ?? 3)
      || String(a.name || a.code).localeCompare(String(b.name || b.code), 'es'));

  const banner = result ? `    <div class="banner ${result.ok ? 'ok' : 'err'}" role="${result.ok ? 'status' : 'alert'}">
      <span class="ico" aria-hidden="true">${result.ok ? '✅' : '⚠️'}</span>
      <span><b>${escapeHtml(result.title || (result.ok ? 'Aporte recibido' : 'No se pudo enviar'))}</b>
      ${escapeHtml(result.message || '')}${result.code ? ` <code>${escapeHtml(result.code)}</code>` : ''}</span>
    </div>\n` : '';

  // La lista de anfitriones se lee de la base en cada visita. Si esa lectura
  // falla se pinta la de respaldo, que puede ofrecer anfitriones que la base no
  // tiene: el envío vuelve con `unknown-host` y no hay manera de saber por qué.
  // Mejor decirlo.
  const hostsStaleNote = hostsStale ? `            <p class="note note-warn" role="status">⚠️ No pude leer los anfitriones de la base de datos, así que esta lista es la de respaldo y puede estar desactualizada. Si al enviar sale <code>unknown-host</code>, el anfitrión que elegiste no existe en la base: hace falta aplicar <code>supabase/comunidad.sql</code>.</p>\n` : '';

  // Nombra lo que falta de verdad: sin esto el mensaje dice «la URL y la clave»
  // aunque solo falte una, y quien administra no sabe dónde mirar.
  const faltan = (Array.isArray(missing) && missing.length ? missing : ['SUPABASE_URL', 'SUPABASE_ANON_KEY'])
    .map((n) => `<code>${escapeHtml(String(n))}</code>`).join(' y ');
  const closed = open ? '' : `    <div class="banner err" role="alert">
      <span class="ico" aria-hidden="true">🔒</span>
      <span><b>Los aportes están cerrados</b>
      A esta instalación le falta ${faltan}. Sin base de datos no hay dónde
      guardar tu enlace.</span>
    </div>\n`;

  return `<!DOCTYPE html>
<html lang="es">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
  <meta name="color-scheme" content="dark">
  <meta name="robots" content="noindex, nofollow">
  <meta name="description" content="Aporta un enlace de película, serie o anime a RamdonLatam: embeds y torrents, con alias público y comprobación automática.">
  <title>Aportar un enlace · ${escapeHtml(addonName)}</title>
  <link rel="icon" href="${escapeHtml(origin)}/assets/logo.png">
  <style>${BASE_STYLES}
${APORTAR_STYLES}
  </style>
  <script>document.documentElement.classList.add('js');</script>
</head>
<body>
  <div class="aurora" aria-hidden="true"><span class="a1"></span><span class="a2"></span><span class="a3"></span></div>
  <div class="grid-overlay" aria-hidden="true"></div>

  <div class="shell">
    <header class="topbar">
      <img class="mark" src="${escapeHtml(origin)}/assets/logo.png" alt="" width="42" height="42"
        onerror="this.style.visibility='hidden'">
      <div>
        <h1>${escapeHtml(addonName)}</h1>
        <p class="tag">Aportes de la comunidad · v${escapeHtml(version)}</p>
      </div>
      <div class="spacer"></div>
      <a class="mini" href="${escapeHtml(origin)}/configure">Volver al configurador</a>
    </header>

    <section class="hero">
      <h2>¿Tienes un enlace que el addon no encuentra? <em>Aportalo.</em></h2>
      <p>Sin cuenta y sin instalar nada: pegas el enlace, firmas con un alias y el addon lo comprueba solo. Si está vivo, aparece en el Stremio de todo el mundo. Lo que aportes queda a tu nombre.</p>
    </section>

    <div class="steps">
      <div class="step"><b><i>1</i> Pegas el enlace</b><p>El visor de una web (Mixdrop, Filemoon…) o el <code>info_hash</code> de un torrent. Di de qué obra es y en qué idioma.</p></div>
      <div class="step"><b><i>2</i> Se comprueba solo</b><p>El bot abre el enlace y busca el vídeo de verdad. Si responde 403 o no hay medio, se rechaza y no molesta a nadie.</p></div>
      <div class="step"><b><i>3</i> Se publica</b><p>Entra en la base como aporte aprobado y el addon lo sirve en cuanto alguien pide esa obra.</p></div>
    </div>

${closed}${banner}
    <div class="layout">
      <form class="stack" id="aporteForm" method="post" action="${escapeHtml(action)}" autocomplete="off" novalidate>
        <section class="card">
          <div class="card-head">
            <span class="num" aria-hidden="true">1</span>
            <div>
              <h3>Qué aportas</h3>
              <p>Un visor de una web, o un torrent. Van por caminos distintos.</p>
            </div>
          </div>

${segmented({
  name: 'kind',
  legend: 'Tipo de aporte',
  selected: kind,
  options: [
    { key: 'embed', label: '🔗 Enlace de una web' },
    { key: 'torrent', label: '🧲 Torrent (P2P)' },
  ],
})}

          <div data-only="kind:embed">
${field({
  label: 'Anfitrión',
  hint: 'La web donde está el visor',
  inner: `            <select name="host">
${hostOptions.map((host) => `              <option value="${escapeHtml(host.code)}"${v.host === host.code ? ' selected' : ''}>${escapeHtml(host.name || host.code)}${escapeHtml(HOST_MODE_HINT[host.mode] ?? HOST_MODE_HINT.none)}</option>`).join('\n')}
            </select>`,
  note: 'Los marcados <b>«sin extractor dedicado»</b> se intentan abriendo el visor y buscando el vídeo dentro: si no sale, el aporte se rechaza solo y no pasa nada. De los marcados <b>«solo directo»</b> el addon no puede abrir el visor (están medidos como un muro de JavaScript), así que ahí pega el <code>.m3u8</code> o el <code>.mp4</code> directamente.',
})}
${hostsStaleNote}
${field({
  label: 'URL del enlace',
  inner: `            <input type="url" name="url" value="${escapeHtml(v.url || '')}" placeholder="https://mixdrop.co/e/…" spellcheck="false">`,
  note: 'La página del visor vale. Si tienes el <code>.m3u8</code>, mejor: no hace falta abrir nada y no caduca tan pronto.',
})}
          </div>

          <div data-only="kind:torrent">
${field({
  label: 'info_hash',
  hint: '40 caracteres hexadecimales',
  inner: `            <input type="text" name="hash" value="${escapeHtml(v.hash || '')}" placeholder="9a1b2c3d4e5f60718293a4b5c6d7e8f901234567" maxlength="40" spellcheck="false" autocapitalize="off">
            <p class="note" id="hashHint"></p>`,
  note: 'Es lo que va detrás de <code>btih:</code> en un magnet. Sin él Stremio no puede descargar nada.',
})}
${field({
  label: 'Trackers',
  hint: 'Opcional · uno por línea',
  inner: `            <textarea name="trackers" placeholder="udp://tracker.opentrackr.org:1337/announce" spellcheck="false">${escapeHtml(v.trackers || '')}</textarea>`,
  note: 'Ayudan a encontrar semillas. Máximo 12; si no pones ninguno, el magnet original ya los trae.',
})}
          </div>
        </section>

        <section class="card">
          <div class="card-head">
            <span class="num" aria-hidden="true">2</span>
            <div>
              <h3>De qué obra</h3>
              <p>El addon busca por id, no por título: hace falta IMDb o TMDB.</p>
            </div>
          </div>

${field({
  label: 'Enlace o id de la obra',
  hint: 'IMDb o TMDB',
  inner: `            <input type="text" name="work" value="${escapeHtml(v.work || '')}" placeholder="https://www.imdb.com/title/tt0133093/ o tt0133093" spellcheck="false" autocapitalize="off">
            <p class="note" id="workHint"></p>`,
  note: 'Copia la URL desde la página de la obra: se reconoce sola. Si es de TMDB, además sabemos si es película o serie.',
})}
${segmented({
  name: 'type',
  legend: 'Es una…',
  selected: type,
  options: [{ key: 'movie', label: '🎬 Película' }, { key: 'series', label: '📺 Serie o anime' }],
})}
          <div data-only="type:series">
${segmented({
  name: 'scope',
  legend: 'Qué cubre tu enlace',
  selected: scope,
  options: [
    { key: 'episode', label: 'Un episodio' },
    { key: 'season', label: 'Temporada completa' },
    { key: 'title', label: 'La serie completa' },
  ],
})}
            <div class="num-row" id="numRow">
${field({
  label: 'Temporada',
  inner: `              <input type="number" name="season" min="1" step="1" value="${escapeHtml(v.season ?? '')}" placeholder="1">`,
})}
              <div data-only="scope:episode">
${field({
  label: 'Episodio',
  inner: `                <input type="number" name="episode" min="1" step="1" value="${escapeHtml(v.episode ?? '')}" placeholder="5">`,
})}
              </div>
            </div>
            <p class="note">Si tu enlace es un pack de temporada o de la serie entera, dilo: el addon lo sirve también para un episodio concreto.</p>
          </div>
        </section>

        <section class="card">
          <div class="card-head">
            <span class="num" aria-hidden="true">3</span>
            <div>
              <h3>Detalles</h3>
              <p>Para que salga bien etiquetado en Stremio.</p>
            </div>
          </div>

${segmented({
  name: 'lang',
  legend: 'Idioma del audio',
  selected: lang,
  options: LANGUAGE_OPTIONS.map((option) => ({ key: option, label: option })),
})}
          <p class="note">El inglés queda fuera a propósito: el addon solo sirve doblajes en español, subtitulado en español y portugués brasileño.</p>
${field({
  label: 'Calidad',
  hint: 'Si la sabes',
  inner: `            <select name="quality">
              <option value="">No lo sé</option>
${QUALITY_OPTIONS.map((option) => `              <option value="${escapeHtml(option)}"${quality === option ? ' selected' : ''}>${escapeHtml(option)}</option>`).join('\n')}
            </select>`,
})}
${field({
  label: '¿De dónde sacaste el enlace?',
  hint: 'Opcional',
  inner: `            <input type="url" name="page" value="${escapeHtml(v.page || '')}" placeholder="https://ejemplo.com/pelicula/matrix" spellcheck="false">`,
  note: 'La página donde lo encontraste. Sirve para comprobar que el enlace es de la obra que dices.',
})}
        </section>

        <section class="card">
          <div class="card-head">
            <span class="num" aria-hidden="true">4</span>
            <div>
              <h3>Quién aporta</h3>
              <p>Tu alias va junto al aporte. Nada de cuentas ni contraseñas.</p>
            </div>
          </div>

${field({
  label: 'Alias',
  hint: 'Público',
  inner: `            <input type="text" name="handle" value="${escapeHtml(v.handle || '')}" placeholder="maria_p" maxlength="32" spellcheck="false" autocapitalize="off">
            <p class="note" id="handleHint"></p>`,
  note: 'Entre 2 y 32 caracteres: letras, números, punto, guion y guion bajo. Con él se cuentan tus aportes publicados.',
})}
${field({
  label: 'Contacto',
  hint: 'Opcional · privado',
  inner: `            <input type="text" name="contact" value="${escapeHtml(v.contact || '')}" placeholder="correo, Telegram o lo que prefieras" spellcheck="false">`,
  note: '<b>No se publica.</b> Solo lo ve quien modera, por si hace falta avisarte de que un enlace se cayó.',
})}

          <div class="submit-row">
            <button class="btn btn-primary" type="submit"${open ? '' : ' disabled'}>${open ? 'Enviar aporte' : 'Aportes cerrados'}</button>
            <span class="who">Se guarda como <b>pendiente</b> y se comprueba solo. Máximo 10 aportes por hora.</span>
          </div>
        </section>
      </form>

      <aside class="stack">
        <section class="card">
          <div class="card-head">
            <div>
              <h3>Qué se acepta</h3>
              <p>Lo que el addon sabe reproducir.</p>
            </div>
          </div>
          <ul class="rules">
            <li>Visores de los anfitriones de la lista, o un <code>.m3u8</code> / <code>.mp4</code> directo de donde sea.</li>
            <li>Torrents con <code>info_hash</code> válido. Stremio los descarga por P2P.</li>
            <li>Doblaje latino, castellano, subtitulado en español o portugués brasileño.</li>
            <li>Una obra identificable: IMDb (<code>tt…</code>) o TMDB.</li>
          </ul>
        </section>

        <section class="card">
          <div class="card-head">
            <div>
              <h3>Qué se rechaza</h3>
              <p>Para que no pierdas el tiempo.</p>
            </div>
          </div>
          <ul class="rules">
            <li>Enlaces muertos: el bot los abre y si responden 403 o no hay vídeo, fuera.</li>
            <li>Enlaces de una obra distinta a la que dices.</li>
            <li>Descargas directas que no son vídeo (Mega, Drive, MediaFire).</li>
            <li>Clips de muestra o de relleno: algunos visores los ponen mientras el vídeo real va cifrado.</li>
            <li>Audio en inglés o en otro idioma fuera de los cuatro de arriba.</li>
            <li>El mismo enlace ya aportado por otra persona.</li>
          </ul>
        </section>

        <section class="card">
          <div class="card-head">
            <div>
              <h3>Qué pasa después</h3>
              <p>El recorrido de tu aporte.</p>
            </div>
          </div>
          <ul class="rules">
            <li>Nace <b>pendiente</b>: nadie lo ve todavía.</li>
            <li>Se comprueba automáticamente. Si está vivo, pasa a <b>aprobado</b> y se publica.</li>
            <li>Si se cae más tarde, aguanta tres fallos seguidos antes de retirarse.</li>
            <li>Tu alias y cuántos aportes tienes publicados son visibles; tu contacto no.</li>
          </ul>
        </section>
      </aside>
    </div>

    <footer class="foot">
      <span>Los aportes se guardan en una base de datos y se revisan antes de publicarse.</span>
      <a href="${escapeHtml(origin)}/configure">Configurador</a>
      <a href="${escapeHtml(origin)}/manifest.json">manifest.json</a>
      <a href="${escapeHtml(origin)}/healthz">healthz</a>
    </footer>
  </div>

  <script>${CLIENT_SCRIPT}</script>
</body>
</html>
`;
}

module.exports = { renderAportarPage, LANGUAGE_OPTIONS, QUALITY_OPTIONS, escapeHtml };
