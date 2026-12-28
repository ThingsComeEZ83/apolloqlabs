/* ==========================================================================
   ApolloQLabs Mobile 2.0 — Native Mobile Interactions (<= 768px ONLY)
   Safe DOM APIs only (createElement / textContent). Zero innerHTML / eval.
   Preserves all PRO locks, #alertsBell Firestore sync, Practice C, copy rules.
   ========================================================================== */
(function () {
  'use strict';

  var mq = window.matchMedia('(max-width: 768px)');

  function h(tag, attrs, children) {
    var el = document.createElement(tag);
    if (attrs) {
      Object.keys(attrs).forEach(function (k) {
        if (k === 'text') el.textContent = attrs[k];
        else if (k === 'onclick') el.addEventListener('click', attrs[k]);
        else el.setAttribute(k, attrs[k]);
      });
    }
    if (children) {
      children.forEach(function (c) {
        if (typeof c === 'string') el.appendChild(document.createTextNode(c));
        else if (c) el.appendChild(c);
      });
    }
    return el;
  }

  function makeSeg(id, ariaLabel, items, initialId, onPick) {
    var seg = h('div', { id: id, class: 'm2-seg', role: 'tablist', 'aria-label': ariaLabel });
    items.forEach(function (m) {
      var on = m.id === initialId;
      var b = h('button', {
        type: 'button',
        role: 'tab',
        class: 'm2-seg-btn' + (on ? ' is-on' : ''),
        'aria-selected': on ? 'true' : 'false',
        'data-m2-val': m.id,
        text: m.label,
        onclick: function () {
          seg.querySelectorAll('.m2-seg-btn').forEach(function (x) {
            var active = x.getAttribute('data-m2-val') === m.id;
            x.classList.toggle('is-on', active);
            x.setAttribute('aria-selected', active ? 'true' : 'false');
          });
          onPick(m.id);
          window.dispatchEvent(new Event('resize'));
        }
      });
      seg.appendChild(b);
    });
    return seg;
  }

  function setSegActive(segId, val) {
    var seg = document.getElementById(segId);
    if (!seg) return;
    seg.querySelectorAll('.m2-seg-btn').forEach(function (x) {
      var active = x.getAttribute('data-m2-val') === val;
      x.classList.toggle('is-on', active);
      x.setAttribute('aria-selected', active ? 'true' : 'false');
    });
  }

  /* 1. Header Chat Button (triggers existing #chTab cleanly, zero floating overlap) */
  function wireHeaderChatBtn() {
    if (!mq.matches) return;
    if (document.getElementById('m2HdrChatBtn')) return;
    var bell = document.getElementById('alertsBell');
    if (!bell || !bell.parentElement) return;
    var btn = h('button', {
      id: 'm2HdrChatBtn',
      type: 'button',
      class: 'm2-hdr-chat',
      'aria-label': 'Open Community Board',
      title: 'Community Board',
      onclick: function () {
        var chTab = document.getElementById('chTab');
        if (chTab) chTab.click();
      }
    });
    var svgNS = 'http://www.w3.org/2000/svg';
    var svg = document.createElementNS(svgNS, 'svg');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('fill', 'none');
    svg.setAttribute('stroke', 'currentColor');
    svg.setAttribute('stroke-width', '2');
    svg.setAttribute('stroke-linecap', 'round');
    svg.setAttribute('stroke-linejoin', 'round');
    var path = document.createElementNS(svgNS, 'path');
    path.setAttribute('d', 'M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z');
    svg.appendChild(path);
    btn.appendChild(svg);
    bell.parentElement.insertBefore(btn, bell);
  }

  /* 2. Markets 4-Way Native Segmented Switcher (Indices above the fold!) */
  function wireMarketsSegments() {
    if (!mq.matches) return;
    var mk = document.getElementById('view-markets');
    if (!mk) return;

    if (!document.getElementById('m2MkSeg')) {
      mk.setAttribute('data-m2-mk', 'indices');
      var seg = makeSeg('m2MkSeg', 'Markets sections', [
        { id: 'indices', label: 'Indices' },
        { id: 'tools', label: 'Tools' },
        { id: 'heatmaps', label: 'Heatmaps' },
        { id: 'pairs', label: 'Pairs' }
      ], 'indices', function (val) {
        mk.setAttribute('data-m2-mk', val);
      });
      var adTop = document.getElementById('adTop');
      var mbar = mk.querySelector('.mbar');
      var anchor = adTop && adTop.parentElement === mk ? adTop : mbar;
      if (anchor && anchor.parentElement === mk) {
        mk.insertBefore(seg, anchor.nextSibling);
      } else {
        mk.insertBefore(seg, mk.firstChild);
      }
    }

    /* Tag #mFree children into indices vs heatmaps so switching is instant */
    var mFree = document.getElementById('mFree');
    if (mFree) {
      var kids = Array.prototype.slice.call(mFree.children);
      kids.forEach(function (el) {
        if (el.id === 'fTape') return;
        var txt = (el.textContent || '').toLowerCase();
        var isHeat = txt.indexOf('heatmap') !== -1 || txt.indexOf('s&p 500 map') !== -1 || txt.indexOf('crypto map') !== -1 || el.className.indexOf('hm') !== -1;
        if (isHeat) {
          el.classList.add('m2-mk-heatmaps');
          el.classList.remove('m2-mk-indices');
        } else {
          el.classList.add('m2-mk-indices');
          el.classList.remove('m2-mk-heatmaps');
        }
      });
    }
  }

  /* 3. Trade 3-Way Segmented Switcher (P/L Payoff Graph above the fold!) */
  function wireTradeSegments() {
    if (!mq.matches) return;
    var dash = document.getElementById('view-dash');
    if (!dash || document.getElementById('m2DashSeg')) return;

    dash.setAttribute('data-m2-dash', 'overview');
    var seg = makeSeg('m2DashSeg', 'Trade view sections', [
      { id: 'overview', label: 'Payoff & KPIs' },
      { id: 'builder', label: 'Inputs & Legs' },
      { id: 'greeks', label: 'Greeks & Risk' }
    ], 'overview', function (val) {
      dash.setAttribute('data-m2-dash', val);
    });
    var tools = document.getElementById('aqTradeTools');
    if (tools && tools.parentElement === dash) {
      dash.insertBefore(seg, tools.nextSibling);
    } else {
      dash.insertBefore(seg, dash.firstChild);
    }
  }

  /* 4. Store Section Switcher + Trophy Collapse + Jump Pill Wiring */
  function wireStoreMobile() {
    if (!mq.matches) return;
    var st = document.getElementById('view-store');
    if (!st) return;

    if (!st.getAttribute('data-m2-store')) {
      st.setAttribute('data-m2-store', 'plans');
    }

    var sticky = document.getElementById('stStickyBar');
    if (sticky && !document.getElementById('m2StoreSeg')) {
      var seg = makeSeg('m2StoreSeg', 'Store sections', [
        { id: 'plans', label: 'Plans' },
        { id: 'addons', label: 'Add-Ons' },
        { id: 'nft', label: 'NFT Vault' },
        { id: 'merch', label: 'Merch' }
      ], 'plans', function (val) {
        st.setAttribute('data-m2-store', val);
      });
      sticky.parentElement.insertBefore(seg, sticky.nextSibling);

      /* Wire existing .st-jumps pills so tapping any category switches to its section */
      sticky.querySelectorAll('.st-jumps a, .st-jumps button').forEach(function (pill) {
        if (pill.getAttribute('data-m2-wired')) return;
        pill.setAttribute('data-m2-wired', '1');
        pill.addEventListener('click', function () {
          var t = (pill.textContent || '').toLowerCase();
          var target = 'plans';
          if (t.indexOf('nft') !== -1 || t.indexOf('vault') !== -1) target = 'nft';
          else if (t.indexOf('merch') !== -1 || t.indexOf('apparel') !== -1 || t.indexOf('hoodie') !== -1 || t.indexOf('hat') !== -1 || t.indexOf('shirt') !== -1 || t.indexOf('mug') !== -1) target = 'merch';
          else if (t.indexOf('app') !== -1 || t.indexOf('add') !== -1 || t.indexOf('tool') !== -1 || t.indexOf('guide') !== -1 || t.indexOf('book') !== -1) target = 'addons';
          st.setAttribute('data-m2-store', target);
          setSegActive('m2StoreSeg', target);
        });
      });
    }

    /* Collapsible Trophy card (already ordered below Store plans via CSS) */
    var trophy = document.getElementById('aqApexWarlord');
    if (trophy && !document.getElementById('m2TrophyBtn')) {
      trophy.classList.add('m2-collapsed');
      var btn = h('button', {
        id: 'm2TrophyBtn',
        type: 'button',
        class: 'm2-showmore-btn',
        'aria-expanded': 'false',
        text: 'Apex Warlord Trophy Case ▾',
        onclick: function () {
          var open = trophy.classList.toggle('m2-collapsed');
          btn.setAttribute('aria-expanded', open ? 'false' : 'true');
          btn.textContent = open ? 'Apex Warlord Trophy Case ▾' : 'Hide Trophy Case ▴';
        }
      });
      trophy.parentElement.insertBefore(btn, trophy);
    }
  }

  /* 5. Learn Progressive Disclosure ("Show all 27 modules") */
  function wireLearnShowMore() {
    if (!mq.matches) return;
    var learn = document.getElementById('view-learn');
    if (!learn) return;
    var grid = learn.querySelector('.l2-grid');
    if (!grid) return;
    var cards = Array.prototype.slice.call(grid.children);
    if (cards.length <= 6) return;

    var existing = document.getElementById('m2LearnMoreBtn');
    if (existing) return;

    var LIMIT = 6;
    var expanded = false;
    function apply() {
      var list = Array.prototype.slice.call(grid.children);
      list.forEach(function (c, i) {
        c.classList.toggle('m2-collapsed', !expanded && i >= LIMIT);
      });
      btn.textContent = expanded ? 'Show fewer modules ▴' : 'Show all ' + list.length + ' modules ▾';
      btn.setAttribute('aria-expanded', expanded ? 'true' : 'false');
    }
    var btn = h('button', {
      id: 'm2LearnMoreBtn',
      type: 'button',
      class: 'm2-showmore-btn',
      'aria-expanded': 'false',
      onclick: function () {
        expanded = !expanded;
        apply();
      }
    });
    grid.parentElement.insertBefore(btn, grid.nextSibling);
    apply();

    /* Auto-expand when user types in search */
    var inp = learn.querySelector('input[type="search"], input.inp, .l2-search input');
    if (inp && !inp.getAttribute('data-m2-wired')) {
      inp.setAttribute('data-m2-wired', '1');
      inp.addEventListener('input', function () {
        if (inp.value && !expanded) {
          expanded = true;
          apply();
        }
      });
    }
  }

  /* 6. Who Invests Progressive Disclosure (US Tax Map first, lower reports expandable) */
  function wireWhoInvests() {
    if (!mq.matches) return;
    var view = document.getElementById('view-investors');
    if (!view) return;
    var body = document.getElementById('invBody');
    if (!body) return;

    /* Collapse verbose intro paragraph if present */
    var intro = view.querySelector('.card > p.note, :scope > .card > p');
    if (intro && !document.getElementById('m2InvIntroBtn') && (intro.textContent || '').length > 120) {
      intro.classList.add('m2-collapsed');
      var ib = h('button', {
        id: 'm2InvIntroBtn',
        type: 'button',
        class: 'm2-disclosure-btn',
        'aria-expanded': 'false',
        text: 'About Who Invests & Sources ▾',
        onclick: function () {
          var hid = intro.classList.toggle('m2-collapsed');
          ib.setAttribute('aria-expanded', hid ? 'false' : 'true');
          ib.textContent = hid ? 'About Who Invests & Sources ▾' : 'Hide Overview ▴';
        }
      });
      intro.parentElement.insertBefore(ib, intro);
    }

    var cards = Array.prototype.slice.call(body.children);
    if (cards.length <= 2 || document.getElementById('m2InvMoreBtn')) return;
    var expanded = false;
    function apply() {
      Array.prototype.slice.call(body.children).forEach(function (c, i) {
        c.classList.toggle('m2-collapsed', !expanded && i >= 1);
      });
      btn.textContent = expanded ? 'Show US Tax Map only ▴' : 'Show all ' + cards.length + ' investor reports ▾';
      btn.setAttribute('aria-expanded', expanded ? 'true' : 'false');
    }
    var btn = h('button', {
      id: 'm2InvMoreBtn',
      type: 'button',
      class: 'm2-showmore-btn',
      'aria-expanded': 'false',
      onclick: function () {
        expanded = !expanded;
        apply();
      }
    });
    body.parentElement.insertBefore(btn, body.nextSibling);
    apply();
  }

  /* 7. Find a Strategy 2-Way Switcher (Top Setups | Full Scanner) + Collapsible Intro */
  function wireFinderMobile() {
    if (!mq.matches) return;
    var view = document.getElementById('view-finder');
    if (!view) return;

    if (!document.getElementById('m2EdgeSeg')) {
      view.setAttribute('data-m2-edge', 'top');
      var seg = makeSeg('m2EdgeSeg', 'Strategy finder sections', [
        { id: 'top', label: 'Top Setups' },
        { id: 'scanner', label: 'Full Scanner' }
      ], 'top', function (val) {
        view.setAttribute('data-m2-edge', val);
      });
      var edgeBody = document.getElementById('edgeBody');
      if (edgeBody && edgeBody.parentElement) {
        edgeBody.parentElement.insertBefore(seg, edgeBody);
      } else {
        view.insertBefore(seg, view.firstChild);
      }
    }

    /* Collapse secondary tables inside #edgeBody after the first 2 blocks */
    var eb = document.getElementById('edgeBody');
    if (eb && !document.getElementById('m2EdgeMoreBtn')) {
      var kids = Array.prototype.slice.call(eb.children);
      if (kids.length > 2) {
        var expanded = false;
        function applyEdge() {
          Array.prototype.slice.call(eb.children).forEach(function (c, i) {
            c.classList.toggle('m2-collapsed', !expanded && i >= 2);
          });
          btn.textContent = expanded ? 'Show top setups only ▴' : 'Show all ' + kids.length + ' scanner sections ▾';
          btn.setAttribute('aria-expanded', expanded ? 'true' : 'false');
        }
        var btn = h('button', {
          id: 'm2EdgeMoreBtn',
          type: 'button',
          class: 'm2-showmore-btn',
          'aria-expanded': 'false',
          onclick: function () {
            expanded = !expanded;
            applyEdge();
          }
        });
        eb.parentElement.insertBefore(btn, eb.nextSibling);
        applyEdge();
      }
    }
  }

  /* 8. Options Flow Compact Header Collapse (removes redundant 210px intro) */
  function wireFlowMobile() {
    if (!mq.matches) return;
    var flow = document.getElementById('view-flow');
    if (!flow || document.getElementById('m2FlowIntroBtn')) return;
    var introP = flow.querySelector(':scope > .card > p.note, :scope > p.note');
    if (introP && (introP.textContent || '').length > 80) {
      introP.classList.add('m2-collapsed');
      var btn = h('button', {
        id: 'm2FlowIntroBtn',
        type: 'button',
        class: 'm2-disclosure-btn',
        'aria-expanded': 'false',
        text: 'About Options Flow ▾',
        onclick: function () {
          var hid = introP.classList.toggle('m2-collapsed');
          btn.setAttribute('aria-expanded', hid ? 'false' : 'true');
          btn.textContent = hid ? 'About Options Flow ▾' : 'Hide Info ▴';
        }
      });
      introP.parentElement.insertBefore(btn, introP);
    }
  }

  /* 9. Community Board Rules Collapse (puts posts right at top of drawer!) */
  function wireChatRules() {
    if (!mq.matches) return;
    if (document.getElementById('m2ChatRulesBtn')) return;
    var all = document.querySelectorAll('div, section');
    for (var i = 0; i < all.length; i++) {
      var el = all[i];
      if (el.children.length >= 2 && (el.textContent || '').indexOf('Community rules (from your moderators)') !== -1 && el.getBoundingClientRect().height < 480) {
        var list = el.querySelector('ol, ul');
        if (list) {
          list.classList.add('m2-collapsed');
          var btn = h('button', {
            id: 'm2ChatRulesBtn',
            type: 'button',
            class: 'm2-disclosure-btn',
            'aria-expanded': 'false',
            text: 'Community rules (5) ▾',
            onclick: function () {
              var hid = list.classList.toggle('m2-collapsed');
              btn.setAttribute('aria-expanded', hid ? 'false' : 'true');
              btn.textContent = hid ? 'Community rules (5) ▾' : 'Hide community rules ▴';
            }
          });
          list.parentElement.insertBefore(btn, list);
          break;
        }
      }
    }
  }

  /* 10. Alerts Drawer Honest-Note Disclosure + More Sheet Games Subtitle */
  function wireMisc() {
    if (!mq.matches) return;
    var honest = document.querySelector('#alertsDrawer .alerts-honest');
    if (honest && !document.getElementById('m2AlertsNoteBtn')) {
      honest.classList.add('m2-collapsed');
      var b = h('button', {
        id: 'm2AlertsNoteBtn',
        type: 'button',
        class: 'm2-disclosure-btn',
        'aria-expanded': 'false',
        text: 'How Alerts Sync ▾',
        onclick: function () {
          var hid = honest.classList.toggle('m2-collapsed');
          b.setAttribute('aria-expanded', hid ? 'false' : 'true');
          b.textContent = hid ? 'How Alerts Sync ▾' : 'Hide Sync Info ▴';
        }
      });
      honest.parentElement.insertBefore(b, honest);
    }
  }

  function runAll() {
    if (!mq.matches) return;
    wireHeaderChatBtn();
    wireMarketsSegments();
    wireTradeSegments();
    wireStoreMobile();
    wireLearnShowMore();
    wireWhoInvests();
    wireFinderMobile();
    wireFlowMobile();
    wireChatRules();
    wireMisc();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', runAll);
  } else {
    runAll();
  }

  var t = null;
  var mo = new MutationObserver(function () {
    if (t) return;
    t = setTimeout(function () {
      t = null;
      runAll();
    }, 180);
  });
  mo.observe(document.documentElement, { childList: true, subtree: true });
})();
