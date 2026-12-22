/* Carried over unchanged from the tested prototype (pure functions, no DOM). Typed by the adjacent .d.ts file. */
import { root } from './root';
/* Usable AI observability engine – pure functions (no DOM).
   Summarises AI interactions captured during sessions and detects AI-related usability issues.
   "AI" here means the AI features in the product under test, not Usable itself. */
(function (root) {
  'use strict';

  var OUTCOMES = ['accepted', 'edited', 'rejected', 'regenerated', 'ignored', 'error'];
  var USED = ['accepted', 'edited'];
  var NOT_USED = ['rejected', 'regenerated', 'ignored'];
  var RISK_FLAGS = ['inaccurate', 'unsafe'];
  var SLOW_MS = 6000;
  var MIN_SESSIONS = 3, MIN_OUTPUTS = 5;
  var DEFAULT_PRICES = { in: 2.5, out: 10 };    // placeholder USD per 1M tokens – NOT real vendor pricing

  var TYPES = {
    aireject: { label: 'Low AI acceptance', impact: 3, theme: 'AI trust', hint: 'Review rejected outputs next to what participants were trying to do. Check relevance, tone and whether the output fits the task context.' },
    airegen:  { label: 'AI regeneration loop', impact: 3, theme: 'AI quality', hint: 'Participants are asking again. Check whether the first output misses the intent, or whether controls for refining it are missing.' },
    aislow:   { label: 'Slow AI responses', impact: 2, theme: 'AI performance', hint: 'Slow responses are followed by lower acceptance. Consider progress feedback, streaming output, or a faster model for this feature.' },
    airisk:   { label: 'Flagged AI output used', impact: 4, theme: 'AI risk', hint: 'Participants used output that was reported as problematic. Consider verification cues, source references or review steps before the output can be used.' },
    aierror:  { label: 'AI errors', impact: 3, theme: 'AI reliability', hint: 'AI failures interrupt the task. Check fallback paths, error messages and retry behaviour.' }
  };

  // ---------- helpers ----------
  function sum(a, f) { return a.reduce(function (t, x) { return t + f(x); }, 0); }
  function mean(a) { return a.length ? sum(a, function (x) { return x; }) / a.length : null; }
  function pctile(vals, p) {
    if (!vals.length) return null;
    var s = vals.slice().sort(function (a, b) { return a - b; });
    return s[Math.max(0, Math.ceil(p / 100 * s.length) - 1)];
  }
  function notErr(i) { return i.outcome !== 'error'; }
  function isUsed(i) { return USED.indexOf(i.outcome) > -1; }
  function ratio(a, b) { return b ? a / b : null; }

  function flatten(sessions) {
    var out = [];
    sessions.forEach(function (s) {
      (s.ai || []).forEach(function (i) { out.push(Object.assign({}, i, { sessionId: s.id, studyId: s.studyId, device: s.device, experience: s.experience })); });
    });
    return out;
  }
  function findTrace(sessions, id) {
    for (var k = 0; k < sessions.length; k++) {
      var s = sessions[k], t = (s.ai || []).find(function (i) { return i.id === id; });
      if (t) return Object.assign({}, t, { sessionId: s.id, studyId: s.studyId, device: s.device, experience: s.experience });
    }
    return null;
  }
  function cost(i, prices) {
    var p = prices || DEFAULT_PRICES;
    return ((i.tIn || 0) * (Number(p.in) || 0) + (i.tOut || 0) * (Number(p.out) || 0)) / 1e6;
  }

  // ---------- summary ----------
  function summary(list, sessions, prices) {
    var out = list.filter(notErr), n = list.length, o = out.length, c = {};
    OUTCOMES.forEach(function (k) { c[k] = 0; });
    list.forEach(function (i) { c[i.outcome]++; });
    var reached = sessions.filter(function (s) { return s.aiReach; }), used = reached.filter(function (s) { return (s.ai || []).length; });
    var lat = out.map(function (i) { return i.latencyMs; });
    var rated = out.filter(function (i) { return i.rating; }), down = rated.filter(function (i) { return i.rating === 'down'; }).length;
    var flagged = out.filter(function (i) { return i.flags.length; }).length;
    var total = sum(list, function (i) { return cost(i, prices); }), nUsed = c.accepted + c.edited;
    return {
      n: n, outputs: o, counts: c,
      accept: ratio(nUsed, o), asIs: ratio(c.accepted, o), edit: ratio(c.edited, o), reject: ratio(c.rejected, o), regen: ratio(c.regenerated, o), ignore: ratio(c.ignored, o),
      errorRate: ratio(c.error, n), p50: pctile(lat, 50), p95: pctile(lat, 95),
      flagged: ratio(flagged, o), flaggedN: flagged, ratedN: rated.length, down: down, downRate: ratio(down, rated.length),
      cost: total, costPerSession: used.length ? total / used.length : null, costPerAccepted: nUsed ? total / nUsed : null,
      tokensIn: sum(list, function (i) { return i.tIn || 0; }), tokensOut: sum(list, function (i) { return i.tOut || 0; }),
      sessionsReached: reached.length, sessionsUsed: used.length, adoption: ratio(used.length, reached.length)
    };
  }

  // ---------- health checks ----------
  function level(v, okAt, watchAt, lowerBetter) {
    if (lowerBetter) return v <= okAt ? 'ok' : v <= watchAt ? 'watch' : 'alert';
    return v >= okAt ? 'ok' : v >= watchAt ? 'watch' : 'alert';
  }
  function health(sm) {
    var defs = [
      { key: 'accept', label: 'Acceptance rate', value: sm.accept, n: sm.outputs, min: MIN_OUTPUTS, fmt: 'pct', rule: 'OK at 60% or more · Watch 40–60% · Alert below 40%', f: function (v) { return level(v, 0.6, 0.4, false); } },
      { key: 'regen', label: 'Regeneration rate', value: sm.regen, n: sm.outputs, min: MIN_OUTPUTS, fmt: 'pct', rule: 'OK at 15% or less · Watch up to 25% · Alert above', f: function (v) { return level(v, 0.15, 0.25, true); } },
      { key: 'p95', label: 'Response time (p95)', value: sm.p95, n: sm.outputs, min: MIN_OUTPUTS, fmt: 'ms', rule: 'OK at 6s or less · Watch up to 10s · Alert above', f: function (v) { return level(v, 6000, 10000, true); } },
      { key: 'error', label: 'Error rate', value: sm.errorRate, n: sm.n, min: MIN_OUTPUTS, fmt: 'pct', rule: 'OK at 2% or less · Watch up to 5% · Alert above', f: function (v) { return level(v, 0.02, 0.05, true); } },
      { key: 'flagged', label: 'Outputs with a reported problem', value: sm.flagged, n: sm.outputs, min: MIN_OUTPUTS, fmt: 'pct', rule: 'OK at 5% or less · Watch up to 10% · Alert above', f: function (v) { return level(v, 0.05, 0.1, true); } },
      { key: 'down', label: 'Thumbs-down share of ratings', value: sm.downRate, n: sm.ratedN, min: MIN_OUTPUTS, fmt: 'pct', rule: 'OK at 20% or less · Watch up to 35% · Alert above. Ratings are optional and skew negative, so read with acceptance', f: function (v) { return level(v, 0.2, 0.35, true); } }
    ];
    return defs.map(function (d) {
      var enough = d.value != null && d.n >= d.min;
      return { key: d.key, label: d.label, value: d.value, fmt: d.fmt, n: d.n, rule: d.rule, status: enough ? d.f(d.value) : 'insufficient' };
    });
  }

  // ---------- breakdowns ----------
  function group(list, keyFn) { var g = {}; list.forEach(function (i) { var k = keyFn(i); (g[k] = g[k] || []).push(i); }); return g; }
  function byFeature(list) {
    var g = group(list, function (i) { return i.studyId + '|' + i.feature; });
    return Object.keys(g).map(function (k) {
      var l = g[k], sm = summary(l, [], null);
      return { key: k, studyId: l[0].studyId, feature: l[0].feature, page: l[0].page, n: sm.n, outputs: sm.outputs, accept: sm.accept, regen: sm.regen, errorRate: sm.errorRate, p50: sm.p50, flagged: sm.flagged, downRate: sm.downRate, ratedN: sm.ratedN };
    }).sort(function (a, b) { return b.n - a.n; });
  }
  function byModel(list, prices) {
    var g = group(list, function (i) { return i.model; });
    return Object.keys(g).sort().map(function (m) { var sm = summary(g[m], [], prices); return { model: m, n: sm.n, outputs: sm.outputs, accept: sm.accept, p50: sm.p50, p95: sm.p95, flagged: sm.flagged, errorRate: sm.errorRate, cost: sm.cost, costPerAccepted: sm.costPerAccepted }; });
  }
  function bySegment(list, dim) {
    var g = group(list, function (i) { return i[dim]; });
    return Object.keys(g).sort().map(function (k) { var sm = summary(g[k], [], null); return { value: k, n: sm.n, outputs: sm.outputs, accept: sm.accept, regen: sm.regen, flagged: sm.flagged }; });
  }
  var EDGES = [[0, 2000, 'Under 2s'], [2000, 4000, '2–4s'], [4000, 6000, '4–6s'], [6000, 8000, '6–8s'], [8000, Infinity, '8s or more']];
  function latencyBuckets(list) {
    var out = list.filter(notErr), tot = out.length;
    return EDGES.map(function (e) {
      var l = out.filter(function (i) { return i.latencyMs >= e[0] && i.latencyMs < e[1]; }), u = l.filter(isUsed).length;
      return { label: e[2], n: l.length, share: ratio(l.length, tot), accept: ratio(u, l.length) };
    });
  }
  function errorsByType(list) {
    var g = group(list.filter(function (i) { return i.outcome === 'error'; }), function (i) { return i.error || 'unknown'; });
    return Object.keys(g).sort().map(function (k) { return { type: k, n: g[k].length }; });
  }
  function flagCounts(list) {
    var c = {}; list.filter(notErr).forEach(function (i) { i.flags.forEach(function (f) { c[f] = (c[f] || 0) + 1; }); });
    return Object.keys(c).sort(function (a, b) { return c[b] - c[a]; }).map(function (k) { return { flag: k, n: c[k] }; });
  }
  // Reliance: did participants' use of an output line up with whether a problem was reported?
  function trust(list) {
    var out = list.filter(notErr), t = { usedClean: 0, usedFlagged: 0, rejectedClean: 0, rejectedFlagged: 0, ignored: 0 };
    out.forEach(function (i) {
      var fl = i.flags.length > 0;
      if (isUsed(i)) t[fl ? 'usedFlagged' : 'usedClean']++;
      else if (i.outcome === 'ignored') t.ignored++;
      else t[fl ? 'rejectedFlagged' : 'rejectedClean']++;
    });
    return t;
  }

  // ---------- session helpers ----------
  function sessionHas(s, kind) {
    var ai = s.ai || [];
    if (kind === 'used') return ai.length > 0;
    if (kind === 'none') return !!s.aiReach && ai.length === 0;
    if (kind === 'rejected') return ai.some(function (i) { return i.outcome === 'rejected' || i.outcome === 'regenerated'; });
    if (kind === 'error') return ai.some(function (i) { return i.outcome === 'error'; });
    if (kind === 'flagged') return ai.some(function (i) { return i.flags.length > 0; });
    return true;
  }
  function sessionGroup(s) {
    var ai = s.ai || [];
    if (!s.aiReach) return null;
    if (ai.some(isUsed)) return 'used';
    return ai.length ? 'tried' : 'none';
  }

  // ---------- issue detection (same shape as UsableEngine issues) ----------
  function freqScore(rate) { return rate >= 0.5 ? 4 : rate >= 0.3 ? 3 : rate >= 0.15 ? 2 : 1; }
  function confScore(n) { return n >= 5 ? 4 : n >= 3 ? 3 : n >= 2 ? 2 : 1; }
  function confLabel(n, rate) { return n >= 3 && rate >= 0.25 ? 'Strong signal' : n >= 2 ? 'Emerging' : 'Single observation'; }
  function sevFrom(score) { return score >= 12 ? 'High' : score >= 6 ? 'Medium' : 'Low'; }
  function pc(v) { return Math.round(v * 100) + '%'; }

  function detectIssues(studies, sessions) {
    var issues = [], E = root.UsableEngine;
    studies.forEach(function (st) {
      if (!st.aiFeatures || !st.aiFeatures.length) return;
      var list = sessions.filter(function (s) { return s.studyId === st.id; });
      if (list.length < MIN_SESSIONS) return;
      var all = flatten(list);
      st.aiFeatures.forEach(function (f) {
        var fi = all.filter(function (i) { return i.feature === f.name; }), out = fi.filter(notErr), users = {};
        fi.forEach(function (i) { users[i.sessionId] = 1; });
        var usersList = list.filter(function (s) { return users[s.id]; }), nUsers = usersList.length;
        if (nUsers < MIN_SESSIONS) return;
        function add(type, aff, evidence, title, rule, detail) {
          var ids = Object.keys(aff), n = ids.length, rate = n / nUsers, imp = TYPES[type].impact, fr = freqScore(rate), cf = confScore(n), score = imp * fr;
          issues.push({
            key: type + '|' + st.id + '|' + f.name + '|', type: type, typeLabel: TYPES[type].label, theme: TYPES[type].theme, hint: TYPES[type].hint,
            studyId: st.id, page: f.page, taskTitle: null, label: f.name, title: title, affected: ids, n: n, total: nUsers, rate: rate,
            evidence: evidence.slice(0, 6), quotes: [], rule: rule, impact: imp, frequency: fr, confidence: cf, score: score, priority: imp * fr * cf, severity: sevFrom(score), confLabel: confLabel(n, rate),
            concentrated: E && E.concentration ? E.concentration(aff, usersList) : [], detail: detail
          });
        }
        function collect(filterFn, label) {
          var aff = {}, ev = [];
          out.concat(fi.filter(function (i) { return i.outcome === 'error'; })).sort(function (a, b) { return a.sec - b.sec; }).forEach(function (i) {
            if (filterFn(i) && !aff[i.sessionId]) { aff[i.sessionId] = 1; ev.push({ sessionId: i.sessionId, sec: i.sec, label: label(i) }); }
          });
          return { aff: aff, ev: ev };
        }

        // 1) low acceptance
        var nUsed = out.filter(isUsed).length;
        if (out.length >= MIN_OUTPUTS && nUsed / out.length < 0.5) {
          var a1 = collect(function (i) { return NOT_USED.indexOf(i.outcome) > -1; }, function (i) { return 'Output ' + i.outcome; });
          if (Object.keys(a1.aff).length >= 2) add('aireject', a1.aff, a1.ev, 'Low acceptance of AI output: ' + f.name,
            'Flagged because fewer than 50% of at least ' + MIN_OUTPUTS + ' outputs were accepted or edited, and 2+ sessions did not use an output.',
            nUsed + ' of ' + out.length + ' outputs (' + pc(nUsed / out.length) + ') from ' + f.name + ' were accepted or edited; the rest were rejected, regenerated or ignored.');
        }
        // 2) regeneration
        var regenN = out.filter(function (i) { return i.outcome === 'regenerated'; }).length;
        if (out.length >= MIN_OUTPUTS && regenN / out.length >= 0.15) {
          var a2 = collect(function (i) { return i.outcome === 'regenerated'; }, function () { return 'Asked the AI to try again'; });
          if (Object.keys(a2.aff).length >= 2) add('airegen', a2.aff, a2.ev, 'Participants regenerate ' + f.name + ' output',
            'Flagged because at least 15% of outputs were regenerated and 2+ sessions asked for another attempt.',
            regenN + ' of ' + out.length + ' outputs (' + pc(regenN / out.length) + ') were regenerated in ' + Object.keys(a2.aff).length + ' sessions.');
        }
        // 3) slow responses lower acceptance
        var slow = out.filter(function (i) { return i.latencyMs >= SLOW_MS; }), fast = out.filter(function (i) { return i.latencyMs < SLOW_MS; });
        if (slow.length >= 3 && fast.length >= 3) {
          var accS = slow.filter(isUsed).length / slow.length, accF = fast.filter(isUsed).length / fast.length;
          if (accF - accS >= 0.2) {
            var a3 = collect(function (i) { return i.latencyMs >= SLOW_MS && !isUsed(i); }, function (i) { return 'Waited ' + (i.latencyMs / 1000).toFixed(1) + 's, then ' + i.outcome; });
            if (Object.keys(a3.aff).length >= 2) add('aislow', a3.aff, a3.ev, 'Slow responses reduce use of ' + f.name,
              'Flagged because outputs taking 6s or more were accepted at least 20 points less often than faster ones (3+ of each).',
              'Acceptance is ' + pc(accS) + ' for responses of 6s or more (n=' + slow.length + ') against ' + pc(accF) + ' for faster ones (n=' + fast.length + ').');
          }
        }
        // 4) flagged output used
        var a4 = collect(function (i) { return isUsed(i) && i.flags.some(function (x) { return RISK_FLAGS.indexOf(x) > -1; }); }, function (i) { return 'Used an output reported as ' + i.flags.join(', '); });
        if (Object.keys(a4.aff).length >= 1) add('airisk', a4.aff, a4.ev, 'Participants used flagged output from ' + f.name,
          'Flagged because at least one output reported as inaccurate or unsafe was accepted or edited and used.',
          Object.keys(a4.aff).length + ' session' + (Object.keys(a4.aff).length > 1 ? 's' : '') + ' used output that was reported as inaccurate or unsafe.');
        // 5) errors
        var errN = fi.filter(function (i) { return i.outcome === 'error'; }).length;
        if (errN >= 2 && errN / fi.length >= 0.05) {
          var a5 = collect(function (i) { return i.outcome === 'error'; }, function (i) { return 'AI error: ' + i.error; });
          add('aierror', a5.aff, a5.ev, 'AI errors in ' + f.name,
            'Flagged because at least 2 AI calls failed and failures were at least 5% of calls.',
            errN + ' of ' + fi.length + ' AI calls (' + pc(errN / fi.length) + ') failed.');
        }
      });
    });
    return issues;
  }

  root.UsableAI = {
    OUTCOMES: OUTCOMES, USED: USED, NOT_USED: NOT_USED, RISK_FLAGS: RISK_FLAGS, SLOW_MS: SLOW_MS, DEFAULT_PRICES: DEFAULT_PRICES, TYPES: TYPES, MIN_OUTPUTS: MIN_OUTPUTS,
    flatten: flatten, findTrace: findTrace, cost: cost, summary: summary, health: health, byFeature: byFeature, byModel: byModel, bySegment: bySegment,
    latencyBuckets: latencyBuckets, errorsByType: errorsByType, flagCounts: flagCounts, trust: trust, sessionHas: sessionHas, sessionGroup: sessionGroup,
    detectIssues: detectIssues, pctile: pctile, isUsed: isUsed
  };
})(root);

export const UsableAI = root.UsableAI;
