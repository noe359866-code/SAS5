# Sonda 5: member-watch.js + money-player/player.js + api-player.js

## `/content/cache/assets/plugin/uph-member-watch/member-watch.js?v=1794416150` (200 · 4177c)
```js
const pending = new WeakMap();
const returnHash = '#uph-watch-return';
const currentGate = () => document.querySelector('[data-uph-watch]');
const hasMemberHint = () => /(?:^|;\s*)mm_in=1(?:;|$)/.test(document.cookie);

function feedback(gate, message = '', retry = false) {
  const box = gate.querySelector('.uph-watch-feedback');
  box.querySelector('[role="status"]').textContent = message;
  box.querySelector('[data-uph-watch-retry]').hidden = !retry;
  box.hidden = !message;
}

function attachSources(player, sources) {
  const elements = Array.from(player.querySelectorAll('[data-embed]'));
  const first = player.querySelector('.facade[data-embed]');
  if (!first || !sources[first.dataset.embed]?.html) return false;
  for (const element of elements) {
    const source = sources[element.dataset.embed];
    element.dataset.embed = source?.html || '';
    element.dataset.host = source?.host || '';
    if (!source?.html && element.matches('button')) element.disabled = true;
  }
  return true;
}

function unlock(gate, player) {
  if (pending.has(gate)) return pending.get(gate);
  feedback(gate, gate.dataset.loading);
  const task = (async () => {
    try {
      const response = await fetch(gate.dataset.uphWatch, {
        credentials: 'same-origin',
        cache: 'no-store',
        headers: { Accept: 'application/json' },
        signal: AbortSignal.timeout?.(12000),
      });
      if (!gate.isConnected) return false;
      if (response.status === 401) {
        feedback(gate);
        return false;
      }
      if (response.status === 404) {
        feedback(gate, gate.dataset.unavailable);
        return false;
      }
      if (!response.ok) throw new Error('Player unavailable');
      const data = await response.json();
      if (!gate.isConnected) return false;
      if (!data.ok || !data.sources || !attachSources(player, data.sources)) {
        feedback(gate, gate.dataset.unavailable);
        return false;
      }
      const focusWasInside = gate.contains(document.activeElement);
      gate.hidden = true;
      if (focusWasInside) player.querySelector('.facade-play')?.focus({ preventScroll: true });
      if (location.hash === returnHash) player.scrollIntoView({ block: 'start' });
      return true;
    } catch {
      if (gate.isConnected) feedback(gate, gate.dataset.error, true);
      return false;
    }
  })().finally(() => pending.delete(gate));
  pending.set(gate, task);
  return task;
}

function start(gate) {
  const player = gate.closest('#watch')?.querySelector('[data-player]');
  if (player && !gate.hidden) return unlock(gate, player);
}

window.addEventListener('click', event => {
  const target = event.target.closest?.('.facade-play, .facade-poster');
  const player = target?.closest('[data-player]');
  const gate = player?.closest('#watch')?.querySelector('[data-uph-watch]:not([hidden])');
  if (!gate) return;
  // The theme's automatic next episode clicks the new facade before its sources have loaded.
  event.preventDefault();
  event.stopImmediatePropagation();
  if (pending.has(gate) || hasMemberHint() || location.hash === returnHash) {
    unlock(gate, player).then(ready => {
      if (ready && player.isConnected && !player.querySelector('.facade.is-playing')) {
        player.querySelector('.facade-play')?.click();
      }
    });
  }
}, true);

document.addEventListener('click', event => {
  const target = event.target.closest?.('[data-uph-watch-image], [data-uph-watch-retry]');
  const gate = target?.closest('[data-uph-watch]');
  if (!gate) return;
  if (target.hasAttribute('data-uph-watch-retry')) {
    start(gate);
    return;
  }
  const dialog = gate.querySelector('.uph-watch-dialog');
  if (!dialog?.showModal || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
  event.preventDefault();
  const photo = dialog.querySelector('img');
  photo.alt = target.dataset.imageAlt;
  photo.src = target.href;
  dialog.showModal();
});

const gate = currentGate();
if (gate && (hasMemberHint() || location.hash === returnHash)) start(gate);
window.addEventListener('pageshow', event => {
  if (event.persisted && currentGate()?.hidden) location.reload();
});

```

