/* ApolloQLabs Games — RISK: Options War Room
   Single-Screen 1080p & Mobile Tabletop RISK War-Room UI, Felt Dice Tray, Cards & Chronicle */
(function () {
  'use strict';

  var M = window.AQRiskMap;
  var E = window.AQRiskEngine;
  var R = window.AQRiskRender;

  function mountRiskGame(mount, helpers) {
    helpers = helpers || {};
    var SFX = helpers.SFX || window.AQGamesSFX || { play: function () {}, playCombo: function () {} };
    var Store = helpers.Store || null;
    var esc = helpers.esc || function (s) {
      return String(s == null ? '' : s).replace(/[&<>"']/g, function (m) {
        return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[m];
      });
    };

    var cfg = {
      playerCount: 4,
      humanDeskId: 'red',
      difficulty: 'normal',
      setupMode: 'quick',
      victoryMode: 'domination'
    };

    var state = E.createGame(cfg);
    var selectedId = null;
    var attackTargetId = null;
    var fortifyTargetId = null;
    var hoverId = null;
    var deployStep = 1; // 1 | 5 | 999
    var aiSpeed = 'normal'; // normal | fast | instant
    var mobileTab = 'actions'; // actions | log | desks
    var diceRolling = false;
    var lastDiceView = null;
    var aiTimer = 0;
    var destroyed = false;
    var activeModal = null; // null | 'setup' | 'cards' | 'rules' | 'gameover'
    var selectedCardIdxs = [];
    var cardFlipNotice = null;
    var cardFlipTimer = 0;
    var recordedWin = false;

    mount.innerHTML =
      '<div class="rk-root" id="rkRoot">' +
        '<div class="rk-phase-bar" id="rkPhaseBar">' +
          '<div class="rk-phase-main">' +
            '<span class="rk-phase-badge" id="rkPhaseBadge">DEPLOY</span>' +
            '<span class="rk-phase-prompt" id="rkPhasePrompt"></span>' +
          '</div>' +
          '<div class="rk-phase-tools">' +
            '<button type="button" class="aqa-gbtn sm rk-tool-btn" id="rkCardsBtn">🃏 Cards (<b id="rkCardsCount">0</b>)</button>' +
            '<button type="button" class="aqa-gbtn sm rk-tool-btn" id="rkSpeedBtn">⚡ AI: Normal</button>' +
            '<button type="button" class="aqa-gbtn sm rk-tool-btn" id="rkRulesBtn">📖 Rules</button>' +
            '<button type="button" class="aqa-gbtn sm rk-tool-btn" id="rkNewBtn">⚙ New Match</button>' +
          '</div>' +
        '</div>' +
        '<div class="rk-body">' +
          '<div class="rk-map-col">' +
            '<div class="rk-canvas-wrap" id="rkCanvasWrap">' +
              '<canvas class="rk-canvas" id="rkCanvas" aria-label="RISK Options War Room 42-Territory World Map"></canvas>' +
              '<div class="rk-zoom-ctrls">' +
                '<button type="button" class="aqa-gbtn sm rk-zbtn" id="rkZoomIn" aria-label="Zoom in">+</button>' +
                '<button type="button" class="aqa-gbtn sm rk-zbtn" id="rkZoomOut" aria-label="Zoom out">−</button>' +
                '<button type="button" class="aqa-gbtn sm rk-zbtn" id="rkZoomFit" aria-label="Fit map">Fit</button>' +
              '</div>' +
              '<div class="rk-card-toast" id="rkCardToast" hidden></div>' +
            '</div>' +
            '<div class="rk-hover-bar" id="rkHoverBar">Hover or tap any territory to inspect Contracts, Continent bonus &amp; routes.</div>' +
          '</div>' +
          '<aside class="rk-side">' +
            '<div class="rk-mob-tabs" id="rkMobTabs">' +
              '<button type="button" class="rk-mob-tab active" data-mtab="actions">🎲 Dice &amp; Actions</button>' +
              '<button type="button" class="rk-mob-tab" data-mtab="log">📜 Chronicle</button>' +
              '<button type="button" class="rk-mob-tab" data-mtab="desks">🏛 Desks</button>' +
            '</div>' +
            '<section class="rk-panel rk-players-panel" id="rkPlayersPanel">' +
              '<div class="rk-panel-hdr"><span>TRADING DESKS</span><span id="rkTurnTag">Turn 1</span></div>' +
              '<div class="rk-players-grid" id="rkPlayersGrid"></div>' +
            '</section>' +
            '<section class="rk-panel rk-tray-panel" id="rkTrayPanel">' +
              '<div class="rk-panel-hdr"><span id="rkTrayTitle">COMMAND &amp; FELT DICE TRAY</span><span id="rkNextTradeTag">Next Set: +4</span></div>' +
              '<div class="rk-tray-body" id="rkTrayBody"></div>' +
            '</section>' +
            '<section class="rk-panel rk-log-panel" id="rkLogPanel">' +
              '<div class="rk-panel-hdr"><span>BATTLE CHRONICLE</span><span id="rkLogCount">0 events</span></div>' +
              '<div class="rk-log-list" id="rkLogList"></div>' +
            '</section>' +
          '</aside>' +
        '</div>' +
        '<div class="rk-modal-back" id="rkModalBack" hidden></div>' +
      '</div>';

    var rootEl = mount.querySelector('#rkRoot');
    var canvas = mount.querySelector('#rkCanvas');
    var phaseBadgeEl = mount.querySelector('#rkPhaseBadge');
    var phasePromptEl = mount.querySelector('#rkPhasePrompt');
    var cardsCountEl = mount.querySelector('#rkCardsCount');
    var speedBtn = mount.querySelector('#rkSpeedBtn');
    var hoverBarEl = mount.querySelector('#rkHoverBar');
    var turnTagEl = mount.querySelector('#rkTurnTag');
    var playersGridEl = mount.querySelector('#rkPlayersGrid');
    var trayTitleEl = mount.querySelector('#rkTrayTitle');
    var nextTradeTagEl = mount.querySelector('#rkNextTradeTag');
    var trayBodyEl = mount.querySelector('#rkTrayBody');
    var logCountEl = mount.querySelector('#rkLogCount');
    var logListEl = mount.querySelector('#rkLogList');
    var modalBackEl = mount.querySelector('#rkModalBack');
    var modalHost = document.getElementById('aqArcadeOverlay') || document.body;
    if (modalBackEl && modalHost) modalHost.appendChild(modalBackEl);
    var cardToastEl = mount.querySelector('#rkCardToast');

    var renderer = R.createRenderer(canvas);
    renderer.start();

    function playSound(kind) {
      try {
        if (kind === 'dice') SFX.play('click');
        else if (kind === 'deploy') SFX.play('coin');
        else if (kind === 'hit') SFX.play('hit');
        else if (kind === 'capture') SFX.play('waveClear');
        else if (kind === 'card') SFX.play('prize');
        else if (kind === 'win') SFX.play('win');
        else if (kind === 'lose') SFX.play('lose');
        else SFX.play('click');
      } catch (_) {}
    }

    function computeTargets() {
      var map = {};
      if (!state || state.phase === 'gameover') return map;
      var p = state.players[state.currentPlayer];
      if (!p || !p.isHuman) return map;

      if (state.phase === 'setup_claim') {
        M.TERRITORIES.forEach(function (t) {
          if (state.territories[t.id].owner === null) map[t.id] = 'claim';
        });
      } else if (state.phase === 'setup_place' || state.phase === 'pick_capital' || state.phase === 'deploy') {
        M.TERRITORIES.forEach(function (t) {
          if (state.territories[t.id].owner === 0) map[t.id] = 'deploy';
        });
      } else if (state.phase === 'attack' && selectedId) {
        E.getAdjacentEnemies(state, selectedId).forEach(function (id) { map[id] = 'attack'; });
      } else if (state.phase === 'fortify' && selectedId) {
        M.getConnectedOwned(selectedId, 0, state.territories).forEach(function (id) { map[id] = 'fortify'; });
      }
      return map;
    }

    function syncRenderer() {
      renderer.setView({
        state: state,
        hoverId: hoverId,
        selectedId: selectedId,
        targetIds: computeTargets(),
        previewToId: attackTargetId || fortifyTargetId || null
      });
    }

    function showCardFlipToast(card) {
      if (!card) return;
      cardFlipNotice = card;
      var icon = card.type === 'wild' ? '🦢' : (card.type === 'whale' ? '🐋' : (card.type === 'spread' ? '⚡' : '📄'));
      var title = card.type === 'wild' ? 'BLACK SWAN WILD' : card.territoryName;
      var sub = card.type === 'wild' ? 'Matches any piece in a 3-card set' : (M.PIECE_TYPES[card.type].label + ' Card Earned!');
      cardToastEl.innerHTML =
        '<div class="rk-card-flip">' +
          '<span class="rk-cf-ico">' + icon + '</span>' +
          '<div class="rk-cf-tx"><b>' + esc(title) + '</b><small>' + esc(sub) + '</small></div>' +
        '</div>';
      cardToastEl.hidden = false;
      if (cardFlipTimer) clearTimeout(cardFlipTimer);
      cardFlipTimer = setTimeout(function () { cardToastEl.hidden = true; }, 3200);
    }

    function updateHoverBar(id) {
      if (!id || !M.BY_ID[id]) {
        hoverBarEl.textContent = 'Hover or tap any territory to inspect Contracts, Continent bonus & routes.';
        return;
      }
      var def = M.BY_ID[id];
      var cont = M.CONT_BY_ID[def.continent];
      var ts = state.territories[id];
      var owner = ts.owner !== null ? state.players[ts.owner] : null;
      var piecesStr = ts.troops > 0 ? M.formatPieces(ts.troops) : 'Unclaimed';
      var capTxt = ts.isCapital ? ' · ★ HQ CAPITAL (+1 Def Die)' : '';
      hoverBarEl.innerHTML =
        '<b>' + esc(def.name) + '</b>' +
        ' <span class="rk-hb-sep">·</span> ' + esc(cont.name) + ' (' + esc(cont.subtitle) + ' +' + cont.bonus + ')' +
        ' <span class="rk-hb-sep">·</span> ' + (owner ? ('<span class="rk-dot rk-desk-' + owner.id + '"></span> ' + esc(owner.name)) : 'Unclaimed') +
        ' <span class="rk-hb-sep">·</span> <b>' + esc(piecesStr) + '</b>' + capTxt;
    }

    function renderPhaseBar() {
      var p = state.players[state.currentPlayer];
      var humanTurn = p && p.isHuman;
      var badge = 'WAR ROOM';
      var prompt = '';
      var cls = 'rk-phase-badge';

      if (state.phase === 'gameover') {
        var winP = state.players[state.winner];
        badge = winP && winP.isHuman ? 'VICTORY' : 'DEFEAT';
        cls += winP && winP.isHuman ? ' win' : ' lose';
        prompt = winP ? (winP.name + ' achieved Global Market Domination in ' + state.turn + ' turns!') : 'Match ended.';
      } else if (!humanTurn) {
        badge = 'AI TURN';
        cls += ' ai';
        prompt = p.name + ' (' + p.colorName + ') is executing orders — watch the map & Battle Chronicle…';
      } else if (state.phase === 'setup_claim') {
        badge = 'CLAIM';
        prompt = 'MANUAL CLAIM: Click any unclaimed territory on the map to claim it (or Auto-Finish Setup).';
      } else if (state.phase === 'setup_place') {
        badge = 'SETUP';
        prompt = 'SETUP DEPLOY: Place ' + p.setupPool + ' remaining starting Contracts on territories you control.';
      } else if (state.phase === 'pick_capital') {
        badge = 'CAPITAL';
        cls += ' gold';
        prompt = 'CAPITAL CONQUEST: Click any territory you control to fortify your HQ Capital (+3 Contracts & +1 Defense Die).';
      } else if (state.phase === 'deploy') {
        badge = 'DEPLOY';
        cls += ' gold';
        if (p.cards.length >= 5) {
          prompt = 'FORCED CARD TRADE: You hold ' + p.cards.length + ' Risk Cards — open Cards and trade a 3-card set first!';
        } else {
          prompt = 'DEPLOY: Place ' + state.deployPool + ' ' + (state.deployPool === 1 ? 'Contract' : 'Contracts') + ' — click any territory you control.';
        }
      } else if (state.phase === 'attack') {
        badge = 'ATTACK';
        cls += ' atk';
        if (!selectedId) {
          prompt = 'ATTACK: Select your territory (2+ Contracts), then click an adjacent rival to roll dice.';
        } else if (!attackTargetId) {
          prompt = 'ATTACK FROM ' + M.BY_ID[selectedId].name.toUpperCase() + ': Click a glowing adjacent rival territory to battle.';
        } else {
          prompt = 'BATTLE READY: ' + M.BY_ID[selectedId].name + ' → ' + M.BY_ID[attackTargetId].name + ' — Roll Once or Blitz!';
        }
      } else if (state.phase === 'conquer_advance') {
        badge = 'CONQUERED!';
        cls += ' win';
        var adv = state.pendingAdvance;
        prompt = 'TERRITORY CAPTURED: Advance ' + adv.min + '–' + adv.max + ' Contracts from ' + M.BY_ID[adv.fromId].name + ' into ' + M.BY_ID[adv.toId].name + '.';
      } else if (state.phase === 'fortify') {
        badge = 'FORTIFY / HEDGE';
        cls += ' fort';
        if (!selectedId) {
          prompt = 'FORTIFY / HEDGE: Select a territory (2+ Contracts) to reposition across connected desks, or End Turn.';
        } else if (!fortifyTargetId) {
          prompt = 'HEDGE FROM ' + M.BY_ID[selectedId].name.toUpperCase() + ': Click any highlighted connected territory you control.';
        } else {
          prompt = 'CONFIRM HEDGE: Choose how many Contracts to move from ' + M.BY_ID[selectedId].name + ' to ' + M.BY_ID[fortifyTargetId].name + '.';
        }
      }

      phaseBadgeEl.className = cls;
      phaseBadgeEl.textContent = badge;
      phasePromptEl.textContent = prompt;
      cardsCountEl.textContent = String(state.players[0].cards.length);
      var cardsBtn = mount.querySelector('#rkCardsBtn');
      if (cardsBtn) cardsBtn.classList.toggle('rk-pulse-gold', humanTurn && state.phase === 'deploy' && state.players[0].cards.length >= 3);
      nextTradeTagEl.textContent = 'Next Set: +' + M.getTradeInValue(state.tradeCount);
      turnTagEl.textContent = 'Turn ' + state.turn + ' · ' + (state.victoryMode === 'capital' ? 'Capitals' : 'Domination');
    }

    function renderPlayers() {
      var html = '';
      for (var i = 0; i < state.players.length; i++) {
        var p = state.players[i];
        var sum = E.getPlayerSummary(state, i);
        var active = i === state.currentPlayer && state.phase !== 'gameover';
        html +=
          '<div class="rk-pcard' + (active ? ' active' : '') + (p.eliminated ? ' out' : '') + '">' +
            '<div class="rk-pcard-top">' +
              '<span class="rk-dot rk-desk-' + p.id + '">' + p.emblem + '</span>' +
              '<b class="rk-pname">' + esc(p.name) + (p.isHuman ? ' (You)' : '') + '</b>' +
              '<span class="rk-pcards">🃏' + sum.cards + '</span>' +
            '</div>' +
            '<div class="rk-pcard-stats">' +
              '<span>🗺 ' + sum.territories + '</span>' +
              '<span>⚔ ' + sum.troops + '</span>' +
              (sum.continents.length ? '<span class="rk-pcont">★+' + sum.continents.reduce(function (a, c) { return a + c.bonus; }, 0) + '</span>' : '') +
            '</div>' +
          '</div>';
      }
      playersGridEl.innerHTML = html;
    }

    function renderDiceFelt() {
      var atkDice = (lastDiceView && lastDiceView.atkDice) ? lastDiceView.atkDice : [6, 4, 2];
      var defDice = (lastDiceView && lastDiceView.defDice) ? lastDiceView.defDice : [5, 3];
      var pairs = (lastDiceView && lastDiceView.pairs) ? lastDiceView.pairs : [];
      var isPlaceholder = !lastDiceView;

      var atkHtml = atkDice.map(function (v, idx) {
        var pr = pairs[idx];
        var resCls = pr ? (pr.winner === 'attacker' ? ' win' : ' lose') : '';
        return '<div class="rk-die atk' + (diceRolling ? ' rolling' : '') + resCls + (isPlaceholder ? ' idle' : '') + '">' + v + '</div>';
      }).join('');

      var defHtml = defDice.map(function (v, idx) {
        var pr = pairs[idx];
        var resCls = pr ? (pr.winner === 'defender' ? ' win' : ' lose') : '';
        return '<div class="rk-die def' + (diceRolling ? ' rolling' : '') + resCls + (isPlaceholder ? ' idle' : '') + '">' + v + '</div>';
      }).join('');

      var summary = isPlaceholder
        ? 'Classic 3 Red vs 2 White Dice · Tie goes to Defender'
        : (M.BY_ID[lastDiceView.fromId].name + ' → ' + M.BY_ID[lastDiceView.toId].name +
           ' · Lost: Atk -' + lastDiceView.atkLosses + ', Def -' + lastDiceView.defLosses);

      return (
        '<div class="rk-felt">' +
          '<div class="rk-felt-row">' +
            '<div class="rk-dice-grp"><small>RED ATTACK</small><div class="rk-dice-line">' + atkHtml + '</div></div>' +
            '<div class="rk-vs">VS</div>' +
            '<div class="rk-dice-grp"><small>WHITE DEFENSE</small><div class="rk-dice-line">' + defHtml + '</div></div>' +
          '</div>' +
          '<div class="rk-felt-cap">' + esc(summary) + '</div>' +
        '</div>'
      );
    }

    function renderTray() {
      var p = state.players[state.currentPlayer];
      var humanTurn = p && p.isHuman;

      if (state.phase === 'gameover') {
        trayTitleEl.textContent = 'MATCH COMPLETE';
        trayBodyEl.innerHTML =
          renderDiceFelt() +
          '<div class="rk-act-row">' +
            '<button type="button" class="aqa-gbtn primary" id="rkOpenSummaryBtn">🏆 View Battle Stats</button>' +
            '<button type="button" class="aqa-gbtn" id="rkQuickRematchBtn">↻ Play Again</button>' +
          '</div>';
        var sumBtn = trayBodyEl.querySelector('#rkOpenSummaryBtn');
        var remBtn = trayBodyEl.querySelector('#rkQuickRematchBtn');
        if (sumBtn) sumBtn.addEventListener('click', function () { openModal('gameover'); });
        if (remBtn) remBtn.addEventListener('click', function () { startNewMatch(cfg); });
        return;
      }

      if (!humanTurn) {
        trayTitleEl.textContent = 'RIVAL DESK EXECUTING…';
        trayBodyEl.innerHTML =
          renderDiceFelt() +
          '<div class="rk-ai-banner">' +
            '<span class="rk-dot rk-desk-' + p.id + '">' + p.emblem + '</span>' +
            '<span><b>' + esc(p.name) + '</b> is taking their turn…</span>' +
          '</div>';
        return;
      }

      if (state.phase === 'setup_claim' || state.phase === 'setup_place') {
        trayTitleEl.textContent = state.phase === 'setup_claim' ? 'MANUAL CLAIM' : 'STARTING DEPLOYMENT';
        trayBodyEl.innerHTML =
          '<div class="rk-info-box">Click territories on the map to claim &amp; place starting Contracts, or let the dealer auto-complete setup.</div>' +
          '<div class="rk-act-row"><button type="button" class="aqa-gbtn primary" id="rkAutoSetupBtn">⚡ Auto-Finish Setup</button></div>';
        trayBodyEl.querySelector('#rkAutoSetupBtn').addEventListener('click', function () {
          E.autoFinishSetup(state);
          playSound('deploy');
          renderAll();
        });
        return;
      }

      if (state.phase === 'pick_capital') {
        trayTitleEl.textContent = 'SELECT HQ CAPITAL';
        trayBodyEl.innerHTML =
          '<div class="rk-info-box">Click any territory you control to establish your fortified HQ Capital (<b>+3 Contracts</b> &amp; <b>3 White Defense Dice</b>). Hold all Capitals to win!</div>';
        return;
      }

      if (state.phase === 'deploy') {
        trayTitleEl.textContent = 'DEPLOY REINFORCEMENTS';
        var bd = state.deployBreakdown || { base: 3, continentBonus: 0, continents: [] };
        var mustTrade = p.cards.length >= 5;
        trayBodyEl.innerHTML =
          '<div class="rk-deploy-readout">' +
            '<div class="rk-deploy-big"><b>' + state.deployPool + '</b><small>Contracts to Place</small></div>' +
            '<div class="rk-deploy-meta">Base +' + bd.base + (bd.continentBonus ? (' · Continents +' + bd.continentBonus) : '') + '<br>Click any owned territory</div>' +
          '</div>' +
          '<div class="rk-step-row">' +
            '<button type="button" class="aqa-gbtn sm' + (deployStep === 1 ? ' primary' : '') + '" data-dstep="1">+1</button>' +
            '<button type="button" class="aqa-gbtn sm' + (deployStep === 5 ? ' primary' : '') + '" data-dstep="5">+5</button>' +
            '<button type="button" class="aqa-gbtn sm' + (deployStep === 999 ? ' primary' : '') + '" data-dstep="999">Deploy All</button>' +
            (p.cards.length >= 3 ? '<button type="button" class="aqa-gbtn sm' + (mustTrade ? ' primary' : '') + '" id="rkTradeNowBtn">🃏 Trade Cards (' + p.cards.length + ')</button>' : '') +
          '</div>';
        trayBodyEl.querySelectorAll('[data-dstep]').forEach(function (b) {
          b.addEventListener('click', function () {
            deployStep = Number(b.getAttribute('data-dstep')) || 1;
            playSound('click');
            renderTray();
          });
        });
        var tb = trayBodyEl.querySelector('#rkTradeNowBtn');
        if (tb) tb.addEventListener('click', function () { openModal('cards'); });
        return;
      }

      if (state.phase === 'conquer_advance' && state.pendingAdvance) {
        var adv = state.pendingAdvance;
        var defVal = adv.max;
        trayTitleEl.textContent = 'ADVANCE CONTRACTS';
        trayBodyEl.innerHTML =
          renderDiceFelt() +
          '<div class="rk-slider-box">' +
            '<div class="rk-slider-hdr"><span>Move into <b>' + esc(M.BY_ID[adv.toId].name) + '</b></span><b id="rkAdvVal">' + defVal + '</b></div>' +
            '<input type="range" class="rk-range" id="rkAdvRange" min="' + adv.min + '" max="' + adv.max + '" value="' + defVal + '">' +
          '</div>' +
          '<div class="rk-act-row">' +
            '<button type="button" class="aqa-gbtn primary" id="rkAdvConfirmBtn">✓ Advance Contracts</button>' +
          '</div>';
        var rng = trayBodyEl.querySelector('#rkAdvRange');
        var valEl = trayBodyEl.querySelector('#rkAdvVal');
        rng.addEventListener('input', function () { valEl.textContent = rng.value; });
        trayBodyEl.querySelector('#rkAdvConfirmBtn').addEventListener('click', function () {
          var qty = Number(rng.value) || adv.min;
          var r = E.advanceTroops(state, qty);
          if (r.ok) {
            renderer.spawnMarch(r.fromId, r.toId, state.players[0].fill, r.count, 'fortify');
            playSound('deploy');
            selectedId = r.toId;
            attackTargetId = null;
            renderAll();
          }
        });
        return;
      }

      if (state.phase === 'attack') {
        trayTitleEl.textContent = 'ATTACK & FELT DICE TRAY';
        var ready = selectedId && attackTargetId && state.territories[selectedId].troops >= 2 && state.territories[attackTargetId].owner !== 0;
        var matchTxt = ready
          ? ('<b>' + esc(M.BY_ID[selectedId].name) + '</b> (' + state.territories[selectedId].troops + ') ⚔ <b>' + esc(M.BY_ID[attackTargetId].name) + '</b> (' + state.territories[attackTargetId].troops + ')')
          : (selectedId ? ('Selected <b>' + esc(M.BY_ID[selectedId].name) + '</b> (' + state.territories[selectedId].troops + ') — tap a glowing rival neighbor.') : 'Tap your territory (2+ Contracts), then an adjacent rival.');

        trayBodyEl.innerHTML =
          renderDiceFelt() +
          '<div class="rk-matchup">' + matchTxt + '</div>' +
          '<div class="rk-act-row">' +
            '<button type="button" class="aqa-gbtn primary" id="rkRollBtn"' + (ready ? '' : ' disabled') + '>🎲 Roll Once</button>' +
            '<button type="button" class="aqa-gbtn rk-blitz-btn" id="rkBlitzBtn"' + (ready ? '' : ' disabled') + '>⚡ Blitz</button>' +
            '<button type="button" class="aqa-gbtn" id="rkEndAtkBtn">Fortify →</button>' +
          '</div>';

        var rollBtn = trayBodyEl.querySelector('#rkRollBtn');
        var blitzBtn = trayBodyEl.querySelector('#rkBlitzBtn');
        var endAtkBtn = trayBodyEl.querySelector('#rkEndAtkBtn');

        if (rollBtn) rollBtn.addEventListener('click', function () { executeHumanBattle(false); });
        if (blitzBtn) blitzBtn.addEventListener('click', function () { executeHumanBattle(true); });
        if (endAtkBtn) endAtkBtn.addEventListener('click', function () {
          var res = E.endAttackPhase(state);
          selectedId = null;
          attackTargetId = null;
          if (res.card) {
            playSound('card');
            showCardFlipToast(res.card);
            renderer.spawnBanner('TERRITORY CARD EARNED!', res.card.type === 'wild' ? 'Black Swan Wild' : (res.card.territoryName + ' · ' + M.PIECE_TYPES[res.card.type].label), '#f0b93a');
          } else {
            playSound('click');
          }
          renderAll();
        });
        return;
      }

      if (state.phase === 'fortify') {
        trayTitleEl.textContent = 'FORTIFY / HEDGE POSITION';
        var canMove = selectedId && fortifyTargetId && state.territories[selectedId].troops >= 2;
        var maxMove = canMove ? state.territories[selectedId].troops - 1 : 1;
        trayBodyEl.innerHTML =
          (canMove
            ? '<div class="rk-slider-box">' +
                '<div class="rk-slider-hdr"><span>Hedge <b>' + esc(M.BY_ID[selectedId].name) + '</b> → <b>' + esc(M.BY_ID[fortifyTargetId].name) + '</b></span><b id="rkFortVal">' + maxMove + '</b></div>' +
                '<input type="range" class="rk-range" id="rkFortRange" min="1" max="' + maxMove + '" value="' + maxMove + '">' +
              '</div>'
            : '<div class="rk-info-box">Select an owned territory (2+ Contracts), then any connected owned territory to reposition Contracts once this turn.</div>') +
          '<div class="rk-act-row">' +
            (canMove ? '<button type="button" class="aqa-gbtn primary" id="rkFortConfirmBtn">🛡 Confirm Hedge</button>' : '') +
            '<button type="button" class="aqa-gbtn" id="rkEndTurnBtn">End Turn →</button>' +
          '</div>';

        var fr = trayBodyEl.querySelector('#rkFortRange');
        var fv = trayBodyEl.querySelector('#rkFortVal');
        if (fr && fv) fr.addEventListener('input', function () { fv.textContent = fr.value; });
        var fc = trayBodyEl.querySelector('#rkFortConfirmBtn');
        if (fc) fc.addEventListener('click', function () {
          var amt = Number(fr.value) || 1;
          var r = E.fortify(state, selectedId, fortifyTargetId, amt);
          if (r.ok) {
            renderer.spawnMarch(r.fromId, r.toId, state.players[0].fill, r.amount, 'fortify');
            playSound('deploy');
            selectedId = null;
            fortifyTargetId = null;
            renderAll();
            scheduleAi();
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

    function renderAll() {
      renderPhaseBar();
      renderPlayers();
      renderTray();
      renderLog();
      applyMobileTabs();
      syncRenderer();
      if (state.phase === 'gameover' && !recordedWin) {
        recordedWin = true;
        var winP = state.players[state.winner];
        var hStats = state.players[0].stats;
        var score = hStats.territoriesTaken * 220 + hStats.battlesWon * 45 + (winP && winP.isHuman ? 2500 : 0);
        if (Store && Store.recordGameScore) {
          Store.recordGameScore('worldcorp', score, { stage: state.turn, streak: hStats.territoriesTaken });
          if (winP && winP.isHuman && Store.award) Store.award(95, 160, { corpWin: true, streak: true });
        }
        playSound(winP && winP.isHuman ? 'win' : 'lose');
        openModal('gameover');
      }
    }

    function executeHumanBattle(isBlitz) {
      if (!selectedId || !attackTargetId) return;
      var fromId = selectedId, toId = attackTargetId;
      diceRolling = true;
      playSound('dice');
      renderTray();

      var res = isBlitz ? E.attackBlitz(state, fromId, toId) : E.attackOnce(state, fromId, toId);
      var b = isBlitz ? res.last : res;
      if (!res.ok || !b) { diceRolling = false; renderAll(); return; }

      lastDiceView = b;
      var atkCol = state.players[b.attackerIdx].fill;
      var defCol = state.players[b.defenderIdx].fill;
      renderer.spawnMarch(fromId, toId, atkCol, b.atkDice.length, 'attack');
      renderer.spawnClash(toId, atkCol, defCol, isBlitz ? res.totalAtkLoss : b.atkLosses, isBlitz ? res.totalDefLoss : b.defLosses);

      if (b.conquered) {
        playSound('capture');
        renderer.spawnCapture(toId, atkCol, M.BY_ID[toId].name.toUpperCase() + ' CAPTURED!');
        if (b.continentConquered) {
          renderer.spawnBanner(b.continentConquered.name.toUpperCase() + ' CONQUERED!', b.continentConquered.subtitle + ' · +' + b.continentConquered.bonus + ' Contracts / Turn', '#fde047');
        }
      } else {
        playSound('hit');
      }

      setTimeout(function () {
        if (destroyed) return;
        diceRolling = false;
        if (state.phase === 'attack' && (state.territories[fromId].troops < 2 || state.territories[toId].owner === 0)) {
          attackTargetId = null;
        }
        renderAll();
      }, 240);
    }

    function scheduleAi() {
      if (destroyed || state.phase === 'gameover') return;
      var p = state.players[state.currentPlayer];
      if (!p || p.isHuman) return;

      var delay = aiSpeed === 'instant' ? 20 : (aiSpeed === 'fast' ? 130 : 380);
      if (aiTimer) clearTimeout(aiTimer);
      aiTimer = setTimeout(function runStep() {
        if (destroyed || state.phase === 'gameover') return;
        var curP = state.players[state.currentPlayer];
        if (!curP || curP.isHuman) { renderAll(); return; }

        var step = E.aiStep(state);
        if (step.type === 'deploy') {
          renderer.spawnDeploy(step.territoryId, curP.fill, step.amount);
        } else if (step.type === 'trade') {
          renderer.spawnBanner(curP.name + ' TRADED CARDS!', '+' + step.value + ' Contracts Deployed', curP.fill);
        } else if (step.type === 'attack' && step.battle) {
          var b = step.battle;
          lastDiceView = b;
          renderer.spawnMarch(b.fromId, b.toId, curP.fill, b.atkDice.length, 'attack');
          renderer.spawnClash(b.toId, curP.fill, state.players[b.defenderIdx].fill, b.atkLosses, b.defLosses);
          if (b.conquered) {
            renderer.spawnCapture(b.toId, curP.fill, curP.name + ' CAPTURED!');
            if (b.continentConquered) {
              renderer.spawnBanner(curP.name + ' CONTROLS ' + b.continentConquered.name.toUpperCase() + '!', '+' + b.continentConquered.bonus + ' Contracts / Turn', curP.fill);
            }
          }
        } else if (step.type === 'fortify') {
          renderer.spawnMarch(step.fromId, step.toId, curP.fill, step.amount, 'fortify');
        }

        renderAll();
        if (state.phase !== 'gameover' && !state.players[state.currentPlayer].isHuman) {
          scheduleAi();
        }
      }, delay);
    }

    function handleTerritoryClick(terr) {
      if (!terr || state.phase === 'gameover') return;
      var p = state.players[state.currentPlayer];
      if (!p || !p.isHuman) return;
      var id = terr.id;
      var ts = state.territories[id];

      if (state.phase === 'setup_claim') {
        var cRes = E.claimTerritory(state, id);
        if (cRes.ok) {
          renderer.spawnDeploy(id, p.fill, 1);
          playSound('deploy');
          renderAll();
          scheduleAi();
        }
        return;
      }

      if (state.phase === 'setup_place') {
        var pRes = E.placeSetupContract(state, id);
        if (pRes.ok) {
          renderer.spawnDeploy(id, p.fill, 1);
          playSound('deploy');
          renderAll();
          scheduleAi();
        }
        return;
      }

      if (state.phase === 'pick_capital') {
        var capRes = E.pickCapital(state, id);
        if (capRes.ok) {
          renderer.spawnCapture(id, p.fill, 'HQ CAPITAL!');
          playSound('capture');
          renderAll();
        }
        return;
      }

      if (state.phase === 'deploy') {
        if (p.cards.length >= 5) { openModal('cards'); return; }
        if (ts.owner !== 0) return;
        var qty = Math.min(state.deployPool, deployStep);
        var dRes = E.deployTroops(state, id, qty);
        if (dRes.ok) {
          renderer.spawnDeploy(id, p.fill, dRes.amount);
          playSound('deploy');
          renderAll();
        }
        return;
      }

      if (state.phase === 'attack') {
        if (ts.owner === 0) {
          if (ts.troops >= 2) {
            selectedId = id;
            attackTargetId = null;
            playSound('click');
            renderAll();
          }
          return;
        }
        if (selectedId && E.getAdjacentEnemies(state, selectedId).indexOf(id) >= 0) {
          attackTargetId = id;
          playSound('click');
          renderAll();
        }
        return;
      }

      if (state.phase === 'fortify') {
        if (ts.owner !== 0) return;
        if (!selectedId) {
          if (ts.troops >= 2) {
            selectedId = id;
            fortifyTargetId = null;
            playSound('click');
            renderAll();
          }
        } else if (id === selectedId) {
          selectedId = null;
          fortifyTargetId = null;
          renderAll();
        } else if (M.getConnectedOwned(selectedId, 0, state.territories).indexOf(id) >= 0) {
          fortifyTargetId = id;
          playSound('click');
          renderAll();
        } else if (ts.troops >= 2) {
          selectedId = id;
          fortifyTargetId = null;
          playSound('click');
          renderAll();
        }
      }
    }

    // ===== MODALS: CARDS / RULES / NEW MATCH / GAMEOVER =====
    function closeModal() {
      activeModal = null;
      modalBackEl.hidden = true;
      modalBackEl.innerHTML = '';
    }

    function openModal(kind) {
      activeModal = kind;
      modalBackEl.hidden = false;

      if (kind === 'cards') {
        renderCardsModal();
      } else if (kind === 'rules') {
        modalBackEl.innerHTML =
          '<div class="rk-modal">' +
            '<div class="rk-modal-hdr"><b>📖 RISK: Options War Room — Official Classic Rules</b><button type="button" class="aqa-gbtn sm" id="rkCloseMod">✕</button></div>' +
            '<div class="rk-rules-grid">' +
              '<div class="rk-rule-card"><h4>Continent Bonuses (Per Turn)</h4>' +
                M.CONTINENTS.map(function (c) {
                  return '<div class="rk-rule-row"><span>' + esc(c.name) + ' · <small>' + esc(c.subtitle) + '</small></span><b>+' + c.bonus + '</b></div>';
                }).join('') +
              '</div>' +
              '<div class="rk-rule-card"><h4>Classic Army Pieces (1 / 5 / 10)</h4>' +
                '<div class="rk-rule-row"><span>📄 Contract (Infantry)</span><b>1</b></div>' +
                '<div class="rk-rule-row"><span>⚡ Spread (Cavalry)</span><b>5</b></div>' +
                '<div class="rk-rule-row"><span>🐋 Whale (Artillery)</span><b>10</b></div>' +
                '<div class="rk-rule-row"><span>🦢 Black Swan Wild</span><b>Any</b></div>' +
              '</div>' +
              '<div class="rk-rule-card"><h4>Card Set Ladder</h4>' +
                '<p>Trade 3-of-a-kind or 1-of-each during Deploy: <b>4 → 6 → 8 → 10 → 12 → 15 → 20 → +5…</b></p>' +
                '<p>Own a territory on a traded card for <b>+2 bonus Contracts</b> directly on that territory. Forced trade at <b>5 cards</b>.</p>' +
              '</div>' +
              '<div class="rk-rule-card"><h4>Classic 3v2 Dice &amp; Turn Loop</h4>' +
                '<p><b>1. Deploy:</b> max(3, territories ÷ 3) + Continents + Cards.</p>' +
                '<p><b>2. Attack:</b> Up to 3 Red Attack vs 2 White Defense dice. <b>Ties go to Defender!</b> Earn 1 Risk Card if you conquer ≥1 territory.</p>' +
                '<p><b>3. Fortify / Hedge:</b> 1 move across any connected chain of territories you control.</p>' +
              '</div>' +
            '</div>' +
          '</div>';
        modalBackEl.querySelector('#rkCloseMod').addEventListener('click', closeModal);
      } else if (kind === 'setup') {
        modalBackEl.innerHTML =
          '<div class="rk-modal">' +
            '<div class="rk-modal-hdr"><b>⚙ New RISK: Options War Room Match</b><button type="button" class="aqa-gbtn sm" id="rkCloseMod">✕</button></div>' +
            '<div class="rk-setup-form">' +
              '<label class="rk-field"><span>Players (2–6 Desks)</span>' +
                '<select id="rkCfgCount">' + [2, 3, 4, 5, 6].map(function (n) { return '<option value="' + n + '"' + (cfg.playerCount === n ? ' selected' : '') + '>' + n + ' Trading Desks</option>'; }).join('') + '</select>' +
              '</label>' +
              '<label class="rk-field"><span>Your Desk &amp; Color</span>' +
                '<select id="rkCfgDesk">' + M.DESKS.map(function (d) { return '<option value="' + d.id + '"' + (cfg.humanDeskId === d.id ? ' selected' : '') + '>' + d.name + ' (' + d.colorName + ')</option>'; }).join('') + '</select>' +
              '</label>' +
              '<label class="rk-field"><span>AI Difficulty</span>' +
                '<select id="rkCfgDiff">' +
                  '<option value="easy"' + (cfg.difficulty === 'easy' ? ' selected' : '') + '>Easy</option>' +
                  '<option value="normal"' + (cfg.difficulty === 'normal' ? ' selected' : '') + '>Normal</option>' +
                  '<option value="hard"' + (cfg.difficulty === 'hard' ? ' selected' : '') + '>Hard (Tactical)</option>' +
                '</select>' +
              '</label>' +
              '<label class="rk-field"><span>Setup Mode</span>' +
                '<select id="rkCfgSetup">' +
                  '<option value="quick"' + (cfg.setupMode === 'quick' ? ' selected' : '') + '>Quick-Deal (Pre-Deployed)</option>' +
                  '<option value="manual"' + (cfg.setupMode === 'manual' ? ' selected' : '') + '>Manual Claim (Classic)</option>' +
                '</select>' +
              '</label>' +
              '<label class="rk-field"><span>Victory Mode</span>' +
                '<select id="rkCfgVic">' +
                  '<option value="domination"' + (cfg.victoryMode === 'domination' ? ' selected' : '') + '>Classic Domination (All 42)</option>' +
                  '<option value="capital"' + (cfg.victoryMode === 'capital' ? ' selected' : '') + '>Capital Conquest (Hold All HQs)</option>' +
                '</select>' +
              '</label>' +
              '<div class="rk-act-row"><button type="button" class="aqa-gbtn primary" id="rkLaunchNewBtn">⚔ Launch Match</button></div>' +
            '</div>' +
          '</div>';
        modalBackEl.querySelector('#rkCloseMod').addEventListener('click', closeModal);
        modalBackEl.querySelector('#rkLaunchNewBtn').addEventListener('click', function () {
          var nextCfg = {
            playerCount: Number(modalBackEl.querySelector('#rkCfgCount').value) || 4,
            humanDeskId: modalBackEl.querySelector('#rkCfgDesk').value || 'red',
            difficulty: modalBackEl.querySelector('#rkCfgDiff').value || 'normal',
            setupMode: modalBackEl.querySelector('#rkCfgSetup').value || 'quick',
            victoryMode: modalBackEl.querySelector('#rkCfgVic').value || 'domination'
          };
          closeModal();
          startNewMatch(nextCfg);
        });
      } else if (kind === 'gameover') {
        var winP = state.players[state.winner];
        var h = state.players[0];
        var hSum = E.getPlayerSummary(state, 0);
        modalBackEl.innerHTML =
          '<div class="rk-modal">' +
            '<div class="rk-modal-hdr"><b>' + (winP && winP.isHuman ? '🏆 GLOBAL MARKET DOMINATION!' : '📉 LIQUIDATED — MATCH OVER') + '</b><button type="button" class="aqa-gbtn sm" id="rkCloseMod">✕</button></div>' +
            '<div class="rk-stats-grid">' +
              '<div class="rk-stat-box"><small>Winner</small><b>' + esc(winP ? winP.name : '—') + '</b></div>' +
              '<div class="rk-stat-box"><small>Turns</small><b>' + state.turn + '</b></div>' +
              '<div class="rk-stat-box"><small>Territories Taken</small><b>' + h.stats.territoriesTaken + '</b></div>' +
              '<div class="rk-stat-box"><small>Battles Won</small><b>' + h.stats.battlesWon + ' / ' + (h.stats.battlesWon + h.stats.battlesLost) + '</b></div>' +
              '<div class="rk-stat-box"><small>Dice Luck</small><b>' + hSum.diceLuckPct + '%</b></div>' +
              '<div class="rk-stat-box"><small>Cards Traded</small><b>' + h.stats.cardsTraded + ' sets</b></div>' +
            '</div>' +
            '<div class="rk-act-row"><button type="button" class="aqa-gbtn primary" id="rkPlayAgainMod">↻ New Match</button></div>' +
          '</div>';
        modalBackEl.querySelector('#rkCloseMod').addEventListener('click', closeModal);
        modalBackEl.querySelector('#rkPlayAgainMod').addEventListener('click', function () { closeModal(); startNewMatch(cfg); });
      }
    }

    function renderCardsModal() {
      var p = state.players[0];
      var canTradeNow = state.currentPlayer === 0 && (state.phase === 'deploy' || (state.phase === 'attack' && p.cards.length >= 6));
      var ownedMap = {};
      E.ownedTerritories(state, 0).forEach(function (id) { ownedMap[id] = true; });
      var bestSet = M.findBestCardSet(p.cards, ownedMap);
      var nextVal = M.getTradeInValue(state.tradeCount);

      var cardsHtml = p.cards.length
        ? p.cards.map(function (c, idx) {
            var isSel = selectedCardIdxs.indexOf(idx) >= 0;
            var owned = c.territoryId && ownedMap[c.territoryId];
            var ico = c.type === 'wild' ? '🦢' : (c.type === 'whale' ? '🐋' : (c.type === 'spread' ? '⚡' : '📄'));
            return (
              '<button type="button" class="rk-card-tile' + (isSel ? ' sel' : '') + (owned ? ' owned' : '') + '" data-cidx="' + idx + '">' +
                '<span class="rk-ct-ico">' + ico + '</span>' +
                '<b class="rk-ct-name">' + esc(c.type === 'wild' ? 'Black Swan Wild' : c.territoryName) + '</b>' +
                '<small>' + esc(M.PIECE_TYPES[c.type].label) + (owned ? ' · +2 Bonus!' : '') + '</small>' +
              '</button>'
            );
          }).join('')
        : '<div class="rk-info-box">No Territory Cards yet. Conquer at least 1 territory during your Attack phase to earn a card!</div>';

      var selValid = selectedCardIdxs.length === 3 && M.isValidCardSet(selectedCardIdxs.map(function (i) { return p.cards[i]; }));

      modalBackEl.innerHTML =
        '<div class="rk-modal">' +
          '<div class="rk-modal-hdr"><b>🃏 Your Risk Cards (' + p.cards.length + ') · Next Set: +' + nextVal + ' Contracts</b><button type="button" class="aqa-gbtn sm" id="rkCloseMod">✕</button></div>' +
          '<div class="rk-cards-grid">' + cardsHtml + '</div>' +
          '<div class="rk-act-row">' +
            (canTradeNow && bestSet ? '<button type="button" class="aqa-gbtn primary" id="rkTradeBestBtn">⚡ Trade Best Set (+' + nextVal + ')</button>' : '') +
            (canTradeNow ? '<button type="button" class="aqa-gbtn" id="rkTradeSelBtn"' + (selValid ? '' : ' disabled') + '>Trade Selected (3)</button>' : '<span class="rk-muted">Cards can be traded during your Deploy phase.</span>') +
          '</div>' +
        '</div>';

      modalBackEl.querySelector('#rkCloseMod').addEventListener('click', closeModal);
      modalBackEl.querySelectorAll('[data-cidx]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          var idx = Number(btn.getAttribute('data-cidx'));
          var pos = selectedCardIdxs.indexOf(idx);
          if (pos >= 0) selectedCardIdxs.splice(pos, 1);
          else if (selectedCardIdxs.length < 3) selectedCardIdxs.push(idx);
          renderCardsModal();
        });
      });

      function doTrade(idxs) {
        var r = E.tradeCards(state, 0, idxs);
        if (r.ok) {
          selectedCardIdxs = [];
          playSound('card');
          renderer.spawnBanner('CARD SET TRADED!', '+' + r.value + ' Contracts Added to Deploy Pool' + (r.bonusTerrId ? (' · +2 on ' + M.BY_ID[r.bonusTerrId].name) : ''), '#fde047');
          closeModal();
          renderAll();
        }
      }

      var bestBtn = modalBackEl.querySelector('#rkTradeBestBtn');
      if (bestBtn && bestSet) bestBtn.addEventListener('click', function () { doTrade(bestSet); });
      var selBtn = modalBackEl.querySelector('#rkTradeSelBtn');
      if (selBtn) selBtn.addEventListener('click', function () { doTrade(selectedCardIdxs); });
    }

    function startNewMatch(nextCfg) {
      if (aiTimer) clearTimeout(aiTimer);
      cfg = Object.assign({}, cfg, nextCfg || {});
      state = E.createGame(cfg);
      selectedId = null;
      attackTargetId = null;
      fortifyTargetId = null;
      lastDiceView = null;
      selectedCardIdxs = [];
      recordedWin = false;
      renderer.resetView();
      playSound('deploy');
      renderAll();
      scheduleAi();
    }

    // ===== POINTER, WHEEL & TOUCH PAN/ZOOM ON CANVAS =====
    var dragging = false;
    var dragMoved = false;
    var lastPtr = { x: 0, y: 0 };

    canvas.addEventListener('pointerdown', function (e) {
      dragging = true;
      dragMoved = false;
      lastPtr = { x: e.clientX, y: e.clientY };
      if (canvas.setPointerCapture) { try { canvas.setPointerCapture(e.pointerId); } catch (_) {} }
    });

    canvas.addEventListener('pointermove', function (e) {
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
        updateHoverBar(hoverId);
        syncRenderer();
      }
    });

    canvas.addEventListener('pointerup', function (e) {
      var wasDrag = dragMoved;
      dragging = false;
      dragMoved = false;
      if (wasDrag) return;
      var pt = renderer.screenToMap(e.clientX, e.clientY);
      var hit = M.hitTestTerritory(pt.x, pt.y);
      if (hit) {
        hoverId = hit.id;
        updateHoverBar(hit.id);
        handleTerritoryClick(hit);
      }
    });

    canvas.addEventListener('wheel', function (e) {
      e.preventDefault();
      var rect = canvas.getBoundingClientRect();
      renderer.zoomBy(e.deltaY < 0 ? 1.15 : 0.87, e.clientX - rect.left, e.clientY - rect.top);
    }, { passive: false });

    // Topbar & Zoom buttons
    mount.querySelector('#rkZoomIn').addEventListener('click', function () { renderer.zoomBy(1.22); });
    mount.querySelector('#rkZoomOut').addEventListener('click', function () { renderer.zoomBy(0.82); });
    mount.querySelector('#rkZoomFit').addEventListener('click', function () { renderer.resetView(); });
    mount.querySelector('#rkCardsBtn').addEventListener('click', function () { selectedCardIdxs = []; openModal('cards'); });
    mount.querySelector('#rkRulesBtn').addEventListener('click', function () { openModal('rules'); });
    mount.querySelector('#rkNewBtn').addEventListener('click', function () { openModal('setup'); });
    speedBtn.addEventListener('click', function () {
      aiSpeed = aiSpeed === 'normal' ? 'fast' : (aiSpeed === 'fast' ? 'instant' : 'normal');
      speedBtn.textContent = '⚡ AI: ' + (aiSpeed === 'normal' ? 'Normal' : (aiSpeed === 'fast' ? 'Fast' : 'Instant'));
      playSound('click');
    });
    mount.querySelectorAll('.rk-mob-tab').forEach(function (btn) {
      btn.addEventListener('click', function () {
        mobileTab = btn.getAttribute('data-mtab') || 'actions';
        applyMobileTabs();
      });
    });
    modalBackEl.addEventListener('click', function (e) {
      if (e.target === modalBackEl) closeModal();
    });

    var onResize = function () { renderer.resize(); };
    window.addEventListener('resize', onResize);

    // Expose read-only hook for automated playtesting & debugging
    window.__AQRiskDebug = {
      getState: function () { return state; },
      clickTerritory: function (id) { handleTerritoryClick(M.BY_ID[id]); },
      getSelected: function () { return { selectedId: selectedId, attackTargetId: attackTargetId, fortifyTargetId: fortifyTargetId }; }
    };

    renderAll();

    return {
      destroy: function () {
        destroyed = true;
        if (aiTimer) clearTimeout(aiTimer);
        if (cardFlipTimer) clearTimeout(cardFlipTimer);
        window.removeEventListener('resize', onResize);
        renderer.stop();
        if (modalBackEl && modalBackEl.parentNode) modalBackEl.parentNode.removeChild(modalBackEl);
        if (window.__AQRiskDebug) delete window.__AQRiskDebug;
      }
    };
  }

  window.AQGamesModules = window.AQGamesModules || {};
  window.AQGamesModules.worldcorp = mountRiskGame;
})();
