/* Run with: npm run test:snippet   (no browser needed; uses a stub DOM) */
const fs = require('fs'), vm = require('vm'), path = require('path');
const src = fs.readFileSync(path.join(__dirname, '../public/usable.js'), 'utf8');
function run({ search = '', store = {}, attrs = { project: 'prj_test', endpoint: 'https://api.test' } }) {
  const sent = [], dl = {}, ss = { ...store };
  const docEl = { scrollWidth: 1000, scrollHeight: 3000, scrollTop: 0 };
  const script = { getAttribute: (k) => attrs[k.replace('data-', '')] ?? null };
  const doc = { currentScript: script, querySelector: () => script, documentElement: docEl, title: 'T', visibilityState: 'visible', addEventListener: (t, f) => { dl[t] = f; } };
  const win = { location: { pathname: '/a', hash: '', search, origin: 'https://app.test' }, innerWidth: 1000, innerHeight: 800, pageYOffset: 0,
    history: { pushState() {}, replaceState() {} }, sessionStorage: { getItem: (k) => ss[k] ?? null, setItem: (k, v) => { ss[k] = v; } },
    navigator: { sendBeacon: (u) => { sent.push(['beacon', u]); } }, fetch: (u, o) => { sent.push(['fetch', u, JSON.parse(o.body)]); return Promise.resolve(); },
    addEventListener() {}, console: { warn() {} } };
  win.window = win; win.document = doc;
  vm.runInNewContext(src, { ...win, window: win, document: doc, setTimeout, clearTimeout, Blob: class { constructor(p) { this.p = p; } }, console: { warn() {} } });
  return { win, sent, dl, ss };
}
let ok = 0, bad = 0; const t = (n, c) => { c ? ok++ : (bad++, console.log('FAIL', n)); };
const ev = (x, y, tag = 'div') => ({ target: { tagName: tag, id: '', closest: () => null, getAttribute: () => null }, pageX: x, pageY: y });
let r = run({}); r.win.usable('flush'); t('no consent, nothing sent', r.sent.length === 0);
r = run({ search: '?usable_study=st1' }); r.win.usable('flush');
t('study link alone gives consent', r.sent.length === 1 && r.sent[0][2].events.some((e) => e.t === 'ping') && r.sent[0][2].events.some((e) => e.t === 'page_view'));
t('study link creates a session id', !!r.sent[0][2].session && r.sent[0][2].study === 'st1');
r = run({ search: '?usable_study=st1&usable_session=abc123' }); r.win.usable('flush');
t('explicit session id kept', r.sent[0][2].session === 'abc123');
r.dl.click(ev(100, 100)); r.dl.click(ev(102, 101)); r.dl.click(ev(101, 99)); r.win.usable('flush');
const evs = r.sent[1][2].events;
t('3 clicks recorded', evs.filter((e) => e.t === 'click').length === 3);
t('rage click detected', evs.some((e) => e.t === 'rage_click'));
t('dead click flagged', evs.filter((e) => e.t === 'click').every((e) => e.dead === true));
t('click coordinates are page fractions', evs[0].x === 0.1 && evs[0].y === +(100 / 3000).toFixed(4));
r = run({}); r.win.usable('consent', true); r.win.usable('flush'); t('manual consent starts capture', r.sent.length === 1);
r.win.usable('consent', false); r.win.usable('flush'); t('revoking consent stops sending', r.sent.length === 1);
r = run({ attrs: {} }); r.win.usable('flush'); t('missing project key: no send, no crash', r.sent.length === 0);
r = run({ search: '?usable_study=y' });
r.dl.click({ target: { tagName: 'input', id: 'pw', closest: (s) => (s.includes('data-usable-mask') ? {} : null), getAttribute: () => 'secret' }, pageX: 5, pageY: 5 }); r.win.usable('flush');
t('masked element is not described', r.sent[1][2].events.find((e) => e.t === 'click').el === 'input');
console.log(`${ok} passed, ${bad} failed`); process.exit(bad ? 1 : 0);