## `/content/cache/assets/plugin/money-player/player.js?v=1794993362` (200 · 30911c)
```js
/* I Wanna Really Make A Money — own player. Loaded deferred; does nothing until the visitor clicks play. */
const cfgEl = document.getElementById('mp-config');
if (cfgEl) {
  const cfg = JSON.parse(cfgEl.textContent);
  const $ = (s, c = document) => c.querySelector(s);
  const supported = f => apiRef(f) || f.dataset.source && (f.dataset.kind === 'hls' || f.dataset.kind === 'mp4' || cfg.hosts.some(x => { const h = f.dataset.host || ''; return h === x || h.endsWith('.' + x); }));
  const el = (tag, cls, attrs = {}) => { const e = document.createElement(tag); if (cls) e.className = cls; for (const k in attrs) e.setAttribute(k, attrs[k]); return e; };
  // Fallback API (Settings → Player): the facade carries its embeddable player, {api}/embed/movie/{tmdb} or
  // {api}/embed/tv/{tmdb}/{season}/{episode}[?lang=LAT|ESP|SUB]. Instead of that iframe the same player runs here
  // (api-player.js): our pre-roll, and the theme's auto-next / full screen work on a <video> of this page.
  const apiRef = f => {
    if (!cfg.papi) return null;
    const tpl = el('template'); tpl.innerHTML = f.dataset.embed || '';
    const i = tpl.content.firstElementChild;
    let u; try { u = new URL(i.getAttribute('src')); } catch { return null; }
    const at = u.origin + u.pathname, base = cfg.papi + '/embed/';
    if (i.tagName !== 'IFRAME' || !at.startsWith(base)) return null;
    const [type, tmdb, s, e] = at.slice(base.length).split('/');
    if (!/^\d+$/.test(tmdb || '') || (type !== 'movie' && !(type === 'tv' && +s > 0 && +e > 0))) return null;
    return { qs: 'tmdb=' + tmdb + '&type=' + type + (type === 'tv' ? '&season=' + +s + '&episode=' + +e : ''), lang: u.searchParams.get('lang') || '', type, season: +s, episode: +e, pass: i.dataset.pass || '' };
  };

  const plays = () => { try { return parseInt(sessionStorage.getItem('mp_plays') || '0', 10); } catch { return 0; } };
  const bump = n => { try { sessionStorage.setItem('mp_plays', String(n)); } catch {} };

  const fallback = f => { // original facade behaviour (provider iframe)
    const tpl = el('template'); tpl.innerHTML = f.dataset.embed || '';
    const i = tpl.content.firstElementChild;
    if (i) i.classList.add('embed'); // the theme's server switcher removes .embed/.mp
    if (i && i.tagName === 'IFRAME') {
      i.removeAttribute('loading'); try { const u = new URL(i.src); u.searchParams.set('autoplay', '1'); i.src = u.toString(); } catch {}
      const at = i.dataset.pass, src = i.getAttribute('src');
      if (at && src) { // the API's player only loads with this site's pass
        i.removeAttribute('src');
        fetch(at, { credentials: 'same-origin', headers: { Accept: 'application/json' } }).then(r => r.json()).catch(() => ({})).then(j => {
          let u = src; try { const x = new URL(src); if (j.pass) x.searchParams.set('pass', j.pass); u = x.toString(); } catch {}
          i.src = u;
        });
      }
    }
    f.appendChild(tpl.content); f.classList.add('is-playing');
  };

  const loadHls = () => new Promise((res, rej) => {
    if (window.Hls) return res(window.Hls);
    const s = el('script', '', { src: cfg.hlsjs, async: '' }); s.onload = () => res(window.Hls); s.onerror = rej; document.head.appendChild(s);
  });

  // ---- VAST: linear ads of any network, 2.0 / 3.0 / 4.x ----------------------------------------------------------
  // Not played, by design: VPAID/SIMID (the advertiser's code running in the page), non-linear and companion ads, and
  // more than one ad per break (of a pod, the first one this player can show).
  const txt = n => ((n && n.textContent) || '').trim();
  // A VAST offset in seconds: "00:00:10.000", or "25%" of the ad's duration (NaN until the duration is known)
  const secs = (o, d) => /%$/.test(o) ? d * parseFloat(o) / 100 : o.split(':').reduce((a, x) => a * 60 + parseFloat(x), 0);
  const macros = (u, code) => u.replace(/\[CACHEBUSTING\]|%5BCACHEBUSTING%5D/gi, () => String(Math.floor(1e7 + Math.random() * 9e7)))
    .replace(/\[TIMESTAMP\]|%5BTIMESTAMP%5D/gi, () => encodeURIComponent(new Date().toISOString()))
    .replace(/\[ERRORCODE\]|%5BERRORCODE%5D/gi, code || 900);
  // Another plugin (Master Monetizer) can follow every ad: req, imp, click, skip, done, empty, err, block.
  // detail = {id, cr, ev, brk}: a campaign's ad carries its id and creative; an entry of the site's own list (cfg.ads)
  // has no id and goes as id 0, own 1, cr = its place in the list (1…20, see `o` below). brk (2.9.0) = 'pre' | 'mid':
  // the break that played it. Listeners from before 2.9 skip id 0, as they always skipped the own list.
  const emit = (a, ev) => {
    if (!a || !(a.id || a.o)) return;
    const who = a.id ? { id: a.id, cr: a.cr || 0 } : { id: 0, cr: a.o, own: 1 };
    document.dispatchEvent(new CustomEvent('mp:ad', { detail: { ...who, ev, brk: a.brk || 'pre' } }));
  };
  // Each entry of the own list knows its place, so the statistics tell them apart (Master Monetizer's plan hands these
  // same objects back as its filler, so they keep it there too)
  (cfg.ads || []).forEach((a, i) => { if (a && typeof a === 'object') a.o = i + 1; });
  const pixel = (urls, code) => (urls || []).forEach(u => { try { new Image().src = macros(u, code); } catch {} });
  const QUARTILE = { firstQuartile: '25%', midpoint: '50%', thirdQuartile: '75%' };
  // `up` carries what every wrapper on the way asked to be told (resellers and exchanges count there, not in the last file)
  // `click` = the site's own click-through for this entry, used only when the network sends none
  const loadVast = async (url, click = '', depth = 0, up = { impressions: [], clickTrack: [], errors: [], events: [] }) => {
    const fail = (code, why, more = []) => { pixel(up.errors.concat(more), code); throw new Error(why); };
    let xml;
    try { xml = new DOMParser().parseFromString(await (await fetch(macros(url), { credentials: 'omit' })).text(), 'text/xml'); } catch { fail(depth ? 301 : 900, 'request'); }
    // the first ad with something for this player: a wrapper to follow or a linear video it can play (MP4)
    const isMp4 = m => /mp4/i.test(m.getAttribute('type') || '') || /\.mp4(\?|$)/i.test(txt(m));
    const playable = n => [...n.querySelectorAll('InLine Linear MediaFile')].filter(isMp4);
    const ads = [...xml.querySelectorAll('Ad')], ad = ads.find(a => a.querySelector('Wrapper VASTAdTagURI') || playable(a).length);
    if (!ad) fail(xml.querySelector('parsererror') ? 100 : ads.length ? 403 : 303, 'empty', [...xml.querySelectorAll('Error')].map(txt).filter(Boolean));
    const all = s => [...ad.querySelectorAll(s)].map(txt).filter(Boolean);
    up.errors.push(...all('Error')); up.impressions.push(...all('Impression')); up.clickTrack.push(...all('Linear ClickTracking'));
    up.events.push(...[...ad.querySelectorAll('Linear Tracking[event]')].map(t => ({ ev: t.getAttribute('event'), at: t.getAttribute('offset') || '', url: txt(t) })).filter(e => e.url));
    const next = ad.querySelector('Wrapper VASTAdTagURI');
    if (next) return depth < 5 ? loadVast(txt(next), click, depth + 1, up) : fail(302, 'wrappers');
    const linear = [...ad.querySelectorAll('InLine Linear')].find(l => playable(ad).some(m => l.contains(m))), mp4 = playable(ad).filter(m => linear.contains(m));
    // of several renditions, the largest one the screen can show
    const w = m => +m.getAttribute('width') || 0, want = Math.max(640, innerWidth * (devicePixelRatio || 1));
    mp4.sort((a, b) => w(a) - w(b));
    return {
      src: txt(mp4.filter(m => w(m) <= want).pop() || mp4[0]),
      click: txt(linear.querySelector('ClickThrough')) || click,
      impressions: up.impressions, clickTrack: up.clickTrack, errors: up.errors,
      track: ev => up.events.filter(e => e.ev === ev).map(e => e.url),
      // what the network counts while the ad plays: <Tracking event="progress" offset="00:00:10"> and the quartiles
      marks: up.events.map(e => ({ at: e.ev === 'progress' ? e.at : QUARTILE[e.ev], url: e.url })).filter(m => m.at),
      // The network's skipoffset is its minimum; the site's own setting is a floor on top of it
      skip: cfg.skip, skipAt: linear.getAttribute('skipoffset') || '',
    };
  };

  const adVideo = () => el('video', '', { playsinline: '', preload: 'auto' });
  // An ad blocker's cosmetic filters hide elements by name (EasyList has `##.mp-ad`): the layer goes, the <video> plays on
  // — heard, not seen, no skip button, and the network would be told about an ad nobody saw. So the layer and its parts
  // have neutral names, and an ad that isn't really on screen stops at once: no pixel, no sound, straight to the film.
  const seen = v => (v.checkVisibility ? v.checkVisibility({ opacityProperty: true, visibilityProperty: true }) : !!v.offsetParent)
    && v.getBoundingClientRect().width > 1 && v.getBoundingClientRect().height > 1;
  // The impression waits for this much of the ad on screen: some blockers hide new elements a moment after they appear.
  const SEEN_AT = 1;
  // One <video> can carry several ads in a row (the one unlocked by the visitor's tap, see start()): every listener
  // of an ad goes when that ad ends, so the next one never fires the previous ad's pixels.
  // Resolves false when the ad was hidden (blocker): the caller skips the rest of the ads.
  // ad.auto (the mid-roll, 2.9.0): no skip button. The ad closes by itself once its minimum to skip is reached (the
  // network's skipoffset, never under the site's skip_after) and the network is told "skip"; the corner counts down
  // «Continúa en 4» on the ad's own clock, so an ad paused by a click waits. With no minimum at all (skip_after 0 and no
  // skipoffset) it plays like a pre-roll.
  const playAd = (box, ad, v = adVideo()) => new Promise(resolve => {
    const wrap = el('div', 'mp-lay'), ac = new AbortController();
    const on = (type, fn, o = {}) => v.addEventListener(type, fn, { ...o, signal: ac.signal });
    v.muted = false; v.src = ad.src;
    const skipBtn = el('button', 'mp-jump', { type: 'button', disabled: '' });
    wrap.append(v, skipBtn); box.appendChild(wrap);
    // the house ad is ours, not an advertiser's: no "AD" badge (it would sit on the video's own text, top left)
    if (!ad.house) { const badge = el('div', 'mp-tag'); badge.textContent = ad.of ? cfg.i18n.ad_of.replace(':i', ad.of[0]).replace(':n', ad.of[1]) : cfg.i18n.ad; wrap.append(badge); }
    let need = ad.skip, sec = 0, done = false, started = false, counted = false;
    const fire = ev => pixel(ad.track && ad.track(ev));
    const finish = (shown = true) => { if (done) return; done = true; clearInterval(t); ac.abort(); v.pause(); wrap.remove(); resolve(shown); };
    // hidden before it starts: never played, never counted
    if (!seen(v)) { done = true; emit(ad, 'block'); v.removeAttribute('src'); v.load(); wrap.remove(); return resolve(false); }
    // skipoffset="25%" needs the ad's duration: asked again once the video knows it
    const floor = () => { const s = ad.skipAt ? Math.floor(secs(ad.skipAt, v.duration)) : 0; if (s > need) need = s; };
    const auto = () => ad.auto && need > 0;
    const tick = () => {
      if (auto()) { skipBtn.disabled = true; skipBtn.textContent = (cfg.i18n.mid_back || cfg.i18n.skip_in).replace(':n', Math.max(1, Math.ceil(need - v.currentTime))); return; }
      const left = need - sec; skipBtn.disabled = left > 0; skipBtn.textContent = left > 0 ? cfg.i18n.skip_in.replace(':n', left) : cfg.i18n.skip + ' ›';
    };
    floor(); tick(); const t = setInterval(() => { sec++; tick(); }, 1000);
    on('loadedmetadata', () => { floor(); tick(); });
    skipBtn.addEventListener('click', e => { e.stopPropagation(); if (counted) { fire('skip'); emit(ad, 'skip'); } finish(); });
    // a click opens the advertiser's page and pauses; back in the tab, the next click resumes the ad
    on('click', () => { if (ad.tap) ad.tap(v); else if (v.paused) v.play(); else if (ad.click) { pixel(ad.clickTrack); emit(ad, 'click'); window.open(macros(ad.click), '_blank', 'noopener'); v.pause(); } });
    on('ended', () => { if (counted) { fire('complete'); emit(ad, 'done'); } finish(); });
    on('error', () => { pixel(ad.errors, 405); emit(ad, 'err'); finish(); });
    on('pause', () => { if (!done && !v.ended && counted) fire('pause'); });
    on('timeupdate', () => {
      if (!wrap.isConnected) return finish(); // the theme took the player away (server switch)
      if (!seen(v)) { emit(ad, 'block'); return finish(false); } // hidden while playing (blocker): stop the sound, no more pixels
      if (!counted && v.currentTime >= SEEN_AT) { counted = true; pixel(ad.impressions); fire('creativeView'); fire('start'); emit(ad, 'imp'); }
      if (auto()) { if (counted && v.currentTime >= need) { fire('skip'); emit(ad, 'skip'); return finish(); } tick(); }
      if (!counted || !ad.marks) return;
      const due = m => v.currentTime >= secs(m.at, v.duration);
      pixel(ad.marks.filter(due).map(m => m.url)); ad.marks = ad.marks.filter(m => !due(m));
    });
    on('play', () => { if (started && counted) fire('resume'); started = true; });
    on('playing', () => { if (ad.shown) ad.shown(); }, { once: true });
    // Autoplay with sound refused (iOS once the tap's activation is spent on the requests above) → start muted
    // instead of standing still.
    v.play().catch(() => { v.muted = true; return v.play(); }).catch(finish);
    setTimeout(() => { if (v.paused && !done) finish(); }, 4000); // autoplay blocked → don't trap the visitor
  });

  // ---- house ad ---------------------------------------------------------------------------
  // Not a pre-roll: the film starts at once, in full screen (the same event as the player's button), and the ad cuts in
  // after HOUSE_AT seconds of actual playback — the visitor is already watching, big. Then the film goes on.
  const HOUSE_AT = 5;
  const houseAd = (box, ad, v) => {
    if (ad.fs && !box.closest(':fullscreen,.is-fs')) box.dispatchEvent(new CustomEvent('mm:fullscreen', { bubbles: true, cancelable: true }));
    let seen = 0, last = -1;
    const main = e => e.target instanceof HTMLVideoElement && !e.target.closest('.mp-lay');
    const hold = e => { if (main(e)) e.target.pause(); }; // nothing may start the film again under the ad
    const tick = async e => {
      if (!main(e)) return;
      const m = e.target, t = m.currentTime;
      if (last >= 0 && t > last && t - last < 2) seen += t - last; // seeks and the "resume where I was" jump don't count
      last = t;
      if (seen < HOUSE_AT || m.paused) return;
      box.removeEventListener('timeupdate', tick, true);
      box.addEventListener('play', hold, true);
      m.pause();
      await playAd(box, ad, v);
      box.removeEventListener('play', hold, true);
      if (box.isConnected) m.play().catch(() => {});
    };
    box.addEventListener('timeupdate', tick, true); // media events don't bubble: capture
  };

  // ---- mid-roll (2.9.0, ADR-090) --------------------------------------------------------------
  // Which list a mid-roll plays: the site's own pre-rolls (cfg.ads, cfg.mid.n of them; 0 = all), unless another plugin
  // answers window.mpAds.mid(kind, cfg) — false: none for this visitor (Master Monetizer: the country's policy), true:
  // the own list, {ads, n}: that list instead. A planner without mid() (Master Monetizer < 1.2) predates the mid-roll
  // and can't be asked, so there is none rather than ads a country may have turned off. Never for VIPs (Members VIP
  // sets cfg.noads; window.mmNoAds) and never from ad_frequency: that one counts plays, a mid-roll is inside one.
  const midList = async kind => {
    if (cfg.noads || window.mmNoAds) return null;
    let a = true;
    if (window.mpAds) {
      if (typeof window.mpAds.mid !== 'function') return null;
      try { a = await Promise.race([window.mpAds.mid(kind, cfg), new Promise(r => setTimeout(() => r(false), 3000))]); } catch { a = false; }
    }
    if (a && typeof a === 'object') return Array.isArray(a.ads) && a.ads.length ? { ads: a.ads, n: a.n || 0 } : null;
    return a && (cfg.ads || []).length ? { ads: cfg.ads, n: cfg.mid.n } : null;
  };
  // The break once more partway through the video: a film at cfg.mid.movie seconds, an episode at cfg.mid.tv of its
  // length, then every cfg.mid.every seconds if set; never in a video shorter than cfg.mid.min, nor in its last
  // cfg.mid.tail seconds. A point plays only when the visitor gets there by watching — resuming or jumping past it
  // shows nothing — and once per play. MID_ASK seconds before (or cfg.mid.warn, if longer) the tags are asked, fresh
  // (new CACHEBUSTING: the network fills them now); once something came back, «Publicidad en N» counts down in a corner
  // (never a notice for a break that won't come). At the point the film pauses only if something came back, the ads
  // play in the pre-roll's layer (the auto close of playAd when cfg.mid.auto) and the film goes on at the same second,
  // in the same full screen. A blocker hiding them ends the mid-roll for this play. `kind` = 'movie' | 'tv'.
  const MID_ASK = 4; // seconds: asked at least this early, and at the point never waited for longer
  const MID_STALE = 60e3; // ms: tags asked longer ago than this (the visitor paused right before the point) are asked again
  const midroll = (box, kind, adv) => {
    const M = cfg.mid, played = new Set();
    const main = e => e.target instanceof HTMLVideoElement && !e.target.closest('.mp-lay');
    const hold = e => { if (main(e)) e.target.pause(); }; // nothing may start the film again under the ads
    // asked = the request for the point askedFor (a promise of the ads), got = its ads once back (null = not yet)
    let last = -1, busy = false, off = false, soon = null, asked = null, askedFor = -1, askedAt = 0, got = null;
    // the points of a video of d seconds, in order
    const points = d => {
      if (!(d > 0) || !isFinite(d) || d < M.min) return [];
      const out = [];
      for (let p = kind === 'tv' ? Math.round(d * M.tv) : M.movie; p > 0 && p <= d - M.tail && out.length < 50; p += M.every) {
        out.push(p);
        if (!M.every) break;
      }
      return out;
    };
    // Where the layer goes: inside the element in full screen when that one is in this player (a full screen of its
    // own, e.g. Plyr's), so it is seen; the theme's full screen holds the whole player, so the box itself is fine there
    const place = () => {
      const fs = document.fullscreenElement || document.webkitFullscreenElement;
      return fs && fs !== box && box.contains(fs) && !(fs instanceof HTMLVideoElement) ? fs : box;
    };
    // A <video> in full screen by itself (its native controls, the iPhone's player) can't show anything on top: it
    // leaves full screen for the break, and the film goes on in the page.
    const unfull = m => {
      if (m.webkitDisplayingFullscreen && m.webkitExitFullscreen) { try { m.webkitExitFullscreen(); } catch {} }
      const fs = document.fullscreenElement || document.webkitFullscreenElement;
      if (fs instanceof HTMLVideoElement) { try { const p = (document.exitFullscreen || document.webkitExitFullscreen).call(document); if (p && p.catch) p.catch(() => {}); } catch {} }
    };
    const note = n => {
      if (!M.warn || !cfg.i18n.mid_soon) return;
      if (!soon) soon = el('div', 'mp-soon', { 'aria-live': 'polite' });
      const at = place(); if (soon.parentNode !== at) at.appendChild(soon);
      soon.textContent = cfg.i18n.mid_soon.replace(':n', n);
    };
    const unnote = () => { if (soon) soon.remove(); };
    const ask = () => {
      const p = midList(kind).then(l => { if (!l) { off = true; unnote(); return []; } return prerolls(l.ads, l.n, 'mid'); }).catch(() => []);
      got = null; askedAt = Date.now();
      p.then(a => { if (asked === p) got = a; });
      return p;
    };
    const forget = () => { asked = null; askedFor = -1; got = null; };
    const tick = async e => {
      if (!main(e) || busy || off) return;
      const m = e.target, t = m.currentTime, from = last;
      if (m.paused) return;
      last = t;
      // seeks, a server switch and the "resume where I was" jump don't count: only playback does
      if (!(from >= 0 && t > from && t - from < 2)) { unnote(); forget(); return; } // tags asked for a point left behind go stale
      const pts = points(m.duration);
      const due = pts.find(p => !played.has(p) && p > from && p <= t);
      if (due === undefined) {
        const next = pts.find(p => !played.has(p) && p > t), left = next === undefined ? Infinity : next - t;
        if (left <= Math.max(M.warn, MID_ASK) && (askedFor !== next || Date.now() - askedAt > MID_STALE)) { askedFor = next; asked = ask(); }
        if (left <= M.warn && askedFor === next && got && got.length) note(Math.ceil(left)); else unnote();
        return;
      }
      played.add(due); unnote(); busy = true;
      if (askedFor !== due || !asked || Date.now() - askedAt > MID_STALE) { askedFor = due; asked = ask(); }
      const ads = await Promise.race([asked, new Promise(r => setTimeout(() => r([]), MID_ASK * 1000))]);
      forget();
      if (!ads.length || !box.isConnected || off) { busy = false; return; } // nothing came back: the film never stops
      unfull(m);
      const layer = place();
      box.classList.add('mp-brk'); // Master Monetizer's pause piece stays away from this pause
      box.addEventListener('play', hold, true);
      m.pause();
      for (let i = 0; i < ads.length && box.isConnected; i++) {
        ads[i].auto = !!M.auto;
        if (ads.length > 1) ads[i].of = [i + 1, ads.length];
        if (!(await playAd(layer, ads[i], adv))) { off = true; break; } // hidden by a blocker: no more breaks
      }
      box.removeEventListener('play', hold, true);
      box.classList.remove('mp-brk');
      busy = false;
      if (box.isConnected) m.play().catch(() => {});
    };
    box.addEventListener('timeupdate', tick, true); // media events don't bubble: capture
    box.addEventListener('pause', e => { if (main(e) && !busy) unnote(); }, true);
  };

  // ---- main player ------------------------------------------------------------------------
  const playMain = async (box, src) => {
    const v = el('video', '', { controls: '', playsinline: '', preload: 'metadata', autoplay: '' });
    if (src.poster) v.poster = src.poster;
    box.appendChild(v);
    const bar = el('div', 'mp-bar'); box.appendChild(bar);
    const mp4 = Object.entries(src.mp4 || {});
    const useHls = src.hls && (cfg.prefer === 'hls' || mp4.length === 0);
    // Prefer hls.js wherever MSE exists (desktop Chrome now also plays HLS natively, but starts at the lowest
    // rendition with no quality control). Native HLS only where MSE is missing (iOS Safari).
    const hasMSE = !!(window.MediaSource || window.ManagedMediaSource);
    if (useHls && !hasMSE && v.canPlayType('application/vnd.apple.mpegurl')) {
      v.src = src.hls;
    } else if (useHls) {
      try {
        const Hls = await loadHls();
        if (Hls.isSupported()) {
          // Start high instead of at the lowest rendition: assume a decent connection (8 Mbps) until measured,
          // and cap to what the player box can actually show. ABR still steps down if the network can't keep up.
          const hls = new Hls({ maxBufferLength: 30, abrEwmaDefaultEstimate: 8e6, startFragPrefetch: true });
          hls.loadSource(src.hls); hls.attachMedia(v);
          hls.on(Hls.Events.MANIFEST_PARSED, (_, d) => {
            const levels = d.levels || [];
            if (levels.length) {
              // Desktop: configured max (1080p default). Phones: 720p (sharp on retina, lighter on mobile data).
              const maxH = window.innerWidth >= 768 ? (cfg.startMax || 1080) : Math.min(cfg.startMax || 1080, 720);
              let best = -1, bestH = 0;
              levels.forEach((l, i) => { const h = l.height || 0; if (h <= maxH && h >= bestH) { best = i; bestH = h; } });
              if (best < 0) { best = levels.reduce((a, l, i) => (l.height || 0) < (levels[a].height || 0) ? i : a, 0); }
              hls.startLevel = best; hls.nextLevel = best;
            }
            if (levels.length < 2) return;
            const order = levels.map((l, i) => [l, i]).sort((a, b) => (b[0].height || b[0].bitrate) - (a[0].height || a[0].bitrate));
            const sel = el('select', 'mp-q', { 'aria-label': cfg.i18n.quality });
            sel.innerHTML = '<option value="-1">' + cfg.i18n.auto + '</option>' + order.map(([l, i]) => '<option value="' + i + '">' + (l.height ? l.height + 'p' : Math.round(l.bitrate / 1000) + 'k') + '</option>').join('');
            sel.addEventListener('change', () => { hls.currentLevel = parseInt(sel.value, 10); });
            bar.appendChild(sel);
          });
          hls.on(Hls.Events.ERROR, (_, d) => { if (d.fatal && mp4.length) { hls.destroy(); v.src = mp4[0][1]; v.play().catch(() => {}); } });
        } else if (mp4.length) v.src = mp4[0][1];
      } catch { if (mp4.length) v.src = mp4[0][1]; }
    } else if (mp4.length) {
      mp4.sort((a, b) => parseInt(b[0]) - parseInt(a[0]));
      v.src = mp4[0][1];
      if (mp4.length > 1) {
        const sel = el('select', 'mp-q', { 'aria-label': cfg.i18n.quality });
        sel.innerHTML = mp4.map(([q, u]) => '<option value="' + u + '">' + q + '</option>').join('');
        sel.addEventListener('change', () => { const t = v.currentTime; v.src = sel.value; v.currentTime = t; v.play().catch(() => {}); });
        bar.appendChild(sel);
      }
    }
    v.play().catch(() => {});
  };

  // ---- the break's pre-rolls ----------------------------------------------------------------
  // The whole list, in its order (adCount 1 = the old single fields: VAST first, MP4 only as its fallback). The VAST
  // tags are asked together; one that comes back empty is left out, so the count is exact before the first ad starts
  // ("AD 1 OF 3"). An entry may carry id/cr (who to tell, see emit), o (its place in the own list) and s (its own skip
  // seconds). brk = the break asking ('pre' or 'mid'), told with every event.
  const prerolls = async (list, count, brk = 'pre') => {
    const len = list.length;
    if (!len) return [];
    const want = count > 0 ? Math.min(count, len) : len;
    const order = list, got = [];
    let i = 0;
    while (got.length < want && i < len) {
      const batch = order.slice(i, i + want - got.length); i += batch.length;
      const res = await Promise.all(batch.map(a => {
        const own = { id: a.id, cr: a.cr, o: a.o, brk, ...(a.s >= 0 ? { skip: a.s } : {}) };
        emit(own, 'req');
        return a.t === 'mp4'
          ? { src: a.u, click: a.c, skip: cfg.skip, impressions: [], clickTrack: [], ...own }
          : loadVast(a.u, a.c).then(v => ({ ...v, ...own })).catch(() => { emit(own, 'empty'); return null; });
      }));
      got.push(...res.filter(Boolean));
    }
    return got;
  };

  const start = async f => {
    const id = f.dataset.source, ref = apiRef(f);
    // iOS only lets a <video> start with sound from a tap. The house ad plays seconds after this one, so its element is
    // made and unlocked now, while the tap still counts (load() inside the gesture is enough for WebKit)
    // The same goes for the 2nd, 3rd… pre-roll: they all play in this one element.
    const adv = adVideo(); adv.load();
    f.classList.add('is-playing');
    f.dispatchEvent(new CustomEvent('mm:play', { bubbles: true }));
    const box = el('div', 'mp'); f.appendChild(box);
    let src, go = () => {};
    try {
      if (ref) {
        // the API player starts looking for servers now and waits for go() (end of the pre-roll) to play
        (await import(cfg.apijs)).mount(box, ref, cfg, new Promise(r => { go = r; }));
      } else {
        const r = await fetch(cfg.api + id, { headers: { Accept: 'application/json' } });
        src = await r.json();
        if (!src.ok) throw new Error(src.error || 'resolve');
      }
    } catch {
      box.remove(); f.classList.remove('is-playing'); fallback(f); return; // provider player as a last resort
    }
    const n = plays() + 1; bump(n);
    // Another plugin may plan this break (window.mpAds.plan, Master Monetizer: campaigns by country…): {ads, n, house}
    // replaces this plugin's own list and frequency (n = how many to play, the rest of the list fills empty VASTs). No answer in time, or none at all → the site's own pre-rolls.
    let plan = null;
    if (window.mpAds && !cfg.noads) { try { plan = await Promise.race([window.mpAds.plan(n, cfg), new Promise(r => setTimeout(() => r(null), 3000))]); } catch {} }
    // A real advertiser always wins: the pre-rolls, one after the other. The house ad ("install the app", house-ad.js)
    // only plays when there are none or every VAST came back empty, and keeps its own frequency cap.
    const list = plan ? plan.ads || [] : cfg.ads || [], hasMp4 = list.some(a => a.t === 'mp4'), hasVast = list.some(a => a.t === 'vast');
    const due = plan ? true : (n - 1) % cfg.freq === 0;
    const ads = due ? await prerolls(list, plan ? plan.n || 0 : cfg.adCount) : [];
    let house = null;
    if (!ads.length && cfg.house && (!plan || plan.house) && !hasMp4 && (due || !hasVast)) { try { house = (await import(cfg.house.js)).pick(cfg.house, box, cfg.skip); } catch {} }
    let hidden = false;
    for (let i = 0; i < ads.length && box.isConnected; i++) {
      if (ads.length > 1) ads[i].of = [i + 1, ads.length];
      // skipped or ended → the next one; hidden by a blocker → no more ads, the film
      if (!(await playAd(box, ads[i], adv))) { hidden = true; break; }
    }
    if (house && !hidden && box.isConnected) houseAd(box, house, adv);
    // Mid-roll: switched on in the settings (cfg.mid) and no blocker seen at the pre-roll. The API player knows the kind
    // from its embed; the site's own sources from the page (cfg.kind)
    if (cfg.mid && !hidden && box.isConnected) midroll(box, ref ? ref.type : cfg.kind === 'tv' ? 'tv' : 'movie', adv);
    if (ref) go(); else if (box.isConnected) await playMain(box, src);
  };

  // Installed from this page (the house ad's tap or the browser's own menu) → the house ad never shows again here.
  if (cfg.house) addEventListener('appinstalled', () => { try { const s = JSON.parse(localStorage.getItem('mp_house')) || {}; s.i = 1; localStorage.setItem('mp_house', JSON.stringify(s)); } catch {} });

  // Delegated + capture phase: wins over the theme's facade handler and keeps working when the theme
  // swaps the player in place (auto-next) or the server switcher changes the facade's source/kind.
  document.addEventListener('click', e => {
    const f = e.target.closest?.('.facade-play, .facade-poster')?.closest('.facade');
    if (!f || !supported(f)) return;
    e.stopImmediatePropagation(); e.preventDefault();
    if (!f.classList.contains('is-playing')) start(f);
  }, true);
}

