/* Synthetic demo data (deterministic). Carried over unchanged from the tested prototype.
   Sessions are read-only evidence; in production they would come from your backend. */
const window = {};
/* Usable – synthetic demo data.
   Sessions are READ-ONLY SYNTHETIC EVIDENCE that belong to exactly one study.
   Projects, studies and findings are editable and stored in localStorage. */
(function () {
  'use strict';

  // steps: [sec, page, label?, type?]   signals: [sec, type, label, page, x%, y%]
  function sess(id, studyId, device, duration, tasks, steps, signals) {
    const events = steps.map(function (s) {
      return { sec: s[0], type: s[3] || (s[1] === 'Complete' || s[1] === 'Exit' ? 'end' : 'page'), page: s[1], label: s[2] || ('Opened ' + s[1]) };
    }).concat(signals.map(function (g) {
      return { sec: g[0], type: g[1], label: g[2], page: g[3], x: g[4], y: g[5] };
    })).sort(function (a, b) { return a.sec - b.sec; });
    return {
      id: id, studyId: studyId, device: device, duration: duration, tasks: tasks,
      steps: steps.map(function (s) { return { sec: s[0], page: s[1] }; }),
      path: steps.map(function (s) { return s[1]; }),
      events: events
    };
  }

  const done = 'Completed study', left = 'Left without completing';

  window.USABLE_SESSIONS = [
    // ---- Study s1: Proposal creation usability (live web application) ----
    sess('d1', 's1', 'Desktop', 322, [true, true],
      [[0, 'Opportunities'], [38, 'Opportunity detail'], [93, 'Proposal builder'], [201, 'Review'], [322, 'Complete', done]],
      [[36, 'click', 'Selected opportunity', 'Opportunities', 28, 36], [205, 'click', 'Submitted draft', 'Review', 69, 64]]),
    sess('d2', 's1', 'Desktop', 497, [true, false],
      [[0, 'Opportunities'], [51, 'Opportunity detail'], [117, 'Proposal builder'], [291, 'Opportunity detail', 'Returned to opportunity detail', 'backtrack'], [497, 'Exit', left + ' task 2']],
      [[48, 'click', 'Selected opportunity', 'Opportunities', 31, 34], [198, 'rage', 'Repeated clicks on requirements control', 'Proposal builder', 70, 38], [240, 'dead', 'Clicked disabled action', 'Proposal builder', 75, 60]]),
    sess('d3', 's1', 'Tablet', 401, [true, true],
      [[0, 'Opportunities'], [66, 'Opportunity detail'], [156, 'Proposal builder'], [310, 'Review'], [401, 'Complete', done]],
      [[63, 'click', 'Selected opportunity', 'Opportunities', 29, 35], [209, 'dead', 'Clicked non-interactive status label', 'Proposal builder', 48, 57], [312, 'click', 'Submitted draft', 'Review', 67, 64]]),
    sess('d4', 's1', 'Desktop', 210, [true, false],
      [[0, 'Opportunities'], [44, 'Opportunity detail'], [152, 'Exit', left + ' task 2']],
      [[41, 'click', 'Selected opportunity', 'Opportunities', 30, 35], [120, 'dead', 'Clicked customer name expecting details', 'Opportunity detail', 34, 22]]),

    // ---- Study s2: Requirement review prototype (Figma prototype) ----
    sess('f1', 's2', 'Desktop', 260, [true, true],
      [[0, 'Requirements list'], [30, 'Requirement detail'], [85, 'SME assignment'], [170, 'Gap review'], [260, 'Complete', done]],
      [[28, 'click', 'Opened requirement', 'Requirements list', 40, 40], [90, 'click', 'Chose SME', 'SME assignment', 55, 45]]),
    sess('f2', 's2', 'Desktop', 380, [true, false],
      [[0, 'Requirements list'], [45, 'Requirement detail'], [120, 'SME assignment'], [205, 'Requirement detail', 'Returned to requirement detail', 'backtrack'], [260, 'SME assignment', 'Returned to SME assignment', 'backtrack'], [380, 'Exit', left + ' task 2']],
      [[150, 'rage', 'Repeated clicks on SME expertise filter', 'SME assignment', 62, 30], [170, 'dead', 'Clicked expertise label', 'SME assignment', 40, 55]]),
    sess('f3', 's2', 'Tablet', 300, [true, true],
      [[0, 'Requirements list'], [35, 'Requirement detail'], [110, 'SME assignment'], [200, 'Gap review'], [300, 'Complete', done]],
      [[120, 'dead', 'Clicked SME name expecting a profile', 'SME assignment', 35, 48]]),

    // ---- Study s3: Order tracking navigation (live web application) ----
    sess('c1', 's3', 'Desktop', 150, [true],
      [[0, 'Dashboard'], [20, 'Orders'], [55, 'Order detail'], [95, 'Tracking'], [150, 'Complete', done]],
      [[18, 'click', 'Opened orders', 'Dashboard', 25, 30]]),
    sess('c2', 's3', 'Desktop', 340, [false],
      [[0, 'Dashboard'], [30, 'Orders'], [90, 'Order detail'], [150, 'Orders', 'Returned to orders', 'backtrack'], [210, 'Support'], [340, 'Exit', left + ' – tracking not found']],
      [[100, 'dead', 'Clicked shipment status text', 'Order detail', 52, 40], [130, 'rage', 'Repeated clicks on tracking tab', 'Order detail', 70, 22]]),
    sess('c3', 's3', 'Mobile', 190, [true],
      [[0, 'Dashboard'], [25, 'Orders'], [70, 'Order detail'], [120, 'Tracking'], [190, 'Complete', done]],
      [[95, 'dead', 'Clicked shipment status text', 'Order detail', 52, 40]]),
    sess('c4', 's3', 'Desktop', 410, [false],
      [[0, 'Dashboard'], [40, 'Support'], [200, 'Orders', 'Left support to search orders', 'backtrack'], [300, 'Order detail'], [410, 'Exit', left + ' – tracking not found']],
      [[60, 'click', 'Opened support search', 'Support', 45, 30]])
  ];


  // ---- participant attributes + post-task ease ratings (SEQ 1–7) for the hand-written sessions ----
  var EXTRAS = {
    d1: { experience: 'Experienced', seq: [6, 6] },
    d2: { experience: 'First-time', seq: [6, 3], comment: { task: 1, text: 'I kept clicking the requirements button but nothing seemed to happen.' } },
    d3: { experience: 'Experienced', seq: [6, 5], comment: { task: 1, text: 'The status label looked clickable but did nothing.' } },
    d4: { experience: 'First-time', seq: [5, 2], comment: { task: 1, text: 'I could not tell how to start a proposal from the customer page.' } },
    f1: { experience: 'Experienced', seq: [6, 6] },
    f2: { experience: 'First-time', seq: [6, 3], comment: { task: 1, text: 'The expertise filter did not look like a filter.' } },
    f3: { experience: 'Experienced', seq: [6, 5], comment: { task: 1, text: 'I expected to open the expert profile when I selected a name.' } },
    c1: { experience: 'Experienced', seq: [6] },
    c2: { experience: 'First-time', seq: [2], comment: { task: 0, text: 'I could not find where my shipment was.' } },
    c3: { experience: 'Experienced', seq: [5], comment: { task: 0, text: 'The status text looked clickable but nothing happened.' } },
    c4: { experience: 'First-time', seq: [2], comment: { task: 0, text: 'Support search did not help me find tracking.' } }
  };
  window.USABLE_SESSIONS.forEach(function (x) {
    var e = EXTRAS[x.id] || {}; x.round = 'r1';
    x.experience = e.experience || 'Experienced'; x.seq = e.seq || []; x.comment = e.comment || null;
  });

  // ---- deterministic synthetic session generator (seeded, so ids and values are stable) ----
  function mulberry(a) { return function () { a |= 0; a = a + 0x6D2B79F5 | 0; var t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  function pickKey(r, w) { var x = r(), acc = 0, keys = Object.keys(w); for (var i = 0; i < keys.length; i++) { acc += w[keys[i]]; if (x < acc) return keys[i]; } return keys[0]; }
  function between(r, a, b) { return a + (b - a) * r(); }
  function jit(r, v, amp) { amp = amp || 4; return Math.max(2, Math.min(98, Math.round(v + (r() - 0.5) * 2 * amp))); }
  function pickOne(r, arr) { return arr[Math.floor(r() * arr.length)]; }

  function generate(cfg) {
    var out = [];
    for (var i = 0; i < cfg.count; i++) {
      var r = mulberry(cfg.seed + i * 7919);
      var device = pickKey(r, cfg.devices), experience = r() < cfg.firstTime ? 'First-time' : 'Experienced';
      var struggle = r() < (experience === 'First-time' ? cfg.struggleFT : cfg.struggleEX) + (device === 'Desktop' ? 0 : 0.1);
      var fail = struggle && r() < (experience === 'First-time' ? 0.7 : 0.4);
      var factor = (struggle ? 1.5 : 1) * (experience === 'First-time' ? 1.2 : 1) * (device === 'Mobile' ? 1.1 : 1);
      var failPage = fail ? pickOne(r, cfg.failPages) : null;
      var steps = [], signals = [], t = 0, pages = cfg.pages;
      for (var p = 0; p < pages.length; p++) {
        var page = pages[p], start = t, dw = Math.round(between(r, cfg.dwell[page][0], cfg.dwell[page][1]) * factor);
        steps.push([Math.round(t), page]);
        var c = cfg.clicks[page];
        if (c && r() < 0.85) signals.push([Math.round(start + dw * 0.35), 'click', c.label, page, jit(r, c.x), jit(r, c.y)]);
        if (struggle && cfg.rage.page === page && r() < (cfg.rageP == null ? 0.85 : cfg.rageP)) signals.push([Math.round(start + dw * 0.55), 'rage', cfg.rage.label, page, jit(r, cfg.rage.x, 2), jit(r, cfg.rage.y, 2)]);
        cfg.dead.forEach(function (d) { if (d.page === page && r() < (d.p[device] || 0) * (struggle ? 1 : 0.6)) signals.push([Math.round(start + dw * 0.7), 'dead', d.label, page, jit(r, d.x, 2), jit(r, d.y, 2)]); });
        t += dw;
        if (page === failPage) {
          if (p > 0 && r() < 0.6) { steps.push([Math.round(t), pages[p - 1], 'Returned to ' + pages[p - 1], 'backtrack']); t += Math.round(between(r, 15, 50)); }
          if (cfg.detour && r() < 0.5) { steps.push([Math.round(t), cfg.detour]); t += Math.round(between(r, 40, 120)); }
          steps.push([Math.round(t), 'Exit', 'Left without completing']);
          break;
        }
        if (!fail && struggle && cfg.backtrackAfter === page && p > 0 && r() < 0.5) {
          steps.push([Math.round(t), pages[p - 1], 'Returned to ' + pages[p - 1], 'backtrack']); t += Math.round(between(r, 20, 60));
          steps.push([Math.round(t), page, 'Reopened ' + page]); t += Math.round(between(r, 20, 50));
        }
      }
      if (!fail) steps.push([Math.round(t), 'Complete', 'Completed study']);
      var last = steps[steps.length - 1][0];
      var pathNames = steps.map(function (s) { return s[1]; });
      var tasks = cfg.taskPages.map(function (pg) { return pathNames.indexOf(pg) > -1; });
      var seq = tasks.map(function (done) { var v = (done ? 6 : 3) - (struggle ? 1.2 : 0) + (r() - 0.5) * 1.6; return Math.max(1, Math.min(7, Math.round(v))); });
      var worst = 0; seq.forEach(function (v, k) { if (v < seq[worst]) worst = k; });
      var comment = null;
      if (struggle || seq[worst] <= 4) comment = { task: worst, text: pickOne(r, cfg.bad) };
      else if (r() < 0.3) comment = { task: worst, text: pickOne(r, cfg.good) };
      var x = sess(cfg.prefix + (cfg.startAt + i), cfg.studyId, device, last, tasks, steps, signals);
      x.experience = experience; x.seq = seq; x.comment = comment; x.round = cfg.round || 'r1';
      out.push(x);
    }
    return out;
  }

  var devWeights = { Desktop: 0.55, Tablet: 0.25, Mobile: 0.2 };
  window.USABLE_SESSIONS = window.USABLE_SESSIONS.concat(
    generate({
      studyId: 's1', prefix: 'd', startAt: 5, count: 10, seed: 1101, devices: devWeights, firstTime: 0.45, struggleFT: 0.6, struggleEX: 0.2,
      pages: ['Opportunities', 'Opportunity detail', 'Proposal builder', 'Review'], failPages: ['Opportunity detail', 'Proposal builder'], backtrackAfter: 'Proposal builder', taskPages: ['Opportunity detail', 'Complete'],
      dwell: { 'Opportunities': [20, 60], 'Opportunity detail': [40, 100], 'Proposal builder': [80, 180], 'Review': [30, 80] },
      clicks: { 'Opportunities': { label: 'Selected opportunity', x: 30, y: 35 }, 'Review': { label: 'Submitted draft', x: 68, y: 64 } },
      rage: { page: 'Proposal builder', label: 'Repeated clicks on requirements control', x: 70, y: 38 },
      dead: [{ page: 'Proposal builder', label: 'Clicked non-interactive status label', x: 48, y: 57, p: { Desktop: 0.12, Tablet: 0.7, Mobile: 0.6 } }, { page: 'Proposal builder', label: 'Clicked disabled action', x: 75, y: 60, p: { Desktop: 0.2, Tablet: 0.2, Mobile: 0.2 } }],
      bad: ['I kept clicking the requirements button but nothing seemed to happen.', 'I could not tell which items were clickable.', 'It was not clear what I needed to do next to finish the proposal.', 'The proposal page felt crowded and slow to understand.'],
      good: ['Straightforward once I found the proposal builder.', 'Clear enough, I finished quickly.']
    }),
    generate({
      studyId: 's2', prefix: 'f', startAt: 4, count: 9, seed: 2203, devices: { Desktop: 0.6, Tablet: 0.4 }, firstTime: 0.45, struggleFT: 0.6, struggleEX: 0.2,
      pages: ['Requirements list', 'Requirement detail', 'SME assignment', 'Gap review'], failPages: ['Requirement detail', 'SME assignment'], backtrackAfter: 'SME assignment', taskPages: ['Requirement detail', 'Complete'],
      dwell: { 'Requirements list': [20, 50], 'Requirement detail': [40, 90], 'SME assignment': [60, 140], 'Gap review': [40, 100] },
      clicks: { 'Requirements list': { label: 'Opened requirement', x: 40, y: 40 }, 'SME assignment': { label: 'Chose SME', x: 55, y: 45 } },
      rage: { page: 'SME assignment', label: 'Repeated clicks on SME expertise filter', x: 62, y: 30 },
      dead: [{ page: 'SME assignment', label: 'Clicked SME name expecting a profile', x: 35, y: 48, p: { Desktop: 0.25, Tablet: 0.5 } }],
      bad: ['The expertise filter did not look like a filter.', 'I expected to open the expert profile when I selected a name.', 'I was not sure which expert was the best match.'],
      good: ['Assigning an expert was easy enough.', 'The gap review was clear.']
    }),
    generate({
      studyId: 's3', prefix: 'c', startAt: 5, count: 8, seed: 3307, devices: devWeights, firstTime: 0.45, struggleFT: 0.6, struggleEX: 0.2,
      pages: ['Dashboard', 'Orders', 'Order detail', 'Tracking'], failPages: ['Orders', 'Order detail'], detour: 'Support', taskPages: ['Tracking'],
      dwell: { 'Dashboard': [15, 40], 'Orders': [20, 60], 'Order detail': [30, 80], 'Tracking': [25, 60] },
      clicks: { 'Dashboard': { label: 'Opened orders', x: 25, y: 30 } },
      rage: { page: 'Order detail', label: 'Repeated clicks on tracking tab', x: 70, y: 22 },
      dead: [{ page: 'Order detail', label: 'Clicked shipment status text', x: 52, y: 40, p: { Desktop: 0.3, Tablet: 0.5, Mobile: 0.7 } }],
      bad: ['I could not find where my shipment was.', 'The status text looked clickable but nothing happened.', 'I ended up in support just to find tracking.'],
      good: ['Found tracking quickly from the order.']
    }),
    // ---- Round 2 (build v1.1): synthetic, STAGED for the demo ----
    generate({
      round: 'r2', studyId: 's1', prefix: 'd', startAt: 15, count: 12, seed: 1455, devices: devWeights, firstTime: 0.45, struggleFT: 0.6, struggleEX: 0.2, rageP: 0.04,
      pages: ['Opportunities', 'Opportunity detail', 'Proposal builder', 'Review'], failPages: ['Review', 'Review', 'Proposal builder'], backtrackAfter: 'Proposal builder', taskPages: ['Opportunity detail', 'Complete'],
      dwell: { 'Opportunities': [20, 60], 'Opportunity detail': [40, 100], 'Proposal builder': [40, 80], 'Review': [35, 95] },
      clicks: { 'Opportunities': { label: 'Selected opportunity', x: 30, y: 35 }, 'Review': { label: 'Submitted draft', x: 68, y: 64 } },
      rage: { page: 'Proposal builder', label: 'Repeated clicks on requirements control', x: 70, y: 38 },
      dead: [{ page: 'Proposal builder', label: 'Clicked non-interactive status label', x: 48, y: 57, p: { Desktop: 0.12, Tablet: 0.7, Mobile: 0.6 } }, { page: 'Proposal builder', label: 'Clicked disabled action', x: 75, y: 60, p: { Desktop: 0.05, Tablet: 0.05, Mobile: 0.05 } }],
      bad: ['The new confirmation step at the end was confusing.', 'I could not tell which items were clickable.', 'It was not clear what I needed to do next to finish the proposal.'],
      good: ['Much clearer than I expected.', 'The builder was quick to use.']
    }),
    generate({
      round: 'r2', studyId: 's3', prefix: 'c', startAt: 13, count: 10, seed: 3401, devices: devWeights, firstTime: 0.45, struggleFT: 0.3, struggleEX: 0.08, rageP: 0.1,
      pages: ['Dashboard', 'Orders', 'Order detail', 'Tracking'], failPages: ['Orders', 'Order detail'], detour: 'Support', taskPages: ['Tracking'],
      dwell: { 'Dashboard': [15, 40], 'Orders': [20, 60], 'Order detail': [30, 80], 'Tracking': [25, 60] },
      clicks: { 'Dashboard': { label: 'Opened orders', x: 25, y: 30 } },
      rage: { page: 'Order detail', label: 'Repeated clicks on tracking tab', x: 70, y: 22 },
      dead: [{ page: 'Order detail', label: 'Clicked shipment status text', x: 52, y: 40, p: { Desktop: 0.3, Tablet: 0.5, Mobile: 0.7 } }],
      bad: ['I could not find where my shipment was.', 'The status text looked clickable but nothing happened.'],
      good: ['Found tracking quickly from the order.', 'The tracking link on the list was easy to spot.']
    })
  );

  const longText = 'You will complete a few realistic tasks. There are no right or wrong answers; we are evaluating the design, not you.';
  const consent = 'Participation is voluntary and you can stop at any time. This is a simulated preview; nothing is recorded.';

  window.USABLE_SEED = {
    projects: [
      { id: 'p1', name: 'Proposal Generation', description: 'Inside sales workflow from opportunity to customer-ready proposal.' },
      { id: 'p2', name: 'Customer Portal', description: 'Customer self-service ordering, tracking and support.' },
      { id: 'p3', name: 'Price Increase Intelligence', description: 'Research planning – no studies have been created yet.' }
    ],
    studies: [
      { id: 's1', projectId: 'p1', name: 'Proposal creation usability', environment: 'Live web application', target: 'https://example.com/proposals',
        objective: 'Assess whether inside sales representatives can find an opportunity and create a proposal draft.', audience: 'Inside sales representatives', duration: 20,
        welcome: longText, consent: consent, thanks: 'Thank you for taking part.', status: 'Published (demo)',
        method: 'unmoderated', targetN: 12, questions: 'Can representatives find an opportunity and create a proposal draft without help?\nWhere do they hesitate?', rounds: [{ id: 'r1', name: 'Round 1', build: 'v1.0' }, { id: 'r2', name: 'Round 2', build: 'v1.1' }],
        funnel: ['Opportunities', 'Opportunity detail', 'Proposal builder', 'Review', 'Complete'],
        aiFeatures: [{ id: 'ai-draft', name: 'AI draft assistant', page: 'Proposal builder', kind: 'Generated content' }],
        tasks: [
          { id: 't1', title: 'Find an opportunity', scenario: 'A customer has asked for a quote. Locate their opportunity.', success: 'Correct opportunity opened without assistance.', minutes: 4 },
          { id: 't2', title: 'Create a proposal draft', scenario: 'Create a proposal from the opportunity and review its requirements.', success: 'Draft created with all required sections.', minutes: 8 }] },
      { id: 's2', projectId: 'p1', name: 'Requirement review prototype', environment: 'Figma prototype', target: 'https://www.figma.com/proto/example',
        objective: 'Evaluate how representatives assign subject-matter experts and review requirement gaps.', audience: 'Inside sales representatives', duration: 15,
        welcome: longText, consent: consent, thanks: 'Thank you for taking part.', status: 'Published (demo)',
        method: 'unmoderated', targetN: 10, questions: 'Can representatives assign the right expert and understand the remaining gaps?', rounds: [{ id: 'r1', name: 'Round 1', build: 'v1.0' }],
        funnel: ['Requirements list', 'Requirement detail', 'SME assignment', 'Gap review', 'Complete'],
        aiFeatures: [{ id: 'ai-sme', name: 'SME recommender', page: 'SME assignment', kind: 'Recommendation' }, { id: 'ai-gap', name: 'AI gap summary', page: 'Gap review', kind: 'Summary' }],
        tasks: [
          { id: 't3', title: 'Open a requirement', scenario: 'Open a requirement that needs expert input.', success: 'Requirement detail reached.', minutes: 3 },
          { id: 't4', title: 'Assign an SME', scenario: 'Assign the best subject-matter expert and review the gap.', success: 'SME assigned and gap review reached.', minutes: 6 }] },
      { id: 's3', projectId: 'p2', name: 'Order tracking navigation', environment: 'Live web application', target: 'https://example.com/portal',
        objective: 'Understand whether customers can find shipment tracking from the order list.', audience: 'Customer purchasing contacts', duration: 10,
        welcome: longText, consent: consent, thanks: 'Thank you for taking part.', status: 'Published (demo)',
        method: 'unmoderated', targetN: 10, questions: 'Can customers find shipment tracking from the order list?', rounds: [{ id: 'r1', name: 'Round 1', build: 'v1.0' }, { id: 'r2', name: 'Round 2', build: 'v1.1' }],
        funnel: ['Dashboard', 'Orders', 'Order detail', 'Tracking', 'Complete'],
        aiFeatures: [],
        tasks: [{ id: 't5', title: 'Track an order', scenario: 'Find where your latest order is right now.', success: 'Tracking view reached.', minutes: 4 }] }
,
      { id: 's4', projectId: 'p1', method: 'interview', name: 'Proposal workflow discovery interviews', environment: 'Interviews', target: '', targetN: 6,
        objective: 'Understand how inside sales representatives assemble customer proposals today, and where they lose time.',
        questions: 'How do representatives assemble a proposal today?\nWhere does information come from, and what is rebuilt by hand?\nWhat delays a proposal?',
        audience: 'Inside sales representatives', duration: 45,
        welcome: 'Thank you for joining. We want to learn how you prepare proposals today. There are no right or wrong answers.', consent: 'Participation is voluntary and you can stop at any time. Notes are kept by the research team; tell me if you would rather not be quoted.', thanks: 'Thank you for your time. Your input will help improve the proposal tools.',
        status: 'Fieldwork', rounds: [{ id: 'r1', name: 'Round 1', build: '—' }], funnel: [], aiFeatures: [], tasks: [],
        guide: [
          { id: 'g1', title: 'Warm-up', questions: [{ id: 'q1', text: 'Tell me about your role and the customers you work with.' }] },
          { id: 'g2', title: 'Today’s proposal process', questions: [{ id: 'q2', text: 'Walk me through the last proposal you prepared, from the first request to sending it.' }, { id: 'q3', text: 'Where does the information you need come from?' }, { id: 'q4', text: 'What do you copy or rebuild by hand?' }] },
          { id: 'g3', title: 'Pain points', questions: [{ id: 'q5', text: 'Which step takes the longest, and why?' }, { id: 'q6', text: 'Tell me about a time a proposal was delayed.' }] },
          { id: 'g4', title: 'Wrap-up', questions: [{ id: 'q7', text: 'If you could change one thing, what would it be?' }] }
        ] }
    ],
    findings: [
      { id: 'f1', sourceKey: 'rage|s1|Proposal builder|Repeated clicks on requirements control', projectId: 'p1', studyId: 's1', sessionId: 'd2', sec: 198, theme: 'Discoverability', severity: 'High', status: 'In progress', state: 'fixed', impact: 4, frequency: 3, confidence: 3,
        title: 'Requirements control is hard to discover', detail: 'Illustrative: repeated clicks occurred before the requirements control was found.', recommendation: 'Increase prominence and clarify the label of the requirements action.',
        cause: 'design', assigneeId: 't1', assignedAt: '2026-12-14T09:00:00.000Z', due: '2026-12-18', assignNote: 'Please rework the control before the next round.', baselineRound: 'r1', target: 5,
        expected: 'The requirements panel opens on the first click and the control is recognisable without hovering.', change: 'Move the control into the toolbar with a text label and an open/closed state.',
        fixedIn: { build: 'v1.1', roundId: 'r2', note: 'Moved the control into the toolbar with a text label.', at: '2026-12-17T11:00:00.000Z' }, observationIds: ['o5'],
        history: [{ at: '2026-12-13T10:00:00.000Z', text: 'Recorded from a detected pattern' }, { at: '2026-12-14T09:00:00.000Z', text: 'Assigned to Mira (Designer)' }, { at: '2026-12-17T11:00:00.000Z', text: 'Fix reported in build v1.1' }] },
      { id: 'f2', sourceKey: 'dead|s1|Proposal builder|Clicked non-interactive status label', projectId: 'p1', studyId: 's1', sessionId: 'd3', sec: 209, theme: 'Affordance', severity: 'Medium', status: 'In progress', state: 'fixed', impact: 2, frequency: 2, confidence: 2,
        title: 'Status label looks interactive', detail: 'Illustrative: a dead click on a non-interactive status badge.', recommendation: 'Visually separate informational badges from controls.',
        cause: 'design', assigneeId: 't1', assignedAt: '2026-12-14T09:00:00.000Z', due: '2026-12-18', assignNote: '', baselineRound: 'r1', target: 5,
        expected: 'Informational badges do not look interactive.', change: 'Restyle the badge as plain text with a status dot.',
        fixedIn: { build: 'v1.1', roundId: 'r2', note: 'Restyled the badge as plain text with a status dot.', at: '2026-12-17T11:00:00.000Z' }, observationIds: [],
        history: [{ at: '2026-12-13T10:00:00.000Z', text: 'Recorded from a detected pattern' }, { at: '2026-12-14T09:00:00.000Z', text: 'Assigned to Mira (Designer)' }, { at: '2026-12-17T11:00:00.000Z', text: 'Fix reported in build v1.1' }] },
      { id: 'f3', sourceKey: 'rage|s2|SME assignment|Repeated clicks on SME expertise filter', projectId: 'p1', studyId: 's2', sessionId: 'f2', sec: 150, theme: 'Discoverability', severity: 'High', status: 'In progress', state: 'assigned', impact: 3, frequency: 3, confidence: 2,
        title: 'SME expertise filter is not recognised as a filter', detail: 'Illustrative: repeated clicks on the expertise filter before backtracking.', recommendation: 'Use a standard filter pattern with a visible applied state.',
        cause: 'design', assigneeId: 't2', assignedAt: '2026-12-18T09:30:00.000Z', due: '2026-12-24', assignNote: 'Standard chip filter please.', baselineRound: 'r1', target: 5,
        expected: 'Selecting an expertise chip filters the list and shows a visible applied state.', change: 'Replace the label with a standard filter chip group with an applied state.',
        fixedIn: null, observationIds: [], history: [{ at: '2026-12-18T09:00:00.000Z', text: 'Recorded from a detected pattern' }, { at: '2026-12-18T09:30:00.000Z', text: 'Assigned to Jonas (Designer)' }] },
      { id: 'f4', sourceKey: 'dead|s2|SME assignment|Clicked SME name expecting a profile', projectId: 'p1', studyId: 's2', sessionId: 'f3', sec: 120, theme: 'Affordance', severity: 'Medium', status: 'Open', state: 'open', impact: 2, frequency: 2, confidence: 2,
        title: 'SME names look clickable but are not', detail: 'Illustrative: participant clicked an SME name expecting a profile.', recommendation: 'Make names open a profile or remove link styling.',
        cause: '', assigneeId: null, due: '', assignNote: '', baselineRound: 'r1', target: 5, expected: '', change: '', fixedIn: null, observationIds: [], history: [{ at: '2026-12-19T10:00:00.000Z', text: 'Recorded from a detected pattern' }] },
      { id: 'f5', sourceKey: 'rage|s3|Order detail|Repeated clicks on tracking tab', projectId: 'p2', studyId: 's3', sessionId: 'c2', sec: 130, theme: 'Navigation', severity: 'High', status: 'In progress', state: 'fixed', impact: 4, frequency: 2, confidence: 3,
        title: 'Tracking is hard to find from order detail', detail: 'Illustrative: rage clicks near the tracking tab, then exit via Support.', recommendation: 'Surface tracking status and a primary Track shipment action on the order list.',
        cause: 'design', assigneeId: 't2', assignedAt: '2026-12-14T09:00:00.000Z', due: '2026-12-18', assignNote: '', baselineRound: 'r1', target: 5,
        expected: 'Participants reach tracking from the order list in one step.', change: 'Show shipment status and a Track shipment action on each row of the order list.',
        fixedIn: { build: 'v1.1', roundId: 'r2', note: 'Added status and a Track shipment action to each order row.', at: '2026-12-17T11:00:00.000Z' }, observationIds: ['o6'],
        history: [{ at: '2026-12-13T10:00:00.000Z', text: 'Recorded from a detected pattern' }, { at: '2026-12-14T09:00:00.000Z', text: 'Assigned to Jonas (Designer)' }, { at: '2026-12-17T11:00:00.000Z', text: 'Fix reported in build v1.1' }] },
      { id: 'f6', projectId: 'p2', studyId: null, sessionId: null, sec: null, theme: 'Navigation', severity: 'Low', status: 'Open', state: 'open', impact: 1, frequency: 2, confidence: 1,
        title: 'Support entry competes with order search', detail: 'Project-level hypothesis with no linked session evidence yet.', recommendation: 'Validate in a follow-up study before changing navigation.',
        cause: '', assigneeId: null, due: '', assignNote: '', baselineRound: 'r1', target: 5, expected: '', change: '', fixedIn: null, observationIds: [], history: [{ at: '2026-12-12T10:00:00.000Z', text: 'Recorded by hand' }] },
      { id: 'f7', sourceKey: 'slow|s1|Proposal builder|', projectId: 'p1', studyId: 's1', sessionId: 'd2', sec: 117, theme: 'Efficiency', severity: 'Medium', status: 'In progress', state: 'fixed', impact: 2, frequency: 4, confidence: 4,
        title: 'Participants spend a long time on Proposal builder', detail: 'Illustrative: most sessions spent far longer on the builder than on other pages.', recommendation: 'Collapse completed sections and show one active section at a time.',
        cause: 'design', assigneeId: 't2', assignedAt: '2026-12-14T09:00:00.000Z', due: '2026-12-18', assignNote: '', baselineRound: 'r1', target: 15,
        expected: 'People start the first section within about 30 seconds.', change: 'Collapse completed sections and show one active section at a time.',
        fixedIn: { build: 'v1.1', roundId: 'r2', note: 'Completed sections now collapse; one section is active at a time.', at: '2026-12-17T11:00:00.000Z' }, observationIds: [],
        history: [{ at: '2026-12-13T10:00:00.000Z', text: 'Recorded from a detected pattern' }, { at: '2026-12-14T09:00:00.000Z', text: 'Assigned to Jonas (Designer)' }, { at: '2026-12-17T11:00:00.000Z', text: 'Fix reported in build v1.1' }] },
      { id: 'f8', projectId: 'p1', studyId: 's1', sessionId: null, sec: null, theme: 'Navigation', severity: 'Low', status: 'Resolved', state: 'verified', impact: 1, frequency: 2, confidence: 2,
        title: 'Opportunity list heading was ambiguous', detail: 'Illustrative: the heading read “Deals”, which participants did not associate with opportunities.', recommendation: 'Rename the heading to “Opportunities”.',
        cause: 'content', assigneeId: 't1', assignedAt: '2026-12-10T09:00:00.000Z', due: '', assignNote: '', baselineRound: 'r1', target: 5, expected: 'The heading matches the task wording.', change: 'Rename the heading to “Opportunities”.',
        fixedIn: { build: 'v1.0.1', roundId: null, note: 'Heading renamed.', at: '2026-12-11T09:00:00.000Z' }, resolution: 'Copy changed and checked by hand in a walkthrough. No automatic metric (not linked to a detected pattern).', observationIds: [],
        history: [{ at: '2026-12-10T08:30:00.000Z', text: 'Recorded by hand' }, { at: '2026-12-10T09:00:00.000Z', text: 'Assigned to Mira (Designer)' }, { at: '2026-12-11T09:00:00.000Z', text: 'Fix reported in build v1.0.1' }, { at: '2026-12-12T09:00:00.000Z', text: 'Verified by hand' }] },
      { id: 'f9', projectId: 'p1', studyId: 's4', sessionId: null, sec: null, theme: 'Workflow', severity: 'High', status: 'Open', state: 'open', impact: 3, frequency: 4, confidence: 3,
        title: 'Representatives rebuild the executive summary by hand for every proposal', detail: 'Mentioned by all three interviewed representatives: the summary is retyped from email and past proposals each time.', recommendation: 'Offer a reusable summary draft built from the opportunity and past proposals.',
        cause: '', assigneeId: null, due: '', assignNote: '', baselineRound: 'r1', target: 0, expected: '', change: '', fixedIn: null, observationIds: ['o1', 'o4', 'o9'],
        history: [{ at: '2026-12-19T15:00:00.000Z', text: 'Recorded from interview observations' }] },
      { id: 'f10', projectId: 'p1', studyId: 's4', sessionId: null, sec: null, theme: 'Workflow', severity: 'Medium', status: 'In progress', state: 'assigned', impact: 3, frequency: 3, confidence: 3,
        title: 'Customer requirements live in email threads, not in the opportunity', detail: 'Two representatives copy requirements from email into the proposal and lose track of the latest version.', recommendation: 'Let representatives attach or paste source requirements to the opportunity.',
        cause: 'defect', assigneeId: 't3', assignedAt: '2026-12-19T16:00:00.000Z', due: '2026-12-30', assignNote: 'Please check whether the opportunity can hold attachments.', baselineRound: 'r1', target: 0,
        expected: 'Requirements are stored with the opportunity and carried into the proposal.', change: 'Allow attachments and pasted text on the opportunity.', fixedIn: null, observationIds: ['o3', 'o7'],
        history: [{ at: '2026-12-19T15:30:00.000Z', text: 'Recorded from interview observations' }, { at: '2026-12-19T16:00:00.000Z', text: 'Assigned to Kai (Developer)' }] }
    ],
    team: [{ id: 't1', name: 'Mira', role: 'Designer' }, { id: 't2', name: 'Jonas', role: 'Designer' }, { id: 't3', name: 'Kai', role: 'Developer' }, { id: 't4', name: 'Noor', role: 'Developer' }],
    participants: [
      { id: 'pt1', studyId: 's4', name: 'P1', segment: 'Inside sales · 6 years', status: 'Completed', notes: '' },
      { id: 'pt2', studyId: 's4', name: 'P2', segment: 'Inside sales · under 1 year', status: 'Completed', notes: '' },
      { id: 'pt3', studyId: 's4', name: 'P3', segment: 'Inside sales · 3 years', status: 'Completed', notes: '' },
      { id: 'pt4', studyId: 's4', name: 'P4', segment: 'Inside sales team lead', status: 'Scheduled', notes: '' },
      { id: 'pt5', studyId: 's4', name: 'P5', segment: 'Inside sales · 2 years', status: 'Invited', notes: '' },
      { id: 'pt6', studyId: 's4', name: 'P6', segment: 'Inside sales · 8 years', status: 'Invited', notes: '' }
    ],
    interviews: [
      { id: 'iv1', studyId: 's4', participantId: 'pt1', status: 'completed', scheduledFor: '2026-12-15T10:00', link: '', consent: true, elapsed: 2640, timerStart: null, asked: { q1: 1, q2: 1, q3: 1, q4: 1, q5: 1, q7: 1 }, summary: 'Rebuilds the summary and requirement list for every proposal; gets requirements from email.' },
      { id: 'iv2', studyId: 's4', participantId: 'pt2', status: 'completed', scheduledFor: '2026-12-16T14:00', link: '', consent: true, elapsed: 2280, timerStart: null, asked: { q1: 1, q2: 1, q3: 1, q5: 1, q6: 1 }, summary: 'New to the role, unsure which past proposals to reuse. Waits on experts to review requirements.' },
      { id: 'iv3', studyId: 's4', participantId: 'pt3', status: 'completed', scheduledFor: '2026-12-17T11:00', link: '', consent: true, elapsed: 2490, timerStart: null, asked: { q1: 1, q2: 1, q4: 1, q5: 1, q6: 1, q7: 1 }, summary: 'Keeps a personal template and copies from it. Loses time chasing pricing approvals.' },
      { id: 'iv4', studyId: 's4', participantId: 'pt4', status: 'scheduled', scheduledFor: '2026-12-23T10:00', link: '', consent: false, elapsed: 0, timerStart: null, asked: {}, summary: '' }
    ],
    observations: [
      { id: 'o1', studyId: 's4', refKind: 'interview', refId: 'iv1', sec: 310, tag: 'Pain point', text: 'Retypes the executive summary for every customer, usually by copying from the last proposal and editing.' },
      { id: 'o2', studyId: 's4', refKind: 'interview', refId: 'iv1', sec: 640, tag: 'Quote', text: '“I spend more time rebuilding the same paragraphs than thinking about the customer.”' },
      { id: 'o3', studyId: 's4', refKind: 'interview', refId: 'iv1', sec: 900, tag: 'Pain point', text: 'Customer requirements arrive in email threads; pastes them into the proposal and loses track of the latest version.' },
      { id: 'o4', studyId: 's4', refKind: 'interview', refId: 'iv2', sec: 420, tag: 'Need', text: 'Wants a starting draft of the summary, but would only trust it if she can see where each claim came from.' },
      { id: 'o5', studyId: 's1', refKind: 'session', refId: 'd2', sec: 198, tag: 'Behaviour', text: 'Clicked the requirements control four times in a row and then scrolled the page looking for it.' },
      { id: 'o6', studyId: 's3', refKind: 'session', refId: 'c2', sec: 130, tag: 'Behaviour', text: 'Tried the tracking tab repeatedly, then opened Support to ask where the shipment was.' },
      { id: 'o7', studyId: 's4', refKind: 'interview', refId: 'iv2', sec: 1100, tag: 'Pain point', text: 'Waits for experts to confirm requirements and keeps notes from their replies in a separate document.' },
      { id: 'o8', studyId: 's4', refKind: 'interview', refId: 'iv2', sec: 1500, tag: 'Question', text: 'Unsure which past proposals are safe to reuse. Who owns the “approved” versions?' },
      { id: 'o9', studyId: 's4', refKind: 'interview', refId: 'iv3', sec: 360, tag: 'Pain point', text: 'Keeps a personal template and copies the summary from it; updating it for each customer takes about 20 minutes.' },
      { id: 'o10', studyId: 's4', refKind: 'interview', refId: 'iv3', sec: 1200, tag: 'Pain point', text: 'Loses days chasing pricing approvals because there is no way to see where an approval is stuck.' },
      { id: 'o11', studyId: 's4', refKind: 'interview', refId: 'iv3', sec: 1900, tag: 'Positive', text: 'Likes that the opportunity already holds the customer details; does not want to re-enter them.' },
      { id: 'o12', studyId: 's4', refKind: 'interview', refId: 'iv3', sec: 2200, tag: 'Idea', text: 'Suggested a shared library of approved paragraphs that she could insert and adjust.' }
    ],
    insights: [
      { id: 'in1', studyId: 's4', title: 'Summaries are rebuilt from scratch every time', detail: 'All three representatives recreate the executive summary by hand. Time is lost editing, and trust in reused text depends on knowing where it came from.', confidence: 'High', observationIds: ['o1', 'o2', 'o4', 'o9'] },
      { id: 'in2', studyId: 's4', title: 'Requirements are scattered across email and personal notes', detail: 'Requirements arrive by email and from experts; people keep their own copies and lose track of the latest version.', confidence: 'Medium', observationIds: ['o3', 'o7'] }
    ]
  };
})();

/* Synthetic AI interaction data (deterministic). Adds s.ai, s.aiEnabled, s.aiReach to every session.
   All prompts/responses are invented templates, not real model output or participant data. */
(function () {
  'use strict';
  var SEED = window.USABLE_SEED, SESS = window.USABLE_SESSIONS;
  function mulberry(a) { return function () { a |= 0; a = a + 0x6D2B79F5 | 0; var t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  function hash(str) { var h = 2166136261; for (var i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
  function pick(r, a) { return a[Math.floor(r() * a.length)]; }

  var T = {
    'AI draft assistant': {
      prompts: ['Draft the executive summary for this opportunity', 'Write an overview of the customer requirements', 'Suggest default scope text for the proposal'],
      good: ['Executive summary: The customer needs a phased electrical upgrade across three sites, with delivery aligned to their shutdown windows. [synthetic]', 'Overview: Requirements cover switchgear, cabling and on-site commissioning support. [synthetic]'],
      bad: { inaccurate: ['Executive summary: Delivery in 2 weeks is guaranteed for all sites. [synthetic – unsupported claim]', 'Overview: Includes a 10-year warranty on all items. [synthetic – unsupported claim]'], irrelevant: ['Our company values quality and customer focus. [synthetic – generic text]'], tone: ['Hey there! Super excited to help you out with this one!! [synthetic – tone mismatch]'] }
    },
    'SME recommender': {
      prompts: ['Recommend an expert for requirement R-104', 'Who should review the cabling requirement?'],
      good: ['Suggested: Expert A – matches “switchgear”, available this week. [synthetic]', 'Suggested: Expert B – matches “cabling”, 4 prior reviews. [synthetic]'],
      bad: { inaccurate: ['Suggested: Expert C – no switchgear experience on record. [synthetic – wrong match]'], irrelevant: ['Suggested: Expert D – sales operations. [synthetic – irrelevant]'], tone: ['Pick whoever, it probably does not matter. [synthetic – tone mismatch]'] }
    },
    'AI gap summary': {
      prompts: ['Summarise the open gaps in this proposal', 'List what is still missing before review'],
      good: ['3 open gaps: pricing assumptions, delivery schedule, warranty terms. [synthetic]', '2 sections incomplete: scope and exclusions. [synthetic]'],
      bad: { inaccurate: ['No gaps found. [synthetic – incorrect, gaps exist]'], irrelevant: ['Proposals should be clear and concise. [synthetic – generic text]'], tone: ['Looks totally fine to me, ship it! [synthetic – tone mismatch]'] }
    }
  };
  var VERB = { accepted: 'used as-is', edited: 'used after edits', rejected: 'dismissed', regenerated: 'regenerated', ignored: 'ignored', error: 'failed' };

  var byStudy = {}; SEED.studies.forEach(function (st) { byStudy[st.id] = st; });

  SESS.forEach(function (s) {
    s.ai = []; var st = byStudy[s.studyId], feats = (st && st.aiFeatures) || [];
    s.aiEnabled = feats.length > 0; s.aiReach = false;
    if (!s.aiEnabled) return;
    var r = mulberry(hash('ai-' + s.id)), model = r() < 0.5 ? 'assistant-large' : 'assistant-small', large = model === 'assistant-large';
    var struggle = s.events.some(function (e) { return e.type === 'rage' || e.type === 'dead' || e.type === 'backtrack'; }), first = s.experience === 'First-time';
    feats.forEach(function (f) {
      var idx = s.steps.findIndex(function (x) { return x.page === f.page; }); if (idx < 0) return;
      s.aiReach = true;
      if (r() > (first ? 0.8 : 0.9)) return;                        // reached the page but never used the AI
      var tpl = T[f.name]; if (!tpl) return;
      var start = s.steps[idx].sec, end = s.steps[idx + 1] ? s.steps[idx + 1].sec : s.duration, span = Math.max(12, end - start);
      var count = 2 + (r() < 0.5 ? 1 : 0) + (struggle && r() < 0.5 ? 1 : 0);
      for (var k = 0; k < count; k++) {
        var latency = Math.round((large ? 3600 : 1900) * (0.6 + r() * 0.9) * (r() < 0.18 ? 2.6 : 1) / 10) * 10;
        var sec = Math.min(s.duration, Math.round(Math.min(end - 1, start + span * (0.12 + 0.2 * k) + r() * 4))), it = { id: s.id + '-' + s.ai.length, sec: sec, feature: f.name, page: f.page, model: model, prompt: pick(r, tpl.prompts), tIn: 350 + Math.round(r() * 550), flags: [], rating: null, error: null, editRatio: null };
        if (r() < 0.07) {
          it.outcome = 'error'; it.error = pick(r, ['timeout', 'rate_limit', 'empty_response']); it.latencyMs = it.error === 'timeout' ? 12000 : 800; it.tOut = 0; it.response = '';
        } else {
          it.latencyMs = latency; it.tOut = 120 + Math.round(r() * 480);
          var flagged = r() < (large ? 0.1 : 0.24), kind = flagged ? (r() < 0.55 ? 'inaccurate' : r() < 0.67 ? 'irrelevant' : 'tone') : null;
          if (flagged) it.flags = [kind];
          it.response = flagged ? pick(r, tpl.bad[kind]) : pick(r, tpl.good);
          var p = first ? 0.55 : 0.74; if (latency >= 6000) p -= 0.28; if (struggle) p -= 0.08;
          if (flagged) p = first ? 0.45 : 0.12;                      // first-timers are less likely to notice a bad output
          p = Math.max(0.05, Math.min(0.95, p));
          if (r() < p) { it.outcome = r() < 0.55 ? 'accepted' : 'edited'; if (it.outcome === 'edited') it.editRatio = Math.round((0.15 + r() * 0.45) * 100) / 100; }
          else { var x = r(); it.outcome = x < 0.4 ? 'rejected' : x < 0.8 ? 'regenerated' : 'ignored'; if (it.outcome === 'regenerated' && k === count - 1) it.outcome = 'rejected'; }
          var used = it.outcome === 'accepted' || it.outcome === 'edited';
          it.rating = used ? (flagged ? (r() < 0.6 ? 'down' : null) : (r() < 0.45 ? 'up' : null)) : (r() < 0.55 ? 'down' : null);
        }
        s.ai.push(it); s.events.push({ sec: it.sec, type: 'ai', page: f.page, label: f.name + ': ' + VERB[it.outcome] });
      }
    });
    s.events.sort(function (a, b) { return a.sec - b.sec; });
  });
})();

export const SEED = window.USABLE_SEED;
export const SESSIONS = window.USABLE_SESSIONS;
