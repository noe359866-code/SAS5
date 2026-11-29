# Sonda 4: Todos los scripts y mecanismo `watch-api-*` / `watch-source-*`

## Página `/movie/la-odisea-2026` (status=200, len=134352)
### Referencias watch/embed (9):
- `mg alt=""></dialog></section> <div class="player" data-player data-credits="0" data-wait="8"><div class="facade" data-embed="watch-source-95" data-host="" data-source="95" data-kind="embed" data-beacon="/api/view/57" data-seg="/api/segments/57"><picture class="facade-poster"><img src="https://image.tmd`
- `lass="q q-hd">1080p</span></span></summary><div class="dd-m"><button type="button" class="dd-o srv" aria-pressed="true" data-embed="watch-source-95" data-host="" data-source="95" data-kind="embed"><span class="srv-n">1</span><span class="dd-t">DoodStream</span><span class="q q-hd">1080p</span></button><button`
- `type="button" class="dd-o srv" aria-pressed="false" data-embed="watch-api-8382b57bf3739ad6689401dc5ad2c2c0ee86f7431cc90975df55e74bd17dfad7" data-host="" data-source="0" data-kind="embed"><span class="srv-n">2</span><span class="dd-t">Automático</span></`
- `lass="q q-hd">1080p</span></span></summary><div class="dd-m"><button type="button" class="dd-o srv" aria-pressed="true" data-embed="watch-source-101" data-host="" data-source="101" data-kind="embed"><span class="srv-n">1</span><span class="dd-t">DoodStream</span><span class="q q-hd">1080p</span></button><butt`
- `on type="button" class="dd-o srv" aria-pressed="false" data-embed="watch-api-6ea1f9b501bb29b4f8c336f0f049dc5f22af0a93b3eacf93f4f4e31d1d1ab9e2" data-host="" data-source="0" data-kind="embed"><span class="srv-n">2</span><span class="dd-t">Automático</span></`
- `lass="q q-hd">1080p</span></span></summary><div class="dd-m"><button type="button" class="dd-o srv" aria-pressed="true" data-embed="watch-source-96" data-host="" data-source="96" data-kind="embed"><span class="srv-n">1</span><span class="dd-t">DoodStream</span><span class="q q-hd">1080p</span></button><button`
- `type="button" class="dd-o srv" aria-pressed="false" data-embed="watch-api-3a462b8b0b5eb75b927ac72fee68aa88d7de045a524a0ae3b5dbc5336d121b50" data-host="" data-source="0" data-kind="embed"><span class="srv-n">2</span><span class="dd-t">Automático</span></`
- `<div class="facade trailer" data-embed="&lt;iframe src=&quot;https://www.youtube-nocookie.com/embed/X9nUrOnHlz0?autoplay=1&amp;rel=0&quot; title=&quot;La Odisea — tráiler oficial&quot; allow=&quot;autoplay; encrypted-m`
- `talla completa","exit":"Salir"}},"apijs":"/content/cache/assets/plugin/money-player/api-player.js?v=1795196106","pass":"/api/player-pass","apicss":"/content/cache/assets/plugin/money-player/api-player.css?v=1794514074","plyr":"https://cdnjs.cloudflare.com/ajax/libs/plyr/3.7.8/plyr","font":"https://fonts.google`
### Todos los <script> (35):
#### Script #0 `<script >` (219c)
```js
(function(){var d=document.documentElement;try{var L=localStorage;if((L.getItem('mm_recent')||'').length>9)d.classList.add('has-recent');if((L.getItem('mm_list')||'').length>9)d.classList.add('has-list')}catch(e){}})();
```
#### Script #1 `<script async src="https://www.googletagmanager.com/gtag/js?id=G-7G5SPQLMMZ">` (0c)
#### Script #2 `<script >` (149c)
```js
window.dataLayer = window.dataLayer || [];
  function gtag(){dataLayer.push(arguments);}
  gtag('js', new Date());

  gtag('config', 'G-7G5SPQLMMZ');
```
#### Script #4 `<script >` (744c)
```js
window.MMZ={c:{"d":"/api/mmz/decide","e":"/api/mmz/ev","w":"/api/mmz/where","f":"/content/cache/assets/plugin/master-monetizer/mmz-fmt.js?v=1794993554","p":"player"},q:[],t:{"id":1368337,"k":"movie","n":"La Odisea"}};(function(M,c){try{var b=JSON.parse(localStorage.getItem("mmz_b")),h=JSON.parse(sessionStorage.getItem("mmz_d_"+c.p));if(typeof b!=="number"||!(b>=0&&b<100))localStorage.setItem("mmz_b",b=Math.floor(Math.random()*100));if(h&&Date.now()-h.t<3e5&&h.b===b)return;var m=/Mobi|Android|iPhone|iPad|iPod/i.test(navigator.userAgent)||(navigator.maxTouchPoints>1&&/Mac/.test(navigator.platform));M.r={b:b,f:fetch(c.d+"?p="+c.p+"&m="+(m?1:0)+"&b="+b,{credentials:"same-origin"}).catch(function(){})}}catch(e){}})(window.MMZ,window.MMZ.c)
```
#### Script #5 `<script type="module" src="/content/cache/assets/plugin/uph-member-watch/member-watch.js?v=1794416150">` (0c)
#### Script #6 `<script type="module" src="/content/cache/assets/plugin/uph-title-details/details.js?v=1794433506">` (0c)
#### Script #7 `<script >` (189c)
```js
(function(a){if(/(?:^|; )mm_in=1/.test(document.cookie)){a.dataset.out=a.textContent;a.textContent=a.dataset.in;a.href=a.dataset.accountUrl}})(document.currentScript.previousElementSibling)
```
#### Script #8 `<script type="module">` (349c)
```js
import("/content/cache/assets/plugin/title-discussions/discussions.js?v=1794814608").then(m=>m.default(document.querySelector("[data-title-discussions]"),{"episode":0,"api":"/api/title-discussions","css":"/content/cache/assets/plugin/title-discussions/discussions.css?v=1794989694","hideNative":true,"title":57,"login":"/account/login","max":2000}))
```
#### Script #9 `<script type="module">` (1354c)
```js
{let e=document.getElementById("mm-comments"),g=()=>import("/content/cache/assets/plugin/comments/comments.js?v=1795011868").then(m=>m.default(e,{"api":"/api/comments","css":"/content/cache/assets/plugin/comments/comments.css?v=1795011868","login":"/account/login","max":1000,"t":{"placeholder":"Escribe tu comentario","placeholder_reply":"Escribe tu respuesta","send":"Comentar","reply":"Responder","cancel":"Cancelar","delete":"Borrar","report":"Denunciar","reported":"Denunciado. Gracias.","more":"Ver más comentarios","empty":"Todavía no hay comentarios. Escribe el primero.","guest":"Para comentar necesitas una cuenta.","sign_in":"Entrar o crear cuenta","pending":"En revisión","held":"Tu comentario se envió y lo verán los demás cuando lo revise un moderador.","confirm_delete":"¿Borrar tu comentario?","you":"Tú","now":"ahora","err_empty":"Escribe algo antes de enviar.","err_long":"El comentario es demasiado largo.","err_slow":"Vas muy rápido. Espera un momento y vuelve a enviarlo.","err_repeat":"Ya escribiste eso mismo aquí.","err_gone":"Esto ya no admite comentarios.","err_auth":"Tu sesión se cerró. Entra otra vez para comentar.","err_any":"No se pudo enviar. Inténtalo otra vez."}}));"IntersectionObserver"in window?new IntersectionObserver((x,o)=>{x.some(i=>i.isIntersecting)&&(o.disconnect(),g())},{rootMargin:"600px"}).observe(e):g()}
```
#### Script #10 `<script type="module">` (260c)
```js
import("\/content\/cache\/assets\/plugin\/collections\/title-actions.js?v=1794007334").then(m=>m.default({"api":"\/api\/title-actions","report":"\/api\/title-actions\/report","requests":"\/api\/requests","login":"\/account\/login","titleId":57,"episodeId":0}))
```
#### Script #11 `<script type="module">` (249c)
```js
import("/content/cache/assets/plugin/title-ratings/ratings.js?v=1794223335").then(m=>m.default({"api":"/api/title-ratings","css":"/content/cache/assets/plugin/title-ratings/ratings.css?v=1794223335","title":57,"episode":0,"login":"/account/login"}))
```
#### Script #12 `<script type="module">` (110c)
```js
import("/content/cache/assets/plugin/member-profile-dashboard/room-sync.js?v=1794007334").then(m=>m.default())
```
#### Script #13 `<script type="module">` (278c)
```js
import("/content/cache/assets/plugin/member-profile-dashboard/diary.js?v=1794819263").then(m=>m.mountTitleAction(document.querySelector("[data-watch-diary-action]"),{"titleId":57,"episodeId":0,"api":"/api/profile-dashboard/diary","login":"/account/login","account":"/account"}))
```
#### Script #14 `<script type="module">` (164c)
```js
import("\/content\/cache\/assets\/plugin\/collections\/continue-watching.js?v=1794007334").then(m=>m.restoreOnPlay({"api":"\/api\/continue-watching","titleId":57}))
```
#### Script #16 `<script type="module">` (615c)
```js
import("/content/cache/assets/plugin/members/community.js?v=1794987673").then(m=>m.default({"api":"/api/members/community","on":"En línea","act":"Actividad","load":"Cargando…","none":"Sin movimiento","joined":"se ha unido","saw":"vio :title","seen":"vio","seenRated":"y la puntuó con","seenRatedEp":"y lo puntuó con","reviewed":"dejó una reseña en","commented":"comentó","followed":"siguió a","more":"y :n más","saved":"guardó","created":"creó la lista","listCommented":"ha comentado la lista","listRated":"ha puntuado la lista","of":"de","friends":"y :name ahora son amigos","live":"en vivo","label":"Comunidad"}))
```
#### Script #17 `<script type="module">` (231c)
```js
if(/(?:^|; )mm_in=1/.test(document.cookie))import("/content/cache/assets/plugin/members/members.js?v=1793923022").then(m=>m.default({"me":"/api/members/me","sync":"/api/members/sync","login":"/account/login","account":"/account"}))
```
#### Script #18 `<script type="module">` (108c)
```js
import("\/content\/cache\/assets\/plugin\/collections\/title-controls.js?v=1794007334").then(m=>m.default())
```
#### Script #19 `<script type="module">` (112c)
```js
import("/content/cache/assets/plugin/collections/navigation.js?v=1794007334").then(m=>m.default({"tops":false}))
```
#### Script #20 `<script type="module">` (1594c)
```js
import("/content/cache/assets/plugin/collections/lists.js?v=1794239995").then(m=>m.default({"tops":false,"listExperienceJs":"/content/cache/assets/plugin/collections/list-experience.js?v=1794239995","listSharingJs":"/content/cache/assets/plugin/collections/list-sharing.js?v=1794007334","shareModule":"/content/cache/assets/plugin/community-tops/share.js?v=1.6.0-352a6b93500f","publicUrl":"https://ultrapelishd.com","api":"/api/collections","page":"/my-list","myListsCss":"/content/cache/assets/plugin/collections/my-lists.css?v=1794007334","home":"/","lists":"/listas","listsApi":"/api/community-lists","listsCss":"/content/cache/assets/plugin/collections/lists.css?v=1794007334","comments":"/api/list-comments","listCommentsJs":"/content/cache/assets/plugin/collections/list-comments.js?v=2.3.0","listDetail":"/api/community-lists/list","listsRate":"/api/community-lists/rate","listsFollow":"/api/community-lists/follow","listsAlerts":"/api/community-lists/alerts","recommendCss":"/content/cache/assets/plugin/collections/recommend.css?v=1794007334","recommendTitleId":57,"suggest":"/api/suggest","socialApi":"/api/social","notifications":true,"telegram":"https://t.me/ultrapelishdcom","notificationPoll":60,"hubCss":"/content/cache/assets/plugin/collections/social-hub.css?v=1794702534","socialFollowApi":"/api/social/follow/","dashboardProfileApi":"/api/profile-dashboard/member/","dashboardCss":"/content/cache/assets/plugin/collections/profile-dashboard.css?v=1794007334","community":"/community","messages":"/messages","member":"/member/","login":"/account/login","account":"/account"}))
```
#### Script #21 `<script type="module">` (1600c)
```js
import("/content/cache/assets/plugin/collections/collections.js?v=1794007334").then(m=>m.default({"tops":false,"listExperienceJs":"/content/cache/assets/plugin/collections/list-experience.js?v=1794239995","listSharingJs":"/content/cache/assets/plugin/collections/list-sharing.js?v=1794007334","shareModule":"/content/cache/assets/plugin/community-tops/share.js?v=1.6.0-352a6b93500f","publicUrl":"https://ultrapelishd.com","api":"/api/collections","page":"/my-list","myListsCss":"/content/cache/assets/plugin/collections/my-lists.css?v=1794007334","home":"/","lists":"/listas","listsApi":"/api/community-lists","listsCss":"/content/cache/assets/plugin/collections/lists.css?v=1794007334","comments":"/api/list-comments","listCommentsJs":"/content/cache/assets/plugin/collections/list-comments.js?v=2.3.0","listDetail":"/api/community-lists/list","listsRate":"/api/community-lists/rate","listsFollow":"/api/community-lists/follow","listsAlerts":"/api/community-lists/alerts","recommendCss":"/content/cache/assets/plugin/collections/recommend.css?v=1794007334","recommendTitleId":57,"suggest":"/api/suggest","socialApi":"/api/social","notifications":true,"telegram":"https://t.me/ultrapelishdcom","notificationPoll":60,"hubCss":"/content/cache/assets/plugin/collections/social-hub.css?v=1794702534","socialFollowApi":"/api/social/follow/","dashboardProfileApi":"/api/profile-dashboard/member/","dashboardCss":"/content/cache/assets/plugin/collections/profile-dashboard.css?v=1794007334","community":"/community","messages":"/messages","member":"/member/","login":"/account/login","account":"/account"}))
```
#### Script #22 `<script type="module">` (1598c)
```js
import("/content/cache/assets/plugin/collections/recommend.js?v=1794007334").then(m=>m.default({"tops":false,"listExperienceJs":"/content/cache/assets/plugin/collections/list-experience.js?v=1794239995","listSharingJs":"/content/cache/assets/plugin/collections/list-sharing.js?v=1794007334","shareModule":"/content/cache/assets/plugin/community-tops/share.js?v=1.6.0-352a6b93500f","publicUrl":"https://ultrapelishd.com","api":"/api/collections","page":"/my-list","myListsCss":"/content/cache/assets/plugin/collections/my-lists.css?v=1794007334","home":"/","lists":"/listas","listsApi":"/api/community-lists","listsCss":"/content/cache/assets/plugin/collections/lists.css?v=1794007334","comments":"/api/list-comments","listCommentsJs":"/content/cache/assets/plugin/collections/list-comments.js?v=2.3.0","listDetail":"/api/community-lists/list","listsRate":"/api/community-lists/rate","listsFollow":"/api/community-lists/follow","listsAlerts":"/api/community-lists/alerts","recommendCss":"/content/cache/assets/plugin/collections/recommend.css?v=1794007334","recommendTitleId":57,"suggest":"/api/suggest","socialApi":"/api/social","notifications":true,"telegram":"https://t.me/ultrapelishdcom","notificationPoll":60,"hubCss":"/content/cache/assets/plugin/collections/social-hub.css?v=1794702534","socialFollowApi":"/api/social/follow/","dashboardProfileApi":"/api/profile-dashboard/member/","dashboardCss":"/content/cache/assets/plugin/collections/profile-dashboard.css?v=1794007334","community":"/community","messages":"/messages","member":"/member/","login":"/account/login","account":"/account"}))
```
#### Script #23 `<script type="module">` (1642c)
```js
if(/(?:^|; )mm_in=1/.test(document.cookie))import("/content/cache/assets/plugin/collections/social-hub.js?v=1794702591").then(m=>m.default({"tops":false,"listExperienceJs":"/content/cache/assets/plugin/collections/list-experience.js?v=1794239995","listSharingJs":"/content/cache/assets/plugin/collections/list-sharing.js?v=1794007334","shareModule":"/content/cache/assets/plugin/community-tops/share.js?v=1.6.0-352a6b93500f","publicUrl":"https://ultrapelishd.com","api":"/api/collections","page":"/my-list","myListsCss":"/content/cache/assets/plugin/collections/my-lists.css?v=1794007334","home":"/","lists":"/listas","listsApi":"/api/community-lists","listsCss":"/content/cache/assets/plugin/collections/lists.css?v=1794007334","comments":"/api/list-comments","listCommentsJs":"/content/cache/assets/plugin/collections/list-comments.js?v=2.3.0","listDetail":"/api/community-lists/list","listsRate":"/api/community-lists/rate","listsFollow":"/api/community-lists/follow","listsAlerts":"/api/community-lists/alerts","recommendCss":"/content/cache/assets/plugin/collections/recommend.css?v=1794007334","recommendTitleId":57,"suggest":"/api/suggest","socialApi":"/api/social","notifications":true,"telegram":"https://t.me/ultrapelishdcom","notificationPoll":60,"hubCss":"/content/cache/assets/plugin/collections/social-hub.css?v=1794702534","socialFollowApi":"/api/social/follow/","dashboardProfileApi":"/api/profile-dashboard/member/","dashboardCss":"/content/cache/assets/plugin/collections/profile-dashboard.css?v=1794007334","community":"/community","messages":"/messages","member":"/member/","login":"/account/login","account":"/account"}))
```
#### Script #24 `<script type="module">` (1638c)
```js
if(/(?:^|; )mm_in=1/.test(document.cookie))import("/content/cache/assets/plugin/collections/social.js?v=1795377331").then(m=>m.default({"tops":false,"listExperienceJs":"/content/cache/assets/plugin/collections/list-experience.js?v=1794239995","listSharingJs":"/content/cache/assets/plugin/collections/list-sharing.js?v=1794007334","shareModule":"/content/cache/assets/plugin/community-tops/share.js?v=1.6.0-352a6b93500f","publicUrl":"https://ultrapelishd.com","api":"/api/collections","page":"/my-list","myListsCss":"/content/cache/assets/plugin/collections/my-lists.css?v=1794007334","home":"/","lists":"/listas","listsApi":"/api/community-lists","listsCss":"/content/cache/assets/plugin/collections/lists.css?v=1794007334","comments":"/api/list-comments","listCommentsJs":"/content/cache/assets/plugin/collections/list-comments.js?v=2.3.0","listDetail":"/api/community-lists/list","listsRate":"/api/community-lists/rate","listsFollow":"/api/community-lists/follow","listsAlerts":"/api/community-lists/alerts","recommendCss":"/content/cache/assets/plugin/collections/recommend.css?v=1794007334","recommendTitleId":57,"suggest":"/api/suggest","socialApi":"/api/social","notifications":true,"telegram":"https://t.me/ultrapelishdcom","notificationPoll":60,"hubCss":"/content/cache/assets/plugin/collections/social-hub.css?v=1794702534","socialFollowApi":"/api/social/follow/","dashboardProfileApi":"/api/profile-dashboard/member/","dashboardCss":"/content/cache/assets/plugin/collections/profile-dashboard.css?v=1794007334","community":"/community","messages":"/messages","member":"/member/","login":"/account/login","account":"/account"}))
```
#### Script #25 `<script >` (951c)
```js
window.MPDDashboardAssets={"listExperienceJs":"/content/cache/assets/plugin/collections/list-experience.js?v=3.1.0-1794239995","listSharingJs":"/content/cache/assets/plugin/collections/list-sharing.js?v=3.1.0-1794007334","shareModule":"/content/cache/assets/plugin/community-tops/share.js?v=1.6.0-352a6b93500f","publicUrl":"https://ultrapelishd.com","listCommentsJs":"/content/cache/assets/plugin/collections/list-comments.js?v=2.3.0","listComments":"/api/list-comments","module":"/content/cache/assets/plugin/member-profile-dashboard/dashboard.js?v=1794590268","css":"/content/cache/assets/plugin/member-profile-dashboard/dashboard.css?v=1794429766","list":"/api/profile-dashboard/list/","activity":"/api/profile-dashboard/activity/","messageHistory":"/api/profile-dashboard/messages/","room":"/api/profile-dashboard/room/","friendsFeed":"/api/profile-dashboard/friends","recap":"/api/profile-dashboard/recap","diary":"/api/profile-dashboard/diary"};
```
#### Script #26 `<script type="module">` (252c)
```js
if(/(?:^|; )mm_in=1/.test(document.cookie))import("/content/cache/assets/plugin/member-profile-dashboard/presence.js?v=1794007334").then(m=>m.default({"token":"/api/profile-dashboard/presence-token","api":"/api/profile-dashboard/presence","title":57}))
```
#### Script #27 `<script type="module">` (380c)
```js
if(/(?:^|; )mm_in=1/.test(document.cookie))import("/content/cache/assets/plugin/member-profile-extras/profiles.js?v=1793399588").then(m=>m.default({"api":"/api/profile-extras","css":"/content/cache/assets/plugin/member-profile-extras/profiles.css?v=1793398482","social":"/api/social","dashboard":"/api/profile-dashboard","settings":"/api/profile-extras/settings","enabled":true}))
```
#### Script #28 `<script type="module">` (241c)
```js
if(/(?:^|; )mm_in=1/.test(document.cookie))import("/content/cache/assets/plugin/message-reports/message-reports.js?v=1793200826").then(m=>m.default({"api":"/api/message-reports","social":"/api/social","enabled":true,"reasonRequired":false}))
```
#### Script #29 `<script id="mp-config" type="application/json">` (1577c)
```js
{"hosts":[],"api":"/api/play/","papi":"https://api-encrypted.moviemaster.lat","prefer":"hls","startMax":1080,"ads":[],"adCount":1,"skip":5,"freq":1,"hlsjs":"https://cdnjs.cloudflare.com/ajax/libs/hls.js/1.5.15/hls.min.js","i18n":{"skip":"Saltar anuncio","skip_in":"Saltar en :n","ad":"ANUNCIO","ad_of":"ANUNCIO :i DE :n","quality":"Calidad","auto":"Auto","p":{"searching":"Buscando en todas las fuentes\u2026","loading":"Cargando :name\u2026","failed":"Este servidor no respondi\u00f3.","switching":"Cambiando a :name\u2026","none_left":"No quedan m\u00e1s servidores.","no_servers":"No hay ning\u00fan servidor disponible para este t\u00edtulo ahora mismo.","no_lang":"Sin servidores en ese idioma","servers":"Servidores","audio":"Idioma","option":"Opci\u00f3n","more":"Buscando m\u00e1s servidores\u2026","slow":"Lento","fast":"M\u00e1s r\u00e1pido","lat":"Latino","esp":"Castellano","sub":"Subtitulado","eng":"Ingl\u00e9s","season_short":"T","other":"Otro idioma","play":"Reproducir","pause":"Pausa","rewind":"Retroceder {seektime} s","forward":"Avanzar {seektime} s","mute":"Silenciar","unmute":"Activar sonido","volume":"Volumen","fullscreen":"Pantalla completa","exit_fullscreen":"Salir de pantalla completa","exit":"Salir"}},"apijs":"/content/cache/assets/plugin/money-player/api-player.js?v=1795196106","pass":"/api/player-pass","apicss":"/content/cache/assets/plugin/money-player/api-player.css?v=1794514074","plyr":"https://cdnjs.cloudflare.com/ajax/libs/plyr/3.7.8/plyr","font":"https://fonts.googleapis.com/css2?family=Open+Sans:wght@400;600;700\u0026display=swap"}
```
#### Script #30 `<script type="module" src="/content/cache/assets/plugin/money-player/player.js?v=1794993362">` (0c)
#### Script #31 `<script type="module" src="/content/cache/assets/plugin/master-monetizer/mmz.js?v=1794993362">` (0c)
#### Script #32 `<script type="application/json" id="mm-i18n">` (309c)
```js
{"titles":"Películas y series","people":"Personas","genres":"Géneros","all_results":"Todos los resultados de \u0022:q\u0022","series":"Serie","up_next":"Siguiente episodio","next_in":"Siguiente episodio en :n s","cancel":"Cancelar","play":"Ver ahora","skip_intro":"Saltar intro","skip_recap":"Saltar resumen"}
```
#### Script #33 `<script type="module" src="/content/cache/assets/theme/main.js?v=1795011868" data-sw="/sw">` (0c)
#### Script #34 `<script src="/content/themes/uph-custom/assets/nav-active.js" defer>` (0c)

