/* ApolloQLabs Games — RISK: Options War Room (v2.0 Engine)
   Classic Tabletop RISK Rules + Exact Dice Probability AI + Market Events + Put Hedge */
(function () {
  'use strict';

  var M = (typeof window !== 'undefined' && window.AQRiskMap)
    ? window.AQRiskMap
    : (typeof require === 'function' ? require('./risk-map.js') : null);

  if (!M) throw new Error('AQRiskMap must be loaded before AQRiskEngine');

  var STARTING_ARMIES = { 2: 60, 3: 52, 4: 45, 5: 38, 6: 30 };

  // ===== EXACT CLASSIC RISK DICE PROBABILITY TABLE (DP) =====
  // Single-roll outcome probabilities: [P(def loses 2), P(split 1-1), P(atk loses 2)] for 2-die comparisons
  // or [P(def loses 1), P(atk loses 1)] for 1-die comparisons.
  var PROB_MAX = 65;
  var WIN_DP = null;

  function ensureWinDp() {
    if (WIN_DP) return;
    WIN_DP = new Float32Array((PROB_MAX + 1) * (PROB_MAX + 1));
    // Index: a * (PROB_MAX + 1) + d, where a = attacking armies available to fight (troops - 1), d = defending troops
    var stride = PROB_MAX + 1;
    for (var a = 1; a <= PROB_MAX; a++) WIN_DP[a * stride + 0] = 1.0;
    for (var d = 1; d <= PROB_MAX; d++) WIN_DP[0 * stride + d] = 0.0;

    for (var aa = 1; aa <= PROB_MAX; aa++) {
      for (var dd = 1; dd <= PROB_MAX; dd++) {
        var ad = Math.min(3, aa);
        var df = Math.min(2, dd);
        var p = 0;
        if (ad === 3 && df === 2) {
          p = (2890 / 7776) * WIN_DP[aa * stride + (dd - 2)] +
              (2611 / 7776) * WIN_DP[(aa - 1) * stride + (dd - 1)] +
              (2275 / 7776) * WIN_DP[(aa - 2) * stride + dd];
        } else if (ad === 3 && df === 1) {
          p = (855 / 1296) * WIN_DP[aa * stride + (dd - 1)] +
              (441 / 1296) * WIN_DP[(aa - 1) * stride + dd];
        } else if (ad === 2 && df === 2) {
          p = (295 / 1296) * WIN_DP[aa * stride + (dd - 2)] +
              (420 / 1296) * WIN_DP[(aa - 1) * stride + (dd - 1)] +
              (581 / 1296) * WIN_DP[(aa - 2) * stride + dd];
        } else if (ad === 2 && df === 1) {
          p = (125 / 216) * WIN_DP[aa * stride + (dd - 1)] +
              (91 / 216) * WIN_DP[(aa - 1) * stride + dd];
        } else if (ad === 1 && df === 2) {
          p = (55 / 216) * WIN_DP[aa * stride + (dd - 1)] +
              (161 / 216) * WIN_DP[(aa - 1) * stride + dd];
        } else {
          p = (15 / 36) * WIN_DP[aa * stride + (dd - 1)] +
              (21 / 36) * WIN_DP[(aa - 1) * stride + dd];
        }
        WIN_DP[aa * stride + dd] = p;
      }
    }
  }

  // Exact probability that attacker with total atkTroops (must leave 1 behind) conquers defTroops
  function winProbability(atkTroops, defTroops) {
    var a = Math.floor(atkTroops) - 1;
    var d = Math.floor(defTroops);
    if (a <= 0) return 0;
    if (d <= 0) return 1;
    ensureWinDp();
    if (a <= PROB_MAX && d <= PROB_MAX) {
      return WIN_DP[a * (PROB_MAX + 1) + d];
    }
    // Scale proportionally into DP table for very large stacks
    var scale = Math.max(a, d) / PROB_MAX;
    var sa = Math.max(1, Math.min(PROB_MAX, Math.round(a / scale)));
    var sd = Math.max(1, Math.min(PROB_MAX, Math.round(d / scale)));
    return WIN_DP[sa * (PROB_MAX + 1) + sd];
  }

  function shuffle(arr) {
    var a = arr.slice();
    for (var i = a.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1));
      var tmp = a[i]; a[i] = a[j]; a[j] = tmp;
    }
    return a;
  }

  function rollDice(count) {
    var out = [];
    for (var i = 0; i < count; i++) out.push(1 + Math.floor(Math.random() * 6));
    out.sort(function (a, b) { return b - a; });
    return out;
  }

  function addLog(state, text, kind) {
    state.logSeq = (state.logSeq || 0) + 1;
    state.log.unshift({
      id: state.logSeq,
      turn: state.turn,
      text: text,
      kind: kind || 'info'
    });
    if (state.log.length > 90) state.log.length = 90;
  }

  function ownedTerritories(state, playerIdx) {
    var out = [];
    for (var i = 0; i < M.TERRITORIES.length; i++) {
      var id = M.TERRITORIES[i].id;
      if (state.territories[id].owner === playerIdx) out.push(id);
    }
    return out;
  }

  function totalTroops(state, playerIdx) {
    var sum = 0;
    for (var i = 0; i < M.TERRITORIES.length; i++) {
      var t = state.territories[M.TERRITORIES[i].id];
      if (t.owner === playerIdx) sum += t.troops;
    }
    return sum;
  }

  function ownedContinents(state, playerIdx) {
    var res = [];
    for (var i = 0; i < M.CONTINENTS.length; i++) {
      var c = M.CONTINENTS[i];
      var list = M.CONT_TERRITORIES[c.id];
      var all = true;
      for (var j = 0; j < list.length; j++) {
        if (state.territories[list[j]].owner !== playerIdx) { all = false; break; }
      }
      if (all) res.push(c);
    }
    return res;
  }

  function calcReinforcements(state, playerIdx) {
    var owned = ownedTerritories(state, playerIdx).length;
    var base = Math.max(3, Math.floor(owned / 3));
    var conts = ownedContinents(state, playerIdx);
    var contBonus = 0;
    var ev = state.optionsRules ? state.currentEvent : null;
    for (var i = 0; i < conts.length; i++) {
      contBonus += conts[i].bonus + (ev && ev.effect === 'continent_plus' ? 1 : 0);
    }
    var eventBonus = (ev && ev.effect === 'extra_deploy') ? 1 : 0;
    return {
      owned: owned,
      base: base,
      continentBonus: contBonus,
      eventBonus: eventBonus,
      continents: conts,
      total: base + contBonus + eventBonus
    };
  }

  function isAlive(state, playerIdx) {
    return state.players[playerIdx] && !state.players[playerIdx].eliminated;
  }

  function getAdjacentEnemies(state, fromId) {
    var from = state.territories[fromId];
    var def = M.BY_ID[fromId];
    if (!from || !def) return [];
    var res = [];
    for (var i = 0; i < def.adj.length; i++) {
      var nid = def.adj[i];
      if (state.territories[nid].owner !== from.owner) res.push(nid);
    }
    return res;
  }

  function getAdjacentFriendly(state, fromId) {
    var from = state.territories[fromId];
    var def = M.BY_ID[fromId];
    if (!from || !def) return [];
    var res = [];
    for (var i = 0; i < def.adj.length; i++) {
      var nid = def.adj[i];
      if (state.territories[nid].owner === from.owner) res.push(nid);
    }
    return res;
  }

  function areConnectedFriendly(state, startId, targetId) {
    if (startId === targetId) return false;
    var owner = state.territories[startId].owner;
    if (state.territories[targetId].owner !== owner) return false;
    var visited = {};
    var q = [startId];
    visited[startId] = true;
    while (q.length) {
      var cur = q.shift();
      var adj = M.BY_ID[cur].adj;
      for (var i = 0; i < adj.length; i++) {
        var n = adj[i];
        if (visited[n]) continue;
        if (state.territories[n].owner !== owner) continue;
        if (n === targetId) return true;
        visited[n] = true;
        q.push(n);
      }
    }
    return false;
  }

  function hasAnyAttack(state, playerIdx) {
    for (var i = 0; i < M.TERRITORIES.length; i++) {
      var id = M.TERRITORIES[i].id;
      var t = state.territories[id];
      if (t.owner === playerIdx && t.troops > 1 && getAdjacentEnemies(state, id).length > 0) return true;
    }
    return false;
  }

  function drawMarketEvent(state) {
    if (!state.optionsRules || !M.MARKET_EVENTS || !M.MARKET_EVENTS.length) {
      state.currentEvent = null;
      return null;
    }
    // Avoid repeating same event back-to-back
    var pool = M.MARKET_EVENTS.filter(function (e) {
      return !state.currentEvent || e.id !== state.currentEvent.id;
    });
    var ev = pool[Math.floor(Math.random() * pool.length)] || M.MARKET_EVENTS[0];
    state.currentEvent = ev;
    addLog(state, ev.icon + ' Market Event — ' + ev.name + ': ' + ev.desc, 'event');
    return ev;
  }

  function createGame(opts) {
    opts = opts || {};
    var numPlayers = Math.max(2, Math.min(6, Number(opts.playerCount) || 4));
    var setupMode = opts.setupMode === 'manual' ? 'manual' : 'quick';
    var victoryMode = opts.victoryMode === 'capital' ? 'capital' : 'domination';
    var difficulty = opts.difficulty === 'easy' || opts.difficulty === 'hard' ? opts.difficulty : 'normal';
    var optionsRules = opts.optionsRules !== false; // default ON
    var humanDeskIdx = Math.max(0, Math.min(5, Number(opts.humanColorIdx) || 0));

    var orderedDesks = [];
    orderedDesks.push(M.DESKS[humanDeskIdx]);
    for (var d = 0; d < M.DESKS.length && orderedDesks.length < numPlayers; d++) {
      if (d !== humanDeskIdx) orderedDesks.push(M.DESKS[d]);
    }

    var startPool = STARTING_ARMIES[numPlayers] || 30;
    var players = orderedDesks.map(function (desk, idx) {
      return {
        idx: idx,
        id: desk.id,
        name: desk.name,
        colorName: desk.colorName,
        fill: desk.fill,
        fillSoft: desk.fillSoft,
        light: desk.light,
        dark: desk.dark,
        text: desk.text,
        emblem: desk.emblem,
        isHuman: idx === 0,
        eliminated: false,
        cards: [],
        setupPool: startPool,
        capitalId: null,
        stats: {
          territoriesTaken: 0,
          battlesWon: 0,
          battlesLost: 0,
          armiesDestroyed: 0,
          armiesLost: 0,
          diceSum: 0,
          diceCount: 0,
          setsTraded: 0
        }
      };
    });

    var territories = {};
    M.TERRITORIES.forEach(function (t) {
      territories[t.id] = { owner: -1, troops: 0, isCapital: false };
    });

    var state = {
      turn: 1,
      roundStartPlayer: 0,
      currentPlayer: 0,
      phase: 'deploy',
      setupMode: setupMode,
      victoryMode: victoryMode,
      difficulty: difficulty,
      optionsRules: optionsRules,
      currentEvent: null,
      hedges: {},
      hedgeUsedThisTurn: false,
      fortifiesLeft: 1,
      capturesThisTurn: 0,
      players: players,
      territories: territories,
      deck: M.buildDeck(),
      discard: [],
      tradeCount: 0,
      reinforcements: 0,
      reinforceBreakdown: null,
      conqueredThisTurn: false,
      pendingAdvance: null,
      lastBattle: null,
      winner: -1,
      season: 1,
      seasonsTotal: Math.max(1, Number(opts.seasons) || 4),
      seasonWins: players.map(function () { return 0; }),
      seasonWinner: -1,
      aiAttacksThisTurn: 0,
      log: [],
      logSeq: 0
    };

    if (setupMode === 'quick') {
      var ids = shuffle(M.TERRITORIES.map(function (t) { return t.id; }));
      for (var i = 0; i < ids.length; i++) {
        var pIdx = i % numPlayers;
        territories[ids[i]].owner = pIdx;
        territories[ids[i]].troops = 1;
        players[pIdx].setupPool--;
      }
      for (var p = 0; p < numPlayers; p++) {
        var mine = ownedTerritories(state, p);
        while (players[p].setupPool > 0) {
          // Slightly smarter initial distribution: favor border territories
          var border = mine.filter(function (tid) { return getAdjacentEnemies(state, tid).length > 0; });
          var pickPool = border.length ? border : mine;
          var pick = pickPool[Math.floor(Math.random() * pickPool.length)];
          territories[pick].troops++;
          players[p].setupPool--;
        }
      }

      if (victoryMode === 'capital') {
        state.phase = 'setup_capital';
        state.currentPlayer = 0;
        addLog(state, 'Quick-Deal complete — select your Headquarters Market on the map!', 'phase');
      } else {
        addLog(state, 'Quick-Deal complete — 42 global financial markets deployed across ' + numPlayers + ' desks.', 'phase');
        if (optionsRules) drawMarketEvent(state);
        startTurn(state, 0);
      }
    } else {
      state.phase = 'setup_claim';
      state.currentPlayer = 0;
      addLog(state, 'Manual Setup — claim markets in turn order until all 42 markets are taken.', 'phase');
    }

    return state;
  }

  function advanceSetupPlayer(state) {
    var n = state.players.length;
    state.currentPlayer = (state.currentPlayer + 1) % n;
  }

  function claimTerritory(state, terrId) {
    if (state.phase !== 'setup_claim') return { ok: false, reason: 'Not in claim phase' };
    var t = state.territories[terrId];
    if (!t || t.owner !== -1) return { ok: false, reason: 'Market already claimed' };
    var p = state.players[state.currentPlayer];
    t.owner = p.idx;
    t.troops = 1;
    p.setupPool--;
    addLog(state, p.name + ' claimed ' + (M.BY_ID[terrId].optLabel || M.BY_ID[terrId].name) + '.', 'setup');

    var unclaimed = 0;
    for (var i = 0; i < M.TERRITORIES.length; i++) {
      if (state.territories[M.TERRITORIES[i].id].owner === -1) unclaimed++;
    }
    if (unclaimed === 0) {
      var anyPool = state.players.some(function (pl) { return pl.setupPool > 0; });
      if (anyPool) {
        state.phase = 'setup_reinforce';
        advanceSetupPlayer(state);
        var guard = 0;
        while (state.players[state.currentPlayer].setupPool <= 0 && guard < 10) {
          advanceSetupPlayer(state);
          guard++;
        }
        addLog(state, 'All 42 markets claimed! Deploy remaining starting Contracts.', 'phase');
      } else {
        finishSetup(state);
      }
    } else {
      advanceSetupPlayer(state);
    }
    return { ok: true };
  }

  function placeSetupContract(state, terrId) {
    if (state.phase !== 'setup_reinforce') return { ok: false, reason: 'Not in setup reinforce' };
    var t = state.territories[terrId];
    var p = state.players[state.currentPlayer];
    if (!t || t.owner !== p.idx || p.setupPool <= 0) return { ok: false, reason: 'Invalid market' };
    t.troops++;
    p.setupPool--;

    var anyLeft = state.players.some(function (pl) { return pl.setupPool > 0; });
    if (!anyLeft) {
      finishSetup(state);
    } else {
      advanceSetupPlayer(state);
      var guard = 0;
      while (state.players[state.currentPlayer].setupPool <= 0 && guard < 10) {
        advanceSetupPlayer(state);
        guard++;
      }
    }
    return { ok: true };
  }

  function finishSetup(state) {
    if (state.victoryMode === 'capital') {
      state.phase = 'setup_capital';
      state.currentPlayer = 0;
      addLog(state, 'Setup complete — choose your Headquarters Market!', 'phase');
    } else {
      if (state.optionsRules) drawMarketEvent(state);
      startTurn(state, 0);
    }
  }

  function autoFinishSetup(state) {
    if (state.phase === 'setup_claim') {
      var unclaimed = shuffle(M.TERRITORIES.map(function (t) { return t.id; }).filter(function (id) {
        return state.territories[id].owner === -1;
      }));
      for (var i = 0; i < unclaimed.length; i++) {
        claimTerritory(state, unclaimed[i]);
      }
    }
    if (state.phase === 'setup_reinforce') {
      var safety = 0;
      while (state.phase === 'setup_reinforce' && safety < 500) {
        var p = state.players[state.currentPlayer];
        var mine = ownedTerritories(state, p.idx);
        var border = mine.filter(function (id) { return getAdjacentEnemies(state, id).length > 0; });
        var pool = border.length ? border : mine;
        var pick = pool[Math.floor(Math.random() * pool.length)];
        placeSetupContract(state, pick);
        safety++;
      }
    }
    return { ok: true };
  }

  function pickCapital(state, terrId) {
    if (state.phase !== 'setup_capital') return { ok: false, reason: 'Not in capital phase' };
    var p = state.players[state.currentPlayer];
    var t = state.territories[terrId];
    if (!t || t.owner !== p.idx) return { ok: false, reason: 'Must pick an owned market' };
    p.capitalId = terrId;
    t.isCapital = true;
    t.troops += 3;
    addLog(state, p.name + ' established Headquarters at ' + (M.BY_ID[terrId].optLabel || M.BY_ID[terrId].name) + ' (+3 Contracts).', 'phase');

    var next = -1;
    for (var i = 0; i < state.players.length; i++) {
      if (!state.players[i].capitalId) { next = i; break; }
    }
    if (next === -1) {
      if (state.optionsRules) drawMarketEvent(state);
      startTurn(state, 0);
    } else {
      state.currentPlayer = next;
    }
    return { ok: true };
  }

  function clearExpiredHedges(state, playerIdx) {
    var keys = Object.keys(state.hedges || {});
    for (var i = 0; i < keys.length; i++) {
      var k = keys[i];
      if (state.hedges[k] && state.hedges[k].owner === playerIdx) {
        delete state.hedges[k];
      }
    }
  }

  function startTurn(state, playerIdx) {
    state.currentPlayer = playerIdx;
    state.phase = 'deploy';
    state.conqueredThisTurn = false;
    state.capturesThisTurn = 0;
    state.pendingAdvance = null;
    state.aiAttacksThisTurn = 0;
    state.hedgeUsedThisTurn = false;
    clearExpiredHedges(state, playerIdx);

    var ev = state.optionsRules ? state.currentEvent : null;
    state.fortifiesLeft = (ev && ev.effect === 'double_fortify') ? 2 : 1;

    var calc = calcReinforcements(state, playerIdx);
    state.reinforcements = calc.total;
    state.reinforceBreakdown = calc;

    var p = state.players[playerIdx];
    var parts = [calc.base + ' base'];
    if (calc.continentBonus > 0) parts.push('+' + calc.continentBonus + ' continent');
    if (calc.eventBonus > 0) parts.push('+' + calc.eventBonus + ' event');
    addLog(state, 'Turn ' + state.turn + ' — ' + p.name + ' receives ' + calc.total + ' Contracts (' + parts.join(', ') + ').', 'phase');
  }

  function tradeCards(state, playerIdx, cardIndices) {
    if (state.currentPlayer !== playerIdx) return { ok: false, reason: 'Not your turn' };
    if (state.phase !== 'deploy' && state.phase !== 'attack') return { ok: false, reason: 'Trade cards during Deploy phase' };
    var p = state.players[playerIdx];
    if (!cardIndices || cardIndices.length !== 3) return { ok: false, reason: 'Select exactly 3 cards' };
    var sorted = cardIndices.slice().sort(function (a, b) { return b - a; });
    if (sorted[0] >= p.cards.length || sorted[2] < 0) return { ok: false, reason: 'Invalid card index' };
    if (sorted[0] === sorted[1] || sorted[1] === sorted[2]) return { ok: false, reason: 'Duplicate selection' };

    var trio = [p.cards[sorted[0]], p.cards[sorted[1]], p.cards[sorted[2]]];
    if (!M.isValidCardSet(trio)) return { ok: false, reason: 'Need 3 of a kind or 1 of each (Wilds match any)' };

    var ev = state.optionsRules ? state.currentEvent : null;
    var val = M.tradeInValue(state.tradeCount) + (ev && ev.effect === 'card_boost' ? 2 : 0);
    state.tradeCount++;
    state.reinforcements += val;
    p.stats.setsTraded++;

    var bonusTerrId = null;
    for (var i = 0; i < 3; i++) {
      var cid = trio[i].territoryId;
      if (cid && state.territories[cid].owner === playerIdx) {
        state.territories[cid].troops += 2;
        bonusTerrId = cid;
        break;
      }
    }

    for (var k = 0; k < 3; k++) {
      var removed = p.cards.splice(sorted[k], 1)[0];
      state.discard.push(removed);
    }

    var msg = p.name + ' traded a card set for +' + val + ' Contracts!';
    if (bonusTerrId) msg += ' (+2 bonus on ' + (M.BY_ID[bonusTerrId].optLabel || M.BY_ID[bonusTerrId].name) + ')';
    addLog(state, msg, 'card');

    if (state.phase === 'attack' && state.reinforcements > 0) {
      state.phase = 'deploy';
    }
    return { ok: true, value: val, bonusTerrId: bonusTerrId };
  }

  function deployTroops(state, terrId, amount) {
    if (state.phase !== 'deploy') return { ok: false, reason: 'Not in Deploy phase' };
    var p = state.players[state.currentPlayer];
    if (p.cards.length >= 5) return { ok: false, reason: 'Must trade a card set when holding 5+ cards' };
    var t = state.territories[terrId];
    if (!t || t.owner !== p.idx) return { ok: false, reason: 'You do not control this market' };
    var amt = Math.max(1, Math.min(state.reinforcements, Math.floor(Number(amount) || 1)));
    t.troops += amt;
    state.reinforcements -= amt;
    addLog(state, p.name + ' deployed +' + amt + ' ' + (amt === 1 ? 'Contract' : 'Contracts') + ' to ' + (M.BY_ID[terrId].optLabel || M.BY_ID[terrId].name) + '.', 'deploy');

    if (state.reinforcements <= 0) {
      state.reinforcements = 0;
      state.phase = 'attack';
    }
    return { ok: true, deployed: amt };
  }

  // Optional Options War Room mechanic: Put Hedge (once per turn, absorbs 1 enemy hit)
  function hedgeTerritory(state, terrId) {
    if (!state.optionsRules) return { ok: false, reason: 'Options Mechanics are disabled' };
    if (state.phase !== 'attack' && state.phase !== 'fortify') return { ok: false, reason: 'Hedge during Attack or Fortify' };
    if (state.hedgeUsedThisTurn) return { ok: false, reason: 'Put Hedge already used this turn' };
    var p = state.players[state.currentPlayer];
    var t = state.territories[terrId];
    if (!t || t.owner !== p.idx) return { ok: false, reason: 'Select one of your markets to Hedge' };
    state.hedges[terrId] = { owner: p.idx, active: true };
    state.hedgeUsedThisTurn = true;
    addLog(state, '🛡️ ' + p.name + ' placed a Put Hedge on ' + (M.BY_ID[terrId].optLabel || M.BY_ID[terrId].name) + ' (absorbs 1 hit).', 'event');
    return { ok: true, terrId: terrId };
  }

  function attackOnce(state, fromId, toId, atkDiceReq) {
    if (state.phase !== 'attack') return { ok: false, reason: 'Not in Attack phase' };
    var from = state.territories[fromId];
    var to = state.territories[toId];
    var pIdx = state.currentPlayer;
    if (!from || !to) return { ok: false, reason: 'Invalid market' };
    if (from.owner !== pIdx) return { ok: false, reason: 'Not your market' };
    if (to.owner === pIdx) return { ok: false, reason: 'Cannot attack your own market' };
    if (M.BY_ID[fromId].adj.indexOf(toId) === -1) return { ok: false, reason: 'Markets are not adjacent' };
    if (from.troops < 2) return { ok: false, reason: 'Need at least 2 Contracts to attack' };

    var defenderIdx = to.owner;
    var maxAtk = Math.min(3, from.troops - 1);
    var atkCount = atkDiceReq ? Math.max(1, Math.min(maxAtk, atkDiceReq)) : maxAtk;
    var defCount = Math.min(2, to.troops);

    var atkDice = rollDice(atkCount);
    var defDice = rollDice(defCount);

    var atkP = state.players[pIdx];
    var defP = state.players[defenderIdx];
    for (var i = 0; i < atkDice.length; i++) { atkP.stats.diceSum += atkDice[i]; atkP.stats.diceCount++; }
    for (var j = 0; j < defDice.length; j++) { defP.stats.diceSum += defDice[j]; defP.stats.diceCount++; }

    var pairs = Math.min(atkDice.length, defDice.length);
    var atkLosses = 0;
    var defLosses = 0;
    var comparisons = [];

    for (var k = 0; k < pairs; k++) {
      var atkWin = atkDice[k] > defDice[k]; // Classic RISK rule: ties go to defender!
      if (atkWin) defLosses++;
      else atkLosses++;
      comparisons.push({ atk: atkDice[k], def: defDice[k], atkWin: atkWin });
    }

    // Check Put Hedge protection on defending market
    var hedgeTriggered = false;
    if (state.optionsRules && defLosses > 0 && state.hedges[toId] && state.hedges[toId].active && state.hedges[toId].owner === defenderIdx) {
      defLosses = Math.max(0, defLosses - 1);
      delete state.hedges[toId];
      hedgeTriggered = true;
      addLog(state, '🛡️ Put Hedge on ' + (M.BY_ID[toId].optLabel || M.BY_ID[toId].name) + ' absorbed 1 hit and broke!', 'event');
    }

    from.troops -= atkLosses;
    to.troops -= defLosses;
    atkP.stats.armiesLost += atkLosses;
    atkP.stats.armiesDestroyed += defLosses;
    defP.stats.armiesLost += defLosses;
    defP.stats.armiesDestroyed += atkLosses;

    if (defLosses > atkLosses) { atkP.stats.battlesWon++; defP.stats.battlesLost++; }
    else if (atkLosses > defLosses) { defP.stats.battlesWon++; atkP.stats.battlesLost++; }

    var conquered = to.troops <= 0;
    var eliminatedPlayer = -1;
    var stolenCards = 0;
    var eventSurge = 0;

    var rollTxt = atkP.name + ' struck ' + (M.BY_ID[toId].optLabel || M.BY_ID[toId].name) + ' from ' + (M.BY_ID[fromId].optLabel || M.BY_ID[fromId].name) +
      ' — rolled ' + atkDice.join('-') + ' vs ' + defDice.join('-');
    if (atkLosses > 0 && defLosses > 0) rollTxt += ' — both lost ' + atkLosses + '.';
    else if (defLosses > 0) rollTxt += ' — ' + defP.name + ' lost ' + defLosses + '!';
    else if (hedgeTriggered) rollTxt += ' — Put Hedge blocked the hit!';
    else rollTxt += ' — ' + atkP.name + ' lost ' + atkLosses + '.';
    addLog(state, rollTxt, conquered ? 'capture' : 'battle');

    if (conquered) {
      var prevConts = ownedContinents(state, pIdx).map(function (c) { return c.id; });
      to.owner = pIdx;
      to.troops = 0;
      delete state.hedges[toId];
      state.conqueredThisTurn = true;
      state.capturesThisTurn = (state.capturesThisTurn || 0) + 1;
      atkP.stats.territoriesTaken++;

      // Market Event capture bonuses (when Options Mechanics ON)
      var ev = state.optionsRules ? state.currentEvent : null;
      if (ev) {
        if (ev.effect === 'capture_surge' && state.capturesThisTurn === 1) eventSurge += 1;
        if (ev.effect === 'whale_momentum' && (from.troops + atkLosses) >= 5) eventSurge += 1;
        if (ev.effect === 'double_cap' && state.capturesThisTurn === 2) eventSurge += 2;
      }

      var minMove = Math.min(atkCount, from.troops - 1);
      var maxMove = from.troops - 1;
      state.phase = 'conquer_advance';
      state.pendingAdvance = {
        fromId: fromId,
        toId: toId,
        min: Math.max(1, minMove),
        max: Math.max(1, maxMove),
        eventSurge: eventSurge,
        prevConts: prevConts
      };

      if (ownedTerritories(state, defenderIdx).length === 0) {
        defP.eliminated = true;
        eliminatedPlayer = defenderIdx;
        stolenCards = defP.cards.length;
        if (stolenCards > 0) {
          atkP.cards = atkP.cards.concat(defP.cards);
          defP.cards = [];
        }
        addLog(state, atkP.name + ' LIQUIDATED ' + defP.name + '!' + (stolenCards ? (' Seized ' + stolenCards + ' cards!') : ''), 'capture');
      }

      checkVictory(state);
    }

    var result = {
      ok: true,
      fromId: fromId,
      toId: toId,
      attackerIdx: pIdx,
      defenderIdx: defenderIdx,
      atkDice: atkDice,
      defDice: defDice,
      comparisons: comparisons,
      atkLosses: atkLosses,
      defLosses: defLosses,
      hedgeTriggered: hedgeTriggered,
      conquered: conquered,
      eliminatedPlayer: eliminatedPlayer,
      stolenCards: stolenCards,
      eventSurge: eventSurge,
      fromTroops: from.troops,
      toTroops: to.troops
    };
    state.lastBattle = result;
    return result;
  }

  function attackBlitz(state, fromId, toId) {
    var rounds = [];
    var totalAtkLoss = 0, totalDefLoss = 0;
    var last = null;
    var guard = 0;
    while (state.phase === 'attack' && state.territories[fromId].troops > 1 && state.territories[toId].owner !== state.currentPlayer && guard < 120) {
      var r = attackOnce(state, fromId, toId);
      if (!r.ok) break;
      rounds.push(r);
      totalAtkLoss += r.atkLosses;
      totalDefLoss += r.defLosses;
      last = r;
      guard++;
      if (r.conquered) break;
    }
    return {
      ok: rounds.length > 0,
      rounds: rounds,
      last: last,
      totalAtkLoss: totalAtkLoss,
      totalDefLoss: totalDefLoss,
      conquered: !!(last && last.conquered)
    };
  }

  function advanceTroops(state, count) {
    if (state.phase !== 'conquer_advance' || !state.pendingAdvance) return { ok: false, reason: 'No pending advance' };
    var adv = state.pendingAdvance;
    var from = state.territories[adv.fromId];
    var to = state.territories[adv.toId];
    var pIdx = state.currentPlayer;
    var move = Math.max(adv.min, Math.min(adv.max, Math.floor(Number(count) || adv.min)));
    var surge = adv.eventSurge || 0;
    from.troops -= move;
    to.troops += move + surge;

    var p = state.players[pIdx];
    addLog(state, p.name + ' advanced ' + move + (surge ? (' (+' + surge + ' event)') : '') + ' Contracts into ' + (M.BY_ID[adv.toId].optLabel || M.BY_ID[adv.toId].name) + '.', 'capture');

    var nowConts = ownedContinents(state, pIdx);
    var newlyConqueredCont = null;
    for (var i = 0; i < nowConts.length; i++) {
      if (adv.prevConts.indexOf(nowConts[i].id) === -1) {
        newlyConqueredCont = nowConts[i];
        addLog(state, p.name + ' seized ' + newlyConqueredCont.name + ' (+' + newlyConqueredCont.bonus + '/turn)!', 'continent');
      }
    }

    state.pendingAdvance = null;
    if (state.seasonWinner >= 0) {
      startNextSeason(state);
      return { ok: true, moved: move, surge: surge, newContinent: newlyConqueredCont, season: state.season };
    }
    if (state.winner !== -1) {
      state.phase = 'gameover';
    } else if (p.cards.length >= 6) {
      state.phase = 'deploy';
    } else {
      state.phase = 'attack';
    }
    return { ok: true, moved: move, surge: surge, newContinent: newlyConqueredCont };
  }

  function startNextSeason(state) {
    var w = state.seasonWinner;
    if (!state.seasonWins) state.seasonWins = state.players.map(function () { return 0; });
    state.seasonWins[w]++;
    state.season = (state.season || 1) + 1;
    state.seasonWinner = -1;
    state.winner = -1;
    state.hedges = {}; state.pendingAdvance = null; state.conqueredThisTurn = false; state.capturesThisTurn = 0;
    state.deck = M.buildDeck(); state.discard = []; state.tradeCount = 0;
    state.players.forEach(function (pl) { pl.eliminated = false; pl.cards = []; pl.capitalId = null; pl.setupPool = 0; });
    M.TERRITORIES.forEach(function (t) { state.territories[t.id] = { owner: -1, troops: 0, isCapital: false }; });
    var ids = shuffle(M.TERRITORIES.map(function (t) { return t.id; }));
    var n = state.players.length;
    ids.forEach(function (id, i) { state.territories[id].owner = i % n; state.territories[id].troops = 1; });
    var pool = Math.max(0, (STARTING_ARMIES[n] || 45) - Math.ceil(ids.length / n));
    state.players.forEach(function (pl) {
      var mine = ownedTerritories(state, pl.idx);
      for (var k = 0; k < pool && mine.length; k++) state.territories[mine[Math.floor(Math.random() * mine.length)]].troops++;
      var best = mine.slice().sort(function (a, b) { return state.territories[b].troops - state.territories[a].troops; })[0];
      if (best) { pl.capitalId = best; state.territories[best].isCapital = true; }
    });
    if (state.optionsRules) drawMarketEvent(state);
    addLog(state, 'Season ' + state.season + ' of ' + state.seasonsTotal + ' begins — ' + state.players[w].name + ' leads the campaign. Map reset, season wins kept.', 'phase');
    startTurn(state, w);
  }

  function checkVictory(state) {
    if (state.winner !== -1) return true;
    if (!state.season) { state.season = 1; state.seasonsTotal = 4; state.seasonWins = state.players.map(function () { return 0; }); state.seasonWinner = -1; }
    var pIdx = state.currentPlayer;
    var candidate = -1;
    if (state.victoryMode === 'capital') {
      var allCaps = true;
      for (var i = 0; i < state.players.length; i++) {
        var capId = state.players[i].capitalId;
        if (capId && state.territories[capId].owner !== pIdx) { allCaps = false; break; }
      }
      if (allCaps) candidate = pIdx;
    }
    if (candidate < 0) {
      var alive = [];
      for (var j = 0; j < state.players.length; j++) {
        if (!state.players[j].eliminated && ownedTerritories(state, j).length > 0) alive.push(j);
      }
      if (alive.length === 1) candidate = alive[0];
    }
    if (candidate < 0) return false;
    if (state.season < state.seasonsTotal) {
      if (state.seasonWinner !== candidate) {
        state.seasonWinner = candidate;
        addLog(state, state.players[candidate].name + ' wins Season ' + state.season + '! Campaign continues — Season ' + (state.season + 1) + ' of ' + state.seasonsTotal + ' starts after advance.', 'victory');
      }
      return false;
    }
    state.seasonWins[candidate]++;
    state.winner = candidate;
    state.phase = 'gameover';
    addLog(state, state.players[candidate].name + ' wins the ' + state.seasonsTotal + '-season campaign — CHAMPION!', 'victory');
    return true;
  }

  function endAttackPhase(state) {
    if (state.phase !== 'attack') return { ok: false, reason: 'Not in Attack phase' };
    state.phase = 'fortify';
    return { ok: true };
  }

  function fortify(state, fromId, toId, amount) {
    if (state.phase !== 'fortify') return { ok: false, reason: 'Not in Fortify phase' };
    var p = state.players[state.currentPlayer];
    var from = state.territories[fromId];
    var to = state.territories[toId];
    if (!from || !to || from.owner !== p.idx || to.owner !== p.idx) return { ok: false, reason: 'Both markets must be yours' };
    if (from.troops < 2) return { ok: false, reason: 'Must leave at least 1 Contract behind' };
    if (!areConnectedFriendly(state, fromId, toId)) return { ok: false, reason: 'Markets must be connected through your desks' };

    var amt = Math.max(1, Math.min(from.troops - 1, Math.floor(Number(amount) || 1)));
    from.troops -= amt;
    to.troops += amt;
    addLog(state, p.name + ' fortified ' + amt + ' Contracts from ' + (M.BY_ID[fromId].optLabel || M.BY_ID[fromId].name) + ' → ' + (M.BY_ID[toId].optLabel || M.BY_ID[toId].name) + '.', 'fortify');

    state.fortifiesLeft = Math.max(0, (state.fortifiesLeft || 1) - 1);
    if (state.fortifiesLeft <= 0) {
      endTurn(state);
    }
    return { ok: true, moved: amt, fortifiesLeft: state.fortifiesLeft };
  }

  function drawCardForPlayer(state, playerIdx) {
    if (state.deck.length === 0 && state.discard.length > 0) {
      state.deck = shuffle(state.discard);
      state.discard = [];
    }
    if (state.deck.length === 0) return null;
    var card = state.deck.pop();
    state.players[playerIdx].cards.push(card);
    return card;
  }

  function endTurn(state) {
    if (state.phase === 'gameover') return { ok: false };
    var p = state.players[state.currentPlayer];
    var earnedCard = null;
    if (state.conqueredThisTurn) {
      earnedCard = drawCardForPlayer(state, p.idx);
      if (earnedCard) {
        addLog(state, p.name + ' drew a Market Card' + (p.isHuman ? (': ' + earnedCard.territoryName + ' (' + M.PIECE_TYPES[earnedCard.type].label + ')') : '') + '.', 'card');
      }
    }

    var n = state.players.length;
    var next = (state.currentPlayer + 1) % n;
    var guard = 0;
    while (!isAlive(state, next) && guard < n) {
      next = (next + 1) % n;
      guard++;
    }
    if (next <= state.currentPlayer) {
      state.turn++;
      if (state.optionsRules) drawMarketEvent(state);
    }
    startTurn(state, next);
    return { ok: true, earnedCard: earnedCard };
  }

  // ===== SMARTER, TOUGHER PROBABILITY-DRIVEN AI =====
  function scoreContinentNeed(state, pIdx) {
    var scores = {};
    for (var i = 0; i < M.CONTINENTS.length; i++) {
      var c = M.CONTINENTS[i];
      var list = M.CONT_TERRITORIES[c.id];
      var mine = 0;
      var enemyTroops = 0;
      var owners = {};
      for (var j = 0; j < list.length; j++) {
        var t = state.territories[list[j]];
        if (t.owner === pIdx) mine++;
        else {
          enemyTroops += t.troops;
          owners[t.owner] = (owners[t.owner] || 0) + 1;
        }
      }
      var enemyFull = false;
      var enemyOwner = -1;
      for (var o in owners) {
        if (owners[o] === list.length) { enemyFull = true; enemyOwner = Number(o); }
      }
      var pct = mine / list.length;
      scores[c.id] = {
        cont: c,
        mine: mine,
        total: list.length,
        missing: list.length - mine,
        enemyTroops: enemyTroops,
        pct: pct,
        enemyFull: enemyFull,
        enemyOwner: enemyOwner,
        bonus: c.bonus,
        ownFull: mine === list.length
      };
    }
    return scores;
  }

  function enemyPressureOn(state, terrId) {
    var foes = getAdjacentEnemies(state, terrId);
    var sum = 0;
    for (var i = 0; i < foes.length; i++) {
      sum += Math.max(0, state.territories[foes[i]].troops - 1);
    }
    return sum;
  }

  function aiStep(state) {
    if (state.phase === 'gameover') return { type: 'gameover' };
    var pIdx = state.currentPlayer;
    var p = state.players[pIdx];
    if (p.isHuman) return { type: 'human' };

    var diff = state.difficulty;

    // Setup phases
    if (state.phase === 'setup_claim') {
      var empty = M.TERRITORIES.map(function (t) { return t.id; }).filter(function (id) {
        return state.territories[id].owner === -1;
      });
      var pref = ['eastern_australia', 'western_australia', 'indonesia', 'new_guinea', 'brazil', 'venezuela', 'peru', 'argentina', 'egypt', 'north_africa'];
      var pick = null;
      if (diff !== 'easy') {
        for (var i = 0; i < pref.length; i++) {
          if (empty.indexOf(pref[i]) !== -1) { pick = pref[i]; break; }
        }
      }
      if (!pick) pick = empty[Math.floor(Math.random() * empty.length)];
      claimTerritory(state, pick);
      return { type: 'setup_claim', terrId: pick };
    }

    if (state.phase === 'setup_reinforce') {
      var mine0 = ownedTerritories(state, pIdx);
      var borders0 = mine0.filter(function (id) { return getAdjacentEnemies(state, id).length > 0; });
      var pool0 = borders0.length ? borders0 : mine0;
      pool0.sort(function (a, b) { return enemyPressureOn(state, b) - enemyPressureOn(state, a); });
      var pick0 = diff === 'easy' ? pool0[Math.floor(Math.random() * pool0.length)] : pool0[0];
      placeSetupContract(state, pick0);
      return { type: 'setup_reinforce', terrId: pick0 };
    }

    if (state.phase === 'setup_capital') {
      var mineC = ownedTerritories(state, pIdx);
      mineC.sort(function (a, b) { return state.territories[b].troops - state.territories[a].troops; });
      pickCapital(state, mineC[0]);
      return { type: 'setup_capital', terrId: mineC[0] };
    }

    // 1. Smart Card Trade-In
    if (state.phase === 'deploy' && p.cards.length >= 3) {
      var ownedMap = {};
      ownedTerritories(state, pIdx).forEach(function (id) { ownedMap[id] = true; });
      var setIdxs = M.findBestCardSet(p.cards, ownedMap);
      if (setIdxs) {
        var mustTrade = p.cards.length >= 5;
        var nextVal = M.tradeInValue(state.tradeCount);
        var hasOwnedBonus = setIdxs.some(function (idx) {
          var cid = p.cards[idx].territoryId;
          return cid && ownedMap[cid];
        });
        // Hard AI holds 3-card sets unless forced, has +2 bonus, or trade value >= 8
        var shouldTrade = mustTrade || diff === 'easy' || (diff === 'normal' && p.cards.length >= 4) ||
          (diff === 'hard' && (p.cards.length >= 4 || nextVal >= 8 || hasOwnedBonus));
        if (shouldTrade) {
          var tr = tradeCards(state, pIdx, setIdxs);
          if (tr.ok) return { type: 'trade', value: tr.value, bonusTerrId: tr.bonusTerrId };
        }
      }
    }

    // 2. Concentrated Strategic Deploy
    if (state.phase === 'deploy' && state.reinforcements > 0) {
      var cNeed = scoreContinentNeed(state, pIdx);
      var myTerrs = ownedTerritories(state, pIdx);
      var bestId = myTerrs[0];
      var bestScore = -1e9;

      for (var d = 0; d < myTerrs.length; d++) {
        var tid = myTerrs[d];
        var t = state.territories[tid];
        var foes = getAdjacentEnemies(state, tid);
        if (foes.length === 0) continue; // never deploy to locked interior!

        var sc = 0;
        var contInfo = cNeed[M.BY_ID[tid].continent];
        var pressure = enemyPressureOn(state, tid);

        // Defend our own full continent choke point
        if (contInfo && contInfo.ownFull) {
          sc += 34 + contInfo.bonus * 6 + Math.min(24, pressure * 2.2) - Math.min(18, t.troops * 1.1);
        }
        // Defend our Capital
        if (t.isCapital) sc += 26 + pressure * 2;

        // Evaluate strike potential from this territory
        for (var f = 0; f < foes.length; f++) {
          var fid = foes[f];
          var ft = state.territories[fid];
          var fCont = cNeed[M.BY_ID[fid].continent];
          var probWithDeploy = winProbability(t.troops + state.reinforcements, ft.troops);

          // High priority: break an enemy-held continent!
          if (fCont && fCont.enemyFull && probWithDeploy >= 0.58) {
            sc += 58 + fCont.bonus * 9 * probWithDeploy;
          }
          // High priority: complete our nearly-complete continent!
          if (fCont && !fCont.ownFull && fCont.missing <= 3 && (t.troops + state.reinforcements) > fCont.enemyTroops + fCont.missing) {
            sc += 52 + fCont.bonus * 7 + (1 - fCont.missing / fCont.total) * 28;
          }
          // High priority: eliminate a weak opponent holding >= 2 cards!
          var foeOwnerTerrs = ownedTerritories(state, ft.owner).length;
          var foeCards = state.players[ft.owner].cards.length;
          if (foeOwnerTerrs <= 2 && foeCards >= 2 && probWithDeploy >= 0.65) {
            sc += 62 + foeCards * 14;
          }
          // Capital Conquest target
          if (state.victoryMode === 'capital' && ft.isCapital && probWithDeploy >= 0.6) {
            sc += 70 * probWithDeploy;
          }
          // Concentrate forces on existing strong stack rather than scattering
          if (t.troops >= 3 && probWithDeploy >= 0.7) {
            sc += 12 + Math.min(14, t.troops * 1.2);
          }
        }

        if (diff === 'easy') sc = Math.random() * 100;
        else if (diff === 'normal') sc += (Math.random() - 0.5) * 10;

        if (sc > bestScore) { bestScore = sc; bestId = tid; }
      }

      // Hard AI concentrates 100% of pool into a decisive hammer on the highest-EV front
      var amt = (diff === 'hard')
        ? state.reinforcements
        : (state.reinforcements >= 6 ? Math.ceil(state.reinforcements / 2) : state.reinforcements);
      deployTroops(state, bestId, amt);
      return { type: 'deploy', terrId: bestId, amount: amt };
    }

    // 3. Probability-Driven Attack Evaluation
    if (state.phase === 'attack') {
      var maxAttacksPerTurn = diff === 'hard' ? 70 : (diff === 'normal' ? 45 : 22);
      if ((state.aiAttacksThisTurn || 0) >= maxAttacksPerTurn) {
        endAttackPhase(state);
        return { type: 'end_attack' };
      }

      var cNeedA = scoreContinentNeed(state, pIdx);
      var bestAtk = null;
      var bestScoreA = -1e9;
      var minProb = diff === 'hard' ? (state.conqueredThisTurn ? 0.78 : 0.64) : (diff === 'normal' ? 0.66 : 0.58);

      var mine = ownedTerritories(state, pIdx);
      for (var m = 0; m < mine.length; m++) {
        var fid2 = mine[m];
        var ft2 = state.territories[fid2];
        if (ft2.troops < 2) continue;
        // Don't strip our own full continent choke point down to 1 if heavily threatened
        var fromCont = cNeedA[M.BY_ID[fid2].continent];
        var foes2 = getAdjacentEnemies(state, fid2);
        for (var f2 = 0; f2 < foes2.length; f2++) {
          var tid2 = foes2[f2];
          var tt2 = state.territories[tid2];
          var pWin = winProbability(ft2.troops, tt2.troops);
          var tCont = cNeedA[M.BY_ID[tid2].continent];

          var priority = 0;
          var isContinentBreak = !!(tCont && tCont.enemyFull);
          if (isContinentBreak) priority += 50 + tCont.bonus * 7;
          if (tCont && !tCont.ownFull && tCont.missing <= 3 && ft2.troops >= tCont.enemyTroops + 1) {
            priority += 42 + tCont.bonus * 6 + tCont.pct * 22;
          }
          if (state.victoryMode === 'capital' && tt2.isCapital) priority += 68;
          var targetTerrCount = ownedTerritories(state, tt2.owner).length;
          var targetCards = state.players[tt2.owner].cards.length;
          if (targetTerrCount <= 2 && targetCards >= 2) priority += 56 + targetCards * 12;
          if (!state.conqueredThisTurn && pWin >= 0.70) priority += 26; // guarantee card draw!
          // Slight penalty for attacking into a hedged market unless strong
          if (state.optionsRules && state.hedges[tid2] && state.hedges[tid2].active) priority -= 14;
          // Penalty for leaving a continent choke point weak
          if (fromCont && fromCont.ownFull && ft2.troops <= 3 && foes2.length > 1) priority -= 18;

          var reqProb = (diff === 'hard' && priority >= 50) ? 0.62 : (priority >= 45 ? Math.max(0.55, minProb - 0.08) : minProb);
          if (pWin < reqProb) continue;

          // Hard AI strongly prefers high-probability sweeps & weak targets to preserve its hammer stack
          var evBonus = diff === 'hard' ? ((pWin >= 0.80 ? 28 : 0) + (tt2.troops === 1 ? 14 : 0) - (pWin < 0.62 ? 22 : 0)) : 0;
          var score = pWin * 65 + priority + evBonus + (diff === 'easy' ? (Math.random() - 0.5) * 45 : 0);
          if (score > bestScoreA) {
            bestScoreA = score;
            bestAtk = {
              fromId: fid2,
              toId: tid2,
              pWin: pWin,
              threat: (tt2.owner === 0) && (isContinentBreak || tt2.troops >= 3 || tt2.isCapital)
            };
          }
        }
      }

      if (bestAtk) {
        state.aiAttacksThisTurn = (state.aiAttacksThisTurn || 0) + 1;
        var res = attackOnce(state, bestAtk.fromId, bestAtk.toId);
        var moved = 0;
        if (res.conquered && state.phase === 'conquer_advance' && state.pendingAdvance) {
          var adv = state.pendingAdvance;
          var fromHasEnemies = getAdjacentEnemies(state, adv.fromId).length > 0;
          var toHasEnemies = getAdjacentEnemies(state, adv.toId).length > 0;
          var avail = state.territories[adv.fromId].troops;
          var keep = 1;
          if (fromHasEnemies && toHasEnemies) {
            var pFrom = enemyPressureOn(state, adv.fromId);
            var pTo = enemyPressureOn(state, adv.toId);
            var frac = pFrom / Math.max(1, pFrom + pTo);
            keep = Math.max(1, Math.min(avail - adv.min, Math.round(avail * frac)));
          } else if (fromHasEnemies && !toHasEnemies) {
            keep = Math.max(1, avail - adv.min);
          }
          moved = Math.max(adv.min, Math.min(adv.max, avail - keep));
          advanceTroops(state, moved);
        }
        return {
          type: 'attack',
          battle: res,
          moved: moved,
          threat: bestAtk.threat,
          pWin: bestAtk.pWin
        };
      }

      // Before leaving Attack, Hard/Normal AI uses Put Hedge on most threatened valuable market!
      if (state.optionsRules && !state.hedgeUsedThisTurn && diff !== 'easy') {
        var hBest = null, hSc = 0;
        var myH = ownedTerritories(state, pIdx);
        for (var h = 0; h < myH.length; h++) {
          var hid = myH[h];
          var pr = enemyPressureOn(state, hid);
          if (pr <= 1) continue;
          var hc = cNeedA[M.BY_ID[hid].continent];
          var scH = pr + (hc && hc.ownFull ? 10 : 0) + (state.territories[hid].isCapital ? 15 : 0);
          if (scH > hSc) { hSc = scH; hBest = hid; }
        }
        if (hBest && hSc >= 5) {
          hedgeTerritory(state, hBest);
        }
      }

      endAttackPhase(state);
      return { type: 'end_attack' };
    }

    // 4. Smart Fortify (pull trapped interior stacks directly to highest-exposure front line)
    if (state.phase === 'fortify') {
      var myList = ownedTerritories(state, pIdx);
      var cNeedF = scoreContinentNeed(state, pIdx);
      var interior = [];
      var frontier = [];
      for (var k = 0; k < myList.length; k++) {
        var id = myList[k];
        if (getAdjacentEnemies(state, id).length === 0) {
          if (state.territories[id].troops > 1) interior.push(id);
        } else {
          frontier.push(id);
        }
      }
      interior.sort(function (a, b) { return state.territories[b].troops - state.territories[a].troops; });
      frontier.sort(function (a, b) {
        var sa = enemyPressureOn(state, a) + (cNeedF[M.BY_ID[a].continent].ownFull ? 8 : 0) + (state.territories[a].isCapital ? 12 : 0) - state.territories[a].troops * 0.5;
        var sb = enemyPressureOn(state, b) + (cNeedF[M.BY_ID[b].continent].ownFull ? 8 : 0) + (state.territories[b].isCapital ? 12 : 0) - state.territories[b].troops * 0.5;
        return sb - sa;
      });

      var bestMove = null;
      for (var i2 = 0; i2 < interior.length && !bestMove; i2++) {
        for (var j2 = 0; j2 < frontier.length; j2++) {
          if (areConnectedFriendly(state, interior[i2], frontier[j2])) {
            bestMove = { fromId: interior[i2], toId: frontier[j2], amount: state.territories[interior[i2]].troops - 1 };
            break;
          }
        }
      }
      if (bestMove) {
        fortify(state, bestMove.fromId, bestMove.toId, bestMove.amount);
        return { type: 'fortify', fromId: bestMove.fromId, toId: bestMove.toId, amount: bestMove.amount };
      }
      endTurn(state);
      return { type: 'end_turn' };
    }

    return { type: 'noop' };
  }

  function getPlayerSummary(state, playerIdx) {
    var p = state.players[playerIdx];
    var terrs = ownedTerritories(state, playerIdx).length;
    var troops = totalTroops(state, playerIdx);
    var conts = ownedContinents(state, playerIdx);
    var luck = p.stats.diceCount ? Math.round(((p.stats.diceSum / p.stats.diceCount) / 3.5) * 100) : 100;
    return {
      territories: terrs,
      troops: troops,
      continents: conts,
      cards: p.cards.length,
      diceLuckPct: luck
    };
  }

  var api = {
    createGame: createGame,
    winProbability: winProbability,
    calcReinforcements: calcReinforcements,
    ownedTerritories: ownedTerritories,
    totalTroops: totalTroops,
    ownedContinents: ownedContinents,
    getAdjacentEnemies: getAdjacentEnemies,
    areConnectedFriendly: areConnectedFriendly,
    hasAnyAttack: hasAnyAttack,
    claimTerritory: claimTerritory,
    placeSetupContract: placeSetupContract,
    autoFinishSetup: autoFinishSetup,
    pickCapital: pickCapital,
    tradeCards: tradeCards,
    deployTroops: deployTroops,
    hedgeTerritory: hedgeTerritory,
    attackOnce: attackOnce,
    attackBlitz: attackBlitz,
    advanceTroops: advanceTroops,
    endAttackPhase: endAttackPhase,
    fortify: fortify,
    endTurn: endTurn,
    aiStep: aiStep,
    getPlayerSummary: getPlayerSummary
  };

  if (typeof window !== 'undefined') window.AQRiskEngine = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})();
