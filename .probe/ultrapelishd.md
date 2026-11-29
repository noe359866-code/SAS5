# Sonda 3: Imunify360 + player.js + APIs + Episodios en vivo
- Fecha: 2026-11-29T04:52:18.143Z

> [Imunify360 solved] status=302 cookies=["wssplashchk"] loc=https://ultrapelishd.com
## 1. Portada: status=200 len=187067 jarKeys=["wssplashchk"]
### main.js (`/content/cache/assets/theme/main.js?v=1795011868` · 200 · 3485c)
```js
/* MovieMaster "Cinema" theme. ES module (deferred). Budget 5 KB; features load on demand (player.js, lists.js, search.js). */
const $ = (s, c = document) => c.querySelector(s);
const $$ = (s, c = document) => [...c.querySelectorAll(s)];
const D = document.documentElement;
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
// Modules inherit main.js's ?v= (assets are cached as immutable: without it an updated module would never reach returning visitors)
const load = (f, ...a) => import(import.meta.url.replace('main.js', f)).then(m => m.init(...a)).catch(() => {});

// Mobile nav
$$('[data-nav-toggle]').forEach(b => b.addEventListener('click', () => {
  const open = $('#' + b.getAttribute('aria-controls')).classList.toggle('open');
  b.setAttribute('aria-expanded', String(open));
}));

// Header over the billboard: transparent at the top, solid once the page scrolls
const hdr = $('.hdr.tr');
if (hdr) {
  const f = () => hdr.classList.toggle('solid', scrollY > 40);
  f();
  addEventListener('scroll', f, { passive: true });
}

// Rails: arrow buttons scroll one "page"
$$('[data-rail]').forEach(b => b.addEventListener('click', () => {
  const r = $('.rail', b.parentElement);
  r.scrollBy({ left: Number(b.dataset.rail) * r.clientWidth * 0.9, behavior: reduce ? 'auto' : 'smooth' });
}));

// On-demand modules
if ($('[data-hero]')) load('hero.js', $('[data-hero]'), reduce);
if ($('.facade')) load('player.js');
if ($('#mm-this,#row-recent,.ep')) load('lists.js');
$$('form[data-suggest]').forEach(form => {
  const input = $('input[type=search]', form);
  if (!input) return;
  const go = () => load('search.js', form);
  input.addEventListener('focus', go, { once: true });
  input.addEventListener('input', go, { once: true });
});

// PWA install: the browser's prompt is offered from our own buttons (footer, My List), never as an unsolicited banner
let ask;
const inst = on => $$('[data-install]').forEach(x => { x.hidden = !on; });
addEventListener('beforeinstallprompt', e => { e.preventDefault(); ask = e; inst(1); });
addEventListener('appinstalled', () => { inst(0); ping('install'); });
$$('[data-install] button').forEach(b => b.addEventListener('click', () => { if (ask) { ask.prompt(); ask = null; inst(0); } }));

// PWA: register the service worker after load (never blocks rendering)
const sw = $('script[data-sw]')?.dataset.sw;
if (sw && 'serviceWorker' in navigator) addEventListener('load', () => navigator.serviceWorker.register(sw, { scope: '/' }).catch(() => {}));

// PWA figures for the admin, no cookies: a random id per device, sent on install and on the first open as an app each day
const ping = k => {
  try {
    const L = localStorage, d = new Date().toISOString().slice(0, 10), was = L['mm-pwa-' + k];
    if (!sw || (k === 'open' ? was === d : was)) return;
    L['mm-pwa-' + k] = d;
    const u = sw.replace(/sw(\.js)?$/, 'api/pwa/' + k + '/' + (L['mm-pwa'] ||= crypto.randomUUID().replace(/-/g, '')));
    if (navigator.sendBeacon) navigator.sendBeacon(u, new Blob([], { type: 'text/plain' })); else fetch(u, { method: 'POST', keepalive: true }).catch(() => {});
  } catch {}
};
if (navigator.standalone === true || matchMedia('(display-mode:standalone),(display-mode:minimal-ui)').matches) ping('open');
// Long overview on a phone: three lines, the rest on "Read more"
$$('[data-more]').forEach(b => b.addEventListener('click', () => { b.previousElementSibling.style.webkitLineClamp = 'unset'; b.remove(); }));

```
## Módulo `https://ultrapelishd.com/content/cache/assets/theme/player.js` (200 · 21231c)
```js
/* Facade players, audio/server menus, full screen and "next episode" (loaded by main.js only on pages with a player or trailer).
 * Everything is delegated on document: the episode page swaps its content in place (auto-next) and the player keeps
 * working without re-binding — and full screen survives because the .player element itself is never replaced. */
const $ = (s, c = document) => c.querySelector(s);
const $$ = (s, c = document) => [...c.querySelectorAll(s)];
let T = {}; try { T = JSON.parse($('#mm-i18n')?.textContent || '{}'); } catch {}
const pre = new Set();
const preconnect = h => { if (!h || pre.has(h)) return; pre.add(h); const l = document.createElement('link'); l.rel = 'preconnect'; l.href = 'https://' + h; document.head.appendChild(l); };
const beacon = f => {
  const u = f.dataset.beacon;
  if (!u || f.dataset.counted) return;
  f.dataset.counted = '1';
  if (navigator.sendBeacon) navigator.sendBeacon(u, new Blob([], { type: 'text/plain' })); else fetch(u, { method: 'POST', keepalive: true }).catch(() => {});
};
// "Coming soon": the site asks the Hub whether it can be played by now. Yes → reload once (the page cache was purged);
// queued on the Hub → ask again a few minutes later, while the page stays open.
const ask = (f, n = 0) => fetch(f.dataset.ask, { method: 'POST', credentials: 'same-origin', headers: { Accept: 'application/json' } })
  .then(r => r.ok ? r.json() : {}).catch(() => ({})).then(j => {
    if (!f.isConnected) return;
    if (j.available) {
      const k = 'mm-ask:' + location.pathname;
      try { if (sessionStorage.getItem(k)) return; sessionStorage.setItem(k, '1'); } catch { return; }
      location.reload();
    } else if (j.pending && n < 3) setTimeout(() => ask(f, n + 1), 200000);
  });
// The fallback API player only loads with this site's pass (a few minutes, signed by the server): ask for one, then set src
const withPass = el => {
  const at = el.dataset.pass, src = el.getAttribute('src');
  if (!at || !src) return;
  el.removeAttribute('src');
  fetch(at, { credentials: 'same-origin', headers: { Accept: 'application/json' } }).then(r => r.json()).catch(() => ({})).then(j => {
    let u = src; try { const x = new URL(src); if (j.pass) x.searchParams.set('pass', j.pass); u = x.toString(); } catch {}
    el.src = u;
  });
};
const play = f => {
  if (f.classList.contains('is-playing')) return;
  preconnect(f.dataset.host);
  const tpl = document.createElement('template');
  tpl.innerHTML = f.dataset.embed || '';
  const el = tpl.content.firstElementChild;
  if (!el) return;
  el.classList.add('embed');
  if (el.tagName === 'IFRAME') {
    el.removeAttribute('loading');
    try { const u = new URL(el.src); if (!u.searchParams.has('autoplay')) u.searchParams.set('autoplay', '1'); el.src = u.toString(); } catch {}
    withPass(el);
  }
  f.appendChild(tpl.content);
  f.classList.add('is-playing');
  const v = $('video', f); if (v) v.play().catch(() => {});
  beacon(f);
};
const press = (b, sel) => $$(sel, b.closest('.dd')).forEach(x => x.setAttribute('aria-pressed', String(x === b)));
const setValue = (dd, b) => { const v = $('.dd-v', dd); v.innerHTML = b.innerHTML; $('small', v)?.remove(); dd.removeAttribute('open'); };

// ---- full screen: the .player element (it survives auto-next's in-place swap) showing only the video — the audio/server bar
// stays on the page; iOS gets a fixed overlay
const isFs = p => document.fullscreenElement === p || p.classList.contains('is-fs');
// The overlay leaves the page behind free to scroll: on iPhone a swipe is the only thing that hides the browser's bars, and
// they come back every time the phone is turned. The page returns to where it was on the way out.
let fsY = 0;
const overlay = (p, on) => { if (on) fsY = scrollY; p.classList.toggle('is-fs', on); if (!on) scrollTo(0, fsY); };
const fullscreen = p => {
  if (isFs(p)) { document.fullscreenElement ? document.exitFullscreen() : overlay(p, false); return; }
  // phones: turn to landscape while in full screen (Android; the lock ends with the full screen). iPhone has neither.
  const land = () => { try { screen.orientation.lock('landscape').catch(() => {}); } catch {} };
  if (p.requestFullscreen) p.requestFullscreen().then(land, () => overlay(p, true)); else overlay(p, true);
};

// ---- next episode, Netflix style: when the credits start the card appears and counts down; "Cancel" keeps the credits and
// the countdown comes back once at the very end. Works with direct <video>, money-player and embeds that postMessage.
// Timing comes from the core (Settings → Player) as data-credits / data-wait on .player, so every theme and player share it.
// Exact timings (admin form, TheIntroDB, IntroDB) come from the facade's data-seg URL, asked once when playback starts:
// {intro: [[start, end]…], recap: [[start, end]…], credits: [start…], manual} in seconds
const seg = new Map();
const timings = p => {
  const u = $('.facade', p)?.dataset.seg;
  if (!u) return null;
  if (!seg.has(u)) { seg.set(u, null); fetch(u).then(r => r.ok ? r.json() : null).then(j => seg.set(u, j)).catch(() => {}); }
  return seg.get(u);
};
// The databases may have timed another cut of the episode: a credits time only counts if it falls in the final stretch of
// this video (what the admin typed is taken as is). Otherwise data-credits, and 0 = estimate: ~4 % of the running time
const credits = (p, dur) => {
  const t = timings(p), s = (t?.credits || []).find((s, i) => s < dur - 3 && ((!i && t.manual) || dur - s <= Math.max(dur * .15, 120)));
  return s ? dur - s : +p.dataset.credits || Math.min(90, Math.max(15, dur * .04));
};
// "Skip intro" / "Skip recap" while the video (ours or money-player's; iframes cannot be seeked) is inside one of those ranges
const skip = (p, v) => {
  const f = v.closest('.facade'), t = timings(p), cur = v.currentTime, dur = v.duration;
  let b = $('.sk', f), to = 0, k;
  if (t && dur > 60) for (const n of ['recap', 'intro']) for (const [s, e] of t[n] || []) if (cur >= s && cur < e - 1 && e <= dur * .6) { to = e; k = n; }
  if (!to) return b?.remove();
  if (!b) { b = document.createElement('button'); b.type = 'button'; b.className = 'btn sk'; f.appendChild(b); }
  b.dataset.to = to;
  b.textContent = T['skip_' + k] || 'Skip ' + k;
};
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
// No episode ends a minute after Play: an end / credits signal that early is noise (a short placeholder clip from a
// failing server, an ad or setup event of an embed) and, followed blindly, it skipped episode after episode in a chain
const early = p => p.mmT0 && Date.now() - p.mmT0 < 9e4;
// While the next episode is on its way the credits keep playing: no new card then (see goNext)
let swapped = false, busy = false;
const upNext = (p, end) => {
  const a = p && $('[data-next]', p), f = p && $('.facade', p);
  if (!a || !f || busy || early(p) || p.dataset.nxOff === '2' || (!end && p.dataset.nxOff)) return;
  const wait = +(p.dataset.wait ?? 8);
  let box = $('.nx', f);
  if (!box) {
    box = document.createElement('div');
    box.className = 'nx';
    box.setAttribute('role', 'dialog');
    box.setAttribute('aria-label', T.up_next || 'Next episode');
    box.innerHTML = (a.dataset.img ? '<img src="' + esc(a.dataset.img) + '" alt="" width="160" height="90">' : '')
      + '<div><small class="nx-l">' + esc(T.up_next || 'Next episode') + '</small><b>' + esc(a.dataset.name || '') + '</b>'
      + '<span class="nx-a"><button type="button" class="btn btn-play nx-go"><i style="animation-duration:' + wait + 's"></i>' + esc(T.play || 'Play') + '</button><button type="button" class="btn btn-grey nx-x">' + esc(T.cancel || 'Cancel') + '</button></span></div>';
    f.appendChild(box);
  }
  if (end) box.dataset.end = 1;
  if (!wait || box.dataset.t) return; // wait 0 = card only, the visitor decides
  let n = wait;
  // A card taken away with its player (next episode, server switch) must not go on counting: its countdown would
  // fire on whatever plays there now, once a second
  const tick = () => { if (!box.isConnected) return clearInterval(+box.dataset.t); $('.nx-l', box).textContent = (T.next_in || 'Next in :n s').replace(':n', n); if (n-- <= 0) goNext(p); };
  box.dataset.t = setInterval(tick, 1000);
  box.classList.add('run');
  tick();
};
const closeNext = (p, off) => { const b = $('.nx', p); if (b) { clearInterval(+b.dataset.t); b.remove(); } if (off) p.dataset.nxOff = off; };
// Card from the start of the credits; seeking back or replaying takes it (and its countdown) away again
const progress = (p, cur, dur) => { const left = dur - cur; if (left < 1) return; if (dur > 60 && left < credits(p, dur)) upNext(p, false); else closeNext(p); };

// Replace everything in `old` around the node `keep` with the children of `neu` around `mark`
const around = (old, neu, keep, mark) => {
  [...old.children].forEach(c => { if (c !== keep) c.remove(); });
  let before = true;
  [...neu.children].forEach(c => { if (c === mark) before = false; else if (before) old.insertBefore(c, keep); else old.appendChild(c); });
};

const goNext = async p => {
  const a = $('[data-next]', p), page = $('#ep-page');
  closeNext(p);
  if (!a || busy) return;
  if (!page || !page.contains(p)) { location.href = a.href; return; }
  busy = true;
  try {
    const r = await fetch(a.href, { credentials: 'same-origin' });
    if (!r.ok) throw 0;
    const doc = new DOMParser().parseFromString(await r.text(), 'text/html');
    const np = $('#ep-page', doc), npl = np && $('[data-player]', np), watch = p.closest('#watch'), nwatch = npl?.closest('#watch');
    if (!nwatch || !watch || watch.parentElement !== page || nwatch.parentElement !== np) throw 0;
    // Everything around the player comes from the next page; the .player node stays (full screen), only its content changes
    around(page, np, watch, nwatch);
    if (p.parentElement === watch && npl.parentElement === nwatch) around(watch, nwatch, p, npl);
    p.replaceChildren(...npl.childNodes);
    delete p.dataset.nxOff;
    p.mmT0 = Date.now();
    document.title = doc.title;
    history.pushState({ mm: 1 }, '', a.href);
    swapped = true;
    if (!$('.facade-play', p) && isFs(p)) fullscreen(p); // nothing to play there: don't leave the visitor in an empty full screen
    if (!isFs(p)) watch.scrollIntoView({ block: 'start' });
    import(import.meta.url.replace('player.js', 'lists.js')).then(m => m.init()).catch(() => {});
    $('.facade-play', p)?.click();
    busy = false;
  } catch { location.href = a.href; }
};

let css = false;
const style = () => {
  if (css) return; css = true;
  const s = document.createElement('style');
  s.textContent = '.dd-m{position:absolute;left:0;top:calc(100% + 6px);z-index:20;display:grid;min-width:max(100%,230px);max-height:min(60vh,340px);overflow:auto;padding:6px;border:1px solid var(--line);border-radius:10px;background:var(--bg-2);box-shadow:0 16px 40px rgba(0,0,0,.45);animation:nx-in .15s ease-out}'
    + '.dd-o{width:100%;min-height:46px;padding:0 10px;border-radius:6px;text-align:left}.dd-o:hover,.dd-o[aria-pressed=true]{background:var(--bg-3)}.dd-o small{color:var(--fg-3)}'
    + '[aria-pressed=true] :is(.lng-c,.srv-n){background:var(--primary);color:var(--on-primary)}.dd[open] .dd-b{border-color:var(--fg-3)}.dd[open] .dd-b::after{transform:translateY(-20%) rotate(-135deg)}'
    + '.player:is(:fullscreen,.is-fs){--bg-2:#1f1f1f;--bg-3:#2c2c2c;--fg:#fff;--fg-2:#d2d2d2;--fg-3:#a3a3a3;--line:#3a3a3a;display:flex;flex-direction:column;width:100%;height:100%;border-radius:0;background:#000;color:#fff;color-scheme:dark}'
    + '.player.is-fs{position:fixed;inset:0;z-index:200;width:auto;height:auto}@media (hover:hover){html:has(.is-fs){overflow:hidden}}'
    + '.player:is(:fullscreen,.is-fs) .facade{flex:1;min-height:0;aspect-ratio:auto}.player:is(:fullscreen,.is-fs) .facade video{object-fit:contain}'
    + '.player:is(:fullscreen,.is-fs) .pl-bar{display:none}'
    + '.nx{position:absolute;right:max(clamp(10px,2vw,24px),env(safe-area-inset-right));bottom:clamp(56px,7vw,84px);z-index:6;display:flex;gap:14px;align-items:center;max-width:calc(100% - 20px);padding:12px;border-radius:10px;background:rgba(20,20,20,.92);color:#fff;box-shadow:0 18px 50px rgba(0,0,0,.6);animation:nx-in .3s ease-out}'
    + '.facade .nx img{position:static;flex:none;width:160px;height:90px;border-radius:6px;object-fit:cover}.nx b{display:block;max-width:300px;margin:2px 0 10px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.nx-l{color:#bbb;font-size:12px;font-weight:800;letter-spacing:.04em;text-transform:uppercase}'
    + '.nx-a{display:flex;gap:8px}.nx .btn{min-height:42px;padding:0 16px;font-size:14px}.nx-go{position:relative;overflow:hidden}.nx-go i{position:absolute;inset:0;background:rgba(0,0,0,.18);transform:scaleX(0);transform-origin:left}.nx.run .nx-go i{animation:nx 8s linear forwards}'
    + '.sk{position:absolute;right:max(clamp(10px,2vw,24px),env(safe-area-inset-right));bottom:clamp(64px,7vw,92px);z-index:6;min-height:44px;padding:0 20px;border:1px solid rgba(255,255,255,.55);background:rgba(20,20,20,.82);color:#fff;font-size:15px;animation:nx-in .25s ease-out}@media (hover:hover){.sk:hover{background:#fff;color:#111}}'
    + '@keyframes nx{to{transform:scaleX(1)}}@keyframes nx-in{from{opacity:0;transform:translateY(12px)}}@media (max-width:600px){.facade .nx img{display:none}.nx{left:10px;right:10px;bottom:10px}.nx b{max-width:none}}';
  document.head.appendChild(s);
};

export function init() {
  style();
  $$('.facade[data-ask]').forEach(f => ask(f));
  document.addEventListener('pointerover', e => { const f = e.target.closest?.('.facade'); if (f) preconnect(f.dataset.host); }, { passive: true });
  document.addEventListener('mm:play', e => { const f = e.target.closest?.('.facade'); if (f) beacon(f); }); // plugins with their own player
  // …and their full-screen button asks for ours (the whole .player), so skip-ad and the next-episode card stay inside
  document.addEventListener('mm:fullscreen', e => { const p = e.target.closest?.('[data-player]'); if (p) { e.preventDefault(); fullscreen(p); } });
  // A player in the page ended up on another audio than the one chosen (that one had no server): the bar says what plays.
  // Nothing is reloaded — only the menus and the facade's data move to that language.
  document.addEventListener('mm:audio', e => {
    const p = e.target.closest?.('[data-player]'), b = p && $$('.lng', p).find(x => $('.lng-c', x)?.textContent === e.detail);
    if (!b || b.getAttribute('aria-pressed') === 'true') return;
    press(b, '.lng'); setValue(b.closest('.dd'), b);
    $$('.dd-s', p).forEach(d => { d.hidden = d.id !== b.dataset.panel; });
    const s = $('#' + b.dataset.panel + ' .srv[aria-pressed=true]', p) || $('#' + b.dataset.panel + ' .srv', p), f = $('.facade', p);
    if (s && f) Object.assign(f.dataset, { embed: s.dataset.embed, host: s.dataset.host, source: s.dataset.source, kind: s.dataset.kind });
  });
  document.addEventListener('click', e => {
    const t = e.target.closest?.('button, a, summary, .facade-poster');
    // clicking anywhere else closes an open menu
    $$('.dd[open]').forEach(d => { if (!d.contains(e.target) || (t && t.matches('summary') && t.parentElement !== d)) d.removeAttribute('open'); });
    if (!t) return;
    const p = t.closest('[data-player]'), f = t.closest('.facade') || (p && $('.facade', p));
    if (t.matches('.facade-play') || (t.matches('.facade-poster') && f)) return play(f);
    if (t.matches('.srv') && p) {
      press(t, '.srv'); setValue(t.closest('.dd'), t);
      const was = f.classList.contains('is-playing');
      closeNext(p);
      $$('.embed, .mp', f).forEach(x => x.remove());
      f.classList.remove('is-playing');
      Object.assign(f.dataset, { embed: t.dataset.embed, host: t.dataset.host, source: t.dataset.source, kind: t.dataset.kind });
      if (was) $('.facade-play', f).click();
    } else if (t.matches('.lng') && p) {
      // Audio: show that language's server menu and switch to its first server
      press(t, '.lng'); setValue(t.closest('.dd'), t);
      $$('.dd-s', p).forEach(d => { d.hidden = d.id !== t.dataset.panel; });
      $('#' + t.dataset.panel + ' .srv', p)?.click();
    } else if (t.matches('[data-fs]') && p) fullscreen(p);
    else if (t.matches('.sk')) { const v = $$('video', f).find(x => !x.closest('.mp-lay, .mp-ad')); if (v) { v.currentTime = +t.dataset.to; v.play().catch(() => {}); } t.remove(); }
    else if (t.matches('.nx-go')) { e.preventDefault(); goNext(p); }
    else if (t.matches('.nx-x')) closeNext(p, t.closest('.nx').dataset.end ? '2' : '1');
    else if (t.matches('[data-next]') && $('#ep-page')?.contains(t) && !e.ctrlKey && !e.metaKey && !e.shiftKey && isFs(p)) { e.preventDefault(); goNext(p); }
  });
  document.addEventListener('keydown', e => {
    if (e.key !== 'Escape') return;
    $$('.dd[open]').forEach(d => d.removeAttribute('open'));
    $$('.player.is-fs').forEach(p => overlay(p, false));
  });
  // <video>: ours or money-player's (never its ad) — media events don't bubble, so listen in the capture phase
  const vid = e => { const v = e.target; return v instanceof HTMLVideoElement && !v.closest('.mp-lay, .mp-ad') ? v.closest('[data-player]') : null; };
  document.addEventListener('ended', e => { if (e.target.duration > 60) upNext(vid(e), true); }, true);
  document.addEventListener('click', e => { const p = e.target.closest?.('.facade-play, .facade-poster')?.closest('[data-player]'); if (p) p.mmT0 = Date.now(); }, true);
  document.addEventListener('timeupdate', e => { const p = vid(e); if (p) { progress(p, e.target.currentTime, e.target.duration); skip(p, e.target); keep(p, e.target); } }, true);
  // Resume: the volume and the position of each movie / episode (by URL) stay in this browser, so a reload, a closed
  // tab, a failed server or a change of server picks up where it was. Finished (credits reached) → forgotten.
  const mem = (k, v) => { try { if (v === undefined) return JSON.parse(localStorage.getItem(k) || 'null'); localStorage.setItem(k, JSON.stringify(v)); } catch {} return null; };
  let kept = 0;
  const keep = (p, v, now) => {
    const t = Date.now(), cur = v.currentTime, dur = v.duration;
    if (!(dur > 60) || cur < 15 || (!now && t - kept < 4000)) return;
    kept = t;
    let all = mem('mm_pos') || {};
    if (dur - cur < Math.max(30, credits(p, dur))) delete all[location.pathname]; else all[location.pathname] = [Math.round(cur), t];
    const keys = Object.keys(all);
    if (keys.length > 150) all = Object.fromEntries(keys.sort((a, b) => all[b][1] - all[a][1]).slice(0, 100).map(k => [k, all[k]]));
    mem('mm_pos', all);
  };
  document.addEventListener('pause', e => { const p = vid(e); if (p) keep(p, e.target, true); }, true);
  document.addEventListener('loadedmetadata', e => {
    const v = e.target, s = vid(e) && mem('mm_vol'), t = vid(e) && (mem('mm_pos') || {})[location.pathname];
    if (s && s[2]) { v.volume = Math.min(1, Math.max(0, +s[0] || 0)); v.muted = !!s[1]; } // s[2]: saved since forced mutes are left out
    if (t && v.currentTime < 5 && t[0] < v.duration - 30) v.currentTime = t[0];
  }, true);
  // data-auto: a player muted the video because the browser refused sound; that is not the visitor's choice
  document.addEventListener('volumechange', e => { const v = e.target; if (!vid(e)) return; if (v.dataset.auto) delete v.dataset.auto; else mem('mm_vol', [v.volume, v.muted ? 1 : 0, 1]); }, true);
  // Embeds talk with postMessage: 'mm:hello' / 'mm:fullscreen' (see below), 'mm:credits' (offer the next episode now), 'mm:ended' / {event:'ended'} / {type:'complete'},
  // 'mm:next' (their own "next" button) or just their progress ({currentTime, duration}, also nested in .data)
  addEventListener('message', e => {
    const fr = $$('.facade iframe').find(i => i.contentWindow === e.source);
    if (!fr) return;
    let d = e.data; if (typeof d === 'string') { try { d = JSON.parse(d); } catch {} }
    const s = typeof d === 'string' ? d : String(d?.event || d?.type || d?.name || '');
    const p = fr.closest('[data-player]');
    if (!p) return;
    // A player that says hello lets us own full screen: its button then asks with 'mm:fullscreen' (the click inside the
    // iframe counts as a user gesture here), so the next episode never drops out of it
    if (s === 'mm:hello') e.source.postMessage('mm:host', '*');
    else if (s === 'mm:fullscreen') fullscreen(p);
    else if (s === 'mm:next') goNext(p);
    // Whole words only: 'adComplete', 'setupComplete', 'loadFinished'… are not the end of the episode
    else if (/^(mm:)?credits$/i.test(s)) upNext(p, false);
    else if (/^(mm:)?(video[_-]?)?(ended|complete|completed|finish|finished)$/i.test(s)) upNext(p, true);
    else { const x = d?.data?.duration ? d.data : d; if (+x?.duration > 0) progress(p, +(x.currentTime ?? x.seconds), +x.duration); }
  });
  addEventListener('popstate', () => { if (swapped) location.reload(); });
  // Deep link "#watch" (Play buttons): bring the player into view
  if (location.hash === '#watch') $('[data-player] .facade')?.scrollIntoView({ block: 'center' });
}

```
## Módulo `https://ultrapelishd.com/content/cache/assets/theme/search.js` (200 · 4888c)
```js
/* Realtime search suggestions (loaded lazily by main.js on first focus). ARIA combobox, keyboard nav, debounce.
 * The dropdown's CSS ships here, not in the inline critical CSS: nothing of it can paint before this module runs. */
document.head.insertAdjacentHTML('beforeend', '<style>.suggest{position:absolute;left:0;right:0;top:100%;z-index:60;min-width:320px;margin-top:6px;max-height:70vh;overflow:auto;padding:6px;border:1px solid var(--line);border-radius:6px;background:var(--bg-2);color:var(--fg);box-shadow:0 30px 80px rgba(0,0,0,.5)}.suggest[hidden]{display:none}'
  + '.suggest-h{padding:8px 10px 4px;font-size:11px;font-weight:800;text-transform:uppercase;letter-spacing:.06em;color:var(--fg-3)}'
  + '.suggest a{display:flex;align-items:center;gap:10px;min-height:44px;padding:6px 10px;border-radius:4px;font-size:14px}.suggest a:hover,.suggest a[aria-selected=true]{background:var(--bg-3)}'
  + '.suggest img{width:34px;height:51px;flex:none;border-radius:3px;object-fit:cover}.suggest small{margin-left:auto;color:var(--fg-3)}'
  + '@media (max-width:767px){.suggest{min-width:0}}</style>');

export function init(form) {
  const input = form.querySelector('input[type=search]');
  const box = form.querySelector('.suggest');
  const api = form.dataset.suggest;
  if (!input || !box || !api) return;
  let i18n = {}; try { i18n = JSON.parse(document.getElementById('mm-i18n')?.textContent || '{}'); } catch {}
  let timer, ctrl, items = [], active = -1, last = '';
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const mark = (text, q) => { const i = text.toLowerCase().indexOf(q.toLowerCase()); return i < 0 ? esc(text) : esc(text.slice(0, i)) + '<b>' + esc(text.slice(i, i + q.length)) + '</b>' + esc(text.slice(i + q.length)); };
  const close = () => { box.hidden = true; input.setAttribute('aria-expanded', 'false'); active = -1; };
  const open = () => { box.hidden = false; input.setAttribute('aria-expanded', 'true'); };
  const render = (d, q) => {
    let html = '';
    const sec = (title, list, fn) => { if (list && list.length) html += '<div class="suggest-h">' + esc(title) + '</div>' + list.map(fn).join(''); };
    sec(i18n.titles || 'Titles', d.titles, t => '<a href="' + esc(t.url) + '" role="option">' + (t.poster ? '<img src="' + esc(t.poster) + '" alt="" width="34" height="51" loading="lazy">' : '') + '<span>' + mark(t.title, q) + (t.year ? ' <span style="color:var(--fg-3)">(' + esc(t.year) + ')</span>' : '') + (t.type === 'series' ? ' · ' + esc(i18n.series || 'Series') : '') + '</span>' + (t.rating ? '<small>★ ' + esc(t.rating) + '</small>' : '') + '</a>');
    sec(i18n.people || 'People', d.people, p => '<a href="' + esc(p.url) + '" role="option">' + (p.photo ? '<img src="' + esc(p.photo) + '" alt="" width="34" height="51" loading="lazy">' : '') + '<span>' + mark(p.name, q) + '</span><small>' + (p.count || 0) + '</small></a>');
    sec(i18n.genres || 'Genres', d.genres, g => '<a href="' + esc(g.url) + '" role="option">#&nbsp;<span>' + mark(g.name, q) + '</span></a>');
    if (!html) { close(); box.innerHTML = ''; return; }
    html += '<a href="' + esc(form.action) + '?q=' + encodeURIComponent(q) + '" role="option" style="font-weight:800">' + esc((i18n.all_results || 'All results for ":q"').replace(':q', q)) + ' ›</a>';
    box.innerHTML = html; items = [...box.querySelectorAll('[role=option]')]; active = -1; open();
  };
  const fetchIt = q => {
    if (ctrl) ctrl.abort();
    ctrl = new AbortController();
    fetch(api + '?q=' + encodeURIComponent(q), { signal: ctrl.signal, headers: { Accept: 'application/json' } }).then(r => r.json()).then(d => { if (input.value.trim() === q) render(d, q); }).catch(() => {});
  };
  input.addEventListener('input', () => {
    const q = input.value.trim();
    clearTimeout(timer);
    if (q.length < 2) { close(); last = ''; return; }
    if (q === last) return;
    last = q;
    timer = setTimeout(() => fetchIt(q), 160);
  });
  input.addEventListener('keydown', e => {
    if (box.hidden || !items.length) return;
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      active = (active + (e.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length;
      items.forEach((it, i) => it.setAttribute('aria-selected', String(i === active)));
      items[active].scrollIntoView({ block: 'nearest' });
    } else if (e.key === 'Enter' && active >= 0) { e.preventDefault(); items[active].click(); }
    else if (e.key === 'Escape') close();
  });
  input.addEventListener('focus', () => { if (box.innerHTML && input.value.trim().length >= 2) open(); });
  document.addEventListener('click', e => { if (!form.contains(e.target)) close(); });
  if (input.value.trim().length >= 2 && document.activeElement === input) input.dispatchEvent(new Event('input'));
}

```
## Módulo `https://ultrapelishd.com/content/cache/assets/theme/lists.js` (200 · 5024c)
```js
/* "Continue watching", "My List" and watched episodes — stored only in this browser (localStorage), so pages stay fully cacheable.
 * The inline pre-paint script adds html.has-recent / html.has-list so the home reserves the rows' space (no CLS). */
const get = k => { try { return JSON.parse(localStorage.getItem(k) || '[]'); } catch { return []; } };
const put = (k, v, max = 20) => { try { localStorage.setItem(k, JSON.stringify(v.slice(0, max))); } catch {} };
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const path = u => { try { return new URL(u, location.href).pathname; } catch { return u; } };
// Episode pages say so (data-e) and name their series (data-b). Without that (another theme, older entries) the shape
// decides, never the words, which every site renames: …/{series}/{slug}/{season}/1[-key]/{episode}/2[-key]
const EP = /^(\/(?:[^/]+\/)*[^/]+\/[^/]+)\/[^/]+\/\d+(?:-[a-z0-9-]*)?\/[^/]+\/\d+(?:-[a-z0-9-]*)?\/?$/;
const isEp = x => !!x.e || EP.test(path(x.u));
const base = x => (x.b ? path(x.b) : path(x.u).replace(EP, '$1'));

const card = x => '<a class="cd" href="' + esc(x.u) + '">' + (x.i ? '<img src="' + esc(x.i) + '" alt="" width="480" height="270" loading="lazy" decoding="async">' : '<span class="ph"></span>')
  + '<span class="cd-t">' + esc(x.t) + '</span><span class="cd-m"><span>' + esc(x.m) + '</span></span></a>';

const row = (id, key) => {
  const el = document.getElementById(id);
  if (!el) return 0;
  const items = get(key);
  if (!items.length) { el.hidden = true; document.documentElement.classList.remove(key === 'mm_list' ? 'has-list' : 'has-recent'); return 0; }
  el.innerHTML = '<div class="row-h"><h2 class="row-t">' + esc(el.dataset.title) + '</h2></div><div class="' + (el.dataset.grid !== undefined ? 'grid wrap' : 'rail') + '">' + items.map(card).join('') + '</div>';
  el.hidden = false;
  el.querySelectorAll('img').forEach(img => img.addEventListener('error', () => prune(img), { once: true }));
  return items.length;
};

// A broken image usually means the title was deleted (or re-imported with new art): drop dead entries, keep live ones with a placeholder
const prune = img => {
  const a = img.closest('a'), u = a.getAttribute('href');
  img.replaceWith(Object.assign(document.createElement('span'), { className: 'ph' }));
  fetch(u, { method: 'HEAD' }).then(r => {
    if (r.status !== 404 && r.status !== 410) return;
    ['mm_recent', 'mm_list'].forEach(k => put(k, get(k).filter(x => x.u !== u)));
    a.remove();
  }).catch(() => {});
};

export function init() {
  // Episode hover/current play overlay (hover-only decoration: kept out of the 20 KB critical CSS, see ADR-036)
  if (document.querySelector('.ep') && !document.getElementById('mm-ep-css')) {
    const s = document.createElement('style');
    s.id = 'mm-ep-css';
    s.textContent = '.ep-p{position:absolute;inset:0;display:grid;place-items:center;background:rgba(0,0,0,.35);color:#fff;opacity:0;transition:opacity .2s}.ep-p svg{border:2px solid;border-radius:50%;background:rgba(0,0,0,.4)}.ep:hover .ep-p,.ep.on .ep-p{opacity:1}';
    document.head.appendChild(s);
  }
  const me = document.getElementById('mm-this');
  if (me) {
    const d = me.dataset;
    const item = d.e ? { u: d.u, t: d.t, i: d.i, m: d.m, e: 1, b: d.b } : { u: d.u, t: d.t, i: d.i, m: d.m };
    const b = base(item);
    const recent = get('mm_recent');
    // Episodes and titles of the same series collapse into one entry; opening the series page keeps the last episode watched
    const prev = recent.find(x => base(x) === b);
    put('mm_recent', [prev && isEp(prev) && !isEp(item) ? prev : item, ...recent.filter(x => base(x) !== b)]);
    if (isEp(item)) put('mm_seen', [path(d.u), ...get('mm_seen').filter(u => u !== path(d.u))], 500);

    // Series page: "Play" → "Resume S02E03" when this browser has watched an episode
    const play = document.querySelector('[data-resume]');
    if (play && prev && isEp(prev)) {
      play.href = prev.u;
      play.querySelector('span').textContent = play.dataset.resume + ' ' + String(prev.m || '').split(' · ')[0];
    }

    const btn = document.querySelector('[data-mylist]');
    if (btn) {
      const has = () => get('mm_list').some(x => x.u === d.u);
      const paint = () => { const on = has(); btn.textContent = on ? btn.dataset.on : btn.dataset.off; btn.setAttribute('aria-pressed', String(on)); };
      paint();
      btn.addEventListener('click', () => { put('mm_list', has() ? get('mm_list').filter(x => x.u !== d.u) : [item, ...get('mm_list')]); paint(); });
    }
  }
  // Watched episodes get a progress bar on their thumbnail
  const seen = new Set(get('mm_seen'));
  if (seen.size) document.querySelectorAll('a.ep').forEach(a => { if (seen.has(path(a.href))) a.classList.add('seen'); });

  const n = row('row-recent', 'mm_recent') + row('row-list', 'mm_list');
  const empty = document.getElementById('mm-empty');
  if (empty) empty.hidden = n > 0;
}

```
## 2. /api/suggest?q=Deadpool (200 · ct=application/json; charset=UTF-8)
```json
{"titles":[{"title":"Deadpool & Wolverine","url":"/movie/deadpool-wolverine-2024","year":2024,"type":"movie","poster":"https://image.tmdb.org/t/p/w185/6aY3OzCIdxoBMYdiH5s17rWFFFA.jpg","rating":7.5999999999999996447286321199499070644378662109375},{"title":"Deadpool 2","url":"/movie/deadpool-2-2018","year":2018,"type":"movie","poster":"https://image.tmdb.org/t/p/w185/84NUrv5kuMUDDlOPqi97KGJMdLm.jpg","rating":7.5},{"title":"Deadpool","url":"/movie/deadpool-2016","year":2016,"type":"movie","poster":"https://image.tmdb.org/t/p/w185/3TUYy0XvhPQBhrXJwRIaOoYFOBO.jpg","rating":7.5999999999999996447286321199499070644378662109375},{"title":"Había una vez un Deadpool","url":"/movie/habia-una-vez-un-deadpool-2018","year":2018,"type":"movie","poster":"https://image.tmdb.org/t/p/w185/yNfYRHMiXwkOxhBgRtZUnKrdXpz.jpg","rating":7.0999999999999996447286321199499070644378662109375}],"people":[],"genres":[]}
```
## 2. /api/suggest?q=Breaking Bad (200 · ct=application/json; charset=UTF-8)
```json
{"titles":[{"title":"Breaking Bad","url":"/series/breaking-bad","year":2008,"type":"series","poster":"https://image.tmdb.org/t/p/w185/anFx9aTOOYqgS3v7x3R84Kz67ly.jpg","rating":9},{"title":"El Camino: Una película de Breaking Bad","url":"/movie/el-camino-una-pelicula-de-breaking-bad-2019","year":2019,"type":"movie","poster":"https://image.tmdb.org/t/p/w185/hoWADuvXs3Ua4AXBAiZYnppTupO.jpg","rating":7.0999999999999996447286321199499070644378662109375},{"title":"Better Call Saul","url":"/series/better-call-saul","year":2015,"type":"series","poster":"https://image.tmdb.org/t/p/w185/fC2HDm5t0kHl7mTm7jxMR31b7by.jpg","rating":8.699999999999999289457264239899814128875732421875}],"people":[],"genres":[]}
```
## 2. /api/suggest?q=Solo Leveling (200 · ct=application/json; charset=UTF-8)
```json
{"titles":[{"title":"Solo Leveling","url":"/series/solo-leveling","year":2024,"type":"series","poster":"https://image.tmdb.org/t/p/w185/eCD7WS9h4lCT8N4Xavc9u8R1IGk.jpg","rating":8.699999999999999289457264239899814128875732421875},{"title":"SOLO LEVELING -segundo despertar-","url":"/movie/solo-leveling-segundo-despertar-2024","year":2024,"type":"movie","poster":"https://image.tmdb.org/t/p/w185/diPEcLFEb1uuUpApol1Bit6ck3l.jpg","rating":7.20000000000000017763568394002504646778106689453125}],"people":[],"genres":[]}
```
## 3. /movie/deadpool-wolverine-2024 (200 · len=130780 · jarKeys=["wssplashchk"])
### HTML alrededor de `data-player` (12 000 chars):
```html
 class="uph-watch-dialog" aria-label="Tu diario de visionado"><form method="dialog"><button type="submit" aria-label="Cerrar vista del diario"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 6 12 12M18 6 6 18"/></svg></button></form><img alt=""></dialog></section>        <div class="player" data-player data-credits="0" data-wait="8"><div class="facade" data-embed="watch-api-8382b57bf3739ad6689401dc5ad2c2c0ee86f7431cc90975df55e74bd17dfad7" data-host="" data-source="0" data-kind="embed" data-beacon="/api/view/366" data-seg="/api/segments/366"><picture class="facade-poster"><img src="https://image.tmdb.org/t/p/w1280/by8z9Fe8y7p4jo2YlW2SZDnptyT.jpg" srcset="https://image.tmdb.org/t/p/w300/by8z9Fe8y7p4jo2YlW2SZDnptyT.jpg 300w, https://image.tmdb.org/t/p/w780/by8z9Fe8y7p4jo2YlW2SZDnptyT.jpg 780w, https://image.tmdb.org/t/p/w1280/by8z9Fe8y7p4jo2YlW2SZDnptyT.jpg 1280w" sizes="(max-width: 1100px) 100vw, 1100px" width="1280" height="720" alt="Deadpool &amp; Wolverine" loading="lazy" decoding="async"></picture><button type="button" class="facade-play" aria-label="Reproducir: Deadpool &amp; Wolverine"><svg viewBox="0 0 24 24" width="42" height="42" aria-hidden="true"><path d="M8.5 6.3v11.4c0 .8.9 1.3 1.6.9l9-5.7c.6-.4.6-1.3 0-1.7l-9-5.7c-.7-.4-1.6.1-1.6.9z" fill="currentColor"/></svg></button></div><div class="pl-bar"><details class="dd dd-a"><summary class="dd-b"><span class="dd-l">Audio</span><span class="dd-v"><span class="lng-c">LAT</span><span class="dd-t">Latino</span></span></summary><div class="dd-m"><button type="button" class="dd-o lng" aria-pressed="true" data-panel="lp-latino"><span class="lng-c">LAT</span><span class="dd-t">Latino</span><small>1</small></button><button type="button" class="dd-o lng" aria-pressed="false" data-panel="lp-castellano"><span class="lng-c">ESP</span><span class="dd-t">Castellano</span><small>1</small></button><button type="button" class="dd-o lng" aria-pressed="false" data-panel="lp-subtitulado"><span class="lng-c">SUB</span><span class="dd-t">Subtitulado</span><small>1</small></button></div></details><div class="dd is-one dd-s" id="lp-latino" style="display:none"><div class="dd-b"><span class="dd-l">Servidor</span><span class="dd-v"><span class="srv-n">1</span><span class="dd-t">Automático</span></span></div><div hidden><button type="button" class="dd-o srv" aria-pressed="true" data-embed="watch-api-8382b57bf3739ad6689401dc5ad2c2c0ee86f7431cc90975df55e74bd17dfad7" data-host="" data-source="0" data-kind="embed"><span class="srv-n">1</span><span class="dd-t">Automático</span></button></div></div><div class="dd is-one dd-s" id="lp-castellano" hidden style="display:none"><div class="dd-b"><span class="dd-l">Servidor</span><span class="dd-v"><span class="srv-n">1</span><span class="dd-t">Automático</span></span></div><div hidden><button type="button" class="dd-o srv" aria-pressed="true" data-embed="watch-api-6ea1f9b501bb29b4f8c336f0f049dc5f22af0a93b3eacf93f4f4e31d1d1ab9e2" data-host="" data-source="0" data-kind="embed"><span class="srv-n">1</span><span class="dd-t">Automático</span></button></div></div><div class="dd is-one dd-s" id="lp-subtitulado" hidden style="display:none"><div class="dd-b"><span class="dd-l">Servidor</span><span class="dd-v"><span class="srv-n">1</span><span class="dd-t">Automático</span></span></div><div hidden><button type="button" class="dd-o srv" aria-pressed="true" data-embed="watch-api-3a462b8b0b5eb75b927ac72fee68aa88d7de045a524a0ae3b5dbc5336d121b50" data-host="" data-source="0" data-kind="embed"><span class="srv-n">1</span><span class="dd-t">Automático</span></button></div></div><aside data-title-actions class="cl-title-actions cl-title-actions-inline" aria-label="Ayuda con esta ficha"><button type="button" data-title-action="report">Reportar</button><button type="button" data-title-action="request">Petición</button><a class="cl-tg" href="https://t.me/ultrapelishdcom" target="_blank" rel="noopener" aria-label="Únete al canal de Telegram"><svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M9.04 15.47l-.38 4.03c.55 0 .79-.24 1.08-.52l2.6-2.49 5.39 3.95c.99.55 1.69.26 1.96-.91l3.55-16.6c.32-1.48-.53-2.06-1.49-1.7L1.5 9.9c-1.44.56-1.42 1.36-.25 1.72l4.79 1.5 11.13-7.01c.52-.35 1-.16.61.19z"/></svg><span>Únete al canal</span><i class="cl-tg-dot" aria-hidden="true"></i></a>
<p role="status"></p></aside></div></div>        <div class="td-box" data-title-discussions="366"></div><script type="module">import("/content/cache/assets/plugin/title-discussions/discussions.js?v=1794814608").then(m=>m.default(document.querySelector("[data-title-discussions]"),{"episode":0,"api":"/api/title-discussions","css":"/content/cache/assets/plugin/title-discussions/discussions.css?v=1794989694","hideNative":true,"title":366,"login":"/account/login","max":2000}))</script>      </section>
    
          <section class="uph-sheet-panel" id="reparto" data-sheet-panel aria-labelledby="uph-tab-reparto">
        <h2 class="uph-sheet-heading">Reparto</h2>
        <div class="uph-sheet-cast">
          <a class="pp" href="/person/ryan-reynolds">
  <span class="pp-img"><picture><img src="https://image.tmdb.org/t/p/w185/trzgptffGvAlAT6MEu01fz47cLW.jpg" srcset="https://image.tmdb.org/t/p/w185/trzgptffGvAlAT6MEu01fz47cLW.jpg 185w" sizes="140px" width="185" height="278" alt="" loading="lazy" decoding="async"></picture></span>
  <span class="pp-t">Ryan Reynolds</span>
  <span class="pp-m">Wade Wilson / Deadpool / Nicepool</span></a>
<a class="pp" href="/person/hugh-jackman">
  <span class="pp-img"><picture><img src="https://image.tmdb.org/t/p/w185/4Xujtewxqt6aU0Y81tsS9gkjizk.jpg" srcset="https://image.tmdb.org/t/p/w185/4Xujtewxqt6aU0Y81tsS9gkjizk.jpg 185w" sizes="140px" width="185" height="278" alt="" loading="lazy" decoding="async"></picture></span>
  <span class="pp-t">Hugh Jackman</span>
  <span class="pp-m">Logan / Wolverine</span></a>
<a class="pp" href="/person/emma-corrin">
  <span class="pp-img"><picture><img src="https://image.tmdb.org/t/p/w185/miSbXJBlq6S3dVvOr7OoNL4axW6.jpg" srcset="https://image.tmdb.org/t/p/w185/miSbXJBlq6S3dVvOr7OoNL4axW6.jpg 185w" sizes="140px" width="185" height="278" alt="" loading="lazy" decoding="async"></picture></span>
  <span class="pp-t">Emma Corrin</span>
  <span class="pp-m">Cassandra Nova</span></a>
<a class="pp" href="/person/matthew-macfadyen">
  <span class="pp-img"><picture><img src="https://image.tmdb.org/t/p/w185/sFaIfkykJdftwrc3BdEfpdg2mYW.jpg" srcset="https://image.tmdb.org/t/p/w185/sFaIfkykJdftwrc3BdEfpdg2mYW.jpg 185w" sizes="140px" width="185" height="278" alt="" loading="lazy" decoding="async"></picture></span>
  <span class="pp-t">Matthew Macfadyen</span>
  <span class="pp-m">Mr. Paradox</span></a>
<a class="pp" href="/person/dafne-keen">
  <span class="pp-img"><picture><img src="https://image.tmdb.org/t/p/w185/34BhddK5z2YHjfppOleezVrQ7Jt.jpg" srcset="https://image.tmdb.org/t/p/w185/34BhddK5z2YHjfppOleezVrQ7Jt.jpg 185w" sizes="140px" width="185" height="278" alt="" loading="lazy" decoding="async"></picture></span>
  <span class="pp-t">Dafne Keen</span>
  <span class="pp-m">Laura / X-23</span></a>
<a class="pp" href="/person/jon-favreau">
  <span class="pp-img"><picture><img src="https://image.tmdb.org/t/p/w185/tnx7iMVydPQXGOoLsxXl84PXtbA.jpg" srcset="https://image.tmdb.org/t/p/w185/tnx7iMVydPQXGOoLsxXl84PXtbA.jpg 185w" sizes="140px" width="185" height="278" alt="" loading="lazy" decoding="async"></picture></span>
  <span class="pp-t">Jon Favreau</span>
  <span class="pp-m">Happy Hogan</span></a>
<a class="pp" href="/person/morena-baccarin">
  <span class="pp-img"><picture><img src="https://image.tmdb.org/t/p/w185/4gyHyg6FJ1oFczOm5pmMkdEEo2J.jpg" srcset="https://image.tmdb.org/t/p/w185/4gyHyg6FJ1oFczOm5pmMkdEEo2J.jpg 185w" sizes="140px" width="185" height="278" alt="" loading="lazy" decoding="async"></picture></span>
  <span class="pp-t">Morena Baccarin</span>
  <span class="pp-m">Vanessa</span></a>
<a class="pp" href="/person/rob-delaney">
  <span class="pp-img"><picture><img src="https://image.tmdb.org/t/p/w185/xirfT1znRkkughLiPemKu3NhkKQ.jpg" srcset="https://image.tmdb.org/t/p/w185/xirfT1znRkkughLiPemKu3NhkKQ.jpg 185w" sizes="140px" width="185" height="278" alt="" loading="lazy" decoding="async"></picture></span>
  <span class="pp-t">Rob Delaney</span>
  <span class="pp-m">Peter</span></a>
<a class="pp" href="/person/leslie-uggams">
  <span class="pp-img"><picture><img src="https://image.tmdb.org/t/p/w185/8zQO5GNWQwJG4we5AYfjopblRFe.jpg" srcset="https://image.tmdb.org/t/p/w185/8zQO5GNWQwJG4we5AYfjopblRFe.jpg 185w" sizes="140px" width="185" height="278" alt="" loading="lazy" decoding="async"></picture></span>
  <span class="pp-t">Leslie Uggams</span>
  <span class="pp-m">Blind Al</span></a>
<a class="pp" href="/person/jennifer-garner">
  <span class="pp-img"><picture><img src="https://image.tmdb.org/t/p/w185/eiX083VOa0RCGSgwENZgVi5MgDi.jpg" srcset="https://image.tmdb.org/t/p/w185/eiX083VOa0RCGSgwENZgVi5MgDi.jpg 185w" sizes="140px" width="185" height="278" alt="" loading="lazy" decoding="async"></picture></span>
  <span class="pp-t">Jennifer Garner</span>
  <span class="pp-m">Elektra</span></a>
<a class="pp" href="/person/wesley-snipes">
  <span class="pp-img"><picture><img src="https://image.tmdb.org/t/p/w185/iDmPuZXAGheRMbMyB80acMWYJ2s.jpg" srcset="https://image.tmdb.org/t/p/w185/iDmPuZXAGheRMbMyB80acMWYJ2s.jpg 185w" sizes="140px" width="185" height="278" alt="" loading="lazy" decoding="async"></picture></span>
  <span class="pp-t">Wesley Snipes</span>
  <span class="pp-m">Blade</span></a>
<a class="pp" href="/person/channing-tatum">
  <span class="pp-img"><picture><img src="https://image.tmdb.org/t/p/w185/4TpgnS6l8YUXSne9Av9nda6mjxY.jpg" srcset="https://image.tmdb.org/t/p/w185/4TpgnS6l8YUXSne9Av9nda6mjxY.jpg 185w" sizes="140px" width="185" height="278" alt="" loading="lazy" decoding="async"></picture></span>
  <span class="pp-t">Channing Tatum</span>
  <span class="pp-m">Gambit</span></a>
<a class="pp" href="/person/chris-evans">
  <span class="pp-img"><picture><img src="https://image.tmdb.org/t/p/w185/3bOGNsHlrswhyW79uvIHH1V43JI.jpg" srcset="https://image.tmdb.org/t/p/w185/3bOGNsHlrswhyW79uvIHH1V43JI.jpg 185w" sizes="140px" width="185" height="278" alt="" loading="lazy" decoding="async"></picture></span>
  <span class="pp-t">Chris Evans</span>
  <span class="pp-m">Johnny Storm</span></a>
<a class="pp" href="/person/henry-cavill">
  <span class="pp-img"><picture><img src="https://image.tmdb.org/t/p/w185/kN3A5oLgtKYAxa9lAkpsIGYKYVo.jpg" srcset="https://image.tmdb.org/t/p/w185/kN3A5oLgtKYAxa9lAkpsIGYKYVo.jpg 185w" sizes="140px" width="185" height="278" alt="" loading="lazy" decoding="async"></picture></span>
  <span class="pp-t">Henry Cavill</span>
  <span class="pp-m">The Cavillrine</span></a>
<a class="pp" href="/person/wunmi-mosaku">
  <span class="pp-img"><picture><img src="https://image.tmdb.org/t/p/w185/vp7qDA7cYZj0MDYk1k4wysmznnN.jpg" srcset="https://image.tmdb.org/t/p/w185/vp7qDA7cYZj0MDYk1k4wysmznnN.jpg 185w" sizes="140px" width="185" height="278" alt="" loading="lazy" decoding="async"></picture></span>
  <span class="pp-t">Wunmi Mosaku</span>
  <span class="pp-m">B-15</span></a>
        </div>
      </section>
    
    <section class="uph-sheet-panel" id="informacion" data-sheet-panel aria-labelledby="uph-tab-informacion">
      <h2 class="uph-sheet-heading">Información</h2>
<p class="uph-sheet-synopsis">Un Wade Wilson apático se esfuerza en la vida civil. Sus días como el mercenario moralmente flexible Deadpool quedaron atrás. Cuando su mundo natal se enfrenta a una amenaza existencial, Wade debe, a regañadientes, volver a la acción junto a un reacio Wolverine.</p><dl class="uph-sheet-facts">
    <div><dt>Estreno</dt><dd><time datetime="2024-07-24">24/07/2024</time></dd></div>    <div><dt>Clasificación</dt><dd>R</dd></div>  <div><dt>Idioma original</dt><dd>EN</dd></div>  <div><dt>País</dt><dd>US</dd></div>            <div class="uph-sheet-fact-links"><dt>Géneros</dt>
        <dd><a href="/genre/accion">Acción</a><a href="/genre/comedia">Comedia</a><a href="/genre/ciencia-ficcion">Ciencia ficción</a></dd>
      </div>
                <div class="uph-sheet-fact-links"><dt>Dirección</dt>
        <dd><a href="/person/shawn-levy">Shawn Levy</a></dd>
      </div>
  
```
### <template> tags (0):
## 4. /series/breaking-bad (200 · len=146682)
- enlaces serie (30): `/series/breaking-bad/season/1/episode/1`, `#episodios`, `/series/breaking-bad/season/1#episodios`, `/series/breaking-bad/season/2#episodios`, `/series/breaking-bad/season/3#episodios`, `/series/breaking-bad/season/4#episodios`, `/series/breaking-bad/season/5#episodios`, `/series/breaking-bad/season/0#episodios`, `/series/breaking-bad/season/5/episode/1`, `/series/breaking-bad/season/5/episode/2`, `/series/breaking-bad/season/5/episode/3`, `/series/breaking-bad/season/5/episode/4`, `/series/breaking-bad/season/5/episode/5`, `/series/breaking-bad/season/5/episode/6`, `/series/breaking-bad/season/5/episode/7`, `/series/breaking-bad/season/5/episode/8`, `/series/breaking-bad/season/5/episode/9`, `/series/breaking-bad/season/5/episode/10`, `/series/breaking-bad/season/5/episode/11`, `/series/breaking-bad/season/5/episode/12`, `/series/breaking-bad/season/5/episode/13`, `/series/breaking-bad/season/5/episode/14`, `/series/breaking-bad/season/5/episode/15`, `/series/breaking-bad/season/5/episode/16`, `/series/breaking-bad/season/1`, `/series/breaking-bad/season/2`, `/series/breaking-bad/season/3`, `/series/breaking-bad/season/4`, `/series/breaking-bad/season/5`, `/series/breaking-bad/season/0`
### Bloque `data-episode` en /series/breaking-bad (5000 chars):
```html
id="comentarios" data-sheet-panel aria-labelledby="uph-tab-comentarios">
        <div data-sheet-discussions></div>
        <div hidden><section class="wrap sec mmc" id="mm-comments" data-title="299" data-episode="0" style="min-height:180px"><h2 class="h2 mmc-h">Comentarios</h2></section><script type="module">{let e=document.getElementById("mm-comments"),g=()=>import("/content/cache/assets/plugin/comments/comments.js?v=1795011868").then(m=>m.default(e,{"api":"/api/comments","css":"/content/cache/assets/plugin/comments/comments.css?v=1795011868","login":"/account/login","max":1000,"t":{"placeholder":"Escribe tu comentario","placeholder_reply":"Escribe tu respuesta","send":"Comentar","reply":"Responder","cancel":"Cancelar","delete":"Borrar","report":"Denunciar","reported":"Denunciado. Gracias.","more":"Ver más comentarios","empty":"Todavía no hay comentarios. Escribe el primero.","guest":"Para comentar necesitas una cuenta.","sign_in":"Entrar o crear cuenta","pending":"En revisión","held":"Tu comentario se envió y lo verán los demás cuando lo revise un moderador.","confirm_delete":"¿Borrar tu comentario?","you":"Tú","now":"ahora","err_empty":"Escribe algo antes de enviar.","err_long":"El comentario es demasiado largo.","err_slow":"Vas muy rápido. Espera un momento y vuelve a enviarlo.","err_repeat":"Ya escribiste eso mismo aquí.","err_gone":"Esto ya no admite comentarios.","err_auth":"Tu sesión se cerró. Entra otra vez para comentar.","err_any":"No se pudo enviar. Inténtalo otra vez."}}));"IntersectionObserver"in window?new IntersectionObserver((x,o)=>{x.some(i=>i.isIntersecting)&&(o.disconnect(),g())},{rootMargin:"600px"}).observe(e):g()}</script></div>        <noscript><p>Activa JavaScript para leer y publicar comentarios.</p></noscript>
      </section>
    
          <section class="uph-sheet-panel uph-sheet-related" id="similares" data-sheet-panel aria-labelledby="uph-tab-similares">
        <h2 class="uph-sheet-heading">Más títulos similares</h2>
        <div class="grid">
          <article class="ml">
      <a class="cd" href="/series/la-ley-y-el-orden-unidad-de-victimas-especiales">
  <picture><img src="https://image.tmdb.org/t/p/w1280/xhK9YCxNwnE0OB1SWvCY39heHQI.jpg" srcset="https://image.tmdb.org/t/p/w300/xhK9YCxNwnE0OB1SWvCY39heHQI.jpg 300w, https://image.tmdb.org/t/p/w780/xhK9YCxNwnE0OB1SWvCY39heHQI.jpg 780w" sizes="(max-width: 767px) 42vw, 340px" width="1280" height="720" alt="" loading="lazy" decoding="async"></picture>  <span class="tag uph-card-badge uph-card-badge--series">Serie</span>
    <span class="cd-p" aria-hidden="true"><svg viewBox="0 0 24 24" width="22" height="22"><path d="M8 5v14l11-7z" fill="currentColor"/></svg></span>
  
  <span class="cd-t">La Ley y el Orden: Unidad de Víctimas Especiales</span>
  <span class="cd-m"><b class="match">80%</b> <span>1999</span> <span>28 temporadas</span></span>
</a>
      <div class="ml-b">
        <p class="meta"><span class="match">80% de valoración</span> <span class="box">TV-14</span> <span>1999</span></p>
        <p>Serie surgida a la sombra de &quot;Law &amp; Order&quot;. Una unidad especial de la policía de Nueva York se dedica a investigar delitos de carácter sexual: violaciones, pedofilia y malos tratos infantiles.</p>      </div>
    </article>
          <article class="ml">
      <a class="cd" href="/series/el-mentalista">
  <picture><img src="https://image.tmdb.org/t/p/w1280/rJFqKcmMSttdNP58l0dVzY2NcTA.jpg" srcset="https://image.tmdb.org/t/p/w300/rJFqKcmMSttdNP58l0dVzY2NcTA.jpg 300w, https://image.tmdb.org/t/p/w780/rJFqKcmMSttdNP58l0dVzY2NcTA.jpg 780w" sizes="(max-width: 767px) 42vw, 340px" width="1280" height="720" alt="" loading="lazy" decoding="async"></picture>  <span class="tag uph-card-badge uph-card-badge--series">Serie</span>
    <span class="uph-flags">
                  <img class="uph-flag" src="/content/lang/lat.png?v=2" alt="LAT" width="18" height="12" loading="lazy" decoding="async">
                        <img class="uph-flag" src="/content/lang/spa.png?v=2" alt="ESP" width="18" height="12" loading="lazy" decoding="async">
                        <img class="uph-flag" src="/content/lang/sub.png?v=2" alt="SUB" width="18" height="12" loading="lazy" decoding="async">
            </span>
    <span class="cd-p" aria-hidden="true"><svg viewBox="0 0 24 24" width="22" height="22"><path d="M8 5v14l11-7z" fill="currentColor"/></svg></span>
  
  <span class="cd-t">El Mentalista</span>
  <span class="cd-m"><b class="match">84%</b> <span>2008</span> <span>7 temporadas</span></span>
</a>
      <div class="ml-b">
        <p class="meta"><span class="match">84% de valoración</span> <span class="box">TV-14</span> <span>2008</span></p>
        <p>Patrick Jane es un hombre que trabaja como médium televisivo hasta que sufre un duro golpe cuando su mujer e hija son asesinadas. A partir de entonces, decide usar sus habilidades para ayudar a resolver casos de asesinato, trabajando como detective en el Departamento de Investigación de Crímenes de California. El agente Jane será capaz de ver aquello que los demás no pueden y sus poderes de observación y deducción le darán excelentes resultados.</p>      </div>
    </article>
          <art
```
## 5. members.js (200 · 7361c)
```js
/* Members — only downloaded by browsers with a session (cookie mm_in). Confirms who is signed in and keeps
 * "My List", "Continue watching", watched episodes and playback positions (mylist@1: mm_list, mm_recent, mm_seen,
 * mm_pos in localStorage) in the account. The theme keeps reading localStorage: nothing in its code changes. */
const LS = localStorage;
const read = (k, d) => { try { return JSON.parse(LS.getItem(k)) ?? d; } catch { return d; } };
const write = (k, v) => { try { LS.setItem(k, JSON.stringify(v)); } catch {} };
const path = u => { try { return new URL(u, location.href).pathname; } catch { return String(u); } };
// Same grouping as the theme's lists.js: the series named by the episode page (b), else by the URL's shape (never its words)
const EP = /^(\/(?:[^/]+\/)*[^/]+\/[^/]+)\/[^/]+\/\d+(?:-[a-z0-9-]*)?\/[^/]+\/\d+(?:-[a-z0-9-]*)?\/?$/;
const base = x => (x.b ? path(x.b) : path(x.u).replace(EP, '$1'));
const arr = v => (Array.isArray(v) ? v : []);
const items = v => arr(v).filter(x => x && typeof x.u === 'string').slice(0, 20);

// One shape for what comes from the server and what is in the browser (an empty PHP map arrives as [])
const norm = d => {
  d = d || {};
  let pos = d.pos && !Array.isArray(d.pos) && typeof d.pos === 'object' ? d.pos : {};
  const keys = Object.keys(pos).filter(k => Array.isArray(pos[k]));
  pos = Object.fromEntries(keys.sort((a, b) => pos[b][1] - pos[a][1]).slice(0, 150).map(k => [k, pos[k]]));
  return { list: items(d.list), recent: items(d.recent), seen: [...new Set(arr(d.seen).filter(u => typeof u === 'string'))].slice(0, 500), pos };
};
const local = () => norm({ list: read('mm_list', []), recent: read('mm_recent', []), seen: read('mm_seen', []), pos: read('mm_pos', {}) });

// Small fingerprint of the data, to know whether this browser changed anything since the last sync
const sig = d => {
  const s = JSON.stringify([d.list, d.recent, d.seen, Object.keys(d.pos).sort().map(k => [k, d.pos[k]])]);
  let h = 5381;
  for (let i = 0; i < s.length; i++) h = (h * 33 ^ s.charCodeAt(i)) >>> 0;
  return h + ':' + s.length;
};

const by = (a, b, key) => { const seen = new Set(); return [...a, ...b].filter(x => !seen.has(key(x)) && seen.add(key(x))).slice(0, 20); };
const union = (a, b) => {
  const pos = { ...b.pos };
  for (const k in a.pos) if (!pos[k] || a.pos[k][1] >= pos[k][1]) pos[k] = a.pos[k];
  return norm({ list: by(a.list, b.list, x => x.u), recent: by(a.recent, b.recent, base), seen: [...a.seen, ...b.seen], pos });
};

// Put the account's data in the browser and repaint what the theme already drew from the old values
const apply = d => {
  write('mm_list', d.list); write('mm_recent', d.recent); write('mm_seen', d.seen); write('mm_pos', d.pos);
  const html = document.documentElement.classList;
  html.toggle('has-list', d.list.length > 0);
  html.toggle('has-recent', d.recent.length > 0);
  const me = document.getElementById('mm-this');
  if (me) {
    const btn = document.querySelector('[data-mylist]');
    if (btn) {
      const on = d.list.some(x => x.u === me.dataset.u);
      btn.textContent = on ? btn.dataset.on : btn.dataset.off;
      btn.setAttribute('aria-pressed', String(on));
    }
    const seen = new Set(d.seen);
    document.querySelectorAll('a.ep').forEach(a => a.classList.toggle('seen', seen.has(path(a.href))));
  } else if (document.querySelector('#row-recent,#row-list,#mm-empty')) {
    // Rows drawn by the theme's lists.js (mylist@1): run it again, with the same ?v= as main.js
    const main = document.querySelector('script[src*="/main.js"]');
    const again = () => { try { if (!sessionStorage.getItem('mm_sync_r')) { sessionStorage.setItem('mm_sync_r', '1'); location.reload(); } } catch {} };
    if (main) import(main.src.replace('main.js', 'lists.js')).then(m => m.init()).catch(again); else again();
  }
};

export default async function (cfg) {
  let me;
  try { me = await (await fetch(cfg.me, { credentials: 'same-origin', headers: { Accept: 'application/json' } })).json(); } catch { return; }
  const links = document.querySelectorAll('[data-account]');
  if (!me || !me.member) {
    // The session ended: the link goes back to "Sign in"
    links.forEach(a => { if (a.dataset.out) a.textContent = a.dataset.out; a.href = cfg.login; });
    return;
  }
  links.forEach(a => { if (a.dataset.in) { a.dataset.out = a.dataset.out || a.textContent; a.textContent = a.dataset.in; } a.href = a.dataset.accountUrl || cfg.account; });
  window.mmMember = { id: me.member.id, name: me.member.name, csrf: me.csrf };
  document.dispatchEvent(new CustomEvent('mm:member', { detail: window.mmMember }));
  if (!me.data) return; // sync switched off in the plugin

  const id = me.member.id;
  let state = read('mm_sync', null);
  const save = (rev, d) => { state = { id, rev, h: sig(d) }; write('mm_sync', state); };

  const push = async (d, rev, keepalive, retry = true) => {
    const body = JSON.stringify({ rev, data: d });
    const r = await fetch(cfg.sync, {
      method: 'POST', credentials: 'same-origin', body,
      keepalive: !!keepalive && body.length < 60000,
      headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': me.csrf },
    });
    if (r.status === 409 && retry) {
      // Another device saved first: merge with what it saved and try once more
      const c = await r.json(), merged = union(local(), norm(c.data));
      apply(merged);
      return push(merged, c.rev, keepalive, false);
    }
    if (r.ok) save((await r.json()).rev, d);
  };

  const mine = local(), theirs = norm(me.data);
  let next = mine, send = false;
  if (!state || state.id !== id) {
    // First time in this browser: what was saved here joins the account. Leftovers of another account do not.
    next = state ? theirs : union(mine, theirs);
    send = sig(next) !== sig(theirs);
  } else if (sig(mine) === state.h) {
    if (me.rev !== state.rev) next = theirs;
  } else if (me.rev === state.rev) {
    send = true;
  } else {
    next = union(mine, theirs);
    send = sig(next) !== sig(theirs);
  }
  if (sig(next) !== sig(mine)) apply(next);
  else try { sessionStorage.removeItem('mm_sync_r'); } catch {}
  if (send) push(next, me.rev).catch(() => {}); else save(me.rev, next);

  // Later changes (a title added to the list, an episode watched, a position) go up when the page is left
  let busy = false;
  const flush = keepalive => {
    const d = local();
    if (busy || !state || sig(d) === state.h) return Promise.resolve();
    busy = true; // "hidden" and "pagehide" arrive together: one request, not two that collide
    return push(d, state.rev, keepalive).catch(() => {}).finally(() => { busy = false; });
  };
  let timer;
  document.addEventListener('click', e => {
    if (e.target.closest && e.target.closest('[data-mylist]')) { clearTimeout(timer); timer = setTimeout(flush, 2000); }
  });
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') flush(true); });
  addEventListener('pagehide', () => flush(true));
  // Signing out wipes the lists from this browser: save them in the account first
  document.addEventListener('submit', e => {
    const f = e.target;
    if (!f.matches || !f.matches('form[data-logout]') || f.dataset.sent) return;
    e.preventDefault();
    f.dataset.sent = '1';
    flush().finally(() => f.submit());
  });
}

```
