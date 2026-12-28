/* ==========================================================================
   ApolloQLabs Mobile 2.0 — Native App Interactions (<= 768px ONLY)
   Safe DOM APIs only (createElement / textContent). Zero innerHTML / eval.
   Zero inline style= attributes. Preserves all PRO locks, #alertsBell
   Firestore sync, Practice C, Live X, 12 FB Reels, original logo, copy rules.
   ========================================================================== */
(function () {
  'use strict';

  var mq = window.matchMedia('(max-width: 768px)');

  function h(tag, attrs, children) {
    var el = document.createElement(tag);
    if (attrs) {
      Object.keys(attrs).forEach(function (k) {
        if (k === 'text') el.textContent = attrs[k];
        else if (k === 'class') el.className = attrs[k];
        else if (k.slice(0, 2) === 'on' && typeof attrs[k] === 'function') {
          el.addEventListener(k.slice(2), attrs[k]);
        } else {
          el.setAttribute(k, attrs[k]);
        }
      });
    }
    if (children) {
      children.forEach(function (c) {
        if (c) el.appendChild(typeof c === 'string' ? document.createTextNode(c) : c);
      });
    }
    return el;
  }

  function makeSeg(id, ariaLabel, items, initialId, onPick) {
    var wrap = h('div', { id: id, class: 'm2-seg', role: 'tablist', 'aria-label': ariaLabel });
    items.forEach(function (it) {
      var active = it.id === initialId;
      var btn = h('button', {
        type: 'button',
        role: 'tab',
        class: 'm2-seg-btn' + (active ? ' is-on' : ''),
        'aria-selected': active ? 'true' : 'false',
        'data-m2-val': it.id,
        text: it.label,
        onclick: function () {
          wrap.querySelectorAll('.m2-seg-btn').forEach(function (b) {
            var on = b === btn;
            b.classList.toggle('is-on', on);
            b.setAttribute('aria-selected', on ? 'true' : 'false');
          });
          onPick(it.id);
        }
      });
      wrap.appendChild(btn);
    });
    return wrap;
  }

  function closeAlertsIfOpen() {
    var x = document.querySelector('.alerts-modal .alerts-x');
    if (x) x.click();
  }

  function closeBoardIfOpen() {
    var bd = document.getElementById('bdDrawer');
    if (bd && bd.classList.contains('in')) {
      var x = bd.querySelector('.bd-x, button[aria-label*="Close" i]');
      if (x) x.click();
    }
  }

  /* ── 1. MARKETS: Real-Data Native Ticker Pills + Clean Search + Segments ─ */
  var tapeLoaded = false;
  function wireMarketsTape() {
    if (!mq.matches || tapeLoaded) return;
    var fTape = document.getElementById('fTape');
    if (!fTape || document.getElementById('m2NativeTape')) return;
    tapeLoaded = true;

    fetch('./markets-strip.json', { cache: 'no-store' })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (data) {
        if (!data || !Array.isArray(data.groups)) return;
        var picks = [];
        var seen = {};
        data.groups.forEach(function (g) {
          if (g.id !== 'us' && g.id !== 'stocks') return;
          (g.items || []).forEach(function (it) {
            var sym = it.ticker || it.sym || '';
            if (!sym || seen[sym] || typeof it.price !== 'number') return;
            seen[sym] = true;
            picks.push({
              sym: sym.replace(/^^/, ''),
              price: it.price,
              pct: typeof it.pct === 'number' ? it.pct : 0
            });
          });
        });
        if (!picks.length) return;
        var strip = h('div', { id: 'm2NativeTape', class: 'm2-tape', role: 'list', 'aria-label': 'Live market prices' });
        picks.slice(0, 12).forEach(function (it) {
          var isUp = it.pct >= 0;
          var sign = isUp ? '+' : '−';
          var pctTxt = sign + Math.abs(it.pct).toFixed(2) + '%';
          var pxTxt = it.price >= 1000
            ? it.price.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
            : it.price.toFixed(2);
          var pill = h('button', {
            type: 'button',
            class: 'm2-tick',
            role: 'listitem',
            onclick: function () {
              var inp = document.getElementById('mSearch');
              if (inp) {
                inp.value = it.sym;
                inp.dispatchEvent(new Event('input', { bubbles: true }));
                var go = inp.parentElement && inp.parentElement.querySelector('button');
                if (go) go.click();
              }
            }
          }, [
            h('span', { class: 'm2-tick-sym', text: it.sym }),
            h('span', { class: 'm2-tick-row' }, [
              h('span', { class: 'm2-tick-px', text: pxTxt }),
              h('span', { class: 'm2-tick-chg ' + (isUp ? 'is-up' : 'is-dn'), text: pctTxt })
            ])
          ]);
          strip.appendChild(pill);
        });
        fTape.classList.add('m2-has-native-tape');
        fTape.insertBefore(strip, fTape.firstChild);
      })
      .catch(function () { tapeLoaded = false; });
  }

  function wireMarketsMobile() {
    if (!mq.matches) return;
    var view = document.getElementById('view-markets');
    var mFree = document.getElementById('mFree');
    if (!view || !mFree) return;

    // Clean sentence-case search placeholder + move search right below tape
    var mSearch = document.getElementById('mSearch');
    if (mSearch) {
      if (mSearch.placeholder && mSearch.placeholder.toUpperCase() === mSearch.placeholder) {
        mSearch.placeholder = 'Search a symbol — try NVDA';
      } else if (mSearch.placeholder && mSearch.placeholder.indexOf('e.g.') !== -1) {
        mSearch.placeholder = 'Search a symbol — try NVDA';
      }
      var searchWrap = mSearch.closest('.msearch');
      var fTape = document.getElementById('fTape');
      if (searchWrap && fTape && searchWrap.previousElementSibling !== fTape) {
        searchWrap.classList.add('m2-top-search');
        fTape.parentElement.insertBefore(searchWrap, fTape.nextSibling);
      }
    }

    // Tag children of #mFree for segmented switching
    Array.from(mFree.children).forEach(function (child) {
      if (child.id === 'fTrends') child.classList.add('m2-mk-heatmaps');
      else if (child.id === 'aqLivePairsMarkets' || (child.className && child.className.indexOf('pairs') !== -1)) child.classList.add('m2-mk-pairs');
      else if (child.id === 'fTools' || (child.className && child.className.indexOf('tool') !== -1)) child.classList.add('m2-mk-tools');
      else child.classList.add('m2-mk-indices');
    });

    if (!document.getElementById('m2MkSeg')) {
      view.setAttribute('data-m2-mk', 'indices');
      var seg = makeSeg('m2MkSeg', 'Markets view', [
        { id: 'indices', label: 'Indices' },
        { id: 'tools', label: 'Tools' },
        { id: 'heatmaps', label: 'Heatmaps' },
        { id: 'pairs', label: 'Pairs' }
      ], 'indices', function (val) {
        view.setAttribute('data-m2-mk', val);
      });
      var anchor = document.querySelector('#view-markets .msearch') || document.getElementById('fTape');
      if (anchor && anchor.parentElement) {
        anchor.parentElement.insertBefore(seg, anchor.nextSibling);
      }
    }

    var moodStrip = document.getElementById('fMoodStrip');
    var mkSeg = document.getElementById('m2MkSeg');
    if (moodStrip && mkSeg && mkSeg.parentElement && moodStrip.previousElementSibling !== mkSeg) {
      mkSeg.parentElement.insertBefore(moodStrip, mkSeg.nextSibling);
    }
    wireMarketsTape();
  }

  /* ── 2. TRADE: Above-the-Fold Key Metrics + Non-Overlapping Paper Bar ─── */
  function readKpiVal(labelRe) {
    var kpis = document.querySelectorAll('#kpis .kpi, #view-dash .kpi');
    for (var i = 0; i < kpis.length; i++) {
      var kEl = kpis[i].querySelector('.k');
      var lbl = (kEl ? kEl.textContent : kpis[i].textContent || '').trim();
      if (labelRe.test(lbl)) {
        var vEl = kpis[i].querySelector('.v');
        var v = vEl ? vEl.textContent.trim() : '';
        if (v) return v;
      }
    }
    return '\u2014';
  }

  function syncTradeHeroKpis() {
    if (!mq.matches) return;
    var bar = document.getElementById('m2TradeKpis');
    if (!bar) return;
    var mp = readKpiVal(/max\s*profit/i);
    var ml = readKpiVal(/max\s*loss/i);
    var pop = readKpiVal(/prob/i);
    var elMp = document.getElementById('m2KpiMp');
    var elMl = document.getElementById('m2KpiMl');
    var elPop = document.getElementById('m2KpiPop');
    if (elMp && mp !== '—') elMp.textContent = mp;
    if (elMl && ml !== '—') elMl.textContent = ml;
    if (elPop && pop !== '—') elPop.textContent = pop;

    // Sync inline paper bar title
    var titleEl = document.getElementById('m2PaperTitle');
    var head = document.querySelector('#payoffCard h2, #view-dash .card h2');
    var symInp = document.getElementById('sym') || document.querySelector('#view-dash input[id*="sym" i]');
    if (titleEl) {
      var sym = symInp && symInp.value ? symInp.value.toUpperCase() : 'Trade';
      var stratSel = document.getElementById('preset') || document.querySelector('#view-dash select');
      var strat = stratSel && stratSel.options && stratSel.selectedIndex >= 0
        ? stratSel.options[stratSel.selectedIndex].textContent.trim()
        : 'Strategy';
      titleEl.textContent = sym + ' · ' + strat;
    }
  }

  function wireTradeSegments() {
    if (!mq.matches) return;
    var view = document.getElementById('view-dash');
    if (!view) return;

    if (!document.getElementById('m2DashSeg')) {
      view.setAttribute('data-m2-dash', 'overview');
      var seg = makeSeg('m2DashSeg', 'Trade view', [
        { id: 'overview', label: 'Overview' },
        { id: 'inputs', label: 'Inputs & Legs' },
        { id: 'greeks', label: 'Greeks & Risk' }
      ], 'overview', function (val) {
        view.setAttribute('data-m2-dash', val);
        if (val === 'overview') syncTradeHeroKpis();
      });
      view.insertBefore(seg, view.firstChild);
    }

    // Above-the-fold Key Numbers strip (Max Profit | Max Loss | Prob. of Profit)
    if (!document.getElementById('m2TradeKpis')) {
      var dashGrid = view.querySelector('.dashgrid');
      if (dashGrid) {
        var strip = h('div', { id: 'm2TradeKpis', class: 'm2-trade-kpis', 'aria-label': 'Key trade metrics' }, [
          h('div', { class: 'm2-tkpi' }, [
            h('span', { class: 'm2-tkpi-lbl', text: 'Max Profit' }),
            h('strong', { id: 'm2KpiMp', class: 'm2-tkpi-val is-up', text: '—' })
          ]),
          h('div', { class: 'm2-tkpi' }, [
            h('span', { class: 'm2-tkpi-lbl', text: 'Max Loss' }),
            h('strong', { id: 'm2KpiMl', class: 'm2-tkpi-val is-dn', text: '—' })
          ]),
          h('div', { class: 'm2-tkpi is-gold' }, [
            h('span', { class: 'm2-tkpi-lbl', text: 'Probability' }),
            h('strong', { id: 'm2KpiPop', class: 'm2-tkpi-val is-gold', text: '—' })
          ])
        ]);
        dashGrid.parentElement.insertBefore(strip, dashGrid);
      }
    }

    // Non-overlapping inline Paper Trade CTA below the What-if slider
    var chartEl = view.querySelector('#payoffChart, #chart, canvas');
    var payoffCard = (chartEl && chartEl.closest('.card')) || document.getElementById('payoffCard') || view.querySelector('.col-mid > .card');
    if (payoffCard && !document.getElementById('m2InlinePaper')) {
      var bar = h('div', { id: 'm2InlinePaper', class: 'm2-inline-paper' }, [
        h('div', { class: 'm2-inline-paper-meta' }, [
          h('strong', { id: 'm2PaperTitle', text: 'Paper Trade' }),
          h('span', { text: 'Practice with fake money' })
        ]),
        h('button', {
          type: 'button',
          class: 'm2-inline-paper-btn',
          text: 'Paper Trade',
          onclick: function () {
            var realBtn = document.getElementById('saveTrade');
            if (realBtn) realBtn.click();
          }
        })
      ]);
      payoffCard.appendChild(bar);
    }

    syncTradeHeroKpis();
  }

  /* ── 3. PRACTICE: Concise Empty State (Collapse 4 Long Steps) ─────────── */
  function wirePracticeEmpty() {
    if (!mq.matches) return;
    var empty = document.querySelector('#view-sim .sim-empty');
    if (!empty) return;
    var steps = empty.querySelector('.sim-steps');
    var sub = empty.querySelector('.sim-empty-s');
    if (sub && !sub.getAttribute('data-m2-short')) {
      sub.setAttribute('data-m2-short', '1');
      sub.textContent = 'Test strategies with $100,000 fake money and real options math.';
    }
    if (steps && !empty.querySelector('.m2-sim-steps-btn')) {
      steps.classList.add('m2-collapsed');
      var open = false;
      var toggle = h('button', {
        type: 'button',
        class: 'm2-disc-btn m2-sim-steps-btn',
        text: 'How practice trades work ▾',
        onclick: function () {
          open = !open;
          steps.classList.toggle('m2-collapsed', !open);
          toggle.textContent = open ? 'Hide steps ▴' : 'How practice trades work ▾';
        }
      });
      steps.parentElement.insertBefore(toggle, steps);
    }
  }

  /* ── 4. STORE: Topbar with Cart (Zero Category Overlap) + Single Section ─ */
  function wireStoreSections() {
    if (!mq.matches) return;
    var view = document.getElementById('view-store');
    var bar = document.getElementById('stStickyBar');
    if (!view || !bar) return;

    // Move Cart button into a dedicated Store topbar so category pills never get covered
    var cartBtn = document.getElementById('stCartBtn');
    if (cartBtn && !document.getElementById('m2StoreTopbar')) {
      var topbar = h('div', { id: 'm2StoreTopbar', class: 'm2-store-topbar' }, [
        h('div', {}, [
          h('div', { class: 'm2-eyebrow', text: 'STORE' }),
          h('h2', { class: 'm2-display' }, [
            document.createTextNode('Plans '),
            h('em', { text: '& gear' })
          ])
        ])
      ]);
      topbar.appendChild(cartBtn);
      bar.parentElement.insertBefore(topbar, bar);
    }

    // Tag store sections and wire single-section switcher
    var jumpsWrap = bar.querySelector('.st-jumps');
    if (!jumpsWrap || jumpsWrap.getAttribute('data-m2-wired')) return;
    jumpsWrap.setAttribute('data-m2-wired', '1');

    var secMap = [
      { key: 'plans', sel: '#stPlans, .st-plans', match: /member|plan/i },
      { key: 'apps', sel: '#stApps, [id*="apps" i]', match: /app/i },
      { key: 'addons', sel: '#stAddons, [id*="addon" i]', match: /add-on|addon/i },
      { key: 'nft', sel: '#stNft, [id*="nft" i]', match: /nft/i },
      { key: 'merch', sel: '#stMerch, [id*="merch" i]', match: /merch/i }
    ];

    var secs = Array.from(view.querySelectorAll('.st-sec, section'));
    secs.forEach(function (sec) {
      var txt = (sec.id + ' ' + (sec.querySelector('h2,h3') ? sec.querySelector('h2,h3').textContent : '')).toLowerCase();
      if (/member|plan/.test(txt) || sec.querySelector('#plan-pro')) sec.setAttribute('data-m2-sec', 'plans');
      else if (/66 app|apps/.test(txt)) sec.setAttribute('data-m2-sec', 'apps');
      else if (/add-on|addon/.test(txt)) sec.setAttribute('data-m2-sec', 'addons');
      else if (/nft|genesis/.test(txt)) sec.setAttribute('data-m2-sec', 'nft');
      else if (/merch|apparel|gear/.test(txt)) sec.setAttribute('data-m2-sec', 'merch');
    });

    function setActive(key) {
      view.setAttribute('data-m2-store', key);
      Array.from(jumpsWrap.querySelectorAll('.st-jump')).forEach(function (b) {
        var t = (b.textContent || '').trim();
        var match = secMap.find(function (m) { return m.key === key; });
        b.classList.toggle('m2-st-on', !!(match && match.match.test(t)));
      });
    }

    Array.from(jumpsWrap.querySelectorAll('.st-jump')).forEach(function (btn) {
      btn.addEventListener('click', function () {
        var t = (btn.textContent || '').trim();
        var found = secMap.find(function (m) { return m.match.test(t); });
        if (found) {
          // Do not interfere if tier-locked merch button triggers PRO gate
          if (btn.classList.contains('aq-tier-locked-btn')) return;
          setActive(found.key);
        }
      });
    });

    setActive('plans');
    document.addEventListener('aq:tabshow', function (e) {
      if (e && e.detail && e.detail.tab === 'store') setActive('plans');
    });
  }

  /* ── 5. MORE SHEET: Remove "Firestore" + Add Community Chat Row ───────── */
  function wireMoreSheet() {
    if (!mq.matches) return;
    var sheet = document.querySelector('.aqm-sheet, #aqMoreSheet');
    if (!sheet) return;

    var rows = Array.from(sheet.querySelectorAll('.aqm-more-row'));
    rows.forEach(function (row) {
      var text = row.textContent || '';
      if (/Games/i.test(text)) {
        Array.from(row.querySelectorAll('*')).forEach(function (el) {
          if (el.children.length === 0 && /Battleships|Risked|Theta TD|Debtris|Crush/i.test(el.textContent) && el.textContent.trim() !== 'Games') {
            el.textContent = '7 60 FPS Games: Theta TD, Jupiter, Debtris, Crush & Risk';
          }
        });
      }
      if (/Firestore/i.test(text)) {
        Array.from(row.querySelectorAll('*')).forEach(function (el) {
          if (el.children.length === 0 && /Firestore/i.test(el.textContent)) {
            el.textContent = 'Synced price & market alerts';
          }
        });
      }
    });

    // Add Community Chat row inside More sheet (moved out of crowded header!)
    if (rows.length && !document.getElementById('m2MoreChatRow')) {
      var chatRow = h('button', {
        id: 'm2MoreChatRow',
        type: 'button',
        class: 'aqm-more-row',
        onclick: function () {
          var closeBtn = sheet.querySelector('.aqm-sheet-x, button[aria-label*="Close" i]');
          if (closeBtn) closeBtn.click();
          closeAlertsIfOpen();
          var chTab = document.getElementById('chTab');
          if (chTab) chTab.click();
        }
      }, [
        h('span', { class: 'aqm-more-ic', 'aria-hidden': 'true', text: '💬' }),
        h('span', { class: 'aqm-more-txt' }, [
          h('strong', { text: 'Community Chat' }),
          h('span', { text: 'Live trade ideas & rooms' })
        ]),
        h('span', { class: 'aqm-more-chev', 'aria-hidden': 'true', text: '›' })
      ]);
      var target = rows[rows.length - 1];
      if (target && target.parentElement) {
        target.parentElement.insertBefore(chatRow, target);
      }
    }
  }

  /* ── 6. WATCH (UNLOCKED): Segmented Switcher (Reels | YouTube | Social) ─ */
  function wireWatchUnlocked() {
    if (!mq.matches) return;
    var view = document.getElementById('view-watch');
    var grid = document.getElementById('wtGrid');
    if (!view || !grid || document.getElementById('m2WatchSeg')) return;
    view.setAttribute('data-m2-wt', 'reels');
    var seg = makeSeg('m2WatchSeg', 'Watch sections', [
      { id: 'reels', label: '12 Reels' },
      { id: 'youtube', label: 'YouTube' },
      { id: 'social', label: 'Social' }
    ], 'reels', function (val) {
      view.setAttribute('data-m2-wt', val);
    });
    grid.parentElement.insertBefore(seg, grid);
  }

  /* ── 7. ALERTS & REPORTS: Compact Disclosures + Same-Row Check Now ─────── */
  function wireAlertsMobile() {
    if (!mq.matches) return;
    var modal = document.querySelector('.alerts-modal');
    if (!modal) return;
    var note = modal.querySelector('.alerts-note, .how-box, .note');
    if (note && !modal.querySelector('.m2-alerts-how')) {
      note.classList.add('m2-collapsed');
      var open = false;
      var btn = h('button', {
        type: 'button',
        class: 'm2-disc-btn m2-alerts-how',
        text: 'How alerts work ▾',
        onclick: function () {
          open = !open;
          note.classList.toggle('m2-collapsed', !open);
          btn.textContent = open ? 'Hide how alerts work ▴' : 'How alerts work ▾';
        }
      });
      note.parentElement.insertBefore(btn, note);
    }
    var checkBtn = Array.from(modal.querySelectorAll('button')).find(function (b) {
      return /check now/i.test(b.textContent || '');
    });
    var lastEl = Array.from(modal.querySelectorAll('p, div, span')).find(function (el) {
      return el.children.length === 0 && /^Last checked/i.test((el.textContent || '').trim());
    });
    if (checkBtn && lastEl && !modal.querySelector('.m2-alerts-check-row')) {
      var row = h('div', { class: 'm2-alerts-check-row' });
      lastEl.parentElement.insertBefore(row, lastEl);
      row.appendChild(lastEl);
      row.appendChild(checkBtn);
    }
  }

  function wireReportsMobile() {
    if (!mq.matches) return;
    var ov = document.getElementById('calOverlay');
    if (!ov) return;
    var note = ov.querySelector('.cal-note, .cal-intro');
    if (note && !ov.querySelector('.m2-rep-disc')) {
      note.classList.add('m2-collapsed');
      var open = false;
      var btn = h('button', {
        type: 'button',
        class: 'm2-disc-btn m2-rep-disc',
        text: 'About Official Schedule ▾',
        onclick: function () {
          open = !open;
          note.classList.toggle('m2-collapsed', !open);
          btn.textContent = open ? 'Hide schedule info ▴' : 'About Official Schedule ▾';
        }
      });
      note.parentElement.insertBefore(btn, note);
    }
  }

  /* ── 8. LEARN & FOOTER & WHO INVESTS ───────────────────────────────────── */
  function wireLearnShowMore() {
    if (!mq.matches) return;
    var grid = document.querySelector('#view-learn #l2Hub .l2-grid');
    if (!grid) return;
    var cards = Array.from(grid.children).filter(function (el) { return el.nodeType === 1; });
    if (cards.length <= 6 || document.getElementById('m2LearnMore')) return;
    var expanded = false;
    function apply() {
      cards.forEach(function (c, i) { c.classList.toggle('m2-collapsed', !expanded && i >= 6); });
    }
    var btn = h('button', {
      id: 'm2LearnMore',
      type: 'button',
      class: 'm2-disc-btn',
      text: 'Show all ' + cards.length + ' modules ▾',
      onclick: function () {
        expanded = !expanded;
        apply();
        btn.textContent = expanded ? 'Show fewer ▴' : 'Show all ' + cards.length + ' modules ▾';
      }
    });
    grid.parentElement.insertBefore(btn, grid.nextSibling);
    apply();
  }

  function wireWhoInvests() {
    if (!mq.matches) return;
    var view = document.getElementById('view-investors');
    if (!view || view.querySelector('.m2-inv-disc')) return;
    var targets = Array.from(view.querySelectorAll('.inv-lead, .inv-term')).slice(0, 2);
    if (!targets.length) return;
    targets.forEach(function (el) { el.classList.add('m2-collapsed'); });
    var open = false;
    var btn = h('button', {
      type: 'button',
      class: 'm2-disc-btn m2-inv-disc',
      text: 'About this IRS data \u25be',
      onclick: function () {
        open = !open;
        targets.forEach(function (el) { el.classList.toggle('m2-collapsed', !open); });
        btn.textContent = open ? 'Hide IRS data info \u25b4' : 'About this IRS data \u25be';
      }
    });
    targets[0].parentElement.insertBefore(btn, targets[0]);
  }

  function wireFooterCollapse() {
    if (!mq.matches) return;
    var ft = document.querySelector('footer.disc');
    if (!ft || ft.getAttribute('data-m2-wired')) return;
    ft.setAttribute('data-m2-wired', '1');
    var children = Array.from(ft.children);
    if (children.length < 2) return;
    children.slice(1).forEach(function (c) { c.classList.add('m2-collapsed'); });
    var open = false;
    var btn = h('button', {
      type: 'button',
      class: 'm2-disc-btn',
      text: 'Disclosures ▾',
      onclick: function () {
        open = !open;
        children.slice(1).forEach(function (c) { c.classList.toggle('m2-collapsed', !open); });
        btn.textContent = open ? 'Hide disclosures ▴' : 'Disclosures ▾';
      }
    });
    ft.appendChild(btn);
  }

  function runAll() {
    if (!mq.matches) return;
    wireMarketsMobile();
    wireTradeSegments();
    wirePracticeEmpty();
    wireStoreSections();
    wireMoreSheet();
    wireWatchUnlocked();
    wireAlertsMobile();
    wireReportsMobile();
    wireLearnShowMore();
    wireWhoInvests();
    wireFooterCollapse();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', runAll);
  } else {
    runAll();
  }
  window.addEventListener('load', function () {
    runAll();
    setTimeout(runAll, 900);
  });
  document.addEventListener('aq:tabshow', function () {
    setTimeout(runAll, 120);
  });

  var moTimer = null;
  var mo = new MutationObserver(function () {
    if (!mq.matches) return;
    clearTimeout(moTimer);
    moTimer = setTimeout(runAll, 160);
  });
  mo.observe(document.documentElement, { childList: true, subtree: true });
})();
