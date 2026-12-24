/* Carried over unchanged from the tested prototype (pure functions, no DOM). Typed by the adjacent .d.ts file. */
import { root } from './root';
/* Usable verification engine – pure functions (no DOM).
   Re-measures the same signal in a later test round to see whether a fix worked.
   Honest by design: small samples give "Directional" results, tiny samples give no verdict. */
(function (root) {
  'use strict';

  var MIN_N = 5;            // sessions needed in EACH round before a verdict is given
  var CHANGE = 0.10;        // a change smaller than 10 points is "no clear change"
  var SLOW_FACTOR = 1.6;

  function median(a) { if (!a.length) return null; var s = a.slice().sort(function (x, y) { return x - y; }), m = Math.floor(s.length / 2); return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; }
  function last(a) { return a[a.length - 1]; }

  // 95% Wilson score interval for a proportion
  function wilson(k, n) {
    if (!n) return [0, 1];
    var z = 1.96, p = k / n, d = 1 + z * z / n, c = p + z * z / (2 * n), a = z * Math.sqrt(p * (1 - p) / n + z * z / (4 * n * n));
    return [Math.max(0, (c - a) / d), Math.min(1, (c + a) / d)];
  }
  function exitPage(s) { var p = s.path; return p.length > 1 && last(p) === 'Exit' ? p[p.length - 2] : null; }
  function timeOnPage(s, page) {
    var t = 0;
    s.steps.forEach(function (st, i) { var nx = s.steps[i + 1]; if (st.page === page && nx) t += nx.sec - st.sec; });
    return t;
  }
  function typicalVisit(sessions) {
    var d = [];
    sessions.forEach(function (s) { s.steps.forEach(function (st, i) { var nx = s.steps[i + 1]; if (nx && st.page !== 'Complete' && st.page !== 'Exit') d.push(nx.sec - st.sec); }); });
    return median(d);
  }

  /* How many sessions show the signal identified by `key`, ignoring detection thresholds.
     Returns { supported, k, n, ids }. AI signals are not auto-verifiable in this prototype. */
  function rate(key, sessions, study, baseSessions) {
    var p = String(key).split('|'), type = p[0], page = p[2], label = p[3] || '', ids = [], n = sessions.length;
    function hit(s) {
      if (type === 'rage' || type === 'dead') return s.events.some(function (e) { return e.type === type && e.page === page && e.label === label; });
      if (type === 'backtrack') return s.events.some(function (e) { return e.type === 'backtrack' && e.page === page; });
      if (type === 'exit') return exitPage(s) === page;
      return false;
    }
    if (type === 'rage' || type === 'dead' || type === 'backtrack' || type === 'exit') {
      sessions.forEach(function (s) { if (hit(s)) ids.push(s.id); });
      return { supported: true, k: ids.length, n: n, ids: ids };
    }
    if (type === 'slow') {
      var typ = typicalVisit(baseSessions && baseSessions.length ? baseSessions : sessions), thr = typ ? SLOW_FACTOR * typ : null;
      if (!thr) return { supported: false, k: 0, n: n, ids: [] };
      sessions.forEach(function (s) { if (timeOnPage(s, page) >= thr) ids.push(s.id); });
      return { supported: true, k: ids.length, n: n, ids: ids, threshold: Math.round(thr) };
    }
    if (type === 'taskfail' || type === 'ease') {
      var idx = study ? study.tasks.findIndex(function (t) { return t.id === page; }) : -1;
      if (idx < 0) return { supported: false, k: 0, n: n, ids: [] };
      var pool = sessions.filter(function (s) { return type === 'taskfail' ? s.tasks.length > idx : (s.seq && s.seq[idx] != null); });
      pool.forEach(function (s) { if (type === 'taskfail' ? !s.tasks[idx] : s.seq[idx] <= 4) ids.push(s.id); });
      return { supported: true, k: ids.length, n: pool.length, ids: ids };
    }
    return { supported: false, k: 0, n: n, ids: [] };
  }

  /* Compare the same signal across two rounds.
     verdict: met | improved | nochange | worse | insufficient | nobaseline
     strength: Clear (95% intervals do not overlap) | Directional | null */
  function verify(before, after, target) {
    var r1 = before.n ? before.k / before.n : null, r2 = after.n ? after.k / after.n : null;
    var ci1 = wilson(before.k, before.n), ci2 = wilson(after.k, after.n);
    var out = { r1: r1, r2: r2, ci1: ci1, ci2: ci2, n1: before.n, n2: after.n, k1: before.k, k2: after.k, target: target, verdict: null, strength: null, change: null };
    if (before.n < MIN_N || after.n < MIN_N) { out.verdict = 'insufficient'; return out; }
    if (!before.k) { out.verdict = 'nobaseline'; return out; }
    out.change = r2 - r1;
    var separated = (r2 < r1 && ci2[1] < ci1[0]) || (r2 > r1 && ci2[0] > ci1[1]);
    out.strength = separated ? 'Clear' : 'Directional';
    if (target != null && r2 <= target) out.verdict = 'met';
    else if (out.change <= -CHANGE) out.verdict = 'improved';
    else if (out.change >= CHANGE) out.verdict = 'worse';
    else out.verdict = 'nochange';
    return out;
  }

  root.UsableFlow = { MIN_N: MIN_N, CHANGE: CHANGE, wilson: wilson, rate: rate, verify: verify, exitPage: exitPage };
})(root);

export const UsableFlow = root.UsableFlow;
