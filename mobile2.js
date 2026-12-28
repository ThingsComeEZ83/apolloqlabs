/* ============================================================================
   ApolloQLabs Mobile 2.0 Interactive Enhancements (<=768px ONLY)
   Zero Desktop Impact · Preserves PRO Locks, Firestore Sync & All Live Data
   ============================================================================ */
(function () {
  'use strict';

  var mq = window.matchMedia('(max-width: 768px)');
  var inited = false;

  function h(tag, attrs) {
    var el = document.createElement(tag);
    if (attrs) {
      Object.keys(attrs).forEach(function (k) {
        if (k === 'text') el.textContent = attrs[k];
        else if (k === 'onclick') el.addEventListener('click', attrs[k]);
        else el.setAttribute(k, attrs[k]);
      });
    }
    for (var i = 2; i < arguments.length; i++) {
      var c = arguments[i];
      if (c != null) el.appendChild(typeof c === 'string' ? document.createTextNode(c) : c);
    }
    return el;
  }

  /* 1. Dock Community Board & Chat trigger cleanly into top header */
  function wireHeaderChatBtn() {
    if (!mq.matches) return;
    var hdrRight = document.querySelector('header.top .hdr-right');
    var bell = document.getElementById('alertsBell');
    var chTab = document.getElementById('chTab');
    if (!hdrRight || !chTab || document.getElementById('m2HdrChatBtn')) return;

    var btn = h('button', {
      type: 'button',
      id: 'm2HdrChatBtn',
      class: 'm2-hdr-chat',
      'aria-label': 'Community Board & Chat',
      title: 'Community Board & Chat',
      onclick: function () {
        var orig = document.getElementById('chTab');
        if (orig) orig.click();
      }
    });
    var svgNS = 'http://www.w3.org/2000/svg';
    var svg = document.createElementNS(svgNS, 'svg');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('width', '17');
    svg.setAttribute('height', '17');
    svg.setAttribute('fill', 'none');
    svg.setAttribute('stroke', 'currentColor');
    svg.setAttribute('stroke-width', '2');
    svg.setAttribute('stroke-linecap', 'round');
    svg.setAttribute('stroke-linejoin', 'round');
    svg.setAttribute('aria-hidden', 'true');
    var path = document.createElementNS(svgNS, 'path');
    path.setAttribute('d', 'M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z');
    svg.appendChild(path);
    btn.appendChild(svg);

    if (bell && bell.parentElement === hdrRight) {
      hdrRight.insertBefore(btn, bell);
    } else {
      hdrRight.appendChild(btn);
    }
  }

  /* 2. Trade Tab Mobile Segmented Mode Switcher: Overview | Builder | Greeks */
  function wireTradeSegments() {
    if (!mq.matches) return;
    var dash = document.getElementById('view-dash');
    if (!dash || document.getElementById('m2DashSeg')) return;

    dash.setAttribute('data-m2-dash', 'overview');

    var seg = h('div', {
      id: 'm2DashSeg',
      class: 'm2-seg',
      role: 'tablist',
      'aria-label': 'Trade view sections'
    });

    var modes = [
      { id: 'overview', label: 'Summary & Chart' },
      { id: 'builder', label: 'Inputs & Legs' },
      { id: 'greeks', label: 'Greeks & Risk' }
    ];

    modes.forEach(function (m) {
      var b = h('button', {
        type: 'button',
        role: 'tab',
        class: 'm2-seg-btn' + (m.id === 'overview' ? ' is-on' : ''),
        'aria-selected': m.id === 'overview' ? 'true' : 'false',
        'data-m2-mode': m.id,
        text: m.label,
        onclick: function () {
          dash.setAttribute('data-m2-dash', m.id);
          seg.querySelectorAll('.m2-seg-btn').forEach(function (x) {
            var on = x.getAttribute('data-m2-mode') === m.id;
            x.classList.toggle('is-on', on);
            x.setAttribute('aria-selected', on ? 'true' : 'false');
          });
          // Trigger resize so canvas payoff chart redraws cleanly when returning to overview
          window.dispatchEvent(new Event('resize'));
        }
      });
      seg.appendChild(b);
    });

    var tools = document.getElementById('aqTradeTools');
    if (tools && tools.parentElement === dash) {
      dash.insertBefore(seg, tools.nextSibling);
    } else {
      dash.insertBefore(seg, dash.firstChild);
    }
  }

  /* 3. Store #aqApexWarlord compact collapsible trophy badges */
  function wireStoreTrophy() {
    if (!mq.matches) return;
    var wt = document.getElementById('aqApexWarlord');
    if (!wt || wt.dataset.m2Wired) return;
    wt.dataset.m2Wired = '1';
    wt.setAttribute('data-m2-collapsed', '1');

    var btn = h('button', {
      type: 'button',
      class: 'm2-toggle-pill',
      'aria-expanded': 'false',
      text: 'War Room Badges (4) ▾',
      onclick: function () {
        var collapsed = wt.getAttribute('data-m2-collapsed') === '1';
        wt.setAttribute('data-m2-collapsed', collapsed ? '0' : '1');
        btn.setAttribute('aria-expanded', collapsed ? 'true' : 'false');
        btn.textContent = collapsed ? 'Hide War Room Badges ▴' : 'War Room Badges (4) ▾';
      }
    });
    var list = wt.querySelector('.aq-risk-vault-badges');
    if (list) wt.insertBefore(btn, list);
  }

  /* 4. Alerts Drawer collapsible "How alerts work" notice */
  function wireAlertsDrawer() {
    if (!mq.matches) return;
    var honest = document.querySelector('.alerts-panel p.alerts-honest');
    if (!honest || honest.dataset.m2Wired) return;
    honest.dataset.m2Wired = '1';
    honest.setAttribute('data-m2-collapsed', '1');

    var btn = h('button', {
      type: 'button',
      class: 'm2-toggle-pill',
      'aria-expanded': 'false',
      text: 'How browser alerts work ▾',
      onclick: function () {
        var collapsed = honest.getAttribute('data-m2-collapsed') === '1';
        honest.setAttribute('data-m2-collapsed', collapsed ? '0' : '1');
        btn.setAttribute('aria-expanded', collapsed ? 'true' : 'false');
        btn.textContent = collapsed ? 'Hide alert info ▴' : 'How browser alerts work ▾';
      }
    });
    honest.parentElement.insertBefore(btn, honest);
  }

  /* 5. Collapse verbose intro blocks on Who Invests & Find a Strategy so data sits above fold */
  function wireIntroDisclosures() {
    if (!mq.matches) return;

    // Who Invests: collapse explanatory paragraphs above the interactive US Tax Map
    var inv = document.getElementById('view-investors');
    if (inv && !inv.dataset.m2Wired) {
      var paras = Array.from(inv.querySelectorAll('.card p, :scope > p')).filter(function (p) {
        return p.textContent && p.textContent.trim().length > 110 && !p.closest('button');
      });
      if (paras.length >= 2) {
        inv.dataset.m2Wired = '1';
        var targets = paras.slice(0, 3);
        targets.forEach(function (p) { p.classList.add('m2-collapsed-block'); });
        var btn = h('button', {
          type: 'button',
          class: 'm2-toggle-pill',
          'aria-expanded': 'false',
          text: 'About this IRS & Fed data ▾',
          onclick: function () {
            var open = btn.getAttribute('aria-expanded') === 'true';
            targets.forEach(function (p) { p.classList.toggle('m2-collapsed-block', open); });
            btn.setAttribute('aria-expanded', open ? 'false' : 'true');
            btn.textContent = open ? 'About this IRS & Fed data ▾' : 'Hide data notes ▴';
          }
        });
        targets[0].parentElement.insertBefore(btn, targets[0]);
      }
    }

    // Find a Strategy: collapse intro paragraph & quotes box above Today's Best-Scoring Setups
    var finder = document.getElementById('view-finder');
    if (finder && !finder.dataset.m2Wired) {
      var fParas = Array.from(finder.querySelectorAll('p')).filter(function (p) {
        return p.textContent && p.textContent.trim().length > 120 && !p.closest('.card, button');
      });
      if (fParas.length) {
        finder.dataset.m2Wired = '1';
        var fTarget = fParas[0];
        fTarget.classList.add('m2-collapsed-block');
        var fBtn = h('button', {
          type: 'button',
          class: 'm2-toggle-pill',
          'aria-expanded': 'false',
          text: 'How Data Edge Scanner works ▾',
          onclick: function () {
            var open = fBtn.getAttribute('aria-expanded') === 'true';
            fTarget.classList.toggle('m2-collapsed-block', open);
            fBtn.setAttribute('aria-expanded', open ? 'false' : 'true');
            fBtn.textContent = open ? 'How Data Edge Scanner works ▾' : 'Hide scanner guide ▴';
          }
        });
        fTarget.parentElement.insertBefore(fBtn, fTarget);
      }
    }
  }

  /* 6. Refresh Games subtitle inside More sheet when opened */
  function patchMoreSheet() {
    if (!mq.matches) return;
    var rows = document.querySelectorAll('.aqm-more-row');
    rows.forEach(function (row) {
      var strong = row.querySelector('.aqm-more-txt strong');
      var sub = row.querySelector('.aqm-more-txt span:last-child');
      if (strong && sub && strong.textContent.trim() === 'Games') {
        sub.textContent = '7 60 FPS Games · RISK, Theta TD & More';
      }
    });
  }

  function applyAll() {
    if (!mq.matches) {
      // Ensure desktop is completely clean if viewport resized > 768px
      var seg = document.getElementById('m2DashSeg');
      if (seg) seg.remove();
      var chatBtn = document.getElementById('m2HdrChatBtn');
      if (chatBtn) chatBtn.remove();
      var dash = document.getElementById('view-dash');
      if (dash) dash.removeAttribute('data-m2-dash');
      return;
    }
    wireHeaderChatBtn();
    wireTradeSegments();
    wireStoreTrophy();
    wireAlertsDrawer();
    wireIntroDisclosures();
    patchMoreSheet();
  }

  function boot() {
    if (inited) return;
    inited = true;
    applyAll();
    if (window.MutationObserver) {
      var t = null;
      new MutationObserver(function () {
        if (t) return;
        t = setTimeout(function () { t = null; applyAll(); }, 180);
      }).observe(document.body, { childList: true, subtree: true });
    }
    if (mq.addEventListener) mq.addEventListener('change', applyAll);
    document.addEventListener('aq:tabshow', function () { setTimeout(applyAll, 80); });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})();
