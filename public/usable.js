/*! Usable snippet v0.2 – URL + snippet mode. Vanilla JS, no dependencies.
 *
 * Install once, in the <head> of every page of the site under test:
 *   <script async src="https://YOUR-USABLE-HOST/usable.js"
 *           data-project="prj_xxxxxxxx"
 *           data-endpoint="https://YOUR-USABLE-API"></script>
 *
 * Capture is OFF until consent exists. Consent exists when either
 *   (a) the participant arrived through a Usable study link (?usable_study=...), or
 *   (b) your own consent banner calls  usable('consent', true).
 * Never captured: typed values, text content, cookies. Elements with
 * data-usable-mask or data-usable-ignore are never described beyond their tag.
 */
(function (w, d) {
  'use strict';
  if (w.__usableLoaded) return;
  w.__usableLoaded = true;

  var script = d.currentScript || d.querySelector('script[data-project]');
  var cfg = {
    project: script && script.getAttribute('data-project'),
    endpoint: ((script && script.getAttribute('data-endpoint')) || '').replace(/\/$/, ''),
    flushMs: 5000, maxBatch: 50, rageClicks: 3, rageMs: 1000, rageDist: 30
  };
  var queued = (w.usable && w.usable.q) || [];
  var state = { consent: false, session: null, study: null, buf: [], timer: null, clicks: [], maxScroll: 0, pageStart: Date.now(), page: null, sent: 0, started: false, prev: null };

  function rid() { return Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4); }
  function store(k, v) { try { if (v === undefined) return w.sessionStorage.getItem(k); w.sessionStorage.setItem(k, v); } catch (e) { return null; } }
  function pagePath() { return w.location.pathname + (w.location.hash && w.location.hash.indexOf('#/') === 0 ? w.location.hash : ''); }

  /* Describe an element without reading its text or value. */
  function describe(el) {
    if (!el || !el.tagName) return 'unknown';
    var t = el.tagName.toLowerCase();
    if (el.closest && el.closest('[data-usable-mask],[data-usable-ignore]')) return t;
    var id = el.id ? '#' + String(el.id).slice(0, 40) : '';
    var role = el.getAttribute && (el.getAttribute('data-usable-id') || el.getAttribute('aria-label') || '');
    return t + id + (role ? '[' + String(role).slice(0, 40) + ']' : '');
  }
  function interactive(el) {
    return !!(el.closest && el.closest('a,button,input,select,textarea,summary,label,[role=button],[role=link],[role=tab],[onclick],[tabindex]'));
  }

  /* ---- transport -------------------------------------------------- */
  function enqueue(type, data) {
    if (!state.consent) return;
    var e = { t: type, ts: Date.now(), page: state.page };
    for (var k in data) if (Object.prototype.hasOwnProperty.call(data, k)) e[k] = data[k];
    state.buf.push(e);
    if (state.buf.length >= cfg.maxBatch) flush();
    else if (!state.timer) state.timer = setTimeout(flush, cfg.flushMs);
  }
  function flush(useBeacon) {
    if (state.timer) { clearTimeout(state.timer); state.timer = null; }
    if (!state.buf.length || !cfg.endpoint || !cfg.project) return;
    var body = JSON.stringify({
      project: cfg.project, study: state.study, session: state.session,
      vw: w.innerWidth, vh: w.innerHeight, events: state.buf.splice(0, state.buf.length)
    });
    state.sent += 1;
    try {
      if (useBeacon && w.navigator.sendBeacon) { w.navigator.sendBeacon(cfg.endpoint + '/v1/events', new Blob([body], { type: 'text/plain' })); return; }
      w.fetch(cfg.endpoint + '/v1/events', { method: 'POST', body: body, headers: { 'Content-Type': 'text/plain' }, keepalive: true, credentials: 'omit' }).catch(function () {});
    } catch (e) { /* never break the host page */ }
  }

  /* ---- page + route tracking ------------------------------------- */
  function leavePage() {
    if (!state.page) return;
    enqueue('page_end', { ms: Date.now() - state.pageStart, scroll: state.maxScroll });
  }
  function enterPage() {
    var p = pagePath();
    if (p === state.page) return;
    leavePage();
    var from = state.page;
    state.page = p; state.pageStart = Date.now(); state.maxScroll = 0;
    enqueue('page_view', { title: String(d.title || '').slice(0, 80), ref: from });
  }
  function patchHistory() {
    ['pushState', 'replaceState'].forEach(function (fn) {
      var orig = w.history && w.history[fn];
      if (!orig) return;
      w.history[fn] = function () { var r = orig.apply(this, arguments); setTimeout(enterPage, 0); return r; };
    });
    w.addEventListener('popstate', enterPage);
    w.addEventListener('hashchange', enterPage);
  }

  /* ---- interaction listeners ------------------------------------- */
  function onClick(ev) {
    var el = ev.target, doc = d.documentElement;
    var pw = Math.max(doc.scrollWidth, w.innerWidth), ph = Math.max(doc.scrollHeight, w.innerHeight);
    var x = ev.pageX != null ? ev.pageX : ev.clientX, y = ev.pageY != null ? ev.pageY : ev.clientY;
    var now = Date.now();
    var rec = { x: +(x / pw).toFixed(4), y: +(y / ph).toFixed(4), el: describe(el), dead: !interactive(el) };
    enqueue('click', rec);
    state.clicks = state.clicks.filter(function (c) { return now - c.ts <= cfg.rageMs; });
    state.clicks.push({ ts: now, x: x, y: y });
    if (state.clicks.length >= cfg.rageClicks) {
      var f = state.clicks[0], near = state.clicks.every(function (c) { return Math.abs(c.x - f.x) <= cfg.rageDist && Math.abs(c.y - f.y) <= cfg.rageDist; });
      if (near) { enqueue('rage_click', { x: rec.x, y: rec.y, el: rec.el, n: state.clicks.length }); state.clicks = []; }
    }
  }
  function onScroll() {
    var doc = d.documentElement, max = Math.max(1, doc.scrollHeight - w.innerHeight);
    var pct = Math.min(100, Math.round(((w.pageYOffset || doc.scrollTop || 0) / max) * 100));
    if (pct > state.maxScroll) state.maxScroll = pct;
  }
  function onSubmit(ev) { enqueue('form_submit', { el: describe(ev.target) }); }
  function onError(ev) { enqueue('js_error', { msg: String((ev && ev.message) || 'error').slice(0, 120) }); }
  function listen() {
    d.addEventListener('click', onClick, true);
    d.addEventListener('submit', onSubmit, true);
    w.addEventListener('scroll', onScroll, { passive: true });
    w.addEventListener('error', onError);
    d.addEventListener('visibilitychange', function () { if (d.visibilityState === 'hidden') { leavePage(); flush(true); } });
    w.addEventListener('pagehide', function () { leavePage(); flush(true); });
    patchHistory();
  }

  /* ---- consent + session ----------------------------------------- */
  function start() {
    if (!state.consent || state.started) return;
    state.started = true;
    state.session = store('usable_session') || rid();
    store('usable_session', state.session);
    state.study = store('usable_study');
    listen();
    // The "ping" is what the Usable setup screen waits for when it verifies the install.
    enqueue('ping', { v: '0.2', origin: w.location.origin, from: state.study ? 'study' : 'consent' });
    enterPage();
    flush();
  }
  function consent(on) {
    state.consent = !!on;
    store('usable_consent', on ? '1' : '0');
    if (on) start();
    else { state.buf = []; }
  }
  /* A study link carries ?usable_study=<id> (a session id is created if none is given). */
  function fromStudyLink() {
    var s = /[?&]usable_study=([\w-]+)/.exec(w.location.search), m = /[?&]usable_session=([\w-]+)/.exec(w.location.search);
    if (s) { store('usable_study', s[1]); store('usable_session', m ? m[1] : (store('usable_session') || rid())); return true; }
    return store('usable_study') != null && store('usable_session') != null;
  }

  /* ---- public API ------------------------------------------------- */
  function api(cmd, arg) {
    switch (cmd) {
      case 'consent': return consent(arg);
      case 'event': return enqueue('custom', { name: String(arg && arg.name || '').slice(0, 60), props: arg && arg.props });
      case 'task': return enqueue('task', { id: arg && arg.id, status: arg && arg.status });
      case 'ai': return enqueue('ai', arg || {}); // AI observability (advanced)
      case 'flush': return flush();
      case 'debug': return { cfg: cfg, state: state };
    }
  }
  w.usable = function () { return api.apply(null, arguments); };
  w.usable.loaded = true;

  if (!cfg.project) { try { w.console.warn('[usable] missing data-project; nothing will be captured.'); } catch (e) {} return; }
  if (fromStudyLink() || store('usable_consent') === '1') consent(true);
  queued.forEach(function (args) { api.apply(null, args); });
})(window, document);
