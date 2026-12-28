/* ApolloQLabs Growth Tools — Shared Options BS Checker (modal + standalone page),
   Watchlist Event Planner, Learn Hub Tool Links, and Practice Trade Review. */
(function () {
  'use strict';

  function G() { return window.AQGrowth; }

  var BS_BACKEND_DEFAULT = '';

  function bsBackendUrl() {
    try {
      var u = localStorage.getItem('apolloqlabs.bsBackend.v1') || BS_BACKEND_DEFAULT;
      return String(u || '').replace(/\/+$/, '');
    } catch (_) { return BS_BACKEND_DEFAULT; }
  }

  function fmtReadableDate(raw, includeYear) {
    if (!raw) return '—';
    var s = String(raw).slice(0, 10);
    var m = s.match(/^(\d{4})-(\d{2})-(\d{2})$/);
    if (!m) return String(raw);
    try {
      var d = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]), 12, 0, 0));
      var opts = { timeZone: 'UTC', month: 'short', day: 'numeric' };
      if (includeYear) opts.year = 'numeric';
      return new Intl.DateTimeFormat('en-US', opts).format(d);
    } catch (_) { return s; }
  }

  function isMeaningful(val) {
    if (val == null) return false;
    var s = String(val).trim();
    if (!s) return false;
    var low = s.toLowerCase();
    return low !== 'n/a' && low !== 'na' && low !== 'none' && low !== 'null' && low !== '—' && low !== '-';
  }

  function renderBsResult(target, data) {
    var g = G();
    target.innerHTML = '';
    if (!data) return;

    var head = g.el('div', 'aqg-bs-res-head');
    if (data.overallScore != null) { head.appendChild(g.el('div', 'aqg-bs-score', String(data.overallScore) + '/100')); }
    var meta = g.el('div', 'aqg-bs-res-meta');
    meta.appendChild(g.el('h4', '', data.verdict || 'Fact-Check Result'));
    if (isMeaningful(data.summary)) meta.appendChild(g.el('p', '', data.summary));
    if (data.mediaTitle || data.platform) {
      meta.appendChild(g.el('p', 'aqg-muted', [data.platform, data.mediaTitle, data.transcriptMethod].filter(Boolean).join(' · ')));
    }
    head.appendChild(meta);
    target.appendChild(head);

    var claims = Array.isArray(data.claims) ? data.claims : [];
    if (!claims.length && data.claim) {
      claims = [{
        claim: data.claim,
        rating: data.verdict || 'Reviewed',
        whatIsRight: Array.isArray(data.whatIsRight) ? data.whatIsRight.join(' ') : data.whatIsRight,
        whatIsMissingOrWrong: Array.isArray(data.whatIsMissingOrWrong) ? data.whatIsMissingOrWrong.join(' ') : data.whatIsMissingOrWrong,
        sources: Array.isArray(data.sources) ? data.sources.map(function (s) { return { label: s.title || s.label || s.url, url: s.url }; }) : []
      }];
    }
    claims.forEach(function (c) {
      var card = g.el('div', 'aqg-bs-claim');
      var top = g.el('div', 'aqg-bs-claim-top');
      top.appendChild(g.el('strong', '', c.claim || 'Claim'));
      var rCls = /true|accurate/i.test(c.rating || '') ? 'is-good' : /mislead|partial|missing/i.test(c.rating || '') ? 'is-warn' : 'is-bad';
      top.appendChild(g.el('span', 'aqg-bs-badge ' + rCls, c.rating || 'Reviewed'));
      card.appendChild(top);
      if (isMeaningful(c.whatIsRight)) card.appendChild(g.el('p', '', 'What’s right: ' + c.whatIsRight));
      if (isMeaningful(c.whatIsMissingOrWrong)) card.appendChild(g.el('p', '', 'What’s missing or wrong: ' + c.whatIsMissingOrWrong));
      if (isMeaningful(c.mathCheck)) card.appendChild(g.el('p', 'aqg-muted', c.mathCheck));
      if (isMeaningful(c.saferAlternative)) card.appendChild(g.el('p', 'aqg-teal', 'Safer alternative: ' + c.saferAlternative));
      var srcs = Array.isArray(c.sources) ? c.sources : [];
      if (srcs.length) {
        var sWrap = g.el('div', 'aqg-bs-sources');
        sWrap.appendChild(g.el('span', 'aqg-muted', 'Sources: '));
        srcs.forEach(function (s, idx) {
          if (idx > 0) sWrap.appendChild(document.createTextNode(' · '));
          if (s && s.url && /^https?:\/\//i.test(s.url)) {
            var a = g.el('a', 'aqg-link', s.label || s.url);
            a.href = s.url;
            a.target = '_blank';
            a.rel = 'noopener noreferrer';
            sWrap.appendChild(a);
          } else if (s && s.label) {
            sWrap.appendChild(g.el('span', '', s.label));
          }
        });
        card.appendChild(sWrap);
      }
      target.appendChild(card);
    });

    if (data.practiceLink && data.practiceLink.ticker) {
      var cta = g.el('div', 'aqg-bs-cta');
      var onStandalone = /\/fact-check\//i.test(window.location.pathname || '');
      if (onStandalone) {
        var link = g.el('a', 'aqg-btn aqg-btn-teal', 'Test ' + data.practiceLink.ticker + ' in Free Practice');
        link.href = '../?tab=sim&ticker=' + encodeURIComponent(data.practiceLink.ticker) + (data.practiceLink.strategy ? '&strategy=' + encodeURIComponent(data.practiceLink.strategy) : '');
        cta.appendChild(link);
      } else {
        cta.appendChild(g.btn('aqg-btn aqg-btn-teal', 'Test ' + data.practiceLink.ticker + ' in Free Practice', function () {
          g.closeModal();
          g.openSimWithPrefill(data.practiceLink.ticker, data.practiceLink.strategy || '', '');
        }));
      }
      target.appendChild(cta);
    }
    target.appendChild(g.el('p', 'aqg-muted', 'Educational fact-check only — not investment advice.'));
  }

  /* Shared BS Checker UI mounted identically in both the in-app modal AND /fact-check/index.html */
  function mountBsChecker(body, opts) {
    opts = opts || {};
    var g = G();
    var basePath = opts.basePath || '';
    body.appendChild(g.el('p', 'aqg-card-sub', 'Paste a YouTube, TikTok, Instagram, Facebook, or X video link — or paste an options pitch or transcript — to check claims against primary options education sources and market data.'));

    var form = g.el('div', 'aqg-bs-form');
    var urlInp = document.createElement('input');
    urlInp.type = 'url';
    urlInp.className = 'aqg-input';
    urlInp.placeholder = 'Video URL (YouTube, TikTok, Instagram, Facebook, or X)';
    urlInp.setAttribute('aria-label', 'Video URL');

    var txtInp = document.createElement('textarea');
    txtInp.className = 'aqg-textarea';
    txtInp.rows = 3;
    txtInp.placeholder = 'Or paste the options claim, post text, or transcript here...';
    txtInp.setAttribute('aria-label', 'Claim or transcript text');

    var status = g.el('p', 'aqg-muted', '');
    var out = g.el('div', 'aqg-bs-out');

    var row = g.el('div', 'aqg-row');
    var runBtn = g.btn('aqg-btn aqg-btn-teal', 'Check Claims', function () {
      var u = urlInp.value.trim();
      var t = txtInp.value.trim();
      if (!u && !t) { status.textContent = 'Paste a video URL or options claim first.'; return; }
      var ep = bsBackendUrl();
      if (!ep) {
        status.textContent = 'Live link analysis is offline in this local preview. Browse the published fact-checks below or paste a claim when the live endpoint is connected.';
        return;
      }
      runBtn.disabled = true;
      status.textContent = 'Checking claims against primary options sources...';
      out.innerHTML = '';
      fetch(ep + '/api/bs-check', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url: u, text: t })
      }).then(function (r) {
        return r.json().then(function (j) { return { ok: r.ok, status: r.status, body: j }; });
      }).then(function (res) {
        runBtn.disabled = false;
        if (!res.ok) {
          status.textContent = (res.body && res.body.error) || ('Request failed (HTTP ' + res.status + ').');
          return;
        }
        status.textContent = '';
        renderBsResult(out, res.body);
      }).catch(function () {
        runBtn.disabled = false;
        status.textContent = 'Could not reach the fact-check service right now. Please try again shortly.';
      });
    });
    row.appendChild(runBtn);

    if (!opts.hideStandaloneLink) {
      var pageLink = g.el('a', 'aqg-btn aqg-btn-ghost', 'Open Standalone Page');
      pageLink.href = basePath + 'fact-check/index.html';
      row.appendChild(pageLink);
    }

    form.appendChild(urlInp);
    form.appendChild(txtInp);
    form.appendChild(row);
    form.appendChild(status);
    body.appendChild(form);
    body.appendChild(out);

    var sampleWrap = g.el('div', 'aqg-subcard');
    sampleWrap.style.marginTop = '12px';
    sampleWrap.appendChild(g.el('h4', '', 'Published Fact-Checks'));
    var sampleList = g.el('div', 'aqg-bs-samples');
    sampleWrap.appendChild(sampleList);
    body.appendChild(sampleWrap);

    g.fetchJson(basePath + 'content/fact-checks.json').then(function (d) {
      var items = Array.isArray(d) ? d : ((d && (Array.isArray(d.samples) ? d.samples : Array.isArray(d.items) ? d.items : Array.isArray(d.checks) ? d.checks : [])) || []);
      items.forEach(function (s) {
        sampleList.appendChild(g.btn('aqg-chip', (s.title || s.claim || s.mediaTitle || 'Fact-Check') + (s.overallScore != null ? ' (' + s.overallScore + '/100)' : ''), function () {
          status.textContent = '';
          renderBsResult(out, s);
        }));
      });
      if (opts.autoShowFirst && items.length) {
        renderBsResult(out, items[0]);
      }
    }).catch(function () {
      sampleList.appendChild(g.el('span', 'aqg-muted', 'Published fact-checks are unavailable right now.'));
    });
  }

  function openBsChecker() {
    G().openModal('Options BS Checker', function (body) {
      mountBsChecker(body, { basePath: '', hideStandaloneLink: false, autoShowFirst: false });
    });
  }

  /* ---------- Watchlist Event Planner (clean, no internal pill, readable dates) ---------- */
  function openEventPlanner() {
    var g = G();
    g.openModal('Watchlist Event Planner', function (body) {
      var head = g.el('div', 'aqg-card-head');
      head.appendChild(g.el('p', 'aqg-card-sub', 'See upcoming earnings, expected moves, and macro events for your tickers in one place.'));
      body.appendChild(head);

      var ctrl = g.el('div', 'aqg-row');
      var inp = document.createElement('input');
      inp.className = 'aqg-input';
      inp.placeholder = 'Enter tickers (e.g. AAPL, NVDA, SPY, TSLA)';
      var saved = '';
      try {
        var wl = JSON.parse(localStorage.getItem('apolloqlabs.watchlist.v1') || '[]');
        if (Array.isArray(wl) && wl.length) saved = wl.slice(0, 8).join(', ');
      } catch (_) {}
      inp.value = saved || 'SPY, AAPL, NVDA, MSFT, TSLA';
      var out = g.el('div', 'aqg-ep-out');

      function renderEvents() {
        var tickers = inp.value.toUpperCase().split(/[^A-Z0-9.]+/).filter(Boolean);
        if (!tickers.length) { out.innerHTML = '<p class="aqg-muted">Enter at least one ticker.</p>'; return; }
        out.innerHTML = '<p class="aqg-muted">Loading live earnings, expected moves, and macro calendar...</p>';
        Promise.all([
          g.fetchJson('earnings-calendar.json').catch(function () { return null; }),
          g.fetchJson('expected-moves.json').catch(function () { return null; }),
          g.fetchJson('calendar.json').catch(function () { return null; }),
          g.fetchJson('dividends.json').catch(function () { return null; })
        ]).then(function (arr) {
          var earn = arr[0], em = arr[1], cal = arr[2], div = arr[3];
          out.innerHTML = '';

          var tbl = document.createElement('table');
          tbl.className = 'aqg-tbl';
          tbl.innerHTML = '<thead><tr><th>Ticker</th><th>Next Earnings</th><th>Expected Move</th><th>Dividend</th><th>Action</th></tr></thead><tbody></tbody>';
          var tb = tbl.querySelector('tbody');

          var earnList = (earn && (earn.rows || earn.upcoming || earn.events || earn.items || earn.earnings)) || [];
          var emMap = {};
          var emList = (em && (em.rows || em.tickers || em.items)) || [];
          if (Array.isArray(emList)) emList.forEach(function (x) { var k = x && (x.symbol || x.ticker || x.s); if (k) emMap[String(k).toUpperCase()] = x; });
          else if (em && typeof em === 'object') Object.keys(em).forEach(function (k) { if (em[k] && typeof em[k] === 'object') emMap[k.toUpperCase()] = em[k]; });
          var divList = (div && (div.rows || div.upcoming || div.events || div.items)) || [];

          tickers.forEach(function (tk) {
            var eRow = Array.isArray(earnList) ? earnList.find(function (x) { return String(x.symbol || x.ticker || x.s || '').toUpperCase() === tk; }) : null;
            var emRow = emMap[tk] || null;
            var dRow = Array.isArray(divList) ? divList.find(function (x) { return String(x.symbol || x.ticker || x.s || '').toUpperCase() === tk; }) : null;

            var tr = document.createElement('tr');
            var td1 = g.el('td', '', tk); td1.style.fontWeight = '700';
            var td2 = g.el('td', '', eRow ? (fmtReadableDate(eRow.date || eRow.reportDate || eRow.d, true) + (eRow.when || eRow.t ? ' (' + (eRow.when || eRow.t) + ')' : '')) : 'None scheduled');
            var emTxt = '—';
            if (emRow) {
              var pct = emRow.pct != null ? emRow.pct : emRow.expectedMovePct;
              var dol = emRow.move != null ? emRow.move : emRow.expectedMove;
              emTxt = (pct != null ? '±' + Number(pct).toFixed(1) + '%' : '') + (dol != null ? ' ($' + Number(dol).toFixed(2) + ')' : '');
            }
            var td3 = g.el('td', '', emTxt || '—');
            var dArr = div && div.s && div.s[tk] && Array.isArray(div.s[tk].n) ? div.s[tk].n : null;
            var dTxt = dArr && dArr[0] ? (fmtReadableDate(dArr[0], true) + (dArr[1] != null ? ' · $' + Number(dArr[1]).toFixed(2) : '')) : (dRow ? (fmtReadableDate(dRow.exDate || dRow.date || dRow.d, true) + (dRow.amount || dRow.amt ? ' · $' + (dRow.amount || dRow.amt) : '')) : '—');
            var td4 = g.el('td', '', dTxt);
            var td5 = document.createElement('td');
            td5.appendChild(g.btn('aqg-btn aqg-btn-xs', 'Practice', function () {
              g.closeModal();
              g.openSimWithPrefill(tk, 'long_call', '');
            }));
            tr.appendChild(td1); tr.appendChild(td2); tr.appendChild(td3); tr.appendChild(td4); tr.appendChild(td5);
            tb.appendChild(tr);
          });
          out.appendChild(tbl);

          var macro = (cal && (cal.events || cal.upcoming || cal.items)) || [];
          if (Array.isArray(macro) && macro.length) {
            var mBox = g.el('div', 'aqg-subcard');
            mBox.style.marginTop = '10px';
            mBox.appendChild(g.el('h4', '', 'Upcoming Macro Events'));
            var ul = g.el('ul', 'aqg-list');
            macro.slice(0, 6).forEach(function (ev) {
              var dt = fmtReadableDate(ev.date || ev.day || ev.d, true);
              var nm = ev.officialName || ev.plainName || ev.title || ev.name || ev.event || ev.key || 'Market Event';
              ul.appendChild(g.el('li', '', (dt !== '—' ? dt + ' — ' : '') + nm));
            });
            mBox.appendChild(ul);
            out.appendChild(mBox);
          }
        });
      }

      ctrl.appendChild(inp);
      ctrl.appendChild(g.btn('aqg-btn aqg-btn-teal', 'Scan Events', renderEvents));
      body.appendChild(ctrl);
      body.appendChild(out);
      renderEvents();
    });
  }

  /* ---------- Learn Hub Tool Strip ---------- */
  function mountLearnGrowth() {
    var lv = document.getElementById('view-learn');
    if (!lv || document.getElementById('aqgLearnGrowth')) return;
    var g = G();
    var bar = g.el('div', 'aqg-learn-strip');
    bar.id = 'aqgLearnGrowth';
    bar.appendChild(g.el('span', 'aqg-bar-title', 'Learning Tools'));
    var act = g.el('div', 'aqg-bar-actions');
    act.appendChild(g.btn('aqg-btn aqg-btn-teal', 'BS Checker', openBsChecker));
    act.appendChild(g.btn('aqg-btn', 'Event Planner', openEventPlanner));
    act.appendChild(g.btn('aqg-btn', 'Beginner Guide', function () {
      document.dispatchEvent(new CustomEvent('aq:open-guide'));
    }));
    act.appendChild(g.btn('aqg-btn', 'Starter Challenge', function () {
      document.dispatchEvent(new CustomEvent('aq:open-starter-challenge'));
    }));
    bar.appendChild(act);
    lv.insertBefore(bar, lv.firstChild);
  }

  /* ---------- Practice Trade Review ---------- */
  function strategyLabel(raw) {
    if (!raw) return 'Options Trade';
    var map = {
      long_call: 'Long Call', long_put: 'Long Put', covered_call: 'Covered Call',
      cash_secured_put: 'Cash-Secured Put', bull_call_spread: 'Bull Call Spread',
      bear_put_spread: 'Bear Put Spread', bull_put_spread: 'Bull Put Spread',
      bear_call_spread: 'Bear Call Spread', iron_condor: 'Iron Condor',
      straddle: 'Long Straddle', strangle: 'Long Strangle', calendar: 'Calendar Spread',
      csp: 'Cash-Secured Put', cc: 'Covered Call', pcs: 'Bull Put Spread', ccs: 'Bear Call Spread'
    };
    var k = String(raw).toLowerCase().trim();
    if (map[k]) return map[k];
    return k.replace(/_/g, ' ').replace(/\b\w/g, function (c) { return c.toUpperCase(); });
  }

  function openTradeReview() {
    var g = G();
    g.openModal('Practice Trade Review', function (body) {
      var closed = [];
      try {
        var acct = window.AQSim && typeof window.AQSim.get === 'function' ? window.AQSim.get() : null;
        if (acct && Array.isArray(acct.closed)) closed = acct.closed;
        else if (acct && Array.isArray(acct.history)) closed = acct.history;
      } catch (_) {}
      if (!closed.length) {
        body.appendChild(g.el('p', 'aqg-card-sub', 'Close your first practice trade to unlock an instant review of your entry, risk sizing, strategy fit, and next Learn lesson.'));
        body.appendChild(g.btn('aqg-btn aqg-btn-teal', 'Open Starter Challenge', function () {
          g.closeModal();
          document.dispatchEvent(new CustomEvent('aq:open-starter-challenge'));
        }));
        return;
      }
      var last = closed[closed.length - 1];
      var pl = Number(last.pl != null ? last.pl : (last.realized != null ? last.realized : 0));
      var strat = strategyLabel(last.strategy || last.preset || last.type);
      body.appendChild(g.el('p', 'aqg-card-sub', (last.ticker || 'SPY') + ' · ' + strat + ' · Realized P/L: ' + (pl >= 0 ? '+$' : '-$') + Math.abs(pl).toFixed(2)));
      var ul = g.el('ul', 'aqg-list');
      ul.appendChild(g.el('li', '', pl >= 0 ? 'Outcome: Profitable close — check whether gains came from directional move, IV crush, or time decay.' : 'Outcome: Closed at a loss — check whether max loss stayed within your 1–2% practice sizing rule.'));
      ul.appendChild(g.el('li', '', 'Strategy fit: Compare how ' + strat + ' behaved against your thesis and days to expiration.'));
      ul.appendChild(g.el('li', '', 'Next step: Review Probability of Profit and exit rules in the Learn Hub before opening your next paper trade.'));
      body.appendChild(ul);
      body.appendChild(g.btn('aqg-btn aqg-btn-teal', 'Review Exit Rules Lesson', function () {
        g.closeModal();
        g.openLearnLesson('learn-basics');
      }));
    });
  }

  function boot() {
    mountLearnGrowth();
    document.addEventListener('aq:tabshow', function (ev) {
      var tab = ev && ev.detail && (ev.detail.tab || ev.detail);
      if (tab === 'learn') mountLearnGrowth();
    });
    document.addEventListener('aq:deeplink', function (ev) {
      var p = (ev && ev.detail) || {};
      if (p.factcheck || p._hash === 'factcheck' || p._hash === 'bs-checker') openBsChecker();
      else if (p.tool === 'events') openEventPlanner();
    });
    document.addEventListener('aq:open-bs-checker', openBsChecker);
    document.addEventListener('aq:open-event-planner', openEventPlanner);
    document.addEventListener('aq:open-trade-review', openTradeReview);
  }

  window.AQGrowthBS = { mount: mountBsChecker, renderResult: renderBsResult };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();