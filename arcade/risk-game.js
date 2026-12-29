/* ApolloQLabs Games — RISK: Options War Room (v2.0 Controller)
   Prominent 3D Dice Battle Stage, Market Events, Put Hedge, Victory Ceremony & Rewards,
   Progression Track, War Room Badges + Vault Tie-In, Threat Telegraph & One-Screen Layout. */
(function () {
  'use strict';

  var PROGRESS_KEY = 'apolloqlabs.riskProgress.v1';
  var BADGES_KEY = 'apolloqlabs.practiceBadges.v1';

  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  function plural(n, singular, many) {
    return n + ' ' + (n === 1 ? singular : many);
  }

  function collectUnlockedCosmetics(wins) {
    var MapRef = window.AQRiskMap || {};
    var out = ['classic', 'obsidian'];
    (MapRef.PIECE_FINISHES || []).forEach(function (f) { if (wins >= f.wins && out.indexOf(f.id) === -1) out.push(f.id); });
    (MapRef.MAP_THEMES || []).forEach(function (t) { if (wins >= t.wins && out.indexOf(t.id) === -1) out.push(t.id); });
    return out;
  }

  function readLocalBadges() {
    try {
      var store = JSON.parse(localStorage.getItem(BADGES_KEY) || '{}') || {};
      var sc = getUserScope();
      return (store[sc] && store[sc].earned) ? store[sc].earned : {};
    } catch (_) { return {}; }
  }

  function loadProgress(StoreRef) {
    var local = { wins: 0, xp: 0, pieceFinish: 'classic', mapTheme: 'obsidian', cosmetics: ['classic', 'obsidian'] };
    try {
      var raw = JSON.parse(localStorage.getItem(PROGRESS_KEY) || '{}') || {};
      local = {
        wins: Math.max(0, Number(raw.wins) || 0),
        xp: Math.max(0, Number(raw.xp) || 0),
        pieceFinish: raw.pieceFinish || 'classic',
        mapTheme: raw.mapTheme || 'obsidian',
        cosmetics: Array.isArray(raw.cosmetics) ? raw.cosmetics : ['classic', 'obsidian']
      };
    } catch (_) {}
    if (StoreRef && typeof StoreRef.getRiskProgress === 'function') {
      try {
        var r = StoreRef.getRiskProgress();
        if (r && typeof r === 'object') {
          local.wins = Math.max(local.wins, Number(r.wins) || 0);
          local.xp = Math.max(local.xp, Number(r.xp) || 0);
          if (r.pieceFinish) local.pieceFinish = r.pieceFinish;
          if (r.mapTheme) local.mapTheme = r.mapTheme;
          var cos = {};
          local.cosmetics.concat(Array.isArray(r.cosmetics) ? r.cosmetics : []).forEach(function (c) { if (c) cos[c] = true; });
          local.cosmetics = Object.keys(cos);
        }
      } catch (_) {}
    }
    return local;
  }

  function saveProgress(p, StoreRef) {
    var cos = collectUnlockedCosmetics(p.wins || 0);
    p.cosmetics = cos;
    try { localStorage.setItem(PROGRESS_KEY, JSON.stringify(p)); } catch (_) {}
    try { if (window.AQPracticeBadges && typeof window.AQPracticeBadges.refresh === 'function') window.AQPracticeBadges.refresh(); window.dispatchEvent(new Event('aq:riskprogress')); } catch (_) {}
    if (StoreRef && typeof StoreRef.syncRiskProgress === 'function') {
      try {
        StoreRef.syncRiskProgress({
          wins: p.wins || 0,
          xp: p.xp || 0,
          pieceFinish: p.pieceFinish || 'classic',
          mapTheme: p.mapTheme || 'obsidian',
          cosmetics: cos,
          badges: readLocalBadges()
        });
      } catch (_) {}
    }
  }

  function getUserScope() {
    try { return (window.AQAuth && window.AQAuth.uid && window.AQAuth.uid()) || 'guest'; } catch (_) { return 'guest'; }
  }

  function awardWarRoomBadges(ids) {
    if (!ids || !ids.length) return [];
    var newly = [];
    try {
      var store = JSON.parse(localStorage.getItem(BADGES_KEY) || '{}') || {};
      var sc = getUserScope();
      if (!store[sc]) store[sc] = { earned: {}, masterAt: '' };
      if (!store[sc].earned) store[sc].earned = {};
      var now = new Date().toISOString();
      for (var i = 0; i < ids.length; i++) {
        var id = ids[i];
        if (!store[sc].earned[id]) {
          store[sc].earned[id] = now;
          newly.push(id);
        }
      }
      localStorage.setItem(BADGES_KEY, JSON.stringify(store));
      // Refresh Practice/Vault/Community badge UI & sync to Firestore if signed in
      if (window.AQPracticeBadges && typeof window.AQPracticeBadges.refresh === 'function') {
        window.AQPracticeBadges.refresh();
      }
    } catch (_) {}
    return newly;
  }

  function earnedBadgesHtml() {
    var earned = {};
    try {
      var store = JSON.parse(localStorage.getItem(BADGES_KEY) || '{}') || {};
      earned = (store[getUserScope()] && store[getUserScope()].earned) || {};
    } catch (_) {}
    var defs = window.AQRiskMap.WAR_ROOM_BADGES;
    var items = Object.keys(defs).filter(function (id) { return !!earned[id]; });
    return '<div class="rk-earned-badges">' + (items.length ? items.map(function (id) {
      return '<span class="rk-earned-badge" title="' + esc(defs[id].how) + '">' + esc(defs[id].icon + ' ' + defs[id].name) + '</span>';
    }).join('') : '<span class="rk-no-badges">Win a RISK match to earn War Room badges.</span>') + '</div>';
  }

  function mountRiskGame(mount, api) {
    var M = window.AQRiskMap;
    var E = window.AQRiskEngine;
    var R = window.AQRiskRenderer;
    var SFX = api && api.SFX;
    var Store = api && api.Store;

    var progress = loadProgress(Store);
    var cfg = {
      playerCount: 4,
      difficulty: 'normal',
      setupMode: 'quick',
      victoryMode: 'domination',
      optionsRules: true,
      humanColorIdx: 0,
      aiSpeed: 'normal'
    };

    var state = E.createGame(cfg);
    var SAVE_KEY = 'aq_risk_campaign_v1';
    var saveTimer = 0;
    try {
      var savedCampaign = JSON.parse(localStorage.getItem(SAVE_KEY) || 'null');
      if (savedCampaign && savedCampaign.state && savedCampaign.state.players && savedCampaign.state.territories && savedCampaign.state.phase !== 'gameover') {
        cfg = Object.assign({}, cfg, savedCampaign.cfg || {});
        state = savedCampaign.state;
        if (!state.season) { state.season = 1; state.seasonsTotal = 4; state.seasonWins = state.players.map(function () { return 0; }); state.seasonWinner = -1; }
      }
    } catch (_) {}
    function autosaveCampaign(force) {
      try {
        if (state.phase === 'gameover') { localStorage.removeItem(SAVE_KEY); return; }
        var now = Date.now();
        if (!force && now - saveTimer < 700) return;
        saveTimer = now;
        localStorage.setItem(SAVE_KEY, JSON.stringify({ cfg: cfg, state: state, savedAt: now }));
      } catch (_) {}
    }
    var selectedId = null;
    var attackTargetId = null;
    var fortifyTargetId = null;
    var hoverId = null;
    var deployStep = 1;
    var lastDiceView = null;
    var diceAnimRaf = 0;
    var diceAnimStart = 0;
    var diceRolling = false;
    var selectedCardIdxs = [];
    var mobileTab = 'actions';
    var aiTimer = 0;
    var recordedWin = false;
    var lastVictoryPayload = null;
    var destroyed = false;

    function playSound(name) {
      if (!SFX) return;
      try {
        if (name === 'dice' && SFX.shoot) SFX.shoot();
        else if (name === 'hit' && SFX.hit) SFX.hit();
        else if (name === 'capture' && SFX.boom) SFX.boom();
        else if (name === 'deploy' && SFX.coin) SFX.coin();
        else if (name === 'card' && SFX.powerup) SFX.powerup();
        else if (name === 'win' && SFX.win) SFX.win();
        else if (name === 'lose' && SFX.lose) SFX.lose();
        else if (SFX.click) SFX.click();
      } catch (_) {}
    }

    // ===== BUILD ONE-SCREEN WAR ROOM DOM (ZERO INLINE STYLE ATTRIBUTES — 100% CSP SAFE) =====
    mount.innerHTML =
      '<div class="rk-root" id="rkRoot" data-mtab="actions">' +
        '<div class="rk-top">' +
          '<div class="rk-phase-wrap">' +
            '<span class="rk-phase-badge" id="rkPhaseBadge">DEPLOY</span>' +
            '<span class="rk-phase-prompt" id="rkPhasePrompt">Place your Contracts on any market you control.</span>' +
          '</div>' +
          '<div class="rk-top-actions">' +
            '<button type="button" class="aqa-gbtn rk-event-pill" id="rkEventBtn" title="Active Market Event">📈 Event</button>' +
            '<button type="button" class="aqa-gbtn" id="rkCardsBtn">🃏 Cards (<span id="rkCardsCount">0</span>)</button>' +
            '<button type="button" class="aqa-gbtn" id="rkFastAiBtn">⚡ AI: Normal</button>' +
            '<button type="button" class="aqa-gbtn" id="rkRulesBtn">📖 Rules</button>' +
            '<button type="button" class="aqa-gbtn aqa-gbtn-gold" id="rkNewMatchBtn">⚙ New Match</button>' +
          '</div>' +
        '</div>' +

        '<div class="aq-char-strip"><span class="aq-char you">Joe</span><span class="aq-char-vs">vs</span><span class="aq-char">AKI</span><span class="aq-char-vs">vs</span><span class="aq-char">Joey</span><span class="aq-char-vs">vs</span><span class="aq-char">Jen</span><span class="aq-char ultra">🤖 ULTRA assistant</span><span class="aq-char-save" id="rkSeasonTag">Season 1/4 · Auto-saved</span></div>' +
        '<div class="rk-body">' +
          '<div class="rk-board-col">' +
            '<div class="rk-canvas-wrap" id="rkCanvasWrap">' +
              '<canvas id="rkCanvas" class="rk-canvas"></canvas>' +
              '<div class="rk-battle-stage" id="rkBattleStage" hidden></div>' +
              '<div class="rk-zoom-tools">' +
                '<button type="button" class="aqa-gbtn rk-zbtn" id="rkZoomIn" aria-label="Zoom in">+</button>' +
                '<button type="button" class="aqa-gbtn rk-zbtn" id="rkZoomOut" aria-label="Zoom out">−</button>' +
                '<button type="button" class="aqa-gbtn rk-zbtn" id="rkZoomFit" aria-label="Fit world map">Fit</button>' +
              '</div>' +
            '</div>' +
            '<div class="rk-bloc-jump" id="rkBlocJump" role="navigation" aria-label="Jump to market bloc">' +
              '<button type="button" class="aqa-gbtn rk-bj-btn" data-bloc="na">Wall St</button>' +
              '<button type="button" class="aqa-gbtn rk-bj-btn" data-bloc="sa">LatAm</button>' +
              '<button type="button" class="aqa-gbtn rk-bj-btn" data-bloc="eu">London</button>' +
              '<button type="button" class="aqa-gbtn rk-bj-btn" data-bloc="af">EMEA</button>' +
              '<button type="button" class="aqa-gbtn rk-bj-btn" data-bloc="as">Asia-Pac</button>' +
              '<button type="button" class="aqa-gbtn rk-bj-btn" data-bloc="au">Pacific</button>' +
            '</div>' +
            '<div class="rk-hover-bar" id="rkHoverBar">Hover or tap any market to inspect Contracts, continent bonus &amp; sea lanes.</div>' +
          '</div>' +

          '<div class="rk-mob-tabs" role="tablist">' +
            '<button type="button" class="aqa-gbtn rk-mob-tab active" data-mtab="actions">🎲 Battle &amp; Dice</button>' +
            '<button type="button" class="aqa-gbtn rk-mob-tab" data-mtab="log">📜 Chronicle</button>' +
            '<button type="button" class="aqa-gbtn rk-mob-tab" data-mtab="desks">🏛 Desks</button>' +
          '</div>' +

          '<aside class="rk-side">' +
            '<section class="rk-panel rk-panel-desks" data-mpanel="desks">' +
              '<div class="rk-panel-hd"><span>TRADING DESKS</span><span id="rkTurnBadge">Turn 1</span></div>' +
              '<div class="rk-players" id="rkPlayers"></div>' +
            '</section>' +

            '<section class="rk-panel rk-panel-tray" data-mpanel="actions">' +
              '<div class="rk-panel-hd"><span id="rkTrayTitle">COMMAND TRAY</span><span id="rkSetVal">Next Set: +4</span></div>' +
              '<div class="rk-tray-body" id="rkTrayBody"></div>' +
            '</section>' +

            '<section class="rk-panel rk-panel-intel" data-mpanel="intel">' +
              '<div class="rk-panel-hd"><span>MARKET BLOC CONTROL</span><span id="rkBlocHeld">0/6 Blocs</span></div>' +
              '<div class="rk-bloc-grid" id="rkBlocGrid"></div>' +
              '<div class="rk-market-card" id="rkMarketCard"></div>' +
            '</section>' +

            '<section class="rk-panel rk-panel-log" data-mpanel="log">' +
              '<div class="rk-panel-hd"><span>BATTLE CHRONICLE</span><span id="rkLogCount">0 events</span></div>' +
              '<div class="rk-log-list" id="rkLogList"></div>' +
            '</section>' +

            '<section class="rk-panel rk-panel-rank" data-mpanel="rank">' +
              '<div class="rk-rank-strip" id="rkRankStrip"></div>' +
            '</section>' +
          '</aside>' +
        '</div>' +

        '<div class="rk-modal-back" id="rkModalBack" hidden>' +
          '<div class="rk-modal" id="rkModal" role="dialog" aria-modal="true"></div>' +
        '</div>' +
      '</div>';

    var rootEl = mount.querySelector('#rkRoot');
    var canvas = mount.querySelector('#rkCanvas');
    var phaseBadgeEl = mount.querySelector('#rkPhaseBadge');
    var phasePromptEl = mount.querySelector('#rkPhasePrompt');
    var eventBtnEl = mount.querySelector('#rkEventBtn');
    var cardsCountEl = mount.querySelector('#rkCardsCount');
    var fastAiBtnEl = mount.querySelector('#rkFastAiBtn');
    var turnBadgeEl = mount.querySelector('#rkTurnBadge');
    var playersEl = mount.querySelector('#rkPlayers');
    var trayTitleEl = mount.querySelector('#rkTrayTitle');
    var setValEl = mount.querySelector('#rkSetVal');
    var trayBodyEl = mount.querySelector('#rkTrayBody');
    var logCountEl = mount.querySelector('#rkLogCount');
    var logListEl = mount.querySelector('#rkLogList');
    var blocHeldEl = mount.querySelector('#rkBlocHeld');
    var blocGridEl = mount.querySelector('#rkBlocGrid');
    var marketCardEl = mount.querySelector('#rkMarketCard');
    var rankStripEl = mount.querySelector('#rkRankStrip');
    var canvasWrapEl = mount.querySelector('#rkCanvasWrap');
    var hoverBarEl = mount.querySelector('#rkHoverBar');
    var modalBackEl = mount.querySelector('#rkModalBack');
    var modalEl = mount.querySelector('#rkModal');
    var battleStageEl = mount.querySelector('#rkBattleStage');
    var stopConfetti = null;

    var renderer = R.create(canvas);
    renderer.setCosmetics(progress.pieceFinish, progress.mapTheme);
    renderer.start();

    // ===== 3D DICE ANIMATION LOOP =====
    function stopDiceAnim() {
      if (diceAnimRaf) cancelAnimationFrame(diceAnimRaf);
      diceAnimRaf = 0;
    }

    function getStageMeta() {
      var fId = (selectedId && attackTargetId) ? selectedId : (lastDiceView ? lastDiceView.fromId : null);
      var tId = (selectedId && attackTargetId) ? attackTargetId : (lastDiceView ? lastDiceView.toId : null);
      if (!fId || !tId) return null;
      var ft = state.territories[fId], tt = state.territories[tId];
      if (!ft || !tt) return null;
      var atkOwner = state.players[lastDiceView && lastDiceView.fromId === fId ? lastDiceView.attackerIdx : ft.owner];
      var defOwner = state.players[lastDiceView && lastDiceView.toId === tId ? lastDiceView.defenderIdx : tt.owner];
      return {
        atkOwner: atkOwner,
        defOwner: defOwner,
        atkTroops: ft.troops,
        defTroops: tt.troops,
        finish: progress.pieceFinish
      };
    }

    function drawDiceCanvas(prog) {
      var meta = getStageMeta();
      var sc = battleStageEl ? battleStageEl.querySelector('#rkStageDiceCanvas') : null;
      if (sc && R.render3DDiceTray) R.render3DDiceTray(sc, lastDiceView, prog, meta);
      var dc = trayBodyEl.querySelector('#rkDiceCanvas');
      if (dc && R.render3DDiceTray) R.render3DDiceTray(dc, lastDiceView, prog, null);
    }

    var mobileQuery = window.matchMedia('(max-width: 900px)');
    function isMobileLayout() { return mobileQuery.matches; }

    function renderBattleStage() {
      if (!battleStageEl) return;
      var show = !isMobileLayout() && state.phase === 'attack' && state.currentPlayer === 0 && !!(selectedId && attackTargetId && state.territories[selectedId].troops >= 2);
      if (!show) {
        battleStageEl.hidden = true;
        battleStageEl.innerHTML = '';
        return;
      }
      var ft = state.territories[selectedId];
      var tt = state.territories[attackTargetId];
      var atkP = state.players[ft.owner];
      var defP = state.players[tt.owner];
      var wpct = Math.round(E.winProbability(ft.troops, tt.troops) * 100);
      var pCls = wpct >= 70 ? 'high' : (wpct >= 45 ? 'mid' : 'low');
      var resPill = (lastDiceView && lastDiceView.fromId === selectedId && lastDiceView.toId === attackTargetId)
        ? ('<span class="rk-stage-res">Last Roll: Atk -' + lastDiceView.atkLosses + ' · Def -' + lastDiceView.defLosses + '</span>')
        : ('<span class="rk-prob ' + pCls + '">Win Probability: ' + wpct + '%</span>');
      var canHedge = !!(state.optionsRules && !state.hedgeUsedThisTurn);

      // Pick a dock corner/edge that does NOT cover the two fighting territories!
      var posKey = 'bc';
      try {
        var wrapRect = canvasWrapEl ? canvasWrapEl.getBoundingClientRect() : null;
        var aDef = M.BY_ID[selectedId], bDef = M.BY_ID[attackTargetId];
        if (wrapRect && wrapRect.width > 0 && wrapRect.height > 0 && aDef && bDef) {
          var aPt = renderer.mapToScreen(aDef.cx, aDef.cy);
          var bPt = renderer.mapToScreen(bDef.cx, bDef.cy);
          var ax = aPt.x - wrapRect.left, ay = aPt.y - wrapRect.top;
          var bx = bPt.x - wrapRect.left, by = bPt.y - wrapRect.top;
          var sw = Math.min(600, wrapRect.width - 24);
          var sh = 242;
          var pad = 12;
          var cands = [
            { k: 'bc', x1: (wrapRect.width - sw) * 0.5, y1: wrapRect.height - sh - pad },
            { k: 'tc', x1: (wrapRect.width - sw) * 0.5, y1: pad },
            { k: 'br', x1: wrapRect.width - sw - pad,   y1: wrapRect.height - sh - pad },
            { k: 'bl', x1: pad,                         y1: wrapRect.height - sh - pad },
            { k: 'tr', x1: wrapRect.width - sw - pad,   y1: pad },
            { k: 'tl', x1: pad,                         y1: pad }
          ];
          var bestScore = Infinity;
          for (var ci = 0; ci < cands.length; ci++) {
            var cnd = cands[ci];
            var x2 = cnd.x1 + sw, y2 = cnd.y1 + sh;
            function pen(px, py) {
              var dx = Math.max(cnd.x1 - 52 - px, 0, px - (x2 + 52));
              var dy = Math.max(cnd.y1 - 52 - py, 0, py - (y2 + 52));
              return (dx === 0 && dy === 0) ? 1000 : 0;
            }
            var scVal = pen(ax, ay) + pen(bx, by) + ci * 0.1;
            if (scVal < bestScore) { bestScore = scVal; posKey = cnd.k; }
          }
        }
      } catch (_) {}
      battleStageEl.setAttribute('data-pos', posKey);
      var aObj = M.BY_ID[selectedId], bObj = M.BY_ID[attackTargetId];
      var aLbl = esc(aObj.optLabel || aObj.short) + (aObj.ticker ? ' <em class="rk-stage-tick">' + esc(aObj.ticker) + '</em>' : '');
      var bLbl = esc(bObj.optLabel || bObj.short) + (bObj.ticker ? ' <em class="rk-stage-tick">' + esc(bObj.ticker) + '</em>' : '');

      battleStageEl.hidden = false;
      battleStageEl.innerHTML =
        '<div class="rk-stage-hd">' +
          '<span class="rk-stage-side"><span class="rk-dot-inline rk-c-' + esc(atkP.id) + '"></span><strong>' + aLbl + '</strong> (' + ft.troops + ')</span>' +
          '<span class="rk-stage-vs">⚔ CLASH ⚔</span>' +
          '<span class="rk-stage-side"><strong>' + bLbl + '</strong> (' + tt.troops + ') <span class="rk-dot-inline rk-c-' + esc(defP.id) + '"></span></span>' +
          '<button type="button" class="aqa-gbtn rk-stage-x" id="rkStageClose" aria-label="Close battle stage">✕</button>' +
        '</div>' +
        '<canvas id="rkStageDiceCanvas" class="rk-stage-dice"></canvas>' +
        '<div class="rk-stage-ft">' +
          resPill +
          '<div class="rk-stage-btns">' +
            '<button type="button" class="aqa-gbtn aqa-gbtn-gold" id="rkStageRollBtn">🎲 Roll Once</button>' +
            '<button type="button" class="aqa-gbtn rk-btn-blitz" id="rkStageBlitzBtn">⚡ Blitz</button>' +
            (state.optionsRules ? '<button type="button" class="aqa-gbtn" id="rkStageHedgeBtn"' + (canHedge ? '' : ' disabled') + '>🛡️ Hedge</button>' : '') +
            '<button type="button" class="aqa-gbtn" id="rkStageFortifyBtn">Fortify →</button>' +
          '</div>' +
        '</div>';

      drawDiceCanvas(diceRolling ? 0.5 : 1);
      battleStageEl.querySelector('#rkStageClose').addEventListener('click', function () {
        attackTargetId = null;
        renderAll();
      });
      battleStageEl.querySelector('#rkStageRollBtn').addEventListener('click', function () { executeHumanBattle(false); });
      battleStageEl.querySelector('#rkStageBlitzBtn').addEventListener('click', function () { executeHumanBattle(true); });
      battleStageEl.querySelector('#rkStageFortifyBtn').addEventListener('click', function () {
        E.endAttackPhase(state);
        selectedId = null;
        attackTargetId = null;
        playSound('click');
        renderAll();
      });
      var sh = battleStageEl.querySelector('#rkStageHedgeBtn');
      if (sh) sh.addEventListener('click', function () {
        var hr = E.hedgeTerritory(state, selectedId);
        if (hr.ok) { playSound('card'); renderer.spawnDeployPulse(selectedId, '#f0b93a', '🛡️'); renderAll(); }
      });
    }

    function animate3DDice(durationMs) {
      stopDiceAnim();
      var dur = durationMs || 420;
      diceAnimStart = performance.now();
      diceRolling = true;
      function step(now) {
        if (destroyed) return;
        var p = Math.min(1, (now - diceAnimStart) / dur);
        drawDiceCanvas(p);
        if (p < 1) {
          diceAnimRaf = requestAnimationFrame(step);
        } else {
          diceRolling = false;
          diceAnimRaf = 0;
        }
      }
      diceAnimRaf = requestAnimationFrame(step);
    }

    // ===== SYNC RENDERER HIGHLIGHTS =====
    function syncRenderer() {
      renderer.ui.state = state;
      renderer.ui.hoverId = hoverId;
      renderer.ui.selectedId = selectedId;
      renderer.ui.targetId = attackTargetId || fortifyTargetId;
      renderer.ui.validTargets = {};
      renderer.ui.validFortify = {};
      renderer.ui.highlightOwned = (state.currentPlayer === 0 && (state.phase === 'deploy' || state.phase === 'setup_reinforce' || state.phase === 'setup_capital'));

      if (state.currentPlayer === 0 && state.phase === 'attack' && selectedId) {
        var foes = E.getAdjacentEnemies(state, selectedId);
        for (var i = 0; i < foes.length; i++) renderer.ui.validTargets[foes[i]] = true;
      }
      if (state.currentPlayer === 0 && state.phase === 'fortify' && selectedId) {
        var mine = E.ownedTerritories(state, 0);
        for (var j = 0; j < mine.length; j++) {
          if (mine[j] !== selectedId && E.areConnectedFriendly(state, selectedId, mine[j])) {
            renderer.ui.validFortify[mine[j]] = true;
          }
        }
      }
    }

    function renderIntelPanel() {
      if (blocGridEl) {
        var heldBlocs = 0;
        var html = '';
        for (var i = 0; i < M.CONTINENTS.length; i++) {
          var c = M.CONTINENTS[i];
          var list = M.CONT_TERRITORIES[c.id] || [];
          var mine = 0;
          for (var j = 0; j < list.length; j++) {
            if (state.territories[list[j]] && state.territories[list[j]].owner === 0) mine++;
          }
          var full = mine === list.length && list.length > 0;
          if (full) heldBlocs++;
          var near = !full && mine >= list.length - 1 && list.length > 0;
          html +=
            '<div class="rk-bloc-item' + (full ? ' is-full' : (near ? ' is-near' : '')) + '">' +
              '<div class="rk-bloc-top"><span class="rk-bloc-name">' + esc(c.name) + '</span><span class="rk-bloc-stat">' + mine + '/' + list.length + ' <b>+' + c.bonus + '</b></span></div>' +
              '<progress class="rk-bloc-prog" value="' + mine + '" max="' + list.length + '"></progress>' +
            '</div>';
        }
        blocGridEl.innerHTML = html;
        if (blocHeldEl) blocHeldEl.textContent = heldBlocs + '/' + M.CONTINENTS.length + ' Blocs';
      }

      if (marketCardEl) {
        var fid = hoverId || attackTargetId || selectedId || 'eastern_us';
        var def = M.BY_ID[fid];
        var td = def ? state.territories[fid] : null;
        var cont = def ? M.CONT_BY_ID[def.continent] : null;
        var own = (td && td.owner >= 0) ? state.players[td.owner] : null;
        var ev = state.optionsRules ? state.currentEvent : null;
        var mHtml = '';
        if (def && td) {
          mHtml +=
            '<div class="rk-mc-row">' +
              '<span class="rk-mc-name">' + esc(def.optLabel || def.name) + '</span>' +
              (def.ticker ? '<span class="rk-mc-tick">' + esc(def.ticker) + '</span>' : '') +
            '</div>' +
            '<div class="rk-mc-desk">' + esc(def.name) + (def.desk ? (' · ' + esc(def.desk)) : '') + '</div>' +
            '<div class="rk-mc-meta">' +
              (own ? ('<span class="rk-dot-inline rk-c-' + esc(own.id) + '"></span>' + esc(own.name)) : 'Unclaimed') +
              ' · <strong>' + esc(M.formatPieces(td.troops)) + '</strong>' +
            '</div>';
        }
        if (ev) {
          mHtml += '<div class="rk-mc-ev"><strong>⚡ ' + esc(ev.name) + ':</strong> ' + esc(ev.desc) + '</div>';
        }
        marketCardEl.innerHTML = mHtml;
      }

      if (rankStripEl) {
        var ri = M.getRankForXp(progress.xp);
        var curMin = ri.current.minXp;
        var nextXp = ri.next ? ri.next.minXp : Math.max(progress.xp, curMin + 1);
        var val = ri.next ? Math.max(0, progress.xp - curMin) : 1;
        var max = ri.next ? Math.max(1, nextXp - curMin) : 1;
        var signedIn = getUserScope() !== 'guest';
        rankStripEl.innerHTML =
          '<div class="rk-rs-top">' +
            '<span class="rk-rs-rank">' + esc(ri.current.icon + ' ' + ri.current.name) + '</span>' +
            '<span class="rk-rs-meta">' + plural(progress.wins, 'Win', 'Wins') + ' · <em class="rk-sync-tag' + (signedIn ? ' is-synced' : '') + '">' + (signedIn ? 'Cloud Sync' : 'Guest') + '</em></span>' +
          '</div>' +
          '<progress class="rk-rs-prog" value="' + val + '" max="' + max + '"></progress>' +
          '<div class="rk-rs-xp">' + progress.xp + (ri.next ? (' / ' + nextXp + ' XP to ' + esc(ri.next.name)) : ' XP · Max Rank') + '</div>';
      }
    }

    function updateHoverBar() {
      var id = hoverId || attackTargetId || selectedId;
      if (!id || !M.BY_ID[id]) {
        hoverBarEl.textContent = 'Hover or tap any market to inspect Contracts, continent bonus & sea lanes.';
        return;
      }
      var def = M.BY_ID[id];
      var td = state.territories[id];
      var cont = M.CONT_BY_ID[def.continent];
      var owner = td.owner >= 0 ? state.players[td.owner] : null;
      var hedged = !!(state.optionsRules && state.hedges && state.hedges[id] && state.hedges[id].active);
      var piecesTxt = M.formatPieces(td.troops);
      renderIntelPanel();
      hoverBarEl.innerHTML =
        '<strong>' + esc(def.optLabel || def.name) + '</strong>' + (def.ticker ? ' <span class="rk-hb-tick">' + esc(def.ticker) + '</span>' : '') +
        ' · <em>' + esc(def.name) + '</em>' +
        ' (' + esc(cont.name) + ' +' + cont.bonus + ') · ' +
        (owner ? ('<span class="rk-dot-inline rk-c-' + esc(owner.id) + '"></span>' + esc(owner.name)) : 'Unclaimed') +
        ' · <strong>' + td.troops + '</strong> (' + esc(piecesTxt) + ')' +
        (td.isCapital ? ' · ★ Headquarters' : '') +
        (hedged ? ' · 🛡️ Put Hedged' : '');
    }

    function renderPhaseBar() {
      var p = state.players[state.currentPlayer];
      var isHuman = p && p.isHuman;
      var ph = state.phase;
      var badge = 'DEPLOY';
      var cls = 'deploy';
      var prompt = '';

      if (ph === 'gameover') {
        var wp = state.players[state.winner];
        badge = wp && wp.isHuman ? 'VICTORY' : 'DEFEAT';
        cls = wp && wp.isHuman ? 'victory' : 'attack';
        prompt = wp ? (wp.name + ' dominates the Global Options War Room!') : 'Match Complete.';
      } else if (!isHuman) {
        badge = 'AI TURN';
        cls = 'ai';
        prompt = p.name + ' (' + p.colorName + ') is executing orders...';
      } else if (ph === 'setup_claim') {
        badge = 'CLAIM';
        cls = 'deploy';
        prompt = 'SETUP: Tap any unclaimed market to establish a desk.';
      } else if (ph === 'setup_reinforce') {
        badge = 'SETUP';
        cls = 'deploy';
        prompt = 'SETUP: Place 1 starting Contract (' + p.setupPool + ' left) on any owned market.';
      } else if (ph === 'setup_capital') {
        badge = 'HQ';
        cls = 'deploy';
        prompt = 'CAPITAL CONQUEST: Tap an owned market to place your Headquarters (+3 Contracts).';
      } else if (ph === 'deploy') {
        badge = 'DEPLOY';
        cls = 'deploy';
        prompt = p.cards.length >= 5
          ? 'MANDATORY TRADE: Open Cards (5+ held) and trade a set before deploying!'
          : 'DEPLOY: Place ' + state.reinforcements + ' Contracts — click any market you control.';
      } else if (ph === 'attack') {
        badge = 'ATTACK';
        cls = 'attack';
        if (!selectedId) prompt = 'ATTACK: Select one of your markets (2+ Contracts), then an adjacent rival.';
        else if (!attackTargetId) prompt = 'ATTACK FROM ' + (M.BY_ID[selectedId].optLabel || M.BY_ID[selectedId].short).toUpperCase() + ': Tap a glowing rival neighbor.';
        else prompt = 'BATTLE READY: ' + (M.BY_ID[selectedId].optLabel || M.BY_ID[selectedId].short) + ' → ' + (M.BY_ID[attackTargetId].optLabel || M.BY_ID[attackTargetId].short) + ' — Roll 3D Dice or Blitz!';
      } else if (ph === 'conquer_advance') {
        badge = 'ADVANCE';
        cls = 'capture';
        prompt = 'MARKET CAPTURED! Choose how many Contracts to advance into ' + (M.BY_ID[state.pendingAdvance.toId].optLabel || M.BY_ID[state.pendingAdvance.toId].name) + '.';
      } else if (ph === 'fortify') {
        badge = 'FORTIFY';
        cls = 'fortify';
        prompt = 'FORTIFY (' + (state.fortifiesLeft || 1) + ' left): Move Contracts between connected markets or End Turn.';
      }

      phaseBadgeEl.textContent = badge;
      phaseBadgeEl.className = 'rk-phase-badge ' + cls;
      phasePromptEl.textContent = prompt;
      cardsCountEl.textContent = String(state.players[0].cards.length);
      fastAiBtnEl.textContent = aiSpeedLabel();

      if (state.optionsRules && state.currentEvent) {
        eventBtnEl.hidden = false;
        eventBtnEl.textContent = state.currentEvent.icon + ' ' + state.currentEvent.name;
        eventBtnEl.title = state.currentEvent.desc;
      } else {
        eventBtnEl.hidden = true;
      }
    }

    function renderPlayers() {
      turnBadgeEl.textContent = 'Season ' + (state.season || 1) + '/' + (state.seasonsTotal || 4) + ' · Turn ' + state.turn + ' · ' + (state.victoryMode === 'capital' ? 'Capital' : 'Domination');
      var seasonTag = mount.querySelector('#rkSeasonTag');
      if (seasonTag) seasonTag.textContent = 'Season ' + (state.season || 1) + '/' + (state.seasonsTotal || 4) + ' · Auto-saved';
      var html = '';
      for (var i = 0; i < state.players.length; i++) {
        var pl = state.players[i];
        var sum = E.getPlayerSummary(state, i);
        var active = (state.currentPlayer === i && state.phase !== 'gameover');
        html +=
          '<div class="rk-p-row' + (active ? ' active' : '') + (pl.eliminated ? ' dead' : '') + '">' +
            '<span class="rk-p-swatch rk-c-' + esc(pl.id) + '">' + esc(pl.emblem) + '</span>' +
            '<div class="rk-p-info">' +
              '<div class="rk-p-name">' + esc(pl.name) + (pl.isHuman ? ' <span class="rk-you">(You)</span>' : '') + '</div>' +
              '<div class="rk-p-meta">★ ' + ((state.seasonWins && state.seasonWins[i]) || 0) + ' · 🗺 ' + sum.territories + ' · ⚔ ' + sum.troops + (sum.continents.length ? (' · +' + sum.continents.reduce(function (a, c) { return a + c.bonus; }, 0)) : '') + '</div>' +
            '</div>' +
            '<div class="rk-p-cards" title="Market Cards">🃏 ' + sum.cards + '</div>' +
          '</div>';
      }
      playersEl.innerHTML = html;
    }

    function renderTray() {
      setValEl.textContent = 'Next Set: +' + M.tradeInValue(state.tradeCount);
      var p = state.players[state.currentPlayer];
      var ph = state.phase;

      if (ph === 'gameover') {
        trayTitleEl.textContent = 'MATCH COMPLETE';
        var wp = state.players[state.winner];
        trayBodyEl.innerHTML =
          '<div class="rk-tray-msg">' +
            '<strong>' + esc(wp ? wp.name : 'Match') + '</strong> won in ' + state.turn + ' turns!' +
          '</div>' +
          '<div class="rk-btn-row">' +
            '<button type="button" class="aqa-gbtn aqa-gbtn-gold" id="rkShowWinBtn">🏆 Victory Ceremony</button>' +
            '<button type="button" class="aqa-gbtn" id="rkQuickRematchBtn">↻ Rematch</button>' +
          '</div>';
        trayBodyEl.querySelector('#rkShowWinBtn').addEventListener('click', function () { openModal('gameover'); });
        trayBodyEl.querySelector('#rkQuickRematchBtn').addEventListener('click', function () { startNewMatch(cfg); });
        return;
      }

      if (!p.isHuman) {
        trayTitleEl.textContent = p.name.toUpperCase() + ' TURN';
        trayBodyEl.innerHTML =
          '<canvas id="rkDiceCanvas" class="rk-dice-canvas"></canvas>' +
          '<div class="rk-tray-sub">' + (lastDiceView ? (esc((M.BY_ID[lastDiceView.fromId].optLabel || M.BY_ID[lastDiceView.fromId].short)) + ' → ' + esc((M.BY_ID[lastDiceView.toId].optLabel || M.BY_ID[lastDiceView.toId].short)) + ' · Atk -' + lastDiceView.atkLosses + ', Def -' + lastDiceView.defLosses) : 'Rival desk analyzing global liquidity...') + '</div>';
        drawDiceCanvas(1);
        return;
      }

      if (ph === 'setup_claim' || ph === 'setup_reinforce' || ph === 'setup_capital') {
        trayTitleEl.textContent = ph === 'setup_capital' ? 'PLACE HEADQUARTERS' : 'MANUAL SETUP';
        trayBodyEl.innerHTML =
          '<div class="rk-tray-msg">' +
            (ph === 'setup_capital' ? 'Tap any market you control to place your Headquarters (+3 Contracts).' : 'Tap the map to claim markets &amp; deploy starting Contracts.') +
          '</div>' +
          (ph !== 'setup_capital' ? '<button type="button" class="aqa-gbtn aqa-gbtn-gold" id="rkAutoSetupBtn">⚡ Auto-Finish Setup</button>' : '');
        var autoBtn = trayBodyEl.querySelector('#rkAutoSetupBtn');
        if (autoBtn) autoBtn.addEventListener('click', function () {
          E.autoFinishSetup(state);
          playSound('deploy');
          renderAll();
          scheduleAi();
        });
        return;
      }

      if (ph === 'deploy') {
        trayTitleEl.textContent = 'DEPLOY CONTRACTS';
        var b = state.reinforceBreakdown || { base: 3, continentBonus: 0, eventBonus: 0 };
        var canTrade = !!M.findBestCardSet(state.players[0].cards);
        var mustTrade = state.players[0].cards.length >= 5;
        trayBodyEl.innerHTML =
          '<div class="rk-deploy-box">' +
            '<div class="rk-deploy-num">' + state.reinforcements + '</div>' +
            '<div class="rk-deploy-info">' +
              '<strong>Contracts to Place</strong>' +
              '<span>Base +' + b.base + (b.continentBonus ? (' · Continents +' + b.continentBonus) : '') + (b.eventBonus ? (' · Event +' + b.eventBonus) : '') + '</span>' +
            '</div>' +
          '</div>' +
          '<div class="rk-btn-row">' +
            '<button type="button" class="aqa-gbtn' + (deployStep === 1 ? ' aqa-gbtn-gold' : '') + '" data-dstep="1">+1</button>' +
            '<button type="button" class="aqa-gbtn' + (deployStep === 5 ? ' aqa-gbtn-gold' : '') + '" data-dstep="5">+5</button>' +
            '<button type="button" class="aqa-gbtn' + (deployStep === 999 ? ' aqa-gbtn-gold' : '') + '" id="rkDeployAllBtn" data-dstep="999">Deploy All</button>' +
          '</div>' +
          (canTrade ? '<button type="button" class="aqa-gbtn aqa-gbtn-gold" id="rkOpenCardsNow">' + (mustTrade ? '⚠ Trade Card Set Required' : '🃏 Trade Card Set (+' + M.tradeInValue(state.tradeCount) + ')') + '</button>' : '');

        trayBodyEl.querySelectorAll('[data-dstep]').forEach(function (btn) {
          btn.addEventListener('click', function () {
            deployStep = Number(btn.getAttribute('data-dstep')) || 1;
            playSound('click');
            renderTray();
      renderBattleStage();
          });
        });
        var oc = trayBodyEl.querySelector('#rkOpenCardsNow');
        if (oc) oc.addEventListener('click', function () { openModal('cards'); });
        return;
      }

      if (ph === 'conquer_advance' && state.pendingAdvance) {
        var adv = state.pendingAdvance;
        trayTitleEl.textContent = 'ADVANCE CONTRACTS';
        trayBodyEl.innerHTML =
          '<div class="rk-tray-msg"><strong>' + esc((M.BY_ID[adv.toId].optLabel || M.BY_ID[adv.toId].name)) + '</strong> captured! Advance Contracts from ' + esc((M.BY_ID[adv.fromId].optLabel || M.BY_ID[adv.fromId].short)) + ':</div>' +
          '<div class="rk-slider-row">' +
            '<input type="range" id="rkAdvRange" min="' + adv.min + '" max="' + adv.max + '" value="' + adv.max + '">' +
            '<span class="rk-slider-val" id="rkAdvVal">' + adv.max + '</span>' +
          '</div>' +
          '<button type="button" class="aqa-gbtn aqa-gbtn-gold" id="rkConfirmAdvBtn">Confirm Advance</button>';
        var rng = trayBodyEl.querySelector('#rkAdvRange');
        var valEl = trayBodyEl.querySelector('#rkAdvVal');
        rng.addEventListener('input', function () { valEl.textContent = rng.value; });
        trayBodyEl.querySelector('#rkConfirmAdvBtn').addEventListener('click', function () {
          var mv = Number(rng.value);
          var r = E.advanceTroops(state, mv);
          if (r.ok) {
            selectedId = adv.toId;
            attackTargetId = null;
            playSound('deploy');
            if (r.newContinent) {
              renderer.spawnBanner(r.newContinent.name.toUpperCase() + ' CONTROLLED!', '+' + r.newContinent.bonus + ' Contracts per turn!', '#fde047');
              playSound('card');
            }
            renderAll();
          }
        });
        return;
      }

      if (ph === 'attack') {
        trayTitleEl.textContent = '3D DICE BATTLE STAGE';
        var ready = !!(selectedId && attackTargetId && state.territories[selectedId].troops >= 2);
        var probHtml = '';
        if (ready) {
          var ft = state.territories[selectedId];
          var tt = state.territories[attackTargetId];
          var wpct = Math.round(E.winProbability(ft.troops, tt.troops) * 100);
          var pCls = wpct >= 70 ? 'high' : (wpct >= 45 ? 'mid' : 'low');
          probHtml =
            '<div class="rk-matchup">' +
              '<span><strong>' + esc((M.BY_ID[selectedId].optLabel || M.BY_ID[selectedId].short)) + '</strong> (' + ft.troops + ') vs <strong>' + esc((M.BY_ID[attackTargetId].optLabel || M.BY_ID[attackTargetId].short)) + '</strong> (' + tt.troops + ')</span>' +
              '<span class="rk-prob ' + pCls + '">Win Probability: ' + wpct + '%</span>' +
            '</div>';
        } else if (lastDiceView) {
          probHtml =
            '<div class="rk-matchup">' +
              '<span>' + esc((M.BY_ID[lastDiceView.fromId].optLabel || M.BY_ID[lastDiceView.fromId].short)) + ' → ' + esc((M.BY_ID[lastDiceView.toId].optLabel || M.BY_ID[lastDiceView.toId].short)) + '</span>' +
              '<span class="rk-prob">Atk -' + lastDiceView.atkLosses + ' · Def -' + lastDiceView.defLosses + '</span>' +
            '</div>';
        } else {
          probHtml = '<div class="rk-matchup"><span>Select your market (2+) then an adjacent rival to clash.</span></div>';
        }

        var canHedge = !!(state.optionsRules && !state.hedgeUsedThisTurn && selectedId && state.territories[selectedId].owner === 0);
        if (ready && !isMobileLayout()) {
          trayTitleEl.textContent = 'BATTLE COMMAND';
          trayBodyEl.innerHTML = probHtml +
            '<div class="rk-tray-msg">Battle controls are on the battle stage over the map.</div>';
          return;
        }
        trayBodyEl.innerHTML =
          '<canvas id="rkDiceCanvas" class="rk-dice-canvas"></canvas>' +
          probHtml +
          '<div class="rk-btn-row">' +
            '<button type="button" class="aqa-gbtn aqa-gbtn-gold" id="rkRollBtn"' + (ready ? '' : ' disabled') + '>🎲 Roll Once</button>' +
            '<button type="button" class="aqa-gbtn rk-btn-blitz" id="rkBlitzBtn"' + (ready ? '' : ' disabled') + '>⚡ Blitz</button>' +
            (state.optionsRules ? '<button type="button" class="aqa-gbtn" id="rkHedgeBtn"' + (canHedge ? '' : ' disabled') + ' title="Once per turn: shield selected market to absorb 1 hit">🛡️ Hedge</button>' : '') +
            '<button type="button" class="aqa-gbtn" id="rkToFortifyBtn">Fortify →</button>' +
          '</div>';

        drawDiceCanvas(diceRolling ? 0.5 : 1);

        var rollBtn = trayBodyEl.querySelector('#rkRollBtn');
        var blitzBtn = trayBodyEl.querySelector('#rkBlitzBtn');
        var hedgeBtn = trayBodyEl.querySelector('#rkHedgeBtn');
        var fortBtn = trayBodyEl.querySelector('#rkToFortifyBtn');

        if (rollBtn) rollBtn.addEventListener('click', function () { executeHumanBattle(false); });
        if (blitzBtn) blitzBtn.addEventListener('click', function () { executeHumanBattle(true); });
        if (hedgeBtn) hedgeBtn.addEventListener('click', function () {
          if (!selectedId) return;
          var hr = E.hedgeTerritory(state, selectedId);
          if (hr.ok) {
            playSound('card');
            renderer.spawnDeployPulse(selectedId, '#f0b93a', '🛡️');
            renderAll();
          }
        });
        if (fortBtn) fortBtn.addEventListener('click', function () {
          E.endAttackPhase(state);
          selectedId = null;
          attackTargetId = null;
          playSound('click');
          renderAll();
        });
        return;
      }

      if (ph === 'fortify') {
        trayTitleEl.textContent = 'FORTIFY / REPOSITION';
        var canMove = !!(selectedId && fortifyTargetId && state.territories[selectedId].troops >= 2);
        var maxF = canMove ? (state.territories[selectedId].troops - 1) : 1;
        var canHedgeF = !!(state.optionsRules && !state.hedgeUsedThisTurn && selectedId && state.territories[selectedId].owner === 0);
        trayBodyEl.innerHTML =
          '<div class="rk-tray-msg">' +
            (canMove
              ? ('Move Contracts from <strong>' + esc((M.BY_ID[selectedId].optLabel || M.BY_ID[selectedId].short)) + '</strong> → <strong>' + esc((M.BY_ID[fortifyTargetId].optLabel || M.BY_ID[fortifyTargetId].short)) + '</strong>:')
              : 'Tap one of your markets (2+ Contracts), then any connected owned market — or End Turn.') +
          '</div>' +
          (canMove
            ? ('<div class="rk-slider-row"><input type="range" id="rkFortRange" min="1" max="' + maxF + '" value="' + maxF + '"><span class="rk-slider-val" id="rkFortVal">' + maxF + '</span></div>')
            : '') +
          '<div class="rk-btn-row">' +
            (canMove ? '<button type="button" class="aqa-gbtn aqa-gbtn-gold" id="rkConfirmFortBtn">Move Contracts</button>' : '') +
            (state.optionsRules ? '<button type="button" class="aqa-gbtn" id="rkHedgeBtnF"' + (canHedgeF ? '' : ' disabled') + '>🛡️ Hedge</button>' : '') +
            '<button type="button" class="aqa-gbtn" id="rkEndTurnBtn">End Turn →</button>' +
          '</div>';

        var fr = trayBodyEl.querySelector('#rkFortRange');
        var fv = trayBodyEl.querySelector('#rkFortVal');
        if (fr && fv) fr.addEventListener('input', function () { fv.textContent = fr.value; });
        var cf = trayBodyEl.querySelector('#rkConfirmFortBtn');
        if (cf) cf.addEventListener('click', function () {
          var amt = fr ? Number(fr.value) : 1;
          var res = E.fortify(state, selectedId, fortifyTargetId, amt);
          if (res.ok) {
            renderer.spawnMarch(selectedId, fortifyTargetId, state.players[0].fill, 2, 'fortify');
            selectedId = null;
            fortifyTargetId = null;
            playSound('deploy');
            renderAll();
            scheduleAi();
          }
        });
        var hf = trayBodyEl.querySelector('#rkHedgeBtnF');
        if (hf) hf.addEventListener('click', function () {
          if (!selectedId) return;
          var hr = E.hedgeTerritory(state, selectedId);
          if (hr.ok) {
            playSound('card');
            renderer.spawnDeployPulse(selectedId, '#f0b93a', '🛡️');
            renderAll();
          }
        });
        trayBodyEl.querySelector('#rkEndTurnBtn').addEventListener('click', function () {
          E.endTurn(state);
          selectedId = null;
          fortifyTargetId = null;
          playSound('click');
          renderAll();
          scheduleAi();
        });
      }
    }

    function renderLog() {
      logCountEl.textContent = state.log.length + ' events';
      var html = '';
      var max = Math.min(45, state.log.length);
      for (var i = 0; i < max; i++) {
        var entry = state.log[i];
        html += '<div class="rk-log-item ' + esc(entry.kind) + '"><span class="rk-log-t">T' + entry.turn + '</span><span>' + esc(entry.text) + '</span></div>';
      }
      logListEl.innerHTML = html;
    }

    function applyMobileTabs() {
      rootEl.setAttribute('data-mtab', mobileTab);
      mount.querySelectorAll('.rk-mob-tab').forEach(function (btn) {
        btn.classList.toggle('active', btn.getAttribute('data-mtab') === mobileTab);
      });
    }

    // ===== VICTORY REWARD CALCULATION & CREDIT (ONCE PER MATCH, NO REAL MONEY, NO PRO DAYS) =====
    function processMatchVictory() {
      var winP = state.players[state.winner];
      var isHumanWin = !!(winP && winP.isHuman);
      var hStats = state.players[0].stats;
      var score = hStats.territoriesTaken * 220 + hStats.battlesWon * 45 + (isHumanWin ? 2500 : 0);

      var baseCoins = 0, speedBonus = 0, modeBonus = 0, totalCoins = 0, xpGain = 0;
      var earnedBadgeIds = [];
      var newlyUnlockedBadges = [];
      var firstWinVaultUnlock = false;

      if (isHumanWin) {
        baseCoins = state.difficulty === 'hard' ? 500 : (state.difficulty === 'easy' ? 150 : 300);
        if (state.turn <= 15) speedBonus = 100;
        if (state.victoryMode === 'capital' || state.players.length >= 5) modeBonus = 100;
        totalCoins = baseCoins + speedBonus + modeBonus;
        xpGain = 180 + (state.difficulty === 'hard' ? 140 : (state.difficulty === 'normal' ? 70 : 0)) + (speedBonus ? 60 : 0);

        // War Room Badges
        earnedBadgeIds.push('risk_dominator');
        if (state.turn <= 15) earnedBadgeIds.push('risk_blitz');
        if (state.difficulty === 'hard') earnedBadgeIds.push('risk_hard');
        if (state.victoryMode === 'capital') earnedBadgeIds.push('risk_capital');

        var rankBefore = M.getRankForXp(progress.xp).current;
        var hadPriorWin = progress.wins > 0;
        progress.wins += 1;
        progress.xp += xpGain;
        var rankAfter = M.getRankForXp(progress.xp).current;
        var rankedUp = rankBefore && rankAfter && rankBefore.name !== rankAfter.name ? { from: rankBefore.name, to: rankAfter.icon + ' ' + rankAfter.name } : null;
        newlyUnlockedBadges = awardWarRoomBadges(earnedBadgeIds);
        saveProgress(progress, Store);

        firstWinVaultUnlock = !hadPriorWin || newlyUnlockedBadges.indexOf('risk_dominator') !== -1;
      } else {
        xpGain = Math.min(80, 20 + hStats.territoriesTaken * 6);
        progress.xp += xpGain;
        saveProgress(progress, Store);
      }

      if (Store && Store.recordGameScore) {
        Store.recordGameScore('worldcorp', score, { stage: state.turn, streak: hStats.territoriesTaken });
      }
      if (isHumanWin && Store && Store.award) {
        // Credit Coins & XP directly to ApolloQLabs Games top bar (never grants Pro Days!)
        Store.award(totalCoins, xpGain, { streak: true });
      }

      lastVictoryPayload = {
        isHumanWin: isHumanWin,
        winnerName: winP ? winP.name : '',
        score: score,
        baseCoins: baseCoins,
        speedBonus: speedBonus,
        modeBonus: modeBonus,
        totalCoins: totalCoins,
        xpGain: xpGain,
        earnedBadgeIds: earnedBadgeIds,
        newlyUnlockedBadges: newlyUnlockedBadges,
        firstWinVaultUnlock: firstWinVaultUnlock,
        rankedUp: typeof rankedUp !== 'undefined' ? rankedUp : null
      };
    }

    function renderAll() {
      autosaveCampaign(false);
      renderPhaseBar();
      renderPlayers();
      renderTray();
      renderBattleStage();
      renderLog();
      renderIntelPanel();
      applyMobileTabs();
      syncRenderer();
      updateHoverBar();
      if (state.phase === 'gameover' && !recordedWin) {
        recordedWin = true;
        processMatchVictory();
        playSound(lastVictoryPayload && lastVictoryPayload.isHumanWin ? 'win' : 'lose');
        openModal('gameover');
      }
    }

    function executeHumanBattle(isBlitz) {
      if (!selectedId || !attackTargetId) return;
      var fromId = selectedId, toId = attackTargetId;
      if (isMobileLayout() && renderer.focusPair) { renderer.focusPair(fromId, toId); if (M.BY_ID[fromId]) setActiveBloc(M.BY_ID[fromId].continent); }
      playSound('dice');

      var res = isBlitz ? E.attackBlitz(state, fromId, toId) : E.attackOnce(state, fromId, toId);
      var b = isBlitz ? res.last : res;
      if (!res.ok || !b) { renderAll(); return; }

      lastDiceView = b;
      var atkCol = state.players[b.attackerIdx].fill;
      var defCol = state.players[b.defenderIdx].fill;
      renderer.spawnMarch(fromId, toId, atkCol, b.atkDice.length, 'attack');
      renderer.spawnClash(
        toId, atkCol, defCol,
        isBlitz ? res.totalAtkLoss : b.atkLosses,
        isBlitz ? res.totalDefLoss : b.defLosses,
        !!b.conquered,
        !!b.hedgeTriggered
      );

      if (b.conquered) playSound('capture');
      else if (b.defLosses > 0) playSound('hit');

      if (!b.conquered && state.territories[fromId].troops < 2) {
        attackTargetId = null;
      }

      renderAll();
      animate3DDice(isBlitz ? 340 : 480);
    }

    // ===== AI TURN PACING & THREAT TELEGRAPH =====
    function currentAiSpeed() {
      var s = cfg.aiSpeed;
      if (s === 'slow' || s === 'fast' || s === 'normal') return s;
      return cfg.fastAi ? 'fast' : 'normal';
    }

    function aiSpeedLabel() {
      var s = currentAiSpeed();
      if (s === 'slow') return '⚡ AI: Slow';
      if (s === 'fast') return '⚡ AI: Fast';
      return '⚡ AI: Normal';
    }

    function aiStepDelayMs() {
      var s = currentAiSpeed();
      if (s === 'fast') return 25;
      if (s === 'slow') return 1150;
      return 115;
    }

    function aiDiceAnimMs() {
      return currentAiSpeed() === 'slow' ? 2600 : 260;
    }

    function aiCinematicsOn() {
      return currentAiSpeed() !== 'fast';
    }

    function cycleAiSpeed() {
      var s = currentAiSpeed();
      cfg.aiSpeed = s === 'normal' ? 'slow' : (s === 'slow' ? 'fast' : 'normal');
      cfg.fastAi = cfg.aiSpeed === 'fast';
    }

    function scheduleAi() {
      if (aiTimer) clearTimeout(aiTimer);
      if (destroyed || state.phase === 'gameover') return;
      if (state.players[state.currentPlayer].isHuman) return;

      var baseDelay = aiStepDelayMs();
      aiTimer = setTimeout(function () {
        if (destroyed || state.phase === 'gameover') return;
        var step = E.aiStep(state);
        if (step.type === 'deploy' && step.terrId) {
          var col = state.players[state.currentPlayer] ? state.players[state.currentPlayer].fill : '#f0b93a';
          renderer.spawnDeployPulse(step.terrId, col, step.amount || 1);
        } else if (step.type === 'attack' && step.battle) {
          var b = step.battle;
          lastDiceView = b;
          var ac = state.players[b.attackerIdx].fill;
          var dc = state.players[b.defenderIdx].fill;
          if (step.threat && aiCinematicsOn()) {
            renderer.spawnThreat(b.fromId, b.toId);
            renderer.spawnBanner('⚠ THREAT ALERT!', state.players[b.attackerIdx].name + ' targeting ' + (M.BY_ID[b.toId].optLabel || M.BY_ID[b.toId].short) + '!', '#ef4444');
          }
          renderer.spawnMarch(b.fromId, b.toId, ac, 2, 'attack');
          renderer.spawnClash(b.toId, ac, dc, b.atkLosses, b.defLosses, b.conquered, b.hedgeTriggered);
          if (b.conquered && aiCinematicsOn()) playSound('capture');
        } else if (step.type === 'fortify' && step.fromId && step.toId) {
          renderer.spawnMarch(step.fromId, step.toId, '#93c5fd', 2, 'fortify');
        }
        renderAll();
        if (step.type === 'attack' && aiCinematicsOn()) animate3DDice(aiDiceAnimMs());
        scheduleAi();
      }, baseDelay);
    }

    // ===== MODALS: NEW MATCH, RULES, CARDS, EVENT, VICTORY CEREMONY =====
    function closeModal() {
      if (stopConfetti) { stopConfetti(); stopConfetti = null; }
      modalBackEl.hidden = true;
      modalEl.innerHTML = '';
    }

    function openModal(kind) {
      modalBackEl.hidden = false;
      if (kind === 'event' && state.currentEvent) {
        var ev = state.currentEvent;
        modalEl.innerHTML =
          '<div class="rk-m-hd"><h3>' + esc(ev.icon + ' ' + ev.name) + '</h3><button type="button" class="aqa-gbtn" id="rkCloseM">✕</button></div>' +
          '<p class="rk-m-p">' + esc(ev.desc) + '</p>' +
          '<p class="rk-m-sub">Market Event cards rotate each round when Options Mechanics are enabled. Toggle Pure Classic RISK anytime in New Match.</p>' +
          '<div class="rk-m-ft"><button type="button" class="aqa-gbtn aqa-gbtn-gold" id="rkOkM">Got It</button></div>';
        modalEl.querySelector('#rkCloseM').addEventListener('click', closeModal);
        modalEl.querySelector('#rkOkM').addEventListener('click', closeModal);
        return;
      }

      if (kind === 'rules') {
        modalEl.innerHTML =
          '<div class="rk-m-hd"><h3>📖 RISK: Options War Room — Rules</h3><button type="button" class="aqa-gbtn" id="rkCloseM">✕</button></div>' +
          '<div class="rk-rules-grid">' +
            '<div class="rk-rule-card"><h4>1. Core Classic RISK</h4><p>42 global financial markets across 6 continents. Earn max(3, markets/3) + Continent bonuses: North America +5, Europe +5, Asia +7, Africa +3, South America +2, Australia +2.</p></div>' +
            '<div class="rk-rule-card"><h4>2. Tabletop Miniatures</h4><p><strong>Contract</strong> (1–4) = Rook Spire · <strong>Spread</strong> (5–9) = Twin-Wing Bull · <strong>Whale</strong> (10+) = Crowned Sovereign.</p></div>' +
            '<div class="rk-rule-card"><h4>3. 3D Dice &amp; Ties</h4><p>Up to 3 Red Attack dice vs 2 White Defense dice. Compare highest to highest; <strong>ties go to the defender</strong>. Live Win Probability is computed from exact RISK dice odds.</p></div>' +
            '<div class="rk-rule-card"><h4>4. Options Mechanics (Toggleable)</h4><p><strong>Market Events</strong> rotate each round. <strong>🛡️ Put Hedge</strong> (once per turn) shields 1 owned market to absorb 1 enemy casualty on impact. Disable in New Match for Pure Classic RISK.</p></div>' +
            '<div class="rk-rule-card"><h4>5. Market Cards</h4><p>Conquer ≥1 market on your turn to draw a card. Trade 3 of a kind or 1 of each (Black Swan Wilds match any) for 4, 6, 8, 10, 12, 15, +5... (+2 on owned market). Forced trade at 5 cards.</p></div>' +
            '<div class="rk-rule-card"><h4>6. Victory Rewards</h4><p>Earn ApolloQLabs Coins (Easy +150 / Normal +300 / Hard +500, +100 Speed ≤15 turns, +100 Capital or 5–6P), War Room Badges, Rank XP, Cosmetic Finishes &amp; the Apex Warlord Vault Trophy.</p></div>' +
          '</div>' +
          '<div class="rk-m-ft"><button type="button" class="aqa-gbtn aqa-gbtn-gold" id="rkOkM">Back to War Room</button></div>';
        modalEl.querySelector('#rkCloseM').addEventListener('click', closeModal);
        modalEl.querySelector('#rkOkM').addEventListener('click', closeModal);
        return;
      }

      if (kind === 'newmatch') {
        var rankInfo = M.getRankForXp(progress.xp);
        var finHtml = M.PIECE_FINISHES.map(function (f) {
          var locked = progress.wins < f.winsReq;
          return '<button type="button" class="aqa-gbtn' + (progress.pieceFinish === f.id ? ' aqa-gbtn-gold' : '') + '" data-finish="' + esc(f.id) + '"' + (locked ? ' disabled' : '') + '>' + esc(f.name) + (locked ? (' 🔒' + f.winsReq + 'W') : '') + '</button>';
        }).join('');
        var themeHtml = M.MAP_THEMES.map(function (m) {
          var locked = progress.wins < m.winsReq;
          return '<button type="button" class="aqa-gbtn' + (progress.mapTheme === m.id ? ' aqa-gbtn-gold' : '') + '" data-mtheme="' + esc(m.id) + '"' + (locked ? ' disabled' : '') + '>' + esc(m.name) + (locked ? (' 🔒' + m.winsReq + 'W') : '') + '</button>';
        }).join('');

        modalEl.innerHTML =
          '<div class="rk-m-hd"><h3>⚙ New War Room Match</h3><button type="button" class="aqa-gbtn" id="rkCloseM">✕</button></div>' +
          '<div class="rk-rank-strip" id="rkNewMatchBadges">' + esc(rankInfo.current.icon + ' ' + rankInfo.current.name) + ' · ' + progress.wins + ' Wins · ' + progress.xp + ' XP' + earnedBadgesHtml() + '</div>' +
          '<div class="rk-cfg-row"><label>Desks</label><div class="rk-cfg-opts">' +
            [2, 3, 4, 5, 6].map(function (n) { return '<button type="button" class="aqa-gbtn' + (cfg.playerCount === n ? ' aqa-gbtn-gold' : '') + '" data-pc="' + n + '">' + n + 'P</button>'; }).join('') +
          '</div></div>' +
          '<div class="rk-cfg-row"><label>AI Difficulty</label><div class="rk-cfg-opts">' +
            ['easy', 'normal', 'hard'].map(function (d) { return '<button type="button" class="aqa-gbtn' + (cfg.difficulty === d ? ' aqa-gbtn-gold' : '') + '" data-diff="' + d + '">' + d[0].toUpperCase() + d.slice(1) + '</button>'; }).join('') +
          '</div></div>' +
          '<div class="rk-cfg-row"><label>Victory Mode</label><div class="rk-cfg-opts">' +
            '<button type="button" class="aqa-gbtn' + (cfg.victoryMode === 'domination' ? ' aqa-gbtn-gold' : '') + '" data-vmode="domination">Domination</button>' +
            '<button type="button" class="aqa-gbtn' + (cfg.victoryMode === 'capital' ? ' aqa-gbtn-gold' : '') + '" data-vmode="capital">Capital Conquest (+100🪙)</button>' +
          '</div></div>' +
          '<div class="rk-cfg-row"><label>Ruleset</label><div class="rk-cfg-opts">' +
            '<button type="button" class="aqa-gbtn' + (cfg.optionsRules ? ' aqa-gbtn-gold' : '') + '" data-orules="1">Options War Room (Events + Hedge)</button>' +
            '<button type="button" class="aqa-gbtn' + (!cfg.optionsRules ? ' aqa-gbtn-gold' : '') + '" data-orules="0">Pure Classic RISK</button>' +
          '</div></div>' +
          '<div class="rk-cfg-row"><label>Piece Finish</label><div class="rk-cfg-opts">' + finHtml + '</div></div>' +
          '<div class="rk-cfg-row"><label>Map Theme</label><div class="rk-cfg-opts">' + themeHtml + '</div></div>' +
          '<div class="rk-m-ft">' +
            '<button type="button" class="aqa-gbtn" id="rkCancelM">Cancel</button>' +
            '<button type="button" class="aqa-gbtn aqa-gbtn-gold" id="rkLaunchM">🚀 Launch Match</button>' +
          '</div>';

        var draft = Object.assign({}, cfg);
        modalEl.querySelectorAll('[data-pc]').forEach(function (b) {
          b.addEventListener('click', function () { draft.playerCount = Number(b.getAttribute('data-pc')); openModal('newmatch'); });
        });
        modalEl.querySelectorAll('[data-pc],[data-diff],[data-vmode],[data-orules]').forEach(function (b) {
          b.addEventListener('click', function () {
            if (b.hasAttribute('data-pc')) cfg.playerCount = Number(b.getAttribute('data-pc'));
            if (b.hasAttribute('data-diff')) cfg.difficulty = b.getAttribute('data-diff');
            if (b.hasAttribute('data-vmode')) cfg.victoryMode = b.getAttribute('data-vmode');
            if (b.hasAttribute('data-orules')) cfg.optionsRules = b.getAttribute('data-orules') === '1';
            openModal('newmatch');
          });
        });
        modalEl.querySelectorAll('[data-finish]').forEach(function (b) {
          b.addEventListener('click', function () {
            progress.pieceFinish = b.getAttribute('data-finish');
            saveProgress(progress, Store);
            renderer.setCosmetics(progress.pieceFinish, progress.mapTheme);
            openModal('newmatch');
          });
        });
        modalEl.querySelectorAll('[data-mtheme]').forEach(function (b) {
          b.addEventListener('click', function () {
            progress.mapTheme = b.getAttribute('data-mtheme');
            saveProgress(progress, Store);
            renderer.setCosmetics(progress.pieceFinish, progress.mapTheme);
            openModal('newmatch');
          });
        });
        modalEl.querySelector('#rkCloseM').addEventListener('click', closeModal);
        modalEl.querySelector('#rkCancelM').addEventListener('click', closeModal);
        modalEl.querySelector('#rkLaunchM').addEventListener('click', function () { closeModal(); startNewMatch(cfg); });
        return;
      }

      if (kind === 'cards') {
        var hand = state.players[0].cards;
        var ownedMap = {};
        E.ownedTerritories(state, 0).forEach(function (id) { ownedMap[id] = true; });
        var bestSet = M.findBestCardSet(hand, ownedMap);
        var canTradeNow = state.currentPlayer === 0 && state.phase === 'deploy';
        var selCards = selectedCardIdxs.map(function (i) { return hand[i]; }).filter(Boolean);
        var selValid = selCards.length === 3 && M.isValidCardSet(selCards);

        var cardsHtml = hand.length
          ? hand.map(function (c, idx) {
              var isSel = selectedCardIdxs.indexOf(idx) !== -1;
              var owned = c.territoryId && ownedMap[c.territoryId];
              var pt = M.PIECE_TYPES[c.type] || M.PIECE_TYPES.contract;
              return '<button type="button" class="rk-card' + (isSel ? ' sel' : '') + (owned ? ' owned' : '') + '" data-cidx="' + idx + '">' +
                '<div class="rk-card-sym">' + esc(pt.symbol) + '</div>' +
                '<div class="rk-card-name">' + esc(c.territoryName) + '</div>' +
                '<div class="rk-card-type">' + esc(pt.label) + (owned ? ' · +2' : '') + '</div>' +
              '</button>';
            }).join('')
          : '<div class="rk-muted">No Market Cards yet. Conquer at least 1 market on your turn to draw a card.</div>';

        modalEl.innerHTML =
          '<div class="rk-m-hd"><h3>🃏 Market Cards (' + hand.length + ') · Next Set +' + M.tradeInValue(state.tradeCount) + '</h3><button type="button" class="aqa-gbtn" id="rkCloseM">✕</button></div>' +
          '<div class="rk-cards-grid">' + cardsHtml + '</div>' +
          '<div class="rk-m-ft">' +
            (canTradeNow && bestSet ? '<button type="button" class="aqa-gbtn aqa-gbtn-gold" id="rkTradeBestBtn">Trade Best Set (+' + M.tradeInValue(state.tradeCount) + ')</button>' : '') +
            (canTradeNow ? '<button type="button" class="aqa-gbtn" id="rkTradeSelBtn"' + (selValid ? '' : ' disabled') + '>Trade Selected (3)</button>' : '<span class="rk-muted">Cards can be traded during your Deploy phase.</span>') +
          '</div>';

        modalEl.querySelector('#rkCloseM').addEventListener('click', closeModal);
        modalEl.querySelectorAll('[data-cidx]').forEach(function (btn) {
          btn.addEventListener('click', function () {
            var idx = Number(btn.getAttribute('data-cidx'));
            var pos = selectedCardIdxs.indexOf(idx);
            if (pos !== -1) selectedCardIdxs.splice(pos, 1);
            else if (selectedCardIdxs.length < 3) selectedCardIdxs.push(idx);
            openModal('cards');
          });
        });

        function doTrade(idxs) {
          var r = E.tradeCards(state, 0, idxs);
          if (r.ok) {
            selectedCardIdxs = [];
            playSound('card');
            renderer.spawnBanner('CARD SET TRADED!', '+' + r.value + ' Contracts Added' + (r.bonusTerrId ? (' · +2 on ' + (M.BY_ID[r.bonusTerrId].optLabel || M.BY_ID[r.bonusTerrId].short)) : ''), '#fde047');
            closeModal();
            renderAll();
          }
        }
        var bestBtn = modalEl.querySelector('#rkTradeBestBtn');
        if (bestBtn && bestSet) bestBtn.addEventListener('click', function () { doTrade(bestSet); });
        var selBtn = modalEl.querySelector('#rkTradeSelBtn');
        if (selBtn) selBtn.addEventListener('click', function () { doTrade(selectedCardIdxs); });
        return;
      }

      if (kind === 'gameover') {
        var vp = lastVictoryPayload || { isHumanWin: false, winnerName: 'Rival', score: 0, baseCoins: 0, speedBonus: 0, modeBonus: 0, totalCoins: 0, xpGain: 0, earnedBadgeIds: [], newlyUnlockedBadges: [], firstWinVaultUnlock: false };
        var rankInfo2 = M.getRankForXp(progress.xp);
        var nextXp = rankInfo2.next ? rankInfo2.next.minXp : rankInfo2.current.minXp;
        var prevXp = rankInfo2.current.minXp;
        var xpPct = rankInfo2.next ? Math.min(100, Math.round(((progress.xp - prevXp) / Math.max(1, nextXp - prevXp)) * 100)) : 100;
        var hStats = state.players[0].stats;

        var badgesHtml = vp.earnedBadgeIds.length
          ? '<div class="rk-win-medals">' + vp.earnedBadgeIds.map(function (bid, bIdx) {
              var bm = M.WAR_ROOM_BADGES[bid];
              var isNew = vp.newlyUnlockedBadges.indexOf(bid) !== -1;
              return '<div class="rk-medal-card' + (isNew ? ' is-new' : '') + '" data-seq="' + Math.min(3, bIdx) + '">' +
                '<div class="rk-medal-orb">' + esc(bm.icon) + '</div>' +
                '<div class="rk-medal-tx"><strong>' + esc(bm.name) + '</strong>' + (isNew ? '<span class="rk-medal-new">NEW</span>' : '<span class="rk-medal-own">EARNED</span>') + '</div>' +
              '</div>';
            }).join('') + '</div>'
          : '';

        var allCos = M.PIECE_FINISHES.map(function (f) { return { id: f.id, name: f.name, kind: 'Pieces', req: f.winsReq }; })
          .concat(M.MAP_THEMES.map(function (m) { return { id: m.id, name: m.name, kind: 'Atlas', req: m.winsReq }; }));
        var cosSwatchesHtml = '<div class="rk-win-swatches">' + allCos.map(function (c) {
          var unlocked = progress.wins >= c.req;
          var isJust = vp.isHumanWin && c.req === progress.wins && c.req > 0;
          return '<div class="rk-swatch-tile' + (unlocked ? ' is-unlocked' : ' is-locked') + (isJust ? ' is-just' : '') + '" data-sw="' + esc(c.id) + '">' +
            '<span class="rk-swatch-chip rk-sw-' + esc(c.id) + '" aria-hidden="true"></span>' +
            '<div class="rk-swatch-info"><b>' + esc(c.name) + '</b><small>' + (isJust ? '✨ Unlocked!' : (unlocked ? c.kind + ' Ready' : ('🔒 ' + c.req + 'W'))) + '</small></div>' +
          '</div>';
        }).join('') + '</div>';

        var rewardRows =
          '<div class="rk-reward-box"><span>Difficulty Base (' + esc(state.difficulty) + ')</span><strong>+' + vp.baseCoins + ' 🪙</strong></div>' +
          (vp.speedBonus > 0 ? '<div class="rk-reward-box"><span>Speed Bonus (≤15 Turns)</span><strong>+' + vp.speedBonus + ' 🪙</strong></div>' : '') +
          (vp.modeBonus > 0 ? '<div class="rk-reward-box"><span>Mode / 5–6P Bonus</span><strong>+' + vp.modeBonus + ' 🪙</strong></div>' : '');

        var trophySvg =
          '<svg class="rk-trophy-svg" viewBox="0 0 96 96" aria-hidden="true">' +
            '<defs><linearGradient id="rkGoldG" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#fef08a"/><stop offset="50%" stop-color="#f0b93a"/><stop offset="100%" stop-color="#b45309"/></linearGradient></defs>' +
            '<circle cx="48" cy="46" r="40" fill="rgba(240,185,58,0.12)" stroke="rgba(240,185,58,0.45)" stroke-width="1.5"/>' +
            '<path d="M26 24h44v14c0 13-9 23-22 25-13-2-22-12-22-25V24z" fill="url(#rkGoldG)" stroke="#fef08a" stroke-width="2"/>' +
            '<path d="M26 28H15c0 11 5 18 13 19M70 28h11c0 11-5 18-13 19" fill="none" stroke="#f0b93a" stroke-width="4" stroke-linecap="round"/>' +
            '<rect x="42" y="61" width="12" height="11" fill="#d97706"/><rect x="30" y="72" width="36" height="8" rx="3" fill="url(#rkGoldG)" stroke="#fef08a" stroke-width="1.5"/>' +
            '<polygon points="48,30 51,38 59,38 53,43 55,51 48,46 41,51 43,43 37,38 45,38" fill="#050a18"/>' +
          '</svg>';

        var rankUpHtml = (vp.isHumanWin && vp.rankedUp)
          ? '<div class="rk-rankup-ribbon">⬆ RANK UP! <strong>' + esc(vp.rankedUp.from) + '</strong> → <strong>' + esc(vp.rankedUp.to) + '</strong></div>'
          : '';
        var heroTrophy = vp.isHumanWin
          ? '<div class="rk-win-trophy-stage"><div class="rk-win-rays" aria-hidden="true"></div>' + trophySvg + '</div>'
          : '';
        var coinHero = vp.isHumanWin
          ? '<div class="rk-win-coin-hero"><span class="rk-win-coin-lbl">WAR ROOM PAYOUT</span><strong class="rk-win-coin-val" id="rkCoinCountUp" data-target="' + vp.totalCoins + '">+0 Coins</strong></div>'
          : '';

        modalEl.innerHTML =
          '<div class="rk-win-modal' + (vp.isHumanWin ? ' is-win' : '') + '" id="rkWinModal">' +
            (vp.isHumanWin ? '<canvas id="rkConfettiCanvas" class="rk-confetti-canvas"></canvas>' : '') +
            '<div class="rk-win-content">' +
              '<button type="button" class="aqa-gbtn rk-win-x" id="rkCloseM" aria-label="Close">✕</button>' +
              '<div class="rk-win-hero">' +
                heroTrophy +
                '<div class="rk-win-title-wrap">' +
                  '<div class="rk-win-kicker">' + (vp.isHumanWin ? '🏆 VICTORY CEREMONY · WAR ROOM CHAMPION' : 'MATCH COMPLETE') + '</div>' +
                  '<h3>' + (vp.isHumanWin ? 'GLOBAL MARKET DOMINATION!' : 'DESK LIQUIDATED') + '</h3>' +
                  '<p class="rk-win-sub">' + (vp.isHumanWin
                    ? ('Conquered in <strong>' + plural(state.turn, 'turn', 'turns') + '</strong> on <strong>' + esc(state.difficulty.toUpperCase()) + '</strong> AI!')
                    : (esc(vp.winnerName) + ' took control on Turn ' + state.turn + '.')) + '</p>' +
                '</div>' +
              '</div>' +
              rankUpHtml +
              coinHero +
              (vp.isHumanWin ? ('<div class="rk-reward-grid">' + rewardRows + '</div>') : '') +
              badgesHtml +
              (vp.isHumanWin ? '<div class="rk-vault-banner">🏆 <strong>Apex Warlord</strong> Collectible Trophy ' + (vp.firstWinVaultUnlock ? 'UNLOCKED' : 'OWNED') + ' in your Store Vault!</div>' : '') +
              cosSwatchesHtml +
              '<div class="rk-rank-prog">' +
                '<div class="rk-rank-row"><span>' + esc(rankInfo2.current.icon + ' ' + rankInfo2.current.name) + ' · +' + vp.xpGain + ' XP</span><span>' + progress.xp + (rankInfo2.next ? (' / ' + nextXp + ' XP') : ' MAX') + '</span></div>' +
                '<progress class="rk-xp-prog" value="' + xpPct + '" max="100"></progress>' +
              '</div>' +
              '<div class="rk-win-stats">Score: <strong>' + vp.score.toLocaleString() + '</strong> · <strong>' + plural(hStats.territoriesTaken, 'Market Taken', 'Markets Taken') + '</strong> · <strong>' + plural(hStats.battlesWon, 'Battle Won', 'Battles Won') + '</strong></div>' +
              '<div class="rk-m-ft">' +
                (vp.isHumanWin ? '<button type="button" class="aqa-gbtn aqa-gbtn-gold" id="rkViewVaultBtn">🏆 View in Vault / Store</button>' : '') +
                '<button type="button" class="aqa-gbtn aqa-gbtn-gold" id="rkPlayAgainBtn">↻ Play Again</button>' +
              '</div>' +
            '</div>' +
          '</div>';

        // Smooth animated coin count-up on victory!
        var coinEl = modalEl.querySelector('#rkCoinCountUp');
        if (coinEl && vp.totalCoins > 0) {
          var cStart = performance.now();
          var cDur = 820;
          var cTarget = vp.totalCoins;
          (function stepCoin(now) {
            if (destroyed || !coinEl.isConnected) return;
            var p = Math.min(1, (now - cStart) / cDur);
            var eased = 1 - Math.pow(1 - p, 3);
            coinEl.textContent = '+' + Math.round(cTarget * eased).toLocaleString() + ' Coins';
            if (p < 1) requestAnimationFrame(stepCoin);
          })(cStart);
        }

        if (vp.isHumanWin && R.startVictoryConfetti) {
          stopConfetti = R.startVictoryConfetti(modalEl.querySelector('#rkConfettiCanvas'));
        }

        // Set XP bar width via JS property (CSP-safe, no inline style attribute in HTML)
        var fillEl = modalEl.querySelector('.rk-xp-fill');
        if (fillEl) fillEl.style.width = xpPct + '%';

        modalEl.querySelector('#rkCloseM').addEventListener('click', closeModal);
        modalEl.querySelector('#rkPlayAgainBtn').addEventListener('click', function () { closeModal(); startNewMatch(cfg); });
        var vv = modalEl.querySelector('#rkViewVaultBtn');
        if (vv) vv.addEventListener('click', function () {
          closeModal();
          if (window.AQArcadeApp && typeof window.AQArcadeApp.close === 'function') window.AQArcadeApp.close();
          try {
            var storeBtn = document.querySelector('#navStoreBtn, [data-tab="store"], [data-nav="store"]');
            if (storeBtn) storeBtn.click();
            else location.hash = '#store';
            setTimeout(function () {
              var tile = document.getElementById('aqApexWarlord');
              if (tile && tile.scrollIntoView) tile.scrollIntoView({ behavior: 'smooth', block: 'center' });
            }, 350);
          } catch (_) {}
        });
      }
    }

    function startNewMatch(nextCfg) {
      if (aiTimer) clearTimeout(aiTimer);
      stopDiceAnim();
      cfg = Object.assign({}, cfg, nextCfg || {});
      try { localStorage.removeItem(SAVE_KEY); } catch (_) {}
      state = E.createGame(cfg);
      selectedId = null;
      attackTargetId = null;
      fortifyTargetId = null;
      lastDiceView = null;
      selectedCardIdxs = [];
      recordedWin = false;
      lastVictoryPayload = null;
      renderer.resetView();
      playSound('deploy');
      renderAll();
      scheduleAi();
    }

    // ===== POINTER, WHEEL & TOUCH INTERACTION =====
    var dragging = false;
    var dragMoved = false;
    var lastPtr = { x: 0, y: 0 };
    var activePtrs = {};
    var lastPinchDist = 0;

    canvas.addEventListener('pointerdown', function (e) {
      activePtrs[e.pointerId] = { x: e.clientX, y: e.clientY };
      var ids = Object.keys(activePtrs);
      if (ids.length === 2) {
        var p1 = activePtrs[ids[0]], p2 = activePtrs[ids[1]];
        lastPinchDist = Math.hypot(p2.x - p1.x, p2.y - p1.y);
        dragMoved = true;
      } else {
        dragging = true;
        dragMoved = false;
        lastPtr = { x: e.clientX, y: e.clientY };
      }
      if (canvas.setPointerCapture) { try { canvas.setPointerCapture(e.pointerId); } catch (_) {} }
    });

    canvas.addEventListener('pointermove', function (e) {
      if (activePtrs[e.pointerId]) activePtrs[e.pointerId] = { x: e.clientX, y: e.clientY };
      var ids = Object.keys(activePtrs);
      if (ids.length === 2) {
        var p1 = activePtrs[ids[0]], p2 = activePtrs[ids[1]];
        var dist = Math.hypot(p2.x - p1.x, p2.y - p1.y);
        if (lastPinchDist > 10 && dist > 10) {
          var factor = Math.max(0.85, Math.min(1.18, dist / lastPinchDist));
          renderer.zoomAt(factor, (p1.x + p2.x) * 0.5, (p1.y + p2.y) * 0.5);
          dragMoved = true;
        }
        lastPinchDist = dist;
        return;
      }
      if (dragging) {
        var dx = e.clientX - lastPtr.x;
        var dy = e.clientY - lastPtr.y;
        if (Math.abs(dx) > 4 || Math.abs(dy) > 4) dragMoved = true;
        if (dragMoved) {
          renderer.panBy(dx, dy);
          lastPtr = { x: e.clientX, y: e.clientY };
        }
      }
      var pt = renderer.screenToMap(e.clientX, e.clientY);
      var hit = M.hitTestTerritory(pt.x, pt.y);
      var nextHover = hit ? hit.id : null;
      if (nextHover !== hoverId) {
        hoverId = nextHover;
        canvas.classList.toggle('rk-ptr', !!hoverId);
        updateHoverBar();
        syncRenderer();
      }
    });

    function releasePtr(e) { delete activePtrs[e.pointerId]; if (Object.keys(activePtrs).length < 2) lastPinchDist = 0; }
    canvas.addEventListener('pointercancel', function (e) { dragging = false; releasePtr(e); });
    canvas.addEventListener('pointerup', function (e) {
      releasePtr(e);
      dragging = false;
      if (dragMoved) { if (isMobileLayout()) syncActiveBlocFromView(); return; }
      var pt = renderer.screenToMap(e.clientX, e.clientY);
      var hit = M.hitTestTerritory(pt.x, pt.y);
      if (!hit) return;
      onTerritoryTap(hit.id, e.shiftKey);
    });

    canvas.addEventListener('wheel', function (e) {
      e.preventDefault();
      renderer.zoomAt(e.deltaY < 0 ? 1.14 : 0.88, e.clientX, e.clientY);
    }, { passive: false });

    function onTerritoryTap(id, shiftKey) {
      if (state.phase === 'gameover') return;
      if (!state.players[state.currentPlayer].isHuman) return;

      var td = state.territories[id];
      var ph = state.phase;

      if (ph === 'setup_claim') {
        if (E.claimTerritory(state, id).ok) { playSound('deploy'); renderAll(); scheduleAi(); }
        return;
      }
      if (ph === 'setup_reinforce') {
        if (E.placeSetupContract(state, id).ok) { playSound('deploy'); renderAll(); scheduleAi(); }
        return;
      }
      if (ph === 'setup_capital') {
        if (E.pickCapital(state, id).ok) { playSound('card'); renderAll(); scheduleAi(); }
        return;
      }
      if (ph === 'deploy') {
        if (state.players[0].cards.length >= 5) { openModal('cards'); return; }
        if (td.owner !== 0) return;
        var amt = shiftKey ? state.reinforcements : Math.min(state.reinforcements, deployStep);
        var dr = E.deployTroops(state, id, amt);
        if (dr.ok) {
          renderer.spawnDeployPulse(id, state.players[0].fill, dr.deployed);
          playSound('deploy');
          renderAll();
        }
        return;
      }
      if (ph === 'attack') {
        if (td.owner === 0) {
          if (td.troops >= 2) {
            selectedId = id;
            attackTargetId = null;
            playSound('click');
            renderAll();
          }
          return;
        }
        if (selectedId && M.BY_ID[selectedId].adj.indexOf(id) !== -1 && state.territories[selectedId].troops >= 2) {
          attackTargetId = id;
          if (isMobileLayout()) mobileTab = 'actions';
          playSound('click');
          renderAll();
        }
        return;
      }
      if (ph === 'fortify') {
        if (td.owner !== 0) return;
        if (!selectedId || (selectedId === id)) {
          if (td.troops >= 2) { selectedId = id; fortifyTargetId = null; playSound('click'); renderAll(); }
        } else if (E.areConnectedFriendly(state, selectedId, id)) {
          fortifyTargetId = id;
          playSound('click');
          renderAll();
        } else if (td.troops >= 2) {
          selectedId = id;
          fortifyTargetId = null;
          playSound('click');
          renderAll();
        }
      }
    }

    // Top bar & zoom buttons
    eventBtnEl.addEventListener('click', function () { openModal('event'); });
    mount.querySelector('#rkCardsBtn').addEventListener('click', function () { openModal('cards'); });
    fastAiBtnEl.addEventListener('click', function () { cycleAiSpeed(); renderPhaseBar(); });
    mount.querySelector('#rkRulesBtn').addEventListener('click', function () { openModal('rules'); });
    mount.querySelector('#rkNewMatchBtn').addEventListener('click', function () { openModal('newmatch'); });
    mount.querySelector('#rkZoomIn').addEventListener('click', function () { renderer.zoomAt(1.22); });
    mount.querySelector('#rkZoomOut').addEventListener('click', function () { renderer.zoomAt(0.82); });
    function setActiveBloc(cid) {
      mount.querySelectorAll('.rk-bj-btn').forEach(function (b) {
        b.classList.toggle('active', !!cid && b.getAttribute('data-bloc') === cid);
      });
    }
    function syncActiveBlocFromView() {
      var rect = canvas.getBoundingClientRect();
      if (!rect || rect.width <= 0) return;
      var mid = renderer.screenToMap(rect.left + rect.width * 0.5, rect.top + rect.height * 0.5);
      var bestC = null, bestD = Infinity;
      for (var i = 0; i < M.TERRITORIES.length; i++) {
        var t = M.TERRITORIES[i];
        var d = Math.hypot(t.cx - mid.x, t.cy - mid.y);
        if (d < bestD) { bestD = d; bestC = t.continent; }
      }
      setActiveBloc(bestC);
    }
    mount.querySelector('#rkZoomFit').addEventListener('click', function () {
      renderer.fitToViewport(false);
      setActiveBloc(null);
    });
    mount.querySelectorAll('.rk-bj-btn').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var cid = btn.getAttribute('data-bloc');
        if (cid && renderer.focusContinent) {
          renderer.focusContinent(cid);
          setActiveBloc(cid);
        }
      });
    });
    modalBackEl.addEventListener('click', function (e) { if (e.target === modalBackEl) closeModal(); });

    mount.querySelectorAll('.rk-mob-tab').forEach(function (btn) {
      btn.addEventListener('click', function () {
        mobileTab = btn.getAttribute('data-mtab') || 'actions';
        applyMobileTabs();
      });
    });

    var lastMobileLayout = isMobileLayout();
    function onResize() {
      renderer.fitToViewport();
      var mobileNow = isMobileLayout();
      if (mobileNow !== lastMobileLayout) {
        lastMobileLayout = mobileNow;
        renderTray();
        renderBattleStage();
      }
    }
    window.addEventListener('resize', onResize);

    // Expose read/test hook for verification without polluting production logic
    window.AQRiskLive = {
      getState: function () { return state; },
      renderAll: renderAll,
      mapToScreen: function (mx, my) { return renderer.mapToScreen(mx, my); },
      fitFull: function () { renderer.fitToViewport(false); },
      focusContinent: function (cid) { renderer.focusContinent(cid); },
      focusPair: function (a, b) { renderer.focusPair(a, b); },
      openModal: openModal
    };

    if (Store && typeof Store.subscribe === 'function') {
      Store.subscribe(function () {
        if (destroyed) return;
        var synced = loadProgress(Store);
        if (synced.xp > progress.xp || synced.wins > progress.wins) {
          progress = synced;
          renderer.setCosmetics(progress.pieceFinish, progress.mapTheme);
          renderIntelPanel();
        }
      });
    }
    renderAll();
    if (isMobileLayout()) { renderer.fitToViewport(true); syncActiveBlocFromView(); }

    return {
      destroy: function () {
        autosaveCampaign(true);
        destroyed = true;
        if (aiTimer) clearTimeout(aiTimer);
        stopDiceAnim();
        if (stopConfetti) { stopConfetti(); stopConfetti = null; }
        window.removeEventListener('resize', onResize);
        renderer.destroy();
        if (window.AQRiskLive) delete window.AQRiskLive;
      }
    };
  }

  if (!window.AQGamesModules) window.AQGamesModules = {};
  window.AQGamesModules.worldcorp = mountRiskGame;
})();