## Página `/movie/deadpool-wolverine-2024` (status=200, len=130780)
### Referencias watch/embed (6):
- `mg alt=""></dialog></section> <div class="player" data-player data-credits="0" data-wait="8"><div class="facade" data-embed="watch-api-8382b57bf3739ad6689401dc5ad2c2c0ee86f7431cc90975df55e74bd17dfad7" data-host="" data-source="0" data-kind="embed" data-beacon="/api/view/366" data-seg="/api/segments/366`
- `<span class="dd-t">Automático</span></span></div><div hidden><button type="button" class="dd-o srv" aria-pressed="true" data-embed="watch-api-8382b57bf3739ad6689401dc5ad2c2c0ee86f7431cc90975df55e74bd17dfad7" data-host="" data-source="0" data-kind="embed"><span class="srv-n">1</span><span class="dd-t">Automáti`
- `<span class="dd-t">Automático</span></span></div><div hidden><button type="button" class="dd-o srv" aria-pressed="true" data-embed="watch-api-6ea1f9b501bb29b4f8c336f0f049dc5f22af0a93b3eacf93f4f4e31d1d1ab9e2" data-host="" data-source="0" data-kind="embed"><span class="srv-n">1</span><span class="dd-t">Automáti`
- `<span class="dd-t">Automático</span></span></div><div hidden><button type="button" class="dd-o srv" aria-pressed="true" data-embed="watch-api-3a462b8b0b5eb75b927ac72fee68aa88d7de045a524a0ae3b5dbc5336d121b50" data-host="" data-source="0" data-kind="embed"><span class="srv-n">1</span><span class="dd-t">Automáti`
- `<div class="facade trailer" data-embed="&lt;iframe src=&quot;https://www.youtube-nocookie.com/embed/rrgsj6S0_4A?autoplay=1&amp;rel=0&quot; title=&quot;Deadpool &amp;amp; Wolverine — tráiler oficial&quot; allow=&quot;au`
- `talla completa","exit":"Salir"}},"apijs":"/content/cache/assets/plugin/money-player/api-player.js?v=1795196106","pass":"/api/player-pass","apicss":"/content/cache/assets/plugin/money-player/api-player.css?v=1794514074","plyr":"https://cdnjs.cloudflare.com/ajax/libs/plyr/3.7.8/plyr","font":"https://fonts.google`
### Todos los <script> (35):
#### Script #0 `<script >` (219c)
```js
(function(){var d=document.documentElement;try{var L=localStorage;if((L.getItem('mm_recent')||'').length>9)d.classList.add('has-recent');if((L.getItem('mm_list')||'').length>9)d.classList.add('has-list')}catch(e){}})();
```
#### Script #1 `<script async src="https://www.googletagmanager.com/gtag/js?id=G-7G5SPQLMMZ">` (0c)
#### Script #2 `<script >` (149c)
```js
window.dataLayer = window.dataLayer || [];
  function gtag(){dataLayer.push(arguments);}
  gtag('js', new Date());

  gtag('config', 'G-7G5SPQLMMZ');
```
#### Script #4 `<script >` (759c)
```js
window.MMZ={c:{"d":"/api/mmz/decide","e":"/api/mmz/ev","w":"/api/mmz/where","f":"/content/cache/assets/plugin/master-monetizer/mmz-fmt.js?v=1794993554","p":"player"},q:[],t:{"id":533535,"k":"movie","n":"Deadpool \u0026 Wolverine"}};(function(M,c){try{var b=JSON.parse(localStorage.getItem("mmz_b")),h=JSON.parse(sessionStorage.getItem("mmz_d_"+c.p));if(typeof b!=="number"||!(b>=0&&b<100))localStorage.setItem("mmz_b",b=Math.floor(Math.random()*100));if(h&&Date.now()-h.t<3e5&&h.b===b)return;var m=/Mobi|Android|iPhone|iPad|iPod/i.test(navigator.userAgent)||(navigator.maxTouchPoints>1&&/Mac/.test(navigator.platform));M.r={b:b,f:fetch(c.d+"?p="+c.p+"&m="+(m?1:0)+"&b="+b,{credentials:"same-origin"}).catch(function(){})}}catch(e){}})(window.MMZ,window.MMZ.c)
```
#### Script #5 `<script type="module" src="/content/cache/assets/plugin/uph-member-watch/member-watch.js?v=1794416150">` (0c)
#### Script #6 `<script type="module" src="/content/cache/assets/plugin/uph-title-details/details.js?v=1794433506">` (0c)
#### Script #7 `<script >` (189c)
```js
(function(a){if(/(?:^|; )mm_in=1/.test(document.cookie)){a.dataset.out=a.textContent;a.textContent=a.dataset.in;a.href=a.dataset.accountUrl}})(document.currentScript.previousElementSibling)
```
#### Script #8 `<script type="module">` (350c)
```js
import("/content/cache/assets/plugin/title-discussions/discussions.js?v=1794814608").then(m=>m.default(document.querySelector("[data-title-discussions]"),{"episode":0,"api":"/api/title-discussions","css":"/content/cache/assets/plugin/title-discussions/discussions.css?v=1794989694","hideNative":true,"title":366,"login":"/account/login","max":2000}))
```
#### Script #9 `<script type="module">` (1354c)
```js
{let e=document.getElementById("mm-comments"),g=()=>import("/content/cache/assets/plugin/comments/comments.js?v=1795011868").then(m=>m.default(e,{"api":"/api/comments","css":"/content/cache/assets/plugin/comments/comments.css?v=1795011868","login":"/account/login","max":1000,"t":{"placeholder":"Escribe tu comentario","placeholder_reply":"Escribe tu respuesta","send":"Comentar","reply":"Responder","cancel":"Cancelar","delete":"Borrar","report":"Denunciar","reported":"Denunciado. Gracias.","more":"Ver más comentarios","empty":"Todavía no hay comentarios. Escribe el primero.","guest":"Para comentar necesitas una cuenta.","sign_in":"Entrar o crear cuenta","pending":"En revisión","held":"Tu comentario se envió y lo verán los demás cuando lo revise un moderador.","confirm_delete":"¿Borrar tu comentario?","you":"Tú","now":"ahora","err_empty":"Escribe algo antes de enviar.","err_long":"El comentario es demasiado largo.","err_slow":"Vas muy rápido. Espera un momento y vuelve a enviarlo.","err_repeat":"Ya escribiste eso mismo aquí.","err_gone":"Esto ya no admite comentarios.","err_auth":"Tu sesión se cerró. Entra otra vez para comentar.","err_any":"No se pudo enviar. Inténtalo otra vez."}}));"IntersectionObserver"in window?new IntersectionObserver((x,o)=>{x.some(i=>i.isIntersecting)&&(o.disconnect(),g())},{rootMargin:"600px"}).observe(e):g()}
```
#### Script #10 `<script type="module">` (261c)
```js
import("\/content\/cache\/assets\/plugin\/collections\/title-actions.js?v=1794007334").then(m=>m.default({"api":"\/api\/title-actions","report":"\/api\/title-actions\/report","requests":"\/api\/requests","login":"\/account\/login","titleId":366,"episodeId":0}))
```
#### Script #11 `<script type="module">` (250c)
```js
import("/content/cache/assets/plugin/title-ratings/ratings.js?v=1794223335").then(m=>m.default({"api":"/api/title-ratings","css":"/content/cache/assets/plugin/title-ratings/ratings.css?v=1794223335","title":366,"episode":0,"login":"/account/login"}))
```
#### Script #12 `<script type="module">` (110c)
```js
import("/content/cache/assets/plugin/member-profile-dashboard/room-sync.js?v=1794007334").then(m=>m.default())
```
#### Script #13 `<script type="module">` (279c)
```js
import("/content/cache/assets/plugin/member-profile-dashboard/diary.js?v=1794819263").then(m=>m.mountTitleAction(document.querySelector("[data-watch-diary-action]"),{"titleId":366,"episodeId":0,"api":"/api/profile-dashboard/diary","login":"/account/login","account":"/account"}))
```
#### Script #14 `<script type="module">` (165c)
```js
import("\/content\/cache\/assets\/plugin\/collections\/continue-watching.js?v=1794007334").then(m=>m.restoreOnPlay({"api":"\/api\/continue-watching","titleId":366}))
```
#### Script #16 `<script type="module">` (615c)
```js
import("/content/cache/assets/plugin/members/community.js?v=1794987673").then(m=>m.default({"api":"/api/members/community","on":"En línea","act":"Actividad","load":"Cargando…","none":"Sin movimiento","joined":"se ha unido","saw":"vio :title","seen":"vio","seenRated":"y la puntuó con","seenRatedEp":"y lo puntuó con","reviewed":"dejó una reseña en","commented":"comentó","followed":"siguió a","more":"y :n más","saved":"guardó","created":"creó la lista","listCommented":"ha comentado la lista","listRated":"ha puntuado la lista","of":"de","friends":"y :name ahora son amigos","live":"en vivo","label":"Comunidad"}))
```
#### Script #17 `<script type="module">` (231c)
```js
if(/(?:^|; )mm_in=1/.test(document.cookie))import("/content/cache/assets/plugin/members/members.js?v=1793923022").then(m=>m.default({"me":"/api/members/me","sync":"/api/members/sync","login":"/account/login","account":"/account"}))
```
#### Script #18 `<script type="module">` (108c)
```js
import("\/content\/cache\/assets\/plugin\/collections\/title-controls.js?v=1794007334").then(m=>m.default())
```
#### Script #19 `<script type="module">` (112c)
```js
import("/content/cache/assets/plugin/collections/navigation.js?v=1794007334").then(m=>m.default({"tops":false}))
```
#### Script #20 `<script type="module">` (1595c)
```js
import("/content/cache/assets/plugin/collections/lists.js?v=1794239995").then(m=>m.default({"tops":false,"listExperienceJs":"/content/cache/assets/plugin/collections/list-experience.js?v=1794239995","listSharingJs":"/content/cache/assets/plugin/collections/list-sharing.js?v=1794007334","shareModule":"/content/cache/assets/plugin/community-tops/share.js?v=1.6.0-352a6b93500f","publicUrl":"https://ultrapelishd.com","api":"/api/collections","page":"/my-list","myListsCss":"/content/cache/assets/plugin/collections/my-lists.css?v=1794007334","home":"/","lists":"/listas","listsApi":"/api/community-lists","listsCss":"/content/cache/assets/plugin/collections/lists.css?v=1794007334","comments":"/api/list-comments","listCommentsJs":"/content/cache/assets/plugin/collections/list-comments.js?v=2.3.0","listDetail":"/api/community-lists/list","listsRate":"/api/community-lists/rate","listsFollow":"/api/community-lists/follow","listsAlerts":"/api/community-lists/alerts","recommendCss":"/content/cache/assets/plugin/collections/recommend.css?v=1794007334","recommendTitleId":366,"suggest":"/api/suggest","socialApi":"/api/social","notifications":true,"telegram":"https://t.me/ultrapelishdcom","notificationPoll":60,"hubCss":"/content/cache/assets/plugin/collections/social-hub.css?v=1794702534","socialFollowApi":"/api/social/follow/","dashboardProfileApi":"/api/profile-dashboard/member/","dashboardCss":"/content/cache/assets/plugin/collections/profile-dashboard.css?v=1794007334","community":"/community","messages":"/messages","member":"/member/","login":"/account/login","account":"/account"}))
```
#### Script #21 `<script type="module">` (1601c)
```js
import("/content/cache/assets/plugin/collections/collections.js?v=1794007334").then(m=>m.default({"tops":false,"listExperienceJs":"/content/cache/assets/plugin/collections/list-experience.js?v=1794239995","listSharingJs":"/content/cache/assets/plugin/collections/list-sharing.js?v=1794007334","shareModule":"/content/cache/assets/plugin/community-tops/share.js?v=1.6.0-352a6b93500f","publicUrl":"https://ultrapelishd.com","api":"/api/collections","page":"/my-list","myListsCss":"/content/cache/assets/plugin/collections/my-lists.css?v=1794007334","home":"/","lists":"/listas","listsApi":"/api/community-lists","listsCss":"/content/cache/assets/plugin/collections/lists.css?v=1794007334","comments":"/api/list-comments","listCommentsJs":"/content/cache/assets/plugin/collections/list-comments.js?v=2.3.0","listDetail":"/api/community-lists/list","listsRate":"/api/community-lists/rate","listsFollow":"/api/community-lists/follow","listsAlerts":"/api/community-lists/alerts","recommendCss":"/content/cache/assets/plugin/collections/recommend.css?v=1794007334","recommendTitleId":366,"suggest":"/api/suggest","socialApi":"/api/social","notifications":true,"telegram":"https://t.me/ultrapelishdcom","notificationPoll":60,"hubCss":"/content/cache/assets/plugin/collections/social-hub.css?v=1794702534","socialFollowApi":"/api/social/follow/","dashboardProfileApi":"/api/profile-dashboard/member/","dashboardCss":"/content/cache/assets/plugin/collections/profile-dashboard.css?v=1794007334","community":"/community","messages":"/messages","member":"/member/","login":"/account/login","account":"/account"}))
```
#### Script #22 `<script type="module">` (1599c)
```js
import("/content/cache/assets/plugin/collections/recommend.js?v=1794007334").then(m=>m.default({"tops":false,"listExperienceJs":"/content/cache/assets/plugin/collections/list-experience.js?v=1794239995","listSharingJs":"/content/cache/assets/plugin/collections/list-sharing.js?v=1794007334","shareModule":"/content/cache/assets/plugin/community-tops/share.js?v=1.6.0-352a6b93500f","publicUrl":"https://ultrapelishd.com","api":"/api/collections","page":"/my-list","myListsCss":"/content/cache/assets/plugin/collections/my-lists.css?v=1794007334","home":"/","lists":"/listas","listsApi":"/api/community-lists","listsCss":"/content/cache/assets/plugin/collections/lists.css?v=1794007334","comments":"/api/list-comments","listCommentsJs":"/content/cache/assets/plugin/collections/list-comments.js?v=2.3.0","listDetail":"/api/community-lists/list","listsRate":"/api/community-lists/rate","listsFollow":"/api/community-lists/follow","listsAlerts":"/api/community-lists/alerts","recommendCss":"/content/cache/assets/plugin/collections/recommend.css?v=1794007334","recommendTitleId":366,"suggest":"/api/suggest","socialApi":"/api/social","notifications":true,"telegram":"https://t.me/ultrapelishdcom","notificationPoll":60,"hubCss":"/content/cache/assets/plugin/collections/social-hub.css?v=1794702534","socialFollowApi":"/api/social/follow/","dashboardProfileApi":"/api/profile-dashboard/member/","dashboardCss":"/content/cache/assets/plugin/collections/profile-dashboard.css?v=1794007334","community":"/community","messages":"/messages","member":"/member/","login":"/account/login","account":"/account"}))
```
#### Script #23 `<script type="module">` (1643c)
```js
if(/(?:^|; )mm_in=1/.test(document.cookie))import("/content/cache/assets/plugin/collections/social-hub.js?v=1794702591").then(m=>m.default({"tops":false,"listExperienceJs":"/content/cache/assets/plugin/collections/list-experience.js?v=1794239995","listSharingJs":"/content/cache/assets/plugin/collections/list-sharing.js?v=1794007334","shareModule":"/content/cache/assets/plugin/community-tops/share.js?v=1.6.0-352a6b93500f","publicUrl":"https://ultrapelishd.com","api":"/api/collections","page":"/my-list","myListsCss":"/content/cache/assets/plugin/collections/my-lists.css?v=1794007334","home":"/","lists":"/listas","listsApi":"/api/community-lists","listsCss":"/content/cache/assets/plugin/collections/lists.css?v=1794007334","comments":"/api/list-comments","listCommentsJs":"/content/cache/assets/plugin/collections/list-comments.js?v=2.3.0","listDetail":"/api/community-lists/list","listsRate":"/api/community-lists/rate","listsFollow":"/api/community-lists/follow","listsAlerts":"/api/community-lists/alerts","recommendCss":"/content/cache/assets/plugin/collections/recommend.css?v=1794007334","recommendTitleId":366,"suggest":"/api/suggest","socialApi":"/api/social","notifications":true,"telegram":"https://t.me/ultrapelishdcom","notificationPoll":60,"hubCss":"/content/cache/assets/plugin/collections/social-hub.css?v=1794702534","socialFollowApi":"/api/social/follow/","dashboardProfileApi":"/api/profile-dashboard/member/","dashboardCss":"/content/cache/assets/plugin/collections/profile-dashboard.css?v=1794007334","community":"/community","messages":"/messages","member":"/member/","login":"/account/login","account":"/account"}))
```
#### Script #24 `<script type="module">` (1639c)
```js
if(/(?:^|; )mm_in=1/.test(document.cookie))import("/content/cache/assets/plugin/collections/social.js?v=1795377331").then(m=>m.default({"tops":false,"listExperienceJs":"/content/cache/assets/plugin/collections/list-experience.js?v=1794239995","listSharingJs":"/content/cache/assets/plugin/collections/list-sharing.js?v=1794007334","shareModule":"/content/cache/assets/plugin/community-tops/share.js?v=1.6.0-352a6b93500f","publicUrl":"https://ultrapelishd.com","api":"/api/collections","page":"/my-list","myListsCss":"/content/cache/assets/plugin/collections/my-lists.css?v=1794007334","home":"/","lists":"/listas","listsApi":"/api/community-lists","listsCss":"/content/cache/assets/plugin/collections/lists.css?v=1794007334","comments":"/api/list-comments","listCommentsJs":"/content/cache/assets/plugin/collections/list-comments.js?v=2.3.0","listDetail":"/api/community-lists/list","listsRate":"/api/community-lists/rate","listsFollow":"/api/community-lists/follow","listsAlerts":"/api/community-lists/alerts","recommendCss":"/content/cache/assets/plugin/collections/recommend.css?v=1794007334","recommendTitleId":366,"suggest":"/api/suggest","socialApi":"/api/social","notifications":true,"telegram":"https://t.me/ultrapelishdcom","notificationPoll":60,"hubCss":"/content/cache/assets/plugin/collections/social-hub.css?v=1794702534","socialFollowApi":"/api/social/follow/","dashboardProfileApi":"/api/profile-dashboard/member/","dashboardCss":"/content/cache/assets/plugin/collections/profile-dashboard.css?v=1794007334","community":"/community","messages":"/messages","member":"/member/","login":"/account/login","account":"/account"}))
```
#### Script #25 `<script >` (951c)
```js
window.MPDDashboardAssets={"listExperienceJs":"/content/cache/assets/plugin/collections/list-experience.js?v=3.1.0-1794239995","listSharingJs":"/content/cache/assets/plugin/collections/list-sharing.js?v=3.1.0-1794007334","shareModule":"/content/cache/assets/plugin/community-tops/share.js?v=1.6.0-352a6b93500f","publicUrl":"https://ultrapelishd.com","listCommentsJs":"/content/cache/assets/plugin/collections/list-comments.js?v=2.3.0","listComments":"/api/list-comments","module":"/content/cache/assets/plugin/member-profile-dashboard/dashboard.js?v=1794590268","css":"/content/cache/assets/plugin/member-profile-dashboard/dashboard.css?v=1794429766","list":"/api/profile-dashboard/list/","activity":"/api/profile-dashboard/activity/","messageHistory":"/api/profile-dashboard/messages/","room":"/api/profile-dashboard/room/","friendsFeed":"/api/profile-dashboard/friends","recap":"/api/profile-dashboard/recap","diary":"/api/profile-dashboard/diary"};
```
#### Script #26 `<script type="module">` (253c)
```js
if(/(?:^|; )mm_in=1/.test(document.cookie))import("/content/cache/assets/plugin/member-profile-dashboard/presence.js?v=1794007334").then(m=>m.default({"token":"/api/profile-dashboard/presence-token","api":"/api/profile-dashboard/presence","title":366}))
```
#### Script #27 `<script type="module">` (380c)
```js
if(/(?:^|; )mm_in=1/.test(document.cookie))import("/content/cache/assets/plugin/member-profile-extras/profiles.js?v=1793399588").then(m=>m.default({"api":"/api/profile-extras","css":"/content/cache/assets/plugin/member-profile-extras/profiles.css?v=1793398482","social":"/api/social","dashboard":"/api/profile-dashboard","settings":"/api/profile-extras/settings","enabled":true}))
```
#### Script #28 `<script type="module">` (241c)
```js
if(/(?:^|; )mm_in=1/.test(document.cookie))import("/content/cache/assets/plugin/message-reports/message-reports.js?v=1793200826").then(m=>m.default({"api":"/api/message-reports","social":"/api/social","enabled":true,"reasonRequired":false}))
```
#### Script #29 `<script id="mp-config" type="application/json">` (1577c)
```js
{"hosts":[],"api":"/api/play/","papi":"https://api-encrypted.moviemaster.lat","prefer":"hls","startMax":1080,"ads":[],"adCount":1,"skip":5,"freq":1,"hlsjs":"https://cdnjs.cloudflare.com/ajax/libs/hls.js/1.5.15/hls.min.js","i18n":{"skip":"Saltar anuncio","skip_in":"Saltar en :n","ad":"ANUNCIO","ad_of":"ANUNCIO :i DE :n","quality":"Calidad","auto":"Auto","p":{"searching":"Buscando en todas las fuentes\u2026","loading":"Cargando :name\u2026","failed":"Este servidor no respondi\u00f3.","switching":"Cambiando a :name\u2026","none_left":"No quedan m\u00e1s servidores.","no_servers":"No hay ning\u00fan servidor disponible para este t\u00edtulo ahora mismo.","no_lang":"Sin servidores en ese idioma","servers":"Servidores","audio":"Idioma","option":"Opci\u00f3n","more":"Buscando m\u00e1s servidores\u2026","slow":"Lento","fast":"M\u00e1s r\u00e1pido","lat":"Latino","esp":"Castellano","sub":"Subtitulado","eng":"Ingl\u00e9s","season_short":"T","other":"Otro idioma","play":"Reproducir","pause":"Pausa","rewind":"Retroceder {seektime} s","forward":"Avanzar {seektime} s","mute":"Silenciar","unmute":"Activar sonido","volume":"Volumen","fullscreen":"Pantalla completa","exit_fullscreen":"Salir de pantalla completa","exit":"Salir"}},"apijs":"/content/cache/assets/plugin/money-player/api-player.js?v=1795196106","pass":"/api/player-pass","apicss":"/content/cache/assets/plugin/money-player/api-player.css?v=1794514074","plyr":"https://cdnjs.cloudflare.com/ajax/libs/plyr/3.7.8/plyr","font":"https://fonts.googleapis.com/css2?family=Open+Sans:wght@400;600;700\u0026display=swap"}
```
#### Script #30 `<script type="module" src="/content/cache/assets/plugin/money-player/player.js?v=1794993362">` (0c)
#### Script #31 `<script type="module" src="/content/cache/assets/plugin/master-monetizer/mmz.js?v=1794993362">` (0c)
#### Script #32 `<script type="application/json" id="mm-i18n">` (309c)
```js
{"titles":"Películas y series","people":"Personas","genres":"Géneros","all_results":"Todos los resultados de \u0022:q\u0022","series":"Serie","up_next":"Siguiente episodio","next_in":"Siguiente episodio en :n s","cancel":"Cancelar","play":"Ver ahora","skip_intro":"Saltar intro","skip_recap":"Saltar resumen"}
```
#### Script #33 `<script type="module" src="/content/cache/assets/theme/main.js?v=1795011868" data-sw="/sw">` (0c)
#### Script #34 `<script src="/content/themes/uph-custom/assets/nav-active.js" defer>` (0c)

## Página `/series/breaking-bad/season/1/episode/1` (status=200, len=91534)
### Referencias watch/embed (5):
- `capítulo 1 online | UltraPelisHD</h2><div class="player" data-player data-credits="0" data-wait="8"><div class="facade" data-embed="watch-api-8382b57bf3739ad6689401dc5ad2c2c0ee86f7431cc90975df55e74bd17dfad7" data-host="" data-source="0" data-kind="embed" data-beacon="/api/view/episode/16568" data-seg="/api/se`
- `<span class="dd-t">Automático</span></span></div><div hidden><button type="button" class="dd-o srv" aria-pressed="true" data-embed="watch-api-8382b57bf3739ad6689401dc5ad2c2c0ee86f7431cc90975df55e74bd17dfad7" data-host="" data-source="0" data-kind="embed"><span class="srv-n">1</span><span class="dd-t">Automáti`
- `<span class="dd-t">Automático</span></span></div><div hidden><button type="button" class="dd-o srv" aria-pressed="true" data-embed="watch-api-6ea1f9b501bb29b4f8c336f0f049dc5f22af0a93b3eacf93f4f4e31d1d1ab9e2" data-host="" data-source="0" data-kind="embed"><span class="srv-n">1</span><span class="dd-t">Automáti`
- `<span class="dd-t">Automático</span></span></div><div hidden><button type="button" class="dd-o srv" aria-pressed="true" data-embed="watch-api-3a462b8b0b5eb75b927ac72fee68aa88d7de045a524a0ae3b5dbc5336d121b50" data-host="" data-source="0" data-kind="embed"><span class="srv-n">1</span><span class="dd-t">Automáti`
- `talla completa","exit":"Salir"}},"apijs":"/content/cache/assets/plugin/money-player/api-player.js?v=1795196106","pass":"/api/player-pass","apicss":"/content/cache/assets/plugin/money-player/api-player.css?v=1794514074","plyr":"https://cdnjs.cloudflare.com/ajax/libs/plyr/3.7.8/plyr","font":"https://fonts.google`
### Todos los <script> (34):
#### Script #0 `<script >` (219c)
```js
(function(){var d=document.documentElement;try{var L=localStorage;if((L.getItem('mm_recent')||'').length>9)d.classList.add('has-recent');if((L.getItem('mm_list')||'').length>9)d.classList.add('has-list')}catch(e){}})();
```
#### Script #1 `<script async src="https://www.googletagmanager.com/gtag/js?id=G-7G5SPQLMMZ">` (0c)
#### Script #2 `<script >` (149c)
```js
window.dataLayer = window.dataLayer || [];
  function gtag(){dataLayer.push(arguments);}
  gtag('js', new Date());

  gtag('config', 'G-7G5SPQLMMZ');
```
#### Script #4 `<script >` (741c)
```js
window.MMZ={c:{"d":"/api/mmz/decide","e":"/api/mmz/ev","w":"/api/mmz/where","f":"/content/cache/assets/plugin/master-monetizer/mmz-fmt.js?v=1794993554","p":"player"},q:[],t:{"id":1396,"k":"tv","n":"Breaking Bad"}};(function(M,c){try{var b=JSON.parse(localStorage.getItem("mmz_b")),h=JSON.parse(sessionStorage.getItem("mmz_d_"+c.p));if(typeof b!=="number"||!(b>=0&&b<100))localStorage.setItem("mmz_b",b=Math.floor(Math.random()*100));if(h&&Date.now()-h.t<3e5&&h.b===b)return;var m=/Mobi|Android|iPhone|iPad|iPod/i.test(navigator.userAgent)||(navigator.maxTouchPoints>1&&/Mac/.test(navigator.platform));M.r={b:b,f:fetch(c.d+"?p="+c.p+"&m="+(m?1:0)+"&b="+b,{credentials:"same-origin"}).catch(function(){})}}catch(e){}})(window.MMZ,window.MMZ.c)
```
#### Script #5 `<script type="module" src="/content/cache/assets/plugin/uph-member-watch/member-watch.js?v=1794416150">` (0c)
#### Script #6 `<script >` (189c)
```js
(function(a){if(/(?:^|; )mm_in=1/.test(document.cookie)){a.dataset.out=a.textContent;a.textContent=a.dataset.in;a.href=a.dataset.accountUrl}})(document.currentScript.previousElementSibling)
```
#### Script #7 `<script type="module">` (354c)
```js
import("/content/cache/assets/plugin/title-discussions/discussions.js?v=1794814608").then(m=>m.default(document.querySelector("[data-title-discussions]"),{"episode":16568,"api":"/api/title-discussions","css":"/content/cache/assets/plugin/title-discussions/discussions.css?v=1794989694","hideNative":true,"title":299,"login":"/account/login","max":2000}))
```
#### Script #8 `<script >` (2640c)
```js
/* season-swap: los botones de temporada cambian solo la lista, sin salir del capítulo */
(function () {
  function build(doc) {
    var out = document.createElement('ol');
    out.className = 'eps';
    doc.querySelectorAll('a[href*="/episode/"]').forEach(function (src) {
      var href = src.getAttribute('href') || '';
      if (!/\/episode\/\d+/.test(href)) return;
      if (!src.querySelector('.uph-episode-copy')) return;
      var numEl = src.querySelector('.uph-episode-number');
      var num = numEl ? (numEl.textContent.match(/\d+/) || [''])[0] : '';
      var nameEl = src.querySelector('strong');
      var timeEl = src.querySelector('time');
      var img = src.querySelector('img');
      var li = document.createElement('li');
      var a = document.createElement('a');
      a.className = 'ep';
      a.href = href;
      a.innerHTML =
        '<span class="ep-n">' + num + '</span>' +
        '<span class="ep-img">' + (img ? '<img src="' + img.getAttribute('src') + '" alt="" loading="lazy">' : '') + '</span>' +
        '<span class="ep-h"><span class="ep-t">' + (nameEl ? nameEl.textContent : '') + '</span>' +
        '<span class="ep-s">' + (timeEl ? timeEl.textContent : '') + '</span></span>';
      li.appendChild(a);
      out.appendChild(li);
    });
    return out;
  }

  document.addEventListener('click', function (e) {
    var chip = e.target.closest ? e.target.closest('nav.chips a') : null;
    if (!chip) return;
    var list = document.querySelector('ol.eps');
    if (!list) return;
    var box = list.closest('section');
    if (!box) return;
    e.preventDefault();
    e.stopPropagation();
    if (chip.classList.contains('on')) return;

    fetch(chip.href, { credentials: 'same-origin', cache: 'no-store' })
      .then(function (r) { if (!r.ok) throw new Error('busy'); return r.text(); })
      .then(function (html) {
        var doc = new DOMParser().parseFromString(html, 'text/html');
        var fresh = build(doc);
        if (!fresh.children.length) throw new Error('empty');
        var current = box.querySelector('ol.eps');
        current.replaceWith(fresh);
        var h2 = box.querySelector('h2');
        if (h2) h2.innerHTML = chip.textContent.trim() + '<small>' + fresh.children.length + ' episodios</small>';
        box.querySelectorAll('nav.chips a').forEach(function (c) {
          c.classList.toggle('on', c === chip);
          if (c === chip) c.setAttribute('aria-current', 'page'); else c.removeAttribute('aria-current');
        });
        if (history.replaceState) history.replaceState(null, '', chip.href);
      })
      .catch(function () {});
  }, true);
})();
```
#### Script #9 `<script type="module">` (1354c)
```js
{let e=document.getElementById("mm-comments"),g=()=>import("/content/cache/assets/plugin/comments/comments.js?v=1795011868").then(m=>m.default(e,{"api":"/api/comments","css":"/content/cache/assets/plugin/comments/comments.css?v=1795011868","login":"/account/login","max":1000,"t":{"placeholder":"Escribe tu comentario","placeholder_reply":"Escribe tu respuesta","send":"Comentar","reply":"Responder","cancel":"Cancelar","delete":"Borrar","report":"Denunciar","reported":"Denunciado. Gracias.","more":"Ver más comentarios","empty":"Todavía no hay comentarios. Escribe el primero.","guest":"Para comentar necesitas una cuenta.","sign_in":"Entrar o crear cuenta","pending":"En revisión","held":"Tu comentario se envió y lo verán los demás cuando lo revise un moderador.","confirm_delete":"¿Borrar tu comentario?","you":"Tú","now":"ahora","err_empty":"Escribe algo antes de enviar.","err_long":"El comentario es demasiado largo.","err_slow":"Vas muy rápido. Espera un momento y vuelve a enviarlo.","err_repeat":"Ya escribiste eso mismo aquí.","err_gone":"Esto ya no admite comentarios.","err_auth":"Tu sesión se cerró. Entra otra vez para comentar.","err_any":"No se pudo enviar. Inténtalo otra vez."}}));"IntersectionObserver"in window?new IntersectionObserver((x,o)=>{x.some(i=>i.isIntersecting)&&(o.disconnect(),g())},{rootMargin:"600px"}).observe(e):g()}
```
#### Script #10 `<script type="module">` (265c)
```js
import("\/content\/cache\/assets\/plugin\/collections\/title-actions.js?v=1794007334").then(m=>m.default({"api":"\/api\/title-actions","report":"\/api\/title-actions\/report","requests":"\/api\/requests","login":"\/account\/login","titleId":299,"episodeId":16568}))
```
#### Script #11 `<script type="module">` (254c)
```js
import("/content/cache/assets/plugin/title-ratings/ratings.js?v=1794223335").then(m=>m.default({"api":"/api/title-ratings","css":"/content/cache/assets/plugin/title-ratings/ratings.css?v=1794223335","title":299,"episode":16568,"login":"/account/login"}))
```
#### Script #12 `<script type="module">` (110c)
```js
import("/content/cache/assets/plugin/member-profile-dashboard/room-sync.js?v=1794007334").then(m=>m.default())
```
#### Script #13 `<script type="module">` (283c)
```js
import("/content/cache/assets/plugin/member-profile-dashboard/diary.js?v=1794819263").then(m=>m.mountTitleAction(document.querySelector("[data-watch-diary-action]"),{"titleId":299,"episodeId":16568,"api":"/api/profile-dashboard/diary","login":"/account/login","account":"/account"}))
```
#### Script #14 `<script type="module">` (165c)
```js
import("\/content\/cache\/assets\/plugin\/collections\/continue-watching.js?v=1794007334").then(m=>m.restoreOnPlay({"api":"\/api\/continue-watching","titleId":299}))
```
#### Script #15 `<script type="module">` (615c)
```js
import("/content/cache/assets/plugin/members/community.js?v=1794987673").then(m=>m.default({"api":"/api/members/community","on":"En línea","act":"Actividad","load":"Cargando…","none":"Sin movimiento","joined":"se ha unido","saw":"vio :title","seen":"vio","seenRated":"y la puntuó con","seenRatedEp":"y lo puntuó con","reviewed":"dejó una reseña en","commented":"comentó","followed":"siguió a","more":"y :n más","saved":"guardó","created":"creó la lista","listCommented":"ha comentado la lista","listRated":"ha puntuado la lista","of":"de","friends":"y :name ahora son amigos","live":"en vivo","label":"Comunidad"}))
```
#### Script #16 `<script type="module">` (231c)
```js
if(/(?:^|; )mm_in=1/.test(document.cookie))import("/content/cache/assets/plugin/members/members.js?v=1793923022").then(m=>m.default({"me":"/api/members/me","sync":"/api/members/sync","login":"/account/login","account":"/account"}))
```
#### Script #17 `<script type="module">` (108c)
```js
import("\/content\/cache\/assets\/plugin\/collections\/title-controls.js?v=1794007334").then(m=>m.default())
```
#### Script #18 `<script type="module">` (112c)
```js
import("/content/cache/assets/plugin/collections/navigation.js?v=1794007334").then(m=>m.default({"tops":false}))
```
#### Script #19 `<script type="module">` (1595c)
```js
import("/content/cache/assets/plugin/collections/lists.js?v=1794239995").then(m=>m.default({"tops":false,"listExperienceJs":"/content/cache/assets/plugin/collections/list-experience.js?v=1794239995","listSharingJs":"/content/cache/assets/plugin/collections/list-sharing.js?v=1794007334","shareModule":"/content/cache/assets/plugin/community-tops/share.js?v=1.6.0-352a6b93500f","publicUrl":"https://ultrapelishd.com","api":"/api/collections","page":"/my-list","myListsCss":"/content/cache/assets/plugin/collections/my-lists.css?v=1794007334","home":"/","lists":"/listas","listsApi":"/api/community-lists","listsCss":"/content/cache/assets/plugin/collections/lists.css?v=1794007334","comments":"/api/list-comments","listCommentsJs":"/content/cache/assets/plugin/collections/list-comments.js?v=2.3.0","listDetail":"/api/community-lists/list","listsRate":"/api/community-lists/rate","listsFollow":"/api/community-lists/follow","listsAlerts":"/api/community-lists/alerts","recommendCss":"/content/cache/assets/plugin/collections/recommend.css?v=1794007334","recommendTitleId":299,"suggest":"/api/suggest","socialApi":"/api/social","notifications":true,"telegram":"https://t.me/ultrapelishdcom","notificationPoll":60,"hubCss":"/content/cache/assets/plugin/collections/social-hub.css?v=1794702534","socialFollowApi":"/api/social/follow/","dashboardProfileApi":"/api/profile-dashboard/member/","dashboardCss":"/content/cache/assets/plugin/collections/profile-dashboard.css?v=1794007334","community":"/community","messages":"/messages","member":"/member/","login":"/account/login","account":"/account"}))
```
#### Script #20 `<script type="module">` (1601c)
```js
import("/content/cache/assets/plugin/collections/collections.js?v=1794007334").then(m=>m.default({"tops":false,"listExperienceJs":"/content/cache/assets/plugin/collections/list-experience.js?v=1794239995","listSharingJs":"/content/cache/assets/plugin/collections/list-sharing.js?v=1794007334","shareModule":"/content/cache/assets/plugin/community-tops/share.js?v=1.6.0-352a6b93500f","publicUrl":"https://ultrapelishd.com","api":"/api/collections","page":"/my-list","myListsCss":"/content/cache/assets/plugin/collections/my-lists.css?v=1794007334","home":"/","lists":"/listas","listsApi":"/api/community-lists","listsCss":"/content/cache/assets/plugin/collections/lists.css?v=1794007334","comments":"/api/list-comments","listCommentsJs":"/content/cache/assets/plugin/collections/list-comments.js?v=2.3.0","listDetail":"/api/community-lists/list","listsRate":"/api/community-lists/rate","listsFollow":"/api/community-lists/follow","listsAlerts":"/api/community-lists/alerts","recommendCss":"/content/cache/assets/plugin/collections/recommend.css?v=1794007334","recommendTitleId":299,"suggest":"/api/suggest","socialApi":"/api/social","notifications":true,"telegram":"https://t.me/ultrapelishdcom","notificationPoll":60,"hubCss":"/content/cache/assets/plugin/collections/social-hub.css?v=1794702534","socialFollowApi":"/api/social/follow/","dashboardProfileApi":"/api/profile-dashboard/member/","dashboardCss":"/content/cache/assets/plugin/collections/profile-dashboard.css?v=1794007334","community":"/community","messages":"/messages","member":"/member/","login":"/account/login","account":"/account"}))
```
#### Script #21 `<script type="module">` (1599c)
```js
import("/content/cache/assets/plugin/collections/recommend.js?v=1794007334").then(m=>m.default({"tops":false,"listExperienceJs":"/content/cache/assets/plugin/collections/list-experience.js?v=1794239995","listSharingJs":"/content/cache/assets/plugin/collections/list-sharing.js?v=1794007334","shareModule":"/content/cache/assets/plugin/community-tops/share.js?v=1.6.0-352a6b93500f","publicUrl":"https://ultrapelishd.com","api":"/api/collections","page":"/my-list","myListsCss":"/content/cache/assets/plugin/collections/my-lists.css?v=1794007334","home":"/","lists":"/listas","listsApi":"/api/community-lists","listsCss":"/content/cache/assets/plugin/collections/lists.css?v=1794007334","comments":"/api/list-comments","listCommentsJs":"/content/cache/assets/plugin/collections/list-comments.js?v=2.3.0","listDetail":"/api/community-lists/list","listsRate":"/api/community-lists/rate","listsFollow":"/api/community-lists/follow","listsAlerts":"/api/community-lists/alerts","recommendCss":"/content/cache/assets/plugin/collections/recommend.css?v=1794007334","recommendTitleId":299,"suggest":"/api/suggest","socialApi":"/api/social","notifications":true,"telegram":"https://t.me/ultrapelishdcom","notificationPoll":60,"hubCss":"/content/cache/assets/plugin/collections/social-hub.css?v=1794702534","socialFollowApi":"/api/social/follow/","dashboardProfileApi":"/api/profile-dashboard/member/","dashboardCss":"/content/cache/assets/plugin/collections/profile-dashboard.css?v=1794007334","community":"/community","messages":"/messages","member":"/member/","login":"/account/login","account":"/account"}))
```
#### Script #22 `<script type="module">` (1643c)
```js
if(/(?:^|; )mm_in=1/.test(document.cookie))import("/content/cache/assets/plugin/collections/social-hub.js?v=1794702591").then(m=>m.default({"tops":false,"listExperienceJs":"/content/cache/assets/plugin/collections/list-experience.js?v=1794239995","listSharingJs":"/content/cache/assets/plugin/collections/list-sharing.js?v=1794007334","shareModule":"/content/cache/assets/plugin/community-tops/share.js?v=1.6.0-352a6b93500f","publicUrl":"https://ultrapelishd.com","api":"/api/collections","page":"/my-list","myListsCss":"/content/cache/assets/plugin/collections/my-lists.css?v=1794007334","home":"/","lists":"/listas","listsApi":"/api/community-lists","listsCss":"/content/cache/assets/plugin/collections/lists.css?v=1794007334","comments":"/api/list-comments","listCommentsJs":"/content/cache/assets/plugin/collections/list-comments.js?v=2.3.0","listDetail":"/api/community-lists/list","listsRate":"/api/community-lists/rate","listsFollow":"/api/community-lists/follow","listsAlerts":"/api/community-lists/alerts","recommendCss":"/content/cache/assets/plugin/collections/recommend.css?v=1794007334","recommendTitleId":299,"suggest":"/api/suggest","socialApi":"/api/social","notifications":true,"telegram":"https://t.me/ultrapelishdcom","notificationPoll":60,"hubCss":"/content/cache/assets/plugin/collections/social-hub.css?v=1794702534","socialFollowApi":"/api/social/follow/","dashboardProfileApi":"/api/profile-dashboard/member/","dashboardCss":"/content/cache/assets/plugin/collections/profile-dashboard.css?v=1794007334","community":"/community","messages":"/messages","member":"/member/","login":"/account/login","account":"/account"}))
```
#### Script #23 `<script type="module">` (1639c)
```js
if(/(?:^|; )mm_in=1/.test(document.cookie))import("/content/cache/assets/plugin/collections/social.js?v=1795377331").then(m=>m.default({"tops":false,"listExperienceJs":"/content/cache/assets/plugin/collections/list-experience.js?v=1794239995","listSharingJs":"/content/cache/assets/plugin/collections/list-sharing.js?v=1794007334","shareModule":"/content/cache/assets/plugin/community-tops/share.js?v=1.6.0-352a6b93500f","publicUrl":"https://ultrapelishd.com","api":"/api/collections","page":"/my-list","myListsCss":"/content/cache/assets/plugin/collections/my-lists.css?v=1794007334","home":"/","lists":"/listas","listsApi":"/api/community-lists","listsCss":"/content/cache/assets/plugin/collections/lists.css?v=1794007334","comments":"/api/list-comments","listCommentsJs":"/content/cache/assets/plugin/collections/list-comments.js?v=2.3.0","listDetail":"/api/community-lists/list","listsRate":"/api/community-lists/rate","listsFollow":"/api/community-lists/follow","listsAlerts":"/api/community-lists/alerts","recommendCss":"/content/cache/assets/plugin/collections/recommend.css?v=1794007334","recommendTitleId":299,"suggest":"/api/suggest","socialApi":"/api/social","notifications":true,"telegram":"https://t.me/ultrapelishdcom","notificationPoll":60,"hubCss":"/content/cache/assets/plugin/collections/social-hub.css?v=1794702534","socialFollowApi":"/api/social/follow/","dashboardProfileApi":"/api/profile-dashboard/member/","dashboardCss":"/content/cache/assets/plugin/collections/profile-dashboard.css?v=1794007334","community":"/community","messages":"/messages","member":"/member/","login":"/account/login","account":"/account"}))
```
#### Script #24 `<script >` (951c)
```js
window.MPDDashboardAssets={"listExperienceJs":"/content/cache/assets/plugin/collections/list-experience.js?v=3.1.0-1794239995","listSharingJs":"/content/cache/assets/plugin/collections/list-sharing.js?v=3.1.0-1794007334","shareModule":"/content/cache/assets/plugin/community-tops/share.js?v=1.6.0-352a6b93500f","publicUrl":"https://ultrapelishd.com","listCommentsJs":"/content/cache/assets/plugin/collections/list-comments.js?v=2.3.0","listComments":"/api/list-comments","module":"/content/cache/assets/plugin/member-profile-dashboard/dashboard.js?v=1794590268","css":"/content/cache/assets/plugin/member-profile-dashboard/dashboard.css?v=1794429766","list":"/api/profile-dashboard/list/","activity":"/api/profile-dashboard/activity/","messageHistory":"/api/profile-dashboard/messages/","room":"/api/profile-dashboard/room/","friendsFeed":"/api/profile-dashboard/friends","recap":"/api/profile-dashboard/recap","diary":"/api/profile-dashboard/diary"};
```
#### Script #25 `<script type="module">` (253c)
```js
if(/(?:^|; )mm_in=1/.test(document.cookie))import("/content/cache/assets/plugin/member-profile-dashboard/presence.js?v=1794007334").then(m=>m.default({"token":"/api/profile-dashboard/presence-token","api":"/api/profile-dashboard/presence","title":299}))
```
#### Script #26 `<script type="module">` (380c)
```js
if(/(?:^|; )mm_in=1/.test(document.cookie))import("/content/cache/assets/plugin/member-profile-extras/profiles.js?v=1793399588").then(m=>m.default({"api":"/api/profile-extras","css":"/content/cache/assets/plugin/member-profile-extras/profiles.css?v=1793398482","social":"/api/social","dashboard":"/api/profile-dashboard","settings":"/api/profile-extras/settings","enabled":true}))
```
#### Script #27 `<script type="module">` (241c)
```js
if(/(?:^|; )mm_in=1/.test(document.cookie))import("/content/cache/assets/plugin/message-reports/message-reports.js?v=1793200826").then(m=>m.default({"api":"/api/message-reports","social":"/api/social","enabled":true,"reasonRequired":false}))
```
#### Script #28 `<script id="mp-config" type="application/json">` (1577c)
```js
{"hosts":[],"api":"/api/play/","papi":"https://api-encrypted.moviemaster.lat","prefer":"hls","startMax":1080,"ads":[],"adCount":1,"skip":5,"freq":1,"hlsjs":"https://cdnjs.cloudflare.com/ajax/libs/hls.js/1.5.15/hls.min.js","i18n":{"skip":"Saltar anuncio","skip_in":"Saltar en :n","ad":"ANUNCIO","ad_of":"ANUNCIO :i DE :n","quality":"Calidad","auto":"Auto","p":{"searching":"Buscando en todas las fuentes\u2026","loading":"Cargando :name\u2026","failed":"Este servidor no respondi\u00f3.","switching":"Cambiando a :name\u2026","none_left":"No quedan m\u00e1s servidores.","no_servers":"No hay ning\u00fan servidor disponible para este t\u00edtulo ahora mismo.","no_lang":"Sin servidores en ese idioma","servers":"Servidores","audio":"Idioma","option":"Opci\u00f3n","more":"Buscando m\u00e1s servidores\u2026","slow":"Lento","fast":"M\u00e1s r\u00e1pido","lat":"Latino","esp":"Castellano","sub":"Subtitulado","eng":"Ingl\u00e9s","season_short":"T","other":"Otro idioma","play":"Reproducir","pause":"Pausa","rewind":"Retroceder {seektime} s","forward":"Avanzar {seektime} s","mute":"Silenciar","unmute":"Activar sonido","volume":"Volumen","fullscreen":"Pantalla completa","exit_fullscreen":"Salir de pantalla completa","exit":"Salir"}},"apijs":"/content/cache/assets/plugin/money-player/api-player.js?v=1795196106","pass":"/api/player-pass","apicss":"/content/cache/assets/plugin/money-player/api-player.css?v=1794514074","plyr":"https://cdnjs.cloudflare.com/ajax/libs/plyr/3.7.8/plyr","font":"https://fonts.googleapis.com/css2?family=Open+Sans:wght@400;600;700\u0026display=swap"}
```
#### Script #29 `<script type="module" src="/content/cache/assets/plugin/money-player/player.js?v=1794993362">` (0c)
#### Script #30 `<script type="module" src="/content/cache/assets/plugin/master-monetizer/mmz.js?v=1794993362">` (0c)
#### Script #31 `<script type="application/json" id="mm-i18n">` (309c)
```js
{"titles":"Películas y series","people":"Personas","genres":"Géneros","all_results":"Todos los resultados de \u0022:q\u0022","series":"Serie","up_next":"Siguiente episodio","next_in":"Siguiente episodio en :n s","cancel":"Cancelar","play":"Ver ahora","skip_intro":"Saltar intro","skip_recap":"Saltar resumen"}
```
#### Script #32 `<script type="module" src="/content/cache/assets/theme/main.js?v=1795011868" data-sw="/sw">` (0c)
#### Script #33 `<script src="/content/themes/uph-custom/assets/nav-active.js" defer>` (0c)