```

## `/content/cache/assets/plugin/money-player/api-player.js?v=1795196106` (200 · 46396c)
```js
/* Fallback API player (Settings → Player), inside the page instead of the API's iframe.
 * A port of the API's own player (its ui.html, embed mode): same markup, skin, texts, server menus and priorities,
 * and the sections below follow the same order. Loaded by player.js only when the visitor presses play. */
const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

const LANG_ORDER = ['LAT', 'ESP', 'SUB', 'ENG'];
const hoverCapable = window.matchMedia && window.matchMedia('(hover: hover) and (pointer: fine)').matches;
// <pistas> (same code in APIpelismaster src/ui.html and MovieMasterCMS money-player/assets/api-player.js)
// Audio track and subtitles for the server's language. Some HLS bring several audio tracks (es + en + pt…) and their
// DEFAULT is not always the one of the label (LAT with English first, SUB with Spanish first); hls.js plays the DEFAULT.
// LANGUAGE only says "es" (never es-419): Latino and Castellano are told apart by the name, when it says so.
// Returns {audio, sub, ok}: audio = index or -1 (leave it), sub = index or -1 (off), ok = false when the video brings
// several tracks and none in that language (better another server of that language, if one is left).
function eligePistas(audio, subs, lang) {
  audio = audio || []; subs = subs || [];
  var es = function (t) { return /^(es|spa)\b/i.test(t.lang || '') || /espa|spanish|castell|latin|испан/i.test(t.name || ''); };
  var lat = function (t) { return /latin|419|m[eé]xic/i.test(t.name || '') || /^es-(419|mx|us|ar|co|cl|pe|ve)/i.test(t.lang || ''); };
  var cas = function (t) { return /castell|espa[ñn]a|spain|europ|ib[eé]ric/i.test(t.name || '') || /^es-es/i.test(t.lang || ''); };
  var en = function (t) { return /^(en|eng)\b/i.test(t.lang || '') || /english|ingl[eé]s|англ/i.test(t.name || ''); };
  var orig = function (t) { return !es(t); };
  var idx = function (l, f) { for (var i = 0; i < l.length; i++) if (f(l[i])) return i; return -1; };
  var pref = function (l, f) { var i = idx(l, function (t) { return t['default'] && f(t); }); return i < 0 ? idx(l, f) : i; };
  var r = { audio: -1, sub: -1, ok: true };
  if (lang === 'LAT' || lang === 'ESP') {
    var gusta = lang === 'LAT' ? lat : cas, otra = lang === 'LAT' ? cas : lat;
    r.audio = idx(audio, gusta);
    if (r.audio < 0) r.audio = pref(audio, function (t) { return es(t) && !otra(t); });
    if (r.audio < 0) r.audio = pref(audio, es);
  } else if (lang === 'ENG') {
    r.audio = pref(audio, en);
    if (r.audio < 0) r.audio = pref(audio, orig);
  } else if (lang === 'SUB') {
    // original version + Spanish subtitles; with no Spanish subtitles, the Spanish audio beats an original nobody follows
    r.sub = idx(subs, function (t) { return es(t) && !t.forced; });
    var o = idx(audio, function (t) { return orig(t) && /original/i.test(t.name || ''); });
    if (o < 0) o = pref(audio, orig);
    r.audio = r.sub >= 0 || !audio.some(es) ? o : pref(audio, es);
    return r;
  } else return r;
  if (r.audio < 0 && audio.length > 1) r.ok = false;
  return r;
}
// </pistas>
// <motivos> por qué falló un servidor, con detalle para la telemetría (why, <= 48). Idéntico en
// money-player/assets/api-player.js (CMS) y src/publica/player.html (API pública).
//   red:<qué>:<HTTP>@<a|c>  qué pidió hls.js (man = master, niv = variante, frag = trozo, key; -t = se acabó el
//                           tiempo, -x = no se pudo leer), código HTTP (0 = conexión cortada / CORS) y a quién:
//                           a = nuestra API (/s, /g, /p), c = el CDN del host
//   media:<detalle> · hls:<detalle>  errores del decodificador / de hls.js · red:mp4@c, media:src|dec  (<video> MP4)
var MOTIVO_HLS = { manifestLoadError: 'man', manifestLoadTimeOut: 'man-t', manifestParsingError: 'man-x', levelLoadError: 'niv', levelLoadTimeOut: 'niv-t', levelParsingError: 'niv-x', levelEmptyError: 'niv-0', fragLoadError: 'frag', fragLoadTimeOut: 'frag-t', fragParsingError: 'frag-x', keyLoadError: 'key', keyLoadTimeOut: 'key-t', fragDecryptError: 'dec', bufferStalledError: 'stall', bufferAppendError: 'append', bufferAppendingError: 'append', bufferFullError: 'full', manifestIncompatibleCodecsError: 'codec', levelSwitchError: 'switch', internalException: 'int' };
function aQuien(url, api) {
  try { return new URL(url, location.href).host === new URL(api, location.href).host ? 'a' : 'c'; } catch (e) { return '?'; }
}
function motivoHls(d, api) {
  var tipo = d.type === 'networkError' ? 'red' : d.type === 'mediaError' ? 'media' : 'hls';
  var w = tipo + ':' + (MOTIVO_HLS[d.details] || String(d.details || '?').slice(0, 14));
  if (tipo === 'red') {
    var code = d.response && d.response.code != null ? d.response.code : d.networkDetails && d.networkDetails.status != null ? d.networkDetails.status : '';
    var url = d.url || (d.frag && d.frag.url) || (d.context && d.context.url) || '';
    w += ':' + code + (url ? '@' + aQuien(url, api) : '');
  }
  return w.slice(0, 48);
}
function motivoMp4(v) {
  var c = v.error && v.error.code;
  return c === 2 ? 'red:mp4@c' : c === 3 ? 'media:dec' : c === 4 ? 'media:src' : 'media:' + (c || '?');
}
// </motivos>

