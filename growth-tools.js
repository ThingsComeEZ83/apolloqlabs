/* ApolloQLabs Watchlist Event Planner & Shared Financial Video Fake News Checker */
(function () {
  'use strict';
  function G() { return window.AQGrowth; }

  function mkEl(tag, cls, txt) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (txt != null) n.textContent = txt;
    return n;
  }

  function mkBtn(cls, txt, onClick) {
    var b = mkEl('button', cls, txt);
    b.type = 'button';
    if (onClick) b.addEventListener('click', onClick);
    return b;
  }

  function fmtReadableDate(raw) {
    var g = G();
    if (g && typeof g.fmtShortDate === 'function') return g.fmtShortDate(raw);
    if (!raw) return '';
    var s = String(raw).slice(0, 10);
    var m = s.match(/^(\d{4})-(\d{2})-(\d{2})$/);
    if (!m) return String(raw);
    try {
      var d = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]), 12, 0, 0));
      return new Intl.DateTimeFormat('en-US', { timeZone: 'UTC', month: 'short', day: 'numeric' }).format(d);
    } catch (_) { return s; }
  }

  function isMeaningful(val) {
    if (val == null) return false;
    var s = String(val).trim();
    if (!s) return false;
    return !/^(n\/?a|none|null|undefined|-|—)$/i.test(s);
  }

  function localDateOffset(days) {
    var d = new Date();
    d.setDate(d.getDate() + (days || 0));
    var y = d.getFullYear();
    var m = String(d.getMonth() + 1).padStart(2, '0');
    var day = String(d.getDate()).padStart(2, '0');
    return y + '-' + m + '-' + day;
  }

  function getUserTickers(maxCount) {
    var seen = {}, out = [];
    function add(sym) {
      var s = String(sym || '').trim().toUpperCase().replace(/[^A-Z0-9.\-]/g, '');
      if (s && !seen[s] && out.length < maxCount) { seen[s] = 1; out.push(s); }
    }
    try {
      var sim = JSON.parse(localStorage.getItem('apolloqlabs.sim.v1') || 'null');
      if (sim && Array.isArray(sim.positions)) {
        sim.positions.forEach(function (p) { add(p && (p.ticker || p.sym || p.symbol)); });
      }
    } catch (_) {}
    try {
      var wls = JSON.parse(localStorage.getItem('apolloqlabs.charts.watchlists.v1') || 'null');
      var lists = Array.isArray(wls) ? wls : (wls && Array.isArray(wls.lists) ? wls.lists : []);
      lists.forEach(function (l) {
        var items = Array.isArray(l && l.symbols) ? l.symbols : (Array.isArray(l && l.items) ? l.items : []);
        items.forEach(function (x) { add(typeof x === 'string' ? x : (x && (x.sym || x.symbol || x.ticker))); });
      });
    } catch (_) {}
    return out;
  }

  /* ---------- Watchlist Event Planner (reads real site JSON schemas) ---------- */
  function openWatchlistEventPlanner() {
    var g = G(); if (!g) return;
    g.openModal('Watchlist Event Planner', function (body) {
      var pro = g.isPro();
      var pills = g.el('div', 'aqg-chips');
      pills.appendChild(g.el('span', 'aqg-pill ' + (pro ? 'aqg-pill-teal' : 'aqg-pill-muted'),
        pro ? 'FULL WATCHLIST + ICS EXPORT' : 'FREE: NEXT 7 DAYS · UP TO 2 TICKERS'));
      body.appendChild(pills);
      body.appendChild(g.el('p', 'aqg-card-sub', 'See which recorded earnings reports, ex-dividend dates, and major economic releases fall before your Practice option expires. Dates can change; missing data does not prove no event will occur.'));

      var ctrl = g.el('div', 'aqg-bar');
      var tInp = g.el('input', 'aqg-input');
      tInp.type = 'text';
      tInp.id = 'aqgEpWatchlist';
      tInp.setAttribute('aria-label', 'Watchlist (comma-separated)');
      tInp.setAttribute('autocomplete', 'off');
      tInp.setAttribute('spellcheck', 'false');
      tInp.style.flex = '1 1 180px';
      var userSyms = getUserTickers(pro ? 12 : 2);
      var defTickers = userSyms.length ? userSyms.join(', ') : (pro ? 'AAPL, MSFT, NVDA, RPM' : 'AAPL, RPM');
      tInp.value = defTickers;
      tInp.defaultValue = defTickers;
      tInp.placeholder = 'e.g. AAPL, MSFT, RPM';
      var expInp = g.el('input', 'aqg-input');
      expInp.type = 'date';
      expInp.style.flex = '0 1 160px';
      var defExp = localDateOffset(pro ? 30 : 7);
      expInp.value = defExp;
      ctrl.appendChild(tInp);
      ctrl.appendChild(expInp);
      var out = g.el('div', 'aqg-subcard');
      out.style.marginTop = '10px';
      var lastRows = [];

      function buildTimeline() {
        out.textContent = 'Loading upcoming events...';
        var rawSyms = String(tInp.value || '').toUpperCase().split(/[\s,]+/).filter(Boolean);
        var syms = pro ? rawSyms.slice(0, 12) : rawSyms.slice(0, 2);
        var today = g.ctToday();
        var maxDate = expInp.value || defExp;
        if (!pro) {
          var lim = localDateOffset(7);
          if (maxDate > lim) maxDate = lim;
        }
        Promise.all([
          g.fetchJson('earnings-calendar.json').catch(function () { return {}; }),
          g.fetchJson('dividends.json').catch(function () { return {}; }),
          g.fetchJson('calendar.json').catch(function () { return {}; })
        ]).then(function (arr) {
          var earn = arr[0] || {}, divs = arr[1] || {}, cal = arr[2] || {};
          var events = [];

          // Real earnings-calendar.json schema: { fetchedAt, rows: [{ d, s, n, t }] }
          (Array.isArray(earn.rows) ? earn.rows : []).forEach(function (e) {
            var s = String(e.s || '').toUpperCase();
            var d = String(e.d || '').slice(0, 10);
            if (s && syms.indexOf(s) >= 0 && d >= today && d <= maxDate) {
              events.push({ date: d, type: 'Earnings', ticker: s, label: s + ' (' + (e.n || s) + ') Earnings [' + String(e.t || 'TBA').toUpperCase() + ']', lesson: 'learn-risk' });
            }
          });

          // Real dividends.json schema: { built, s: { AAPL: { h: [[date, amt]], n?: [date, amt] } } }
          var divMap = divs.s || {};
          syms.forEach(function (s) {
            var rec = divMap[s];
            if (!rec) return;
            if (Array.isArray(rec.n) && rec.n[0]) {
              var nd = String(rec.n[0]).slice(0, 10);
              if (nd >= today && nd <= maxDate) {
                events.push({ date: nd, type: 'Ex-Dividend', ticker: s, label: s + ' Announced Ex-Dividend ($' + rec.n[1] + ')', lesson: 'learn-risk' });
              }
            }
          });

          // Real calendar.json schema: { built, events: [{ id, date, officialName, plainName }] }
          (Array.isArray(cal.events) ? cal.events : []).forEach(function (c) {
            var d = String(c.date || (c.id && c.id.slice(-10)) || '').slice(0, 10);
            if (/^\d{4}-\d{2}-\d{2}$/.test(d) && d >= today && d <= maxDate) {
              events.push({ date: d, type: 'Economic', ticker: 'MACRO', label: c.officialName || c.plainName || c.key || 'Economic Release', lesson: 'learn-risk' });
            }
          });

          events.sort(function (a, b) { return a.date.localeCompare(b.date); });
          lastRows = events;
          out.innerHTML = '';
          out.appendChild(g.el('h4', '', 'Recorded Events Before ' + fmtReadableDate(maxDate) + ' (' + events.length + ')'));

          var stampParts = [];
          if (earn.fetchedAt) stampParts.push('Earnings: ' + g.fmtCtStamp(earn.fetchedAt));
          if (divs.built) stampParts.push('Dividends: ' + fmtReadableDate(divs.built));
          if (cal.built) stampParts.push('Economic Calendar: ' + g.fmtCtStamp(cal.built));
          if (stampParts.length) {
            out.appendChild(g.el('div', 'aqg-note', 'Updated — ' + stampParts.join(' · ')));
          }

          if (!events.length) {
            out.appendChild(g.el('p', '', 'No recorded events found for ' + syms.join(', ') + ' between ' + fmtReadableDate(today) + ' and ' + fmtReadableDate(maxDate) + '. Coverage is limited to tickers in each feed; missing records do not guarantee no event will occur.'));
          } else {
            var ul = g.el('ul', 'aqg-list');
            events.forEach(function (ev) {
              var li = g.el('li');
              var left = g.el('div');
              left.appendChild(g.el('strong', '', fmtReadableDate(ev.date) + ' · ' + ev.label));
              li.appendChild(left);
              var right = g.el('div', 'aqg-bar-actions');
              right.appendChild(g.el('span', 'aqg-pill', ev.type));
              right.appendChild(g.btn('aqg-btn aqg-btn-ghost', 'Event Risk Lesson', function () {
                g.closeModal();
                g.openLearnLesson(ev.lesson);
              }));
              li.appendChild(right);
              ul.appendChild(li);
            });
            out.appendChild(ul);
          }
        });
      }

      ctrl.appendChild(g.btn('aqg-btn aqg-btn-teal', 'Build Timeline', buildTimeline));
      if (pro) {
        ctrl.appendChild(g.btn('aqg-btn', 'Export .ICS', function () {
          var lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//ApolloQLabs//Watchlist Event Planner//EN'];
          lastRows.forEach(function (ev, i) {
            var dt = ev.date.replace(/-/g, '');
            lines.push('BEGIN:VEVENT', 'UID:aq-' + dt + '-' + i + '@apolloqlabs', 'DTSTART;VALUE=DATE:' + dt, 'SUMMARY:' + ev.label, 'END:VEVENT');
          });
          lines.push('END:VCALENDAR');
          var blob = new Blob([lines.join('\r\n')], { type: 'text/calendar' });
          var a = document.createElement('a');
          a.href = URL.createObjectURL(blob);
          a.download = 'apolloqlabs-watchlist-events.ics';
          a.click();
        }));
      } else {
        ctrl.appendChild(g.btn('aqg-btn', 'Unlock Full Watchlist + ICS (Pro)', function () { g.closeModal(); g.openProPreview('Watchlist Event Planner Pro'); }));
      }
      body.appendChild(ctrl);
      body.appendChild(out);
      buildTimeline();
    });
  }

  /* ---------- Shared BS Checker UI (used by both the main-app modal and fact-check/index.html) ---------- */
  function verdictPillClass(v) {
    var s = String(v || '').toLowerCase();
    if (s.indexOf('false') >= 0 || s.indexOf('fiction') >= 0) return 'aqg-pill aqg-pill-red';
    if (s.indexOf('mislead') >= 0 || s.indexOf('mixed') >= 0) return 'aqg-pill aqg-pill-amber';
    if (s.indexOf('support') >= 0 || s === 'fact') return 'aqg-pill aqg-pill-teal';
    return 'aqg-pill aqg-pill-muted';
  }

  function resolveBsEndpoint() {
    if (window.AQ_BS_CHECKER_URL) return String(window.AQ_BS_CHECKER_URL).trim();
    var host = (window.location && window.location.hostname) || '';
    if (host === '127.0.0.1' || host === 'localhost') return '/api/check';
    return '';
  }

  function checkerEnabled() { return window.AQ_LIVE_FAKE_NEWS_CHECKER === true; }

  function mountBSCheckerUI(container, opts) {
    if (!container || !checkerEnabled()) return;
    opts = opts || {};
    var showWeeklyLink = opts.showWeeklyLink !== false;
    var weeklyHref = opts.weeklyHref || 'fact-check/index.html';
    var mode = 'url';

    container.innerHTML = '';
    container.appendChild(mkEl('p', 'aqg-card-sub', 'Paste a financial video link from YouTube, TikTok, Facebook, Instagram, X, or other video sites, upload a video/audio file, or paste a transcript. Claims are checked against ApolloQLabs market data, SEC filings, and retrieved primary sources.'));

    var tabs = mkEl('div', 'aqg-tabs');
    tabs.setAttribute('role', 'tablist');
    var tUrl = mkBtn('aqg-tab active', 'Video Link');
    var tFile = mkBtn('aqg-tab', 'Upload Video / Audio');
    var tText = mkBtn('aqg-tab', 'Paste Transcript / Claim');
    tUrl.setAttribute('data-bs-mode', 'url');
    tFile.setAttribute('data-bs-mode', 'file');
    tText.setAttribute('data-bs-mode', 'text');
    tabs.appendChild(tUrl); tabs.appendChild(tFile); tabs.appendChild(tText);
    container.appendChild(tabs);

    var urlInp = mkEl('input', 'aqg-input');
    urlInp.type = 'url';
    urlInp.setAttribute('data-bs-input', 'url');
    urlInp.placeholder = 'YouTube, TikTok, Facebook, Instagram, X, or direct video link...';

    var fileInp = mkEl('input', 'aqg-input');
    fileInp.type = 'file';
    fileInp.accept = 'video/*,audio/*';
    fileInp.setAttribute('data-bs-input', 'file');
    fileInp.style.display = 'none';

    var textInp = mkEl('textarea', 'aqg-ta');
    textInp.setAttribute('data-bs-input', 'text');
    textInp.placeholder = 'Paste the video transcript or financial claim to check...';
    textInp.style.display = 'none';

    container.appendChild(urlInp);
    container.appendChild(fileInp);
    container.appendChild(textInp);

    function setMode(m) {
      mode = m;
      tUrl.classList.toggle('active', m === 'url');
      tFile.classList.toggle('active', m === 'file');
      tText.classList.toggle('active', m === 'text');
      urlInp.style.display = m === 'url' ? '' : 'none';
      fileInp.style.display = m === 'file' ? '' : 'none';
      textInp.style.display = m === 'text' ? '' : 'none';
    }
    tUrl.addEventListener('click', function () { setMode('url'); });
    tFile.addEventListener('click', function () { setMode('file'); });
    tText.addEventListener('click', function () { setMode('text'); });

    var status = mkEl('div', 'aqg-note', '');
    status.setAttribute('data-bs-status', '1');
    var fallbackWrap = mkEl('div', 'aqg-bar-actions');
    fallbackWrap.style.marginTop = '6px';
    var out = mkEl('div', '');
    out.setAttribute('data-bs-result', '1');
    out.style.marginTop = '10px';

    function renderResult(data) {
      out.innerHTML = '';
      var card = mkEl('div', 'aqg-subcard');
      var head = mkEl('div', 'aqg-card-head aqg-claim-head');
      head.appendChild(mkEl('span', verdictPillClass(data.overallVerdict), 'VERDICT: ' + String(data.overallVerdict || 'Unverified').toUpperCase()));
      if (data.source && isMeaningful(data.source.title)) {
        head.appendChild(mkEl('strong', '', data.source.title));
      }
      card.appendChild(head);

      // Explicitly surface whether real captions/audio were retrieved or only the description was used
      if (data.source) {
        if (data.source.usedDescriptionOnly) {
          card.appendChild(mkEl('div', 'aqg-warn-banner', 'Note: Video captions were unavailable, so this check used the video title and description only. For a full spoken-audio check, upload the video or audio clip.'));
        } else if (data.source.captionsRetrieved && data.source.method && data.source.method !== 'pasted-text') {
          var methodLabel = (data.source.method.indexOf('whisper') >= 0 || data.source.method.indexOf('audio') >= 0)
            ? 'Audio transcribed'
            : 'Full video captions retrieved (' + (data.source.platform || 'Video') + ')';
          card.appendChild(mkEl('span', 'aqg-pill aqg-pill-teal', methodLabel));
        }
      }

      if (isMeaningful(data.overallSummary)) {
        card.appendChild(mkEl('p', '', data.overallSummary));
      }

      (data.claims || []).forEach(function (c) {
        var cc = mkEl('div', 'aqg-subcard');
        cc.style.marginTop = '8px';
        var ch = mkEl('div', 'aqg-card-head aqg-claim-head');
        ch.appendChild(mkEl('span', verdictPillClass(c.verdict), c.verdict || 'Unverified'));
        if (isMeaningful(c.claim)) ch.appendChild(mkEl('strong', '', c.claim));
        cc.appendChild(ch);
        if (isMeaningful(c.whatIsRight)) cc.appendChild(mkEl('p', '', 'What is right: ' + c.whatIsRight));
        if (isMeaningful(c.whatIsMissingOrWrong)) cc.appendChild(mkEl('p', '', 'What is missing or wrong: ' + c.whatIsMissingOrWrong));
        if (isMeaningful(c.mathCheck)) cc.appendChild(mkEl('p', '', c.mathCheck));
        if (c.sources && c.sources.length) {
          var ul = mkEl('ul', 'aqg-list');
          c.sources.forEach(function (s) {
            if (!s || !s.url) return;
            var li = mkEl('li');
            var a = mkEl('a', 'aqg-btn aqg-btn-ghost', s.title || s.url);
            a.href = s.url; a.target = '_blank'; a.rel = 'noopener';
            li.appendChild(a);
            ul.appendChild(li);
          });
          if (ul.children.length) cc.appendChild(ul);
        } else {
          cc.appendChild(mkEl('div', 'aqg-note', 'No retrieved primary source verified this claim — marked Unverified.'));
        }
        card.appendChild(cc);
      });
      card.appendChild(mkEl('div', 'aqg-note', data.disclaimer || 'Educational information only, not financial advice.'));
      out.appendChild(card);
    }

    function runCheck() {
      if (!checkerEnabled()) return;
      fallbackWrap.innerHTML = '';
      var ep = resolveBsEndpoint();
      if (!ep) {
        status.textContent = 'Live Fake News Checker is currently unavailable. Browse our Weekly Fact-Checks below.';
        return;
      }
      var reqOpts = { method: 'POST' };
      if (mode === 'file') {
        var f = fileInp.files && fileInp.files[0];
        if (!f) { status.textContent = 'Select a video or audio file first.'; return; }
        var fd = new FormData();
        fd.append('file', f);
        reqOpts.body = fd;
      } else if (mode === 'url') {
        var u = (urlInp.value || '').trim();
        if (!u) { status.textContent = 'Enter a video link first.'; return; }
        reqOpts.headers = { 'Content-Type': 'application/json' };
        reqOpts.body = JSON.stringify({ url: u });
      } else {
        var tx = (textInp.value || '').trim();
        if (!tx) { status.textContent = 'Paste a transcript or financial claim first.'; return; }
        reqOpts.headers = { 'Content-Type': 'application/json' };
        reqOpts.body = JSON.stringify({ text: tx });
      }
      status.textContent = 'Fetching captions or transcribing audio and verifying claims against primary sources...';
      out.innerHTML = '';
      fetch(ep, reqOpts).then(function (r) {
        return r.json().then(function (j) { return { ok: r.ok, j: j }; });
      }).then(function (res) {
        if (!res.ok || !res.j.ok) {
          status.textContent = (res.j && res.j.error) ? res.j.error : 'Fake News Checker could not verify this input.';
          if (res.j && res.j.uploadFallback) {
            fallbackWrap.appendChild(mkBtn('aqg-btn aqg-btn-teal', 'Switch to Upload Video / Audio', function () {
              setMode('file');
              fallbackWrap.innerHTML = '';
              status.textContent = 'Select your saved or screen-recorded video/audio file and click Check Fact or Fiction.';
            }));
          }
          return;
        }
        status.textContent = '';
        renderResult(res.j);
      }).catch(function () {
        status.textContent = 'Live Fake News Checker is currently unavailable. Browse our Weekly Fact-Checks below.';
      });
    }

    var act = mkEl('div', 'aqg-bar-actions');
    act.style.marginTop = '10px';
    var runBtn = mkBtn('aqg-btn aqg-btn-teal', 'Check Fact or Fiction', runCheck);
    runBtn.setAttribute('data-bs-run', '1');
    act.appendChild(runBtn);
    if (showWeeklyLink) {
      var fc = mkEl('a', 'aqg-btn aqg-btn-ghost', 'Read Weekly Fact-Checks');
      fc.href = weeklyHref;
      act.appendChild(fc);
    }

    container.appendChild(act);
    container.appendChild(status);
    container.appendChild(fallbackWrap);
    container.appendChild(out);
  }

  function openBSChecker() {
    if (!checkerEnabled()) return;
    var g = G(); if (!g) return;
    g.openModal('Fake News Checker', function (body) {
      mountBSCheckerUI(body, { showWeeklyLink: true, weeklyHref: 'fact-check/index.html' });
    });
  }

  /* Mount BS Checker link cleanly in Watch (below .wt-head) */
  function wireWatchEntry() {
    var g = G(); if (!g) return;
    var wv = g.$('view-watch');
    if (!checkerEnabled()) return;
    if (wv && !g.$('aqgWatchBsBar')) {
      var wb = g.el('div', 'aqg-bar');
      wb.id = 'aqgWatchBsBar';
      var wa = g.el('div', 'aqg-bar-actions');
      if (checkerEnabled()) {
        wb.appendChild(g.el('span', 'aqg-bar-title', 'Fake News Checker'));
        wb.appendChild(g.el('span', 'aqg-bar-copy', 'Load any financial video URL or clip to verify claims against real market data and primary sources.'));
        wa.appendChild(g.btn('aqg-btn aqg-btn-teal', 'Open Fake News Checker', openBSChecker));
      } else {
        wb.setAttribute('data-weekly-only', '1');
      }
      var wfc = g.el('a', 'aqg-btn aqg-btn-ghost', 'Weekly Fact-Checks');
      wfc.href = 'fact-check/index.html';
      wa.appendChild(wfc);
      wb.appendChild(wa);
      var head = wv.querySelector('.wt-head');
      if (head && head.parentNode === wv) wv.insertBefore(wb, head.nextSibling);
      else wv.insertBefore(wb, wv.firstChild);
    }
  }

  window.AQBSChecker = {
    enabled: checkerEnabled,
    mount: mountBSCheckerUI,
    resolveEndpoint: resolveBsEndpoint
  };

  function boot() {
    setTimeout(wireWatchEntry, 150);
    document.addEventListener('aq:tabshow', function () { setTimeout(wireWatchEntry, 150); });
    document.addEventListener('aq:deeplink', function (ev) {
      var p = (ev && ev.detail) || {};
      if (checkerEnabled() && (p.factcheck || p._hash === 'factcheck' || p._hash === 'bs-checker')) openBSChecker();
      if (p.tool === 'event-planner') openWatchlistEventPlanner();
    });
    if (window.AQGrowth) {
      window.AQGrowth.openWatchlistEventPlanner = openWatchlistEventPlanner;
      window.AQGrowth.openBSChecker = openBSChecker;
      window.AQGrowth.mountBSCheckerUI = mountBSCheckerUI;
    }
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