## Script externo `https://ultrapelishd.com/content/cache/assets/plugin/title-discussions/discussions.js?v=1794814608` (200 · 22889c)
```js
import {dismissOnBackdrop,closeIcon} from './modal-ui.js';
const el=(tag,cls='',text)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text!=null)n.textContent=text;return n;};
const button=(text,cls='')=>{const b=el('button',cls,text);b.type='button';return b;};
const safeUrl=value=>{const s=String(value||'');return (s.startsWith('/')&&!s.startsWith('//'))||/^https?:\/\//i.test(s)?s:'';};
const escapeRegex=s=>s.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
export function richText(parent,body,mentions=[]){
  const map=new Map(mentions.filter(m=>safeUrl(m.profile)&&m.token).map(m=>[m.token,m]));
  const pattern=map.size?new RegExp([...map.keys()].sort((a,b)=>b.length-a.length).map(escapeRegex).join('|'),'gu'):null;
  const text=(target,value)=>{if(!pattern){target.append(document.createTextNode(value));return;}pattern.lastIndex=0;let from=0;for(const match of value.matchAll(pattern)){const before=value[match.index-1]||'',after=value[match.index+match[0].length]||'';if(/[\p{L}\p{N}_@]/u.test(before)||/^[\p{L}\p{N}_-]|^\.[\p{L}\p{N}_]/u.test(value.slice(match.index+match[0].length)))continue;target.append(document.createTextNode(value.slice(from,match.index)));const m=map.get(match[0]),a=el('a','td-mention','@'+m.name);a.href=safeUrl(m.profile);a.title='Perfil de '+m.name;target.append(a);from=match.index+match[0].length;}target.append(document.createTextNode(value.slice(from)));};
  const stack=[parent];for(const part of String(body||'').split(/(\[\/?spoiler\])/i)){
    if(/^\[spoiler\]$/i.test(part)){const wrap=el('span','td-spoiler'),toggle=button('Mostrar spoiler','td-spoiler-toggle'),content=el('strong','td-spoiler-content');content.hidden=true;toggle.setAttribute('aria-expanded','false');toggle.onclick=()=>{content.hidden=!content.hidden;toggle.setAttribute('aria-expanded',String(!content.hidden));toggle.textContent=content.hidden?'Mostrar spoiler':'Ocultar spoiler';};wrap.append(toggle,content);stack.at(-1).append(wrap);stack.push(content);}
    else if(/^\[\/spoiler\]$/i.test(part)){if(stack.length>1)stack.pop();else text(stack.at(-1),part);}
    else text(stack.at(-1),part);
  }
}
export default async function mount(root,cfg){
  if(!root||root.dataset.tdMounted)return;root.dataset.tdMounted='1';
  if(cfg.hideNative){const h=el('style');h.textContent='#mm-comments{display:none!important}';document.head.append(h);}const css=el('link');css.rel='stylesheet';css.href=cfg.css||'';document.head.append(css);root.classList.add('td-root');
  const ico=d=>{const s=document.createElementNS('http://www.w3.org/2000/svg','svg');s.setAttribute('viewBox','0 0 24 24');s.setAttribute('aria-hidden','true');const p=document.createElementNS(s.namespaceURI,'path');p.setAttribute('d',d);s.append(p);return s;};
  const head=el('div','td-head'),count=el('span','td-count'),msg=el('p','td-msg'),composer=el('div','td-composer'),list=el('div','td-list'),more=button('Cargar más comentarios','td-more');more.hidden=true;msg.setAttribute('role','status');const ttl=el('h2','h2');ttl.append(ico('M4 20h4L19 9l-4-4L4 16v4Z'),document.createTextNode('Reseñas y comentarios'));head.append(ttl,count);root.append(head,msg,composer,list,more);
  let csrf='',me=null,formOwner=null,page=1,loading=false,focusDone=false,refreshQueued=false;const seen=new Set();const hash=/^#td-comment-(\d+)$/.exec(location.hash);let focus=hash?Number(hash[1]):0;
  if(focus){const tab=document.querySelector('[data-sheet-tab][aria-controls="comentarios"]');if(tab)tab.click();}
  const endpoint=(number=1)=>{const u=new URL(cfg.api,location.href);u.searchParams.set('pagePath',location.pathname);u.searchParams.set('title',cfg.title);u.searchParams.set('episode',Number(cfg.episode)||0);u.searchParams.set('page',number);if(focus)u.searchParams.set('focus',focus);return u;};
  async function req(url,body,retry=true){const r=await fetch(url,{method:body?'POST':'GET',credentials:'same-origin',cache:'no-store',headers:body?{Accept:'application/json','Content-Type':'application/json','X-CSRF-Token':csrf}:{Accept:'application/json'},body:body?JSON.stringify(body):undefined});const d=await r.json().catch(()=>({}));if(r.status===419&&body&&retry){const [status,refresh]=await req(endpoint());if(status===200&&refresh.csrf){csrf=refresh.csrf;return req(url,body,false);}}return[r.status,d];}
  function renderComposer(){const id=me?.id||0;if(formOwner===id)return;formOwner=id;composer.replaceChildren();if(me)composer.append(form());else{const a=el('a','btn btn-primary','Inicia sesión para comentar');a.href=cfg.login;composer.append(a);}}
  async function load(number=1){if(root.querySelector('.td-edit-form')){if(number===1)refreshQueued=true;return;}if(loading){if(number===1)refreshQueued=true;return;}loading=true;more.disabled=true;try{const[s,d]=await req(endpoint(number));if(s!==200)throw Error('load');if(d.context&&Number(d.context.titleId)===Number(cfg.title)){cfg.episode=Number(d.context.episodeId)||0;cfg.episodeLabel=d.context.episodeLabel||'';}if(focus&&d.focusUrl){const destination=new URL(d.focusUrl,location.href);if(destination.origin===location.origin&&destination.hash==='#td-comment-'+focus&&destination.pathname.replace(/\/$/,'')!==location.pathname.replace(/\/$/,'')){location.replace(destination.href);return;}}csrf=d.csrf||'';me=d.me;count.textContent=d.total?`${d.total} comentario(s)`:'';renderComposer();if(number===1){seen.clear();list.replaceChildren();}for(const c of d.items||[])if(!seen.has(c.id)){seen.add(c.id);list.append(card(c));}page=number;more.textContent='Cargar más comentarios';more.hidden=!d.more;if(!list.children.length&&!msg.textContent)msg.textContent='Todavía no hay comentarios.';if(focus&&!focusDone){const target=document.getElementById('td-comment-'+focus);if(target){focusDone=true;target.classList.add('td-highlight');requestAnimationFrame(()=>target.scrollIntoView({block:'center',behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth'}));}else if(number===1){focusDone=true;msg.textContent='Esa reseña ya no está disponible. Te dejo en los comentarios.';requestAnimationFrame(()=>list.scrollIntoView({block:'start',behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth'}));}}}catch{msg.textContent='No se pudo cargar el hilo. Pulsa para reintentar.';more.hidden=false;more.textContent='Reintentar comentarios';}finally{loading=false;more.disabled=false;if(refreshQueued&&root.isConnected){refreshQueued=false;load(1);}}}
  more.onclick=()=>load(more.textContent==='Reintentar comentarios'?1:page+1);
  async function vote(c,v,b){b.disabled=true;try{const[s]=await req(`${cfg.api}/${c.id}/vote`,{vote:v});if(s!==200)throw Object.assign(Error('vote'),{status:s});msg.textContent='';await load();}catch(e){msg.textContent=e.status===401?'Inicia sesión para valorar.':'No se pudo guardar el voto.';}finally{b.disabled=false;}}
  function replyBox(c,onClose){const f=el('form','td-replybox'),av=el('span','td-av',((me&&me.name||'?').trim()[0]||'?').toUpperCase()),wrap=el('div','td-main'),who=el('div','td-rb-who');who.append(document.createTextNode('Responder a '),el('b','','@'+c.name));const area=el('textarea','td-write-input td-rb-input');area.rows=1;area.maxLength=cfg.max||2000;area.placeholder='Responde a '+c.name+'…';area.required=true;const foot=el('div','td-rb-foot'),cancel=button('Cancelar','td-act'),send=button('Responder','td-send sm'),st=el('p','td-rb-status');st.setAttribute('role','status');send.type='submit';const grow=()=>{area.style.height='auto';area.style.height=Math.min(150,area.scrollHeight)+'px';};area.addEventListener('input',grow);cancel.onclick=()=>{f.remove();onClose&&onClose();};f.onsubmit=async e=>{e.preventDefault();if(send.disabled)return;send.disabled=true;st.textContent='Publicando…';try{const[s,d]=await req(cfg.api,{title:cfg.title,episode:cfg.episode||0,pagePath:location.pathname,body:area.value,parent:c.parent||c.id});if(s!==201)throw Object.assign(Error('x'),{status:s,code:d&&d.error});f.remove();msg.textContent='Respuesta publicada.';await load(page);}catch(err){st.textContent=err.status===401?'Inicia sesión para responder.':err.code==='long'?'Tu respuesta supera el máximo.':'No se pudo publicar. Tu texto se conserva.';send.disabled=false;}};foot.append(cancel,send);wrap.append(who,area,foot,st);f.append(av,wrap);return f;}
  function author(c){const row=el('div','td-by'),a=el('a','td-user',c.name);a.href=safeUrl(c.profile)||`/member/${c.memberId}`;if(/^#[0-9a-f]{6}$/i.test(c.nameColor||''))a.style.setProperty('--td-author-color',c.nameColor);row.append(a);if(c.rating!=null){const sc=Number(c.rating);if(Number.isFinite(sc)){const rate=el('span','td-rate');rate.append(el('b','','★ '),document.createTextNode(Number.isInteger(sc)?String(sc):sc.toFixed(1)));rate.title='Nota de '+c.name+' en esta ficha';rate.setAttribute('aria-label','Nota '+sc+' de 10');row.append(rate);}}if(c.achievement){const award=el('small','td-achievement',c.achievement);row.append(award);}if(c.badge){const badge=el('span','td-verified','✓');badge.title=`${c.badge} verificado`;badge.setAttribute('aria-label',badge.title);row.append(badge);}const time=el('time','td-date');const d=new Date(c.at);if(!Number.isNaN(+d)){time.dateTime=c.at;time.textContent=d.toLocaleDateString(document.documentElement.lang||'es');time.title=d.toLocaleString();}row.append(time);if(c.editedAt){const edited=el('span','td-edited','Editado');const when=new Date(c.editedAt);if(!Number.isNaN(+when))edited.title='Editado el '+when.toLocaleString();row.append(edited);}return row;}
  function card(c,reply=false){const box=el('article',reply?'td-reply':'td-card');box.id='td-comment-'+c.id;const av=el('a','td-av',(c.name.trim()[0]||'?').toUpperCase());av.href=safeUrl(c.profile)||`/member/${c.memberId}`;av.title=c.name;av.tabIndex=-1;if(c.avatarUrl){const ini=av.textContent;av.textContent='';const im=document.createElement('img');im.src=safeUrl(c.avatarUrl)||c.avatarUrl;im.alt='';im.loading='lazy';im.onerror=()=>{im.remove();av.textContent=ini;};av.append(im);}if(/^#[0-9a-f]{6}$/i.test(c.nameColor||''))av.style.setProperty('--td-author-color',c.nameColor);const body=el('p','td-body');richText(body,c.body,c.mentions);const actions=el('div','td-actions');if(me&&!c.mine){const thumb=k=>{const s=document.createElementNS('http://www.w3.org/2000/svg','svg');s.setAttribute('viewBox','0 0 24 24');s.setAttribute('aria-hidden','true');const p=document.createElementNS(s.namespaceURI,'path');p.setAttribute('d',k==='up'?'M7 11v9H4a1 1 0 0 1-1-1v-7a1 1 0 0 1 1-1h3Zm3 9h6.6a2 2 0 0 0 2-1.6l1.3-6A2 2 0 0 0 18 10h-4V6a2 2 0 0 0-2-2l-2 7v9Z':'M17 13V4h3a1 1 0 0 1 1 1v7a1 1 0 0 1-1 1h-3Zm-3-9H7.4a2 2 0 0 0-2 1.6l-1.3 6A2 2 0 0 0 6 14h4v4a2 2 0 0 0 2 2l2-7V4Z');s.append(p);return s;};const up=button('','td-vote'),down=button('','td-vote'),replyBtn=button('','td-act'),report=button('','td-act');up.append(thumb('up'),el('span','td-n',String(c.likes)));down.append(thumb('down'),el('span','td-n',String(c.dislikes)));replyBtn.append(ico('M4 6h16v9H9l-5 4V6Z'),el('span','td-lb','Responder'));report.append(document.createTextNode('⚠️'));report.classList.add('td-report');report.title='Reportar';report.setAttribute('aria-label','Reportar');up.setAttribute('aria-label','Me gusta');down.setAttribute('aria-label','No me gusta');up.setAttribute('aria-pressed',String(c.vote==='like'));down.setAttribute('aria-pressed',String(c.vote==='dislike'));up.onclick=()=>vote(c,'like',up);down.onclick=()=>vote(c,'dislike',down);replyBtn.onclick=()=>{const open=box.querySelector('.td-replybox');if(open){const o=open.querySelector('textarea');if(o)o.focus();return;}const rb=replyBox(c,()=>replyBtn.focus({preventScroll:true}));main.append(rb);const ta=rb.querySelector('textarea');if(ta)ta.focus();};report.onclick=()=>reportDialog(c,report);actions.append(up,down,replyBtn,report);}else actions.append(el('span','td-score',`👍 ${c.likes}   👎 ${c.dislikes}`));if(me&&c.mine&&c.revision){const edit=button('Editar','td-act td-edit-button');edit.setAttribute('aria-label','Editar tu comentario');edit.onclick=()=>{const active=root.querySelector('.td-edit-form');if(active){active.querySelector('textarea')?.focus();msg.textContent='Termina o cancela la edición que tienes abierta.';return;}msg.textContent='';body.hidden=actions.hidden=true;const editor=form(c,out=>{editor.remove();if(!out){body.hidden=actions.hidden=false;edit.focus({preventScroll:true});}else if(out.pending){box.remove();msg.textContent='Tu comentario editado está pendiente de revisión.';refreshQueued=true;}else{const replacement=card({...out.item,replies:c.replies||[]},reply);box.replaceWith(replacement);replacement.querySelector('.td-edit-button')?.focus({preventScroll:true});msg.textContent='Comentario actualizado.';}if(refreshQueued&&!root.querySelector('.td-edit-form')){refreshQueued=false;load(1);}});main.insertBefore(editor,body);editor.querySelector('textarea').focus();};actions.append(edit);const del=button('','td-act td-del');del.append(ico('M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13'));del.title='Eliminar';del.setAttribute('aria-label','Eliminar tu comentario');del.onclick=async()=>{if(!confirm('¿Eliminar este comentario?'))return;del.disabled=true;const r=await req(`${cfg.api}/${c.id}/delete`,{});if(r[0]!==200){msg.textContent='No se pudo eliminar.';del.disabled=false;return;}box.remove();msg.textContent='Comentario eliminado.';await load(page);};actions.append(del);}const context=el('div','td-message-context');if(c.episodeId>0&&safeUrl(c.contextUrl)){const destination=el('a','td-context-link',c.contextName||'Ir al comentario del capítulo');destination.href=safeUrl(c.contextUrl);context.append(destination);}if(me&&c.mine&&c.revision&&!c.episodeId&&Number(cfg.episode)>0){const bind=button('Vincular a este capítulo','td-link td-link-episode');bind.onclick=()=>{const prompt=el('span','td-context-confirm'),yes=button('Confirmar','td-link'),no=button('Cancelar','td-link');prompt.append(document.createTextNode('¿Este comentario pertenece a '+(cfg.episodeLabel||'este capítulo')+'? '),yes,no);context.replaceChildren(prompt);no.onclick=()=>context.replaceChildren(bind);yes.onclick=async()=>{yes.disabled=no.disabled=true;try{const[s,d]=await req(`${cfg.api}/${c.id}/episode`,{episode:Number(cfg.episode),revision:c.revision});if(s!==200)throw Error('context');msg.textContent='Comentario vinculado al capítulo. Su enlace en tu actividad ya está corregido.';await load(1);}catch{msg.textContent='No se pudo vincular. Recarga el hilo e inténtalo de nuevo.';context.replaceChildren(bind);}};};context.append(bind);}const main=el('div','td-main');main.append(author(c),context,body,actions);box.append(av,main);for(const r of c.replies||[])box.append(card(r,true));return box;}
  function reportDialog(c,restore){const dialog=el('dialog','td-report-dialog'),head=el('div','td-dialog-head'),close=button('×','td-dialog-close'),f=el('form'),label=el('label','','Motivo del reporte'),reason=el('select'),detailsLabel=el('label','','Detalles (opcional)'),details=el('textarea'),status=el('p','td-msg'),send=el('button','btn btn-primary','Enviar reporte');closeIcon(close);dismissOnBackdrop(dialog);close.setAttribute('aria-label','Cerrar reporte');head.append(el('h2','','Reportar comentario'),close);reason.name='reason';reason.required=true;for(const[v,t]of [['','Selecciona un motivo'],['spoiler','Spoiler sin marcar'],['spam','Spam o publicidad'],['flood','Flood o mensajes repetidos'],['troll','Provocación o troleo'],['insults','Insultos'],['harassment','Acoso'],['other','Otro motivo']]){const o=el('option','',t);o.value=v;reason.append(o);}label.append(reason);details.name='details';details.maxLength=160;details.rows=3;detailsLabel.append(details);send.type='submit';status.setAttribute('role','status');f.append(label,detailsLabel,status,send);dialog.append(head,el('p','td-report-context','Comentario de '+c.name),f);dialog.setAttribute('aria-label','Reportar comentario');document.body.append(dialog);close.onclick=()=>dialog.close();dialog.onclose=()=>{dialog.remove();restore.focus({preventScroll:true});};f.onsubmit=async e=>{e.preventDefault();if(!reason.value)return;send.disabled=true;status.textContent='Enviando…';try{const[s,d]=await req(`${cfg.api}/${c.id}/report`,{reason:reason.value,details:details.value});if(s!==200)throw Object.assign(Error('report'),{status:s});restore.textContent=d.already?'Ya reportado':'Reportado';msg.textContent='Reporte enviado al equipo de moderación.';dialog.close();}catch(e){status.textContent=e.status===401?'Inicia sesión para reportar.':'No se pudo enviar el reporte. Inténtalo de nuevo.';}finally{send.disabled=false;}};dialog.showModal();}
  function form(editing=null,onDone=null){const f=el('form','td-form'+(editing?' td-edit-form':'')),layout=el('div','td-write-layout'),write=el('div','td-write-box'),area=el('textarea','td-write-input'),help=el('aside','td-write-help'),label=el('label','td-sr','Escribe una reseña o comentario'),suggestions=el('div','td-suggestions'),foot=el('div','td-form-foot'),counter=el('span','td-counter'),send=el('button','td-send',editing?'Guardar':'Publicar');area.id='td-write-'+cfg.title+(editing?'-edit-'+editing.id:'');area.name='body';area.value=editing?.body||'';area.maxLength=cfg.max||2000;area.required=true;area.rows=1;area.style.height='26px';area.placeholder=editing?'Edita tu comentario…':'Escribe una reseña o comentario…';label.htmlFor=area.id;suggestions.id=area.id+'-mentions';suggestions.setAttribute('role','listbox');suggestions.setAttribute('aria-label','Usuarios para citar');suggestions.hidden=true;area.setAttribute('aria-controls',suggestions.id);area.setAttribute('aria-autocomplete','list');area.setAttribute('aria-expanded','false');write.append(label,area,suggestions);area.addEventListener('input',()=>{area.style.height='auto';area.style.height=Math.min(180,area.scrollHeight)+'px';});layout.append(write);const insert=button('Spoiler','td-act td-insert-spoiler');const guide=el('details','td-guide'),gsum=el('summary','','Guía de Formato & Spoilers'),gbox=el('div');gbox.append(el('p','','Marca Spoiler para ocultar todo el texto hasta que se abra. Cita a alguien con @.'),el('code','','[spoiler]texto[/spoiler]'));guide.append(gsum,gbox);send.type='submit';send.textContent='';send.append(ico('M3 11l18-8-8 18-2-8-8-2Z'),document.createTextNode(editing?'Guardar':'Publicar'));foot.append(insert,counter);if(editing){const cancel=button('Cancelar','btn btn-soft');cancel.onclick=()=>onDone?.(null);foot.append(cancel);}foot.append(guide,send);const editStatus=el('p','td-msg td-edit-status');editStatus.setAttribute('role','status');if(editing)f.append(layout,editStatus,foot);else f.append(layout,foot);
    let timer=0,revision=0,controller=null,options=[],active=-1,range=null;
    const hide=()=>{suggestions.hidden=true;area.setAttribute('aria-expanded','false');area.removeAttribute('aria-activedescendant');options=[];active=-1;};
    const updateCount=()=>counter.textContent=area.value.length+'/'+area.maxLength;updateCount();
    insert.onclick=()=>{const start=area.selectionStart,end=area.selectionEnd,selected=area.value.slice(start,end)||'Tu texto';area.setRangeText('[spoiler]'+selected+'[/spoiler]',start,end,'select');area.focus();updateCount();hide();};
    function choose(i){if(!options[i]||!range)return;area.setRangeText(options[i].token+' ',range.start,range.end,'end');area.focus();hide();updateCount();}
    function highlight(){[...suggestions.children].forEach((b,i)=>b.setAttribute('aria-selected',String(i===active)));if(active>=0)area.setAttribute('aria-activedescendant',suggestions.children[active].id);}
    area.addEventListener('input',()=>{updateCount();clearTimeout(timer);controller?.abort();const rev=++revision;const prefix=area.value.slice(0,area.selectionStart),m=/(?:^|[\s(])@([\p{L}\p{N}_.-]{1,60})$/u.exec(prefix);hide();if(!m)return;range={start:area.selectionStart-m[1].length-1,end:area.selectionStart};timer=setTimeout(async()=>{controller=new AbortController();try{const u=new URL(cfg.api+'/mentions',location.href);u.searchParams.set('q',m[1]);const r=await fetch(u,{credentials:'same-origin',cache:'no-store',signal:controller.signal,headers:{Accept:'application/json'}}),d=await r.json();if(!r.ok||rev!==revision||!area.isConnected||document.activeElement!==area)return;options=d.users||[];suggestions.replaceChildren();options.forEach((user,i)=>{const b=button('','td-suggestion');b.id=suggestions.id+'-'+i;b.setAttribute('role','option');b.append(el('strong','',user.name),el('small','',user.token));b.onmousedown=e=>e.preventDefault();b.onclick=()=>choose(i);suggestions.append(b);});if(options.length){suggestions.hidden=false;area.setAttribute('aria-expanded','true');active=0;highlight();}}catch(e){if(e.name!=='AbortError')hide();}},200);});
    area.addEventListener('keydown',e=>{if(suggestions.hidden)return;if(['ArrowDown','ArrowUp','Enter','Escape'].includes(e.key)){e.preventDefault();if(e.key==='Escape')hide();else if(e.key==='Enter')choose(active);else{active=(active+(e.key==='ArrowDown'?1:-1)+options.length)%options.length;highlight();}}});area.addEventListener('blur',()=>{revision++;controller?.abort();hide();});
    f.onsubmit=async e=>{e.preventDefault();if(send.disabled)return;send.disabled=true;if(editing)f.querySelectorAll('button,textarea').forEach(n=>n.disabled=true);const feedback=editing?editStatus:msg;feedback.textContent=editing?'Guardando cambios…':'Publicando…';hide();try{const[s,d]=await req(editing?`${cfg.api}/${editing.id}/edit`:cfg.api,{title:cfg.title,episode:cfg.episode||0,pagePath:location.pathname,body:area.value,...(editing?{revision:editing.revision}:{})});if(s!==(editing?200:201))throw Object.assign(Error('publish'),{status:s,code:d.error});if(editing){onDone?.(d);return;}area.value='';updateCount();msg.textContent=d.pending?'Tu comentario está pendiente de revisión.':'Comentario publicado.';await load();}catch(e){if(editing&&e.status===409)refreshQueued=true;feedback.textContent=e.status===401?'Inicia sesión para comentar.':e.code==='context'?'No se pudo identificar el capítulo. Recarga la página; tu texto se conserva aquí.':e.code==='long'?'Tu comentario supera el máximo permitido.':e.status===409?'El comentario cambió en otra pestaña. Tu texto se conserva; copia lo que necesites y vuelve a abrir el editor.':e.status===404?'Este comentario ya no está disponible para editar.':e.status===422?'Escribe un comentario de al menos 2 caracteres.':editing?'No se pudo guardar. Tu texto se conserva para reintentar.':'No se pudo publicar. Tu texto se conserva para reintentar.';}finally{send.disabled=false;if(editing)f.querySelectorAll('button,textarea').forEach(n=>n.disabled=false);}};
    return f;
  }
  window.addEventListener('hashchange',()=>{if(!root.isConnected)return;const match=/^#td-comment-(\d+)$/.exec(location.hash);if(!match)return;focus=Number(match[1]);focusDone=false;load(1);});
  await load();
}

```