let openMenu = null;
const closeMenus = () => { if (openMenu) { openMenu.classList.remove('is-open'); const b = openMenu.querySelector('.cfp-menu-btn'); if (b) b.setAttribute('aria-expanded', 'false'); openMenu = null; } };
document.addEventListener('click', e => { if (openMenu && !openMenu.contains(e.target)) closeMenus(); });
document.addEventListener('keydown', e => { if (e.key === 'Escape') closeMenus(); });

// Plyr + hls.js + the skin: once per page, on the first play
const asset = (tag, attrs) => new Promise((res, rej) => {
  const n = Object.assign(document.createElement(tag), attrs);
  n.onload = res; n.onerror = rej; document.head.appendChild(n);
});
let libs;
const load = cfg => libs || (libs = Promise.all([
  asset('link', { rel: 'stylesheet', href: cfg.plyr + '.css' }).then(() => asset('link', { rel: 'stylesheet', href: cfg.apicss })).then(() => cfg.skincss && asset('link', { rel: 'stylesheet', href: cfg.skincss })),
  asset('link', { rel: 'stylesheet', href: cfg.font }).catch(() => {}),
  window.Plyr || asset('script', { src: cfg.plyr + '.min.js' }),
  window.Hls || asset('script', { src: cfg.hlsjs }),
]));

// The API only answers this site's pages: every call carries a pass of a few minutes that this site's server signs
// (GET ref.pass: the address the page of this title carries; the pass is good for this title alone). One is kept until
// shortly before it expires; `renew` asks the server to renew its own key first.
let pase = '', paseHasta = 0, paseDe = '', pidiendo = null;
const getPass = (ref, cfg, renew) => {
  if (!cfg.pass) return Promise.resolve('');
  const at = ref.pass || cfg.pass;
  if (at !== paseDe) { pase = ''; pidiendo = null; paseDe = at; }
  if (!renew && pase && Date.now() < paseHasta) return Promise.resolve(pase);
  return pidiendo || (pidiendo = fetch(at + (renew ? (at.includes('?') ? '&' : '?') + 'renew=1' : ''), { credentials: 'same-origin', headers: { Accept: 'application/json' } })
    .then(r => r.json()).then(j => { pase = j.pass || ''; paseHasta = Date.now() + Math.max(30, (j.ttl || 0) - 60) * 1000; return pase; })
    .catch(() => '').finally(() => { pidiendo = null; }));
};

/**
 * @param box   the .mp element inside the theme's .facade
 * @param ref   {qs, lang, type, season, episode, pass} — what the API's embed URL pointed at
 * @param hold  promise that resolves when playback may start (the pre-roll is over)
 */
