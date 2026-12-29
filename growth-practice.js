/* ApolloQLabs Growth Practice — Starter Challenge + Badges + Leaderboard, Daily Market Challenge,
   Rule-Based Practice Trade Review (3 Free / Unlimited Pro / Ultra), Branded Scorecard PNG + Firestore Referrals.
   Strictly read-only on apolloqlabs.sim.v1 trades — never modifies real Practice trades or Josh's account. */
(function () {
  'use strict';

  var BADGES_KEY = 'apolloqlabs.practiceBadges.v1';
  var SIM_KEY = 'apolloqlabs.sim.v1';
  var REVIEW_KEY = 'apolloqlabs.aiReviews.v1';
  var DAILY_KEY = 'apolloqlabs.dailyMktChallenge.v1';
  var REF_REWARD_KEY = 'apolloqlabs.refRewards.v1';
  var FREE_REVIEW_LIMIT = 3;

  function G() { return window.AQGrowth; }

  function fin(v) { return typeof v === 'number' && isFinite(v); }
  function readLS(k, fb) { try { var r = localStorage.getItem(k); return r ? JSON.parse(r) : fb; } catch (_) { return fb; } }
  function writeLS(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (_) {} }
  function badgeScope() { var g = G(); return (g && g.uid()) || 'guest'; }

  /* Real apolloqlabs.practiceBadges.v1 format (matches practice2.js Firestore sync):
     store[uid || 'guest'] = { earned: { starter_challenger: iso, ambassador: iso }, updatedAt: iso } */
  function awardBadge(id) {
    if (!/^[A-Za-z_][A-Za-z0-9_]*$/.test(id)) return;
    var store = readLS(BADGES_KEY, {});
    if (!store || typeof store !== 'object' || Array.isArray(store)) store = {};
    var sc = badgeScope();
    if (!store[sc] || typeof store[sc] !== 'object') store[sc] = { earned: {} };
    if (!store[sc].earned || typeof store[sc].earned !== 'object') store[sc].earned = {};
    if (!store[sc].earned[id]) {
      var now = new Date().toISOString();
      store[sc].earned[id] = now;
      store[sc].updatedAt = now;
      writeLS(BADGES_KEY, store);
      try {
        if (window.AQPracticeBadges && typeof window.AQPracticeBadges.refresh === 'function') window.AQPracticeBadges.refresh();
        window.dispatchEvent(new Event('aq:riskprogress'));
      } catch (_) {}
    }
  }

  var STRATEGY_LABELS = {
    long_call: 'Long Call', long_put: 'Long Put', covered_call: 'Covered Call',
    csp: 'Cash-Secured Put', wheel: 'The Wheel',
    bull_call: 'Bull Call Spread', bull_put: 'Bull Put Spread',
    bear_put: 'Bear Put Spread', bear_call: 'Bear Call Spread',
    iron_condor: 'Iron Condor', straddle: 'Straddle', strangle: 'Strangle',
    calendar: 'Calendar Spread', iron_butterfly: 'Iron Butterfly', custom: 'Custom'
  };
  function strategyLabel(preset) {
    if (!preset) return 'Spread';
    var k = String(preset).toLowerCase();
    return STRATEGY_LABELS[k] || String(preset).replace(/_/g, ' ').replace(/\b\w/g, function (c) { return c.toUpperCase(); });
  }
  function hasBadge(id) {
    var store = readLS(BADGES_KEY, {});
    var sc = badgeScope();
    return !!(store && store[sc] && store[sc].earned && store[sc].earned[id]);
  }
  function listGrowthBadges() {
    var out = [];
    if (hasBadge('starter_challenger')) out.push({ id: 'starter_challenger', name: 'Starter Challenger' });
    if (hasBadge('ambassador')) out.push({ id: 'ambassador', name: 'Ambassador' });
    return out;
  }

  /* Real apolloqlabs.sim.v1 reader (matching lazy/mystats.*.js) — missing values stay null */
  function readSimTrades() {
    var acct = null;
    try {
      acct = (window.AQSim && typeof window.AQSim.account === 'function' && window.AQSim.account()) || readLS(SIM_KEY, null);
    } catch (_) { acct = readLS(SIM_KEY, null); }
    if (!acct || acct.example) return { open: [], closed: [], notes: {}, cash: null, equity: null };

    var open = (Array.isArray(acct.positions) ? acct.positions : []).filter(function (p) { return p && p.id; });
    var openIds = {};
    var openVal = 0;
    var hasOpenVal = true;
    open.forEach(function (p) {
      openIds[p.id] = true;
      if (fin(p.lastValue)) openVal += Number(p.lastValue);
      else hasOpenVal = false;
    });

    var notes = (acct.notes && typeof acct.notes === 'object') ? acct.notes : {};
    var byId = {};
    var order = [];
    (Array.isArray(acct.history) ? acct.history : []).forEach(function (h) {
      if (!h || typeof h.posId !== 'string') return;
      if (h.account && acct.id && h.account !== acct.id) return;
      var t = byId[h.posId];
      if (!t) {
        t = byId[h.posId] = {
          id: h.posId,
          ticker: String(h.ticker || '').toUpperCase() || null,
          preset: h.preset || null,
          legs: Array.isArray(h.legs) ? h.legs.slice() : [],
          openedAt: h.openedAt || null,
          closedAt: h.closedAt || null,
          pnl: 0,
          commission: 0,
          basis: fin(h.basis) ? Number(h.basis) : null,
          proceeds: fin(h.proceeds) ? Number(h.proceeds) : null,
          maxLoss: fin(h.maxLoss) ? Number(h.maxLoss) : null,
          daysHeld: fin(h.daysHeld) ? Number(h.daysHeld) : null,
          full: false,
          reason: h.reason || null
        };
        order.push(h.posId);
      } else {
        if (fin(h.basis)) t.basis = (t.basis || 0) + Number(h.basis);
        if (fin(h.proceeds)) t.proceeds = (t.proceeds || 0) + Number(h.proceeds);
        if (t.maxLoss == null && fin(h.maxLoss)) t.maxLoss = Number(h.maxLoss);
        if (fin(h.daysHeld)) t.daysHeld = Math.max(t.daysHeld || 0, Number(h.daysHeld));
      }
      if (fin(h.pnl)) t.pnl += Number(h.pnl);
      if (fin(h.commission)) t.commission += Number(h.commission);
      if (h.full) t.full = true;
      if (h.closedAt) t.closedAt = h.closedAt;
      if (h.reason) t.reason = h.reason;
    });

    var closed = order.map(function (id) { return byId[id]; }).filter(function (t) {
      return t && t.full && !openIds[t.id] && t.closedAt;
    });
    closed.sort(function (a, b) { return String(b.closedAt).localeCompare(String(a.closedAt)); });

    var cash = fin(acct.cash) ? Number(acct.cash) : null;
    var equity = cash != null ? (hasOpenVal ? cash + openVal : cash) : null;
    return { open: open, closed: closed, notes: notes, cash: cash, equity: equity };
  }

  function tradeRisk(t) {
    // Missing values stay null — NEVER fabricate a default of 500
    if (fin(t.maxLoss) && Math.abs(t.maxLoss) > 0.01) return Math.abs(t.maxLoss);
    if (fin(t.basis) && Math.abs(t.basis) > 0.01) return Math.abs(t.basis);
    return null;
  }

  function hasTradeNoteOrPlan(t, notesMap) {
    var n = notesMap && notesMap[t.id];
    var hasNote = !!(n && ((n.thesis && n.thesis.trim()) || (n.lesson && n.lesson.trim())));
    var hasExit = !!(t.exitPlan && (t.exitPlan.target || t.exitPlan.stop));
    return hasNote || hasExit;
  }

  /* ---------- Items 3+4: Rule-Based Practice Trade Review (Honestly Labeled, 3 Free / Unlimited Pro) ---------- */
  function readReviewState() {
    var r = readLS(REVIEW_KEY, { count: 0, bonus: 0, lastAt: null });
    if (typeof r.count !== 'number') r.count = 0;
    if (typeof r.bonus !== 'number') r.bonus = 0;
    return r;
  }

  function gradeTrade(t, equity, notesMap) {
    var pl = fin(t.pnl) ? t.pnl : null;
    var risk = tradeRisk(t);
    var rMult = (pl != null && risk != null && risk > 0) ? (pl / risk) : null;
    var sizePct = (risk != null && equity != null && equity > 0) ? (risk / equity) * 100 : null;
    var hasPlan = hasTradeNoteOrPlan(t, notesMap);

    var score = 72;
    if (pl != null) {
      if (rMult != null) {
        if (pl > 0) score += Math.min(18, Math.round(rMult * 15));
        else score -= Math.min(22, Math.round(Math.abs(rMult) * 18));
      } else {
        score += pl > 0 ? 8 : -8;
      }
    }
    if (sizePct != null) {
      if (sizePct <= 3) score += 6;
      else if (sizePct > 8) score -= 12;
    }
    if (hasPlan) score += 6;
    score = Math.max(40, Math.min(99, score));
    var letter = score >= 90 ? 'A' : score >= 82 ? 'B+' : score >= 75 ? 'B' : score >= 65 ? 'C' : 'D';

    var notes = [];
    if (sizePct != null) {
      notes.push(sizePct > 5
        ? 'Risk was ' + sizePct.toFixed(1) + '% of account equity (above the 2–3% defined-risk guideline).'
        : 'Risk (' + sizePct.toFixed(1) + '% of equity) stayed within defined-risk sizing.');
    } else {
      notes.push('Risk / max loss was not recorded on this fill (shown as N/A).');
    }
    if (!hasPlan) notes.push('No thesis, lesson note, or Exit Plan was logged.');
    if (rMult != null && pl < 0 && Math.abs(rMult) > 0.65) {
      notes.push('Loss reached ' + Math.round(Math.abs(rMult) * 100) + '% of recorded risk.');
    }
    if (rMult != null && pl > 0 && rMult < 0.2) {
      notes.push('Winner closed below 20% of recorded risk; check whether exit was earlier than planned.');
    }
    return { score: score, letter: letter, pl: pl, risk: risk, sizePct: sizePct, notes: notes };
  }

  function findCostliestHabit(closed, equity, notesMap) {
    if (!closed.length) {
      return {
        label: 'Trade Habit Audit',
        habit: 'No closed Practice trades yet',
        impact: null,
        fix: 'Close your first fake-money Practice trade to generate a habit audit from your real fills.'
      };
    }
    var oversizedLoss = 0, deepLoss = 0, earlyWinCount = 0, noPlanLoss = 0;
    var oversizedCount = 0, maxSizePct = 0, noPlanCount = 0;
    closed.forEach(function (t) {
      var pl = fin(t.pnl) ? t.pnl : 0;
      var risk = tradeRisk(t);
      var sizePct = (risk != null && equity != null && equity > 0) ? (risk / equity) * 100 : null;
      var planned = hasTradeNoteOrPlan(t, notesMap);
      if (sizePct != null && sizePct > 5) {
        oversizedCount++;
        if (sizePct > maxSizePct) maxSizePct = sizePct;
        if (pl < 0) oversizedLoss += Math.abs(pl);
      }
      if (!planned) {
        noPlanCount++;
        if (pl < 0) noPlanLoss += Math.abs(pl);
      }
      if (pl < 0 && risk != null && Math.abs(pl) > risk * 0.6) deepLoss += Math.abs(pl);
      if (pl > 0 && risk != null && pl < risk * 0.2) earlyWinCount++;
    });
    if (deepLoss >= oversizedLoss && deepLoss >= noPlanLoss && deepLoss > 0) {
      return { label: 'Costliest Habit', habit: 'Holding losers past defined stop', impact: deepLoss, fix: 'Set an Exit Plan stop at 40–50% of max risk before opening your next Practice trade.' };
    }
    if (oversizedLoss >= noPlanLoss && oversizedLoss > 0) {
      return { label: 'Costliest Habit', habit: 'Oversizing single positions (>5% of equity)', impact: oversizedLoss, fix: 'Cap each Practice spread at 2–3% of equity so one move cannot erase multiple winners.' };
    }
    if (noPlanLoss > 0) {
      return { label: 'Costliest Habit', habit: 'Closing losing trades without a logged thesis or Exit Plan', impact: noPlanLoss, fix: 'Log your thesis and Exit Plan levels before clicking Place Trade.' };
    }
    if (oversizedCount > 0) {
      return {
        label: 'Biggest Habit',
        habit: 'Oversizing single positions (' + maxSizePct.toFixed(1) + '% of equity at risk)',
        impact: 0,
        fix: oversizedCount + ' closed trade' + (oversizedCount === 1 ? '' : 's') + ' risked over 5% of equity (even winners at this size can wipe out gains on one adverse move). Cap defined-risk trades at 2–3% of equity.'
      };
    }
    if (noPlanCount > 0) {
      return {
        label: 'Biggest Habit',
        habit: 'Trading without a logged thesis or Exit Plan',
        impact: 0,
        fix: noPlanCount + ' closed trade' + (noPlanCount === 1 ? '' : 's') + ' had no Exit Plan or thesis note. Define target and stop levels before entry.'
      };
    }
    if (earlyWinCount >= 2) {
      return { label: 'Biggest Habit', habit: 'Closing winners below 20% of risk', impact: 0, fix: 'You closed ' + earlyWinCount + ' winners under 20% of recorded risk. Compare exits against your original target.' };
    }
    return { label: 'Biggest Habit', habit: 'Disciplined execution so far', impact: 0, fix: 'Keep logging Exit Plans and checking probability of profit before entry.' };
  }

  function fmtMoney(v) {
    if (v == null || !isFinite(v)) return '—';
    return (v < 0 ? '-$' : '+$') + Math.abs(v).toFixed(0);
  }

  function openAITradeReview() {
    var g = G(); if (!g) return;
    var pro = g.isPro(), ultra = g.isUltra();
    var rev = readReviewState();
    var limit = FREE_REVIEW_LIMIT + rev.bonus;
    if (!pro && rev.count >= limit) {
      g.openProPreview('Practice Trade Reviews (' + limit + ' Free limit reached)');
      return;
    }
    var sim = readSimTrades();
    if (!pro && sim.closed.length > 0) {
      rev.count += 1;
      rev.lastAt = new Date().toISOString();
      writeLS(REVIEW_KEY, rev);
    }
    var habit = findCostliestHabit(sim.closed, sim.equity, sim.notes);
    var title = ultra
      ? 'Practice Trade Review — Rule-Based Audit (Ultra)'
      : (pro ? 'Practice Trade Review — Rule-Based Audit (Pro Unlimited)' : 'Practice Trade Review — Rule-Based (' + Math.max(0, limit - rev.count) + ' Free Left)');

    g.openModal(title, function (body) {
      var badgeRow = g.el('div', 'aqg-chips');
      badgeRow.appendChild(g.el('span', 'aqg-pill ' + (ultra ? 'aqg-pill-teal' : (pro ? 'aqg-pill-pro' : '')),
        ultra ? 'ULTRA UNLIMITED' : (pro ? 'PRO UNLIMITED' : 'FREE: ' + rev.count + '/' + limit + ' USED')));
      badgeRow.appendChild(g.el('span', 'aqg-pill aqg-pill-muted', 'AUTOMATED RULE-BASED GRADING · ' + sim.closed.length + ' CLOSED'));
      body.appendChild(badgeRow);

      var habitCard = g.el('div', 'aqg-subcard');
      habitCard.style.margin = '10px 0';
      habitCard.appendChild(g.el('h4', '', (habit.label || 'Biggest Habit') + ': ' + habit.habit));
      habitCard.appendChild(g.el('p', '', (habit.impact != null && habit.impact > 0 ? 'Recorded Practice P/L drag: -$' + habit.impact.toFixed(0) + '. ' : '') + habit.fix));
      body.appendChild(habitCard);

      if (sim.closed.length) {
        var list = g.el('ul', 'aqg-list');
        sim.closed.slice(0, ultra ? 12 : 5).forEach(function (t) {
          var gr = gradeTrade(t, sim.equity, sim.notes);
          var li = g.el('li');
          var left = g.el('div');
          var riskTxt = gr.risk != null ? (' · Risk $' + gr.risk.toFixed(0)) : ' · Risk N/A';
          left.appendChild(g.el('strong', '', (t.ticker || '—') + ' ' + strategyLabel(t.preset) + ' · ' + fmtMoney(gr.pl) + riskTxt));
          left.appendChild(g.el('div', 'aqg-note', gr.notes.join(' ')));
          li.appendChild(left);
          li.appendChild(g.el('span', 'aqg-grade', gr.letter));
          list.appendChild(li);
        });
        body.appendChild(list);
      } else {
        body.appendChild(g.el('p', 'aqg-note', 'Place and close a fake-money Practice trade to see rule-based grades (A to D) and your Costliest Habit breakdown.'));
      }

      var act = g.el('div', 'aqg-bar-actions');
      act.style.marginTop = '12px';
      act.appendChild(g.btn('aqg-btn aqg-btn-teal', 'Share Scorecard', function () { g.closeModal(); openScorecardModal(); }));
      if (!pro) {
        act.appendChild(g.btn('aqg-btn', 'Unlock Unlimited with Pro ($29/mo)', function () { g.closeModal(); g.openProPreview('Unlimited Practice Trade Reviews'); }));
      }
      body.appendChild(act);
    });
  }

  /* ---------- Item 1: Free Starter Practice Challenge + Badge + Leaderboard ---------- */
  function starterStatus() {
    var sim = readSimTrades();
    var rev = readReviewState();
    var step1 = (sim.open.length + sim.closed.length) >= 1;
    var step2 = sim.open.concat(sim.closed).some(function (t) { return hasTradeNoteOrPlan(t, sim.notes); });
    var step3 = sim.closed.length >= 1 && rev.count >= 1;
    var done = (step1 ? 1 : 0) + (step2 ? 1 : 0) + (step3 ? 1 : 0);
    if (done === 3) awardBadge('starter_challenger');
    return { step1: step1, step2: step2, step3: step3, done: done, earned: done === 3 || hasBadge('starter_challenger') };
  }

  function openStarterChallenge() {
    var g = G(); if (!g) return;
    var st = starterStatus();
    var earnedBadges = listGrowthBadges();
    g.openModal('Free Starter Practice Challenge', function (body) {
      body.appendChild(g.el('p', 'aqg-card-sub', 'Complete 3 risk-free Practice steps to earn the displayable Starter Challenger badge (synced with Practice Badges). Educational information only, not financial advice.'));
      var kpis = g.el('div', 'aqg-kpis');
      var k1 = g.el('div', 'aqg-kpi'); k1.appendChild(g.el('div', 'aqg-kpi-l', 'Progress')); k1.appendChild(g.el('div', 'aqg-kpi-v gold', st.done + ' / 3')); kpis.appendChild(k1);
      var k2 = g.el('div', 'aqg-kpi'); k2.appendChild(g.el('div', 'aqg-kpi-l', 'Starter Badge')); k2.appendChild(g.el('div', 'aqg-kpi-v teal', st.earned ? 'Earned' : 'In Progress')); kpis.appendChild(k2);
      var k3 = g.el('div', 'aqg-kpi'); k3.appendChild(g.el('div', 'aqg-kpi-l', 'Growth Badges')); k3.appendChild(g.el('div', 'aqg-kpi-v', earnedBadges.length ? earnedBadges.map(function (b) { return b.name; }).join(', ') : 'None yet')); kpis.appendChild(k3);
      body.appendChild(kpis);

      var steps = [
        { ok: st.step1, title: '1. Place your first Practice trade', desc: 'Pick a ticker and defined-risk spread with fake money.' },
        { ok: st.step2, title: '2. Add an Exit Plan or trade thesis note', desc: 'Define your target, stop, or thesis before volatility hits.' },
        { ok: st.step3, title: '3. Close 1 trade and run a Trade Review', desc: 'Review your execution and inspect your costliest habit.' }
      ];
      var ul = g.el('ul', 'aqg-list');
      steps.forEach(function (s) {
        var li = g.el('li');
        var left = g.el('div');
        left.appendChild(g.el('strong', '', s.title));
        left.appendChild(g.el('div', 'aqg-note', s.desc));
        li.appendChild(left);
        li.appendChild(g.el('span', 'aqg-pill ' + (s.ok ? 'aqg-pill-teal' : 'aqg-pill-muted'), s.ok ? 'DONE' : 'TODO'));
        ul.appendChild(li);
      });
      body.appendChild(ul);

      var lbBox = g.el('div', 'aqg-subcard');
      lbBox.style.marginTop = '12px';
      var lbHead = g.el('div', 'aqg-card-head');
      lbHead.appendChild(g.el('h4', '', 'Community Leaderboard'));
      lbHead.appendChild(g.btn('aqg-btn aqg-btn-ghost', 'Open Community Leaderboard', function () {
        g.closeModal();
        if (window.AQApp && window.AQApp.showTab) window.AQApp.showTab('sim');
        setTimeout(function () {
          var lbBtn = document.getElementById('cmToolLb') || document.querySelector('[data-simview="community"], [data-tab="community"]');
          if (lbBtn) lbBtn.click();
        }, 180);
      }));
      lbBox.appendChild(lbHead);
      lbBox.appendChild(g.el('div', 'aqg-note', 'Rankings are calculated live from shared Practice trades on the Community Leaderboard.'));
      body.appendChild(lbBox);

      var act = g.el('div', 'aqg-bar-actions');
      act.style.marginTop = '12px';
      act.appendChild(g.btn('aqg-btn aqg-btn-teal', 'Open Practice', function () {
        g.closeModal();
        if (window.AQApp && window.AQApp.showTab) window.AQApp.showTab('sim');
      }));
      act.appendChild(g.btn('aqg-btn', 'Run Trade Review', function () { g.closeModal(); openAITradeReview(); }));
      act.appendChild(g.btn('aqg-btn', 'Share Scorecard', function () { g.closeModal(); openScorecardModal(); }));
      if (!g.isPro()) {
        act.appendChild(g.btn('aqg-btn aqg-btn-ghost', 'Preview Pro ($29/mo)', function () { g.closeModal(); g.openProPreview('Starter Challenge Pro Upgrade'); }));
      }
      body.appendChild(act);
    });
  }

  /* ---------- Item 2: Daily Market Challenge from Real Market Data + Coach Explanation ---------- */
  function buildRealDailyQuestion() {
    var g = G();
    var stamps = g ? g.dataStamps() : {};
    var vix = stamps.vix && stamps.vix.data;
    var hasVix = !!(vix && vix.value != null);
    var vVal = hasVix ? Number(vix.value) : null;
    var vPrior = (vix && vix.prior != null) ? Number(vix.prior) : null;
    var vChg = (vVal != null && vPrior != null) ? (vVal - vPrior).toFixed(2) : null;
    var regimeAnswer = vVal == null ? 1 : (vVal < 16 ? 0 : (vVal < 22 ? 1 : 2));
    return {
      date: (vix && vix.as_of) || (g ? g.ctToday() : ''),
      hasData: hasVix,
      prompt: hasVix
        ? 'Real Market Data Check: Cboe VIX closed at ' + vVal.toFixed(2) +
          (vChg != null ? ' (' + (Number(vChg) >= 0 ? '+' : '') + vChg + ' vs prior close ' + vPrior.toFixed(2) + ')' : '') +
          '. Which volatility regime is the market in?'
        : 'Volatility data is loading. Which VIX range represents a low-volatility regime?',
      choices: [
        'Low Volatility (VIX under 16 — option premiums are relatively inexpensive)',
        'Moderate Volatility (VIX 16–22 — balanced pricing for credit & debit spreads)',
        'Elevated Volatility (VIX above 22 — wider expected moves, richer premiums)'
      ],
      correct: hasVix ? regimeAnswer : 0,
      coach: 'Coach Breakdown: ' + (hasVix ? 'With Cboe VIX at ' + vVal.toFixed(2) + ', implied volatility is ' : 'When VIX is under 16, implied volatility is ') +
        (regimeAnswer === 0 || !hasVix
          ? 'low (under 16). Defined-risk debit spreads and calendars cost less than in high-VIX regimes, while credit spreads collect smaller premiums.'
          : regimeAnswer === 1
            ? 'moderate (16–22). Both defined-risk credit spreads and debit spreads offer balanced probability of profit when sized to 2–3% of equity.'
            : 'elevated (above 22). Expected moves are wider, so smaller position sizing and defined-risk spreads help protect capital.') +
        ' Educational information only, not financial advice.'
    };
  }

  function openDailyMarketChallenge() {
    var g = G(); if (!g) return;
    var q = buildRealDailyQuestion();
    var st = readLS(DAILY_KEY, { streak: 0, lastDate: '', answered: {} });
    g.openModal('Daily Market Challenge — ' + q.date, function (body) {
      body.appendChild(g.el('div', 'aqg-chips')).appendChild(g.el('span', 'aqg-pill', 'Streak: ' + (st.streak || 0) + ' day' + ((st.streak || 0) === 1 ? '' : 's')));
      body.appendChild(g.el('p', 'aqg-card-sub', q.prompt));
      var resBox = g.el('div', 'aqg-subcard');
      resBox.style.marginTop = '10px';
      var already = st.answered && st.answered[q.date];

      function showCoach(choiceIdx) {
        var right = choiceIdx === q.correct;
        resBox.textContent = '';
        resBox.classList.toggle('is-done', right);
        resBox.appendChild(g.el('h4', '', right ? 'Correct' : 'Good try — review the breakdown'));
        resBox.appendChild(g.el('p', '', q.coach));
        var act = g.el('div', 'aqg-bar-actions');
        act.style.marginTop = '8px';
        act.appendChild(g.btn('aqg-btn aqg-btn-teal', 'Share Daily Score', function () { g.closeModal(); openScorecardModal(); }));
        act.appendChild(g.btn('aqg-btn', 'Open Volatility Lesson in Learn', function () {
          g.closeModal();
          g.openLearnLesson('learn-greeks');
        }));
        resBox.appendChild(act);
      }

      var btnWrap = g.el('div', 'aqg-list');
      q.choices.forEach(function (c, idx) {
        var b = g.btn('aqg-btn aqg-btn-ghost', c, function () {
          if (st.lastDate !== q.date) {
            st.streak = (idx === q.correct) ? (st.streak || 0) + 1 : 0;
            st.lastDate = q.date;
          }
          st.answered = st.answered || {};
          st.answered[q.date] = { choice: idx, ok: idx === q.correct };
          writeLS(DAILY_KEY, st);
          showCoach(idx);
        });
        b.style.width = '100%';
        b.style.justifyContent = 'flex-start';
        b.style.textAlign = 'left';
        b.style.whiteSpace = 'normal';
        b.style.height = 'auto';
        b.style.lineHeight = '1.35';
        b.style.padding = '9px 12px';
        btnWrap.appendChild(b);
      });
      body.appendChild(btnWrap);
      if (already) showCoach(already.choice);
      else resBox.appendChild(g.el('p', 'aqg-note', 'Pick an answer above to view the Coach breakdown.'));
      body.appendChild(resBox);
    });
  }

  /* ---------- Items 14+15: Branded Scorecard PNG + Referral Join-Tracking (Sign-In Required) ---------- */
  function getReferralCode() {
    var g = G();
    var u = g && g.uid();
    return u ? ('aq-' + u.slice(0, 8)) : '';
  }

  /* Record incoming ?ref= join only for genuinely new signed-in accounts (created within 24h) */
  function syncIncomingReferral() {
    var g = G(); if (!g) return;
    var u = g.uid();
    var fs = window.AQAuth && window.AQAuth.fs;
    if (!u || !fs || typeof fs.set !== 'function') return;
    var incoming = readLS(g.refKey, null);
    if (!incoming || !incoming.code || incoming.claimed) return;
    var myCode = 'aq-' + u.slice(0, 8);
    if (incoming.code === myCode) return;

    // Only count genuinely new accounts (created within last 24 hours)
    var pd = (window.AQAuth && typeof window.AQAuth.profileDates === 'function') ? window.AQAuth.profileDates() : null;
    if (pd && pd.createdAt) {
      var ageMs = Date.now() - new Date(pd.createdAt).getTime();
      if (isFinite(ageMs) && ageMs > 24 * 60 * 60 * 1000) {
        incoming.claimed = true;
        incoming.skipped = 'existing-account';
        writeLS(g.refKey, incoming);
        return;
      }
    }

    var rec = {
      referrerCode: String(incoming.code).slice(0, 20),
      refereeUid: u,
      createdAt: new Date().toISOString()
    };
    if (pd && pd.createdAt) rec.refereeCreatedAt = pd.createdAt;
    fs.set('referrals/' + u, rec, null, true).then(function () {
      incoming.claimed = true;
      writeLS(g.refKey, incoming);
    }).catch(function () {});
  }

  /* Query verified joins using real AQAuth.fs.query(coll, where, limit, orderBy) signature */
  function fetchVerifiedReferrals() {
    var g = G();
    var u = g && g.uid();
    var fs = window.AQAuth && window.AQAuth.fs;
    var myCode = getReferralCode();
    if (!u || !myCode || !fs || typeof fs.query !== 'function') {
      return Promise.resolve({ status: 'signed-out', count: 0 });
    }
    return fs.query('referrals', ['referrerCode', 'EQUAL', myCode], 50).then(function (rows) {
      var n = Array.isArray(rows) ? rows.length : 0;
      var st = readLS(REF_REWARD_KEY, { myCode: myCode, verifiedJoins: 0 });
      st.myCode = myCode;
      st.verifiedJoins = n;
      writeLS(REF_REWARD_KEY, st);
      if (n >= 1) {
        awardBadge('ambassador');
        var rev = readReviewState();
        rev.bonus = Math.max(rev.bonus, n * 2);
        writeLS(REVIEW_KEY, rev);
      }
      return { status: 'live', count: n };
    }).catch(function () {
      return { status: 'unavailable', count: 0 };
    });
  }

  var _scLogo = null, _scLogoReady = false;
  function getScorecardLogo(onLoad) {
    if (!_scLogo) {
      _scLogo = new Image();
      _scLogo.onload = function () { _scLogoReady = true; if (onLoad) onLoad(); };
      _scLogo.src = 'brand/png/emblem-header-96.png';
    } else if (!_scLogoReady && onLoad) {
      var prev = _scLogo.onload;
      _scLogo.onload = function () { _scLogoReady = true; if (prev) prev(); onLoad(); };
    }
    return _scLogoReady ? _scLogo : null;
  }

  function renderScorecardCanvas(canvas, format) {
    var isIg = format === 'ig';
    canvas.width = isIg ? 1080 : 1200;
    canvas.height = isIg ? 1080 : 675;
    var ctx = canvas.getContext('2d');
    var W = canvas.width, H = canvas.height;
    var grad = ctx.createLinearGradient(0, 0, W, H);
    grad.addColorStop(0, '#070a14');
    grad.addColorStop(0.55, '#10182b');
    grad.addColorStop(1, '#080b14');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, H);

    // Subtle gold radial accent top-right
    var glow = ctx.createRadialGradient(W - 140, 110, 10, W - 140, 110, 380);
    glow.addColorStop(0, 'rgba(240,185,58,0.18)');
    glow.addColorStop(1, 'rgba(240,185,58,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, W, H);

    ctx.strokeStyle = 'rgba(240,185,58,0.85)';
    ctx.lineWidth = 4;
    ctx.strokeRect(24, 24, W - 48, H - 48);

    // ApolloQLabs Logo + Brand Header
    var logo = getScorecardLogo(function () { renderScorecardCanvas(canvas, format); });
    if (logo) {
      ctx.drawImage(logo, 58, 52, 60, 60);
    } else {
      ctx.fillStyle = '#f0b93a';
      ctx.beginPath(); ctx.arc(88, 82, 28, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#070a14';
      ctx.font = 'bold 26px system-ui, sans-serif';
      ctx.fillText('AQ', 68, 91);
    }
    ctx.fillStyle = '#f0b93a';
    ctx.font = '800 34px system-ui, sans-serif';
    ctx.fillText('APOLLOQLABS', 132, 82);
    ctx.fillStyle = '#2dd4bf';
    ctx.font = '600 18px system-ui, sans-serif';
    ctx.fillText('FREE OPTIONS PRACTICE SCORECARD', 132, 108);

    // Top-right badge
    ctx.fillStyle = 'rgba(45,212,191,0.14)';
    ctx.fillRect(W - 270, 62, 210, 38);
    ctx.strokeStyle = 'rgba(45,212,191,0.55)';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(W - 270, 62, 210, 38);
    ctx.fillStyle = '#2dd4bf';
    ctx.font = '700 16px system-ui, sans-serif';
    ctx.fillText('PAPER MONEY ONLY', W - 250, 87);

    var sim = readSimTrades();
    var closedPl = sim.closed.reduce(function (acc, t) { return acc + (fin(t.pnl) ? Number(t.pnl) : 0); }, 0);
    var isPos = closedPl > 0.004;
    var isNeg = closedPl < -0.004;
    var plStr = (isPos ? '+$' : isNeg ? '-$' : '$') + Math.abs(closedPl).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    var wins = sim.closed.filter(function (t) { return fin(t.pnl) && t.pnl > 0; }).length;
    var wr = sim.closed.length ? Math.round((wins / sim.closed.length) * 100) + '%' : '—';
    var daily = readLS(DAILY_KEY, { streak: 0 });
    var starter = starterStatus();

    // Closed P/L Hero Banner
    var by = 136, bh = isIg ? 164 : 122;
    ctx.fillStyle = 'rgba(15,23,42,0.92)';
    ctx.fillRect(58, by, W - 116, bh);
    ctx.strokeStyle = isPos ? 'rgba(52,211,153,0.45)' : isNeg ? 'rgba(248,113,113,0.45)' : 'rgba(148,163,184,0.35)';
    ctx.lineWidth = 2;
    ctx.strokeRect(58, by, W - 116, bh);
    ctx.fillStyle = '#94a3b8';
    ctx.font = '700 17px system-ui, sans-serif';
    ctx.fillText('CLOSED PRACTICE P/L', 84, by + 36);
    ctx.fillStyle = isPos ? '#34d399' : isNeg ? '#f87171' : '#e2e8f0';
    ctx.font = '800 ' + (isIg ? '62px' : '50px') + ' system-ui, sans-serif';
    ctx.fillText(plStr, 84, by + (isIg ? 116 : 96));
    ctx.fillStyle = '#e2e8f0';
    ctx.font = '600 20px system-ui, sans-serif';
    ctx.fillText('Open Positions: ' + sim.open.length, W - 320, by + (isIg ? 66 : 52));
    ctx.fillStyle = '#f0b93a';
    ctx.fillText('Starter Progress: ' + (starter.earned ? 'EARNED ✓' : starter.done + '/3'), W - 320, by + (isIg ? 108 : 88));

    // 4 KPI Tiles in 2x2 grid
    var metrics = [
      { l: 'CLOSED PRACTICE TRADES', v: String(sim.closed.length), s: wins + ' profitable closes' },
      { l: 'WIN RATE', v: wr, s: sim.closed.length ? 'Paper practice record' : 'Close 1 trade to start' },
      { l: 'DAILY STREAK', v: (daily.streak || 0) + ' DAYS', s: 'Daily Market Challenge' },
      { l: 'STARTER BADGE', v: starter.earned ? 'EARNED ✓' : starter.done + '/3 STEPS', s: 'Free Starter Challenge' }
    ];
    var cols = 2, gap = 22, boxW = (W - 116 - gap) / cols, boxH = isIg ? 204 : 132;
    var startY = by + bh + 24;
    metrics.forEach(function (m, i) {
      var x = 58 + (i % cols) * (boxW + gap);
      var y = startY + Math.floor(i / cols) * (boxH + gap);
      ctx.fillStyle = 'rgba(15,23,42,0.88)';
      ctx.fillRect(x, y, boxW, boxH);
      ctx.strokeStyle = 'rgba(240,185,58,0.35)';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(x, y, boxW, boxH);
      ctx.fillStyle = '#94a3b8';
      ctx.font = '700 16px system-ui, sans-serif';
      ctx.fillText(m.l, x + 24, y + 36);
      ctx.fillStyle = i === 3 && starter.earned ? '#f0b93a' : '#f8fafc';
      ctx.font = '800 ' + (isIg ? '46px' : '38px') + ' system-ui, sans-serif';
      ctx.fillText(m.v, x + 24, y + (isIg ? 114 : 84));
      ctx.fillStyle = '#7e889b';
      ctx.font = '500 16px system-ui, sans-serif';
      ctx.fillText(m.s, x + 24, y + (isIg ? 160 : 112));
    });

    var rc = getReferralCode();
    var refUrl = rc ? ('thingscomeez83.github.io/apolloqlabs/?ref=' + rc) : 'thingscomeez83.github.io/apolloqlabs';
    ctx.fillStyle = '#f5c65c';
    ctx.font = '600 20px system-ui, sans-serif';
    ctx.fillText('Practice options free: ' + refUrl, 58, H - 48);
    ctx.fillStyle = '#94a3b8';
    ctx.font = '600 18px system-ui, sans-serif';
    ctx.fillText('Educational information only · Not financial advice', W - 320, H - 48);
  }

  function openScorecardModal() {
    var g = G(); if (!g) return;
    var format = 'x';
    var refCode = getReferralCode();
    var refLink = refCode ? ('https://thingscomeez83.github.io/apolloqlabs/?ref=' + refCode) : '';

    g.openModal('Branded Practice Scorecard (X & Instagram)', function (body) {
      body.appendChild(g.el('p', 'aqg-card-sub', 'Download a Black & Gold scorecard built from your real Practice account stats' + (refLink ? ' with your personal referral link.' : '.')));
      var wrap = g.el('div', 'aqg-canvas-wrap');
      var canvas = document.createElement('canvas');
      renderScorecardCanvas(canvas, format);
      wrap.appendChild(canvas);
      body.appendChild(wrap);

      var shareNote = g.el('div', 'aqg-note', '');
      function downloadPng(fmt) {
        var a = document.createElement('a');
        a.download = 'apolloqlabs-scorecard-' + fmt + '.png';
        a.href = canvas.toDataURL('image/png');
        a.click();
      }
      function getFullRefUrl() {
        var rc = getReferralCode();
        return rc ? ('https://thingscomeez83.github.io/apolloqlabs/?ref=' + encodeURIComponent(rc)) : 'https://thingscomeez83.github.io/apolloqlabs/';
      }
      var act = g.el('div', 'aqg-bar-actions');
      act.appendChild(g.btn('aqg-btn', 'Share on X', function () {
        format = 'x';
        renderScorecardCanvas(canvas, format);
        var url = getFullRefUrl();
        var text = 'Tracking my options paper trades on ApolloQLabs (paper money only, educational). Practice free:';
        var intent = 'https://twitter.com/intent/tweet?text=' + encodeURIComponent(text) + '&url=' + encodeURIComponent(url);
        window.open(intent, '_blank', 'noopener,noreferrer');
        shareNote.textContent = 'Opened X post composer with your referral link. Download the PNG to attach your scorecard image.';
      }));
      act.appendChild(g.btn('aqg-btn', 'Share on Instagram', function () {
        format = 'ig';
        renderScorecardCanvas(canvas, format);
        var url = getFullRefUrl();
        var doneDownload = function () {
          downloadPng('ig');
          shareNote.textContent = 'Saved Instagram square PNG (1080×1080). Upload it to Instagram from your device.';
        };
        if (navigator.share && canvas.toBlob) {
          canvas.toBlob(function (blob) {
            if (!blob) { doneDownload(); return; }
            try {
              var file = new File([blob], 'apolloqlabs-scorecard-ig.png', { type: 'image/png' });
              if (navigator.canShare && navigator.canShare({ files: [file] })) {
                navigator.share({
                  files: [file],
                  title: 'ApolloQLabs Practice Scorecard',
                  text: 'Practice options free on ApolloQLabs: ' + url
                }).then(function () {
                  shareNote.textContent = 'Shared your Instagram scorecard PNG.';
                }).catch(function (err) {
                  if (err && err.name === 'AbortError') return;
                  doneDownload();
                });
                return;
              }
            } catch (_) {}
            doneDownload();
          }, 'image/png');
        } else {
          doneDownload();
        }
      }));
      act.appendChild(g.btn('aqg-btn aqg-btn-teal', 'Download PNG', function () {
        downloadPng(format);
      }));
      if (refLink) {
        act.appendChild(g.btn('aqg-btn aqg-btn-ghost', 'Copy Referral Link', function () {
          if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(refLink).catch(function () {});
        }));
      } else {
        act.appendChild(g.btn('aqg-btn aqg-btn-ghost', 'Sign In for Referral Link', function () {
          g.closeModal();
          if (window.AQAuth && typeof window.AQAuth.open === 'function') window.AQAuth.open();
        }));
      }
      body.appendChild(act);
      body.appendChild(shareNote);

      var refNote = g.el('div', 'aqg-note', refLink ? ('Referral link: ' + refLink + ' · Checking invited friends...') : 'Sign in to get your personal referral link and earn the Ambassador badge + 2 bonus Trade Reviews per new member.');
      body.appendChild(refNote);
      if (refLink) {
        fetchVerifiedReferrals().then(function (r) {
          if (r.status === 'live') {
            refNote.textContent = 'Referral link: ' + refLink + ' · Verified new members: ' + r.count +
              (r.count > 0 ? ' (Ambassador badge + ' + (r.count * 2) + ' bonus Trade Reviews unlocked).' : ' (Earn the Ambassador badge + 2 bonus Trade Reviews per new member).');
          } else {
            refNote.textContent = 'Referral link: ' + refLink + ' · Referral tracking is currently syncing.';
          }
        });
      }
    });
  }

  /* Mount cleanly inside Practice C's #pcHub (preserving Practice C's look and staying 100% visible on 1080p & mobile) */

  function isGrowthBadgeEarned(id) {
    try {
      var u = G().uid() || 'guest';
      var store = JSON.parse(localStorage.getItem('apolloqlabs.practiceBadges.v1') || '{}') || {};
      var mine = store[u] || store.guest || {};
      if (mine.earned && mine.earned[id]) return true;
      if (id === 'starter_challenger') {
        var st = starterStatus();
        return !!st.earned;
      }
    } catch (_) {}
    return false;
  }

  var practicePhone = window.matchMedia('(max-width: 768px)');
  function placePracticeGrowth() {
    var card = document.getElementById('aqgSimGrowth');
    if (!card) return;
    var header = document.getElementById('m2SimHdr');
    var hub = document.getElementById('pcHub');
    var target = practicePhone.matches && header ? header : hub;
    if (target && card.parentNode !== target) target.appendChild(card);
  }

  function mountPracticeGrowth() {
    var g = G(); if (!g) return;
    var hub = g.$('pcHub');
    if (hub && hub.getAttribute('data-growth-merged') !== '1' && !g.$('aqgSimGrowth')) {
      var card = g.el('div', 'pc-bcard gold-b');
      card.id = 'aqgSimGrowth';
      var bh = g.el('div', 'pc-bh');
      bh.appendChild(g.el('span', '', 'Practice Challenges & Review'));
      var st = starterStatus();
      bh.appendChild(g.el('span', '', st.earned ? 'STARTER BADGE' : st.done + '/3 STEPS'));
      card.appendChild(bh);

      var badgesRow = g.el('div', 'aqg-pc-badges');
      var scEarned = isGrowthBadgeEarned('starter_challenger');
      var amEarned = isGrowthBadgeEarned('ambassador');
      badgesRow.appendChild(g.el('span', 'aqg-badge-pill ' + (scEarned ? 'is-earned' : ''), (scEarned ? '✓ ' : '') + '🎯 Starter Challenger'));
      badgesRow.appendChild(g.el('span', 'aqg-badge-pill ' + (amEarned ? 'is-earned' : ''), (amEarned ? '✓ ' : '') + '🏅 Ambassador'));
      card.appendChild(badgesRow);

      var grid = g.el('div', 'aqg-pc-actions');
      grid.appendChild(g.btn('aqg-btn aqg-btn-teal', 'Trade Review', openAITradeReview));
      grid.appendChild(g.btn('aqg-btn', 'Starter Challenge', openStarterChallenge));
      grid.appendChild(g.btn('aqg-btn aqg-btn-ghost', 'Daily Challenge', openDailyMarketChallenge));
      grid.appendChild(g.btn('aqg-btn aqg-btn-ghost', 'Scorecard', openScorecardModal));
      card.appendChild(grid);
      var menu = g.el('div', 'aqg-pc-menu');
      menu.id = 'aqgSimGrowthMenu';
      while (card.firstChild) menu.appendChild(card.firstChild);
      var toggle = g.btn('aqg-pc-toggle', '', function () {
        setMenu(!card.classList.contains('is-open'));
      });
      toggle.setAttribute('aria-controls', menu.id);
      toggle.setAttribute('aria-expanded', 'false');
      toggle.appendChild(g.el('span', '', 'Challenges & Review'));
      toggle.appendChild(g.el('span', 'aqg-pc-toggle-state', (st.earned ? 'Starter badge' : st.done + '/3 steps') + ' ▾'));
      function setMenu(open) {
        card.classList.toggle('is-open', open);
        toggle.setAttribute('aria-expanded', open ? 'true' : 'false');
      }
      menu.addEventListener('click', function (ev) {
        if (ev.target.closest('button')) setMenu(false);
      });
      card.addEventListener('keydown', function (ev) {
        if (ev.key === 'Escape' && card.classList.contains('is-open')) {
          setMenu(false);
          toggle.focus();
        }
      });
      document.addEventListener('click', function (ev) {
        if (card.isConnected && card.classList.contains('is-open') && !card.contains(ev.target)) setMenu(false);
      });
      card.appendChild(toggle);
      card.appendChild(menu);
      hub.appendChild(card);
    }

    var emptyBox = g.$('pcEmptyBox');
    if (emptyBox && !g.$('aqgEmptyGrid')) {
      var st2 = starterStatus();
      var eg = g.el('div', '');
      eg.id = 'aqgEmptyGrid';
      var cards = [
        {
          meta: st2.earned ? 'STARTER BADGE EARNED' : ('FREE CHALLENGE · ' + st2.done + '/3 STEPS'),
          title: 'Free Starter Practice Challenge',
          desc: 'Complete 3 risk-free fake-money steps to earn the Starter Challenger badge, climb the leaderboard, and unlock a Pro preview.',
          cta: 'Start Starter Challenge',
          cls: 'aqg-btn aqg-btn-teal',
          fn: openStarterChallenge
        },
        {
          meta: 'LIVE DAILY MOVE · AI COACH',
          title: 'Daily Market Challenge',
          desc: 'Predict today\u2019s real market move on a featured ticker and get an instant AI coach breakdown after you lock in your call.',
          cta: 'Play Daily Challenge',
          cls: 'aqg-btn',
          fn: openDailyMarketChallenge
        },
        {
          meta: 'FREE REVIEWS · UNLIMITED WITH PRO',
          title: 'AI Trade Review & Costliest Habit',
          desc: 'Once you close a Practice trade, grade your execution automatically and uncover the single habit costing you the most.',
          cta: 'Open Trade Review',
          cls: 'aqg-btn aqg-btn-ghost',
          fn: openAITradeReview
        },
        {
          meta: 'SHARE & EARN REFERRAL BADGE',
          title: 'Branded Scorecard for X & Instagram',
          desc: 'Export a crisp ApolloQLabs scorecard with your stats, badges, and referral link to earn Ambassador rewards when friends join.',
          cta: 'Open Scorecard',
          cls: 'aqg-btn aqg-btn-ghost',
          fn: openScorecardModal
        }
      ];
      cards.forEach(function (c) {
        var box = g.el('div', 'aqg-empty-card');
        box.appendChild(g.el('div', 'aqg-empty-meta', c.meta));
        box.appendChild(g.el('h4', '', c.title));
        box.appendChild(g.el('p', '', c.desc));
        box.appendChild(g.btn(c.cls, c.cta, c.fn));
        eg.appendChild(box);
      });
      emptyBox.appendChild(eg);
    }
    var prof = g.$('phDaily');
    if (prof && !g.$('aqgProfileGrowth')) {
      var bar = g.el('div', 'aqg-bar');
      bar.id = 'aqgProfileGrowth';
      bar.style.marginTop = '10px';
      bar.appendChild(g.el('span', 'aqg-bar-title', 'Practice Challenges & Review'));
      var act = g.el('div', 'aqg-bar-actions');
      act.appendChild(g.btn('aqg-btn aqg-btn-teal', 'Starter Challenge', openStarterChallenge));
      act.appendChild(g.btn('aqg-btn', 'Daily Challenge', openDailyMarketChallenge));
      act.appendChild(g.btn('aqg-btn', 'Trade Review', openAITradeReview));
      act.appendChild(g.btn('aqg-btn aqg-btn-ghost', 'Share Scorecard', openScorecardModal));
      bar.appendChild(act);
      prof.parentNode.insertBefore(bar, prof.nextSibling);
    }
    placePracticeGrowth();
  }

  function boot() {
    mountPracticeGrowth();
    syncIncomingReferral();
    // Practice C re-renders #pcHub on trade/tab changes — keep #aqgSimGrowth cleanly attached
    if (window.MutationObserver) {
      var simView = document.getElementById('view-sim');
      if (simView) {
        new MutationObserver(function () {
          placePracticeGrowth();
          var _hubEl = document.getElementById('pcHub'); if ((_hubEl && _hubEl.getAttribute('data-growth-merged') !== '1' && !document.getElementById('aqgSimGrowth')) || (document.getElementById('pcEmptyBox') && !document.getElementById('aqgEmptyGrid'))) {
            mountPracticeGrowth();
          }
        }).observe(simView, { childList: true, subtree: true });
      }
    }
    document.addEventListener('aq:tabshow', function () { setTimeout(mountPracticeGrowth, 120); });
    if (practicePhone.addEventListener) practicePhone.addEventListener('change', placePracticeGrowth);
    else if (practicePhone.addListener) practicePhone.addListener(placePracticeGrowth);
    document.addEventListener('aq:open-daily-challenge', openDailyMarketChallenge);
    document.addEventListener('aq:deeplink', function (ev) {
      var p = (ev && ev.detail) || {};
      if (p.challenge === 'starter' || p._hash === 'starter-challenge') openStarterChallenge();
      if (p.challenge === 'daily' || p._hash === 'daily-challenge') openDailyMarketChallenge();
    });
    if (window.AQGrowth) {
      window.AQGrowth.openStarterChallenge = openStarterChallenge;
      window.AQGrowth.openDailyMarketChallenge = openDailyMarketChallenge;
      window.AQGrowth.openAITradeReview = openAITradeReview;
      window.AQGrowth.openScorecardModal = openScorecardModal;
      window.AQGrowth.starterStatus = starterStatus;
  try { window.dispatchEvent(new Event('aq:growthready')); } catch (_) {}
      window.AQGrowth.isGrowthBadgeEarned = isGrowthBadgeEarned;
    }
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