## Script externo `https://ultrapelishd.com/content/cache/assets/plugin/comments/comments.js?v=1795011868` (200 · 9816c)
```js
/* Comments box. Loaded only when the visitor scrolls near #mm-comments (see plugin.php).
 * Everything is built with textContent: what members write is never parsed as HTML.
 * Buttons and the heading carry the theme's own classes (.btn .btn-primary .btn-soft .h2); comments.css only
 * adds the layout, from the theme's tokens. */
const node = (tag, cls, text) => {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (text != null) n.textContent = text;
  return n;
};

export default async function mount(el, cfg) {
  const t = cfg.t;
  let me = null, csrf = null, page = 1, total = 0, path = location.pathname;
  let body, list, more, count, msg;

  await new Promise(done => {
    const l = node('link');
    l.rel = 'stylesheet';
    l.href = cfg.css;
    l.onload = l.onerror = done;
    document.head.append(l);
  });

  const rel = window.Intl && Intl.RelativeTimeFormat ? new Intl.RelativeTimeFormat(document.documentElement.lang || undefined, { numeric: 'always', style: 'short' }) : null;
  const ago = iso => {
    const s = (Date.now() - Date.parse(iso)) / 1000;
    if (!rel || !(s > 45)) return t.now;
    for (const [unit, size] of [['year', 31536000], ['month', 2592000], ['day', 86400], ['hour', 3600], ['minute', 60]]) {
      if (s >= size) return rel.format(-Math.floor(s / size), unit);
    }
    return t.now;
  };

  const say = (text, bad) => {
    msg.textContent = text || '';
    msg.hidden = !text;
    msg.classList.toggle('bad', !!bad);
  };
  const setTotal = n => {
    total = Math.max(0, n);
    count.textContent = total ? String(total) : '';
  };
  const thread = () => ({ title: +el.dataset.title || 0, episode: +el.dataset.episode || 0 });

  const call = async (url, data, again = true) => {
    const r = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': csrf || '' }, body: JSON.stringify(data || {}) });
    // The token cookie was lost (cleared, expired): ask for a new one and send it once more
    if (r.status === 419 && again) {
      const fresh = await get(1);
      if (fresh && fresh.me) return call(url, data, false);
    }
    let out = null;
    try { out = await r.json(); } catch (e) {}
    return { status: r.status, out: out || {} };
  };
  const get = async p => {
    const { title, episode } = thread();
    try {
      const r = await fetch(`${cfg.api}?title=${title}&episode=${episode}&page=${p}`);
      if (!r.ok) return null;
      const d = await r.json();
      me = d.me;
      csrf = d.csrf;
      return d;
    } catch (e) {
      return null;
    }
  };

  const fail = r => {
    if (r.status === 401) load(true);
    const key = { 401: 'err_auth', 404: 'err_gone', 429: 'err_slow' }[r.status] || { empty: 'err_empty', long: 'err_long', repeat: 'err_repeat' }[r.out.error] || 'err_any';
    say(t[key], true);
  };

  // ---- one comment ---------------------------------------------------------------------------------------
  const item = c => {
    const li = node('li', 'mmc-c' + (c.pending ? ' is-pending' : ''));
    li.dataset.id = c.id;
    const head = node('div', 'mmc-hd');
    head.append(node('span', 'mmc-av', (c.name.trim()[0] || '?').toUpperCase()), node('b', 'mmc-u', c.name));
    if (c.mine) head.append(node('span', 'mmc-tag', t.you));
    const time = node('time', 'mmc-t', ago(c.at));
    time.dateTime = c.at;
    time.title = new Date(c.at).toLocaleString();
    head.append(time);
    if (c.pending) head.append(node('span', 'mmc-tag wait', t.pending));
    const acts = node('div', 'mmc-o');
    const act = (label, fn) => {
      const b = node('button', 'mmc-x', label);
      b.type = 'button';
      b.onclick = () => fn(b);
      acts.append(b);
    };
    if (me && !c.pending) {
      act(t.reply, () => replyTo(li, c.parent || c.id));
    }
    if (c.mine) {
      act(t.delete, async b => {
        if (!confirm(t.confirm_delete)) return;
        b.disabled = true;
        const r = await call(`${cfg.api}/${c.id}/delete`);
        if (r.status !== 200) return fail(r), void (b.disabled = false);
        say('');
        load(true);
      });
    } else if (me) {
      act(t.report, async b => {
        b.disabled = true;
        const r = await call(`${cfg.api}/${c.id}/report`);
        if (r.status !== 200) return fail(r), void (b.disabled = false);
        b.replaceWith(node('span', 'mmc-x done', t.reported));
      });
    }
    li.append(head, node('p', 'mmc-p', c.body), acts);
    if (!c.parent) li.append(node('ol', 'mmc-l sub'));
    return li;
  };

  // ---- the form (new comment, or a reply under a comment) ----------------------------------------------------
  const form = parent => {
    const f = node('form', 'mmc-f');
    const area = node('textarea', 'mmc-in');
    area.rows = parent ? 2 : 3;
    area.maxLength = cfg.max;
    area.required = true;
    area.placeholder = parent ? t.placeholder_reply : t.placeholder;
    area.setAttribute('aria-label', area.placeholder);
    const trap = node('input', 'mmc-hp');
    trap.name = 'website';
    trap.tabIndex = -1;
    trap.autocomplete = 'off';
    trap.setAttribute('aria-hidden', 'true');
    const row = node('div', 'mmc-r');
    const left = node('span', 'mmc-n');
    const send = node('button', 'btn btn-primary mmc-btn', parent ? t.reply : t.send);
    area.oninput = () => {
      const n = cfg.max - area.value.length;
      left.textContent = n <= 100 ? String(n) : '';
    };
    if (parent) {
      const cancel = node('button', 'btn btn-soft mmc-btn alt', t.cancel);
      cancel.type = 'button';
      cancel.onclick = () => f.remove();
      row.append(left, cancel, send);
    } else {
      row.append(left, send);
    }
    f.append(area, trap, row);
    f.onsubmit = async e => {
      e.preventDefault();
      if (send.disabled) return;
      const text = area.value.trim();
      if (text.length < 2) return say(t.err_empty, true);
      send.disabled = true;
      const r = await call(cfg.api, { ...thread(), parent: parent || 0, body: text, website: trap.value });
      send.disabled = false;
      if (r.status !== 201) return fail(r);
      const c = r.out.comment;
      say(r.out.pending ? t.held : '');
      if (c) {
        const into = parent ? list.querySelector(`.mmc-c[data-id="${parent}"] > .mmc-l`) : list;
        if (into) into[parent ? 'append' : 'prepend'](item(c));
        if (!c.pending) setTotal(total + 1);
        const none = body.querySelector('.mmc-e');
        if (none) none.remove();
      }
      if (parent) f.remove();
      else area.value = '', left.textContent = '';
    };
    return f;
  };
  const replyTo = (li, parent) => {
    const top = list.querySelector(`.mmc-c[data-id="${parent}"]`) || li;
    let f = top.querySelector(':scope > .mmc-f');
    if (!f) top.append(f = form(parent));
    f.querySelector('textarea').focus();
  };

  // ---- the box -----------------------------------------------------------------------------------------------
  const build = () => {
    const h = el.querySelector('.mmc-h') || el.appendChild(node('h2', 'h2 mmc-h', ''));
    count = h.querySelector('small') || h.appendChild(node('small'));
    const old = el.querySelector('.mmc-b');
    if (old) old.remove();
    body = el.appendChild(node('div', 'mmc-b'));
    msg = node('p', 'mmc-msg');
    msg.setAttribute('role', 'status');
    msg.hidden = true;
    list = node('ol', 'mmc-l');
    more = node('button', 'btn btn-soft mmc-btn alt mmc-more', t.more);
    more.type = 'button';
    more.hidden = true;
    more.onclick = async () => {
      more.disabled = true;
      await load(false, page + 1);
      more.disabled = false;
    };
  };
  const draw = (items, reset) => {
    if (reset) {
      list.textContent = '';
      body.textContent = '';
      if (me) {
        body.append(form(0));
      } else {
        const g = node('div', 'mmc-g');
        const a = node('a', 'btn btn-soft mmc-btn alt', t.sign_in);
        a.href = cfg.login + '?next=' + encodeURIComponent(location.pathname);
        a.rel = 'nofollow';
        g.append(node('p', '', t.guest), a);
        body.append(g);
      }
      body.append(msg, list, more);
    }
    for (const c of items) {
      const into = c.parent ? list.querySelector(`.mmc-c[data-id="${c.parent}"] > .mmc-l`) : list;
      if (into && !list.querySelector(`.mmc-c[data-id="${c.id}"]`)) into.append(item(c));
    }
    const none = body.querySelector('.mmc-e');
    if (none) none.remove();
    if (!list.children.length) list.before(node('p', 'mmc-e', t.empty));
  };
  const load = async (reset, p = 1) => {
    const d = await get(p);
    if (!d) return;
    page = p;
    setTotal(d.total);
    draw(d.comments, reset);
    more.hidden = !d.more;
    el.style.minHeight = '';
  };

  build();
  await load(true);

  // ---- next episode without a page load (the theme swaps #ep-page and pushes the new address) -------------------
  const moved = () => setTimeout(async () => {
    if (location.pathname === path) return;
    path = location.pathname;
    const live = document.getElementById('mm-comments');
    if (live && live !== el) {
      // A theme with its own slot inside the swapped area: the box is a new element
      el = live;
    } else {
      let next = null;
      try {
        const html = await (await fetch(location.href)).text();
        next = new DOMParser().parseFromString(html, 'text/html').getElementById('mm-comments');
      } catch (e) {}
      el.hidden = !next;
      if (!next) return;
      el.dataset.title = next.dataset.title;
      el.dataset.episode = next.dataset.episode;
    }
    build();
    load(true);
  }, 60);
  const swap = document.getElementById('ep-page');
  if (swap) new MutationObserver(moved).observe(swap, { childList: true });
  addEventListener('popstate', moved);
}

```

## Script externo `https://ultrapelishd.com/content/cache/assets/plugin/title-ratings/ratings.js?v=1794223335` (200 · 7518c)
```js
const STAR='M12 2l3.09 6.26 6.91 1-5 4.88 1.18 6.88L12 17.77l-6.18 3.25L7 14.14l-5-4.88 6.91-1z';
const el=(tag,cls,text)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text!=null)n.textContent=text;return n;};
const scoreText=n=>Number(n).toLocaleString('es-ES',{maximumFractionDigits:1})+' / 10';
const short=n=>Number(n).toLocaleString('es-ES',{maximumFractionDigits:1});
const starIcon=()=>{const s=document.createElementNS('http://www.w3.org/2000/svg','svg');s.setAttribute('viewBox','0 0 24 24');s.setAttribute('aria-hidden','true');const p=document.createElementNS(s.namespaceURI,'path');p.setAttribute('d',STAR);s.append(p);return s;};
export default function mount(cfg){
 const key=Number(cfg.title)+':'+Number(cfg.episode||0);if(document.querySelector('[data-title-rating="'+key+'"]'))return;
 const root=el('section','tr-widget'),stars=el('div','tr-stars'),meta=el('div','tr-meta'),votes=el('span','tr-votes'),avgLabel=el('span','tr-avg'),mineLabel=el('span','tr-label'),status=el('p','tr-status'),tooltip=el('div','tr-tooltip'),preview=el('strong'),community=el('span');
 root.dataset.titleRating=key;root.setAttribute('aria-label',cfg.episode?'Valoración de este capítulo':'Valoración de usuarios');stars.setAttribute('role','group');stars.setAttribute('aria-label','Valora de 0 a 10, con medias estrellas');tooltip.id='tr-tip-'+key.replace(':','-');tooltip.setAttribute('role','tooltip');tooltip.hidden=true;tooltip.append(preview,community);status.setAttribute('role','status');status.setAttribute('aria-live','polite');meta.append(votes,avgLabel,mineLabel);const kicker=el('p','tr-kicker','¿Qué nota le das?');root.append(kicker,stars,meta,status,tooltip);
 if(!document.querySelector('link[data-title-rating-css]')){const css=el('link');css.rel='stylesheet';css.href=cfg.css;css.dataset.titleRatingCss='1';document.head.append(css);}
 const scope=document.querySelector('#main')||document.querySelector('main')||document.body;
 const place=()=>{const current=scope.querySelector('[data-title-rating]');if(current&&current!==root)return;const player=scope.querySelector('[data-player],.player,#player,#watch');if(!player)return;let bar=player.querySelector('.pl-bar')||scope.querySelector('.pl-bar');if(!bar){bar=el('div','pl-bar');player.append(bar);}bar.classList.add('uph-rated-bar');let options=bar.querySelector(':scope > .uph-player-options');if(!options){options=el('div','uph-player-options');bar.prepend(options);}for(const child of [...bar.children])if(child!==options&&child!==root&&!child.matches('[data-title-actions]'))options.append(child);if(root.parentElement!==bar)bar.append(root);};
 place();if(!root.isConnected){const target=scope.querySelector('.tp-in')||scope;target.append(root);}
 const playerHost=root.closest('[data-player],.player,#player,#watch')||root.parentElement;let timer;const observer=new MutationObserver(()=>{clearTimeout(timer);timer=setTimeout(()=>{if(playerHost.isConnected)place();else observer.disconnect();},30);});observer.observe(scope,{childList:true,subtree:true});
 let csrf='',mine=null,average=0,total=0,busy=false,loaded=false;
 const stateUrl=new URL(cfg.api,location.href);stateUrl.searchParams.set('title',cfg.title);stateUrl.searchParams.set('episode',cfg.episode||0);
 const fill=score=>stars.querySelectorAll('.tr-star-fg').forEach((path,i)=>{path.style.clipPath=`inset(0 ${100-Math.max(0,Math.min(1,score-i))*100}% 0 0)`;});
 const describe=()=>{votes.textContent=total+' '+(total===1?'voto':'votos');avgLabel.textContent='';if(total){avgLabel.hidden=false;avgLabel.append(starIcon(),el('b','',short(average)),el('i','','/10'));avgLabel.setAttribute('aria-label','Nota media de la comunidad: '+scoreText(average));avgLabel.title='Nota media de la comunidad: '+scoreText(average);}else{avgLabel.hidden=false;avgLabel.textContent='Sin votos';avgLabel.removeAttribute('aria-label');avgLabel.title='La comunidad aún no ha votado';}mineLabel.hidden=mine===null;if(mine!==null)mineLabel.textContent='Tu voto: '+scoreText(mine);community.textContent=total?'Media de la comunidad: '+scoreText(average):'La comunidad aún no ha votado';stars.title=(total?'Media: '+scoreText(average):'Sin votos')+' · '+(mine===null?'Todavía no has votado':'Tu voto: '+scoreText(mine));fill(mine??average);stars.querySelectorAll('button').forEach((b,i)=>{b.setAttribute('aria-pressed',String(mine!==null&&mine>i&&mine<=i+1));});};
 const show=score=>{fill(score);preview.textContent='Valorar con '+scoreText(score);tooltip.hidden=false;};
 const hide=()=>{tooltip.hidden=true;fill(mine??average);};
 const accept=d=>{csrf=d.csrf||'';mine=d.mine==null?null:Number(d.mine);average=Number(d.average)||0;total=Number(d.votes)||0;loaded=true;describe();};
 const load=async()=>{const response=await fetch(stateUrl,{credentials:'same-origin',cache:'no-store',headers:{Accept:'application/json'}});if(!response.ok)throw Error('load');accept(await response.json());};
 const save=async score=>{if(busy)return;busy=true;root.setAttribute('aria-busy','true');status.textContent='';try{if(!loaded)await load();if(!csrf){location.href=cfg.login+'?next='+encodeURIComponent(location.pathname+location.search);return;}
 const body={title:Number(cfg.title),episode:Number(cfg.episode||0),score,utcOffset:-new Date().getTimezoneOffset()};const send=()=>fetch(cfg.api,{method:'POST',credentials:'same-origin',cache:'no-store',headers:{'Content-Type':'application/json','X-CSRF-Token':csrf},body:JSON.stringify(body)});
 let response=await send();if(response.status===419){await load();response=await send();}if(response.status===401){location.href=cfg.login+'?next='+encodeURIComponent(location.pathname+location.search);return;}if(!response.ok)throw Error('save');accept(await response.json());hide();status.textContent='Voto guardado';window.dispatchEvent(new CustomEvent('mpd:diary-changed',{detail:{title:cfg.title,episode:cfg.episode||0}}));
 }catch{hide();status.textContent='No se pudo guardar. Vuelve a intentarlo.';}finally{busy=false;root.removeAttribute('aria-busy');}};
 for(let i=0;i<10;i++){const button=el('button','tr-star');button.type='button';button.dataset.index=String(i);button.setAttribute('aria-label',`Valorar ${i+0.5} o ${i+1} sobre 10`);button.setAttribute('aria-describedby',tooltip.id);button.title=`${i+0.5} o ${i+1} / 10 · Flechas: medias notas · Inicio: 0`;
 const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('aria-hidden','true');for(const kind of ['bg','fg']){const path=document.createElementNS(svg.namespaceURI,'path');path.setAttribute('d',STAR);path.setAttribute('class','tr-star-'+kind);svg.append(path);}button.append(svg);
 const value=e=>{const rect=button.getBoundingClientRect();return i+(e.clientX<rect.left+rect.width/2?0.5:1);};
 button.addEventListener('pointermove',e=>{if(!busy)show(value(e));});button.addEventListener('pointerleave',hide);button.addEventListener('focus',()=>show(i+1));button.addEventListener('blur',hide);button.addEventListener('click',e=>save(e.detail===0?i+1:value(e)));button.addEventListener('keydown',e=>{const offsets={ArrowLeft:-0.5,ArrowDown:-0.5,ArrowRight:0.5,ArrowUp:0.5};if(e.key in offsets){e.preventDefault();save(Math.min(10,Math.max(0,(mine??0)+offsets[e.key])));}else if(e.key==='Home'||e.key==='End'){e.preventDefault();save(e.key==='Home'?0:10);}});stars.append(button);}
 describe();load().catch(()=>{status.textContent='No se pudieron cargar los votos. Puedes volver a votar para reintentar.';});
}

```

## Script externo `https://ultrapelishd.com/content/cache/assets/plugin/member-profile-dashboard/room-sync.js?v=1794007334` (200 · 808c)
```js
/** Announce only successful saves from the installed native Title Ratings widget. */
export default function start(){
  let previous='';
  const inspect=()=>{const status=document.querySelector('.tr-widget .tr-status')?.textContent||'';if(status===previous)return;previous=status;if(status!=='Valoración guardada.')return;
    window.dispatchEvent(new Event('mpd:rating-changed'));
    try{localStorage.setItem('mpd-room-updated',Date.now()+':'+Math.random());}catch{}
    try{const channel=new BroadcastChannel('mpd-room');channel.postMessage({type:'updated'});channel.close();}catch{}
  };
  const observer=new MutationObserver(inspect);observer.observe(document.body,{childList:true,subtree:true,characterData:true});inspect();window.addEventListener('pagehide',()=>observer.disconnect(),{once:true});
}

```

