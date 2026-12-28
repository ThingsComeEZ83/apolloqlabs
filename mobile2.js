/* ==========================================================================
   ApolloQLabs Mobile 2.0 — Native Mobile Interactions (<= 768px ONLY)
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

  /* 1. Header Chat Button (uniform 34px icon button, mutually exclusive with Alerts) */
  function wireHeaderChatBtn() {
    if (!mq.matches) return;
    var bell = document.getElementById('alertsBell');
    if (!bell || !bell.parentElement) return;
    if (!bell.getAttribute('data-m2-wired')) {
      bell.setAttribute('data-m2-wired', '1');
      bell.addEventListener('click', function () {
        closeBoardIfOpen();
      }, true);
    }
    if (document.getElementById('m2HdrChatBtn')) return;
    var ns = 'http://www.w3.org/2000/svg';
    var svg = document.createElementNS(ns, 'svg');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('fill', 'none');
    svg.setAttribute('stroke', 'currentColor');
    svg.setAttribute('stroke-width', '2');
    svg.setAttribute('stroke-linecap', 'round');
    svg.setAttribute('stroke-linejoin', 'round');
    svg.setAttribute('aria-hidden', 'true');
    var path = document.createElementNS(ns, 'path');
    path.setAttribute('d', 'M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z');
    svg.appendChild(path);

    var btn = h('button', {
      id: 'm2HdrChatBtn',
      type: 'button',
      class: 'm2-hdr-chat',
      'aria-label': 'Open Community Board',
      title: 'Community Board',
      onclick: function () {
        closeAlertsIfOpen();
        var chTab = document.getElementById('chTab');
        if (chTab) chTab.click();
      }
    }, [svg]);
    bell.parentElement.insertBefore(btn, bell);
  }

  /* 2. Markets: Segmented Switcher (Indices above fold) + Compact Rates/Data Disclosure */
  function wireMarketsMobile() {
    if (!mq.matches) return;
    var vm = document.getElementById('view-markets');
    if (!vm) return;

    // Collapsible T-Bill Rates + New Market Data inside .mbar so Reports & Events never clip
    var mbar = vm.querySelector('.mbar');
    var rates = document.getElementById('mRates');
    var calWrap = document.getElementById('calOpenWrap');
    if (mbar && rates && calWrap && !document.getElementById('m2RatesToggle')) {
      rates.classList.add('m2-collapsed');
      var aqdp = document.getElementById('aqdpOpenBtn');
      if (aqdp) aqdp.classList.add('m2-collapsed');

      var toggle = h('button', {
        id: 'm2RatesToggle',
        type: 'button',
        class: 'm2-rates-pill',
        'aria-expanded': 'false',
        text: 'T-Bills & Data ▾',
        onclick: function () {
          var collapsed = rates.classList.toggle('m2-collapsed');
          if (aqdp) aqdp.classList.toggle('m2-collapsed', collapsed);
          toggle.setAttribute('aria-expanded', collapsed ? 'false' : 'true');
          toggle.textContent = collapsed ? 'T-Bills & Data ▾' : 'Hide Rates ▴';
        }
      });
      calWrap.appendChild(toggle);
    }

    // Tag #mFree children for Indices vs Heatmaps segments
    var mFree = document.getElementById('mFree');
    if (mFree) {
      Array.from(mFree.children).forEach(function (child) {
        if (child.classList.contains('m2-mk-indices') || child.classList.contains('m2-mk-heatmaps')) return;
        var txt = (child.textContent || '').slice(0, 120);
        if (child.id === 'fSec' || child.classList.contains('fsec') || /Sector Heatmap|Heatmaps|Sectors/i.test(txt)) {
          child.classList.add('m2-mk-heatmaps');
        } else {
          child.classList.add('m2-mk-indices');
        }
      });
    }

    if (!document.getElementById('m2MkSeg')) {
      vm.setAttribute('data-m2-mk', 'indices');
      var seg = makeSeg('m2MkSeg', 'Markets sections', [
        { id: 'indices', label: 'Indices' },
        { id: 'tools', label: 'Tools' },
        { id: 'heatmaps', label: 'Heatmaps' },
        { id: 'pairs', label: 'Pairs' }
      ], 'indices', function (val) {
        vm.setAttribute('data-m2-mk', val);
      });
      var fTape = document.getElementById('fTape');
      if (fTape && fTape.parentElement === vm) {
        fTape.insertAdjacentElement('afterend', seg);
      } else {
        vm.insertBefore(seg, vm.firstChild);
      }
    }

    // Move ticker search form right above Markets segmented switcher so search is near top
    var searchForm = document.getElementById('mSearchForm');
    var mkSeg = document.getElementById('m2MkSeg');
    if (searchForm && mkSeg && searchForm.parentElement !== vm) {
      searchForm.classList.add('m2-top-search');
      vm.insertBefore(searchForm, mkSeg);
    }
  }

  /* 3. Trade: 3-Way Segmented Switcher at VERY TOP (Payoff Graph above the fold) */
  function wireTradeSegments() {
    if (!mq.matches) return;
    var vd = document.getElementById('view-dash');
    if (!vd) return;
    var existing = document.getElementById('m2DashSeg');
    if (!existing) {
      vd.setAttribute('data-m2-dash', 'overview');
      var seg = makeSeg('m2DashSeg', 'Trade sections', [
        { id: 'overview', label: 'Overview' },
        { id: 'builder', label: 'Inputs & Legs' },
        { id: 'greeks', label: 'Greeks & Risk' }
      ], 'overview', function (val) {
        vd.setAttribute('data-m2-dash', val);
      });
      vd.insertBefore(seg, vd.firstChild);
    }
  }

  /* 4. Learn: Progressive Disclosure ("Show all N modules") that truly collapses & toggles */
  var learnExpanded = false;
  function wireLearnShowMore() {
    if (!mq.matches) return;
    var vl = document.getElementById('view-learn');
    if (!vl) return;
    var grid = vl.querySelector('.l2-grid');
    if (!grid) return;

    var cards = Array.from(grid.children).filter(function (el) {
      return el.nodeType === 1 && !el.hidden && el.style.display !== 'none';
    });
    var btn = document.getElementById('m2LearnMoreBtn');

    if (cards.length <= 6) {
      cards.forEach(function (c) { c.classList.remove('m2-collapsed'); });
      if (btn) btn.classList.add('m2-collapsed');
      return;
    }

    if (!btn) {
      btn = h('button', {
        id: 'm2LearnMoreBtn',
        type: 'button',
        class: 'm2-showmore-btn',
        'aria-expanded': 'false',
        onclick: function () {
          learnExpanded = !learnExpanded;
          applyLearnCollapse();
        }
      });
      grid.insertAdjacentElement('afterend', btn);
    }
    btn.classList.remove('m2-collapsed');

    function applyLearnCollapse() {
      var list = Array.from(grid.children).filter(function (el) {
        return el.nodeType === 1 && !el.hidden;
      });
      list.forEach(function (c, i) {
        c.classList.toggle('m2-collapsed', !learnExpanded && i >= 6);
      });
      btn.setAttribute('aria-expanded', learnExpanded ? 'true' : 'false');
      btn.textContent = learnExpanded
        ? 'Show fewer modules ▴'
        : 'Show all ' + list.length + ' modules ▾';
    }
    applyLearnCollapse();

    // Reset expansion when user switches track pills
    var tracks = vl.querySelector('.l2-tracks');
    if (tracks && !tracks.getAttribute('data-m2-wired')) {
      tracks.setAttribute('data-m2-wired', '1');
      tracks.addEventListener('click', function () {
        learnExpanded = false;
        setTimeout(wireLearnShowMore, 80);
      });
    }
  }

  /* 5. Who Invests: Collapse long intro paragraphs above map + lower 3 reports */
  var invIntroOpen = false;
  function wireWhoInvests() {
    if (!mq.matches) return;
    var vi = document.getElementById('view-investors');
    if (!vi) return;

    function getInvIntros() {
      var list = [];
      var lead0 = vi.querySelector('.inv-lead0');
      if (lead0) list.push(lead0);
      var topRow = vi.querySelector('.inv-top-row');
      if (topRow) {
        Array.from(topRow.querySelectorAll('p')).slice(0, 3).forEach(function (p) {
          if ((p.textContent || '').trim().length > 40) list.push(p);
        });
      }
      return list;
    }

    var introNodes = getInvIntros();
    if (introNodes.length) {
      introNodes.forEach(function (n) { n.classList.toggle('m2-collapsed', !invIntroOpen); });
      if (!document.getElementById('m2InvIntroBtn')) {
        var introBtn = h('button', {
          id: 'm2InvIntroBtn',
          type: 'button',
          class: 'm2-disclosure-btn',
          'aria-expanded': 'false',
          text: 'About this IRS data ▾',
          onclick: function () {
            invIntroOpen = !invIntroOpen;
            getInvIntros().forEach(function (n) { n.classList.toggle('m2-collapsed', !invIntroOpen); });
            introBtn.setAttribute('aria-expanded', invIntroOpen ? 'true' : 'false');
            introBtn.textContent = invIntroOpen ? 'Hide IRS data info ▴' : 'About this IRS data ▾';
          }
        });
        var mbar = vi.querySelector('.mbar');
        if (mbar) mbar.insertAdjacentElement('afterend', introBtn);
      }
    }

    // Collapse lower 3 investor reports behind Show More
    var body = document.getElementById('invBody');
    if (!body || document.getElementById('m2InvMoreBtn')) return;
    var grid = body.querySelector('.inv-grid');
    var foot = body.querySelector('.inv-foot');
    if (!grid) return;
    var expanded = false;
    function applyInv() {
      grid.classList.toggle('m2-collapsed', !expanded);
      if (foot) foot.classList.toggle('m2-collapsed', !expanded);
      moreBtn.setAttribute('aria-expanded', expanded ? 'true' : 'false');
      moreBtn.textContent = expanded ? 'Hide investor reports ▴' : 'Show all 3 investor reports ▾';
    }
    var moreBtn = h('button', {
      id: 'm2InvMoreBtn',
      type: 'button',
      class: 'm2-showmore-btn',
      onclick: function () {
        expanded = !expanded;
        applyInv();
      }
    });
    body.appendChild(moreBtn);
    applyInv();
  }

  /* 6. Find a Strategy: 3-Way Switcher (Top Setups | Full Scanner | Build Your Own) + Intro Collapse */
  function wireFinderMobile() {
    if (!mq.matches) return;
    var vf = document.getElementById('view-finder');
    if (!vf) return;
    var edgeBody = document.getElementById('edgeBody');
    if (!edgeBody) return;

    // 3-way switcher
    if (!document.getElementById('m2EdgeSeg')) {
      vf.setAttribute('data-m2-finder', 'top');
      var seg = makeSeg('m2EdgeSeg', 'Strategy Finder views', [
        { id: 'top', label: 'Top Setups' },
        { id: 'full', label: 'Full Scanner' },
        { id: 'builder', label: 'Build Your Own' }
      ], 'top', function (val) {
        vf.setAttribute('data-m2-finder', val);
        applyFinderMode();
      });
      var anchor = vf.querySelector('.aq-tool-back') || vf.querySelector('.mbar');
      if (anchor) anchor.insertAdjacentElement('afterend', seg);
      else vf.insertBefore(seg, vf.firstChild);
    }

    // Collapse long Data Edge Scanner intro + Quotes note into compact disclosure
    if (!document.getElementById('m2FinderIntroBtn')) {
      var introTargets = [];
      Array.from(edgeBody.children).forEach(function (ch) {
        var txt = (ch.textContent || '').trim();
        if (/^Data Edge Scanner|^Quotes:/i.test(txt) || ch.classList.contains('ed-head') || ch.classList.contains('ed-note')) {
          introTargets.push(ch);
        }
      });
      // Also check nested intro inside first wrapper card if edgeBody has a single wrapper
      if (!introTargets.length && edgeBody.firstElementChild) {
        Array.from(edgeBody.firstElementChild.children).forEach(function (ch) {
          var txt = (ch.textContent || '').trim();
          if (/Every trading day ApolloQLabs|^Quotes:/i.test(txt)) {
            introTargets.push(ch);
          }
        });
      }
      if (introTargets.length) {
        introTargets.forEach(function (el) { el.classList.add('m2-collapsed'); });
        var introBtn = h('button', {
          id: 'm2FinderIntroBtn',
          type: 'button',
          class: 'm2-disclosure-btn',
          'aria-expanded': 'false',
          text: 'About Scanner & Quotes ▾',
          onclick: function () {
            var show = introTargets[0].classList.contains('m2-collapsed');
            introTargets.forEach(function (el) { el.classList.toggle('m2-collapsed', !show); });
            introBtn.setAttribute('aria-expanded', show ? 'true' : 'false');
            introBtn.textContent = show ? 'Hide Scanner Info ▴' : 'About Scanner & Quotes ▾';
          }
        });
        edgeBody.insertAdjacentElement('beforebegin', introBtn);
      }
    }

    function applyFinderMode() {
      var mode = vf.getAttribute('data-m2-finder') || 'top';
      var introBtn = document.getElementById('m2FinderIntroBtn');
      if (introBtn) introBtn.classList.toggle('m2-collapsed', mode === 'builder');

      // Show only the "Today's Best-Scoring Setups" section in 'top' mode
      var kids = Array.from(edgeBody.children);
      var container = (kids.length === 1 && kids[0].children.length > 2) ? kids[0] : edgeBody;
      Array.from(container.children).forEach(function (ch) {
        var txt = (ch.textContent || '').trim();
        var isIntro = /Every trading day ApolloQLabs|^Quotes:/i.test(txt) && txt.length < 480;
        if (isIntro) return; // managed by intro disclosure
        var isBest = /Best-Scoring Setups|Top 6|Today’s Best|Today's Best/i.test(txt.slice(0, 140));
        if (mode === 'top') {
          ch.classList.toggle('m2-finder-hidden', !isBest);
        } else {
          ch.classList.remove('m2-finder-hidden');
        }
      });
    }
    applyFinderMode();
  }

  /* 7. Options Flow: Collapse redundant intro paragraph */
  function wireFlowMobile() {
    if (!mq.matches) return;
    var vf = document.getElementById('view-flow');
    if (!vf || document.getElementById('m2FlowIntroBtn')) return;
    var lead = vf.querySelector('p.note.lead');
    if (!lead) return;
    lead.classList.add('m2-collapsed');
    var btn = h('button', {
      id: 'm2FlowIntroBtn',
      type: 'button',
      class: 'm2-disclosure-btn',
      'aria-expanded': 'false',
      text: 'About Options Flow ▾',
      onclick: function () {
        var hid = lead.classList.toggle('m2-collapsed');
        btn.setAttribute('aria-expanded', hid ? 'false' : 'true');
        btn.textContent = hid ? 'About Options Flow ▾' : 'Hide Info ▴';
      }
    });
    lead.parentElement.insertBefore(btn, lead);
  }

  /* 8. Market-Moving Reports (#calOverlay): Collapse verbose schedule note & keep row neat with OFFICIAL SCHEDULES + .info */
  function wireReportsMobile() {
    if (!mq.matches) return;
    var fCal = document.getElementById('fCal');
    if (!fCal || document.getElementById('m2ReportsNoteBtn')) return;
    var note = fCal.querySelector(':scope > p.note');
    if (!note) return;
    note.classList.add('m2-collapsed');
    var btn = h('button', {
      id: 'm2ReportsNoteBtn',
      type: 'button',
      class: 'm2-disclosure-btn m2-cal-disc',
      'aria-expanded': 'false',
      text: 'About Official Schedule ▾',
      onclick: function () {
        var hid = note.classList.toggle('m2-collapsed');
        btn.setAttribute('aria-expanded', hid ? 'false' : 'true');
        btn.textContent = hid ? 'About Official Schedule ▾' : 'Hide Schedule Info ▴';
      }
    });
    var h2 = fCal.querySelector(':scope > h2');
    if (h2) h2.appendChild(btn);
    else note.parentElement.insertBefore(btn, note);
  }

  /* 9. Alerts Modal: Collapse large "How these work" banner */
  function wireAlertsMobile() {
    if (!mq.matches) return;
    var honest = document.querySelector('.alerts-modal .alerts-honest');
    if (!honest || document.getElementById('m2AlertsNoteBtn')) return;
    honest.classList.add('m2-collapsed');
    var btn = h('button', {
      id: 'm2AlertsNoteBtn',
      type: 'button',
      class: 'm2-disclosure-btn',
      'aria-expanded': 'false',
      text: 'How alerts work ▾',
      onclick: function () {
        var hid = honest.classList.toggle('m2-collapsed');
        btn.setAttribute('aria-expanded', hid ? 'false' : 'true');
        btn.textContent = hid ? 'How alerts work ▾' : 'Hide alert info ▴';
      }
    });
    honest.parentElement.insertBefore(btn, honest);
  }

  /* 10. Community Board (#bdDrawer): Keep rules collapsed by default */
  function wireChatRules() {
    if (!mq.matches) return;
    var rules = document.querySelector('#bdDrawer details.bd-rules');
    if (rules && !rules.getAttribute('data-m2-wired')) {
      rules.setAttribute('data-m2-wired', '1');
      rules.removeAttribute('open');
    }
  }

  /* 11. Site Footer (footer.disc): Compact 1-line disclosure on mobile */
  function wireFooterCollapse() {
    if (!mq.matches) return;
    var foot = document.querySelector('footer.disc');
    if (!foot || document.getElementById('m2FootToggle')) return;
    var body = h('div', { class: 'm2-foot-body m2-collapsed' });
    while (foot.firstChild) {
      body.appendChild(foot.firstChild);
    }
    var btn = h('button', {
      id: 'm2FootToggle',
      type: 'button',
      class: 'm2-foot-toggle',
      'aria-expanded': 'false',
      text: 'Important Disclosures & Legal ▾',
      onclick: function () {
        var hid = body.classList.toggle('m2-collapsed');
        btn.setAttribute('aria-expanded', hid ? 'false' : 'true');
        btn.textContent = hid ? 'Important Disclosures & Legal ▾' : 'Hide Disclosures & Legal ▴';
      }
    });
    foot.appendChild(btn);
    foot.appendChild(body);
  }


  /* 12. Store: Single Category Row Section Switcher (Memberships | 66 Apps | Add-Ons | NFT Vault | Merch) */
  function wireStoreSections() {
    if (!mq.matches) return;
    var vs = document.getElementById('view-store');
    var bar = document.getElementById('stStickyBar');
    if (!vs || !bar) return;
    var jumpsWrap = bar.querySelector('.st-jumps');
    if (!jumpsWrap) return;

    if (!vs.getAttribute('data-m2-store')) {
      vs.setAttribute('data-m2-store', 'plans');
    }

    // Add NFT Vault pill once before Merch so every Store section is 1 tap away
    if (!document.getElementById('m2NftJump')) {
      var merchBtn = Array.from(jumpsWrap.querySelectorAll('.st-jump')).find(function (b) {
        return /^Merch/i.test((b.textContent || '').trim());
      });
      var nftBtn = h('button', {
        id: 'm2NftJump',
        type: 'button',
        class: 'st-jump gt-star',
        text: 'NFT Vault'
      });
      if (merchBtn) jumpsWrap.insertBefore(nftBtn, merchBtn);
      else jumpsWrap.appendChild(nftBtn);
    }

    function setActiveJump(activeBtn) {
      jumpsWrap.querySelectorAll('.st-jump').forEach(function (b) {
        b.classList.toggle('m2-st-on', b === activeBtn);
      });
    }

    var buttons = Array.from(jumpsWrap.querySelectorAll('.st-jump'));
    buttons.forEach(function (btn) {
      if (btn.getAttribute('data-m2-st-wired')) return;
      btn.setAttribute('data-m2-st-wired', '1');
      var txt = (btn.textContent || '').trim();
      var sec = 'merch';
      if (/^Memberships/i.test(txt)) sec = 'plans';
      else if (/^66 Apps/i.test(txt)) sec = 'apps';
      else if (/^Add-Ons/i.test(txt)) sec = 'addons';
      else if (/^NFT Vault/i.test(txt)) sec = 'nft';
      btn.setAttribute('data-m2-st-sec', sec);

      var isLocked = btn.hasAttribute('data-tier-lock') || btn.classList.contains('aq-tier-locked-btn');
      if (isLocked) return;

      // gt-star makes in-app back module ignore Store section switches (no bogus "Back to Store" pill / history push)
      btn.classList.add('gt-star');

      if (sec === 'merch') {
        // Unlocked Merch button: its onclick calls render() synchronously and schedules jumpTo('stMerch').
        // Set data-m2-store='merch' in capture phase BEFORE onclick rebuilds #stStickyBar, then cancel smooth scroll.
        btn.addEventListener('click', function () {
          if (btn.hasAttribute('data-tier-lock') || btn.classList.contains('aq-tier-locked-btn')) return;
          vs.setAttribute('data-m2-store', 'merch');
          setTimeout(function () {
            wireStoreSections();
            window.scrollTo({ top: 0, behavior: 'auto' });
          }, 20);
        }, true);
      } else {
        // Non-merch buttons only had jumpTo(...) in onclick; clear it so smooth scroll never fights our instant switch
        btn.onclick = null;
        btn.addEventListener('click', function () {
          vs.setAttribute('data-m2-store', sec);
          setActiveJump(btn);
          window.scrollTo({ top: 0, behavior: 'auto' });
        });
      }
    });

    // Always sync highlight to the current data-m2-store (survives Store render() rebuilds)
    var cur = vs.getAttribute('data-m2-store') || 'plans';
    var targetBtn = cur === 'merch'
      ? (jumpsWrap.querySelector('.st-jump-cat.on') || jumpsWrap.querySelector('[data-m2-st-sec="merch"]'))
      : jumpsWrap.querySelector('[data-m2-st-sec="' + cur + '"]');
    if (targetBtn) setActiveJump(targetBtn);
  }

  // Reset Store to plans whenever entered from another tab (so jumpToStore() always lands on visible plans)
  document.addEventListener('aq:tabshow', function (e) {
    if (!mq.matches) return;
    var name = e && (e.detail && typeof e.detail === 'object' ? e.detail.name : e.detail);
    if (name === 'store') {
      var vs = document.getElementById('view-store');
      if (vs) vs.setAttribute('data-m2-store', 'plans');
      setTimeout(wireStoreSections, 0);
    }
  });

  /* 13. More Sheet: Update stale Games subtitle to reflect all 7 games */
  function wireMoreSheet() {
    if (!mq.matches) return;
    var rows = document.querySelectorAll('.aqm-sheet .aqm-more-row');
    rows.forEach(function (row) {
      if (row.getAttribute('data-m2-sub-ok')) return;
      if (/Battleships, Risked/i.test(row.textContent || '')) {
        var sub = row.querySelector('.aqm-more-sub, small, span:last-of-type');
        // Find the exact text node/element holding the stale subtitle
        Array.from(row.querySelectorAll('*')).forEach(function (el) {
          if (el.children.length === 0 && /Battleships, Risked/i.test(el.textContent || '')) {
            el.textContent = '7 60 FPS Games: Theta TD, Jupiter, Debtris, Crush & Risk';
            row.setAttribute('data-m2-sub-ok', '1');
          }
        });
      }
    });
  }

  /* 14. Alerts: Put Check Now on the same compact row as Last checked */
  function wireAlertsRow() {
    if (!mq.matches) return;
    var modal = document.querySelector('.alerts-modal');
    if (!modal || modal.querySelector('.m2-al-status-row')) return;
    var status = modal.querySelector('.alerts-status');
    var checkBtn = Array.from(modal.querySelectorAll('button')).find(function (b) {
      return /^Check Now$/i.test((b.textContent || '').trim());
    });
    if (!status || !checkBtn) return;
    var row = h('div', { class: 'm2-al-status-row' });
    status.parentElement.insertBefore(row, status);
    row.appendChild(status);
    row.appendChild(checkBtn);
  }

  function runAll() {
    if (!mq.matches) return;
    wireHeaderChatBtn();
    wireMarketsMobile();
    wireTradeSegments();
    wireLearnShowMore();
    wireWhoInvests();
    wireFinderMobile();
    wireFlowMobile();
    wireReportsMobile();
    wireAlertsMobile();
    wireChatRules();
    wireFooterCollapse();
    wireStoreSections();
    wireMoreSheet();
    wireAlertsRow();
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
    }, 150);
  });
  mo.observe(document.documentElement, { childList: true, subtree: true });
})();
