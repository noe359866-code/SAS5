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
const { sha1, parseTorrentBytes } = require('./torrentParse');

/** Idiomas que el filtro del usuario admite (`LANGUAGES` de streamChoices). */
const LANGUAGE_OPTIONS = ['Latino', 'Castellano', 'Subtitulado', 'Portugués'];
const QUALITY_OPTIONS = ['480p', '720p', '1080p', '4K'];

/** Lo que se le dice al donante según lo que el addon puede hacer con el visor. */
const HOST_MODE_HINT = {
  dedicated: '',
  generic: ' · sin extractor dedicado',
};
/** Los que mejor funcionan, arriba. */
const HOST_MODE_ORDER = { dedicated: 0, generic: 1 };
/**
 * Solo se ofrecen los anfitriones que el addon puede abrir (`dedicated` y
 * `generic`). Los `none` —PowVideo, Voe, Streamwish, HgLink, HgCloud— están
 * medidos como no extraíbles y se descartan del selector: ofrecerlos solo
 * generaba aportes que el verificador rechazaba.
 */
const USABLE_MODES = ['dedicated', 'generic'];
/** Etiqueta de cada grupo del desplegable, de mejor a peor. */
const HOST_GROUP_LABEL = {
  dedicated: 'Recomendados · funcionan mejor',
  generic: 'Pueden funcionar · se comprueban al enviar',
};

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

    /* ── Navegación por pasos ────────────────────────────────────────────
       Da orientación («¿cuánto me queda?») y permite saltar: el formulario son
       cuatro tarjetas y en el móvil era una tira larga sin más referencia que
       los números. */
    .stepnav {
      display: flex; gap: 6px; padding: 6px; overflow-x: auto;
      border-radius: 999px; border: 1px solid var(--line);
      background: rgba(9, 11, 18, 0.72);
      backdrop-filter: blur(18px) saturate(160%);
      -webkit-backdrop-filter: blur(18px) saturate(160%);
      scrollbar-width: none;
    }
    .stepnav::-webkit-scrollbar { display: none; }
    .stepnav a {
      display: flex; align-items: center; gap: 8px; flex: 1 1 auto;
      padding: 8px 13px; border-radius: 999px; white-space: nowrap;
      color: var(--muted); text-decoration: none; font-size: 0.82rem; font-weight: 600;
      transition: color .16s ease, background .16s ease;
    }
    .stepnav a:hover { color: var(--text); background: rgba(255,255,255,.05); }
    .stepnav a:focus-visible { outline: 2px solid var(--accent-2); outline-offset: 2px; }
    .stepnav .n {
      display: grid; place-items: center; width: 21px; height: 21px; flex: 0 0 auto;
      border-radius: 50%; font-size: 0.7rem; font-weight: 700;
      border: 1px solid var(--line-strong); color: var(--muted);
      background: rgba(0,0,0,.35); transition: all .16s ease;
    }
    /* Estado del paso: pendiente / en curso / listo. Lo pone el script; sin JS
       quedan todos iguales y no se pierde nada. */
    .stepnav a[aria-current="step"] { color: #fff; background: var(--card-strong); }
    .stepnav a[aria-current="step"] .n { border-color: transparent; background: var(--grad); color: #fff; }
    .stepnav a[data-done="1"] .n { border-color: rgba(46,230,168,.5); color: var(--ok); background: rgba(46,230,168,.12); }
    .stepnav a[data-done="1"] .n::after { content: "✓"; }
    .stepnav a[data-done="1"] .n span { display: none; }
    @media (min-width: 1000px) {
      .stepnav { position: sticky; top: 78px; z-index: 20; }
    }

    /* ── Confianza ─────────────────────────────────────────────────────── */
    /* Enlace de salto: invisible hasta que alguien navega con el teclado. */
    .skip {
      position: fixed; left: 50%; top: -80px; transform: translateX(-50%);
      z-index: 60; padding: 11px 18px; border-radius: 0 0 14px 14px;
      background: var(--accent); color: #fff; font-size: 0.85rem; font-weight: 650;
      text-decoration: none; transition: top .18s ease;
    }
    .skip:focus { top: 0; outline: 2px solid var(--accent-2); outline-offset: 2px; }

    .trust { display: flex; flex-wrap: wrap; gap: 8px; margin: 16px 0 0; padding: 0; list-style: none; }
    .trust li {
      display: inline-flex; align-items: center; gap: 7px; font-size: 0.78rem;
      color: var(--muted); padding: 7px 12px; border-radius: 999px;
      border: 1px solid var(--line); background: var(--card);
    }
    .trust li b { color: var(--text); font-weight: 620; }
    .trust .tick { color: var(--ok); font-size: 0.9rem; line-height: 1; }

    /* ── Resumen en vivo ───────────────────────────────────────────────── */
    .resumen { display: grid; gap: 12px; }
    .resumen .fila {
      display: grid; grid-template-columns: 1fr; gap: 3px;
      padding: 10px 13px; border-radius: var(--radius-sm);
      background: rgba(0,0,0,.28); border: 1px solid var(--line);
    }
    .resumen .fila span { color: var(--faint); font-size: 0.7rem; font-weight: 650;
      letter-spacing: .07em; text-transform: uppercase; }
    .resumen .fila b { font-size: 0.9rem; font-weight: 600; color: var(--text);
      overflow-wrap: anywhere; }
    /* La fila tal como la pintará Stremio: es lo que el donante no ve nunca. */
    .resumen .preview {
      padding: 12px 14px; border-radius: var(--radius-sm);
      border: 1px dashed var(--line-strong); background: rgba(124,92,255,.08);
    }
    .resumen .preview span { display: block; color: var(--faint); font-size: 0.7rem;
      font-weight: 650; letter-spacing: .07em; text-transform: uppercase; margin-bottom: 5px; }
    .resumen .preview b { font-size: 0.92rem; font-weight: 620; line-height: 1.35; }
    .resumen .preview em { font-style: normal; color: var(--muted); }
    .resumen .vacio { color: var(--faint); }
    .resumen .pista { margin: 0; font-size: 0.76rem; color: var(--faint); line-height: 1.5; }

    /* ── Referencia copiable ───────────────────────────────────────────── */
    .ref-row { display: flex; flex-wrap: wrap; align-items: center; gap: 10px; margin-top: 9px; }
    .ref {
      display: inline-flex; align-items: center; gap: 8px; padding: 7px 13px;
      border-radius: 999px; font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
      font-size: 0.86rem; font-weight: 700; color: #fff;
      background: rgba(46,230,168,.14); border: 1px solid rgba(46,230,168,.45);
    }
    .js .copy { display: inline-flex; }
    .copy { display: none; align-items: center; gap: 6px; cursor: pointer;
      font: inherit; font-size: 0.78rem; font-weight: 600; padding: 7px 12px;
      border-radius: 999px; color: var(--muted); background: var(--card);
      border: 1px solid var(--line); transition: all .16s ease; }
    .copy:hover { color: var(--text); border-color: var(--line-strong); background: var(--card-strong); }
    .copy:focus-visible { outline: 2px solid var(--accent-2); outline-offset: 2px; }
    .copy[data-copiado="1"] { color: var(--ok); border-color: rgba(46,230,168,.5); }

    /* Las anclas del índice no deben quedar bajo la barra pegajosa. */
    .card[id^="paso-"] { scroll-margin-top: 96px; }
    html { scroll-behavior: smooth; }
    @media (prefers-reduced-motion: reduce) { html { scroll-behavior: auto; } }

    /* El banner de resultado recibe el foco al volver del POST: sin eso, quien
       navega con teclado o lector de pantalla aterriza al principio del
       formulario y no se entera de si el aporte entró o no. */
    .banner:focus-visible { outline: 2px solid var(--accent-2); outline-offset: 3px; }

    /* ── Barra inferior (móvil): el envío siempre a mano ────────────────── */
    .dock .dock-live { min-width: 0; }
    .dock .dock-live b { display: block; font-size: 0.82rem; font-weight: 620;
      white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .dock .dock-live span { display: block; font-size: 0.72rem; color: var(--muted);
      white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .dock .btn { width: auto; }
    @media (max-width: 999px) { .shell { padding-bottom: 104px; } }
    .steps { gap: 10px; margin-bottom: 22px; }
    .step { background: rgba(22,25,39,.9); border-radius: 16px; padding: 18px; }
    .step b i { width: 26px; height: 26px; border-radius: 9px; }
    .trust li { background: rgba(8,10,19,.35); }
    .stepnav { border-radius: 16px; background: rgba(16,19,33,.94); }
    .stepnav a { border-radius: 11px; }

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

  /* Subida de archivo .torrent: extrae info_hash, trackers y enlace magnet. */
  ${sha1.toString()}
  function toHex(bytes) {
    var hex = '';
    for (var i = 0; i < bytes.length; i++) hex += bytes[i].toString(16).padStart(2, '0');
    return hex;
  }
  function decodeUtf8(bytes) {
    if (!(bytes instanceof Uint8Array)) return '';
    return new TextDecoder('utf-8', { fatal: false }).decode(bytes);
  }
  ${parseTorrentBytes.toString()}

  var torrentFile = document.getElementById('torrentFile');
  var torrentDrop = document.getElementById('torrentDrop');
  var torrentResult = document.getElementById('torrentResult');
  var torrentStatus = document.getElementById('torrentStatus');
  var magnetRow = document.getElementById('magnetRow');
  var magnetOutput = document.getElementById('magnetOutput');
  var copyMagnet = document.getElementById('copyMagnet');
  var trackersField = q('textarea[name="trackers"]');

  function handleTorrentFile(file) {
    if (!file || !torrentResult || !torrentStatus) return;
    file.arrayBuffer().then(function (buf) {
      var res = parseTorrentBytes(new Uint8Array(buf));
      if (hash) { hash.value = res.infoHash; previewHash(); }
      if (trackersField && res.trackers.length) {
        trackersField.value = res.trackers.join('\\n');
      }
      torrentResult.hidden = false;
      torrentStatus.classList.remove('bad');
      torrentStatus.textContent = (res.name ? 'Torrent: ' + res.name + ' · ' : '') +
        res.trackers.length + ' tracker(s) encontrados.';
      if (magnetRow && magnetOutput) {
        magnetOutput.value = res.magnet;
        magnetRow.hidden = false;
      }
      if (typeof updateSummary === 'function') updateSummary();
    }).catch(function (err) {
      torrentResult.hidden = false;
      torrentStatus.classList.add('bad');
      torrentStatus.textContent = (err && err.message) ? err.message : 'No se pudo leer el archivo .torrent.';
      if (magnetRow) magnetRow.hidden = true;
    });
  }

  if (torrentFile) {
    torrentFile.addEventListener('change', function () {
      if (torrentFile.files && torrentFile.files[0]) handleTorrentFile(torrentFile.files[0]);
    });
  }
  if (torrentDrop) {
    torrentDrop.addEventListener('dragover', function (e) {
      e.preventDefault(); torrentDrop.classList.add('drag');
    });
    torrentDrop.addEventListener('dragleave', function () {
      torrentDrop.classList.remove('drag');
    });
    torrentDrop.addEventListener('drop', function (e) {
      e.preventDefault(); torrentDrop.classList.remove('drag');
      if (e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0]) {
        handleTorrentFile(e.dataTransfer.files[0]);
      }
    });
  }
  if (copyMagnet && magnetOutput) {
    copyMagnet.addEventListener('click', function () {
      if (!magnetOutput.value) return;
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(magnetOutput.value).then(function () {
          copyMagnet.textContent = '¡Copiado!';
          setTimeout(function () { copyMagnet.textContent = 'Copiar magnet'; }, 1800);
        });
      } else {
        magnetOutput.select();
        document.execCommand('copy');
      }
    });
  }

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

  /* ── Resumen en vivo ────────────────────────────────────────────────
     El donante no ve nunca cómo queda su aporte: rellena cuatro tarjetas y
     envía a ciegas. Esto le enseña la fila que va a salir en Stremio. */
  function value(sel) {
    var node = q(sel);
    return node ? String(node.value || '').trim() : '';
  }
  function picked(name) {
    var node = form.querySelector('input[name="' + name + '"]:checked');
    return node ? node.value : '';
  }
  var hostSelect = q('select[name="host"]');
  function hostName() {
    if (!hostSelect || !hostSelect.value) return '';
    var option = hostSelect.options[hostSelect.selectedIndex];
    // La opción lleva el aviso del modo detrás de un «·»; en el resumen sobra.
    return String(option ? option.text || option.textContent : '').split(' · ')[0].trim();
  }
  function obraId() {
    var raw = value('input[name="work"]');
    if (!raw) return '';
    var imdb = raw.match(/tt\\d{5,12}/);
    if (imdb) return imdb[0];
    var tmdb = raw.match(/themoviedb\\.org\\/(?:movie|tv)\\/(\\d+)/) || raw.match(/^tmdb:?(\\d+)$/i);
    return tmdb ? 'TMDB ' + tmdb[1] : raw.slice(0, 48);
  }
  function episodio() {
    if (picked('type') !== 'series') return '';
    var scope = picked('scope');
    if (scope === 'title') return 'serie completa';
    var season = value('input[name="season"]');
    var episode = value('input[name="episode"]');
    var out = season ? 'T' + season : '';
    if (scope === 'episode' && episode) out += 'E' + episode;
    else if (scope === 'season') out += ' completa';
    return out;
  }
  function pintaResumen() {
    var esTorrent = picked('kind') === 'torrent';
    var visor = esTorrent ? 'Torrent (P2P)' : (hostName() || 'Sin elegir');
    var obra = obraId();
    var ep = episodio();
    var idioma = picked('lang') || 'Latino';
    var calidad = value('select[name="quality"]');
    var lleno = form.querySelector('[data-only^="kind:"]');

    var nodeVisor = document.getElementById('resVisor');
    if (nodeVisor) {
      nodeVisor.textContent = visor;
      nodeVisor.classList.toggle('vacio', !esTorrent && !hostName());
    }
    var nodeObra = document.getElementById('resObra');
    if (nodeObra) {
      nodeObra.textContent = obra || 'Falta el id de IMDb o TMDB';
      nodeObra.classList.toggle('vacio', !obra);
    }
    var nodeEp = document.getElementById('resEp');
    if (nodeEp) {
      nodeEp.textContent = ep || (picked('type') === 'series' ? 'Sin decir' : 'No es una serie');
      nodeEp.classList.toggle('vacio', !ep);
    }

    var partes = [obra || 'Tu obra', visor];
    if (ep) partes.push(ep);
    partes.push(idioma);
    if (calidad) partes.push(calidad);
    var fila = partes.join(' · ');

    var preview = document.getElementById('resPreview');
    if (preview) {
      preview.textContent = fila;
      preview.classList.toggle('vacio', !obra);
    }
    var dockObra = document.getElementById('dockObra');
    if (dockObra) dockObra.textContent = obra || 'Tu aporte';
    var dockDetalle = document.getElementById('dockDetalle');
    if (dockDetalle) dockDetalle.textContent = fila;

    // Pasos completados: el 3 es opcional, así que no se marca nunca.
    var listo = {
      1: esTorrent ? /^[a-f0-9]{40}$/i.test(value('input[name="hash"]')) : Boolean(hostName() && value('input[name="url"]')),
      2: Boolean(obra),
      4: /^[a-z0-9._-]{2,32}$/.test(value('input[name="handle"]').toLowerCase())
    };
    var links = form.querySelectorAll('.stepnav a[data-step]');
    for (var k = 0; k < links.length; k++) {
      var step = links[k].getAttribute('data-step');
      if (listo[step]) links[k].setAttribute('data-done', '1');
      else links[k].removeAttribute('data-done');
    }
    if (lleno) { /* el panel visible ya lo gestiona sync(); aquí no hace falta */ }
  }
  form.addEventListener('input', pintaResumen);
  form.addEventListener('change', pintaResumen);
  pintaResumen();

  /* ── Índice pegajoso: resalta el paso que se está viendo ───────────── */
  if ('IntersectionObserver' in window) {
    var enlaces = form.querySelectorAll('.stepnav a[data-step]');
    var tarjetas = ['1', '2', '3', '4']
      .map(function (n) { return document.getElementById('paso-' + n); })
      .filter(Boolean);
    var observador = new IntersectionObserver(function (entradas) {
      for (var i = 0; i < entradas.length; i++) {
        if (!entradas[i].isIntersecting) continue;
        var numero = entradas[i].target.id.replace('paso-', '');
        for (var j = 0; j < enlaces.length; j++) {
          if (enlaces[j].getAttribute('data-step') === numero) enlaces[j].setAttribute('aria-current', 'step');
          else enlaces[j].removeAttribute('aria-current');
        }
      }
    }, { rootMargin: '-45% 0px -50% 0px', threshold: 0 });
    for (var t = 0; t < tarjetas.length; t++) observador.observe(tarjetas[t]);
  }

  /* ── Copiar la referencia del aporte ──────────────────────────────── */
  var copiar = document.querySelectorAll('[data-copy]');
  for (var c = 0; c < copiar.length; c++) {
    copiar[c].addEventListener('click', function (ev) {
      var boton = ev.currentTarget;
      var texto = boton.getAttribute('data-copy') || '';
      var marcar = function () {
        boton.textContent = 'Copiado';
        boton.setAttribute('data-copiado', '1');
        setTimeout(function () { boton.textContent = 'Copiar referencia'; boton.removeAttribute('data-copiado'); }, 2200);
      };
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(texto).then(marcar, marcar);
      } else {
        marcar();
      }
    });
  }

  /* Al volver de un envío, el foco va al resultado: si no, quien usa teclado o
     lector de pantalla aterriza arriba y no sabe si el aporte entró. */
  var resultado = document.getElementById('resultado');
  if (resultado) resultado.focus();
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

  // Solo los ofrecibles (`dedicated` y `generic`), de mejor a peor: primero
  // los recomendados con extractor propio y después los que se comprueban al
  // enviar. Los descartados (`none`, como PowVideo) no salen aunque vengan en
  // la lista: `lib/aportar.js` ya los filtra, y aquí se vuelve a filtrar para
  // que la página nunca los ofrezca por accidente.
  const hostOptions = (hosts.length ? hosts : [{ code: 'mixdrop', name: 'Mixdrop', mode: 'dedicated' }])
    .filter((host) => host && USABLE_MODES.includes(host.mode))
    .slice()
    .sort((a, b) => (HOST_MODE_ORDER[a.mode] ?? 3) - (HOST_MODE_ORDER[b.mode] ?? 3)
      || String(a.name || a.code).localeCompare(String(b.name || b.code), 'es'));
  const hostGroups = ['dedicated', 'generic']
    .map((mode) => ({ mode, label: HOST_GROUP_LABEL[mode], items: hostOptions.filter((host) => host.mode === mode) }))
    .filter((group) => group.items.length);
  const hostSelectInner = hostGroups.length
    ? hostGroups.map((group) => `              <optgroup label="${escapeHtml(group.label)}">\n${group.items.map((host) => `                <option value="${escapeHtml(host.code)}"${v.host === host.code ? ' selected' : ''}>${escapeHtml(host.name || host.code)}${escapeHtml(HOST_MODE_HINT[host.mode] ?? '')}</option>`).join('\n')}\n              </optgroup>`).join('\n')
    : `              <option value="mixdrop"${v.host === 'mixdrop' ? ' selected' : ''}>Mixdrop</option>`;

  // La referencia va además como ficha copiable: el mensaje la nombra de pasada
  // y es lo único que el donante necesita si luego escribe a quien modera.
  const ref = result?.ok && result.id ? `#${escapeHtml(String(result.id))}` : '';
  const banner = result ? `    <div class="banner ${result.ok ? 'ok' : 'err'}" id="resultado" tabindex="-1" role="${result.ok ? 'status' : 'alert'}">
      <span class="ico" aria-hidden="true">${result.ok ? '✅' : '⚠️'}</span>
      <span><b>${escapeHtml(result.title || (result.ok ? 'Aporte recibido' : 'No se pudo enviar'))}</b>
      ${escapeHtml(result.message || '')}${result.code ? ` <code>${escapeHtml(result.code)}</code>` : ''}
${ref ? `      <span class="ref-row"><span class="ref">${ref}</span><button class="copy" type="button" data-copy="${ref}">Copiar referencia</button></span>\n` : ''}      </span>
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
  <meta name="theme-color" content="#06070b">
  <meta name="robots" content="noindex, nofollow">
  <meta name="description" content="Aporta un enlace de película, serie o anime a RamdonLatam: embeds y torrents, con alias público y comprobación automática.">
  <title>Aportar un enlace · ${escapeHtml(addonName)}</title>
  <link rel="icon" href="${escapeHtml(origin)}/assets/logo.png">
  <style>${BASE_STYLES}
${APORTAR_STYLES}
    .torrent-drop {
      display: flex; flex-direction: column; gap: 4px;
      padding: 14px 16px; border: 1.5px dashed rgba(255,255,255,0.22);
      border-radius: 10px; background: rgba(255,255,255,0.03);
      cursor: pointer; transition: border-color .15s, background .15s;
    }
    .torrent-drop:hover, .torrent-drop.drag {
      border-color: var(--accent, #7c5cff); background: rgba(124,92,255,0.08);
    }
    .torrent-drop-title { font-weight: 600; font-size: 0.95rem; }
    .torrent-drop-sub { font-size: 0.84rem; opacity: 0.78; }
    .magnet-box { margin-top: 10px; }
    .magnet-row { display: flex; gap: 8px; margin-top: 6px; align-items: center; }
    .magnet-row input { flex: 1; font-family: monospace; font-size: 0.82rem; }
    .btn-copy {
      padding: 8px 12px; border-radius: 8px; border: 1px solid rgba(255,255,255,0.18);
      background: rgba(255,255,255,0.08); color: inherit; cursor: pointer;
      font-size: 0.85rem; white-space: nowrap;
    }
    .btn-copy:hover { background: rgba(255,255,255,0.14); }
  </style>
  <script>document.documentElement.classList.add('js');</script>
</head>
<body>
  <a class="skip" href="#aporteForm">Saltar al formulario</a>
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
      <span class="eyebrow">Comunidad RamdonLatam</span>
      <h2>¿Tienes un enlace que el addon no encuentra? <em>Compártelo.</em></h2>
      <p>Sin cuenta y sin instalar nada: pegas el enlace, firmas con un alias y el addon lo comprueba solo. Si está vivo, aparece en el Stremio de todo el mundo. Lo que aportes queda a tu nombre.</p>
      <ul class="trust">
        <li><span class="tick" aria-hidden="true">✓</span> Sin cuenta ni contraseña</li>
        <li><span class="tick" aria-hidden="true">✓</span> Se comprueba <b>antes</b> de publicarse</li>
        <li><span class="tick" aria-hidden="true">✓</span> Tu contacto no se publica</li>
      </ul>
    </section>

    <div class="steps">
      <div class="step"><b><i>1</i> Pegas el enlace</b><p>El visor de una web (Mixdrop, Filemoon…) o el <code>info_hash</code> de un torrent. Di de qué obra es y en qué idioma.</p></div>
      <div class="step"><b><i>2</i> Se comprueba solo</b><p>El bot abre el enlace y busca el vídeo de verdad. Si responde 403 o no hay medio, se rechaza y no molesta a nadie.</p></div>
      <div class="step"><b><i>3</i> Se publica</b><p>Entra en la base como aporte aprobado y el addon lo sirve en cuanto alguien pide esa obra.</p></div>
    </div>

${closed}${banner}
    <div class="layout">
      <form class="stack" id="aporteForm" method="post" action="${escapeHtml(action)}" autocomplete="off" novalidate>
        <nav class="stepnav" aria-label="Secciones del formulario">
          <a href="#paso-1" data-step="1"><span class="n"><span>1</span></span> Qué aportas</a>
          <a href="#paso-2" data-step="2"><span class="n"><span>2</span></span> De qué obra</a>
          <a href="#paso-3" data-step="3"><span class="n"><span>3</span></span> Detalles</a>
          <a href="#paso-4" data-step="4"><span class="n"><span>4</span></span> Quién aporta</a>
        </nav>
        <section class="card" id="paso-1">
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
${hostSelectInner}
            </select>`,
  note: 'Los de <b>«Recomendados»</b> tienen extractor propio y son los que mejor funcionan. Los de <b>«Pueden funcionar»</b> se intentan abriendo el visor y buscando el vídeo dentro: si no sale, el aporte se rechaza solo y no pasa nada. Los anfitriones medidos como no extraíbles (PowVideo, Voe, Streamwish, HgLink, HgCloud) no se ofrecen: su visor es un muro de Cloudflare o JavaScript, o va cifrado, y aportar su enlace solo genera un rechazo. Si tienes el <code>.m3u8</code> o el <code>.mp4</code> directo, pégalo y elige cualquier anfitrión recomendado: el addon lo sirve tal cual.',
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
  label: 'Archivo .torrent (P2P)',
  hint: 'Opcional · extrae el magnet solo',
  inner: `            <label class="torrent-drop" id="torrentDrop" for="torrentFile">
              <input type="file" id="torrentFile" accept=".torrent,application/x-bittorrent" hidden>
              <span class="torrent-drop-title">Sube o arrastra un archivo <code>.torrent</code></span>
              <span class="torrent-drop-sub">Calculamos el <code>info_hash</code>, los trackers y el enlace <code>magnet:</code> al instante en tu navegador.</span>
            </label>
            <div class="magnet-box" id="torrentResult" hidden>
              <p class="note" id="torrentStatus"></p>
              <div class="magnet-row" id="magnetRow" hidden>
                <input type="text" id="magnetOutput" readonly spellcheck="false" aria-label="Enlace magnet generado">
                <button type="button" class="btn-copy" id="copyMagnet">Copiar magnet</button>
              </div>
            </div>`,
  note: 'No se sube ningún archivo al servidor: todo se lee localmente para rellenar los campos de abajo.',
})}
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

        <section class="card" id="paso-2">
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

        <section class="card" id="paso-3">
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

        <section class="card" id="paso-4">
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
        <section class="card" aria-labelledby="resumenTitulo">
          <div class="card-head">
            <div>
              <h3 id="resumenTitulo">Tu aporte, tal cual</h3>
              <p>Lo que vas rellenando, resumido.</p>
            </div>
          </div>
          <div class="resumen">
            <div class="fila"><span>Visor</span><b id="resVisor" class="vacio">Sin elegir</b></div>
            <div class="fila"><span>Obra</span><b id="resObra" class="vacio">Falta el id de IMDb o TMDB</b></div>
            <div class="fila"><span>Episodio</span><b id="resEp" class="vacio">—</b></div>
            <div class="preview">
              <span>Así se verá en Stremio</span>
              <b id="resPreview" class="vacio">Tu obra · visor · idioma</b>
            </div>
            <p class="pista">El nombre y el idioma son los que pongas tú; el resto lo completa la comprobación automática.</p>
          </div>
        </section>

        <section class="card">
          <div class="card-head">
            <div>
              <h3>Qué se acepta</h3>
              <p>Lo que el addon sabe reproducir.</p>
            </div>
          </div>
          <ul class="rules">
            <li>Visores de los anfitriones recomendados de la lista, o un <code>.m3u8</code> / <code>.mp4</code> directo de donde sea (con cualquier recomendado elegido).</li>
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
            <li>Visores de anfitriones descartados (PowVideo, Voe, Streamwish, HgLink, HgCloud): el addon no puede abrirlos y no se ofrecen en la lista.</li>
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

    <div class="dock">
      <div class="dock-live">
        <b id="dockObra">Tu aporte</b>
        <span id="dockDetalle">Rellena el formulario</span>
      </div>
      <button class="btn btn-primary" type="submit" form="aporteForm"${open ? '' : ' disabled'}>${open ? 'Enviar' : 'Cerrado'}</button>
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