## Script externo `https://ultrapelishd.com/content/cache/assets/plugin/member-profile-dashboard/diary.js?v=1794819263` (200 · 31247c)
```js
import {createRating} from './rating-stars.js?v=2.2.0';
import {dismissOnBackdrop,closeIcon} from './modal-ui.js';
const el=(tag,cls='',text)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text!==undefined)n.textContent=text;return n};
const button=(label,cls='wdg-button')=>{const b=el('button',cls,label);b.type='button';return b};
const pad=n=>String(n).padStart(2,'0'),iso=d=>`${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}`,today=()=>iso(new Date()),asDate=s=>{const[y,m,d]=s.split('-').map(Number);return new Date(y,m-1,d||1,12);},monthOf=s=>s.slice(0,7);
const monthName=s=>new Intl.DateTimeFormat('es',{month:'long',year:'numeric'}).format(asDate(s+'-01'));
const longDate=s=>new Intl.DateTimeFormat('es',{weekday:'long',day:'numeric',month:'long',year:'numeric'}).format(asDate(s));
function css(){if(document.querySelector('[data-watch-diary-css]'))return;const l=el('link');l.rel='stylesheet';l.href=new URL('diary.css?v=2.7.0',import.meta.url).href;l.dataset.watchDiaryCss='1';document.head.append(l);}
function icon(name){const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('aria-hidden','true');const p=document.createElementNS(svg.namespaceURI,'path');p.setAttribute('d',({calendar:'M5 4h14a2 2 0 0 1 2 2v14H3V6a2 2 0 0 1 2-2ZM7 2v5M17 2v5M3 10h18',lock:'M6 10h12v11H6zM8 10V6a4 4 0 0 1 8 0v4',check:'m5 12 4 4L19 6',left:'m15 5-7 7 7 7',right:'m9 5 7 7-7 7',plus:'M12 5v14M5 12h14'})[name]||'M12 5v14M5 12h14');svg.append(p);return svg;}
function image(url,name,cls='wdg-poster'){const art=el('span',cls);if(url){const i=el('img');i.src=url;i.alt=name||'';i.loading='lazy';i.onerror=()=>{i.remove();art.classList.add('wdg-no-image');};art.append(i);}else art.classList.add('wdg-no-image');return art;}
function toast(text){window.dispatchEvent(new CustomEvent('ultra:toast',{detail:{text}}));}
function changed(entry){window.dispatchEvent(new CustomEvent('mpd:diary-changed',{detail:entry||{}}));}
function modal(title,restore=document.activeElement){
  css();const dialog=el('dialog','wdg-dialog'),head=el('header','wdg-modal-head'),h=el('h2','',title),x=button('','wdg-close'),body=el('div','wdg-modal-body');closeIcon(x);x.setAttribute('aria-label','Cerrar '+title.toLowerCase());head.append(h,x);dialog.setAttribute('aria-label',title);dialog.append(head,body);document.body.append(dialog);dismissOnBackdrop(dialog);x.onclick=()=>dialog.close();dialog.addEventListener('close',()=>{dialog.remove();if(restore?.isConnected)restore.focus({preventScroll:true});},{once:true});return {dialog,body,open:()=>dialog.showModal()};
}
class DiaryApi{
  constructor(base){this.base=base;this.csrf='';}
  async request(path='',query={},body,signal,retry=true){
    const u=new URL(this.base+path,location.href);for(const[k,v]of Object.entries(query))if(v!==null&&v!==undefined)u.searchParams.set(k,v);
    const r=await fetch(u,{method:body===undefined?'GET':'POST',credentials:'same-origin',cache:'no-store',signal,headers:{Accept:'application/json',...(body===undefined?{}:{'Content-Type':'application/json','X-CSRF-Token':this.csrf})},...(body===undefined?{}:{body:JSON.stringify(body)})});
    const data=await r.json().catch(()=>({}));if(r.status===419&&body!==undefined&&retry){await this.request('',{month:monthOf(today())});return this.request(path,query,body,signal,false);}if(!r.ok)throw Object.assign(new Error(data.error||'load'),{status:r.status,code:data.error});if(data.csrf)this.csrf=data.csrf;return data;
  }
  async prepare(){if(!this.csrf)await this.request('',{month:monthOf(today())});}
}
const errorText=e=>e.status===401?'Inicia sesión para utilizar tu diario.':e.status===419?'La sesión ha caducado. Recarga la página.':e.status===404?'Este título o visionado ya no está disponible.':e.code==='invalid_date'?'Elige una fecha válida, desde 1900 hasta hoy.':e.code==='diary_conflict'?'Este registro ya se guardó con otros datos. Cierra y revisa el diario antes de repetirlo.':e.code==='invalid_batch'?'Selecciona entre uno y 200 visionados.':e.code==='invalid_score'?'La nota debe estar entre 0 y 10, en pasos de 0,5.':'No se pudo guardar o cargar. Puedes reintentarlo.';

export function mountDiary(host,cfg){
  if(!host||host.dataset.watchDiaryMounted)return;host.dataset.watchDiaryMounted='1';host.className='wdg';host.id='watch-diary';css();
  const api=new DiaryApi(cfg.api),state={month:monthOf(today()),selected:today(),filter:'all',self:false,visibility:'public',data:null,categories:cfg.categories||['movie','series','anime','dorama'],next:null,monthSeq:0,daySeq:0};
  const head=el('header','wdg-head'),brand=el('div','wdg-brand'),heading=el('div'),stats=el('p','wdg-stats');brand.append(icon('calendar'));heading.append(el('h2','','Diario de visionado'),el('p','','Cada historia tiene su día. Guarda cuándo la viste.'));brand.append(heading);head.append(brand,stats);
  const toolbar=el('div','wdg-toolbar'),nav=el('div','wdg-nav'),prev=button('','wdg-arrow'),month=el('strong','wdg-month'),next=button('','wdg-arrow'),now=button('Hoy');prev.append(icon('left'));next.append(icon('right'));prev.setAttribute('aria-label','Mes anterior');next.setAttribute('aria-label','Mes siguiente');nav.append(prev,month,next,now);
  const filters=el('div','wdg-filters');filters.setAttribute('role','group');filters.setAttribute('aria-label','Filtrar diario');for(const[k,label]of [['all','Todo'],['movie','Películas'],['series','Series'],['anime','Anime'],['dorama','Doramas']]){const b=button(label,'wdg-filter');b.dataset.filter=k;b.setAttribute('aria-pressed',String(k==='all'));b.onclick=()=>{state.filter=k;filters.querySelectorAll('button').forEach(n=>n.setAttribute('aria-pressed',String(n===b)));loadMonth();};filters.append(b);}toolbar.append(nav,filters);
  const layout=el('div','wdg-layout'),calendar=el('div','wdg-calendar'),week=el('div','wdg-week'),grid=el('div','wdg-grid'),day=el('aside','wdg-day'),dayTitle=el('h3','wdg-day-title'),dayStatus=el('p','wdg-day-status'),items=el('div','wdg-day-items'),more=button('Ver más visionados','wdg-more'),dayAdd=button('Añadir a este día','wdg-day-add'),privacy=el('footer','wdg-privacy'),privacyLabel=el('span'),privacyButton=button('Privacidad ›','wdg-text'),notice=el('p','wdg-notice'),retry=button('Reintentar','wdg-retry');notice.setAttribute('role','status');dayStatus.setAttribute('role','status');items.tabIndex=0;items.setAttribute('role','region');items.setAttribute('aria-label','Visionados del día, lista desplazable');retry.hidden=more.hidden=true;
  for(const label of ['LUN','MAR','MIÉ','JUE','VIE','SÁB','DOM'])week.append(el('span','',label));calendar.append(week,grid);dayAdd.prepend(icon('plus'));privacyLabel.append(icon('lock'));privacy.append(privacyLabel,privacyButton);day.append(dayTitle,dayStatus,items,more,dayAdd,privacy);layout.append(calendar,day);host.append(head,toolbar,notice,retry,layout);
  let monthController,dayController,disposed=false;
  const fitDay=()=>{if(!host.isConnected)return;const stacked=day.getBoundingClientRect().top>=calendar.getBoundingClientRect().bottom-1;layout.style.setProperty('--wdg-day-height',(stacked?Math.min(460,Math.max(300,innerHeight*.55)):Math.max(270,calendar.getBoundingClientRect().height))+'px');};
  const calendarSize=new ResizeObserver(fitDay);calendarSize.observe(calendar);
  const hide=()=>{host.hidden=true;state.data=null;grid.replaceChildren();items.replaceChildren();stats.textContent='';};
  function controls(){for(const b of filters.children)b.hidden=b.dataset.filter!=='all'&&!state.categories.includes(b.dataset.filter);const owner=state.self&&!cfg.publicView;dayAdd.hidden=privacyButton.hidden=!owner;dayAdd.disabled=state.selected>today();privacyLabel.replaceChildren(icon('lock'),document.createTextNode(state.visibility==='public'?'Visible para todos':state.visibility==='friends'?'Visible para tus amigos':'Solo tú puedes ver tu diario'));}
  function paintCalendar(){
    month.textContent=monthName(state.month);filters.querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.filter===state.filter)));grid.replaceChildren();calendar.setAttribute('aria-label',monthName(state.month));const records=new Map((state.data?.days||[]).map(d=>[d.date,d]));const first=asDate(state.month+'-01'),offset=(first.getDay()+6)%7,start=new Date(first);start.setDate(1-offset);const weeks=Math.ceil((offset+new Date(first.getFullYear(),first.getMonth()+1,0).getDate())/7);
    for(let i=0;i<weeks*7;i++){
      const d=new Date(start);d.setDate(start.getDate()+i);const key=iso(d),record=records.get(key),cell=button('','wdg-cell');cell.dataset.date=key;cell.classList.toggle('wdg-other-month',monthOf(key)!==state.month);cell.classList.toggle('wdg-today',key===today());cell.setAttribute('aria-pressed',String(key===state.selected));cell.setAttribute('aria-label',longDate(key)+(record?' · Con visionados':''));cell.tabIndex=key===state.selected?0:-1;cell.append(el('span','wdg-date',String(d.getDate())));
      if(record){const art=el('span','wdg-cell-art');for(const p of record.posters||[]){const thumb=image(p.image,'','wdg-thumb');if(p.titleId)thumb.dataset.catalogTitleId=String(p.titleId);art.append(thumb);}cell.append(art);}
      cell.onclick=()=>selectDay(key);cell.onkeydown=e=>{const delta={ArrowLeft:-1,ArrowRight:1,ArrowUp:-7,ArrowDown:7,Home:-((d.getDay()+6)%7),End:6-((d.getDay()+6)%7)}[e.key];if(delta===undefined)return;e.preventDefault();const target=new Date(d);target.setDate(target.getDate()+delta);selectDay(iso(target),true);};grid.append(cell);
    }
    if(!grid.querySelector('[tabindex="0"]'))grid.querySelector('.wdg-cell:not(.wdg-other-month)')?.setAttribute('tabindex','0');
    const s=state.data?.stats||{movies:0,episodes:0,days:0};stats.textContent=`${s.movies} películas · ${s.episodes} episodios${s.completedSeries?' · '+s.completedSeries+(s.completedSeries===1?' serie finalizada':' series finalizadas'):''}`;controls();requestAnimationFrame(fitDay);
  }
  async function selectDay(date,focus=false){if(date<'1900-01-01'||date>'9999-12-31')return;state.selected=date;if(monthOf(date)!==state.month){state.month=monthOf(date);await loadMonth();}else{paintCalendar();await loadDay();}if(focus)grid.querySelector(`[data-date="${date}"]`)?.focus({preventScroll:true});}
  async function loadMonth(){
    monthController?.abort();dayController?.abort();const seq=++state.monthSeq;state.daySeq++;const c=monthController=new AbortController();notice.textContent='Cargando tu diario…';grid.replaceChildren();stats.textContent='';retry.hidden=true;more.hidden=true;items.replaceChildren();dayStatus.textContent='Cargando…';
    try{const data=await api.request('',{owner:cfg.owner,month:state.month,filter:state.filter},undefined,c.signal);if(seq!==state.monthSeq||!host.isConnected)return;if(!data.visible){hide();return;}host.hidden=false;state.data=data;state.categories=data.categories||state.categories;state.self=data.self;state.visibility=data.visibility;notice.textContent='';paintCalendar();await loadDay();}
    catch(e){if(e.name==='AbortError')return;if(!host.isConnected)return;notice.textContent=errorText(e);retry.hidden=false;grid.replaceChildren();items.replaceChildren();dayStatus.textContent='No se ha cargado el día.';dayAdd.hidden=privacyButton.hidden=true;}
  }
  async function loadDay(append=false){
    dayController?.abort();const seq=++state.daySeq,c=dayController=new AbortController();dayTitle.textContent=longDate(state.selected);dayStatus.textContent='Cargando…';more.disabled=true;if(!append){items.replaceChildren();items.scrollTop=0;state.next=null;}controls();
    try{const data=await api.request('/day',{owner:cfg.owner,date:state.selected,filter:state.filter,before:append?state.next:null},undefined,c.signal);if(seq!==state.daySeq||!host.isConnected)return;if(!data.visible){hide();return;}for(const entry of data.items||[])items.append(entryCard(entry,state.self&&!cfg.publicView,api));state.next=data.next||null;more.hidden=!state.next;more.textContent='Ver más visionados';dayStatus.textContent=items.children.length?'':'Todavía no hay visionados en este día.';}
    catch(e){if(e.name==='AbortError')return;dayStatus.textContent=errorText(e);more.hidden=false;more.textContent='Reintentar día';}
    finally{more.disabled=false;}
  }
  function move(delta){const d=asDate(state.month+'-01');d.setMonth(d.getMonth()+delta);if(d.getFullYear()<1900||d.getFullYear()>9999)return;state.month=monthOf(iso(d));state.selected=state.month+'-01';loadMonth();}
  prev.onclick=()=>move(-1);next.onclick=()=>move(1);now.onclick=()=>{state.month=monthOf(today());state.selected=today();loadMonth();};retry.onclick=()=>loadMonth();more.onclick=()=>loadDay(!!state.next);dayAdd.onclick=()=>openEntry(api,{date:state.selected,restore:dayAdd});privacyButton.onclick=()=>openPrivacy(api,state.visibility,privacyButton);
  const onChange=e=>{if(disposed||!host.isConnected)return;if(e.detail?.watchedOn){state.selected=e.detail.watchedOn;state.month=monthOf(state.selected);state.filter='all';}loadMonth();};window.addEventListener('mpd:diary-changed',onChange);const onRoomVisibility=e=>{if(Number(e.detail?.owner)!==Number(cfg.owner)||!host.isConnected)return;state.categories=e.detail.categories||[];if(state.filter!=='all'&&!state.categories.includes(state.filter))state.filter='all';controls();loadMonth();};window.addEventListener('mpd:room-visibility',onRoomVisibility);const onVisible=()=>{if(document.visibilityState==='visible'&&host.isConnected)loadMonth();};document.addEventListener('visibilitychange',onVisible);
  // Existing profile renders may replace this host. Abort stale work on the next update.
  const observer=new MutationObserver(()=>{if(!host.isConnected){disposed=true;monthController?.abort();dayController?.abort();window.removeEventListener('mpd:diary-changed',onChange);window.removeEventListener('mpd:room-visibility',onRoomVisibility);document.removeEventListener('visibilitychange',onVisible);calendarSize.disconnect();observer.disconnect();}});observer.observe(document.body,{childList:true,subtree:true});loadMonth();
}
function entryCard(entry,editable,api){
  const card=el('article','wdg-entry'),a=el(editable?'button':'a','wdg-entry-title');card.dataset.catalogTitleId=String(entry.target.titleId||'');if(editable){a.type='button';a.setAttribute('aria-label','Editar visionado de '+entry.target.name);a.onclick=()=>openEntry(api,{entry,restore:a});}else a.href=entry.target.url;a.append(image(entry.target.image,''));const copy=el('span');copy.append(el('strong','',entry.target.name),el('small','',entry.target.meta));if(entry.rewatch)copy.append(el('small','wdg-rewatch','↻ Revisión'));copy.append(el('span','wdg-entry-score',entry.score===null?'Sin puntuar':`★ ${new Intl.NumberFormat('es').format(entry.score)}`));a.append(copy);card.append(a);
  if(editable){const remove=button('','wdg-entry-delete');closeIcon(remove);remove.setAttribute('aria-label','Eliminar visionado de '+entry.target.name);remove.title='Eliminar entrada';remove.onclick=e=>{e.stopPropagation();removeEntry(api,entry,remove);};card.append(remove);}return card;
}
function inlineRating(value,name,onChange){const rating=createRating(value,{name:'Nota de '+name,onChange});rating.box.classList.add('wdg-inline-rating');return rating;}
function openEntry(api,{date=today(),entry,initial,restore,login='/account/login'}={}){
  const ui=modal(entry?'Editar visionado':'Registrar visionado',restore);ui.dialog.classList.add('wdg-entry-dialog');
  const headCopy=el('div'),title=ui.dialog.querySelector('h2'),intro=el('p','wdg-register-intro',entry?'Ajusta la fecha y la nota de este visionado.':'Registra la serie completa o elige los episodios que viste.');title.before(headCopy);headCopy.append(title,intro);
  const form=el('form','wdg-form wdg-register-form'),dateLabel=el('label','','¿Cuándo lo viste?'),dateInput=el('input'),searchArea=el('section','wdg-search-area'),searchLabel=el('label','','Busca una película o una serie'),search=el('input'),searchHead=el('div','wdg-search-head'),seriesName=el('h3','wdg-series-name'),seasons=el('select','wdg-season'),back=button('← Cambiar título','wdg-text'),results=el('div','wdg-search-results'),searchStatus=el('p','wdg-search-status'),searchRetry=button('Reintentar búsqueda','wdg-text'),continuation=el('p','wdg-search-loading'),completeHost=el('div','wdg-complete-host'),selection=el('section','wdg-selected-strip'),selectedLabel=el('strong'),selectedChips=el('div','wdg-selected-chips'),rewatchLabel=el('label','wdg-check'),rewatch=el('input'),ratingHelp=el('p','wdg-rating-help','Pasa el ratón para previsualizar y pulsa para puntuar sobre 10. Con el teclado: flechas; Inicio para 0 y Supr para borrar la nota.'),note=el('p','wdg-form-status'),footer=el('footer','wdg-form-footer'),cancel=button('Cancelar'),save=el('button','wdg-primary',entry?'Guardar cambios':'Guardar visionados');
  ratingHelp.id='wdg-score-help';search.type='search';search.maxLength=120;search.placeholder='Película, serie, anime o dorama…';search.autocomplete='off';search.setAttribute('aria-label','Buscar película o serie');searchLabel.append(search);seasons.setAttribute('aria-label','Temporada');searchHead.append(back,seasons);searchHead.hidden=seriesName.hidden=searchRetry.hidden=true;completeHost.hidden=true;searchArea.append(searchLabel,seriesName,searchHead,searchStatus,results,continuation,searchRetry,completeHost);
  searchStatus.setAttribute('role','status');note.setAttribute('role','status');continuation.setAttribute('role','status');results.setAttribute('role','region');results.setAttribute('aria-label','Fichas y episodios, lista desplazable');results.tabIndex=0;
  dateInput.type='date';dateInput.name='watchedOn';dateInput.min='1900-01-01';dateInput.max=today();dateInput.value=entry?.watchedOn||date;dateInput.required=true;dateLabel.append(dateInput);rewatch.type='checkbox';rewatch.name='rewatch';rewatchLabel.append(rewatch,document.createTextNode(entry?'Es una revisión: ya lo había visto':'Marcar todos los seleccionados como revisión'));selection.append(selectedLabel,selectedChips);save.type='submit';save.disabled=true;cancel.onclick=()=>ui.dialog.close();footer.append(cancel,save);form.append(dateLabel,searchArea,selection,rewatchLabel,ratingHelp,note,footer);ui.body.append(form);
  const keyFor=t=>t.titleId+':'+(t.episodeId||0),newKey=()=>globalThis.crypto?.randomUUID?.()||'view-'+Date.now().toString(36)+'-'+Math.random().toString(36).slice(2),selected=new Map(),known=new Map(),rowControls=new Map();
  let ready=false,busy=false,closed=false,debounce,controller,serial=0,current={},next=null,loading=false,series=null;
  const registerTarget=t=>{const key=keyFor(t);known.set(key,t);return key;};
  function selectionChanged(){
    selectedLabel.textContent=entry?'Visionado seleccionado':selected.size===1?'Un visionado seleccionado':selected.size+' visionados seleccionados';selectedChips.replaceChildren();selection.hidden=!selected.size||!!entry;
    for(const[key,item]of selected){const chip=button((item.target.episodeId?item.target.meta:item.target.name)+(item.score===null?'':' · ★ '+new Intl.NumberFormat('es').format(item.score))+' ×','wdg-selection-chip');chip.setAttribute('aria-label','Quitar de la selección '+(item.target.episodeId?item.target.meta:item.target.name));chip.onclick=()=>select(item.target,false);selectedChips.append(chip);}
    for(const[key,control]of rowControls){const item=selected.get(key);control.check.checked=!!item;control.row.classList.toggle('is-selected',!!item);control.rating.set(item?item.score:known.get(key)?.suggestedScore??null);}
    const values=[...selected.values()];rewatch.checked=!!values.length&&values.every(v=>v.rewatch);rewatch.indeterminate=values.some(v=>v.rewatch)&&!rewatch.checked;
    dateLabel.firstChild.textContent=values.length===1&&values[0].target.complete?'¿Cuándo la terminaste?':'¿Cuándo lo viste?';
    save.textContent=entry?'Guardar cambios':selected.size>1?'Guardar '+selected.size+' visionados':'Guardar visionado';save.disabled=!ready||!selected.size||busy;
  }
  function select(target,checked=true){
    if(busy)return false;const key=registerTarget(target);
    if(!checked){if(!entry)selected.delete(key);selectionChanged();return true;}
    if(selected.has(key))return true;
    const replaced=target.type==='series'?[...selected].filter(([k,item])=>item.target.titleId===target.titleId&&(target.complete&&item.target.episodeId||target.episodeId&&item.target.complete)).map(([k])=>k):[];
    if(selected.size-replaced.length>=200){note.textContent='Puedes registrar hasta 200 visionados a la vez. Guarda esta selección y continúa después.';selectionChanged();return false;}
    for(const key of replaced)selected.delete(key);
    selected.set(key,{target,score:target.suggestedScore??null,rewatch:!!target.seenCount,clientKey:newKey()});note.textContent='';selectionChanged();return true;
  }
  function choiceRow(target,isComplete=false){
    const key=registerTarget(target),row=el('article','wdg-choice-row'+(isComplete?' wdg-whole-series':'')),label=el('label','wdg-choice-main'),check=el('input'),copy=el('span','wdg-choice-copy');check.type='checkbox';check.setAttribute('aria-label',(isComplete?'Seleccionar serie completa ':target.episodeId?'Seleccionar '+target.meta+' de ':'Seleccionar ')+target.name);check.disabled=!!entry;
    copy.append(el('strong','',isComplete?'Serie completa · Finalizada':target.episodeId?(target.episodeName||'Episodio '+(target.episodeNumber||'')):target.name),el('small','',isComplete?target.name:target.meta));label.append(check,image(target.image,''),copy);
    const rating=inlineRating(selected.get(key)?.score??target.suggestedScore??null,(target.episodeId?target.meta+' · ':'')+target.name,value=>{if(!select(target,true))return;selected.get(key).score=value;selectionChanged();});check.onchange=()=>select(target,check.checked);row.dataset.targetKey=key;row.append(label,rating.box);rowControls.set(key,{row,check,rating});return row;
  }
  function paintRows(data,append){
    if(!append){results.replaceChildren();results.scrollTop=0;rowControls.clear();}
    for(const item of data.items||[]){
      if(item.type==='series'&&!item.episodeId&&!item.complete){const b=button('','wdg-search-result');b.append(image(item.image,''));const copy=el('span');copy.append(el('strong','',item.name),el('small','',item.meta),el('small','wdg-search-action','Elegir temporada y episodios ›'));b.append(copy);b.onclick=()=>lookup({titleId:item.titleId});results.append(b);}
      else results.append(choiceRow(item));
    }
    if(!append){completeHost.replaceChildren();if(data.complete)completeHost.append(choiceRow(data.complete,true));completeHost.hidden=!data.complete;}
    selectionChanged();
  }
  function reset(){if(busy)return;controller?.abort();serial++;loading=false;next=null;current={};series=null;search.value='';searchLabel.hidden=false;searchHead.hidden=seriesName.hidden=completeHost.hidden=true;searchRetry.hidden=true;results.replaceChildren();rowControls.clear();continuation.textContent='';searchStatus.textContent='Busca otro título. Tu selección se conserva hasta que la guardes o la quites.';search.focus();}
  back.onclick=reset;
  async function lookup(query,append=false){
    if(closed||busy)return;controller?.abort();const seq=++serial,c=controller=new AbortController();current={...query};delete current.after;loading=true;searchRetry.hidden=true;continuation.textContent='';if(append)continuation.textContent='Cargando más capítulos…';else{searchStatus.textContent='Buscando…';results.replaceChildren();rowControls.clear();completeHost.hidden=true;next=null;}
    try{const data=await api.request('/search',query,undefined,c.signal);if(seq!==serial||closed)return;next=data.next||null;series=data.series||null;searchHead.hidden=seriesName.hidden=!series;searchLabel.hidden=!!series;
      if(series){seriesName.textContent=series.name;if(!append){seasons.replaceChildren();for(const n of data.seasons||[]){const o=el('option','',n===0?'Capítulos especiales':'Temporada '+n);o.value=String(n);seasons.append(o);}seasons.value=String(data.season??'');}seasons.hidden=!(data.seasons||[]).length;}
      paintRows(data,append);searchStatus.textContent=results.children.length?'':series?'No hay episodios guardados en esta temporada. Puedes registrar la serie completa.':'No se encontraron títulos. Prueba con otro nombre.';
      continuation.textContent=next?'Desliza para ver el resto de '+(series?'la temporada.':'los resultados.'):'';
    }catch(e){if(e.name==='AbortError')return;if(seq!==serial||closed)return;searchStatus.textContent=errorText(e);searchRetry.hidden=false;continuation.textContent='';}
    finally{if(seq===serial){loading=false;if(!closed)requestAnimationFrame(fillVisible);}}
  }
  function fillVisible(){if(!next||loading||closed||busy||!searchRetry.hidden||!results.isConnected)return;if(results.scrollHeight-results.clientHeight-results.scrollTop<100)lookup({...current,aft
```

## Script externo `https://ultrapelishd.com/content/cache/assets/plugin/members/community.js?v=1794987673` (200 · 7141c)
```js
const esc = (s) => String(s || '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const av = (o) => (o.avatar ? '<img src="' + esc(o.avatar) + '" alt="" loading="lazy">' : '<span>' + esc((o.name || '?').charAt(0).toUpperCase()) + '</span>');
const nota = (n) => String(Math.round((n || 0) * 10) / 10).replace(/\.0$/, '') + ' \u2605';
const ICON = '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><circle cx="9" cy="8" r="3.2"/><path d="M3 20c0-3.3 2.7-5.4 6-5.4s6 2.1 6 5.4"/><circle cx="17.5" cy="9.5" r="2.4"/><path d="M16 14.6c2.6.3 5 2.1 5 5.4"/></svg>';
const activityKey = (a) => JSON.stringify([a.type, a.at, a.url, a.peer?.url, a.title?.url, a.list?.url]);

export default function (C) {
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'ush-launch mm-cbtn';
  btn.setAttribute('aria-label', C.label);
  btn.setAttribute('aria-expanded', 'false');
  btn.innerHTML = ICON;

  const panel = document.createElement('div');
  panel.className = 'mm-cpanel';
  panel.hidden = true;

  let timer = null;
  let request = null;
  let sig = '';
  let previousActivity = null;
  let rendered = false;

  const close = () => {
    panel.hidden = true;
    btn.setAttribute('aria-expanded', 'false');
    if (timer) { clearInterval(timer); timer = null; }
    request?.abort();
    request = null;
    rendered = false;
  };

  const line = (a) => {
    const who = '<a href="' + esc(a.url) + '">' + esc(a.name) + '</a>';
    const av1 = '<span class="mm-cp-v">' + av(a) + '</span>';
    let body = '';
    if (a.type === 'seen' && a.title) { body = who + ' ' + esc(C.seen) + ' <a href="' + esc(a.title.url) + '">' + esc(a.title.name) + '</a>'; if (a.score) body += ' ' + esc(a.episode_label ? C.seenRatedEp : C.seenRated) + ' <span class="mm-cp-st">' + nota(a.score) + '</span>'; }
    else if (a.type === 'follow' && a.peer) body = who + ' ' + esc(C.followed) + ' <a href="' + esc(a.peer.url) + '">' + esc(a.peer.name) + '</a>' + (a.more ? ' ' + (a.more_peers && a.more_peers.length ? '<button type="button" class="mm-cp-more" aria-expanded="false">' + esc(C.more).replace(':n', a.more) + '</button><span class="mm-cp-ml" hidden>' + a.more_peers.map((p) => '<a href="' + esc(p.url) + '">' + esc(p.name) + '</a>').join(', ') + '</span>' : esc(C.more).replace(':n', a.more)) : '');
    else if (a.type === 'friend' && a.peer) body = who + ' ' + esc(C.friends).replace(':name', '<a href="' + esc(a.peer.url) + '">' + esc(a.peer.name) + '</a>');
    else if (a.type === 'list' && a.list) body = who + ' ' + esc(C.created) + ' ' + (a.list.url ? '<a href="' + esc(a.list.url) + '">' + esc(a.list.name) + '</a>' : '<b>' + esc(a.list.name) + '</b>');
    else if (a.type === 'save' && a.title) body = who + ' ' + esc(C.saved) + ' <a href="' + esc(a.title.url) + '">' + esc(a.title.name) + '</a>';
    else if (a.type === 'comment' && a.title) body = who + ' ' + esc(C.commented) + ' <a href="' + esc(a.link || a.title.url) + '">' + esc(a.title.name) + '</a>';
    else if (a.type === 'review' && a.title) body = who + ' ' + esc(C.reviewed) + ' <a href="' + esc(a.title.url + (a.discussion_id ? '#td-comment-' + a.discussion_id : '')) + '">' + esc(a.title.name) + '</a>';
  else if (a.type === 'list_comment' && a.list) body = who + ' ' + esc(C.listCommented) + ' ' + (a.list.url ? '<a href="' + esc(a.list.url) + '">' + esc(a.list.name) + '</a>' : '<b>' + esc(a.list.name) + '</b>') + (a.list.owner ? ' ' + esc(C.of) + ' ' + (a.list.owner_url ? '<a href="' + esc(a.list.owner_url) + '">' + esc(a.list.owner) + '</a>' : '<b>' + esc(a.list.owner) + '</b>') : '');
    else if (a.type === 'list_rating' && a.list) body = who + ' ' + esc(C.listRated) + ' <span class="mm-cp-st">' + nota(a.score) + '</span> ' + (a.list.url ? '<a href="' + esc(a.list.url) + '">' + esc(a.list.name) + '</a>' : '<b>' + esc(a.list.name) + '</b>') + (a.list.owner ? ' ' + esc(C.of) + ' ' + (a.list.owner_url ? '<a href="' + esc(a.list.owner_url) + '">' + esc(a.list.owner) + '</a>' : '<b>' + esc(a.list.owner) + '</b>') : '');
    else body = who + ' ' + esc(C.joined);
    return '<li' + (a.fresh ? ' class="is-new"' : '') + '><a' + (a.admin ? ' class="is-admin"' : '') + ' href="' + esc(a.url) + '">' + av1 + '</a><span>' + body + '</span></li>';
  };

  const render = (j) => {
    let h = '';
    if (j.online && j.online.length) {
      h += '<p class="mm-cp-h">' + esc(C.on) + ' · ' + j.online.length + '</p><div class="mm-cp-o">';
      j.online.forEach((o) => { h += '<a' + (o.admin ? ' class="is-admin"' : '') + ' href="' + esc(o.url) + '" title="' + (o.admin ? 'ADMIN' : esc(o.name)) + '">' + av(o) + '</a>'; });
      h += '</div>';
    }
    if (j.activity && j.activity.length) {
      h += '<p class="mm-cp-h">' + esc(C.act) + ' <span class="mm-cp-live">' + esc(C.live) + '</span></p><ul class="mm-cp-a">';
      j.activity.slice(0, 10).forEach((a) => { h += line(a); });
      h += '</ul>';
    }
    panel.innerHTML = h || '<p class="mm-cp-h">' + esc(C.none) + '</p>';
  };

  const load = () => {
    if (request) return;
    const active = new AbortController();
    request = active;
    fetch(C.api, { credentials: 'same-origin', cache: 'no-store', signal: active.signal })
      .then((r) => (r.ok ? r.json() : null))
      .then((j) => {
        if (!j || active.signal.aborted) return;
        const activity = (j.activity || []).slice(0, 10);
        const now = JSON.stringify([j.online, activity]);
        if (now === sig && rendered) { return; }
        const keys = activity.map(activityKey);
        render({ ...j, activity: activity.map((a, i) => ({ ...a, fresh: previousActivity !== null && !previousActivity.has(keys[i]) })) });
        previousActivity = new Set(keys);
        sig = now;
        rendered = true;
      })
      .catch(() => {})
      .finally(() => { if (request === active) request = null; });
  };

  btn.addEventListener('click', (e) => {
    e.stopPropagation();
    if (!panel.hidden) { close(); return; }
    panel.hidden = false;
    btn.setAttribute('aria-expanded', 'true');
    panel.innerHTML = '<p class="mm-cp-h">' + esc(C.load) + '</p>';
    load();
    timer = setInterval(load, 15000);
  });
  panel.addEventListener('click', (e) => e.stopPropagation());
  panel.addEventListener('click', (e) => {
    const b = e.target.closest('.mm-cp-more');
    if (!b) return;
    const list = b.nextElementSibling;
    if (!list) return;
    list.hidden = !list.hidden;
    b.setAttribute('aria-expanded', String(!list.hidden));
  });
  document.addEventListener('click', close);
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') close(); });
  document.body.appendChild(panel);

  let tries = 0;
  const place = () => {
    const dock = document.querySelector('.ush-dock');
    if (dock) { dock.appendChild(btn); return; }
    if (tries++ < 40) { setTimeout(place, 75); return; }
    const own = document.createElement('div');
    own.className = 'ush-dock';
    own.appendChild(btn);
    document.body.appendChild(own);
  };
  place();
}



```

## Script externo `https://ultrapelishd.com/content/cache/assets/plugin/collections/navigation.js?v=1794007334` (200 · 3412c)
```js
function pathname(link) {
  try { return new URL(link.href, location.href).pathname.replace(/\/+$/, '') || '/'; }
  catch { return ''; }
}

function matches(link, target) {
  const path = pathname(link);
  return path === target || (target !== '/' && path.endsWith(target));
}

function arrange(cfg) {
  const nav = document.getElementById('nav');
  if (!nav) return;
  const links = [...nav.querySelectorAll('a')];
  for (const link of links) {
    if (matches(link,'/tops') || link.dataset.communityNav==='tops' || link.matches('[data-social-nav="community"]') || matches(link, '/people')
      || link.matches('[data-social-nav="messages"]') || matches(link, '/my-list')) link.remove();
  }

  const remaining = [...nav.querySelectorAll('a')];
  const pick = predicate => remaining.find(predicate) || null;
  const ordered = [
    pick(link => pathname(link) === '/' || (remaining[0] === link && !matches(link, '/movies'))),
    pick(link => matches(link, '/movies')),
    pick(link => matches(link, '/series')),
    pick(link => link.dataset.catalogNav === 'animes' || matches(link, '/animes')),
    pick(link => link.dataset.catalogNav === 'doramas' || matches(link, '/doramas')),
    pick(link => matches(link, '/genres')),
    pick(link => link.dataset.communityNav === 'lists' || matches(link, '/listas')),
    pick(link => link.dataset.communityNav === 'requests' || matches(link, '/peticiones')),
    pick(link => link.matches('[data-account]') || matches(link, '/account') || matches(link, '/account/login')),
  ].filter(Boolean);

  const anime=ordered.find(link=>matches(link,'/animes'));if(anime&&anime.textContent!=='Anime')anime.textContent='Anime';
  for(const link of remaining)if(!ordered.includes(link)&&ordered.some(n=>pathname(n)===pathname(link)))link.remove();
  nav.append(...ordered);

  const currentPath = location.pathname.replace(/\/+$/, '') || '/';
  const active = link => {
    if (!link) return false;
    const base = pathname(link);
    return currentPath === base || currentPath.startsWith(base + '/') || (matches(link,'/tops')&&/\/top\//.test(currentPath));
  };
  // Match every primary item, including account links inserted after authentication.
  const candidates = [...nav.querySelectorAll('a')].filter(link => new URL(link.href, location.href).origin === location.origin);
  const matched = candidates.filter(active).sort((a,b) => pathname(b).length - pathname(a).length)[0];
  for (const link of candidates) {
    const selected = link === matched;
    if (selected) link.setAttribute('aria-current', 'page');
    else link.removeAttribute('aria-current');
    link.classList.toggle('ush-nav-active', selected);
  }
}

export default function (cfg={}) {
  const start = () => {
    const css = document.createElement('style');
    css.textContent = '#nav a[aria-current="page"],#nav a.ush-nav-active{font-weight:800!important;color:var(--fg,#fff)}';
    document.head.append(css);
    arrange(cfg);
    const nav = document.getElementById('nav');
    const observer = new MutationObserver(() => {observer.disconnect();arrange(cfg);observer.observe(nav,{childList:true,subtree:true,attributes:true,attributeFilter:['href']});});
    if(nav)observer.observe(nav,{childList:true,subtree:true,attributes:true,attributeFilter:['href']});
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start, { once: true });
  else start();
}

```

