/* Carried over unchanged from the tested prototype (pure functions, no DOM). Typed by the adjacent .d.ts file. */
import { root } from './root';
/* Usable analysis engine – pure functions (no DOM).
   Detects usability issues from sessions and compares cohorts of sessions.
   Every detection carries a plain-language rule so researchers can judge it. */
(function (root) {
  'use strict';

  var FR = ['rage', 'dead', 'backtrack'];
  var MIN_SESSIONS = 3;            // a study needs at least this many sessions before issues are detected
  var SLOW_FACTOR = 1.6;           // "time sink" = page time >= 1.6x the study's typical page time
  var SLOW_MIN_SECONDS = 45;
  var TASK_SUCCESS_FLOOR = 0.7;
  var EASE_FLOOR = 5;              // mean ease rating below this (1–7 scale) is flagged
  var EXIT_MIN_RATE = 0.15;

  function sum(a, f) { return a.reduce(function (t, x) { return t + f(x); }, 0); }
  function mean(a) { return a.length ? sum(a, function (x) { return x; }) / a.length : null; }
  function median(a) {
    if (!a.length) return null;
    var s = a.slice().sort(function (x, y) { return x - y; }), m = Math.floor(s.length / 2);
    return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
  }
  function pctRound(a, b) { return b ? Math.round(a / b * 100) : 0; }
  function hasFriction(s) { return s.events.some(function (e) { return FR.indexOf(e.type) > -1; }); }
  function last(a) { return a[a.length - 1]; }
  function exitPageOf(s) { var p = s.path; return p.length > 1 && last(p) === 'Exit' ? p[p.length - 2] : null; }

  var TYPES = {
    rage:      { label: 'Rage clicks',        impact: 3, theme: 'Discoverability', hint: 'Check that the control is visible, clearly labelled and gives immediate feedback when activated.' },
    dead:      { label: 'Dead clicks',        impact: 2, theme: 'Affordance',      hint: 'Check whether this element looks interactive but is not. Make it work, or restyle it so it no longer looks clickable.' },
    backtrack: { label: 'Backtracking',       impact: 2, theme: 'Navigation',      hint: 'Check whether titles, labels and next steps make it clear where participants are and what to do next.' },
    exit:      { label: 'Drop-off',           impact: 4, theme: 'Drop-off',        hint: 'Review what participants expect to find on this page and what stops them from continuing.' },
    slow:      { label: 'Time sink',          impact: 2, theme: 'Efficiency',      hint: 'Look for dense content, unclear sequencing or missing guidance that slows participants down.' },
    taskfail:  { label: 'Task failure',       impact: 4, theme: 'Task success',    hint: 'Replay the failed sessions to find the first point where participants went off track.' },
    ease:      { label: 'Low perceived ease', impact: 3, theme: 'Perceived ease',  hint: 'Read the comments alongside the replays to understand what felt difficult.' }
  };

  function freqScore(rate) { return rate >= 0.5 ? 4 : rate >= 0.3 ? 3 : rate >= 0.15 ? 2 : 1; }
  function confScore(n) { return n >= 5 ? 4 : n >= 3 ? 3 : n >= 2 ? 2 : 1; }
  function confLabel(n, rate) { return n >= 3 && rate >= 0.25 ? 'Strong signal' : n >= 2 ? 'Emerging' : 'Single observation'; }
  function sevFrom(score) { return score >= 12 ? 'High' : score >= 6 ? 'Medium' : 'Low'; }

  // ---------- context ----------
  function buildCtx(studies, sessions) {
    var med = {}, map = {};
    studies.forEach(function (st) {
      map[st.id] = st;
      med[st.id] = median(sessions.filter(function (x) { return x.studyId === st.id; }).map(function (x) { return x.duration; }));
    });
    return { studies: map, med: med, issueMap: {} };
  }
  function attrs(s, ctx) {
    var m = ctx.med[s.studyId], ease = (s.seq && s.seq.length) ? mean(s.seq) : null;
    return {
      outcome: last(s.path) === 'Complete' ? 'completed' : 'abandoned',
      friction: hasFriction(s) ? 'with' : 'without',
      speed: m == null ? null : (s.duration <= m ? 'fast' : 'slow'),
      ease: ease == null ? null : (ease <= 4 ? 'low' : 'high'),
      easeAvg: ease
    };
  }

  // ---------- issue detection ----------
  function concentration(affected, list) {
    var out = [];
    if (Object.keys(affected).length < 2) return out;
    ['device', 'experience'].forEach(function (dim) {
      var vals = {};
      list.forEach(function (s) { var v = s[dim], x = vals[v] = vals[v] || { n: 0, a: 0 }; x.n++; if (affected[s.id]) x.a++; });
      Object.keys(vals).forEach(function (v) {
        var V = vals[v], on = 0, oa = 0;
        Object.keys(vals).forEach(function (o) { if (o !== v) { on += vals[o].n; oa += vals[o].a; } });
        if (V.n >= 3 && on >= 3) {
          var rin = V.a / V.n, rout = oa / on;
          if (rin >= 0.5 && rin - rout >= 0.3) out.push({ dim: dim, value: v, rateIn: rin, rateOut: rout, nIn: V.n, nOut: on });
        }
      });
    });
    return out;
  }

  function makeIssue(o) {
    var affectedIds = Object.keys(o.affected), n = affectedIds.length, rate = o.total ? n / o.total : 0;
    var impact = TYPES[o.type].impact, freq = freqScore(rate), conf = confScore(n), score = impact * freq;
    return {
      key: o.key, type: o.type, typeLabel: TYPES[o.type].label, theme: TYPES[o.type].theme, hint: TYPES[o.type].hint,
      studyId: o.studyId, page: o.page || null, taskTitle: o.taskTitle || null, label: o.label || null, title: o.title,
      affected: affectedIds, n: n, total: o.total, rate: rate,
      evidence: o.evidence.slice(0, 6), quotes: o.quotes || [], rule: o.rule,
      impact: impact, frequency: freq, confidence: conf, score: score, priority: impact * freq * conf,
      severity: sevFrom(score), confLabel: confLabel(n, rate),
      concentrated: o.concentrated || [], detail: o.detail
    };
  }

  function detectIssues(studies, sessions) {
    var issues = [];
    studies.forEach(function (st) {
      var list = sessions.filter(function (x) { return x.studyId === st.id; }), N = list.length;
      if (N < MIN_SESSIONS) return;
      var byId = {}; list.forEach(function (s) { byId[s.id] = s; });
      var where = function (aff) { return concentration(aff, list); };

      // 1) rage / dead / backtrack – grouped by page and label
      var groups = {};
      list.forEach(function (s) {
        s.events.forEach(function (e) {
          if (FR.indexOf(e.type) < 0) return;
          var label = e.type === 'backtrack' ? '' : e.label, k = e.type + '|' + st.id + '|' + e.page + '|' + label;
          var g = groups[k] = groups[k] || { type: e.type, page: e.page, label: label, aff: {}, ev: [] };
          if (!g.aff[s.id]) { g.aff[s.id] = 1; g.ev.push({ sessionId: s.id, sec: e.sec, label: e.label }); }
        });
      });
      Object.keys(groups).forEach(function (k) {
        var g = groups[k], n = g.ev.length, min = g.type === 'rage' ? 1 : 2;
        if (n < min) return;
        var title = g.type === 'backtrack' ? 'Participants backtrack to ' + g.page : g.label + ' (' + g.page + ')';
        var rule = g.type === 'rage' ? 'Flagged because at least one participant clicked the same control repeatedly in quick succession.'
          : g.type === 'dead' ? 'Flagged because at least 2 sessions clicked an element that did not respond.'
          : 'Flagged because at least 2 sessions returned to this page after moving on.';
        issues.push(makeIssue({ key: k, type: g.type, studyId: st.id, page: g.page, label: g.label, title: title, affected: g.aff, total: N, evidence: g.ev, rule: rule, concentrated: where(g.aff),
          detail: (g.type === 'backtrack' ? 'Participants returned to ' : g.label + ' on ') + g.page + (g.type === 'backtrack' ? ' after moving on' : '') + ' in ' + n + ' of ' + N + ' sessions (' + pctRound(n, N) + '%).' }));
      });

      // 2) exit hotspots
      var ex = {};
      list.forEach(function (s) {
        var p = exitPageOf(s); if (!p) return;
        var g = ex[p] = ex[p] || { aff: {}, ev: [] };
        g.aff[s.id] = 1; g.ev.push({ sessionId: s.id, sec: last(s.steps).sec, label: 'Left without completing' });
      });
      Object.keys(ex).forEach(function (p) {
        var g = ex[p], n = g.ev.length;
        if (n < 2 || n / N < EXIT_MIN_RATE) return;
        issues.push(makeIssue({ key: 'exit|' + st.id + '|' + p + '|', type: 'exit', studyId: st.id, page: p, title: 'Participants leave at ' + p, affected: g.aff, total: N, evidence: g.ev,
          rule: 'Flagged because at least 2 sessions, and at least ' + Math.round(EXIT_MIN_RATE * 100) + '% of the study, ended on this page without completing.', concentrated: where(g.aff),
          detail: n + ' of ' + N + ' sessions (' + pctRound(n, N) + '%) ended on ' + p + ' without completing the study.' }));
      });

      // 3) time sinks
      var visitsAll = [], pg = {};
      list.forEach(function (s) {
        s.steps.forEach(function (stp, i) {
          var nx = s.steps[i + 1]; if (!nx || stp.page === 'Complete' || stp.page === 'Exit') return;
          var d = nx.sec - stp.sec; visitsAll.push(d);
          var g = pg[stp.page] = pg[stp.page] || { d: [], per: {}, ev: {} };
          g.d.push(d); g.per[s.id] = (g.per[s.id] || 0) + d; if (!g.ev[s.id]) g.ev[s.id] = stp.sec;
        });
      });
      var typical = median(visitsAll);
      if (typical) Object.keys(pg).forEach(function (p) {
        var g = pg[p], avg = mean(g.d);
        if (g.d.length < 3 || avg < SLOW_FACTOR * typical || avg < SLOW_MIN_SECONDS) return;
        var aff = {}, ev = [];
        Object.keys(g.per).forEach(function (sid) { if (g.per[sid] >= SLOW_FACTOR * typical) { aff[sid] = 1; ev.push({ sessionId: sid, sec: g.ev[sid], label: 'Spent ' + Math.round(g.per[sid]) + 's here' }); } });
        if (Object.keys(aff).length < 2) return;
        issues.push(makeIssue({ key: 'slow|' + st.id + '|' + p + '|', type: 'slow', studyId: st.id, page: p, title: 'Participants spend a long time on ' + p, affected: aff, total: N, evidence: ev,
          rule: 'Flagged because the average time on this page is at least ' + SLOW_FACTOR + '× the study\'s typical page time (' + Math.round(typical) + 's) and at least ' + SLOW_MIN_SECONDS + 's, in 2+ sessions.', concentrated: where(aff),
          detail: 'Average time on ' + p + ' is ' + Math.round(avg) + 's against a typical ' + Math.round(typical) + 's per page in this study.' }));
      });

      // 4) task failure and low perceived ease
      st.tasks.forEach(function (t, i) {
        var app = list.filter(function (s) { return s.tasks.length > i; });
        if (app.length >= 4) {
          var ok = app.filter(function (s) { return s.tasks[i]; }).length;
          if (ok / app.length < TASK_SUCCESS_FLOOR) {
            var aff = {}, ev = [];
            app.forEach(function (s) { if (!s.tasks[i]) { aff[s.id] = 1; ev.push({ sessionId: s.id, sec: last(s.steps).sec, label: 'Did not complete this task' }); } });
            issues.push(makeIssue({ key: 'taskfail|' + st.id + '|' + t.id + '|', type: 'taskfail', studyId: st.id, taskTitle: t.title, label: t.title, title: 'Low success on task: ' + t.title, affected: aff, total: app.length, evidence: ev,
              rule: 'Flagged because fewer than ' + Math.round(TASK_SUCCESS_FLOOR * 100) + '% of at least 4 attempts succeeded.', concentrated: concentration(aff, app),
              detail: ok + ' of ' + app.length + ' participants (' + pctRound(ok, app.length) + '%) completed "' + t.title + '".' }));
          }
        }
        var rated = list.filter(function (s) { return s.seq && s.seq[i] != null; });
        if (rated.length >= 4) {
          var avg = mean(rated.map(function (s) { return s.seq[i]; }));
          if (avg < EASE_FLOOR) {
            var aff2 = {}, ev2 = [], quotes = [];
            rated.forEach(function (s) {
              if (s.seq[i] <= 4) {
                aff2[s.id] = 1; ev2.push({ sessionId: s.id, sec: last(s.steps).sec, label: 'Rated ease ' + s.seq[i] + '/7' });
                if (s.comment && s.comment.task === i && quotes.length < 3) quotes.push({ sessionId: s.id, text: s.comment.text, rating: s.seq[i] });
              }
            });
            issues.push(makeIssue({ key: 'ease|' + st.id + '|' + t.id + '|', type: 'ease', studyId: st.id, taskTitle: t.title, label: t.title, title: 'Task felt difficult: ' + t.title, affected: aff2, total: rated.length, evidence: ev2, quotes: quotes,
              rule: 'Flagged because the mean post-task ease rating is below ' + EASE_FLOOR + ' out of 7 across at least 4 ratings.', concentrated: concentration(aff2, rated),
              detail: 'Mean ease rating for "' + t.title + '" is ' + avg.toFixed(1) + '/7 (' + Object.keys(aff2).length + ' of ' + rated.length + ' rated it 4 or lower).' }));
          }
        }
      });
    });
    issues.sort(function (a, b) { return b.score - a.score || b.confidence - a.confidence || b.rate - a.rate; });
    return issues;
  }

  function issueSessionMap(issues) {
    var m = {};
    issues.forEach(function (i) { var o = m[i.key] = {}; i.affected.forEach(function (id) { o[id] = 1; }); });
    return m;
  }

  // ---------- cohorts ----------
  var BUILTINS = [
    { id: 'b:all', name: 'All sessions', filters: {} },
    { id: 'b:completed', name: 'Completed the study', filters: { outcome: 'completed' } },
    { id: 'b:abandoned', name: 'Did not complete', filters: { outcome: 'abandoned' } },
    { id: 'b:friction', name: 'Hit friction signals', filters: { friction: 'with' } },
    { id: 'b:nofriction', name: 'No friction signals', filters: { friction: 'without' } },
    { id: 'b:desktop', name: 'Desktop', filters: { devices: ['Desktop'] } },
    { id: 'b:tablet', name: 'Tablet', filters: { devices: ['Tablet'] } },
    { id: 'b:mobile', name: 'Mobile', filters: { devices: ['Mobile'] } },
    { id: 'b:first', name: 'First-time users', filters: { experience: 'First-time' } },
    { id: 'b:experienced', name: 'Experienced users', filters: { experience: 'Experienced' } },
    { id: 'b:fast', name: 'Faster than study median', filters: { speed: 'fast' } },
    { id: 'b:slow', name: 'Slower than study median', filters: { speed: 'slow' } },
    { id: 'b:lowease', name: 'Rated tasks hard (mean ≤ 4)', filters: { ease: 'low' } },
    { id: 'b:highease', name: 'Rated tasks easy (mean > 4)', filters: { ease: 'high' } },
    { id: 'b:aiused', name: 'Used an AI feature', filters: { ai: 'used' }, ai: true },
    { id: 'b:ainone', name: 'Reached an AI feature, did not use it', filters: { ai: 'none' }, ai: true },
    { id: 'b:airejected', name: 'Rejected or regenerated AI output', filters: { ai: 'rejected' }, ai: true },
    { id: 'b:aiflagged', name: 'Received output with a reported problem', filters: { ai: 'flagged' }, ai: true },
    { id: 'b:aierror', name: 'Hit an AI error', filters: { ai: 'error' }, ai: true }
  ];

  function matches(s, f, ctx) {
    f = f || {};
    var a = attrs(s, ctx);
    if (f.devices && f.devices.length && f.devices.indexOf(s.device) < 0) return false;
    if (f.experience && s.experience !== f.experience) return false;
    if (f.outcome && a.outcome !== f.outcome) return false;
    if (f.friction && a.friction !== f.friction) return false;
    if (f.speed && a.speed !== f.speed) return false;
    if (f.ease && a.ease !== f.ease) return false;
    if (f.minDur !== undefined && f.minDur !== '' && f.minDur !== null && s.duration < Number(f.minDur)) return false;
    if (f.maxDur !== undefined && f.maxDur !== '' && f.maxDur !== null && s.duration > Number(f.maxDur)) return false;
    if (f.ai && root.UsableAI && !root.UsableAI.sessionHas(s, f.ai)) return false;
    if (f.reached && s.path.indexOf(f.reached) < 0) return false;
    if (f.exitedAt && exitPageOf(s) !== f.exitedAt) return false;
    if (f.issue) {
      var set = ctx.issueMap[f.issue], has = !!(set && set[s.id]);
      if (f.issueNot ? has : !has) return false;
    }
    return true;
  }

  function describe(f, issuesByKey) {
    f = f || {}; var out = [];
    if (f.devices && f.devices.length) out.push('Device: ' + f.devices.join(' or '));
    if (f.experience) out.push('Experience: ' + f.experience);
    if (f.outcome) out.push(f.outcome === 'completed' ? 'Completed the study' : 'Did not complete the study');
    if (f.friction) out.push(f.friction === 'with' ? 'Hit friction signals' : 'No friction signals');
    if (f.speed) out.push(f.speed === 'fast' ? 'At or under study median time' : 'Over study median time');
    if (f.ease) out.push(f.ease === 'low' ? 'Mean ease rating ≤ 4' : 'Mean ease rating > 4');
    if (f.minDur !== undefined && f.minDur !== '' && f.minDur !== null) out.push('Duration ≥ ' + f.minDur + 's');
    if (f.maxDur !== undefined && f.maxDur !== '' && f.maxDur !== null) out.push('Duration ≤ ' + f.maxDur + 's');
    if (f.ai) out.push({ used: 'Used an AI feature', none: 'Reached an AI feature but did not use it', rejected: 'Rejected or regenerated AI output', flagged: 'Received AI output with a reported problem', error: 'Hit an AI error' }[f.ai] || 'AI use');
    if (f.reached) out.push('Reached "' + f.reached + '"');
    if (f.exitedAt) out.push('Left at "' + f.exitedAt + '"');
    if (f.issue) { var i = issuesByKey && issuesByKey[f.issue]; out.push((f.issueNot ? 'Not affected by: ' : 'Affected by: ') + (i ? i.title : 'a detected issue')); }
    return out.length ? out.join(' · ') : 'Every session in scope';
  }

  function metrics(list) {
    var n = list.length, ok = 0, att = 0, comp = 0, fr = 0, dur = 0, ratings = [], exits = {};
    list.forEach(function (s) {
      s.tasks.forEach(function (t) { att++; if (t) ok++; });
      if (last(s.path) === 'Complete') comp++;
      if (hasFriction(s)) fr++;
      dur += s.duration;
      (s.seq || []).forEach(function (v) { ratings.push(v); });
      var p = exitPageOf(s); if (p) exits[p] = (exits[p] || 0) + 1;
    });
    var top = null; Object.keys(exits).forEach(function (p) { if (!top || exits[p] > top.count) top = { page: p, count: exits[p] }; });
    return { n: n, ok: ok, att: att, comp: comp, fr: fr, success: att ? ok / att : null, completion: n ? comp / n : null, avgDur: n ? dur / n : null, friction: n ? fr / n : null, ease: ratings.length ? mean(ratings) : null, topExit: top };
  }

  // metric definitions: direction 'up' = higher is better
  var METRICS = [
    { key: 'success', label: 'Task success', kind: 'rate', better: 'up', notable: 0.2 },
    { key: 'completion', label: 'Study completion', kind: 'rate', better: 'up', notable: 0.2 },
    { key: 'friction', label: 'Sessions with friction', kind: 'rate', better: 'down', notable: 0.2 },
    { key: 'avgDur', label: 'Average duration', kind: 'time', better: 'down', notable: 0.25 },
    { key: 'ease', label: 'Mean ease rating (1–7)', kind: 'score', better: 'up', notable: 1 }
  ];
  function compare(ma, mb) {
    return METRICS.map(function (m) {
      var a = ma[m.key], b = mb[m.key], r = { def: m, a: a, b: b, delta: null, rel: null, notable: false, winner: null };
      if (a != null && b != null) {
        r.delta = b - a; r.rel = a ? (b - a) / a : null;
        r.notable = m.kind === 'time' ? (r.rel != null && Math.abs(r.rel) >= m.notable) : Math.abs(r.delta) >= m.notable;
        if (r.notable) r.winner = (r.delta > 0) === (m.better === 'up') ? 'b' : 'a';
      }
      return r;
    });
  }

  var DIMS = {
    device: { label: 'Device' }, experience: { label: 'Experience' }, outcome: { label: 'Outcome' },
    speed: { label: 'Speed vs study median' }, friction: { label: 'Friction' }, study: { label: 'Study' }, ai: { label: 'AI use' }
  };
  function segmentValue(s, dim, ctx) {
    var a = attrs(s, ctx);
    if (dim === 'device') return s.device;
    if (dim === 'experience') return s.experience;
    if (dim === 'outcome') return a.outcome === 'completed' ? 'Completed' : 'Did not complete';
    if (dim === 'speed') return a.speed === 'fast' ? 'At/under median' : 'Over median';
    if (dim === 'friction') return a.friction === 'with' ? 'With friction' : 'No friction';
    if (dim === 'study') return (ctx.studies[s.studyId] || {}).name || s.studyId;
    if (dim === 'ai') return (s.ai && s.ai.length) ? 'Used AI' : (s.aiReach ? 'Did not use AI' : 'No AI feature reached');
    return '—';
  }

  // ---------- review queue, feedback ----------
  function count(s, t) { return s.events.filter(function (e) { return e.type === t; }).length; }
  function reviewQueue(list, ctx) {
    return list.map(function (s) {
      var reasons = [], score = 0, fails = s.tasks.filter(function (t) { return !t; }).length;
      if (fails) { score += 3 * fails; reasons.push(fails + ' failed task' + (fails > 1 ? 's' : '')); }
      var rage = count(s, 'rage'), dead = count(s, 'dead'), back = count(s, 'backtrack');
      if (rage) { score += 3 * rage; reasons.push(rage + ' rage click' + (rage > 1 ? 's' : '')); }
      if (dead) { score += dead; reasons.push(dead + ' dead click' + (dead > 1 ? 's' : '')); }
      if (back) { score += back; reasons.push(back + ' backtrack' + (back > 1 ? 's' : '')); }
      var e = s.seq && s.seq.length ? mean(s.seq) : null;
      if (e != null && e <= 3.5) { score += 2; reasons.push('Very low ease rating (' + e.toFixed(1) + ')'); }
      var m = ctx.med[s.studyId];
      if (m && s.duration > 1.5 * m) { score += 2; reasons.push('Unusually long session'); }
      var firstFr = s.events.filter(function (x) { return FR.indexOf(x.type) > -1; })[0];
      return { session: s, score: score, reasons: reasons, sec: firstFr ? firstFr.sec : (fails ? last(s.steps).sec : 0) };
    }).filter(function (x) { return x.score > 0; }).sort(function (a, b) { return b.score - a.score || b.session.duration - a.session.duration; });
  }

  var STOP = 'a an the and or but if then of to in on at for with without is are was were be been it its this that these those i me my we our you your not no do did does done can could would should will just so very really about from as by than too also what which when where how there here have has had get got into out up'.split(' ');
  function feedback(list, studies) {
    var out = [];
    list.forEach(function (s) {
      if (!s.comment) return;
      var st = studies[s.studyId], t = st && st.tasks[s.comment.task];
      out.push({ sessionId: s.id, studyId: s.studyId, taskTitle: t ? t.title : 'Task', rating: s.seq ? s.seq[s.comment.task] : null, text: s.comment.text, device: s.device, experience: s.experience });
    });
    return out;
  }
  function topTerms(items, limit) {
    var c = {};
    items.forEach(function (it) {
      var seen = {};
      it.text.toLowerCase().replace(/[^a-z\s]/g, ' ').split(/\s+/).forEach(function (w) { if (w.length > 3 && STOP.indexOf(w) < 0 && !seen[w]) { seen[w] = 1; c[w] = (c[w] || 0) + 1; } });
    });
    return Object.keys(c).filter(function (w) { return c[w] >= 2; }).sort(function (a, b) { return c[b] - c[a] || a.localeCompare(b); }).slice(0, limit || 10).map(function (w) { return [w, c[w]]; });
  }

  root.UsableEngine = {
    TYPES: TYPES, BUILTINS: BUILTINS, METRICS: METRICS, DIMS: DIMS, MIN_SESSIONS: MIN_SESSIONS,
    buildCtx: buildCtx, attrs: attrs, detectIssues: detectIssues, issueSessionMap: issueSessionMap, matches: matches, describe: describe,
    metrics: metrics, compare: compare, segmentValue: segmentValue, reviewQueue: reviewQueue, feedback: feedback, topTerms: topTerms,
    hasFriction: hasFriction, exitPageOf: exitPageOf, median: median, mean: mean, concentration: concentration
  };
})(root);

export const UsableEngine = root.UsableEngine;