export function mount(box, ref, cfg, hold) {
  const T = cfg.i18n.p, Hls = () => window.Hls;
  const LANG_NOMBRE = { LAT: T.lat, ESP: T.esp, SUB: T.sub, ENG: T.eng };
  // 2.6.0 texts; a page still cached with the 2.5 config (up to an hour behind Cloudflare) does not bring them
  const es = T.server === 'Servidor';
  if (!T.servers) Object.assign(T, es ? { servers: 'Servidores', option: 'Opción', more: 'Buscando más servidores…' } : { servers: 'Servers', option: 'Option', more: 'Finding more servers…' });
  if (!T.audio) T.audio = es ? 'Idioma' : 'Language'; // 2.7.0
  const str = s => JSON.stringify(String(s));
  box.innerHTML = '<div class="cfp-player' + (/^[a-z]+$/.test(cfg.skin || '') ? ' cfp-s-' + cfg.skin : '') + '" style="visibility:hidden;--t-play:' + esc(str(T.play)) + ';--t-pause:' + esc(str(T.pause)) + ';--t-volume:' + esc(str(T.volume)) + ';--t-fs:' + esc(str(T.fullscreen)) + ';--t-exit:' + esc(str(T.exit)) + '">'
    + '<div class="cfp-top"><div class="cfp-meta"><span class="cfp-title"></span><span class="cfp-badge"></span></div><div class="cfp-menus"></div></div>'
    + '<div class="cfp-screen"><div class="cfp-videowrap"><video class="cfp-video" playsinline controls></video></div><div class="cfp-frame"></div>'
    + '<div class="cfp-status" style="display:none"><span class="cfp-spinner"></span><span class="cfp-status-text"></span></div></div></div>';
  const root = box.firstChild, $ = c => root.querySelector('.' + c);
  const video = $('cfp-video');

  // ---------- estado ----------
  let servers = [];      // servidores VERIFICADOS de /servers
  let activo = null;     // id del servidor que suena
  let verificando = false;
  let cargaSeq = 0;      // invalida respuestas viejas
  let playSeq = 0;       // sube al cambiar de servidor: invalida reproducciones viejas
  let plyr = null, hls = null;
  let filtro = LANG_NOMBRE[ref.lang] ? ref.lang : ''; // audio elegido en la barra del theme
  const delIdioma = () => { const l = servers.filter(s => !filtro || s.lang === filtro); return l.length ? l : servers; };

  // ---------- uso: cada carga y cada intento se le cuentan a la API (/t), que con eso pone delante lo que reproduce
  // antes y detrás lo que falla. Sin nombres ni URLs: solo el id opaco de la lista. sendBeacon no espera respuesta. ----------
  let cola = [], colaT = 0, carga = '', t0 = 0, intentos = 0, visto = 0, ultT = 0;
  let okDe = '';         // clave (k) del servidor que ya llegó a reproducir en esta carga (un fallo después = corte)
  let dicha = false;     // la lista de esta carga ya se contó (una recarga no la vuelve a contar)
  const envia = () => {
    clearTimeout(colaT);
    while (cola.length) {
      const lote = [];
      while (cola.length && lote.length < 10 && JSON.stringify(lote.concat(cola[0])).length < 3800) lote.push(cola.shift());
      if (!lote.length) { cola.shift(); continue; } // un evento solo ya no cabe: fuera
      const b = new Blob([JSON.stringify(lote)], { type: 'text/plain' });
      try { if (!navigator.sendBeacon || !navigator.sendBeacon(cfg.papi + '/t', b)) fetch(cfg.papi + '/t', { method: 'POST', body: b, keepalive: true, credentials: 'omit' }).catch(() => {}); } catch (e) {}
    }
  };
  const anota = (e, d) => {
    if (!carga || !cfg.papi) return;
    cola.push(Object.assign({ e, c: carga }, d));
    clearTimeout(colaT);
    if (cola.length >= 10) envia(); else colaT = setTimeout(envia, 1500);
  };
  const fin = () => { if (carga && visto >= 1) anota('fin', { visto: Math.round(visto) }); visto = 0; envia(); };
  video.addEventListener('timeupdate', () => { const t = video.currentTime || 0, d = t - ultT; ultT = t; if (d > 0 && d < 2 && !video.paused) visto += d; });
  video.addEventListener('seeking', () => { ultT = video.currentTime || 0; });
  window.addEventListener('pagehide', fin);
  // ms con la pestaña oculta (analítica: un arranque lento en segundo plano no es culpa del servidor)
  let ocultoMs = 0, ocultoDesde = document.hidden ? Date.now() : 0;
  const oculto = () => ocultoMs + (ocultoDesde ? Date.now() - ocultoDesde : 0);
  document.addEventListener('visibilitychange', () => { if (document.hidden) ocultoDesde = Date.now(); else if (ocultoDesde) { ocultoMs += Date.now() - ocultoDesde; ocultoDesde = 0; } });

  // ---------- Plyr con la misma disposición que el reproductor de la API ----------
  // La pantalla completa es del theme (todo el .player: así "saltar anuncio" y "siguiente episodio" quedan dentro)
  const lleno = () => {
    const on = !!box.closest(':fullscreen, .is-fs');
    root.classList.toggle('is-full', on);
    host.classList.toggle('cfp-host', !on); // en la página la cabecera va encima del vídeo 16:9, no dentro
    root.querySelector('[data-plyr="fullscreen"]')?.classList.toggle('plyr__control--pressed', on);
  };
  const host = box.parentNode;
  document.addEventListener('fullscreenchange', lleno);
  // iPhone: the theme's full screen is a class on its player (.is-fs), and it is not always our button that asks for it
  // (the house ad, Escape, the next episode) → follow the class itself
  const clase = new MutationObserver(lleno), marco = box.closest('[data-player]');
  if (marco) clase.observe(marco, { attributes: true, attributeFilter: ['class'] });
  lleno();
  // The theme's "Audio" menu reloads the whole player; when the title has only this API player (its server menus are
  // hidden), the flags above the video do the same without reloading, so the theme's menu goes (.mp-langs, player.css)
  if (marco) {
    const ss = marco.querySelectorAll('.pl-bar .dd-s');
    if (ss.length && [].every.call(ss, d => d.style.display === 'none')) marco.classList.add('mp-langs');
  }
  const ready = load(cfg).then(() => {
    if (!box.isConnected) return;
    root.style.visibility = '';
    if (!window.Plyr) return;
    // Plyr remembers whether captions were on; here each video's language decides
    try { const st = JSON.parse(localStorage.getItem('pm2')); if (st) { delete st.captions; localStorage.setItem('pm2', JSON.stringify(st)); } } catch (e) {}
    plyr = new window.Plyr(video, {
      controls: ['play-large', 'current-time', 'progress', 'duration', 'rewind', 'play', 'fast-forward', 'mute', 'volume', 'pip', 'airplay', 'fullscreen'],
      settings: [], seekTime: 10, speed: { selected: 1, options: [0.75, 1, 1.25, 1.5, 2] },
      i18n: { play: T.play, pause: T.pause, rewind: T.rewind, fastForward: T.forward, mute: T.mute, unmute: T.unmute, enterFullscreen: T.fullscreen, exitFullscreen: T.exit_fullscreen, pip: 'PIP' },
      ratio: '16:9', keyboard: { focused: true, global: false }, tooltips: { controls: false, seek: true }, storage: { enabled: true, key: 'pm2' },
      captions: { active: false, language: 'es', update: true }, // hls.js adds its tracks later; they are only turned on for SUB
    });
    plyr.on('ready', () => {
      const c = root.querySelector('.plyr__controls');
      if (!c || c.querySelector('.cfp-bar')) return;
      const bar = document.createElement('div'); bar.className = 'cfp-bar';
      ['.plyr__time--current', '.plyr__progress__container', '.plyr__time--duration'].forEach(s => { const n = c.querySelector(s); if (n) bar.appendChild(n); });
      c.insertBefore(bar, c.firstChild);
      // pantalla completa: solo el vídeo; el título aparece arriba con los controles (la cabecera se queda en la página)
      const n = document.createElement('div'); n.className = 'cfp-name'; n.textContent = $('cfp-title').textContent;
      c.parentNode.appendChild(n);
      lleno();
      // Plyr solo alterna play/pausa con clic de ratón; en pantallas táctiles un toque solo mostraba los controles.
      // Aquí un toque en cualquier parte de la imagen pausa / continúa (los botones siguen siendo de Plyr).
      plyr.elements.container.addEventListener('click', e => { if (plyr.touch && e.target.closest('.plyr__video-wrapper')) plyr.togglePlay(); });
    });
    const propia = plyr.fullscreen.toggle;
    plyr.fullscreen.toggle = () => {
      // a theme that owns full screen cancels the event; otherwise Plyr's own
      if (box.dispatchEvent(new CustomEvent('mm:fullscreen', { bubbles: true, cancelable: true }))) propia.call(plyr.fullscreen);
      setTimeout(lleno, 60);
    };
  }).catch(() => { if (box.isConnected) root.style.visibility = ''; });

  function estado(txt, kind) {
    const s = $('cfp-status');
    s.className = 'cfp-status' + (kind ? ' is-' + kind : '');
    $('cfp-status-text').textContent = txt || '';
    s.style.display = txt ? '' : 'none';
  }
  function badge(txt, tipo) {
    const b = $('cfp-badge');
    b.textContent = txt || '';
    b.className = 'cfp-badge' + (tipo ? ' is-' + tipo : '');
  }

  // ---------- carga de un título/episodio ----------
  // Se consultan TODAS las fuentes a la vez y, mientras, solo se ve el loading del reproductor. En cuanto la API da la
  // lista (o a los ESPERA_MAX) se pinta el menú y arranca el más rápido. Si la API dice `completando` (alguna web aún no
  // contestó), se le vuelve a preguntar cada MAS_CADA y lo que llega se añade al final del menú sin cortar el vídeo.
  const ESPERA_MAX = 60000;
  const MAS_CADA = 3000, MAS_VUELTAS = 20;
  const ATASCO = 20000;  // vídeo parado esperando datos: pasado esto, al siguiente servidor
  let atasco = 0;
  // Relevo: si a los RELEVO_A el servidor aún no trajo ni un trozo, se prueba en silencio el siguiente (lista → playlist
  // → 1.er trozo) SIN cortar al primero, que sigue cargando. Solo si el segundo completa la prueba y el primero sigue sin
  // nada, se pasa al segundo. El primero no se marca caído ni cuenta como fallo. Una vez por carga.
  const RELEVO_A = 5000;
  let relevos = 0;
  let listoServidor = false, mostrado = false;
  let rechazos = 0;      // veces que la API no aceptó el pase en esta carga
  let recargas = 0;      // listas pedidas de nuevo porque los enlaces dejaron de valer a media reproducción
  let reanudar = 0;      // segundo en el que seguir tras una de esas recargas
  let caducos = 0;       // listas pedidas de nuevo porque el identificador del servidor ya había caducado
  let quiero = null;     // servidor (su clave k) al que volver cuando llegue la lista nueva
  let completando = false; // la API aún espera a alguna web: la lista puede crecer
  let caidos = new Set();  // claves que fallaron en esta carga: no vuelven aunque la API las repita
  let sinNada = false;     // nada suena ni va a sonar (sin servidores o sin ninguno que quede): lo que llegue, arranca
  // The API says nothing about where a server comes from: one menu, "Option 1, 2, 3…" inside each language
  const nombre = s => T.option + ' ' + s.n;
  // the numbers stay put: the ones that arrive late take the next number of their language
  const numera = () => {
    const ult = {};
    servers.forEach(s => { if (s.n) ult[s.lang] = Math.max(ult[s.lang] || 0, s.n); });
    servers.forEach(s => { if (!s.n) s.n = ult[s.lang] = (ult[s.lang] || 0) + 1; });
  };
  const urlServidores = p => cfg.papi + '/servers?' + ref.qs + (ref.lang === 'ENG' ? '&lang=ENG' : '') + (p ? '&pass=' + p : '');
  let llegada = 0;       // orden en que la API los dio: ya viene ordenada por lo que mejor reproduce
  const agrega = lista => {
    let n = 0;
    (lista || []).forEach(s => {
      const k = s.k || s.id;
      if (caidos.has(k) || servers.some(x => x.k === k)) return;
      servers.push({ id: s.id, k, site: s.site, src: s.src, o: ++llegada, n: 0, lang: s.lang, mode: s.mode, type: s.type, detras: !!s.detras, video: cfg.papi + '/video?' + ref.qs + '&noiframe=1&embed=' + s.id });
      n++;
    });
    return n;
  };

  function cargar() {
    const mio = ++cargaSeq;
    playSeq++;                       // cualquier reproducción en curso deja de valer
    detener();
    if (!quiero) { fin(); carga = Math.random().toString(36).slice(2, 12); t0 = Date.now(); intentos = 0; okDe = ''; dicha = false; cuentas = null; vistos = new Set(); relevos = 0; } // una recarga sigue siendo la misma carga
    servers = []; activo = null; verificando = true; root.classList.add('is-loading');
    listoServidor = false; mostrado = false; rechazos = 0; completando = false; caidos = new Set(); sinNada = false;
    pintaMenus(); badge('');
    estado(T.searching, 'loading');
    pideServidores(mio, 0);
    setTimeout(() => { if (mio === cargaSeq && !mostrado) muestra(mio); }, ESPERA_MAX);
  }

  function intentaMostrar(mio) {
    if (mio !== cargaSeq || mostrado) return;
    if (listoServidor) muestra(mio);
  }
  function arrancaMejor() {
    servers.sort((a, b) => ((a.mode === 'proxy') - (b.mode === 'proxy')) || ((a.detras ? 1 : 0) - (b.detras ? 1 : 0)) || (a.o - b.o));
    numera();
    pintaMenus();
    const pedido = quiero && servers.filter(x => x.k === quiero)[0];
    quiero = null;
    if (pedido) { reproduce(pedido, false, okDe === pedido.k); return; }
    const lista = delIdioma(); // primero el audio elegido; si no hay, el mejor de todos (como la API)
    reproduce(lista.filter(x => x.mode !== 'proxy')[0] || lista[0]);
  }
  function muestra(mio) {
    if (mio !== cargaSeq || mostrado) return;
    mostrado = true;
    verificando = false; root.classList.remove('is-loading');
    if (!dicha) dicha = true, anota('lista', { ms: Date.now() - t0, n: servers.length, q: ref.qs, lang: filtro || undefined });
    ready.then(() => {
      if (mio !== cargaSeq) return;
      pintaMenus();
      if (servers.length) arrancaMejor();
      else if (completando) { sinNada = true; estado(T.searching, 'loading'); }
      else { estado(T.no_servers, 'error'); anota('vacio', { ms: Date.now() - t0 }); }
      if (completando) sigue(mio, 0);
    });
  }

  // Phase 2 of a load: the list is out and the API is still waiting for a slow site. What arrives goes to the end of
  // the menu; the video that plays is not touched (unless nothing plays: then the best of the new ones starts).
  function sigue(mio, vuelta) {
    if (mio !== cargaSeq) return;
    if (!completando || vuelta >= MAS_VUELTAS) {
      completando = false; pintaMenus();
      if (sinNada && !servers.length) { estado(T.no_servers, 'error'); anota('vacio', { ms: Date.now() - t0 }); }
      return;
    }
    setTimeout(() => {
      if (mio !== cargaSeq) return;
      getPass(ref, cfg).then(p => fetch(urlServidores(p), { credentials: 'omit' })).then(r => r.ok ? r.json() : null).then(d => {
        if (mio !== cargaSeq) return;
        if (d) {
          completando = !!d.completando;
          if (agrega(d.servers)) {
            numera();
            if (sinNada) { sinNada = false; arrancaMejor(); } else pintaMenus();
          }
        }
        sigue(mio, vuelta + 1);
      }).catch(() => { if (mio === cargaSeq) sigue(mio, vuelta + 1); });
    }, MAS_CADA);
  }

  function pideServidores(mio, vuelta, renueva) {
    getPass(ref, cfg, renueva).then(p => fetch(urlServidores(p), { credentials: 'omit' })).then(r => r.json().then(d => { d.st = r.status; return d; })).then(d => {
      if (mio !== cargaSeq || mostrado) return;   // lista ya mostrada: es fija
      // pase rechazado (caducó la clave del sitio, reloj desajustado): se pide otro, renovando la clave, un par de veces
      if ((d.st === 401 || d.st === 403) && rechazos < 2) { rechazos++; setTimeout(() => { if (mio === cargaSeq && !mostrado) pideServidores(mio, vuelta + 1, true); }, 1200); return; }
      // limite de peticiones (429): esperar en vez de reintentar cada 3 s
      if (d.st === 429) { estado(T.slow || T.loading, "loading"); setTimeout(() => { if (mio === cargaSeq && !mostrado) pideServidores(mio, vuelta + 1); }, 45000); return; }
      agrega(d.servers);
      completando = !!d.completando;
      if (d.meta && d.meta.title) {
        $('cfp-title').textContent = d.meta.title + (ref.type === 'tv' ? ' · ' + (T.season_short || 'T') + ref.season + ' E' + ref.episode : (d.meta.year ? ' (' + d.meta.year + ')' : ''));
        const n = $('cfp-name'); if (n) n.textContent = $('cfp-title').textContent;
      }
      if (!d.pendiente) { listoServidor = true; intentaMostrar(mio); return; }
      if (vuelta < 80) setTimeout(() => { if (mio === cargaSeq && !mostrado) pideServidores(mio, vuelta + 1); }, 3000);
      else { listoServidor = true; intentaMostrar(mio); }
    }).catch(() => {
      if (mio !== cargaSeq || mostrado) return;
      if (vuelta < 80) setTimeout(() => { if (mio === cargaSeq && !mostrado) pideServidores(mio, vuelta + 1); }, 4000);
      else { listoServidor = true; intentaMostrar(mio); }
    });
  }

  // ---------- idiomas: una fila de banderas al lado de «Servidores», con cuántas opciones tiene cada uno ----------
  // SVG y no emoji: Windows no dibuja las banderas emoji. Latino = México, Castellano = España, Subtitulado = CC.
  const BANDERA = {
    LAT: '<svg viewBox="0 0 30 20" aria-hidden="true"><path fill="#006847" d="M0 0h10v20H0z"/><path fill="#fff" d="M10 0h10v20H10z"/><path fill="#ce1126" d="M20 0h10v20H20z"/><circle cx="15" cy="10" r="2.7" fill="#8c6a2f"/></svg>',
    ESP: '<svg viewBox="0 0 30 20" aria-hidden="true"><path fill="#aa151b" d="M0 0h30v20H0z"/><path fill="#f1bf00" d="M0 5h30v10H0z"/></svg>',
    SUB: '<svg viewBox="0 0 30 20" aria-hidden="true"><path fill="#2f3238" d="M0 0h30v20H0z"/><rect x="5" y="4.5" width="20" height="11" rx="2.5" fill="none" stroke="#fff" stroke-width="1.6"/><path fill="#fff" d="M9 8.2h5v1.4H9zM15.5 8.2H21v1.4h-5.5zM9 11h8v1.4H9zM18.5 11H21v1.4h-2.5z"/></svg>',
    ENG: '<svg viewBox="0 0 30 20" aria-hidden="true"><path fill="#b22234" d="M0 0h30v20H0z"/><path stroke="#fff" stroke-width="1.54" d="M0 2.3h30M0 5.4h30M0 8.5h30M0 11.5h30M0 14.6h30M0 17.7h30"/><path fill="#3c3b6e" d="M0 0h13v10.8H0z"/></svg>',
  };
  let cuentas = null;    // opciones por idioma en la pintura anterior (null = aún no se pintó esta carga)
  let cambioAuto = false; // el idioma cambió solo (no había con qué reproducir el elegido)
  let vistos = new Set(); // claves ya pintadas: lo que llega tarde entra con una animación
  const cambiaIdioma = l => {
    if (l === filtro && servers.some(x => x.id === activo)) return;
    filtro = l;
    const cand = servers.filter(x => x.lang === l);
    if (!cand.length) { pintaMenus(); return; }
    const t = video.currentTime || 0;
    if (t > 5) reanudar = t; // sigue en el mismo punto con el otro audio
    reproduce(cand.filter(x => x.mode !== 'proxy')[0] || cand[0], true);
    box.dispatchEvent(new CustomEvent('mm:audio', { bubbles: true, detail: l })); // la barra del theme, al día sin recargar
  };

  // ---------- menú: uno solo, «Servidores», con las opciones agrupadas por idioma ----------
  function pintaMenus() {
    const menus = $('cfp-menus');
    if (!mostrado) { menus.innerHTML = verificando ? '<span class="cfp-sk"></span>' : ''; return; } // mientras carga: el sitio del menú, en gris
    const cuenta = {};
    servers.forEach(s => { if (LANG_NOMBRE[s.lang]) cuenta[s.lang] = (cuenta[s.lang] || 0) + 1; });
    const idiomas = LANG_ORDER.filter(l => cuenta[l]);
    const act = servers.filter(s => s.id === activo)[0], elegido = filtro || (act && act.lang) || '';
    // el idioma: un desplegable como el de «Servidores» que enseña el elegido (si se pasa solo a otro idioma, lo sigue)
    const sel = LANG_NOMBRE[elegido] ? elegido : idiomas[0], varios = idiomas.length > 1;
    const chips = idiomas.length ? '<div class="cfp-menu cfp-langmenu' + (varios ? '' : ' is-one') + (cambioAuto ? ' is-auto' : '') + '">'
      + '<button type="button" class="cfp-menu-btn"' + (varios ? ' aria-haspopup="menu" aria-expanded="false"' : ' tabindex="-1"') + ' aria-label="' + esc(T.audio + ': ' + LANG_NOMBRE[sel]) + '">'
      + '<span class="cfp-flag">' + BANDERA[sel] + '</span><span class="cfp-lang-name">' + esc(LANG_NOMBRE[sel]) + '</span>' + (varios ? '<span class="cfp-menu-caret"></span>' : '') + '</button>'
      + (varios ? '<div class="cfp-menu-panel" role="menu"><div class="cfp-menu-group">' + esc(T.audio) + '</div>' + idiomas.map(l =>
        '<button type="button" class="cfp-item cfp-lang-opt' + (l === sel ? ' is-active' : '') + (cuentas && !cuentas[l] ? ' is-new' : '') + '" data-lang="' + l + '" role="menuitemradio" aria-checked="' + (l === sel) + '">'
        + '<span class="cfp-item-dot"></span><span class="cfp-flag">' + BANDERA[l] + '</span><span class="cfp-item-name">' + esc(LANG_NOMBRE[l]) + '</span>'
        + '<span class="cfp-lang-n' + (cuentas && cuentas[l] && cuentas[l] !== cuenta[l] ? ' is-bump' : '') + '">' + cuenta[l] + '</span></button>').join('') + '</div>' : '')
      + '</div>' : '';
    cambioAuto = false;
    const nuevos = cuentas !== null;
    cuentas = cuenta;
    const lista = servers.filter(s => !filtro || s.lang === filtro);
    // repintar (llegó un servidor tarde) no cierra el menú si estaba abierto, ni lo mueve de donde iba
    const abierto = openMenu && menus.contains(openMenu) ? [].indexOf.call(menus.querySelectorAll('.cfp-menu'), openMenu) : -1;
    const scroll = abierto >= 0 ? openMenu.querySelector('.cfp-menu-panel').scrollTop : 0;
    if (!lista.length) {
      menus.innerHTML = chips + (servers.length ? '<span class="cfp-badge">' + esc(T.no_lang) + '</span>' : (completando ? '<span class="cfp-sk"></span>' : ''));
      if (abierto >= 0) closeMenus();
      ataMenus(menus, abierto, scroll);
      return;
    }
    const tieneActivo = lista.some(s => s.id === activo);
    const grupos = {};
    lista.forEach(s => { const l = LANG_NOMBRE[s.lang] ? s.lang : 'OTRO'; (grupos[l] = grupos[l] || []).push(s); });
    const claves = Object.keys(grupos).sort((a, b) => { const ia = LANG_ORDER.indexOf(a), ib = LANG_ORDER.indexOf(b); return (ia < 0 ? 99 : ia) - (ib < 0 ? 99 : ib); });
    const items = claves.map(l => '<div class="cfp-menu-group">' + (BANDERA[l] ? '<span class="cfp-flag">' + BANDERA[l] + '</span>' : '') + esc(LANG_NOMBRE[l] || T.other) + '</div>' + grupos[l].slice().sort((a, b) => a.n - b.n).map(s =>
      '<button type="button" class="cfp-item' + (s.id === activo ? ' is-active' : '') + (s.mode === 'proxy' ? ' is-proxy' : '') + (nuevos && !vistos.has(s.k) ? ' is-new' : '') + '" data-id="' + esc(s.id) + '" role="menuitem">'
      + '<span class="cfp-item-dot"></span><span class="cfp-item-name">' + esc(nombre(s)) + '</span>'
      + '<span class="cfp-item-kind">' + esc(s.mode === 'proxy' ? T.slow : T.fast) + '</span></button>').join('')).join('')
      + (completando ? '<div class="cfp-menu-more"><span class="cfp-menu-spin"></span>' + esc(T.more) + '</div>' : '');
    servers.forEach(s => vistos.add(s.k));
    menus.innerHTML = chips + '<div class="cfp-menu' + (tieneActivo ? ' has-active' : '') + '">'
      + '<button type="button" class="cfp-menu-btn" aria-haspopup="menu" aria-expanded="false">' + (tieneActivo ? '<span class="cfp-menu-dot"></span>' : '')
      + esc(T.servers) + '<span class="cfp-menu-count">' + lista.length + '</span><span class="cfp-menu-caret"></span></button>'
      + '<div class="cfp-menu-panel" role="menu">' + items + '</div></div>';
    if (abierto >= 0) closeMenus();
    ataMenus(menus, abierto, scroll);
  }
  function ataMenus(menus, abierto, scroll) {
    menus.querySelectorAll('.cfp-menu').forEach((m, n) => {
      const btn = m.querySelector('.cfp-menu-btn'), panel = m.querySelector('.cfp-menu-panel');
      if (!panel) return; // un solo idioma: no hay nada que elegir
      const abre = () => { closeMenus(); m.classList.add('is-open'); btn.setAttribute('aria-expanded', 'true'); openMenu = m; };
      btn.onclick = e => {
        e.stopPropagation();
        if (m.classList.contains('is-open') && !hoverCapable) { closeMenus(); return; }
        abre();
      };
      if (hoverCapable) {
        m.onmouseenter = abre;
        m.onmouseleave = () => { if (openMenu === m) closeMenus(); };
      }
      m.querySelectorAll('.cfp-item[data-id]').forEach(it => {
        it.onclick = e => {
          e.stopPropagation(); closeMenus();
          const id = it.getAttribute('data-id');
          if (id === activo) return;
          const s = servers.filter(x => x.id === id)[0];
          if (s) reproduce(s, true);
        };
      });
      m.querySelectorAll('.cfp-lang-opt').forEach(it => { it.onclick = e => { e.stopPropagation(); closeMenus(); cambiaIdioma(it.getAttribute('data-lang')); }; });
      if (abierto === n) { abre(); panel.scrollTop = scroll; }
    });
  }

  // ---------- reproducción ----------
  function detener() {
    clearTimeout(atasco); video.onwaiting = video.onplaying = video.onpause = video.onloadeddata = null;
    if (hls) { const v = hls; hls = null; try { v.off(Hls().Events.ERROR); v.destroy(); } catch {} }
    try { video.pause(); } catch {}
    video.removeAttribute('src');
    try { video.load(); } catch {}
    const fr = $('cfp-frame'); fr.textContent = ''; fr.style.display = 'none';
  }

  // pre: viene de un relevo ({d: respuesta de /video ya pedida, de: ms perdidos en el primero})
  function reproduce(s, aMano, vuelta, pre) { // vuelta: el mismo servidor tras pedir la lista de nuevo (ni intento ni «ok» nuevos)
    const mio = ++playSeq;
    const anterior = activo;
    activo = s.id; sinNada = false;
    const tA = Date.now(), i = vuelta ? intentos : ++intentos;
    let etapa = 'api'; // hasta dónde llegó (motivos de atasco): man (master) → niv (variante) → frag (1.er trozo) → dec / mp4
    let tL = 0, tH = 0;
    // analítica del arranque: ms desde tA a cada paso (v /video · m master · l variante · f 1.er trozo · p listo)
    let tV = 0, tM = 0, tN = 0, tF = 0, kb = 0, kbs = 0, lv = 0, avanzo = false;
    const oc0 = oculto();
    const cuenta = (e, d) => { if (!vuelta || e === 'corte') anota(e, Object.assign({ id: s.id, i, pos: s.n - 1, auto: aMano ? 0 : 1 }, d)); };
    // The chosen audio has no server (or none left) and another one plays instead: our menus follow it, and once it
    // actually plays the theme's audio menu is told too (mm:audio), so it doesn't go on saying "Latino" over subtitles
    const otro = filtro && LANG_NOMBRE[s.lang] && s.lang !== filtro;
    if (otro) { filtro = s.lang; cambioAuto = true; } // el menú de idioma lo enseña con un destello
    pintaMenus();
    estado(T.loading.replace(':name', nombre(s)), 'loading');
    const antes = reanudar || video.currentTime || 0; // por si hay que pedir la lista de nuevo
    detener();
    const fallo = (msg, why) => {
      if (mio !== playSeq) return;
      // Ya estaba sonando y se corta: los enlaces van atados a la conexión del visitante y caducan a las horas. Con otra
      // red (wifi ↔ datos) dejan de valer todos a la vez → se pide la lista de nuevo y se sigue donde iba.
      const iba = video.currentTime || 0;
      if (cfg.pass && iba > 5 && recargas < 3) { recargas++; reanudar = iba; quiero = s.k; cargar(); return; }
      if (okDe === s.k) cuenta('corte', { why, t: Math.round(iba) }); else cuenta('fail', { why, ms: Date.now() - tA });
      detener();
      // se quita de la lista: ya no funciona
      servers = servers.filter(x => x.id !== s.id);
      caidos.add(s.k);
      activo = null;
      pintaMenus();
      const resto = delIdioma();
      const sig = (pre && resto.filter(x => x.id === anterior)[0]) || resto.filter(x => x.id !== anterior)[0] || resto[0]; // tras un relevo, se vuelve al primero
      if (sig) { estado(msg + ' ' + T.switching.replace(':name', nombre(sig)), 'loading'); setTimeout(() => { if (mio === playSeq) reproduce(sig); }, 900); }
      else { sinNada = true; estado(msg + ' ' + (completando ? T.more : T.none_left), completando ? 'loading' : 'error'); }
    };
    // Ready is only the playlist: the first chunk (or one mid-film) can still not come. Meanwhile the loading shows
    // again, and if it stays like that, fallo(): next server, or a fresh list if it was already playing.
    const vigila = () => {
      const espera = () => {
        if (mio !== playSeq) return;
        estado(T.loading.replace(':name', nombre(s)), 'loading');
        clearTimeout(atasco);
        atasco = setTimeout(() => { if (mio !== playSeq) return; if (video.paused) estado(''); else fallo(T.failed, okDe === s.k ? 'atasco' : 'atasco:' + etapa); }, ATASCO);
      };
      video.onwaiting = espera;
      video.onplaying = video.onpause = e => {
        if (mio !== playSeq) return;
        clearTimeout(atasco); estado('');
        // primer fotograma: cuánto tardó este servidor (sin contar el anuncio) y desde que se abrió el reproductor
        if (e.type === 'playing' && okDe !== s.k) {
          const ahora = Date.now();
          const x = { v: tV - tA, p: tL - tA, ad: tH - tL, oc: oculto() - oc0 };
          if (tM) x.m = tM - tA; if (tN) x.l = tN - tA; if (tF) x.f = tF - tA; if (kb) { x.kb = kb; x.kbs = kbs; } if (lv) x.lv = lv;
          const cn = navigator.connection; if (cn && cn.effectiveType) x.net = cn.effectiveType;
          if (pre) { x.rel = 1; x.de = pre.de; }
          cuenta('ok', { ms: (tL - tA) + (ahora - tH), t: ahora - t0 - (tH - tL), x });
          okDe = s.k;
        }
      };
      if (video.readyState < 3) espera();
    };
    const listo = () => {
      if (mio !== playSeq) return;
      estado('');
      caducos = 0;
      if (reanudar > 0) { try { video.currentTime = reanudar; } catch {} reanudar = 0; }
      if (otro) box.dispatchEvent(new CustomEvent('mm:audio', { bubbles: true, detail: s.lang }));
      badge(nombre(s) + (LANG_NOMBRE[s.lang] ? ' · ' + LANG_NOMBRE[s.lang] : '') + ' · ' + (s.mode === 'proxy' ? T.slow : T.fast), s.mode === 'proxy' ? 'embed' : 'direct');
      tL = Date.now();
      hold.then(() => { // the pre-roll goes first
        if (mio !== playSeq) return;
        tH = Date.now();
        const pr = plyr ? plyr.play() : video.play();
        vigila();
        // Muted only when the browser refuses sound (no gesture), never for a play() cut short by the stream still
        // loading; set on the <video>, not on Plyr, and flagged, so nobody stores it as the visitor's choice.
        if (pr && pr.catch) pr.catch(e => { if (e && e.name === 'NotAllowedError' && !video.muted) { video.dataset.auto = '1'; video.muted = true; } const again = plyr ? plyr.play() : video.play(); if (again && again.catch) again.catch(() => {}); });
      });
    };
    // The audio track/subtitles of the server's language; a video without it goes to another server of that language, if any
    const pistas = (audio, subs) => {
      const p = eligePistas(audio, subs, s.lang);
      if (!p.ok && servers.some(x => x.id !== s.id && x.lang === s.lang)) { fallo(T.failed, 'pista'); return null; }
      return p;
    };
    // Plyr draws the captions itself (it hides the browser's), so they are switched through it
    const subtitulos = (on) => {
      if (!plyr) return;
      try { plyr.toggleCaptions(on); } catch (e) {}
      setTimeout(() => { if (mio === playSeq) try { plyr.toggleCaptions(on); } catch (e) {} }, 400); // the text track arrives a bit later
    };
    const pon = (src, tipo) => {
    if (tipo !== 'mp4' && Hls() && Hls().isSupported()) {
      const H = Hls();
      const h = hls = new H({ maxBufferLength: 30, backBufferLength: 60, manifestLoadingMaxRetry: 2, levelLoadingMaxRetry: 2, fragLoadingMaxRetry: 3, progressive: true, startFragPrefetch: true });
      let recuperado = false;
      // the manifest's tracks decide whether this video will do; hls.js exposes them later (…_TRACKS_UPDATED), where they are picked
      let man = { audio: [], subs: [] };
      h.on(H.Events.MANIFEST_PARSED, (ev, d) => {
        if (hls !== h) return;
        man = { audio: d.audioTracks || [], subs: d.subtitleTracks || [] };
        if (!man.subs.length) subtitulos(false);
        if (pistas(man.audio, man.subs)) listo();
      });
      h.on(H.Events.AUDIO_TRACKS_UPDATED, () => {
        const i = eligePistas(h.audioTracks, man.subs, s.lang).audio;
        if (hls === h && i >= 0 && i !== h.audioTrack) h.audioTrack = i;
      });
      h.on(H.Events.SUBTITLE_TRACKS_UPDATED, () => {
        if (hls !== h) return;
        const i = eligePistas(man.audio, h.subtitleTracks, s.lang).sub;
        h.subtitleTrack = i;
        subtitulos(i >= 0);
      });
      h.on(H.Events.ERROR, (ev, data) => {
        if (hls !== h || mio !== playSeq || !data.fatal) return;
        if (data.type === H.ErrorTypes.MEDIA_ERROR && !recuperado) { recuperado = true; h.recoverMediaError(); return; }
        if (data.type === H.ErrorTypes.NETWORK_ERROR && data.details !== 'manifestLoadError' && !recuperado) { recuperado = true; h.startLoad(); return; }
        fallo(T.failed, motivoHls(data, s.video));
      });
      h.on(H.Events.MANIFEST_LOADED, () => { etapa = 'niv'; if (!tM) tM = Date.now(); });
      h.on(H.Events.LEVEL_LOADED, () => { if (etapa === 'niv') etapa = 'frag'; if (!tN) tN = Date.now(); });
      h.on(H.Events.FRAG_LOADED, (ev, d) => {
        if (etapa === 'frag') etapa = 'dec';
        avanzo = true;
        const f = d && d.frag;
        if (tF || !f || f.type !== 'main') return;
        tF = Date.now();
        const st = f.stats || {}, ld = st.loading || {}, dur = (ld.end || 0) - (ld.start || 0);
        kb = Math.round((st.loaded || 0) / 1024);
        if (dur > 0) kbs = Math.round(kb * 1000 / dur);
        const nv = h.levels && h.levels[f.level]; if (nv && nv.height) lv = nv.height;
      });
      etapa = 'man';
      h.loadSource(src);
      h.attachMedia(video);
    } else {
      etapa = 'mp4';
      video.onloadeddata = () => { if (mio === playSeq && !tF) { tF = Date.now(); avanzo = true; } };
      video.src = src;
      video.onloadedmetadata = () => {
        // native HLS (Safari/iPhone): its tracks are on the <video> itself
        const at = video.audioTracks || [], tt = [...(video.textTracks || [])].filter(t => t.kind === 'subtitles' || t.kind === 'captions');
        const p = pistas([...at].map(t => ({ name: t.label, lang: t.language, default: t.enabled })), tt.map(t => ({ name: t.label, lang: t.language })));
        if (!p) return;
        if (p.audio >= 0) [...at].forEach((t, i) => { t.enabled = i === p.audio; });
        tt.forEach((t, i) => { t.mode = i === p.sub ? 'showing' : 'disabled'; });
        subtitulos(p.sub >= 0);
        listo();
      };
      video.onerror = () => fallo(T.failed, motivoMp4(video));
    }
    };
    const incrusta = url => {
      estado('');
      caducos = 0;
      avanzo = true;
      cuenta('iframe', { ms: Date.now() - tA });
      badge(nombre(s) + (LANG_NOMBRE[s.lang] ? ' · ' + LANG_NOMBRE[s.lang] : ''), 'embed');
      hold.then(() => {
        if (mio !== playSeq) return;
        const fr = $('cfp-frame'), f = document.createElement('iframe');
        f.src = url; f.allowFullscreen = true; f.referrerPolicy = 'origin';
        f.setAttribute('allow', 'autoplay; fullscreen; encrypted-media; picture-in-picture');
        fr.textContent = ''; fr.appendChild(f); fr.style.display = 'block';
      });
    };
    // The id from the list lasts a few minutes and only opens the session link, which is what actually plays (and
    // lasts as long as the film). Already expired (a server picked a while later) or another connection: the list is
    // asked for again and the same server comes back, where the visitor was.
    // (why: api:red = no llegó a la API · http:<status>[:<motivo de la API>] · api:x = respuesta ilegible)
    const releva = () => {
      const sigue = () => mio === playSeq && !avanzo && video.readyState < 3;
      if (!sigue() || relevos) return;
      const sig = delIdioma().filter(x => x.id !== s.id && !caidos.has(x.k) && x.type !== 'iframe')[0];
      if (!sig) return;
      relevos++;
      const ac = new AbortController(), t1 = Date.now(), op = { credentials: 'omit', signal: ac.signal };
      const corta = setTimeout(() => ac.abort(), ATASCO);
      const vale = () => { if (!sigue()) { ac.abort(); throw 0; } };
      const primera = t => { const l = t.split('\n').map(x => x.trim()).filter(x => x && x[0] !== '#')[0]; if (!l) throw 0; return l; };
      const texto = async u => { const r = await fetch(u, op); if (!r.ok) throw 0; return { t: await r.text(), u: r.url || u }; };
      const lee = async (u, max) => { // solo los primeros KB: basta con ver que el host da datos
        const r = await fetch(u, op); if (!r.ok || !r.body) throw 0;
        const rd = r.body.getReader(); let n = 0;
        while (n < max) { const c = await rd.read(); if (c.done) break; n += c.value.length; vale(); }
        try { rd.cancel(); } catch (e) {}
        if (!n) throw 0;
      };
      (async () => {
        const r = await fetch(sig.video + '&r=1', op); if (!r.ok) throw 0;
        const d = await r.json(); vale();
        if (!d || !d.url || d.type === 'iframe') throw 0;
        if ((d.type || sig.type) === 'mp4') await lee(d.url, 262144);
        else {
          let pl = await texto(d.url); vale();
          if (pl.t.indexOf('#EXT-X-STREAM-INF') >= 0) { pl = await texto(new URL(primera(pl.t), pl.u).href); vale(); }
          await lee(new URL(primera(pl.t), pl.u).href, 262144);
        }
        vale(); clearTimeout(corta);
        cuenta('relevo', { why: 'lento:' + etapa, ms: Date.now() - tA, x: { de: Date.now() - t1, et: etapa } });
        reproduce(sig, false, false, { d, de: Date.now() - tA });
      })().catch(() => clearTimeout(corta));
    };
    if (!aMano && !vuelta && !pre && !relevos) setTimeout(releva, RELEVO_A);
    const arranca = d => {
      if (mio !== playSeq) return;
      tV = Date.now();
      if (d.type === 'iframe') return incrusta(d.url);
      pon(d.url, d.type || s.type);
    };
    if (pre && pre.d) { arranca(pre.d); return; }
    fetch(s.video + '&r=1', { credentials: 'omit' }).catch(() => null).then(r => {
      if (mio !== playSeq) return;
      if (!r) { fallo(T.failed, 'api:red'); return; }
      if ((r.status === 410 || r.status === 403) && caducos < 3) { caducos++; quiero = s.k; if (antes > 5) reanudar = antes; cargar(); return; }
      if (!r.ok) return r.json().catch(() => ({})).then(j => fallo(T.failed, 'http:' + r.status + (j && j.c ? ':' + j.c : '')));
      return r.json().then(arranca);
    }).catch(() => fallo(T.failed, 'api:x'));
  }

  // The theme removes .mp when the visitor switches audio/server or the next episode loads: stop everything
  const o = new MutationObserver(() => {
    if (box.isConnected) return;
    o.disconnect();
    fin();
    window.removeEventListener('pagehide', fin);
    document.removeEventListener('fullscreenchange', lleno);
    clase.disconnect();
    if (!host.querySelector('.cfp-player')) { host.classList.remove('cfp-host'); if (marco) marco.classList.remove('mp-langs'); }
    cargaSeq++; playSeq++;
    detener();
    video.onloadedmetadata = video.onerror = null;
    try { plyr && plyr.destroy(); } catch {}
  });
  o.observe(document.body, { childList: true, subtree: true });

  cargar();
}