## Script externo `https://ultrapelishd.com/content/cache/assets/plugin/collections/collections.js?v=1794007334` (200 · 45696c)
```js
import {mountComments} from './list-comments.js?v=2.3.0';
import {dismissOnBackdrop,closeIcon,askDialog} from './modal-ui.js';
let KEY = 'mm_named_lists_guest_v3';
const SYNC_KEY = 'mm_named_lists_sync';
const LEGACY_KEY = 'mm_list';
const MAX_LISTS = 25;
const MAX_ITEMS = 500;
const lang = (document.documentElement.lang || 'es').toLowerCase().startsWith('en') ? 'en' : 'es';
const text = lang === 'en' ? {
  create: 'My Lists', lists: 'My lists', add: '+ Add to a list', inLists: '✓ In your lists',
  addTitle: 'Save this title to your lists', empty: 'You have not created any lists yet.',
  newName: 'List name', createBtn: 'Create list', save: 'Save selection', cancel: 'Cancel',
  close: 'Close', saved: 'Saved', count: n => `${n} title${n === 1 ? '' : 's'}`,
  rename: 'Rename', remove: 'Remove', delete: 'Delete list', confirmDelete: 'Delete this list and its titles?',
  signIn: 'Sign in to sync your lists across devices.', createHint: 'Give your list a name.',
  duplicate: 'A list with that name already exists.',
  privacy: 'Visibility', private: 'Only me', friends: 'Friends', public: 'All registered members',
  shareHint: 'Turn on Members sync to share lists with other members.',
  searchItems: 'Add movies, series or people', searchPlaceholder: 'Search movies, series, people…', addItem: 'Add', searchEmpty: 'No results found.', searchHint: 'Type at least 2 characters.', personType: 'Person', genreType: 'Genre',
} : {
  create: 'Mis Listas', lists: 'Mis listas', add: '+ Añadir a una lista', inLists: '✓ En tus listas',
  addTitle: 'Guardar este título en tus listas', empty: 'Todavía no has creado ninguna lista.',
  newName: 'Nombre de la lista', createBtn: 'Crear lista', save: 'Guardar selección', cancel: 'Cancelar',
  close: 'Cerrar', saved: 'Guardado', count: n => `${n} ${n === 1 ? 'título' : 'títulos'}`,
  rename: 'Renombrar', remove: 'Quitar', delete: 'Eliminar lista', confirmDelete: '¿Eliminar esta lista y sus títulos?',
  signIn: 'Inicia sesión para sincronizar tus listas entre dispositivos.', createHint: 'Ponle un nombre a la lista.',
  duplicate: 'Ya existe una lista con ese nombre.',
  privacy: 'Visibilidad', private: 'Solo yo', friends: 'Mis contactos', public: 'Usuarios registrados',
  shareHint: 'Activa la sincronización de Members para compartir listas con otros usuarios.',
  searchItems: 'Añadir películas, series o personas', searchPlaceholder: 'Buscar películas, series, personas…', addItem: 'Añadir', searchEmpty: 'No hay resultados.', searchHint: 'Escribe al menos 2 caracteres.', personType: 'Persona', genreType: 'Género',
};

const read = (key, fallback) => {
  try { const value = JSON.parse(localStorage.getItem(key)); return value ?? fallback; }
  catch { return fallback; }
};
const write = (key, value) => { try { localStorage.setItem(key, JSON.stringify(value)); } catch {} };
const path = value => {
  try {
    const result = new URL(value, location.href);
    return result.origin === location.origin ? result.pathname : '';
  } catch { return ''; }
};
const validItem = value => {
  if (!value || typeof value !== 'object') return null;
  const u = path(value.u);
  if (!u || u.length > 300) return null;
  let i = typeof value.i === 'string' ? value.i.trim() : '';
  if (i && !i.startsWith('/') && !/^https?:\/\//i.test(i)) i = '';
  return {
    u,
    t: String(value.t || '').replace(/<[^>]*>/g, '').trim().slice(0, 200),
    i: i.slice(0, 500),
    m: String(value.m || '').replace(/<[^>]*>/g, '').trim().slice(0, 120),
  };
};
const cleanItems = value => {
  const out = [], seen = new Set();
  for (const raw of Array.isArray(value) ? value : []) {
    const item = validItem(raw);
    if (!item || seen.has(item.u)) continue;
    seen.add(item.u); out.push(item);
    if (out.length >= MAX_ITEMS) break;
  }
  return out;
};
const cleanLists = value => {
  const out = [], seen = new Set();
  for (const raw of Array.isArray(value) ? value : []) {
    if (!raw || typeof raw !== 'object') continue;
    const id = String(raw.id || '');
    const name = String(raw.name || '').replace(/<[^>]*>/g, '').trim().slice(0, 60);
    if (!/^[a-zA-Z0-9_-]{1,64}$/.test(id) || !name || seen.has(id)) continue;
    const visibility = ['private', 'friends', 'followers', 'public'].includes(raw.visibility) ? raw.visibility : 'private';
    seen.add(id); out.push({ id, name, intro:typeof raw.intro==='string'?raw.intro.slice(0,2000):'', visibility, items: cleanItems(raw.items) });
    if (out.length >= MAX_LISTS) break;
  }
  return out;
};
const newId = () => `list-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
const defaultListName = lang === 'en' ? 'My List' : 'Mi lista';
let lists = cleanLists(read(KEY, []));
const listQueries=new Map(),listQueryVersions=new Map();let listAppearance=null;
let memberId = null;
let csrf = '';
let serverRev = 0;
let canSync = false;
let syncTimer = 0;let accountGeneration=0;
let currentItem = null;
let dialog = null;
const selectedListId = new URLSearchParams(location.search).get('lista');
let commentStops=[];
const expandedLists = new Set(selectedListId ? [selectedListId] : []);

const hash = value => {
  const source = JSON.stringify(cleanLists(value));
  let h = 5381;
  for (let i = 0; i < source.length; i++) h = (h * 33 ^ source.charCodeAt(i)) >>> 0;
  return `${h}:${source.length}`;
};
const itemInAnyList = item => lists.some(list => list.items.some(saved => saved.u === item.u));
const allItems = () => cleanItems(lists.flatMap(list => list.items));

function syncLegacyList() {
  const combined = allItems().slice(0, 20);
  if(!memberId)write(LEGACY_KEY, combined); // Preserve compatibility data; the home list rail is hidden separately.
  document.documentElement.classList.toggle('has-list', combined.length > 0);
  const row = document.getElementById('row-list');
  if (row) {
    row.dataset.title = text.lists;
    const heading = row.querySelector('.row-t');
    if (heading) heading.textContent = text.lists;
  }
}

function saveLocal() {
  lists = cleanLists(lists);
  write(KEY, lists);
  syncLegacyList();
  paintTitleButton();
  if (isListsPage()) renderListsPage();
  scheduleSync();
}

function isListsPage() {
  return location.pathname.replace(/\/$/, '').endsWith('/my-list');
}

function paintTitleButton() {
  const button = document.querySelector('[data-mylist]');
  if (!button) return;
  button.dataset.on = text.inLists;
  button.dataset.off = text.add;
  const on = !!currentItem && itemInAnyList(currentItem);
  button.textContent = on ? text.inLists : text.add;
  button.setAttribute('aria-pressed', String(on));
  button.setAttribute('aria-label', text.addTitle);
}

function setAnchorLabel(anchor, label) {
  let updated = false;
  for (const node of anchor.childNodes) {
    if (node.nodeType === Node.TEXT_NODE && node.textContent.trim()) {
      node.textContent = ` ${label}`;
      updated = true;
    }
  }
  if (!updated) anchor.append(document.createTextNode(label));
}

function injectStyle() {
  if (document.getElementById('mm-named-lists-css')) return;
  const style = document.createElement('style');
  style.id = 'mm-named-lists-css';
  style.textContent = `
    .mml-page{padding-top:28px}.mml-head{display:flex;align-items:center;justify-content:space-between;gap:16px;flex-wrap:wrap;margin-bottom:20px}
    .mml-create{display:flex;gap:8px;flex-wrap:wrap;margin:0 0 28px}.mml-input{min-height:46px;min-width:min(280px,100%);padding:0 14px;border:1px solid var(--line);border-radius:6px;background:var(--bg-2);color:var(--fg)}
    .mml-list{margin:14px 0;border:1px solid var(--line);border-radius:8px;background:var(--bg-2);overflow:hidden}.mml-list-head{display:flex;align-items:center;gap:10px;padding:8px 10px}.mml-list-heading{flex:1;min-width:0}.mml-toggle{width:100%;min-height:42px;display:flex;align-items:center;gap:10px;text-align:left;border-radius:6px;padding:4px 8px}.mml-toggle:hover{background:var(--bg-3)}.mml-toggle-name{font-size:clamp(17px,1.5vw,22px);font-weight:800;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.mml-caret{color:var(--fg-3);font-size:16px;transition:transform .18s}.mml-toggle[aria-expanded=true] .mml-caret{transform:rotate(180deg)}.mml-count{color:var(--fg-3);font-size:13px;white-space:nowrap}.mml-list-actions{display:flex;align-items:center;gap:6px}.mml-action-btn{min-height:30px;padding:4px 9px;border:1px solid var(--line);border-radius:5px;background:var(--bg-3);color:var(--fg-2);font-size:12px;font-weight:700;line-height:1.2;white-space:nowrap}.mml-action-btn:hover{color:var(--fg);border-color:var(--fg-3)}.mml-list-content{padding:0 12px 14px}.mml-list-content[hidden]{display:none}
    .mml-items{display:grid;grid-template-columns:repeat(auto-fill,minmax(clamp(160px,17vw,260px),1fr));gap:16px var(--gap)}.mml-card{overflow:hidden;border-radius:6px;background:var(--bg-2)}.mml-card>a{display:block;aspect-ratio:16/9;background:var(--bg-3);overflow:hidden}.mml-card img,.mml-card .mml-placeholder{width:100%;height:100%;object-fit:cover;display:block}.mml-placeholder{background:linear-gradient(135deg,var(--bg-3),var(--bg-2))}.mml-card-foot{padding:9px 12px 12px;display:grid;gap:7px}.mml-card-title{font-weight:800;line-height:1.25;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.mml-card-meta{color:var(--fg-3);font-size:12px}.mml-empty{padding:22px;color:var(--fg-3);background:var(--bg-2);border-radius:8px}
    dialog.mml-dialog{position:fixed;inset:auto;top:50%;left:50%;width:min(520px,calc(100% - 28px));max-height:min(82vh,700px);margin:0;transform:translate(-50%,-50%);overflow:auto;padding:0;border:1px solid var(--line);border-radius:12px;background:var(--bg-2);color:var(--fg);box-shadow:0 22px 60px #000b}
    dialog.mml-dialog::backdrop{background:#000b;backdrop-filter:blur(3px)}.mml-dialog-inner{padding:22px}.mml-dialog-head{display:flex;align-items:center;gap:12px;margin-bottom:8px}.mml-dialog-head h2{font-size:21px;font-weight:800;flex:1}.mml-close{font-size:26px;width:42px;height:42px;border-radius:50%;background:var(--bg-3)}.mml-hint{color:var(--fg-3);margin:0 0 14px}.mml-options{display:grid;gap:7px;max-height:38vh;overflow:auto;margin:0 0 14px}.mml-option{display:flex;align-items:center;gap:11px;padding:11px 12px;border:1px solid var(--line);border-radius:7px;cursor:pointer}.mml-option input{accent-color:var(--primary);width:18px;height:18px}.mml-option span{flex:1}.mml-option small{color:var(--fg-3)}.mml-dialog-create{display:flex;gap:8px;flex-wrap:wrap;padding-top:14px;border-top:1px solid var(--line)}.mml-dialog-actions{display:flex;justify-content:flex-end;gap:8px;flex-wrap:wrap;margin-top:18px}.mml-status{min-height:20px;color:var(--fg-3);font-size:13px;margin-top:8px}
    .mml-privacy{display:flex;align-items:center;gap:7px;color:var(--fg-3);font-size:12px;white-space:nowrap}.mml-visibility{max-width:175px;min-height:32px;padding:4px 8px;border:1px solid var(--line);border-radius:5px;background:var(--bg-3);color:var(--fg);font-size:12px}
    .mml-search{display:grid;grid-template-columns:minmax(0,1fr);gap:8px;margin:4px 0 15px;padding:13px;border:1px solid var(--line);border-radius:8px;background:var(--bg)}.mml-search-label{font-size:13px;font-weight:800}.mml-search-input{width:100%;min-width:0;min-height:40px}.mml-search-results{display:grid;gap:6px}.mml-search-result{display:flex;align-items:center;gap:10px;min-width:0;padding:7px;border:1px solid var(--line);border-radius:7px;background:var(--bg-2)}.mml-search-result img{width:42px;height:52px;flex:none;object-fit:cover;border-radius:4px;background:var(--bg-3)}.mml-search-result-copy{display:grid;gap:2px;flex:1;min-width:0}.mml-search-result-copy strong{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:13px}.mml-search-result-copy small,.mml-search-hint{color:var(--fg-3);font-size:12px}.mml-search-result .mml-action-btn{flex:none}

/* The cross is geometry, independent of theme font metrics. */
html body button.uph-close{display:inline-grid!important;place-items:center!important;box-sizing:border-box!important;flex:0 0 36px;width:36px!important;height:36px!important;min-width:36px;min-height:36px;padding:0!important;margin:0;border:1px solid #ffffff30;border-radius:50%!important;background:#ffffff0a;color:#edf2fa;line-height:1;cursor:pointer;transition:background .16s ease,border-color .16s ease,transform .16s ease;}
html body button.uph-close svg{display:block!important;width:18px!important;height:18px!important;min-width:18px;margin:0!important;fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round;}
html body button.uph-close:hover{background:#e9bd7226;border-color:#e9bd7280;color:#ffe2ad;transform:scale(1.06);}
html body button.uph-close:focus-visible{outline:2px solid #e9bd72;outline-offset:3px;}
html body button.uph-close:active{transform:scale(.96);}
@media(prefers-reduced-motion:reduce){html body button.uph-close{transition:none}html body button.uph-close:hover,html body button.uph-close:active{transform:none}}

    @media(max-width:767px){.mml-list-head{flex-wrap:wrap}.mml-list-heading{flex-basis:100%}.mml-privacy{flex:1}.mml-visibility{max-width:100%;flex:1}.mml-items{grid-template-columns:repeat(2,minmax(0,1fr));gap:10px}.mml-dialog-inner{padding:18px}.mml-dialog-actions .btn{flex:1}}
  `;
  document.head.append(style);
}

function button(label, cls = 'btn btn-soft') {
  const b = document.createElement('button'); b.type = 'button'; b.className = cls; b.textContent = label; return b;
}
function makeDialog() {
  if (dialog) return dialog;
  dialog = document.createElement('dialog');
  dialog.className = 'mml-dialog';
  dialog.setAttribute('aria-labelledby', 'mml-dialog-title');
  dialog.innerHTML = `<div class="mml-dialog-inner"><div class="mml-dialog-head"><h2 id="mml-dialog-title"></h2><button class="mml-close" type="button" aria-label="${text.close}">×</button></div><p class="mml-hint"></p><div class="mml-options"></div><form class="mml-dialog-create"><input class="mml-input" name="name" maxlength="60" required><button class="btn btn-soft" type="submit">${text.createBtn}</button></form><p class="mml-status" aria-live="polite"></p><div class="mml-dialog-actions"></div></div>`;
  const close = () => dialog.close();
  dialog.querySelector('.mml-close').addEventListener('click', close);
  dismissOnBackdrop(dialog);closeIcon(dialog.querySelector('.mml-close'));
  dialog.querySelector('.mml-dialog-create').addEventListener('submit', event => {
    event.preventDefault();
    const input = dialog.querySelector('input[name="name"]');
    const name = input.value.trim();
    if (!name) return;
    if (lists.some(list => list.name.toLowerCase() === name.toLowerCase())) {
      dialog.querySelector('.mml-status').textContent = text.duplicate; return;
    }
    lists.unshift({ id: newId(), name: name.slice(0, 60), visibility: 'private', items: currentItem ? [currentItem] : [] });
    saveLocal(); renderDialog();
  });
  document.body.append(dialog);
  return dialog;
}

function renderDialog() {
  const d = makeDialog();
  d.querySelector('#mml-dialog-title').textContent = `${text.addTitle}${currentItem?.t ? `: ${currentItem.t}` : ''}`;
  d.querySelector('.mml-hint').textContent = lists.length ? (lang === 'en' ? 'Select one or more lists for this title.' : 'Marca una o varias listas para este título.') : text.empty;
  const options = d.querySelector('.mml-options'); options.replaceChildren();
  for (const list of lists) {
    const label = document.createElement('label'); label.className = 'mml-option';
    const input = document.createElement('input'); input.type = 'checkbox'; input.value = list.id;
    input.checked = !!currentItem && list.items.some(item => item.u === currentItem.u);
    const name = document.createElement('span'); name.textContent = list.name;
    const count = document.createElement('small'); count.textContent = text.count(list.items.length);
    label.append(input, name, count); options.append(label);
  }
  const createInput = d.querySelector('input[name="name"]'); createInput.placeholder = text.newName; createInput.setAttribute('aria-label', text.newName);
  const status = d.querySelector('.mml-status'); status.textContent = '';
  const actions = d.querySelector('.mml-dialog-actions'); actions.replaceChildren();
  const cancel = button(text.cancel); cancel.addEventListener('click', () => d.close());
  const save = button(text.save, 'btn btn-primary');
  save.addEventListener('click', () => {
    const selected = new Set([...options.querySelectorAll('input:checked')].map(input => input.value));
    lists = lists.map(list => {
      const exists = currentItem && list.items.some(item => item.u === currentItem.u);
      if (selected.has(list.id) && currentItem && !exists) return { ...list, items: [currentItem, ...list.items].slice(0, MAX_ITEMS) };
      if (!selected.has(list.id) && exists) return { ...list, items: list.items.filter(item => item.u !== currentItem.u) };
      return list;
    });
    saveLocal(); d.close();
  });
  actions.append(cancel, save);
}

function openPicker() {
  if (!currentItem) return;
  if(memberId&&!canSync){connectAccount().then(()=>{if(canSync)openPicker();}).catch(()=>{});return;}
  renderDialog();
  if (typeof dialog.showModal === 'function') dialog.showModal();
  else dialog.setAttribute('open', '');
}

function createList(name) {
  if(memberId&&!canSync)return false;
  name = String(name || '').replace(/<[^>]*>/g, '').trim().slice(0, 60);
  if (!name) return false;
  if (lists.length >= MAX_LISTS) return false;
  if (lists.some(list => list.name.toLowerCase() === name.toLowerCase())) return false;
  lists.unshift({ id: newId(), name, visibility: 'private', items: [] });
  saveLocal();
  return true;
}

