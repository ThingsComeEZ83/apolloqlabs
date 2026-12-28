/* ApolloQLabs Watchlist Event Planner (Original Research Tool) & BS Checker Client (Learn + Watch) */
(function () {
  'use strict';
  function G() { return window.AQGrowth; }

  /* ---------- Watchlist Event Planner (reads real site JSON schemas) ---------- */
  function openWatchlistEventPlanner() {
    var g = G(); if (!g) return;
    g.openModal('Watchlist Event Planner', function (body) {
      var pro = g.isPro();
      var pills = g.el('div', 'aqg-chips');
      pills.appendChild(g.el('span', 'aqg-pill', 'ORIGINAL APOLLOQLABS TOOL'));
      pills.appendChild(g.el('span', 'aqg-pill ' + (pro ? 'aqg-pill-teal' : 'aqg-pill-muted'),
        pro ? 'FULL WATCHLIST + ICS EXPORT' : 'FREE: NEXT 7 DAYS · UP TO 2 TICKERS'));
      body.appendChild(pills);
      body.appendChild(g.el('p', 'aqg-card-sub', 'See which recorded earnings reports, ex-dividend dates, and major economic releases fall before your Practice option expires. Dates can change; missing data does not prove no event will occur.'));

      var ctrl = g.el('div', 'aqg-bar');
      var tInp = g.el('input', 'aqg-input');
      tInp.style.flex = '1 1 180px';
      tInp.value = pro ? 'AAPL, MSFT, NVDA, RPM' : 'AAPL, RPM';
      tInp.placeholder = 'Tickers (e.g. AAPL, MSFT, RPM)';
      var expInp = g.el('input', 'aqg-input');
      expInp.type = 'date';
      expInp.style.flex = '0 1 160px';
      var defExp = new Date(Date.now() + (pro ? 30 : 7) * 86400000).toISOString().slice(0, 10);
      expInp.value = defExp;
      ctrl.appendChild(tInp);
      ctrl.appendChild(expInp);
      var out = g.el('div', 'aqg-subcard');
      out.style.marginTop = '10px';
      var lastRows = [];

      function buildTimeline() {
        out.textContent = 'Loading earnings-calendar.json, dividends.json, and calendar.json...';
        var rawSyms = String(tInp.value || '').toUpperCase().split(/[\s,]+/).filter(Boolean);
        var syms = pro ? rawSyms.slice(0, 12) : rawSyms.slice(0, 2);
        var today = g.ctToday();
        var maxDate = expInp.value || defExp;
        if (!pro) {
          var lim = new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10);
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
          out.appendChild(g.el('h4', '', 'Recorded Events Before ' + maxDate + ' (' + events.length + ')'));
          out.appendChild(g.el('div', 'aqg-note',
            'Data stamps — Earnings: ' + (earn.fetchedAt ? g.fmtCtStamp(earn.fetchedAt) : 'N/A') +
            ' · Dividends: ' + (divs.built || 'N/A') +
            ' · Economic Calendar: ' + (cal.built ? g.fmtCtStamp(cal.built) : 'N/A')));

          if (!events.length) {
            out.appendChild(g.el('p', '', 'No recorded events found for ' + syms.join(', ') + ' between ' + today + ' and ' + maxDate + '. Coverage is limited to tickers in each feed; missing records do not guarantee no event will occur.'));
          } else {
            var ul = g.el('ul', 'aqg-list');
            events.forEach(function (ev) {
              var li = g.el('li');
              var left = g.el('div');
              left.appendChild(g.el('strong', '', ev.date + ' · ' + ev.label));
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

  /* ---------- Real BS Checker Client (URL, Video/Audio File Upload, Transcript -> Real Free Backend) ---------- */
  function verdictPillClass(v) {
    var s = String(v || '').toLowerCase();
    if (s.indexOf('false') >= 0 || s.indexOf('fiction') >= 0) return 'aqg-pill aqg-pill-red';
    if (s.indexOf('mislead') >= 0 || s.indexOf('mixed') >= 0) return 'aqg-pill aqg-pill-amber';
    if (s.indexOf('support') >= 0 || s === 'fact') return 'aqg-pill aqg-pill-teal';
    return 'aqg-pill aqg-pill-muted';
  }

  function openBSChecker() {
    var g = G(); if (!g) return;
    var mode = 'url';
    g.openModal('Financial Video BS Checker — Fact or Fiction', function (body) {
      body.appendChild(g.el('p', 'aqg-card-sub', 'Paste a financial video link from YouTube, TikTok, Facebook, Instagram, X, or other video sites, upload a video/audio file, or paste a transcript. Claims are checked against ApolloQLabs market data, SEC filings, and retrieved primary sources.'));

      var tabs = g.el('div', 'aqg-tabs');
      var tUrl = g.btn('aqg-tab active', 'Video Link');
      var tFile = g.btn('aqg-tab', 'Upload Video / Audio');
      var tText = g.btn('aqg-tab', 'Paste Transcript / Claim');
      tabs.appendChild(tUrl); tabs.appendChild(tFile); tabs.appendChild(tText);
      body.appendChild(tabs);

      var urlInp = g.el('input', 'aqg-input');
      urlInp.type = 'url';
      urlInp.placeholder = 'YouTube, TikTok, Facebook, Instagram, X, or direct video link...';

      var fileInp = g.el('input', 'aqg-input');
      fileInp.type = 'file';
      fileInp.accept = 'video/*,audio/*';
      fileInp.style.display = 'none';

      var textInp = g.el('textarea', 'aqg-ta');
      textInp.placeholder = 'Paste the video transcript or financial claim to check...';
      textInp.style.display = 'none';

      body.appendChild(urlInp);
      body.appendChild(fileInp);
      body.appendChild(textInp);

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

      var status = g.el('div', 'aqg-note', '');
      var fallbackWrap = g.el('div', 'aqg-bar-actions');
      fallbackWrap.style.marginTop = '6px';
      var out = g.el('div', '');
      out.style.marginTop = '10px';

      function resolveEndpoint() {
        if (window.AQ_BS_CHECKER_URL) return String(window.AQ_BS_CHECKER_URL).trim();
        var host = (window.location && window.location.hostname) || '';
        if (host === '127.0.0.1' || host === 'localhost') return '/api/check';
        return '';
      }

      function renderResult(data) {
        out.innerHTML = '';
        var card = g.el('div', 'aqg-subcard');
        var head = g.el('div', 'aqg-card-head');
        head.appendChild(g.el('span', verdictPillClass(data.overallVerdict), 'VERDICT: ' + String(data.overallVerdict || 'Unverified').toUpperCase()));
        if (data.source && data.source.title) head.appendChild(g.el('strong', '', data.source.title));
        card.appendChild(head);

        // Explicitly surface whether real captions/audio were retrieved or only the description was used
        if (data.source) {
          if (data.source.usedDescriptionOnly) {
            card.appendChild(g.el('div', 'aqg-warn-banner', 'Note: Video captions were unavailable, so this check used the video title and description only. For a full spoken-audio check, upload the video or audio clip.'));
          } else if (data.source.captionsRetrieved && data.source.method && data.source.method !== 'pasted-text') {
            var methodLabel = data.source.method.indexOf('whisper') >= 0
              ? 'Spoken audio transcribed via free Whisper'
              : 'Full video captions retrieved (' + (data.source.platform || 'Video') + ')';
            card.appendChild(g.el('span', 'aqg-pill aqg-pill-teal', methodLabel));
          }
        }

        if (data.overallSummary) card.appendChild(g.el('p', '', data.overallSummary));

        (data.claims || []).forEach(function (c) {
          var cc = g.el('div', 'aqg-subcard');
          cc.style.marginTop = '8px';
          var ch = g.el('div', 'aqg-card-head');
          ch.appendChild(g.el('span', verdictPillClass(c.verdict), c.verdict || 'Unverified'));
          ch.appendChild(g.el('strong', '', c.claim || ''));
          cc.appendChild(ch);
          if (c.whatIsRight) cc.appendChild(g.el('p', '', 'What is right: ' + c.whatIsRight));
          if (c.whatIsMissingOrWrong) cc.appendChild(g.el('p', '', 'What is missing or wrong: ' + c.whatIsMissingOrWrong));
          if (c.mathCheck) cc.appendChild(g.el('p', '', 'Math / Data Check: ' + c.mathCheck));
          if (c.sources && c.sources.length) {
            var ul = g.el('ul', 'aqg-list');
            c.sources.forEach(function (s) {
              var li = g.el('li');
              var a = g.el('a', 'aqg-btn aqg-btn-ghost', s.title || s.url);
              a.href = s.url; a.target = '_blank'; a.rel = 'noopener';
              li.appendChild(a);
              ul.appendChild(li);
            });
            cc.appendChild(ul);
          } else {
            cc.appendChild(g.el('div', 'aqg-note', 'No retrieved primary source verified this claim — marked Unverified.'));
          }
          card.appendChild(cc);
        });
        card.appendChild(g.el('div', 'aqg-note', data.disclaimer || 'Educational only, not investment advice.'));
        out.appendChild(card);
      }

      function runCheck() {
        fallbackWrap.innerHTML = '';
        var ep = resolveEndpoint();
        if (!ep) {
          status.textContent = 'Live BS Checker is currently unavailable. Browse our Weekly Fact-Checks below.';
          return;
        }
        var opts = { method: 'POST' };
        if (mode === 'file') {
          var f = fileInp.files && fileInp.files[0];
          if (!f) { status.textContent = 'Select a video or audio file first.'; return; }
          var fd = new FormData();
          fd.append('file', f);
          opts.body = fd;
        } else if (mode === 'url') {
          var u = (urlInp.value || '').trim();
          if (!u) { status.textContent = 'Enter a video link first.'; return; }
          opts.headers = { 'Content-Type': 'application/json' };
          opts.body = JSON.stringify({ url: u });
        } else {
          var tx = (textInp.value || '').trim();
          if (!tx) { status.textContent = 'Paste a transcript or financial claim first.'; return; }
          opts.headers = { 'Content-Type': 'application/json' };
          opts.body = JSON.stringify({ text: tx });
        }
        status.textContent = 'Fetching captions or transcribing audio and verifying claims against primary sources...';
        out.innerHTML = '';
        fetch(ep, opts).then(function (r) {
          return r.json().then(function (j) { return { ok: r.ok, j: j }; });
        }).then(function (res) {
          if (!res.ok || !res.j.ok) {
            status.textContent = (res.j && res.j.error) ? res.j.error : 'BS Checker could not verify this input.';
            if (res.j && res.j.uploadFallback) {
              fallbackWrap.appendChild(g.btn('aqg-btn aqg-btn-teal', 'Switch to Upload Video / Audio', function () {
                setMode('file');
                fallbackWrap.innerHTML = '';
                status.textContent = 'Select your saved or screen-recorded video/audio file and click Check Fact or Fiction.';
              }));
            }
            return;
          }
          status.textContent = 'Verified (' + (res.j.verifiedEvidenceCount || 0) + ' primary/data sources checked).';
          renderResult(res.j);
        }).catch(function () {
          status.textContent = 'Live BS Checker is currently unavailable. Browse our Weekly Fact-Checks below.';
        });
      }

      var act = g.el('div', 'aqg-bar-actions');
      act.style.marginTop = '10px';
      act.appendChild(g.btn('aqg-btn aqg-btn-teal', 'Check Fact or Fiction', runCheck));
      var fc = g.el('a', 'aqg-btn aqg-btn-ghost', 'Read Weekly Fact-Checks');
      fc.href = 'fact-check/index.html';
      act.appendChild(fc);

      body.appendChild(act);
      body.appendChild(status);
      body.appendChild(fallbackWrap);
      body.appendChild(out);
    });
  }

  /* Mount BS Checker link cleanly in Watch (below .wt-head) */
  function wireWatchEntry() {
    var g = G(); if (!g) return;
    var wv = g.$('view-watch');
    if (wv && !g.$('aqgWatchBsBar')) {
      var wb = g.el('div', 'aqg-bar');
      wb.id = 'aqgWatchBsBar';
      wb.appendChild(g.el('span', 'aqg-bar-title', 'BS Checker — Fact or Fiction'));
      wb.appendChild(g.el('span', 'aqg-bar-copy', 'Load any financial video URL or clip to verify claims against real market data and primary sources.'));
      var wa = g.el('div', 'aqg-bar-actions');
      wa.appendChild(g.btn('aqg-btn aqg-btn-teal', 'Open BS Checker', openBSChecker));
      var wfc = g.el('a', 'aqg-btn aqg-btn-ghost', 'Weekly Fact-Checks');
      wfc.href = 'fact-check/index.html';
      wa.appendChild(wfc);
      wb.appendChild(wa);
      var head = wv.querySelector('.wt-head');
      if (head && head.parentNode === wv) wv.insertBefore(wb, head.nextSibling);
      else wv.insertBefore(wb, wv.firstChild);
    }
  }

  function boot() {
    setTimeout(wireWatchEntry, 150);
    document.addEventListener('aq:tabshow', function () { setTimeout(wireWatchEntry, 150); });
    document.addEventListener('aq:deeplink', function (ev) {
      var p = (ev && ev.detail) || {};
      if (p.factcheck || p._hash === 'factcheck' || p._hash === 'bs-checker') openBSChecker();
      if (p.tool === 'event-planner') openWatchlistEventPlanner();
    });
    if (window.AQGrowth) {
      window.AQGrowth.openWatchlistEventPlanner = openWatchlistEventPlanner;
      window.AQGrowth.openBSChecker = openBSChecker;
    }
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