```

## `/content/cache/assets/plugin/uph-title-details/details.js?v=1794433506` (200 · 6549c)
```js
const sheet = document.querySelector('[data-uph-sheet]');

if (sheet) {
  const nav = sheet.querySelector('[data-sheet-tabs]');
  const tabs = [...nav.querySelectorAll('[data-sheet-tab]')];
  const panels = new Map([...sheet.querySelectorAll('[data-sheet-panel]')].map(panel => [panel.id, panel]));
  const first = tabs[0].hash.slice(1);
  const header = document.querySelector('body > header.hdr');
  const comments = sheet.querySelector('[data-sheet-discussions]');
  const rating = sheet.querySelector('[data-sheet-rating]');
  const actions = sheet.querySelector('[data-sheet-actions]');
  let active = '';

  if (header && 'ResizeObserver' in window) {
    const measure = () => sheet.style.setProperty('--sheet-header', Math.ceil(header.getBoundingClientRect().height) + 'px');
    new ResizeObserver(measure).observe(header);
    measure();
  }
  if (header) {
    const updateHeader = () => header.toggleAttribute('data-uph-sheet-scrolled', window.scrollY > 40);
    window.addEventListener('scroll', updateHeader, {passive: true});
    updateHeader();
  }

  const sectionFor = hash => {
    const id = hash.slice(1);
    if (panels.has(id)) return id;
    if (id === 'trailer' && sheet.querySelector('#trailer')) return 'galeria';
    if (panels.has('comentarios') && (/^td-comment-\d+$/.test(id) || id === 'mm-comments')) return 'comentarios';
    if (id === 'watch' && first === 'episodios') return first;
    return null;
  };

  function select(id) {
    if (id === active) return;
    active = id;
    for (const tab of tabs) {
      const selected = tab.hash === '#' + id;
      tab.setAttribute('aria-selected', String(selected));
      tab.tabIndex = selected ? 0 : -1;
      panels.get(tab.hash.slice(1)).hidden = !selected;
    }

    // Keep the selected label visible on phones without scrolling the page vertically.
    const selected = tabs.find(tab => tab.hash === '#' + id);
    const bounds = nav.getBoundingClientRect();
    const label = selected.getBoundingClientRect();
    if (label.left < bounds.left) nav.scrollLeft -= bounds.left - label.left;
    if (label.right > bounds.right) nav.scrollLeft += label.right - bounds.right;
  }

  function scrollToSection(anchor, id) {
    const panel = panels.get(id);
    const target = document.getElementById(anchor.slice(1));
    (target && panel.contains(target) && target.getClientRects().length ? target : panel).scrollIntoView();
  }

  function open(anchor, scroll = false) {
    const id = sectionFor(anchor);
    if (!id) return;
    const panelTop = panels.get(active)?.getBoundingClientRect().top ?? Infinity;
    const belowPanelStart = id !== active && panelTop < nav.getBoundingClientRect().bottom;
    if (location.hash !== anchor) history.pushState(null, '', anchor);
    select(id);
    if (scroll) scrollToSection(anchor, id);
    else if (belowPanelStart) panels.get(id).scrollIntoView();
  }

  const tabList = document.createElement('div');
  tabList.className = 'uph-sheet-tablist';
  tabList.setAttribute('role', 'tablist');
  tabList.setAttribute('aria-label', nav.parentElement.getAttribute('aria-label'));
  nav.prepend(tabList);
  for (const tab of tabs) {
    const panel = panels.get(tab.hash.slice(1));
    tab.setAttribute('role', 'tab');
    tab.setAttribute('aria-controls', panel.id);
    panel.setAttribute('role', 'tabpanel');
    panel.tabIndex = 0;
    tabList.append(tab);
  }

  const sync = () => select(sectionFor(location.hash) || first);
  sync();
  const initial = sectionFor(location.hash);
  if (initial) requestAnimationFrame(() => scrollToSection(location.hash, initial));
  window.addEventListener('hashchange', sync);
  window.addEventListener('popstate', sync);

  sheet.addEventListener('click', event => {
    const link = event.target.closest('a[href^="#"]');
    if (!link || event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    if (!sectionFor(link.hash)) return;
    event.preventDefault();
    open(link.hash, !link.matches('[data-sheet-tab]'));
  });

  tabList.addEventListener('keydown', event => {
    const index = tabs.indexOf(event.target);
    if (index < 0) return;
    const next = {
      ArrowRight: (index + 1) % tabs.length,
      ArrowLeft: (index + tabs.length - 1) % tabs.length,
      Home: 0,
      End: tabs.length - 1,
      ' ': index,
    }[event.key];
    if (next === undefined) return;
    event.preventDefault();
    tabs[next].focus({preventScroll: true});
    open(tabs[next].hash);
  });

  // Preserve the original widgets, listeners and data. Only change their visual location.
  const main = sheet.closest('main');
  const placeWidgets = () => {
    const discussion = main.querySelector('[data-title-discussions]');
    if (comments && discussion && discussion.parentElement !== comments) comments.append(discussion);
    if (!rating) return;
    for (const [selector, host] of [['[data-title-rating]', rating], ['[data-title-actions]', actions]]) {
      const widget = main.querySelector(selector);
      if (widget && widget.parentElement !== host && !widget.closest('.pl-bar')) host.append(widget);
    }
  };
  placeWidgets();
  if (comments || rating) new MutationObserver(placeWidgets).observe(main, {childList: true, subtree: true});

  const season = sheet.querySelector('.uph-season');
  if (season) {
    document.addEventListener('click', event => {
      if (season.open && !season.contains(event.target)) season.open = false;
    });
    season.addEventListener('keydown', event => {
      if (event.key === 'Escape' && season.open) {
        season.open = false;
        season.querySelector('summary').focus();
      }
    });
  }

  const lightbox = sheet.querySelector('[data-sheet-lightbox]');
  if (lightbox && typeof lightbox.showModal === 'function') {
    const image = lightbox.querySelector('img');
    let opener;
    sheet.addEventListener('click', event => {
      const link = event.target.closest('[data-sheet-image]');
      if (!link || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      opener = link;
      image.src = link.href;
      image.alt = link.dataset.caption;
      lightbox.showModal();
    });
    lightbox.addEventListener('click', event => {
      if (event.target === lightbox || event.target.closest('button')) lightbox.close();
    });
    lightbox.addEventListener('close', () => {
      image.removeAttribute('src');
      opener?.focus({preventScroll: true});
    });
  }
}

```

## /api/player-pass (sin mm_member): status=403 ct=application/json; charset=UTF-8
```json
{"ok":false}
```