function editorGlyph(kind='collection'){
 const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('aria-hidden','true');const path=document.createElementNS(svg.namespaceURI,'path');path.setAttribute('d',({collection:'M5 6h14v15H5zM8 3h8M2 9v9M22 9v9M9 11l6 3-6 3z',search:'M21 21l-5-5M18 10a8 8 0 1 1-16 0 8 8 0 0 1 16 0',edit:'m16 3 5 5M3 21l5-1L21 7a2 2 0 0 0-5-5L3 15z',trash:'M3 6h18M9 6V3h6v3M6 6l1 15h10l1-15M10 10v7M14 10v7'})[kind]||'');svg.append(path);return svg;
}
function listSearch(listId) {
  const box=document.createElement('div');box.className='mml-search';const label=document.createElement('label');label.className='mml-search-label';label.textContent=text.searchItems;
  const input=document.createElement('input');input.className='mml-input mml-search-input';input.type='search';input.placeholder=text.searchPlaceholder;input.setAttribute('aria-label',text.searchPlaceholder);input.autocomplete='off';input.value=listQueries.get(listId)?.query||'';
  input.id='mml-search-'+listId;label.htmlFor=input.id;const step=document.createElement('span');step.className='mml-editor-step';step.textContent='01';step.setAttribute('aria-hidden','true');label.prepend(step);const note=document.createElement('p');note.className='mml-field-note';note.textContent=lang==='en'?'Find a favourite or discover what comes next.':'Encuentra tus favoritos en el catálogo.';
  const results=document.createElement('div');results.className='mml-search-results';const hint=document.createElement('span');hint.className='mml-search-hint';hint.setAttribute('role','status');box.append(label,note,input,results,hint);let timer=0,controller;
  const paint=()=>{results.replaceChildren();const saved=listQueries.get(listId),target=lists.find(l=>l.id===listId);for(const item of saved?.items||[]){const result=button('','mml-search-result'),has=target?.items.some(t=>t.u===item.u);result.dataset.addItem=listId;result.itemData=item;result.disabled=!!has;result.setAttribute('aria-label',(has?(lang==='en'?'Already added: ':'Ya añadida: '):(lang==='en'?'Add ':'Añadir '))+item.t);
    if(item.i){const img=document.createElement('img');img.src=item.i;img.alt='';img.loading='lazy';img.onerror=()=>img.remove();result.append(img);}const copy=document.createElement('span');copy.className='mml-search-result-copy';const title=document.createElement('strong');title.textContent=item.t;const meta=document.createElement('small');meta.textContent=item.m;copy.append(title,meta);const mark=document.createElement('span');mark.className='mml-search-mark';mark.textContent=has?'✓':'+';mark.setAttribute('aria-hidden','true');result.append(copy,mark);results.append(result);}
    hint.textContent=saved?.message??(saved?.items?.length?'':text.searchHint);
  };paint();
  input.addEventListener('input',()=>{clearTimeout(timer);controller?.abort();const q=input.value.trim(),version=(listQueryVersions.get(listId)||0)+1;listQueryVersions.set(listId,version);listQueries.set(listId,{query:input.value,items:[],message:q.length<2?text.searchHint:lang==='en'?'Searching…':'Buscando…'});paint();if(q.length<2)return;
    timer=setTimeout(async()=>{controller=new AbortController();try{const endpoint=window.mmCollectionsConfig?.suggest;if(!endpoint)throw Error('search');const response=await fetch(`${endpoint}?q=${encodeURIComponent(q)}`,{credentials:'same-origin',cache:'no-store',signal:controller.signal,headers:{Accept:'application/json'}});if(!response.ok)throw Error('search');const data=await response.json();if(listQueryVersions.get(listId)!==version||!input.isConnected)return;
      const found=[...(data.titles||[]).map(t=>({u:t.url,t:t.title,i:t.poster||'',m:[t.type==='series'?'Serie':'Película',t.year].filter(Boolean).join(' · ')})),...(data.people||[]).map(t=>({u:t.url,t:t.name,i:t.photo||'',m:text.personType})),...(data.genres||[]).map(t=>({u:t.url,t:t.name,i:'',m:text.genreType}))].map(validItem).filter(Boolean);
      listQueries.set(listId,{query:input.value,items:found,message:found.length?'':text.searchEmpty});paint();
    }catch(e){if(e.name==='AbortError'||listQueryVersions.get(listId)!==version||!input.isConnected)return;listQueries.set(listId,{query:input.value,items:[],message:lang==='en'?'Search failed. Try again.':'No se pudo buscar. Vuelve a escribir para reintentar.'});paint();}},220);
  });return box;
}
function applyListAppearance(page){
 const a=listAppearance||{},themes={midnight:['#101722','#151e2b','#1b2737'],graphite:['#171b20','#242a31','#2b323b'],plum:['#1c1325','#2b1c38','#382649'],ocean:['#0c1e29','#122c3b','#19394b']},theme=Object.hasOwn(themes,a.theme)?a.theme:'midnight';page.dataset.theme=theme;page.dataset.cards=['soft','glass','outline'].includes(a.cards)?a.cards:'soft';page.dataset.corners=['rounded','soft','straight'].includes(a.corners)?a.corners:'rounded';
 const[bg,card,raised]=themes[theme],accent=/^#[0-9a-f]{6}$/i.test(a.accent||'')?a.accent:'#e9bd72';for(const[k,v]of Object.entries({'--bg':bg,'--bg-2':card,'--bg-3':raised,'--fg':'#eef2fa','--fg-2':'#d4deed','--fg-3':'#aab8cc','--line':'#ffffff24','--primary':accent,'--accent':accent,'--mml-accent':accent,'--gap':'14px','--mml-radius':a.corners==='straight'?'3px':a.corners==='soft'?'10px':'17px'}))page.style.setProperty(k,v);
}
function renderListsPage() {
  const main = document.getElementById('main');
  if (!main) return;
  const active=document.activeElement,activeList=active?.closest('.mml-list')?.dataset.list,restoreSearch=!!activeList&&(active.matches('.mml-search-input')||!!active.closest('[data-add-item]'));const selection=active?.matches('.mml-search-input')?[active.selectionStart,active.selectionEnd]:null;
  commentStops.forEach(stop=>stop());commentStops=[];main.replaceChildren();
  const page = document.createElement('section'); page.className = 'mml-page wrap';applyListAppearance(page);
  const head = document.createElement('header'); head.className = 'mml-head';const back=document.createElement('a');back.className='mml-profile-link';back.href=window.mmCollectionsConfig?.account||'/account';back.textContent=lang==='en'?'← My profile':'← Mi perfil';head.append(back);
  const title = document.createElement('h1'); title.className = 'h1'; title.textContent = text.lists;
  const identity=document.createElement('span');identity.className='mml-kicker';identity.textContent=lang==='en'?'YOUR COLLECTION':'TU COLECCIÓN';const heading=document.createElement('div');const topline=document.createElement('div');topline.className='mml-heading-top';topline.append(identity,back);heading.append(topline,title);const description=document.createElement('p');description.className='mml-head-description';description.textContent=lang==='en'?'Stories worth saving. Collections worth sharing.':'Historias que guardar. Selecciones que merece la pena compartir.';heading.append(description);heading.className='mml-head-copy';head.append(heading);const stats=document.createElement('div');stats.className='mml-summary';for(const [value,label]of [[lists.length,lang==='en'?'Lists':'Listas'],[lists.reduce((n,l)=>n+l.items.length,0),lang==='en'?'Titles saved':'Títulos guardados'],[lists.filter(l=>l.visibility==='public').length,lang==='en'?'Public':'Públicas']]){const item=document.createElement('div'),number=docume
```

## Script externo `https://ultrapelishd.com/content/cache/assets/plugin/collections/recommend.js?v=1794007334` (200 · 8141c)
```js
import {dismissOnBackdrop,closeIcon} from './modal-ui.js';
const el=(tag,cls='',text)=>{const n=document.createElement(tag);n.className=cls;if(text!=null)n.textContent=text;return n;};
const safe=value=>{const s=String(value||'');return (s.startsWith('/')&&!s.startsWith('//'))||/^https?:\/\//i.test(s)?s:'';};
const btn=(text,cls='')=>{const n=el('button',cls,text);n.type='button';return n;};
const errors={auth:'Inicia sesión para recomendar a tus amigos.',forbidden:'Solo puedes recomendar fichas a tus amigos aceptados.',gone:'Esta ficha o este usuario ya no está disponible.',slow:'Has enviado varias recomendaciones. Espera unos minutos.',long:'La dedicatoria puede tener hasta 500 caracteres.',csrf:'La sesión de seguridad ha caducado. Recarga la página.',conflict:'La recomendación ha cambiado. Vuelve a intentarlo.'};
export default function mount(cfg){
 const meta=document.getElementById('mm-this'),nativeId=Number(cfg.recommendTitleId)||0;if((!meta&&!nativeId)||document.querySelector('[data-ultra-recommend]'))return;
 const path=String(meta?.dataset.u||location.pathname);if(!nativeId&&!/\/(movie|series)\//.test(path))return;
 const anchor=document.querySelector('[data-mylist]'),launch=btn('Recomendar a un amigo','btn btn-soft ultra-recommend');launch.dataset.ultraRecommend='1';launch.setAttribute('aria-label','Recomendar a un amigo');
 if(anchor)anchor.after(launch);else{const h=document.querySelector('main h1');if(!h)return;h.after(launch);}
 const css=el('link');css.rel='stylesheet';css.href=cfg.recommendCss||new URL('recommend.css',import.meta.url).href;document.head.append(css);
 const apiBase=cfg.socialApi||'/api/social',login=()=>{location.href=(cfg.login||'/account/login')+'?next='+encodeURIComponent(location.pathname+location.search);};
 const contextUrl=apiBase+'/recommendations/target?'+new URLSearchParams(nativeId>0?{titleId:String(nativeId)}:{url:path});
 let active=null;
 launch.onclick=async()=>{
  if(active?.open){active.focus();return;}if(!/(?:^|; )mm_in=1(?:;|$)/.test(document.cookie)){login();return;}
  const dialog=el('dialog','rc-dialog');active=dialog;dialog.setAttribute('aria-label','Recomendar a un amigo');dismissOnBackdrop(dialog);
  const head=el('header','rc-head'),heading=el('h2','','Una historia para compartir'),close=btn('','rc-close');close.setAttribute('aria-label','Cerrar recomendación');closeIcon(close);head.append(heading,close);
  const targetBox=el('div','rc-target'),form=el('form','rc-form'),searchLabel=el('label','rc-label','Elige un amigo'),search=el('input','rc-search');search.type='search';search.maxLength=60;search.placeholder='Buscar entre tus amigos…';searchLabel.append(search);
  const friends=el('div','rc-friends'),more=btn('Ver más amigos','rc-more'),selected=el('p','rc-selected','Selecciona a quién quieres recomendársela.'),messageLabel=el('label','rc-label','Añade una dedicatoria (opcional)'),message=el('textarea','rc-message');message.maxLength=500;message.rows=3;message.placeholder='Creo que esta te va a encantar…';messageLabel.append(message);
  const counter=el('small','rc-counter','0 / 500'),note=el('p','rc-status','Cargando ficha y amigos…');note.setAttribute('role','status');const submit=el('button','rc-submit','Enviar recomendación');submit.type='submit';submit.disabled=true;more.hidden=true;
  form.append(searchLabel,friends,more,selected,messageLabel,counter,note,submit);dialog.append(head,targetBox,form);document.body.append(dialog);dialog.showModal();close.onclick=()=>dialog.close();
  const controller=new AbortController();let friendController=null,timeout=0,target=null,csrf='',chosen=null,page=0,revision=0,busy=false,fingerprint='',key='';
  const validate=()=>{submit.disabled=busy||!target||!chosen;};
  dialog.addEventListener('close',()=>{clearTimeout(timeout);controller.abort();friendController?.abort();dialog.remove();active=null;launch.focus({preventScroll:true});},{once:true});
  async function request(url,body,retry=true,signal=controller.signal){
   const response=await fetch(url,{credentials:'same-origin',cache:'no-store',signal,headers:{Accept:'application/json',...(body?{'Content-Type':'application/json','X-CSRF-Token':csrf}:{})},...(body?{method:'POST',body:JSON.stringify(body)}:{})});
   const data=await response.json().catch(()=>({}));if(response.status===419&&body&&retry){const fresh=await request(contextUrl,null,false);csrf=fresh.csrf||'';return request(url,body,false);}
   if(!response.ok)throw Object.assign(Error('request'),{code:data.error||'network'});if(data.csrf)csrf=data.csrf;return data;
  }
  async function loadFriends(reset=false){
   if(reset){friendController?.abort();friends.replaceChildren();page=0;}const version=++revision;friendController=new AbortController();more.disabled=true;friends.setAttribute('aria-busy','true');
   try{
    const d=await request(apiBase+'/connections?'+new URLSearchParams({kind:'friends',q:search.value.trim(),page:String(page+1)}),null,true,friendController.signal);if(version!==revision||!dialog.open)return;page++;
    for(const user of d.users||[]){const row=btn('','rc-friend'),avatar=el('span','rc-avatar',String(user.name||'?').slice(0,1));if(safe(user.avatarUrl)){const img=el('img');img.src=safe(user.avatarUrl);img.alt='';img.onerror=()=>img.remove();avatar.replaceChildren(img);}row.dataset.friendId=String(user.id);row.setAttribute('aria-pressed',String(chosen?.id===user.id));row.append(avatar,el('strong','',user.name));
     row.onclick=()=>{if(busy)return;chosen=user;selected.textContent='Para '+user.name;friends.querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed',String(b===row)));validate();};friends.append(row);}
    if(!friends.children.length)friends.append(el('p','rc-empty',search.value.trim()?'No hay amigos con ese nombre.':'Todavía no tienes amigos aceptados. Puedes añadirlos desde sus perfiles.'));more.hidden=!d.hasMore;more.textContent='Ver más amigos';note.textContent='';
   }catch(error){if(error.name!=='AbortError'&&version===revision){note.textContent=errors[error.code]||'No se pudieron cargar tus amigos. Pulsa «Reintentar». ';more.hidden=false;more.textContent='Reintentar';}}
   finally{if(version===revision){more.disabled=false;friends.setAttribute('aria-busy','false');}}
  }
  search.oninput=()=>{clearTimeout(timeout);timeout=setTimeout(()=>loadFriends(true),220);};more.onclick=()=>loadFriends(page===0);message.oninput=()=>counter.textContent=message.value.length+' / 500';
  form.onsubmit=async e=>{
   e.preventDefault();if(busy||!target||!chosen)return;busy=true;validate();search.disabled=message.disabled=true;note.textContent='Enviando tu recomendación…';
   const signature=JSON.stringify([chosen.id,target.id,message.value]);if(signature!==fingerprint){fingerprint=signature;key=crypto.randomUUID?.()||Array.from(crypto.getRandomValues(new Uint8Array(16)),b=>b.toString(16).padStart(2,'0')).join('');}
   try{const d=await request(apiBase+'/recommendations',{recipientId:Number(chosen.id),titleId:Number(target.id),message:message.value,key});if(!dialog.open)return;dialog.close();window.dispatchEvent(new CustomEvent('ultra:toast',{detail:{text:d.duplicate?'Ya recomendaste esta ficha hoy a '+chosen.name+'.':'Recomendación enviada a '+chosen.name+'.'}}));window.dispatchEvent(new Event('ultra:social'));}
   catch(error){if(error.name!=='AbortError'){if(error.code==='auth'){login();return;}note.textContent=errors[error.code]||'No se pudo enviar. Puedes volver a intentarlo.';}}
   finally{busy=false;search.disabled=message.disabled=false;validate();}
  };
  try{const d=await request(contextUrl);if(!dialog.open)return;target=d.target;const image=safe(target.image);if(image){const img=el('img');img.src=image;img.alt='';img.onerror=()=>img.remove();targetBox.append(img);}const copy=el('div');copy.append(el('strong','',target.name),el('small','',target.meta));targetBox.append(copy);await loadFriends(true);validate();search.focus();}
  catch(error){if(error.name!=='AbortError'){if(error.code==='auth'){dialog.close();login();return;}note.textContent=errors[error.code]||'No se pudo preparar la recomendación. Cierra y vuelve a intentarlo.';}}
 };
}

```

## Script externo `https://ultrapelishd.com/content/cache/assets/plugin/collections/social-hub.js?v=1794702591` (200 · 39973c)
```js
import {dismissOnBackdrop,closeIcon} from './modal-ui.js';
const el = (tag, cls = '', text) => { const n = document.createElement(tag); n.className = cls; if (text != null) n.textContent = text; return n; };
const button = (text, cls = '') => { const n = el('button', cls, text); n.type = 'button'; return n; };
const icon = name => {
  const paths = {bell:'M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4',close:'m6 6 12 12M6 18 18 6',chat:'M21 11a8 8 0 0 1-8 8H8l-5 3 1-6a8 8 0 1 1 17-5Z',telegram:'M21.9 4.3 2.9 11.6c-1 .4-1 1.7.1 2l4.7 1.4 1.8 5.6c.3.9 1.4 1.1 2 .4l2.6-2.6 4.7 3.5c.8.6 1.9.1 2.1-.8l3-14.6c.2-1-.8-1.8-1.7-1.4ZM9.6 14.3l8.4-5.2-6.5 6.6-.4 3-1.5-4.4Z',check:'m5 12 4 4L19 6',users:'M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8M17 4a4 4 0 0 1 0 8m2 3a4 4 0 0 1 3 4v2'};
  const svg = document.createElementNS('http://www.w3.org/2000/svg','svg'); svg.setAttribute('viewBox','0 0 24 24'); svg.setAttribute('aria-hidden','true');
  const p = document.createElementNS(svg.namespaceURI,'path'); p.setAttribute('d',paths[name] || paths.bell); svg.append(p); return svg;
};
const fmt = at => { const d = new Date(at); return Number.isNaN(+d) ? '' : new Intl.DateTimeFormat(document.documentElement.lang || 'es',{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'}).format(d); };

export default function mount(cfg) {
  const onAccount=location.pathname.replace(/\/$/,'')===new URL(cfg.account||'/account',location.href).pathname.replace(/\/$/,'');
  const onMessages=location.pathname.replace(/\/$/,'')===new URL(cfg.messages||'/messages',location.href).pathname.replace(/\/$/,'');
  if ((!cfg.notifications&&!onAccount&&!onMessages) || document.getElementById('ultra-social-hub')) return;
  const css = el('link'); css.rel='stylesheet'; css.href=cfg.hubCss; document.head.append(css);
  const root = el('aside','ush'); root.id='ultra-social-hub'; root.setAttribute('aria-label','Actividad de tu comunidad');
  const dock=el('div','ush-dock'), inbox=button('','ush-launch'), bell=button('','ush-launch');
  let tg=null;
  if(cfg.telegram){tg=el('a','ush-launch ush-tg');tg.href=cfg.telegram;tg.target='_blank';tg.rel='noopener noreferrer';tg.setAttribute('aria-label','Seguir el canal de Telegram');tg.append(icon('telegram'));const dot=el('span','ush-tg-dot');dot.setAttribute('aria-hidden','true');tg.append(dot);}
  inbox.append(icon('chat')); inbox.setAttribute('aria-label','Abrir mensajes privados');
  bell.append(icon('bell')); bell.setAttribute('aria-label','Abrir notificaciones'); bell.setAttribute('aria-expanded','false'); bell.setAttribute('aria-controls','ush-panel');
  const badge=el('span','ush-count'); badge.hidden=true; bell.append(badge); if(tg)dock.append(tg);dock.append(inbox,bell);
  const panel=el('section','ush-panel'); panel.id='ush-panel'; panel.hidden=true; panel.setAttribute('aria-label','Notificaciones');
  const head=el('header','ush-head'), title=el('h2','','Tu comunidad'), close=button('','ush-icon'); close.append(icon('close')); closeIcon(close);close.setAttribute('aria-label','Cerrar notificaciones'); head.append(title,close);
  const toolbar=el('div','ush-toolbar'), unread=el('span','','Sin avisos pendientes'), all=button('Marcar como leído','ush-text'); toolbar.append(unread,all);
  const list=el('div','ush-feed'), status=el('p','ush-status'), older=button('Ver avisos anteriores','ush-more'); status.setAttribute('role','status'); older.hidden=true;
  panel.append(head,toolbar,list,older,status); const toasts=el('div','ush-toasts'); toasts.setAttribute('aria-live','polite'); toasts.setAttribute('aria-relevant','additions');
  dock.hidden=!cfg.notifications&&!tg;root.append(dock,panel,toasts); document.body.append(root);
  let csrf='', member=0, data=null, pending=false, initialized=false, failures=0, timer=0, cursor=null, history=[], maxSeen=0;
  let chat=null, chatSerial=0, inboxDialog=null, inboxUi=null, peopleUi=null;
  const dismissed=new Set();
  const errorText=error=>({unread:'Marca el aviso como leído antes de quitarlo.',auth:'Tu sesión ha caducado. Vuelve a entrar.',csrf:'La sesión de seguridad ha caducado. Recarga la página.',forbidden:'Los mensajes privados están disponibles entre amigos aceptados.',slow:'Espera unos segundos antes de volver a enviar.',repeat:'Ese mensaje ya se envió.',empty:'Escribe un mensaje.',long:'El mensaje supera los 2.000 caracteres.',invalid:'Esta solicitud ya se ha resuelto.',gone:'Este usuario ya no está disponible.'}[error.code] || 'No se pudo completar la acción. Inténtalo de nuevo.');
  async function api(path, payload, retry=true, signal) {
    const r=await fetch(cfg.socialApi+path,{credentials:'same-origin',cache:'no-store',signal,headers:{Accept:'application/json',...(payload!==undefined?{'Content-Type':'application/json','X-CSRF-Token':csrf}:{})},...(payload!==undefined?{method:'POST',body:JSON.stringify(payload)}:{})});
    const d=await r.json().catch(()=>({}));
    if(r.status===419&&payload!==undefined&&retry){await api('/notifications',undefined,false);return api(path,payload,false);}
    if (!r.ok) { const e=new Error('HTTP '+r.status); e.code=d.error || (r.status===401?'auth':'network'); throw e; } if (d.csrf) csrf=d.csrf; return d;
  }
  function toast(text, action, label='Abrir', kind='info') {
    const box=el('div','ush-toast '+kind), copy=el('p','',text), dismiss=button('','ush-icon'); dismiss.setAttribute('aria-label','Cerrar aviso'); closeIcon(dismiss); box.append(copy);
    if(action) { const go=button(label,'ush-text'); go.onclick=()=>{action();box.remove();}; box.append(go); }
    dismiss.onclick=()=>box.remove(); box.append(dismiss); toasts.prepend(box); while(toasts.children.length>3) toasts.lastElementChild.remove();
    let timeout=setTimeout(()=>box.remove(),10000); box.addEventListener('mouseenter',()=>clearTimeout(timeout)); box.addEventListener('focusin',()=>clearTimeout(timeout));
  }
  const describe=n=>n.type==='support_message'?'Tienes un nuevo mensaje de administración.':n.type==='episode_release'?`Ya está disponible el capítulo ${n.episodeRelease?.episode||''} de la temporada ${n.episodeRelease?.season||''} de «${n.episodeRelease?.name||'tu serie'}».`:n.type==='list_collaboration'?`${n.actor.name} te invita a colaborar en «${n.collaboration?.name||'una lista'}».`:n.community?`${n.actor.name} ${n.community.kind==='mention'?'te ha mencionado':'ha respondido a tu comentario'} en ${n.community.title}.`:n.type==='request_ready'?`Tu petición «${n.requestReady?.title||'Tu título'}» ya está disponible en ${n.requestReady?.language||'el idioma solicitado'}.`:n.type==='list_update'?`${n.actor.name} ha añadido ${n.listUpdate?.count||0} ${(n.listUpdate?.count||0)===1?'título nuevo':'títulos nuevos'} a «${n.listUpdate?.listName||'una lista que sigues'}».`:n.type==='recommendation'?`${n.actor.name} te recomienda «${n.recommendation?.target?.name||'una ficha'}».`:n.type==='recommendation_seen'?`${n.actor.name} ya ha visto «${n.recommendation?.target?.name||'tu recomendación'}».`:n.type==='mention'?`${n.actor.name} te ha citado en ${n.mention?.titleName||'una ficha'}.`:n.type==='list_rating' ? `${n.actor.name} ${n.rating?.updated?'ha actualizado su nota a':'te ha puesto una nota de'} ${Number(n.rating?.score||0).toLocaleString('es',{maximumFractionDigits:1})} en la lista «${n.rating?.listName||'tu lista'}».` : n.actor.name+({follow:' ha empezado a seguirte.',friend_request:' te ha enviado una solicitud de amistad.',friend_accepted:' ha aceptado tu solicitud de amistad.',message:' te ha enviado un mensaje privado.'}[n.type] || ' tiene novedades para ti.');
  function setOpen(open) { panel.hidden=!open; bell.setAttribute('aria-expanded',String(open)); if(open){poll();close.focus();} else bell.focus(); }
  async function mark(ids, through=0) { await api('/notifications/read',{ids,through}); const set=new Set(ids); for(const n of [...(data?.items||[]),...history])if(set.has(n.id)||through&&n.id<=through)n.read=true; await poll(); }
  async function view(n) {
    try { await mark([n.id]); if(n.type==='episode_release'&&n.episodeRelease){const target=new URL(n.episodeRelease.url,location.href);if(target.origin===location.origin)location.href=target.href;}else if(n.type==='list_collaboration'&&n.collaboration){const target=new URL(cfg.lists,location.href);target.searchParams.set('creador',n.collaboration.ownerId);target.searchParams.set('lista',n.collaboration.listId);target.searchParams.set('abrir','1');location.href=target.href;}else if(n.community){const target=new URL(n.community.url,location.href);if(target.origin===location.origin)location.href=target.href;}else if(n.type==='request_ready'){const href=String(n.requestReady?.url||'/peticiones');if((href.startsWith('/')&&!href.startsWith('//'))||new URL(href,location.href).origin===location.origin)location.href=href;}else if(n.type==='recommendation'||n.type==='recommendation_seen'){const href=String(n.recommendation?.target?.url||'');if(href.startsWith('/')&&!href.startsWith('//'))location.href=href;}else if(n.type==='list_update'){const target=new URL(cfg.lists,location.href);target.searchParams.set('lista',n.listUpdate?.listId||'');target.searchParams.set('creador',String(n.listUpdate?.ownerId||''));target.searchParams.set('nuevos',String(n.listUpdate?.id||''));target.searchParams.set('abrir','1');location.href=target.href;}else if(n.type==='mention'){const href=String(n.mention?.url||'');if((href.startsWith('/')&&!href.startsWith('//'))||/^https?:\/\//i.test(href))location.href=href;}else if(n.type==='support_message') await openChat('support'); else if(n.type==='message') await openChat(n.actor.id); else if(n.type==='list_rating') {const target=new URL(cfg.lists,location.href);target.searchParams.set('lista',n.rating?.listId||'');target.searchParams.set('creador',String(n.rating?.ownerId||member));location.href=target.href;} else location.href=n.actor.url; } catch(e){status.textContent=errorText(e);}
  }
  function render() {
    if(!data)return;
    const count=Number(data.unread)||0; badge.hidden=!count; badge.textContent=count>99?'99+':String(count); bell.setAttribute('aria-label',`Notificaciones: ${count} sin leer`);
    unread.textContent=count?`${count} ${count===1?'aviso pendiente':'avisos pendientes'}`:'Estás al día'; all.disabled=!count;
    const entries=[...new Map([...(data.items||[]),...history].filter(n=>!dismissed.has(n.id)).map(n=>[n.id,n])).values()].sort((a,b)=>b.id-a.id);
    // Keep keyboard focus stable while new events arrive; replace only when content changes.
    const signature=JSON.stringify(entries); if(list.dataset.signature===signature)return;
    const focusKey=document.activeElement?.dataset.ushFocus;
    list.replaceChildren(); list.dataset.signature=signature;
    if(!data.available) list.append(el('p','ush-empty','Los avisos estarán disponibles al completar la actualización del plugin.'));
    else if(!entries.length)list.append(el('div','ush-empty','Tu próxima conexión empieza aquí. Los nuevos seguidores, solicitudes y mensajes aparecerán en este panel.'));
    for(const n of entries) {
      const card=el('article','ush-event'+(!n.read?' is-unread':'')), avatar=el('a','ush-avatar',n.actor.name.slice(0,1).toUpperCase()); avatar.href=n.actor.url; avatar.setAttribute('aria-label',n.type==='support_message'?'Abrir mensajes de administración':'Perfil de '+n.actor.name);
      const copy=el('div','ush-event-copy'), open=button(describe(n),'ush-event-title'); open.dataset.ushFocus='open-'+n.id; open.onclick=()=>view(n);
      copy.append(open,el('time','',fmt(n.at)));
      if(n.type==='episode_release'&&n.episodeRelease){const release=n.episodeRelease,preview=button('Ver capítulo '+release.episode,'ush-soft');preview.onclick=()=>view(n);copy.append(preview);}
      if(n.type==='recommendation'||n.type==='recommendation_seen'){
        const rec=n.recommendation,target=rec?.target;
        if(target){const preview=button('','ush-discovery-target');preview.onclick=()=>view(n);const image=String(target.image||'');if((image.startsWith('/')&&!image.startsWith('//'))||/^https?:\/\//i.test(image)){const img=el('img');img.src=image;img.alt='';img.loading='lazy';img.onerror=()=>img.remove();preview.append(img);}const caption=el('span');caption.append(el('strong','',target.name),el('small','',target.meta||''));preview.append(caption);copy.append(preview);}
        if(n.type==='recommendation'&&rec){
          if(rec.message)copy.append(el('blockquote','ush-dedication',rec.message));
          const actions=el('div','ush-event-actions'),save=button(rec.saved?'Guardada en pendientes':'Guardar en pendientes','ush-soft'),seen=button(rec.seen?'Ya avisaste de que la has visto':'Ya la he visto · avisar','ush-soft'),reply=button('Responder','ush-text'),feedback=el('p','ush-recommend-status');feedback.setAttribute('role','status');save.disabled=!!rec.saved;seen.disabled=!!rec.seen;
          for(const [b,action]of [[save,'save'],[seen,'seen']]){b.dataset.ushFocus='rec-'+action+'-'+n.id;b.onclick=async()=>{save.disabled=seen.disabled=true;feedback.textContent='Guardando…';try{const r=await api('/recommendations/'+rec.id+'/'+action,{});if(action==='save'){rec.saved=true;toast('Guardada en «Recomendaciones pendientes».');window.dispatchEvent(new Event('ultra:lists-changed'));}else{rec.seen=true;toast('Tu amigo recibirá el aviso de que ya la has visto.');}n.read=true;feedback.textContent='';await poll();}catch(e){feedback.textContent=({lists_full:'Tienes el máximo de listas. Libera una para guardar recomendaciones.',list_full:'Tu lista de recomendaciones pendientes está llena.',gone:'Esta recomendación ya no está disponible.',forbidden:'Esta acción solo está disponible entre amigos aceptados.'}[e.code]||errorText(e));}finally{save.disabled=!!rec.saved;seen.disabled=!!rec.seen;}};}
          reply.onclick=()=>{setOpen(false);mark([n.id]).catch(()=>{});openChat(n.actor.id);};actions.append(save,seen,reply);copy.append(actions,feedback);
        }else if(n.type==='recommendation_seen'){const reply=button('Comentar con '+n.actor.name,'ush-text');reply.onclick=()=>{setOpen(false);mark([n.id]).catch(()=>{});openChat(n.actor.id);};copy.append(reply);}
      }else if(n.type==='list_update'&&n.listUpdate){const covers=button('','ush-update-covers');covers.setAttribute('aria-label','Ver novedades de '+n.listUpdate.listName);covers.onclick=()=>view(n);for(const item of n.listUpdate.items||[]){const source=String(item.i||'');if(!((source.startsWith('/')&&!source.startsWith('//'))||/^https?:\/\//i.test(source)))continue;const img=el('img');img.src=source;img.alt=item.t||'';img.loading='lazy';img.onerror=()=>img.remove();covers.append(img);}if(covers.children.length)copy.append(covers);}
      if(n.type==='friend_request' && n.actionable){
        const actions=el('div','ush-event-actions'),accept=button('Aceptar','ush-primary'),reject=button('Rechazar','ush-soft');
        for(const [btn,action] of [[accept,'accept'],[reject,'reject']]) { btn.dataset.ushFocus=action+'-'+n.id; btn.onclick=async()=>{
          accept.disabled=reject.disabled=true; status.textContent='';
          try{await api('/action',{action,id:n.actor.id}); n.actionable=false; n.read=true; window.dispatchEvent(new CustomEvent('ultra:relationship',{detail:{id:n.actor.id,status:action==='accept'?'friend':'none'}})); toast(action==='accept'?`Ahora tú y ${n.actor.name} sois amigos.`:'Solicitud rechazada.'); await poll();}
          catch(e){status.textContent=errorText(e);await poll();}finally{accept.disabled=reject.disabled=false;}
        }; } actions.append(accept,reject);copy.append(actions);
      } else if(!n.read){const read=button('Marcar leído','ush-text');read.dataset.ushFocus='read-'+n.id;read.onclick=()=>mark([n.id]).catch(e=>status.textContent=errorText(e));copy.append(read);}
      card.append(avatar,copy);
      if(n.read){
        const remove=button('','ush-event-dismiss');closeIcon(remove);remove.title='Quitar aviso leído';remove.setAttribute('aria-label','Quitar notificación de '+n.actor.name);remove.dataset.ushFocus='dismiss-'+n.id;
        remove.onclick=async e=>{e.preventDefault();e.stopPropagation();remove.disabled=true;status.textContent='';try{await api('/notifications/'+n.id+'/dismiss',{});dismissed.add(n.id);history=history.filter(item=>item.id!==n.id);if(data)data.items=data.items.filter(item=>item.id!==n.id);render();(list.querySelector('button')||close).focus({preventScroll:true});await poll();}catch(error){status.textContent=errorText(error);}finally{remove.disabled=false;}};
        card.append(remove);
      }
      list.append(card);
    }
    if(focusKey)list.querySelector(`[data-ush-focus="${focusKey}"]`)?.focus({preventScroll:true});
  }
  function removeReleases(test){if(data)data.items=data.items.filter(n=>!test(n.episodeRelease));history=history.filter(n=>!test(n.episodeRelease));render();poll();}
  window.addEventListener('uph:series-alerts-changed',e=>{if(e.detail?.enabled===false)removeReleases(release=>release&&release.titleId===Number(e.detail.titleId));});
  window.addEventListener('mpd:diary-changed',e=>{const ids=new Set((e.detail?.entries||[e.detail]).map(n=>Number(n?.target?.episodeId||n?.episodeId)).filter(Boolean));if(ids.size)removeReleases(release=>release&&ids.has(release.episodeId));});
  async function poll(){
    if(!cfg.notifications || pending || document.visibilityState==='hidden')return; pending=true;
    try{
      const d=await api('/notifications');
      if(member&&member!==d.memberId){history=[];cursor=null;initialized=false;dismissed.clear();closeChat();peopleUi?.dialog.close();}
      member=d.memberId;
      if(!initialized){
        initialized=true;maxSeen=Math.max(0,...d.items.map(n=>n.id));
        const only=d.unread===1?d.items.find(n=>!n.read):null;
        if(only)toast(describe(only),()=>['message','support_message'].includes(only.type)?view(only):setOpen(true),['message','support_message'].includes(only.type)?'Leer mensaje':'Ver aviso');
        else if(d.unread>0)toast(`Tienes ${d.unread} ${d.unread===1?'aviso pendiente':'avisos pendientes'} de tu comunidad.`,()=>setOpen(true),'Ver novedades');
      }else{
        const fresh=d.items.filter(n=>n.id>maxSeen&&!n.read&&!dismissed.has(n.id));maxSeen=Math.max(maxSeen,0,...d.items.map(n=>n.id));
        if(fresh.length>3)toast(`Tienes ${fresh.length} nuevas notificaciones.`,()=>setOpen(true),'Ver novedades');
        else for(const n of fresh.reverse())toast(describe(n),()=>['message','support_message'].includes(n.type)?view(n):setOpen(true),['message','support_message'].includes(n.type)?'Leer mensaje':'Ver aviso');
        for(const n of fresh)if(n.type==='friend_accepted'||n.type==='friend_request')window.dispatchEvent(new CustomEvent('ultra:relationship',{detail:{id:n.actor.id,status:n.type==='friend_accepted'?'friend':'incoming'}}));
      }
      data=d;if(!history.length)cursor=d.nextBefore; older.hidden=!cursor;status.textContent='';failures=0;render();
      if(inboxUi?.dialog.open)await refreshInbox(inboxUi);
    }catch(e){failures++;status.textContent=errorText(e);if(e.code==='auth'){clearTimeout(timer);dock.hidden=true;panel.hidden=true;data=null;history=[];list.replaceChildren();toasts.replaceChildren();closeChat();inboxDialog?.close();peopleUi?.dialog.close();}}
    finally{pending=false;}
  }
  let ticking=false;
  async function tick(){if(!cfg.notifications||ticking)return;ticking=true;clearTimeout(timer);try{await poll();}finally{ticking=false;if(!dock.hidden)timer=setTimeout(tick,Math.min(300000,Math.max(60,Number(cfg.notificationPoll)||60)*1000*2**Math.min(failures,5)));}}
  bell.onclick=()=>setOpen(panel.hidden); close.onclick=()=>setOpen(false);
  document.addEventListener('pointerdown',e=>{if(!panel.hidden&&!panel.contains(e.target)&&!bell.contains(e.target)) {panel.hidden=true;bell.setAttribute('aria-expanded','false');}});
  root.addEventListener('keydown',e=>{if(e.key==='Escape'&&!panel.hidden){e.stopPropagation();setOpen(false);}});
  all.onclick=async()=>{all.disabled=true;try{await mark([],Math.max(0,...(data?.items||[]).map(n=>n.id)));}catch(e){status.textContent=errorText(e);}finally{all.disabled=!data?.unread;}};
  older.onclick=async()=>{older.disabled=true;try{const d=await api('/notifications?before='+cursor);history.push(...d.items);cursor=d.nextBefore;older.hidden=!cursor;render();}catch(e){status.textContent=errorText(e);}finally{older.disabled=false;}};

  function dialogShell(label){
    const d=el('dialog','ush-dialog');d.setAttribute('aria-label',label);const h=el('header','ush-head'),name=el('h2','',label),x=button('','ush-icon');x.append(icon('close'));x.setAttribute('aria-label','Cerrar '+label);h.append(name,x);d.append(h);document.body.append(d);x.onclick=()=>d.close();dismissOnBackdrop(d);closeIcon(x);return {dialog:d,head:h,title:name};
  }
  function closeChat(){if(chat)chat.dialog.close();}
  function stopChat(ui){clearTimeout(ui.timer);ui.controller?.abort();}
  function scheduleChat(ui,delay=5000){
    clearTimeout(ui.timer);
    if(chat!==ui||!ui.dialog.open||ui.blocked||document.visibilityState==='hidden')return;
    ui.timer=setTimeout(async()=>{const more=await refreshChat(ui);scheduleChat(ui,more?0:Math.min(60000,5000*2**Math.min(ui.failures,4)));},delay);
  }
  async function openChat(id){
    id=id==='support'?'support':Number(id); if(!id)return;
    if(chat?.peerId===id&&chat.dialog.open){chat.input.focus();return;}
    const restore=document.activeElement;closeChat();inboxDialog?.close();peopleUi?.dialog.close();const serial=++chatSerial;
    const shell=dialogShell('Mensaje privado'),log=el('div','ush-chat-log'),note=el('p','ush-status','Cargando conversación…'),old=button('Ver mensajes anteriores','ush-more');
    log.setAttribute('role','log');log.setAttribute('aria-label','Conversación');log.setAttribute('aria-live','polite');note.setAttribute('role','status');old.hidden=true;
    const connection=el('span','ush-connection','Conectando…');connection.setAttribute('role','status');shell.head.insertBefore(connection,shell.head.lastElementChild);
    const jump=button('Nuevos mensajes ↓','ush-new-messages');jump.hidden=true;
    const form=el('form','ush-compose'),label=el('label','ush-sr','Escribe tu mensaje'),input=el('textarea');input.id='ush-message-body';label.htmlFor=input.id;input.maxLength=2000;input.required=true;input.rows=3;input.placeholder='Escribe un mensaje…';
    const footer=el('div','ush-compose-foot'),count=el('span','','0 / 2000'),send=el('button','ush-primary','Enviar mensaje');send.type='submit';send.disabled=true;input.disabled=true;footer.append(count,send);form.append(label,input,footer);
    const topic=id==='support'?el('select','ush-support-topic'):null;if(topic){topic.setAttribute('aria-label','Asunto de tu respuesta');form.prepend(topic);}
    const ui={...shell,topic,replyKey:null,peerId:id,log,input,send,note,old,form,jump,connection,messages:[],loading:false,blocked:false,loaded:false,cursor:0,timer:0,failures:0,sending:false,controller:null,restore};
    chat=ui;shell.dialog.append(old,log,jump,note,form);shell.dialog.showModal();
    shell.dialog.addEventListener('close',()=>{stopChat(ui);if(chat===ui){chat=null;chatSerial++;}shell.dialog.remove();if(!document.querySelector('dialog.ush-dialog[open]'))(ui.restore?.isConnected?ui.restore:inbox).focus?.({preventScroll:true});});
    jump.onclick=()=>{log.scrollTop=log.scrollHeight;jump.hidden=true;};
    log.addEventListener('scroll',()=>{if(log.scrollHeight-log.scrollTop-log.clientHeight<90)jump.hidden=true;});
    input.oninput=()=>{ui.replyKey=null;count.textContent=input.value.length+' / 2000';};
    old.onclick=async()=>{
      if(!ui.messages.length)return;old.disabled=true;
      try{const d=await api('/messages/'+id+'?before='+ui.messages[0].id);if(chat!==ui)return;const height=log.scrollHeight;ui.messages=[...new Map([...d.messages,...ui.messages].map(m=>[m.id,m])).values()].sort((a,b)=>a.id-b.id);paintChat(ui,false);log.scrollTop=log.scrollHeight-height;old.hidden=!(d.hasMore??d.messages.length===80);}
      catch(e){if(chat===ui)note.textContent=errorText(e);}finally{old.disabled=false;}
    };
    form.onsubmit=async e=>{
      e.preventDefault();const body=input.value.trim();if(!body||send.disabled)return;ui.sending=true;send.disabled=true;input.disabled=true;note.textContent='Enviando…';
      try{
        if(id==='support'&&!topic.value)throw Object.assign(Error('topic'),{code:'gone'});
        const selected=id==='support'?JSON.parse(topic.value):null;if(!ui.replyKey)ui.replyKey=crypto.randomUUID().replaceAll('-','');
        const result=await api('/messages/'+id,id==='support'?{body,key:ui.replyKey,kind:selected.kind,caseId:selected.id}:{body});ui.replyKey=null;if(chat!==ui)return;
        input.value='';count.textContent='0 / 2000';note.textContent='Mensaje enviado.';
        // Display our reply immediately, but only advance the receive cursor with server batches.
        if(result.id&&!ui.messages.some(m=>m.i
```

## Script externo `https://ultrapelishd.com/content/cache/assets/plugin/collections/social.js?v=1795377331` (200 · 42268c)
```js
import {askDialog} from './modal-ui.js';
const lang = (document.documentElement.lang || 'es').toLowerCase().startsWith('en') ? 'en' : 'es';
const t = lang === 'en' ? {
  community: 'Community', messages: 'Messages', search: 'Search members by name', searchHint: 'Filter the member directory by name.', directory: 'Registered members',
  noUsers: 'No members found.', loadMore: 'Load more', incoming: 'Friend requests', friends: 'Your contacts', blocked: 'Blocked members',
  emptyFriends: 'No contacts yet.', emptyRequests: 'No pending requests.', emptyBlocked: 'You have not blocked anyone.',
  add: 'Add contact', sent: 'Request sent', accept: 'Accept', reject: 'Decline', cancel: 'Cancel request',
  remove: 'Remove contact', view: 'View profile', message: 'Message', block: 'Block', unblock: 'Unblock',
  profile: 'Profile', sharedLists: 'Shared lists', noLists: 'This member has not shared any lists.',
  profileLoadError: 'Could not load this profile.',
  syncOff: 'List sharing is unavailable while Members sync is off.',
  private: 'Only me', friendsOnly: 'Contacts', public: 'Registered members',
  inbox: 'Inbox', noConversations: 'No conversations yet. Add a contact to start one.',
  chooseChat: 'Choose a contact to open a conversation.', startChat: 'Start chatting',
  placeholder: 'Write a message…', send: 'Send', loading: 'Loading…', unavailable: 'This profile is unavailable.',
  forbidden: 'Private messages are available between contacts only.', genericError: 'Something went wrong. Try again.',
  confirmRemove: 'Remove this contact?', confirmBlock: 'Block this member? This also removes the contact connection.',
  emptyMessage: 'Write a message first.', longMessage: 'Messages can be up to 2,000 characters.',
  slow: 'Please wait before sending another message.', repeat: 'That message was already sent.',
  avatarTitle: 'Choose an avatar', avatarHelp: 'Select a simple avatar for your profile.', avatarSave: 'Save avatar', avatarSaved: 'Avatar saved.',
} : {
  community: 'Comunidad', messages: 'Mensajes', search: 'Buscar usuarios por nombre', searchHint: 'Filtra el directorio por nombre.', directory: 'Usuarios registrados',
  noUsers: 'No se han encontrado usuarios.', loadMore: 'Cargar más', incoming: 'Solicitudes de amistad', friends: 'Mis contactos', blocked: 'Usuarios bloqueados',
  emptyFriends: 'Todavía no tienes contactos.', emptyRequests: 'No tienes solicitudes pendientes.', emptyBlocked: 'No has bloqueado a nadie.',
  add: 'Añadir contacto', sent: 'Solicitud enviada', accept: 'Aceptar', reject: 'Rechazar', cancel: 'Cancelar solicitud',
  remove: 'Eliminar contacto', view: 'Ver perfil', message: 'Enviar mensaje', block: 'Bloquear', unblock: 'Desbloquear',
  profile: 'Perfil', sharedLists: 'Listas compartidas', noLists: 'Este usuario no ha compartido ninguna lista.',
  profileLoadError: 'No se pudo cargar este perfil.',
  syncOff: 'No se pueden compartir listas mientras la sincronización de Members esté desactivada.',
  private: 'Solo yo', friendsOnly: 'Mis contactos', public: 'Usuarios registrados',
  inbox: 'Bandeja de entrada', noConversations: 'Aún no tienes conversaciones. Añade un contacto para empezar.',
  chooseChat: 'Elige un contacto para abrir la conversación.', startChat: 'Empezar a conversar',
  placeholder: 'Escribe un mensaje…', send: 'Enviar', loading: 'Cargando…', unavailable: 'Este perfil no está disponible.',
  forbidden: 'Solo puedes enviar mensajes privados a tus contactos.', genericError: 'Ha ocurrido un error. Inténtalo de nuevo.',
  confirmRemove: '¿Quieres eliminar este contacto?', confirmBlock: '¿Bloquear a este usuario? También se eliminará la conexión.',
  emptyMessage: 'Escribe un mensaje primero.', longMessage: 'Los mensajes pueden tener hasta 2.000 caracteres.',
  slow: 'Espera un momento antes de enviar otro mensaje.', repeat: 'Ese mensaje ya se ha enviado.',
  avatarTitle: 'Elige un avatar', avatarHelp: 'Selecciona un avatar sencillo para tu perfil.', avatarSave: 'Guardar avatar', avatarSaved: 'Avatar guardado.',
};

let config = {};
let csrf = '';
let state = { friends: [], incoming: [], blocked: [], unread: 0, requests: 0 };
let searchTimer = 0;

function node(tag, className = '', content = '') {
  const el = document.createElement(tag);
  if (className) el.className = className;
  if (content !== '') el.textContent = content;
  return el;
}

function profileHref(user) {
  const id = Number(user.id) || 0;
  const name = String(user.name || 'usuario').normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'usuario';
  return user.url || `${config.member}${name}-${id}`;
}

function link(href, text = '', className = '') {
  const el = node('a', className, text);
  el.href = href || '#';
  return el;
}

function button(label, action, id, cls = 'btn btn-soft', profile = '') {
  const el = node('button', cls, label);
  el.type = 'button';
  el.dataset.socialAction = action;
  if (id !== undefined) el.dataset.user = String(id);
  if (profile) el.dataset.profile = profile;
  return el;
}

function addStyle() {
  if (document.getElementById('mm-social-css')) return;
  const style = node('style');
  style.id = 'mm-social-css';
  style.textContent = [
    '.mms-page{padding-top:28px;padding-bottom:45px}.mms-head{display:flex;align-items:center;justify-content:space-between;gap:16px;flex-wrap:wrap;margin-bottom:20px}',
    '.mms-search{display:flex;gap:8px;margin:14px 0 22px}.mms-search input{flex:1;min-width:0;min-height:46px;padding:0 14px;border:1px solid var(--line);border-radius:7px;background:var(--bg-2);color:var(--fg)}',
    '.mms-panel{padding:18px;margin:14px 0;border:1px solid var(--line);border-radius:9px;background:var(--bg-2)}.mms-panel h2{margin:0 0 13px;font-size:19px;font-weight:800}',
    '.mms-users{display:grid;gap:9px}.mms-user{display:flex;align-items:center;gap:12px;padding:12px;border:1px solid var(--line);border-radius:8px;background:var(--bg-2)}.mms-user-name{flex:1;min-width:0;font-weight:800;overflow:hidden;text-overflow:ellipsis}.mms-actions{display:flex;align-items:center;gap:7px;flex-wrap:wrap}.mms-actions .btn{min-height:34px;padding:6px 10px;font-size:13px}',
    '.mms-directory-link{display:block;padding:12px 14px;border:1px solid var(--line);border-radius:8px;background:var(--bg-2);color:var(--fg);font-weight:750;text-decoration:none}.mms-directory-link:hover{border-color:var(--primary);color:var(--fg)}.mms-load-more{margin-top:14px}',
    '.mms-muted{color:var(--fg-3)}.mms-status{min-height:22px;margin:10px 0;color:var(--fg-3)}.mms-badge{display:inline-flex;align-items:center;justify-content:center;min-width:19px;height:19px;padding:0 5px;margin-left:5px;border-radius:999px;background:var(--primary);color:#fff;font-size:11px;line-height:1}',
    '.mms-avatar{width:56px;height:56px;flex:none;border-radius:50%;overflow:hidden}.mms-avatar-options{display:flex;gap:10px;flex-wrap:wrap;margin:14px 0}.mms-avatar-choice{display:flex;align-items:center;justify-content:center;width:52px;height:52px;padding:3px;border:2px solid transparent;border-radius:50%;background:transparent;cursor:pointer}.mms-avatar-choice[aria-pressed=true]{border-color:var(--primary)}.mms-avatar-choice svg{width:44px;height:44px}.mms-avatar-status{min-height:22px}',
    '.mms-lists{display:grid;gap:18px;margin-top:20px}.mms-list{padding:16px;border:1px solid var(--line);border-radius:9px;background:var(--bg-2)}.mms-list-head{display:flex;align-items:baseline;gap:10px;margin-bottom:13px}.mms-list-head h2{margin:0;font-size:19px}.mms-list-head small{color:var(--fg-3)}',
    '.mms-items{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:12px}.mms-item{overflow:hidden;border-radius:7px;background:var(--bg-3)}.mms-item>a:first-child{display:block;aspect-ratio:16/9;background:var(--bg-3)}.mms-item img,.mms-item-placeholder{display:block;width:100%;height:100%;object-fit:cover}.mms-item-placeholder{background:linear-gradient(135deg,var(--bg-3),var(--bg-2))}.mms-item-title{display:block;padding:9px 10px 11px;font-weight:700;line-height:1.25}',
    '.mms-chat-layout{display:grid;grid-template-columns:minmax(220px,300px) minmax(0,1fr);gap:14px;min-height:420px}.mms-inbox{align-self:start;padding:8px;border:1px solid var(--line);border-radius:9px;background:var(--bg-2)}.mms-inbox h2{padding:8px 8px 3px;font-size:18px}',
    '.mms-thread-link{display:block;padding:11px 10px;border-radius:7px;color:var(--fg);text-decoration:none}.mms-thread-link:hover,.mms-thread-link[aria-current=true]{background:var(--bg-3)}.mms-thread-top{display:flex;justify-content:space-between;gap:8px;font-weight:800}.mms-thread-last{display:block;margin-top:4px;color:var(--fg-3);font-size:13px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}',
    '.mms-chat{display:flex;flex-direction:column;min-height:420px;padding:16px;border:1px solid var(--line);border-radius:9px;background:var(--bg-2)}.mms-chat-head{display:flex;align-items:center;gap:12px;padding-bottom:12px;border-bottom:1px solid var(--line)}.mms-chat-head h2{flex:1;margin:0;font-size:19px}',
    '.mms-chat-log{display:flex;flex:1;flex-direction:column;gap:9px;max-height:55vh;min-height:240px;overflow:auto;padding:15px 2px}.mms-bubble{align-self:flex-start;max-width:min(80%,620px);padding:10px 12px;border-radius:12px;background:var(--bg-3);white-space:pre-wrap;overflow-wrap:anywhere}.mms-bubble.mine{align-self:flex-end;border:1px solid var(--primary)}.mms-bubble time{display:block;margin-top:5px;color:var(--fg-3);font-size:11px}',
    '.mms-compose{display:flex;gap:8px;align-items:flex-end;padding-top:11px;border-top:1px solid var(--line)}.mms-compose textarea{flex:1;min-height:44px;max-height:160px;padding:10px 12px;border:1px solid var(--line);border-radius:7px;background:var(--bg-3);color:var(--fg);resize:vertical}',
    '@media(max-width:760px){.mms-chat-layout{grid-template-columns:1fr}.mms-inbox{max-height:220px;overflow:auto}.mms-chat{min-height:380px}.mms-chat-log{max-height:45vh}.mms-user{align-items:flex-start;flex-wrap:wrap}.mms-user-name{flex-basis:calc(100% - 30px)}.mms-actions{width:100%}.mms-search{flex-wrap:wrap}.mms-search .btn{width:100%}}',
  ].join('');
  document.head.append(style);
}

async function request(url, options = {}, retry = true) {
  const headers = { Accept: 'application/json', ...(options.headers || {}) };
  const response = await fetch(url, { credentials: 'same-origin', cache: 'no-store', ...options, headers });
  const data = await response.json().catch(() => ({}));
  if (response.status === 419 && options.method === 'POST' && retry) {
    const fresh = await request(config.socialApi + '/notifications', {}, false);
    csrf = fresh.csrf || csrf;
    return request(url, {...options, headers:{...(options.headers||{}),'X-CSRF-Token':csrf}}, false);
  }
  if (response.status === 401) {
    location.href = config.login + '?next=' + encodeURIComponent(location.pathname + location.search);
    throw { status: 401, data };
  }
  if (!response.ok) throw { status: response.status, data };
  return data;
}

function post(path, data) {
  return request(config.socialApi + path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': csrf },
    body: JSON.stringify(data),
  }).then(result => {
    if(path==='/action') {
      window.dispatchEvent(new Event('ultra:social'));
      const text=result.result==='accepted'?'Amistad aceptada.':result.result==='pending'?'Solicitud de amistad enviada.':data.action==='reject'?'Solicitud rechazada.':data.action==='cancel'?'Solicitud cancelada.':'';
      if(text)window.dispatchEvent(new CustomEvent('ultra:toast',{detail:{text}}));
    }
    return result;
  });
}

async function refreshState() {
  const result = await request(config.socialApi);
  if (result.csrf) csrf = String(result.csrf);
  state = {
    friends: Array.isArray(result.friends) ? result.friends : [],
    incoming: Array.isArray(result.incoming) ? result.incoming : [],
    blocked: Array.isArray(result.blocked) ? result.blocked : [],
    unread: Number(result.unread) || 0,
    requests: Number(result.requests) || 0,
  };
  updateNav();
  return state;
}

function updateNav() {
  const nav = document.getElementById('nav');
  if (!nav) return;
  nav.querySelector('[data-social-nav="community"]')?.remove();
  nav.querySelector('[data-social-nav="messages"]')?.remove();
}

function page(titleText) {
  const main = document.getElementById('main');
  if (!main) return null;
  main.replaceChildren();
  const root = node('section', 'mms-page wrap');
  const head = node('header', 'mms-head');
  head.append(node('h1', 'h1', titleText));
  root.append(head);
  main.append(root);
  return root;
}

function panel(root, titleText) {
  const box = node('section', 'mms-panel');
  if (titleText) box.append(node('h2', '', titleText));
  root.append(box);
  return box;
}

function userLink(user, className = 'mms-user-name') {
  const link = node('a', className, user.name || t.profile);
  link.href = profileHref(user);
  return link;
}

function actionArea(...buttons) {
  const area = node('div', 'mms-actions');
  area.append(...buttons.filter(Boolean));
  return area;
}

function actionForStatus(user) {
  if (user.status === 'friend') {
    return actionArea(button(t.view, 'profile', user.id, 'btn btn-soft', profileHref(user)), button(t.message, 'message', user.id), button(t.remove, 'remove', user.id));
  }
  if (user.status === 'outgoing') {
    return actionArea(node('span', 'mms-muted', t.sent), button(t.cancel, 'cancel', user.id));
  }
  if (user.status === 'incoming') {
    return actionArea(button(t.accept, 'accept', user.id, 'btn btn-primary'), button(t.reject, 'reject', user.id));
  }
  return actionArea(button(t.add, 'request', user.id, 'btn btn-primary'), button(t.view, 'profile', user.id, 'btn btn-soft', profileHref(user)));
}

function renderUser(user, status) {
  const row = node('article', 'mms-user');
  if (status === 'blocked') {
    row.append(node('span', 'mms-user-name', user.name || t.profile));
    row.append(actionArea(button(t.unblock, 'unblock', user.id)));
  } else {
    row.append(userLink(user));
    row.append(actionForStatus({ ...user, status: status || user.status || 'none' }));
  }
  return row;
}

function renderCommunityState(root) {
  const sections = root.querySelector('.mms-community-sections');
  if (!sections) return;
  sections.replaceChildren();
  const reqBox = panel(sections, t.incoming);
  const reqList = node('div', 'mms-users');
  if (!state.incoming.length) reqList.append(node('p', 'mms-muted', t.emptyRequests));
  else state.incoming.forEach(user => reqList.append(renderUser({ ...user, status: 'incoming' })));
  reqBox.append(reqList);
  const friendBox = panel(sections, t.friends);
  const friendList = node('div', 'mms-users');
  if (!state.friends.length) friendList.append(node('p', 'mms-muted', t.emptyFriends));
  else state.friends.forEach(user => friendList.append(renderUser({ ...user, status: 'friend' })));
  friendBox.append(friendList);
  const blockBox = panel(sections, t.blocked);
  const blockList = node('div', 'mms-users');
  if (!state.blocked.length) blockList.append(node('p', 'mms-muted', t.emptyBlocked));
  else state.blocked.forEach(user => blockList.append(renderUser(user, 'blocked')));
  blockBox.append(blockList);
}

function directoryUser(user) {
  const link = node('a', 'mms-directory-link', user.name || t.profile);
  link.href = profileHref(user);
  return link;
}

function communityPage() {
  const root = page(t.community);
  if (!root) return;
  const searchBox = panel(root, t.directory);
  const form = node('form', 'mms-search');
  const input = node('input'); input.type = 'search'; input.placeholder = t.search; input.maxLength = 60; input.autocomplete = 'off'; input.setAttribute('aria-label', t.search);
  const searchButton = node('button', 'btn btn-primary', t.search); searchButton.type = 'submit';
  form.append(input, searchButton); searchBox.append(form);
  const results = node('div', 'mms-users'); results.append(node('p', 'mms-muted', t.loading)); searchBox.append(results);
  const more = node('button', 'btn btn-soft mms-load-more', t.loadMore); more.type = 'button'; more.hidden = true; searchBox.append(more);
  const sections = node('div', 'mms-community-sections'); root.append(sections); renderCommunityState(root);
  const status = node('p', 'mms-status'); status.setAttribute('aria-live', 'polite'); root.append(status);
  let pageNumber = 1;
  let currentQuery = '';
  let loading = false;
  let directorySequence = 0;
  async function loadDirectory(query = currentQuery, page = 1, append = false) {
    if (loading && append) return;
    const sequence = ++directorySequence;
    loading = true;
    currentQuery = query.trim();
    pageNumber = page;
    if (!append) { results.replaceChildren(node('p', 'mms-muted', t.loading)); more.hidden = true; }
    more.disabled = true;
    try {
      const data = await request(config.socialApi + '/users?q=' + encodeURIComponent(currentQuery) + '&page=' + page);
      if (sequence !== directorySequence) return;
      if (!append) results.replaceChildren();
      const users = Array.isArray(data.users) ? data.users : [];
      if (!append && !users.length) results.append(node('p', 'mms-muted', t.noUsers));
      else users.forEach(user => results.append(directoryUser(user)));
      more.hidden = !data.hasMore;
      more.disabled = false;
      if (data.hasMore) pageNumber = page;
    } catch {
      if (sequence !== directorySequence) return;
      if (!append) results.replaceChildren();
      results.append(node('p', 'mms-muted', t.genericError));
      more.hidden = true;
    } finally { if (sequence === directorySequence) loading = false; }
  }
  form.addEventListener('submit', event => { event.preventDefault(); clearTimeout(searchTimer); loadDirectory(input.value, 1, false); });
  input.addEventListener('input', () => { clearTimeout(searchTimer); searchTimer = setTimeout(() => loadDirectory(input.value, 1, false), 300); });
  more.addEventListener('click', () => loadDirectory(currentQuery, pageNumber + 1, true));
  loadDirectory();
  root.addEventListener('click', async event => {
    const btn = event.target.closest('[data-social-action]');
    if (!btn) return;
    const action = btn.dataset.socialAction; const id = Number(btn.dataset.user);
    if (action === 'profile') { location.href = btn.dataset.profile || `${config.member}${id}`; return; }
    if (action === 'message') { location.href = config.messages + '?with=' + id; return; }
    if (action === 'remove' && !(await askDialog(t.confirmRemove))) return;
    if (action === 'block' && !(await askDialog(t.confirmBlock))) return;
    btn.disabled = true;
    try {
      await post('/action', { action, id });
      await refreshState(); renderCommunityState(root);
      await loadDirectory(currentQuery, 1, false);
      status.textContent = '';
    } catch (error) { status.textContent = error.data?.error === 'slow' ? t.slow : t.genericError; }
    finally { btn.disabled = false; }
  });
}

function formatDate(value) {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  try { return new Intl.DateTimeFormat(lang === 'es' ? 'es-ES' : 'en-US', { dateStyle: 'short', timeStyle: 'short' }).format(date); }
  catch { return date.toLocaleString(); }
}

function renderSharedList(list) {
  const section = node('section', 'mms-list');
  const heading = node('header', 'mms-list-head'); heading.append(node('h2', '', list.name));
  const visibility = list.visibility === 'private' ? t.private : list.visibility === 'friends' ? t.friendsOnly : t.public;
  heading.append(node('small', '', visibility)); section.append(heading);
  const grid = node('div', 'mms-items');
  for (const item of Array.isArray(list.items) ? list.items : []) {
    const card = node('article', 'mms-item');
    const imageLink = node('a'); imageLink.href = item.u;
    if (item.i) { const img = node('img'); img.src = item.i; img.alt = ''; img.loading = 'lazy'; img.onerror = () => img.replaceWith(node('span', 'mms-item-placeholder')); imageLink.append(img); }
    else imageLink.append(node('span', 'mms-item-placeholder'));
    const titleLink = node('a', 'mms-item-title', item.t || item.u); titleLink.href = item.u;
    card.append(imageLink, titleLink);
    if (item.m) card.append(node('small', 'mms-muted', item.m));
    grid.append(card);
  }
  if (!list.items?.length) grid.append(node('p', 'mms-muted', t.noLists));
  section.append(grid); return section;
}

const AVATARS = ['blue', 'purple', 'green', 'orange', 'pink', 'teal', 'red', 'slate'];
const AVATAR_COLORS = { blue: '#3478d4', purple: '#8357c5', green: '#2f9d68', orange: '#dc7a28', pink: '#ce5d88', teal: '#168c91', red: '#c84b4b', slate: '#64748b' };

function avatarVisual(key = 'blue', className = 'mms-avatar') {
  const color = AVATAR_COLORS[key] || AVATAR_COLORS.blue;
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', '0 0 48 48');
  svg.setAttribute('class', className);
  svg.setAttribute('role', 'img');
  svg.setAttribute('aria-label', lang === 'es' ? 'Avatar genérico' : 'Generic avatar');
  const bg = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
  bg.setAttribute('cx', '24'); bg.setAttribute('cy', '24'); bg.setAttribute('r', '24'); bg.setAttribute('fill', color);
  const head = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
  head.setAttribute('cx', '24'); head.setAttribute('cy', '17'); head.setAttribute('r', '7'); head.setAttribute('fill', '#fff');
  const body = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  body.setAttribute('d', 'M9 42c1-8 7-13 15-13s14 5 15 13'); body.setAttribute('fill', '#fff');
  svg.append(bg, head, body);
  return svg;
}

async function avatarSettings() {
  const section = document.getElementById('mms-avatar-settings');
  if (!section) return;
  section.querySelector('[data-avatar-title]').textContent = t.avatarTitle;
  section.querySelector('[data-avatar-help]').textContent = t.avatarHelp;
  const options = section.querySelector('.mms-avatar-options');
  const save = section.querySelector('[data-avatar-save]');
  const status = section.querySelector('[data-avatar-status]');
  const buttons = new Map();
  let selected = 'blue';
  function select(key) {
    selected = key;
    for (const [avatar, buttonEl] of buttons) buttonEl.setAttribute('aria-pressed', String(avatar === selected));
  }
  for (const key of AVATARS) {
    const choice = node('button', 'mms-avatar-choice');
    choice.type = 'button';
    choice.setAttribute('aria-label', lang === 'es' ? 'Avatar ' + key : key + ' avatar');
    choice.setAttribute('aria-pressed', 'false');
    choice.append(avatarVisual(key, ''));
    choice.addEventListener('click', () => select(key));
    buttons.set(key, choice);
    options.append(choice);
  }
  save.textContent = t.avatarSave;
  save.addEventListener('click', async () => {
    save.disabled = true;
    status.textContent = '';
    try {
      await post('/avatar', { avatar: selected });
      status.textContent = t.avatarSaved;
    } catch { status.textContent = t.genericError; }
    finally { save.disabled = false; }
  });
  try {
    const data = await request(config.socialApi + '/avatar');
    if (data.csrf) csrf = String(data.csrf);
    select(AVATARS.includes(data.avatar) ? data.avatar : 'blue');
  } catch { status.textContent = t.genericError; }
}

async function profilePage() {
  const memberBase = new URL(config.member, location.href).pathname.replace(/\/$/, '') + '/';
  const routeKey = location.pathname.startsWith(memberBase) ? decodeURIComponent(location.pathname.slice(memberBase.length).split('/')[0]) : '';
  const id = Number(routeKey.match(/(?:^|-)(\d+)$/)?.[1] || (routeKey.match(/^\d+$/) ? routeKey : 0));
  const root = page(t.profile);
  if (!root || !id) return;
  root.classList.add('mpd-public-root');
  const suppressExtras = node('style'); suppressExtras.textContent = '.mpd-public-root .px-root{display:none!important}'; document.head.append(suppressExtras);
  const status = node('p', 'mms-status', t.loading); root.append(status);
  try {
    const response = await fetch(config.dashboardProfileApi + id, { credentials: 'same-origin', cache: 'no-store' }).then(async r => {
      const data = await r.json().catch(() => ({}));
      if (!r.ok) { const error = new Error(`HTTP ${r.status}`); error.status = r.status; error.data = data; error.endpoint = r.url; throw error; }
      return data;
    });
    if (response.csrf) csrf = String(response.csrf);
    if (response.self) { location.replace(config.account); return; }
    const assets = window.MPDDashboardAssets;
    if (!assets?.module) throw new Error('dashboard_module_unavailable');
    const dashboard = await import(assets.module);
    status.remove();
    dashboard.renderPublic(root, response
```

## Script externo `https://ultrapelishd.com/content/cache/assets/plugin/member-profile-dashboard/presence.js?v=1794007334` (200 · 819c)
```js
export default async function start(cfg){
  try{
    const tokenResponse=await fetch(cfg.token,{credentials:'same-origin',cache:'no-store',headers:{Accept:'application/json'}});
    if(!tokenResponse.ok)return;
    const {csrf}=await tokenResponse.json();if(!csrf)return;
    const heartbeat=()=>{
      if(document.visibilityState!=='visible')return;
      fetch(cfg.api,{method:'POST',credentials:'same-origin',keepalive:true,headers:{'Content-Type':'application/json','X-CSRF-Token':csrf},body:JSON.stringify({title:cfg.title})}).catch(()=>{});
    };
    heartbeat();const timer=setInterval(heartbeat,60000);
    document.addEventListener('visibilitychange',heartbeat);
    addEventListener('pagehide',()=>{clearInterval(timer);document.removeEventListener('visibilitychange',heartbeat)},{once:true});
  }catch{}
}

```

## Script externo `https://ultrapelishd.com/content/cache/assets/plugin/member-profile-extras/profiles.js?v=1793399588` (200 · 5199c)
```js
const el=(tag,cls,text)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text!=null)n.textContent=text;return n};
export default function start(cfg){const style=document.createElement('link');style.rel='stylesheet';style.href=cfg.css;document.head.append(style);const post=async(url,csrf,data)=>{const r=await fetch(url,{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json','X-CSRF-Token':csrf||''},body:JSON.stringify(data||{})});let d={};try{d=await r.json()}catch{}return [r.status,d]};const section=(title,arr)=>{const s=el('section','px-section');s.append(el('h2','h2',title));if(!arr?.length)s.append(el('p','px-muted','No hay elementos visibles.'));else{const ul=el('ul','px-list');arr.forEach(x=>{const li=el('li',''),a=el('a','',x.name);a.href=x.url;li.append(a);ul.append(li)});s.append(ul)}return s};const mountProfile=async()=>{const key=decodeURIComponent(location.pathname.split('/').filter(Boolean).at(-1)||'');const match=key.match(/(?:^|-)(\d+)$/)||key.match(/^(\d+)$/);if(!match)return;for(let i=0;i<40&&!document.querySelector('.mms-page');i++)await new Promise(r=>setTimeout(r,250));const host=document.querySelector('.mms-page');if(!host||host.querySelector('.px-root'))return;const root=el('div','px-root');host.append(root);try{const r=await fetch(`${cfg.api}/${match[1]}`,{credentials:'same-origin',cache:'no-store'}),d=await r.json();if(!r.ok)throw Error(`HTTP ${r.status}`);const h=el('div','px-head');h.append(el('h2','h2','Comunidad'));root.append(h);if(d.self===false){const b=el('button','btn btn-primary',d.isFollowing?'Dejar de seguir':'Seguir');b.onclick=async()=>{b.disabled=true;const [s,out]=await post(`${cfg.api}/follow/${d.id}`,d.csrf,{});b.disabled=false;if(s===200){d.isFollowing=out.following;b.textContent=d.isFollowing?'Dejar de seguir':'Seguir'}};root.append(b)}const counts=el('p','px-muted',`${d.counts.friends||0} amigos · ${d.counts.followers||0} seguidores · ${d.counts.following||0} seguidos · ${d.counts.comments||0} comentarios`);root.append(counts);if(d.friends)root.append(section('Amigos',d.friends));if(d.followers)root.append(section('Seguidores',d.followers));if(d.followingUsers)root.append(section('Siguiendo',d.followingUsers));if(d.comments){const s=el('section','px-section');s.append(el('h2','h2','Reseñas y comentarios'));if(!d.comments.length)s.append(el('p','px-muted','No hay reseñas visibles.'));for(const c of d.comments){const card=el('article','px-comment'),a=el('a','',c.title);a.href=c.url||'#';card.append(a,el('p','',c.body));s.append(card)}root.append(s)}}catch(e){console.error('Profile extras failed:',e);root.append(el('p','px-muted','No se pudieron cargar las secciones del perfil.'))}};const mountSettings=()=>{
 const root=document.querySelector('#profile-extras-settings');if(!root||root.dataset.privacyWired)return;root.dataset.privacyWired='1';
 const selects=[...root.querySelectorAll('[data-privacy]')],save=root.querySelector('[data-privacy-save]'),all=root.querySelector('[data-privacy-public]'),status=root.querySelector('[data-privacy-status]');let csrf='',revision=0,saving=false;
 const disable=value=>{selects.forEach(s=>s.disabled=value);if(save)save.disabled=value;if(all)all.disabled=value;};
 const endpoint=cfg.dashboard||cfg.social;
 const read=async()=>{const r=await fetch(endpoint,{credentials:'same-origin',cache:'no-store',headers:{Accept:'application/json'}}),d=await r.json();if(!r.ok||!d.csrf||!d.privacy||!['friends','followers','comments'].every(key=>['public','friends','private'].includes(d.privacy[key+'_visibility'])))throw Error('privacy');return d;};
 const load=async()=>{if(saving)return;const current=++revision;disable(true);status.textContent='Cargando privacidad…';try{const d=await read();if(current!==revision)return;csrf=d.csrf||'';for(const select of selects)select.value=d.privacy?.[select.dataset.privacy+'_visibility']||'public';status.textContent='';root.querySelector('[data-privacy-retry]')?.remove();disable(false);}catch{if(current===revision){status.textContent='No se pudieron cargar los ajustes de privacidad.';let retry=root.querySelector('[data-privacy-retry]');if(!retry){retry=el('button','btn btn-soft','Reintentar');retry.type='button';retry.dataset.privacyRetry='1';retry.onclick=()=>{retry.remove();load();};root.append(retry);}}}};
 if(all)all.onclick=()=>{selects.forEach(s=>s.value='public');status.textContent='Todo seleccionado en Público. Pulsa Guardar privacidad para aplicarlo.';};
 if(save)save.onclick=async()=>{if(saving)return;const data={};selects.forEach(s=>data[s.dataset.privacy]=s.value);saving=true;disable(true);status.textContent='Guardando privacidad…';try{let[code]=await post(cfg.settings||cfg.api+'/settings',csrf,data);if(code===419){const d=await read();csrf=d.csrf||'';[code]=await post(cfg.settings||cfg.api+'/settings',csrf,data);}if(code!==200)throw Error('save');status.textContent='Privacidad guardada.';}catch{status.textContent='No se pudo guardar. Tus selecciones se conservan para reintentar.';}finally{saving=false;disable(false);}};
 window.addEventListener('mpd:settings-open',load);load();
};if(cfg.enabled&&!window.MPDDashboardAssets)mountProfile();mountSettings()}

```

## Script externo `https://ultrapelishd.com/content/cache/assets/plugin/message-reports/message-reports.js?v=1793200826` (200 · 1912c)
```js
export default async function start(cfg){if(!cfg.enabled||!location.pathname.includes('/messages'))return;let csrf='';try{const r=await fetch(cfg.social);const d=await r.json();csrf=d.csrf||''}catch{return}const peer=Number(new URLSearchParams(location.search).get('with')||0);if(!peer)return;const labels={report:'Reportar mensaje',reported:'Reportado',reason:'Motivo (opcional)'};const decorate=async()=>{const log=document.querySelector('.mms-chat-log');if(!log)return;let data;try{const r=await fetch(`${cfg.social}/messages/${peer}`);if(!r.ok)return;data=await r.json()}catch{return}const bubbles=[...log.querySelectorAll('.mms-bubble')],messages=data.messages||[];const start=Math.max(0,messages.length-bubbles.length);bubbles.forEach((bubble,i)=>{const m=messages[start+i];if(!m||m.mine||bubble.dataset.reportControl)return;bubble.dataset.reportControl='1';const button=document.createElement('button');button.type='button';button.className='mms-report-message';button.textContent=labels.report;button.onclick=async()=>{let reason='';if(cfg.reasonRequired){reason=prompt(labels.reason)||'';if(!reason.trim())return}button.disabled=true;const r=await fetch(`${cfg.api}/${m.id}`,{method:'POST',headers:{'Content-Type':'application/json','X-CSRF-Token':csrf},body:JSON.stringify({reason})});if(r.ok)button.textContent=labels.reported;else{button.disabled=false;button.textContent='Error'}};bubble.append(button)})};await new Promise(r=>setTimeout(r,600));decorate();new MutationObserver(()=>decorate()).observe(document.body,{childList:true,subtree:true});setInterval(decorate,5000);const css=document.createElement('style');css.textContent='.mms-report-message{display:block;margin:6px 0 0 auto;padding:3px 7px;border:0;background:transparent;color:var(--fg-3,#aaa);font:inherit;font-size:.75rem;text-decoration:underline;cursor:pointer}.mms-report-message:disabled{opacity:.55}';document.head.append(css)}

```

