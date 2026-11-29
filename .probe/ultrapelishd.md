# Sonda 7: `/account/register` y `/account/login`

## /account/register (status=200, len=78601, cookies=mm_session,mm_mk)
```html
<main id="main" class="flex-1">
<style>
.mm-acc{max-width:800px;margin-inline:auto}
.mm-reg{max-width:760px;margin-inline:auto;width:100%;display:flex;flex-direction:column;gap:10px;box-sizing:border-box;background:#1b1b1b;border:1px solid rgba(255,255,255,.07);border-radius:14px;padding:20px 22px}
.mm-reg .mm-l{display:block;width:100%}
.mm-reg .mm-l>span:first-child,.mm-reg legend{display:block;font-size:10px;font-weight:700;letter-spacing:.09em;text-transform:uppercase;color:#a3a3a3;margin-bottom:5px}
.mm-reg .mm-in{width:100%;box-sizing:border-box;height:44px;padding:0 13px;background:#101010;border:1px solid #2b2b2b;border-radius:9px;color:#f2f2f2;font-size:.95em;transition:border-color .15s,box-shadow .15s}
.mm-reg .mm-in:focus{outline:none;border-color:#e50914;box-shadow:0 0 0 3px rgba(229,9,20,.2)}
.mm-reg .mm-2col{display:grid;grid-template-columns:1fr 1fr;gap:12px;width:100%;align-items:start}
@media(max-width:560px){.mm-reg .mm-2col{grid-template-columns:1fr}}
.mm-reg fieldset{border:0;padding:0;margin:0;width:100%}
.mm-reg .mm-hint{display:block;margin-top:3px;font-size:.75em;color:#8a8a8a;line-height:1.3}
.mm-reg .mm-e{display:block;margin-top:3px;font-size:.8em;color:#ff5a5f}
.mm-reg hr{border:0;border-top:1px solid rgba(255,255,255,.07);margin:2px 0}
.mm-pwwrap{position:relative;display:block;width:100%}
.mm-pwwrap .mm-in{padding-right:70px}
.mm-pwwrap button{position:absolute;top:50%;right:12px;transform:translateY(-50%);background:none;border:0;color:#a3a3a3;cursor:pointer;font-size:10px;font-weight:700;letter-spacing:.08em;text-transform:uppercase}
.mm-pwwrap button:hover{color:#fff}
.mm-pw{height:4px;background:#2b2b2b;border-radius:999px;overflow:hidden;margin-top:6px;width:100%}
.mm-pw span{display:block;height:100%;width:0;transition:width .18s,background .18s}
.mm-pw span.w{width:34%;background:#e50914}
.mm-pw span.m{width:67%;background:#f59e0b}
.mm-pw span.s{width:100%;background:#22c55e}
.mm-chips{display:flex;flex-wrap:wrap;gap:6px;margin-top:1px;max-height:150px;overflow-y:auto;scrollbar-width:thin;scrollbar-color:#3a3a3a transparent}
.mm-chip2{position:relative;display:inline-flex;align-items:center;border:1px solid #333;background:#151515;border-radius:8px;padding:6px 10px;cursor:pointer;font-size:.8em;line-height:1;color:#d8d8d8;transition:border-color .15s,background .15s,color .15s}
.mm-chip2 input{position:absolute;opacity:0;width:1px;height:1px;pointer-events:none}
.mm-chip2:hover{border-color:#4a4a4a;color:#fff}
.mm-chip2:has(input:checked){background:#e50914;border-color:#e50914;color:#fff;font-weight:600}
.mm-chip2:has(input:focus-visible){box-shadow:0 0 0 3px rgba(229,9,20,.25)}
.mm-av{display:flex;align-items:center;gap:12px;margin-top:1px}
.mm-av-pic{width:52px;height:52px;border-radius:50%;overflow:hidden;display:grid;place-items:center;background:#101010;border:1px dashed #3a3a3a;font-weight:800;font-size:1.1em;color:#e50914;flex:0 0 auto}
.mm-av-pic img{width:100%;height:100%;object-fit:cover;border:0}
.mm-av label.mm-chip2{padding:7px 12px}
.mm-reg .mm-btn{width:100%;height:44px;border:0;border-radius:9px;background:#e50914;color:#fff;font-weight:800;font-size:.84em;letter-spacing:.08em;text-transform:uppercase;cursor:pointer;transition:background .15s}
.mm-reg .mm-btn:hover{background:#c40812}
</style>
<div class="mm-acc">
  <h1 class="h1 mm-h1">Crear cuenta</h1>
    <p class="mm-sub">Tu lista y lo que estás viendo, en todos tus dispositivos.</p>
    <form class="mm-card mm-f mm-reg" method="post" enctype="multipart/form-data" action="/account/register">
    <input type="hidden" name="_token" value="82ce096925ad01716cc9dba575e8de12e42591422a14d42101c00f1739e835ce">
    <input type="hidden" name="_t" value="1795928431.965cca439d43e49e90d63de1aefe45c6">
        <div class="mm-hp" aria-hidden="true"><label>Website <input type="text" name="website" tabindex="-1" autocomplete="off"></label></div>

    <div class="mm-2col">
      <label class="mm-l" for="mm-name">Nombre        <span class="mm-nwrap">
          <input class="mm-in" id="mm-name" type="text" name="name" value="" autocomplete="nickname" minlength="2" maxlength="40" required >
          <span class="mm-nstate" id="mm-name-state" aria-live="polite" hidden></span>
        </span>
        <span class="mm-hint">Es el nombre que verán los demás.</span>      </label>
      <label class="mm-l" for="mm-email">Correo        <input class="mm-in" id="mm-email" type="email" name="email" value="" autocomplete="email" inputmode="email" maxlength="190" required >
              </label>
    </div>

    <label class="mm-l" for="mm-password">Contraseña      <span class="mm-pwwrap">
        <input class="mm-in" id="mm-password" type="password" name="password" autocomplete="new-password" minlength="8" required >
        <button type="button" id="mm-pw-show" aria-pressed="false">Ver</button>
      </span>
      <span class="mm-hint">Mínimo 8 caracteres.</span>      <span class="mm-pw" aria-hidden="true"><span id="mm-pw-bar"></span></span>
    </label>

    <hr>

    <div class="mm-l">
      <span>Avatar (opcional)</span>
      <div class="mm-av">
        <span class="mm-av-pic" id="mm-av-pic">?</span>
        <label class="mm-chip2" for="mm-avatar">Elegir imagen          <input id="mm-avatar" type="file" name="avatar" accept="image/jpeg,image/png,image/webp">
        </label>
      </div>
      <span class="mm-hint">JPG, PNG o WebP, máximo 2 MB.</span>
    </div>

    <fieldset class="mm-l">
      <legend>Qué consumes más</legend>
      <span class="mm-hint">Marca al menos 2.</span>
      <div class="mm-chips">
                  <label class="mm-chip2"><input type="checkbox" name="consumes[]" value="movies" > Películas</label>
                  <label class="mm-chip2"><input type="checkbox" name="consumes[]" value="series" > Series</label>
                  <label class="mm-chip2"><input type="checkbox" name="consumes[]" value="anime" > Anime</label>
                  <label class="mm-chip2"><input type="checkbox" name="consumes[]" value="doramas" > Doramas</label>
              </div>
          </fieldset>

    <fieldset class="mm-l">
      <legend>Géneros que te gustan</legend>
      <span class="mm-hint">Elige al menos tres. Con esto te sugerimos gente y títulos.</span>
      <div class="mm-chips">
                  <label class="mm-chip2"><input type="checkbox" name="genres[]" value="7" > Drama</label>
                  <label class="mm-chip2"><input type="checkbox" name="genres[]" value="4" > Comedia</label>
                  <label class="mm-chip2"><input type="checkbox" name="genres[]" value="17" > Suspense</label>
                  <label class="mm-chip2"><input type="checkbox" name="genres[]" value="1" > Acción</label>
                  <label class="mm-chip2"><input type="checkbox" name="genres[]" value="3" > Animación</label>
                  <label class="mm-chip2"><input type="checkbox" name="genres[]" value="11" > Terror</label>
                  <label class="mm-chip2"><input type="checkbox" name="genres[]" value="5" > Crimen</label>
                  <label class="mm-chip2"><input type="checkbox" name="genres[]" value="14" > Romance</label>
                  <label class="mm-chip2"><input type="checkbox" name="genres[]" value="13" > Misterio</label>
                  <label class="mm-chip2"><input type="checkbox" name="genres[]" value="2" > Aventura</label>
                  <label class="mm-chip2"><input type="checkbox" name="genres[]" value="8" > Familia</label>
                  <label class="mm-chip2"><input type="checkbox" name="genres[]" value="15" > Ciencia ficción</label>
                  <label class="mm-chip2"><input type="checkbox" name="genres[]" value="9" > Fantasía</label>
                  <label class="mm-chip2"><input type="checkbox" name="genres[]" value="38" > Ciencia ficción y fantasía</label>
                  <label class="mm-chip2"><input type="checkbox" name="genres[]" value="59" > Acción y aventura</label>
                  <label class="mm-chip2"><input type="checkbox" name="genres[]" value="6" > Documental</label>
                  <label class="mm-chip2"><input type="checkbox" name="genres[]" value="16" > Película de TV</label>
                  <label class="mm-chip2"><input type="checkbox" name="genres[]" value="10" > Historia</label>
                  <label class="mm-chip2"><input type="checkbox" name="genres[]" value="12" > Música</label>
                  <label class="mm-chip2"><input type="checkbox" name="genres[]" value="18" > Bélica</label>
                  <label class="mm-chip2"><input type="checkbox" name="genres[]" value="19" > Western</label>
                  <label class="mm-chip2"><input type="checkbox" name="genres[]" value="256" > Infantil</label>
                  <label class="mm-chip2"><input type="checkbox" name="genres[]" value="716" > Bélica y política</label>
                  <label class="mm-chip2"><input type="checkbox" name="genres[]" value="18209" > Cine Coreano</label>
                  <label class="mm-chip2"><input type="checkbox" name="genres[]" value="546" > Reality</label>
                  <label class="mm-chip2"><input type="checkbox" name="genres[]" value="345" > Telenovela</label>
              </div>
          </fieldset>

    <button class="btn btn-primary mm-btn" type="submit">Continuar</button>
  </form>
<script>
(function () {
  var pw = document.getElementById('mm-password'), bar = document.getElementById('mm-pw-bar'), show = document.getElementById('mm-pw-show');
  var nm = document.getElementById('mm-name'), ns = document.getElementById('mm-name-state'), timer, seen = '';
  if (nm && ns) {
    var paint = function (state) {
      ns.hidden = state === '';
      ns.className = 'mm-nstate' + (state ? ' ' + state : '');
      ns.textContent = state === 'ok' ? '✓' : state === 'bad' ? '✗' : '';
      if (state === 'bad') { nm.setAttribute('aria-invalid', 'true'); } else { nm.removeAttribute('aria-invalid'); }
    };
    var ask = function () {
      var v = nm.value.trim().replace(/\s+/g, ' ');
      if (v.length < 2 || v === seen) { if (v.length < 2) paint(''); return; }
      seen = v;
      fetch('/api/members/name?name=' + encodeURIComponent(v), { headers: { Accept: 'application/json' } })
        .then(function (r) { return r.json(); })
        .then(function (d) { if (nm.value.trim().replace(/\s+/g, ' ') === v) paint(d.available ? 'ok' : 'bad'); })
        .catch(function () { paint(''); });
    };
    nm.addEventListener('input', function () { clearTimeout(timer); timer = setTimeout(ask, 350); });
    nm.addEventListener('blur', ask);
  }
  if (show && pw) {
    show.addEventListener('click', function () {
      var on = pw.type === 'password';
      pw.type = on ? 'text' : 'password';
      show.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
  }
  if (pw && bar) {
    pw.addEventListener('input', function () {
      var v = pw.value, s = 0;
      if (v.length >= 8) s++;
      if (v.length >= 12) s++;
      if (/[A-Z]/.test(v) && /[a-z]/.test(v)) s++;
      if (/\d/.test(v)) s++;
      if (/[^A-Za-z0-9]/.test(v)) s++;
      bar.className = s <= 2 ? 'w' : (s <= 3 ? 'm' : 's');
    });
  }
  var av = document.getElementById('mm-avatar'), pic = document.getElementById('mm-av-pic');
  if (av && pic) {
    av.addEventListener('change', function () {
      var f = av.files && av.files[0];
      if (!f) return;
      var img = document.createElement('img');
      img.alt = '';
      img.src = URL.createObjectURL(f);
      pic.textContent = '';
      pic.appendChild(img);
    });
  }
})();
</script>
    <p class="mm-links">
    <a href="/account/login" rel="nofollow">Ya tengo cuenta</a>
  </p>
  <a class="mm-tg" href="https://t.me/ultrapelishdcom" target="_blank" rel="noopener noreferrer" title="Canal de Telegram de UltraPelisHD">
  <span class="mm-tg-i" aria-hidden="true"><svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor"><path d="M21.9 4.3 2.9 11.6c-1 .4-1 1.7.1 2l4.7 1.4 1.8 5.6c.3.9 1.4 1.1 2 .4l2.6-2.6 4.7 3.5c.8.6 1.9.1 2.1-.8l3-14.6c.2-1-.8-1.8-1.7-1.4ZM9.6 14.3l8.4-5.2-6.5 6.6-.4 3-1.5-4.4Z"/></svg></span>
  <span class="mm-tg-t">
    <span class="mm-tg-o">Canal oficial · UltraPelisHD</span>
    <strong>Entérate de los últimos estrenos al momento</strong>
  </span>
  <span class="mm-tg-cta">Unirme</span>
</a>
</div>
</main>
```
- Script ``: `document.documentElement.setAttribute("data-mpd-account", "1");`
- Script ` type="module"`: `import("/content/cache/assets/plugin/member-profile-dashboard/dashboard.js?v=1794590268").then(m=>{const run=()=>m.default({"recap":"/api/profile-dashboard/recap","api":"/api/profile-dashboard","details":"/api/profile-dashboard/details","avatar":"/api/profile-dashboard/avatar","room":"/api/profile-dashboard/room/","diary":"/api/profile-dashboard/diary","list":"/api/profile-dashboard/list/","activity":"/api/profile-dashboard/activity/","messageHistory":"/api/profile-dashboard/messages/","friendsFeed":"/api/profile-dashboard/friends"});if(document.readyState==="loading")document.addEventListener`
- Script ``: `(function(a){if(/(?:^|; )mm_in=1/.test(document.cookie)){a.dataset.out=a.textContent;a.textContent=a.dataset.in;a.href=a.dataset.accountUrl}})(document.currentScript.previousElementSibling)`
- Script ``: `(function () {
  var pw = document.getElementById('mm-password'), bar = document.getElementById('mm-pw-bar'), show = document.getElementById('mm-pw-show');
  var nm = document.getElementById('mm-name'), ns = document.getElementById('mm-name-state'), timer, seen = '';
  if (nm && ns) {
    var paint = function (state) {
      ns.hidden = state === '';
      ns.className = 'mm-nstate' + (state ? ' ' + state : '');
      ns.textContent = state === 'ok' ? '✓' : state === 'bad' ? '✗' : '';
      if (state === 'bad') { nm.setAttribute('aria-invalid', 'true'); } else { nm.removeAttribute('aria-invali`
- Script ` type="module"`: `import("/content/cache/assets/plugin/members/community.js?v=1794987673").then(m=>m.default({"api":"/api/members/community","on":"En línea","act":"Actividad","load":"Cargando…","none":"Sin movimiento","joined":"se ha unido","saw":"vio :title","seen":"vio","seenRated":"y la puntuó con","seenRatedEp":"y lo puntuó con","reviewed":"dejó una reseña en","commented":"comentó","followed":"siguió a","more":"y :n más","saved":"guardó","created":"creó la lista","listCommented":"ha comentado la lista","listRated":"ha puntuado la lista","of":"de","friends":"y :name ahora son amigos","live":"en vivo","label"`
- Script ` type="module"`: `if(/(?:^|; )mm_in=1/.test(document.cookie))import("/content/cache/assets/plugin/members/members.js?v=1793923022").then(m=>m.default({"me":"/api/members/me","sync":"/api/members/sync","login":"/account/login","account":"/account"}))`
- Script ` type="module"`: `import("/content/cache/assets/plugin/collections/lists.js?v=1794239995").then(m=>m.default({"tops":false,"listExperienceJs":"/content/cache/assets/plugin/collections/list-experience.js?v=1794239995","listSharingJs":"/content/cache/assets/plugin/collections/list-sharing.js?v=1794007334","shareModule":"/content/cache/assets/plugin/community-tops/share.js?v=1.6.0-352a6b93500f","publicUrl":"https://ultrapelishd.com","api":"/api/collections","page":"/my-list","myListsCss":"/content/cache/assets/plugin/collections/my-lists.css?v=1794007334","home":"/","lists":"/listas","listsApi":"/api/community-lis`
- Script ` type="module"`: `import("/content/cache/assets/plugin/collections/collections.js?v=1794007334").then(m=>m.default({"tops":false,"listExperienceJs":"/content/cache/assets/plugin/collections/list-experience.js?v=1794239995","listSharingJs":"/content/cache/assets/plugin/collections/list-sharing.js?v=1794007334","shareModule":"/content/cache/assets/plugin/community-tops/share.js?v=1.6.0-352a6b93500f","publicUrl":"https://ultrapelishd.com","api":"/api/collections","page":"/my-list","myListsCss":"/content/cache/assets/plugin/collections/my-lists.css?v=1794007334","home":"/","lists":"/listas","listsApi":"/api/communi`
- Script ` type="module"`: `import("/content/cache/assets/plugin/collections/recommend.js?v=1794007334").then(m=>m.default({"tops":false,"listExperienceJs":"/content/cache/assets/plugin/collections/list-experience.js?v=1794239995","listSharingJs":"/content/cache/assets/plugin/collections/list-sharing.js?v=1794007334","shareModule":"/content/cache/assets/plugin/community-tops/share.js?v=1.6.0-352a6b93500f","publicUrl":"https://ultrapelishd.com","api":"/api/collections","page":"/my-list","myListsCss":"/content/cache/assets/plugin/collections/my-lists.css?v=1794007334","home":"/","lists":"/listas","listsApi":"/api/community`
- Script ` type="module"`: `if(/(?:^|; )mm_in=1/.test(document.cookie))import("/content/cache/assets/plugin/collections/social-hub.js?v=1794702591").then(m=>m.default({"tops":false,"listExperienceJs":"/content/cache/assets/plugin/collections/list-experience.js?v=1794239995","listSharingJs":"/content/cache/assets/plugin/collections/list-sharing.js?v=1794007334","shareModule":"/content/cache/assets/plugin/community-tops/share.js?v=1.6.0-352a6b93500f","publicUrl":"https://ultrapelishd.com","api":"/api/collections","page":"/my-list","myListsCss":"/content/cache/assets/plugin/collections/my-lists.css?v=1794007334","home":"/",`
- Script ` type="module"`: `if(/(?:^|; )mm_in=1/.test(document.cookie))import("/content/cache/assets/plugin/collections/social.js?v=1795377331").then(m=>m.default({"tops":false,"listExperienceJs":"/content/cache/assets/plugin/collections/list-experience.js?v=1794239995","listSharingJs":"/content/cache/assets/plugin/collections/list-sharing.js?v=1794007334","shareModule":"/content/cache/assets/plugin/community-tops/share.js?v=1.6.0-352a6b93500f","publicUrl":"https://ultrapelishd.com","api":"/api/collections","page":"/my-list","myListsCss":"/content/cache/assets/plugin/collections/my-lists.css?v=1794007334","home":"/","lis`
- Script ``: `window.MPDDashboardAssets={"listExperienceJs":"/content/cache/assets/plugin/collections/list-experience.js?v=3.1.0-1794239995","listSharingJs":"/content/cache/assets/plugin/collections/list-sharing.js?v=3.1.0-1794007334","shareModule":"/content/cache/assets/plugin/community-tops/share.js?v=1.6.0-352a6b93500f","publicUrl":"https://ultrapelishd.com","listCommentsJs":"/content/cache/assets/plugin/collections/list-comments.js?v=2.3.0","listComments":"/api/list-comments","module":"/content/cache/assets/plugin/member-profile-dashboard/dashboard.js?v=1794590268","css":"/content/cache/assets/plugin/me`
- Script ` type="module"`: `if(/(?:^|; )mm_in=1/.test(document.cookie))import("/content/cache/assets/plugin/member-profile-dashboard/dashboard.js?v=1794590268").then(m=>m.default({"list":"/api/profile-dashboard/list/","activity":"/api/profile-dashboard/activity/","messageHistory":"/api/profile-dashboard/messages/","room":"/api/profile-dashboard/room/","friendsFeed":"/api/profile-dashboard/friends","recap":"/api/profile-dashboard/recap","diary":"/api/profile-dashboard/diary","api":"/api/profile-dashboard","details":"/api/profile-dashboard/details","avatar":"/api/profile-dashboard/avatar","import":"/api/profile-dashboard/i`
- Script ` type="module"`: `if(/(?:^|; )mm_in=1/.test(document.cookie))import("/content/cache/assets/plugin/member-profile-extras/profiles.js?v=1793399588").then(m=>m.default({"api":"/api/profile-extras","css":"/content/cache/assets/plugin/member-profile-extras/profiles.css?v=1793398482","social":"/api/social","dashboard":"/api/profile-dashboard","settings":"/api/profile-extras/settings","enabled":true}))`
## /account/login (status=200, len=67769, cookies=mm_session,mm_mk)
```html
<main id="main" class="flex-1">
<div class="mm-acc">
  <h1 class="h1 mm-h1">Entrar</h1>
    <form class="mm-card mm-f" method="post" action="/account/login">
    <input type="hidden" name="_token" value="82ce096925ad01716cc9dba575e8de12e42591422a14d42101c00f1739e835ce">
        <label class="mm-l" for="mm-email">Correo      <input class="mm-in" id="mm-email" type="email" name="email" value="" autocomplete="email" inputmode="email" required>
    </label>
    <label class="mm-l" for="mm-password">Contraseña      <input class="mm-in" id="mm-password" type="password" name="password" autocomplete="current-password" required>
    </label>
    <button class="btn btn-primary mm-btn" type="submit">Entrar</button>
  </form>
  <p class="mm-links">
    <a href="/account/forgot" rel="nofollow">Olvidé mi contraseña</a>
    <a href="/account/register" rel="nofollow">Crear cuenta</a>
  </p>
  <a class="mm-tg" href="https://t.me/ultrapelishdcom" target="_blank" rel="noopener noreferrer" title="Canal de Telegram de UltraPelisHD">
  <span class="mm-tg-i" aria-hidden="true"><svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor"><path d="M21.9 4.3 2.9 11.6c-1 .4-1 1.7.1 2l4.7 1.4 1.8 5.6c.3.9 1.4 1.1 2 .4l2.6-2.6 4.7 3.5c.8.6 1.9.1 2.1-.8l3-14.6c.2-1-.8-1.8-1.7-1.4ZM9.6 14.3l8.4-5.2-6.5 6.6-.4 3-1.5-4.4Z"/></svg></span>
  <span class="mm-tg-t">
    <span class="mm-tg-o">Canal oficial · UltraPelisHD</span>
    <strong>Entérate de los últimos estrenos al momento</strong>
  </span>
  <span class="mm-tg-cta">Unirme</span>
</a>
</div>
</main>
```
- Script ``: `document.documentElement.setAttribute("data-mpd-account", "1");`
- Script ` type="module"`: `import("/content/cache/assets/plugin/member-profile-dashboard/dashboard.js?v=1794590268").then(m=>{const run=()=>m.default({"recap":"/api/profile-dashboard/recap","api":"/api/profile-dashboard","details":"/api/profile-dashboard/details","avatar":"/api/profile-dashboard/avatar","room":"/api/profile-dashboard/room/","diary":"/api/profile-dashboard/diary","list":"/api/profile-dashboard/list/","activity":"/api/profile-dashboard/activity/","messageHistory":"/api/profile-dashboard/messages/","friendsFeed":"/api/profile-dashboard/friends"});if(document.readyState==="loading")document.addEventListener`
- Script ``: `(function(a){if(/(?:^|; )mm_in=1/.test(document.cookie)){a.dataset.out=a.textContent;a.textContent=a.dataset.in;a.href=a.dataset.accountUrl}})(document.currentScript.previousElementSibling)`
- Script ` type="module"`: `import("/content/cache/assets/plugin/members/community.js?v=1794987673").then(m=>m.default({"api":"/api/members/community","on":"En línea","act":"Actividad","load":"Cargando…","none":"Sin movimiento","joined":"se ha unido","saw":"vio :title","seen":"vio","seenRated":"y la puntuó con","seenRatedEp":"y lo puntuó con","reviewed":"dejó una reseña en","commented":"comentó","followed":"siguió a","more":"y :n más","saved":"guardó","created":"creó la lista","listCommented":"ha comentado la lista","listRated":"ha puntuado la lista","of":"de","friends":"y :name ahora son amigos","live":"en vivo","label"`
- Script ` type="module"`: `if(/(?:^|; )mm_in=1/.test(document.cookie))import("/content/cache/assets/plugin/members/members.js?v=1793923022").then(m=>m.default({"me":"/api/members/me","sync":"/api/members/sync","login":"/account/login","account":"/account"}))`
- Script ` type="module"`: `import("/content/cache/assets/plugin/collections/lists.js?v=1794239995").then(m=>m.default({"tops":false,"listExperienceJs":"/content/cache/assets/plugin/collections/list-experience.js?v=1794239995","listSharingJs":"/content/cache/assets/plugin/collections/list-sharing.js?v=1794007334","shareModule":"/content/cache/assets/plugin/community-tops/share.js?v=1.6.0-352a6b93500f","publicUrl":"https://ultrapelishd.com","api":"/api/collections","page":"/my-list","myListsCss":"/content/cache/assets/plugin/collections/my-lists.css?v=1794007334","home":"/","lists":"/listas","listsApi":"/api/community-lis`
- Script ` type="module"`: `import("/content/cache/assets/plugin/collections/collections.js?v=1794007334").then(m=>m.default({"tops":false,"listExperienceJs":"/content/cache/assets/plugin/collections/list-experience.js?v=1794239995","listSharingJs":"/content/cache/assets/plugin/collections/list-sharing.js?v=1794007334","shareModule":"/content/cache/assets/plugin/community-tops/share.js?v=1.6.0-352a6b93500f","publicUrl":"https://ultrapelishd.com","api":"/api/collections","page":"/my-list","myListsCss":"/content/cache/assets/plugin/collections/my-lists.css?v=1794007334","home":"/","lists":"/listas","listsApi":"/api/communi`
- Script ` type="module"`: `import("/content/cache/assets/plugin/collections/recommend.js?v=1794007334").then(m=>m.default({"tops":false,"listExperienceJs":"/content/cache/assets/plugin/collections/list-experience.js?v=1794239995","listSharingJs":"/content/cache/assets/plugin/collections/list-sharing.js?v=1794007334","shareModule":"/content/cache/assets/plugin/community-tops/share.js?v=1.6.0-352a6b93500f","publicUrl":"https://ultrapelishd.com","api":"/api/collections","page":"/my-list","myListsCss":"/content/cache/assets/plugin/collections/my-lists.css?v=1794007334","home":"/","lists":"/listas","listsApi":"/api/community`
- Script ` type="module"`: `if(/(?:^|; )mm_in=1/.test(document.cookie))import("/content/cache/assets/plugin/collections/social-hub.js?v=1794702591").then(m=>m.default({"tops":false,"listExperienceJs":"/content/cache/assets/plugin/collections/list-experience.js?v=1794239995","listSharingJs":"/content/cache/assets/plugin/collections/list-sharing.js?v=1794007334","shareModule":"/content/cache/assets/plugin/community-tops/share.js?v=1.6.0-352a6b93500f","publicUrl":"https://ultrapelishd.com","api":"/api/collections","page":"/my-list","myListsCss":"/content/cache/assets/plugin/collections/my-lists.css?v=1794007334","home":"/",`
- Script ` type="module"`: `if(/(?:^|; )mm_in=1/.test(document.cookie))import("/content/cache/assets/plugin/collections/social.js?v=1795377331").then(m=>m.default({"tops":false,"listExperienceJs":"/content/cache/assets/plugin/collections/list-experience.js?v=1794239995","listSharingJs":"/content/cache/assets/plugin/collections/list-sharing.js?v=1794007334","shareModule":"/content/cache/assets/plugin/community-tops/share.js?v=1.6.0-352a6b93500f","publicUrl":"https://ultrapelishd.com","api":"/api/collections","page":"/my-list","myListsCss":"/content/cache/assets/plugin/collections/my-lists.css?v=1794007334","home":"/","lis`
- Script ``: `window.MPDDashboardAssets={"listExperienceJs":"/content/cache/assets/plugin/collections/list-experience.js?v=3.1.0-1794239995","listSharingJs":"/content/cache/assets/plugin/collections/list-sharing.js?v=3.1.0-1794007334","shareModule":"/content/cache/assets/plugin/community-tops/share.js?v=1.6.0-352a6b93500f","publicUrl":"https://ultrapelishd.com","listCommentsJs":"/content/cache/assets/plugin/collections/list-comments.js?v=2.3.0","listComments":"/api/list-comments","module":"/content/cache/assets/plugin/member-profile-dashboard/dashboard.js?v=1794590268","css":"/content/cache/assets/plugin/me`
- Script ` type="module"`: `if(/(?:^|; )mm_in=1/.test(document.cookie))import("/content/cache/assets/plugin/member-profile-dashboard/dashboard.js?v=1794590268").then(m=>m.default({"list":"/api/profile-dashboard/list/","activity":"/api/profile-dashboard/activity/","messageHistory":"/api/profile-dashboard/messages/","room":"/api/profile-dashboard/room/","friendsFeed":"/api/profile-dashboard/friends","recap":"/api/profile-dashboard/recap","diary":"/api/profile-dashboard/diary","api":"/api/profile-dashboard","details":"/api/profile-dashboard/details","avatar":"/api/profile-dashboard/avatar","import":"/api/profile-dashboard/i`
- Script ` type="module"`: `if(/(?:^|; )mm_in=1/.test(document.cookie))import("/content/cache/assets/plugin/member-profile-extras/profiles.js?v=1793399588").then(m=>m.default({"api":"/api/profile-extras","css":"/content/cache/assets/plugin/member-profile-extras/profiles.css?v=1793398482","social":"/api/social","dashboard":"/api/profile-dashboard","settings":"/api/profile-extras/settings","enabled":true}))`
