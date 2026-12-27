/* ApolloQLabs Games — RISK: Options War Room
   Pure Classic Tabletop RISK Rules Engine, Smart AI & Battle Chronicle
   100% Classic RISK Mechanics + Financial / Options Trading Theme */
(function () {
  'use strict';

  var M = (typeof window !== 'undefined' && window.AQRiskMap)
    ? window.AQRiskMap
    : (typeof require === 'function' ? require('./risk-map.js') : null);

  if (!M) throw new Error('AQRiskMap must be loaded before AQRiskEngine');

  var STARTING_ARMIES = { 2: 40, 3: 35, 4: 30, 5: 25, 6: 20 };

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
    for (var i = 0; i < conts.length; i++) contBonus += conts[i].bonus;
    return {
      owned: owned,
      base: base,
      continentBonus: contBonus,
      continents: conts,
      total: base + contBonus
    };
  }

  function isAlive(state, playerIdx) {
    return state.players[playerIdx] && !state.players[playerIdx].eliminated;
  }

  function getAdjacentEnemies(state, fromId) {
    var from = state.territories[fromId];
    var def = M.BY_ID[fromId];
    if (!from || !def || from.troops < 2) return [];
    var out = [];
    for (var i = 0; i < def.adj.length; i++) {
      var nb = def.adj[i];
      if (state.territories[nb].owner !== from.owner && state.territories[nb].owner !== null) {
        out.push(nb);
      }
    }
    return out;
  }

  function hasAnyAttack(state, playerIdx) {
    for (var i = 0; i < M.TERRITORIES.length; i++) {
      var id = M.TERRITORIES[i].id;
      var t = state.territories[id];
      if (t.owner === playerIdx && t.troops >= 2 && getAdjacentEnemies(state, id).length > 0) {
        return true;
      }
    }
    return false;
  }

  function drawCard(state, playerIdx) {
    if (!state.deck.length && state.discard.length) {
      state.deck = shuffle(state.discard);
      state.discard = [];
    }
    if (!state.deck.length) return null;
    var card = state.deck.pop();
    state.players[playerIdx].cards.push(card);
    return card;
  }

  function buildPlayers(playerCount, humanDeskId) {
    var count = Math.max(2, Math.min(6, Number(playerCount) || 4));
    var desks = M.DESKS.slice();
    var humanIdx = 0;
    for (var i = 0; i < desks.length; i++) {
      if (desks[i].id === humanDeskId) { humanIdx = i; break; }
    }
    var chosen = [desks[humanIdx]];
    for (var j = 0; j < desks.length && chosen.length < count; j++) {
      if (j !== humanIdx) chosen.push(desks[j]);
    }
    return chosen.map(function (d, idx) {
      return {
        index: idx,
        id: d.id,
        name: d.name,
        colorName: d.colorName,
        fill: d.fill,
        fillSoft: d.fillSoft,
        light: d.light,
        dark: d.dark,
        text: d.text,
        emblem: d.emblem,
        isHuman: idx === 0,
        eliminated: false,
        cards: [],
        setupPool: STARTING_ARMIES[count] || 30,
        capitalId: null,
        stats: {
          territoriesTaken: 0,
          battlesWon: 0,
          battlesLost: 0,
          troopsLost: 0,
          troopsKilled: 0,
          diceSum: 0,
          diceCount: 0,
          cardsTraded: 0,
          continentsClaimed: 0
        }
      };
    });
  }

  function createGame(opts) {
    opts = opts || {};
    var playerCount = Math.max(2, Math.min(6, Number(opts.playerCount) || 4));
    var difficulty = opts.difficulty === 'easy' || opts.difficulty === 'hard' ? opts.difficulty : 'normal';
    var setupMode = opts.setupMode === 'manual' ? 'manual' : 'quick';
    var victoryMode = opts.victoryMode === 'capital' ? 'capital' : 'domination';
    var humanDeskId = opts.humanDeskId || 'red';

    var players = buildPlayers(playerCount, humanDeskId);
    var territories = {};
    for (var i = 0; i < M.TERRITORIES.length; i++) {
      territories[M.TERRITORIES[i].id] = { owner: null, troops: 0, isCapital: false };
    }

    var state = {
      turn: 1,
      currentPlayer: 0,
      phase: 'deploy', // setup_claim | setup_place | pick_capital | deploy | attack | conquer_advance | fortify | gameover
      setupMode: setupMode,
      victoryMode: victoryMode,
      difficulty: difficulty,
      players: players,
      territories: territories,
      deck: M.createDeck(),
      discard: [],
      tradeCount: 0,
      deployPool: 0,
      deployBreakdown: null,
      conqueredThisTurn: false,
      fortifiedThisTurn: false,
      pendingAdvance: null,
      lastBattle: null,
      lastDrawnCard: null,
      winner: null,
      log: [],
      logSeq: 0
    };

    if (setupMode === 'quick') {
      var ids = shuffle(M.TERRITORIES.map(function (t) { return t.id; }));
      for (var k = 0; k < ids.length; k++) {
        var pIdx = k % playerCount;
        state.territories[ids[k]].owner = pIdx;
        state.territories[ids[k]].troops = 1;
        players[pIdx].setupPool = Math.max(0, players[pIdx].setupPool - 1);
      }
      // Distribute remaining starting Contracts across owned territories (biased toward borders)
      for (var p = 0; p < playerCount; p++) {
        var myTerrs = ownedTerritories(state, p);
        while (players[p].setupPool > 0 && myTerrs.length) {
          var pick = myTerrs[Math.floor(Math.random() * myTerrs.length)];
          state.territories[pick].troops += 1;
          players[p].setupPool -= 1;
        }
      }
      addLog(state, 'Quick-Deal complete — 42 global trading desks deployed across ' + playerCount + ' firms.', 'banner');
      if (victoryMode === 'capital') {
        state.phase = 'pick_capital';
        state.currentPlayer = 0;
        addLog(state, 'Capital Conquest: Select your HQ Capital territory (+1 Defense Die & +3 bonus Contracts).', 'banner');
      } else {
        startDeployPhase(state);
      }
    } else {
      state.phase = 'setup_claim';
      state.currentPlayer = 0;
      addLog(state, 'Manual Claim started — claim all 42 global territories one by one.', 'banner');
    }

    return state;
  }

  function startDeployPhase(state) {
    var p = state.players[state.currentPlayer];
    var calc = calcReinforcements(state, state.currentPlayer);
    state.phase = 'deploy';
    state.deployPool = calc.total;
    state.deployBreakdown = calc;
    state.conqueredThisTurn = false;
    state.fortifiedThisTurn = false;
    state.pendingAdvance = null;
    state.lastDrawnCard = null;
    var bonusTxt = calc.continents.length
      ? ' (incl. ' + calc.continents.map(function (c) { return c.name + ' +' + c.bonus; }).join(', ') + ')'
      : '';
    addLog(state, 'Turn ' + state.turn + ' — ' + p.name + ' receives ' + calc.total + ' Contracts to deploy' + bonusTxt + '.', 'turn');
  }

  function claimTerritory(state, territoryId) {
    if (state.phase !== 'setup_claim') return { ok: false, reason: 'Not in claim phase' };
    var t = state.territories[territoryId];
    if (!t || t.owner !== null) return { ok: false, reason: 'Territory already claimed' };
    var p = state.players[state.currentPlayer];
    t.owner = state.currentPlayer;
    t.troops = 1;
    p.setupPool = Math.max(0, p.setupPool - 1);
    addLog(state, p.name + ' claimed ' + M.BY_ID[territoryId].name + '.', 'deploy');

    // Check if any unclaimed remain
    var unclaimed = 0;
    for (var i = 0; i < M.TERRITORIES.length; i++) {
      if (state.territories[M.TERRITORIES[i].id].owner === null) unclaimed++;
    }
    state.currentPlayer = (state.currentPlayer + 1) % state.players.length;
    if (unclaimed === 0) {
      var anyPool = state.players.some(function (pl) { return pl.setupPool > 0; });
      if (anyPool) {
        state.phase = 'setup_place';
        addLog(state, 'All 42 territories claimed! Place remaining starting Contracts.', 'banner');
      } else {
        finishSetup(state);
      }
    }
    return { ok: true, territoryId: territoryId };
  }

  function placeSetupContract(state, territoryId) {
    if (state.phase !== 'setup_place') return { ok: false, reason: 'Not in setup placement' };
    var t = state.territories[territoryId];
    var p = state.players[state.currentPlayer];
    if (!t || t.owner !== state.currentPlayer) return { ok: false, reason: 'Must place on owned territory' };
    if (p.setupPool <= 0) return { ok: false, reason: 'No setup Contracts left' };
    t.troops += 1;
    p.setupPool -= 1;

    var attempts = 0;
    do {
      state.currentPlayer = (state.currentPlayer + 1) % state.players.length;
      attempts++;
    } while (state.players[state.currentPlayer].setupPool <= 0 && attempts <= state.players.length);

    var anyLeft = state.players.some(function (pl) { return pl.setupPool > 0; });
    if (!anyLeft) finishSetup(state);
    return { ok: true, territoryId: territoryId };
  }

  function autoFinishSetup(state) {
    if (state.phase === 'setup_claim') {
      var unclaimed = shuffle(M.TERRITORIES.filter(function (t) { return state.territories[t.id].owner === null; }));
      for (var i = 0; i < unclaimed.length; i++) {
        claimTerritory(state, unclaimed[i].id);
      }
    }
    if (state.phase === 'setup_place') {
      var guard = 0;
      while (state.phase === 'setup_place' && guard < 400) {
        guard++;
        var p = state.players[state.currentPlayer];
        if (p.setupPool <= 0) {
          state.currentPlayer = (state.currentPlayer + 1) % state.players.length;
          continue;
        }
        var my = ownedTerritories(state, state.currentPlayer);
        if (!my.length) break;
        placeSetupContract(state, my[Math.floor(Math.random() * my.length)]);
      }
    }
    return { ok: true };
  }

  function finishSetup(state) {
    state.currentPlayer = 0;
    if (state.victoryMode === 'capital') {
      state.phase = 'pick_capital';
      addLog(state, 'Setup complete! Select your HQ Capital (+1 Defense Die & +3 bonus Contracts).', 'banner');
    } else {
      startDeployPhase(state);
    }
  }

  function pickCapital(state, territoryId) {
    if (state.phase !== 'pick_capital') return { ok: false, reason: 'Not picking Capital' };
    var t = state.territories[territoryId];
    var p = state.players[state.currentPlayer];
    if (!t || t.owner !== state.currentPlayer) return { ok: false, reason: 'Must pick your own territory' };
    p.capitalId = territoryId;
    t.isCapital = true;
    t.troops += 3;
    addLog(state, p.name + ' fortified HQ Capital at ' + M.BY_ID[territoryId].name + ' (+3 Contracts).', 'banner');

    // Auto-assign AI Capitals cleanly
    for (var i = 0; i < state.players.length; i++) {
      var pl = state.players[i];
      if (!pl.capitalId && !pl.isHuman) {
        var my = ownedTerritories(state, i);
        my.sort(function (a, b) {
          var ta = state.territories[a].troops + M.BY_ID[a].adj.length;
          var tb = state.territories[b].troops + M.BY_ID[b].adj.length;
          return tb - ta;
        });
        var cid = my[0];
        pl.capitalId = cid;
        state.territories[cid].isCapital = true;
        state.territories[cid].troops += 3;
        addLog(state, pl.name + ' established HQ Capital at ' + M.BY_ID[cid].name + '.', 'info');
      }
    }
    state.currentPlayer = 0;
    startDeployPhase(state);
    return { ok: true, territoryId: territoryId };
  }

  function tradeCards(state, playerIdx, indices) {
    if (playerIdx !== state.currentPlayer) return { ok: false, reason: 'Not your turn' };
    if (state.phase !== 'deploy' && !(state.phase === 'attack' && state.players[playerIdx].cards.length >= 6)) {
      return { ok: false, reason: 'Trade cards during Deploy phase' };
    }
    var p = state.players[playerIdx];
    if (!indices || indices.length !== 3) return { ok: false, reason: 'Select exactly 3 cards' };
    var uniq = indices.slice().sort(function (a, b) { return b - a; });
    if (uniq[0] === uniq[1] || uniq[1] === uniq[2]) return { ok: false, reason: 'Duplicate card index' };
    var cards = uniq.map(function (idx) { return p.cards[idx]; });
    if (cards.some(function (c) { return !c; })) return { ok: false, reason: 'Invalid card index' };
    if (!M.isValidCardSet(cards)) return { ok: false, reason: 'Need 3 of a kind or 1 of each (Wilds match any)' };

    var val = M.getTradeInValue(state.tradeCount);
    state.tradeCount += 1;
    state.deployPool += val;
    p.stats.cardsTraded += 1;

    // Classic +2 bonus on an owned card territory (once per set)
    var bonusTerrId = null;
    for (var i = 0; i < cards.length; i++) {
      if (cards[i].territoryId && state.territories[cards[i].territoryId].owner === playerIdx) {
        bonusTerrId = cards[i].territoryId;
        state.territories[bonusTerrId].troops += 2;
        break;
      }
    }

    // Remove from hand (sorted desc)
    for (var j = 0; j < uniq.length; j++) {
      state.discard.push(p.cards.splice(uniq[j], 1)[0]);
    }

    var label = cards.map(function (c) {
      return c.type === 'wild' ? 'Black Swan' : M.PIECE_TYPES[c.type].label;
    }).join(' + ');
    var bonusStr = bonusTerrId ? ' (+2 bonus on ' + M.BY_ID[bonusTerrId].name + '!)' : '';
    addLog(state, p.name + ' traded [' + label + '] for +' + val + ' Contracts!' + bonusStr, 'card');

    if (state.phase === 'attack' && state.deployPool > 0) {
      state.phase = 'deploy';
    }
    return { ok: true, value: val, bonusTerrId: bonusTerrId, cards: cards };
  }

  function deployTroops(state, territoryId, amount) {
    if (state.phase !== 'deploy') return { ok: false, reason: 'Not in Deploy phase' };
    var p = state.players[state.currentPlayer];
    if (p.cards.length >= 5) return { ok: false, reason: 'Must trade a card set first (5+ cards held)' };
    var t = state.territories[territoryId];
    if (!t || t.owner !== state.currentPlayer) return { ok: false, reason: 'Select a territory you control' };
    var qty = Math.max(1, Math.min(state.deployPool, Math.floor(Number(amount) || 1)));
    if (qty <= 0) return { ok: false, reason: 'No Contracts left to deploy' };

    t.troops += qty;
    state.deployPool -= qty;
    addLog(state, p.name + ' deployed +' + qty + ' ' + (qty === 1 ? 'Contract' : 'Contracts') + ' to ' + M.BY_ID[territoryId].name + '.', 'deploy');

    if (state.deployPool === 0) {
      state.phase = 'attack';
    }
    return { ok: true, territoryId: territoryId, amount: qty, remaining: state.deployPool };
  }

  function checkVictory(state, attackerIdx) {
    if (state.victoryMode === 'capital') {
      var allCaps = true;
      for (var i = 0; i < M.TERRITORIES.length; i++) {
        var t = state.territories[M.TERRITORIES[i].id];
        if (t.isCapital && t.owner !== attackerIdx) { allCaps = false; break; }
      }
      if (allCaps) return true;
    }
    // Classic Domination: own all 42 territories
    return ownedTerritories(state, attackerIdx).length === M.TERRITORIES.length;
  }

  function attackOnce(state, fromId, toId, requestedAtkDice) {
    if (state.phase !== 'attack') return { ok: false, reason: 'Not in Attack phase' };
    var from = state.territories[fromId];
    var to = state.territories[toId];
    if (!from || !to) return { ok: false, reason: 'Invalid territory' };
    if (from.owner !== state.currentPlayer) return { ok: false, reason: 'You do not control attacker' };
    if (to.owner === state.currentPlayer) return { ok: false, reason: 'Cannot attack your own territory' };
    if (M.BY_ID[fromId].adj.indexOf(toId) < 0) return { ok: false, reason: 'Territories are not adjacent' };
    if (from.troops < 2) return { ok: false, reason: 'Need at least 2 Contracts to attack' };

    var attacker = state.players[from.owner];
    var defenderIdx = to.owner;
    var defender = state.players[defenderIdx];

    var maxAtk = Math.min(3, from.troops - 1);
    var atkCount = Math.max(1, Math.min(maxAtk, Number(requestedAtkDice) || maxAtk));
    var capBonus = (state.victoryMode === 'capital' && to.isCapital) ? 3 : 2;
    var defCount = Math.min(capBonus, to.troops);

    var atkDice = rollDice(atkCount);
    var defDice = rollDice(defCount);

    for (var d = 0; d < atkDice.length; d++) { attacker.stats.diceSum += atkDice[d]; attacker.stats.diceCount++; }
    for (var e = 0; e < defDice.length; e++) { defender.stats.diceSum += defDice[e]; defender.stats.diceCount++; }

    var pairs = [];
    var atkLosses = 0;
    var defLosses = 0;
    var cmp = Math.min(atkDice.length, defDice.length);
    for (var i = 0; i < cmp; i++) {
      // Classic RISK rule: tie goes to Defender!
      var winner = atkDice[i] > defDice[i] ? 'attacker' : 'defender';
      if (winner === 'attacker') defLosses++;
      else atkLosses++;
      pairs.push({ atk: atkDice[i], def: defDice[i], winner: winner });
    }

    from.troops -= atkLosses;
    to.troops -= defLosses;
    attacker.stats.troopsLost += atkLosses;
    attacker.stats.troopsKilled += defLosses;
    defender.stats.troopsLost += defLosses;
    defender.stats.troopsKilled += atkLosses;

    if (defLosses >= atkLosses) { attacker.stats.battlesWon++; defender.stats.battlesLost++; }
    else { attacker.stats.battlesLost++; defender.stats.battlesWon++; }

    var conquered = to.troops <= 0;
    var eliminatedIdx = null;
    var seizedCards = 0;
    var continentConquered = null;
    var gameover = false;

    var fromName = M.BY_ID[fromId].name;
    var toName = M.BY_ID[toId].name;
    var lossMsg = [];
    if (defLosses) lossMsg.push(defender.name + ' lost ' + defLosses);
    if (atkLosses) lossMsg.push(attacker.name + ' lost ' + atkLosses);
    addLog(
      state,
      attacker.name + ' attacked ' + toName + ' from ' + fromName + ' — rolled ' + atkDice.join('-') + ' vs ' + defDice.join('-') + ' — ' + lossMsg.join(', ') + '!',
      conquered ? 'capture' : 'battle'
    );

    if (conquered) {
      var prevConts = ownedContinents(state, attacker.index).map(function (c) { return c.id; });
      to.owner = attacker.index;
      to.troops = 0;
      state.conqueredThisTurn = true;
      attacker.stats.territoriesTaken += 1;

      // Check newly completed continent
      var nowConts = ownedContinents(state, attacker.index);
      for (var c = 0; c < nowConts.length; c++) {
        if (prevConts.indexOf(nowConts[c].id) < 0) {
          continentConquered = nowConts[c];
          attacker.stats.continentsClaimed += 1;
          addLog(state, attacker.name + ' conquered ' + continentConquered.name + ' — ' + continentConquered.subtitle + ' (+' + continentConquered.bonus + '/turn)!', 'banner');
        }
      }

      // Check elimination of defender
      if (ownedTerritories(state, defenderIdx).length === 0) {
        defender.eliminated = true;
        eliminatedIdx = defenderIdx;
        if (defender.cards.length) {
          seizedCards = defender.cards.length;
          while (defender.cards.length) attacker.cards.push(defender.cards.pop());
          addLog(state, defender.name + ' liquidated! ' + attacker.name + ' seized ' + seizedCards + ' Risk ' + (seizedCards === 1 ? 'Card' : 'Cards') + '!', 'banner');
        } else {
          addLog(state, defender.name + ' liquidated from the market!', 'banner');
        }
      }

      if (checkVictory(state, attacker.index)) {
        // Place min troops so board renders cleanly
        var mv = Math.min(atkCount, from.troops - 1);
        from.troops -= mv;
        to.troops = mv;
        state.phase = 'gameover';
        state.winner = attacker.index;
        gameover = true;
        addLog(state, attacker.name + ' achieved Global Market Domination in ' + state.turn + ' turns!', 'banner');
      } else {
        var minMove = Math.min(atkCount, from.troops - 1);
        var maxMove = from.troops - 1;
        state.phase = 'conquer_advance';
        state.pendingAdvance = {
          fromId: fromId,
          toId: toId,
          min: Math.max(1, minMove),
          max: Math.max(1, maxMove)
        };
      }
    }

    var res = {
      ok: true,
      fromId: fromId,
      toId: toId,
      attackerIdx: attacker.index,
      defenderIdx: defenderIdx,
      atkDice: atkDice,
      defDice: defDice,
      pairs: pairs,
      atkLosses: atkLosses,
      defLosses: defLosses,
      conquered: conquered,
      eliminatedIdx: eliminatedIdx,
      seizedCards: seizedCards,
      continentConquered: continentConquered,
      gameover: gameover
    };
    state.lastBattle = res;
    return res;
  }

  function attackBlitz(state, fromId, toId) {
    var rounds = [];
    var totalAtkLoss = 0;
    var totalDefLoss = 0;
    var last = null;
    var guard = 0;
    while (state.phase === 'attack' && state.territories[fromId].troops >= 2 && state.territories[toId].owner !== state.currentPlayer && guard < 200) {
      guard++;
      var r = attackOnce(state, fromId, toId);
      if (!r.ok) break;
      rounds.push(r);
      totalAtkLoss += r.atkLosses;
      totalDefLoss += r.defLosses;
      last = r;
      if (r.conquered || r.gameover) break;
    }
    if (!last) return { ok: false, reason: 'Cannot blitz' };
    return {
      ok: true,
      rounds: rounds,
      roundCount: rounds.length,
      totalAtkLoss: totalAtkLoss,
      totalDefLoss: totalDefLoss,
      last: last,
      conquered: last.conquered,
      gameover: last.gameover,
      continentConquered: last.continentConquered
    };
  }

  function advanceTroops(state, count) {
    if (state.phase !== 'conquer_advance' || !state.pendingAdvance) {
      return { ok: false, reason: 'No pending advance' };
    }
    var adv = state.pendingAdvance;
    var qty = Math.max(adv.min, Math.min(adv.max, Math.floor(Number(count) || adv.min)));
    state.territories[adv.fromId].troops -= qty;
    state.territories[adv.toId].troops += qty;
    var p = state.players[state.currentPlayer];
    addLog(state, p.name + ' advanced ' + qty + ' ' + (qty === 1 ? 'Contract' : 'Contracts') + ' into ' + M.BY_ID[adv.toId].name + '.', 'move');
    state.pendingAdvance = null;
    state.phase = 'attack';
    return { ok: true, fromId: adv.fromId, toId: adv.toId, count: qty };
  }

  function endAttackPhase(state) {
    if (state.phase !== 'attack') return { ok: false, reason: 'Not in Attack phase' };
    var p = state.players[state.currentPlayer];
    var card = null;
    if (state.conqueredThisTurn) {
      card = drawCard(state, state.currentPlayer);
      state.lastDrawnCard = card;
      if (card) {
        var cname = card.type === 'wild' ? 'Black Swan Wild' : (card.territoryName + ' (' + M.PIECE_TYPES[card.type].label + ')');
        addLog(state, p.name + ' earned Territory Card: ' + cname + '!', 'card');
      }
    }
    state.phase = 'fortify';
    return { ok: true, card: card };
  }

  function fortify(state, fromId, toId, amount) {
    if (state.phase !== 'fortify') return { ok: false, reason: 'Not in Fortify phase' };
    var from = state.territories[fromId];
    var to = state.territories[toId];
    if (!from || !to || from.owner !== state.currentPlayer || to.owner !== state.currentPlayer) {
      return { ok: false, reason: 'Must move between owned territories' };
    }
    if (fromId === toId || from.troops < 2) return { ok: false, reason: 'Need at least 2 Contracts to hedge' };
    var connected = M.getConnectedOwned(fromId, state.currentPlayer, state.territories);
    if (connected.indexOf(toId) < 0) return { ok: false, reason: 'Territories are not connected' };
    var qty = Math.max(1, Math.min(from.troops - 1, Math.floor(Number(amount) || 1)));
    from.troops -= qty;
    to.troops += qty;
    state.fortifiedThisTurn = true;
    var p = state.players[state.currentPlayer];
    addLog(state, p.name + ' hedged ' + qty + ' ' + (qty === 1 ? 'Contract' : 'Contracts') + ' from ' + M.BY_ID[fromId].name + ' to ' + M.BY_ID[toId].name + '.', 'move');
    endTurn(state);
    return { ok: true, fromId: fromId, toId: toId, amount: qty };
  }

  function endTurn(state) {
    if (state.phase === 'gameover') return { ok: false };
    var n = state.players.length;
    var prev = state.currentPlayer;
    var next = prev;
    for (var i = 1; i <= n; i++) {
      var cand = (prev + i) % n;
      if (isAlive(state, cand)) { next = cand; break; }
    }
    if (next <= prev) state.turn += 1;
    state.currentPlayer = next;
    startDeployPhase(state);
    return { ok: true, currentPlayer: next, turn: state.turn };
  }

  // ===== SMART AI ENGINE (1 discrete animated action per step) =====
  function scoreContinentNeed(state, playerIdx) {
    var contScore = {};
    for (var i = 0; i < M.CONTINENTS.length; i++) {
      var c = M.CONTINENTS[i];
      var list = M.CONT_TERRITORIES[c.id];
      var mine = 0;
      var enemyCounts = {};
      for (var j = 0; j < list.length; j++) {
        var ow = state.territories[list[j]].owner;
        if (ow === playerIdx) mine++;
        else if (ow !== null) enemyCounts[ow] = (enemyCounts[ow] || 0) + 1;
      }
      var pct = mine / list.length;
      var enemyFull = false;
      for (var k in enemyCounts) {
        if (enemyCounts[k] === list.length) enemyFull = true;
      }
      contScore[c.id] = { pct: pct, missing: list.length - mine, bonus: c.bonus, enemyFull: enemyFull };
    }
    return contScore;
  }

  function aiStep(state) {
    if (state.phase === 'gameover') return { type: 'noop' };
    var pIdx = state.currentPlayer;
    var p = state.players[pIdx];
    if (!p || p.isHuman) return { type: 'noop' };

    var diff = state.difficulty;

    // Manual setup support for AI
    if (state.phase === 'setup_claim') {
      var free = M.TERRITORIES.filter(function (t) { return state.territories[t.id].owner === null; });
      if (!free.length) return { type: 'noop' };
      // Prefer Australia/SA/NA early
      free.sort(function (a, b) {
        var w = { au: 4, sa: 3, na: 2, af: 2, eu: 1, as: 0 };
        return (w[b.continent] || 0) - (w[a.continent] || 0) + (Math.random() - 0.5) * 1.5;
      });
      var cid = free[0].id;
      claimTerritory(state, cid);
      return { type: 'claim', territoryId: cid };
    }

    if (state.phase === 'setup_place') {
      var myT = ownedTerritories(state, pIdx);
      var pick = myT[Math.floor(Math.random() * myT.length)];
      placeSetupContract(state, pick);
      return { type: 'deploy', territoryId: pick, amount: 1 };
    }

    // 1. Card trade-in during Deploy
    if (state.phase === 'deploy' && p.cards.length >= 3) {
      var ownedMap = {};
      ownedTerritories(state, pIdx).forEach(function (id) { ownedMap[id] = true; });
      var set = M.findBestCardSet(p.cards, ownedMap);
      if (set && (p.cards.length >= 5 || diff !== 'easy' || Math.random() < 0.65)) {
        var tr = tradeCards(state, pIdx, set);
        if (tr.ok) return { type: 'trade', value: tr.value, bonusTerrId: tr.bonusTerrId };
      }
    }

    // 2. Deploy Contracts smartly to frontline & continent targets
    if (state.phase === 'deploy' && state.deployPool > 0) {
      var cs = scoreContinentNeed(state, pIdx);
      var my = ownedTerritories(state, pIdx);
      var bestId = my[0];
      var bestVal = -1e9;
      for (var i = 0; i < my.length; i++) {
        var id = my[i];
        var t = state.territories[id];
        var def = M.BY_ID[id];
        var adjEnemies = getAdjacentEnemies(state, id);
        if (!adjEnemies.length) continue;
        var enemyMax = 0;
        var breaksEnemyCont = 0;
        var helpsOwnCont = 0;
        for (var j = 0; j < adjEnemies.length; j++) {
          var nb = adjEnemies[j];
          var nt = state.territories[nb];
          if (nt.troops > enemyMax) enemyMax = nt.troops;
          var nc = cs[M.BY_ID[nb].continent];
          if (nc && nc.enemyFull) breaksEnemyCont += nc.bonus * 8;
          if (nc && nc.pct >= 0.5 && nc.missing > 0) helpsOwnCont += nc.pct * 22 + nc.bonus * 3;
          if (state.victoryMode === 'capital' && nt.isCapital) helpsOwnCont += 35;
        }
        var val = enemyMax * 2.2 - t.troops * 0.7 + breaksEnemyCont + helpsOwnCont;
        if (state.victoryMode === 'capital' && t.isCapital) val += 28;
        if (diff === 'easy') val += (Math.random() - 0.5) * 30;
        if (val > bestVal) { bestVal = val; bestId = id; }
      }
      var chunk = state.deployPool > 4 ? Math.ceil(state.deployPool / 2) : state.deployPool;
      deployTroops(state, bestId, chunk);
      return { type: 'deploy', territoryId: bestId, amount: chunk };
    }

    // 3. Smart Attack evaluation
    if (state.phase === 'attack') {
      var cNeed = scoreContinentNeed(state, pIdx);
      var bestAtk = null;
      var bestScore = -1e9;
      var minRatio = diff === 'hard' ? 1.18 : (diff === 'normal' ? 1.35 : 1.65);

      var mine = ownedTerritories(state, pIdx);
      for (var m = 0; m < mine.length; m++) {
        var fid = mine[m];
        var ft = state.territories[fid];
        if (ft.troops < 2) continue;
        var foes = getAdjacentEnemies(state, fid);
        for (var f = 0; f < foes.length; f++) {
          var tid = foes[f];
          var tt = state.territories[tid];
          var ratio = (ft.troops - 1) / Math.max(1, tt.troops);
          var tCont = cNeed[M.BY_ID[tid].continent];
          var priority = 0;
          if (tCont && tCont.enemyFull) priority += 40 + tCont.bonus * 4;
          if (tCont && tCont.pct >= 0.55 && tCont.missing <= 3) priority += 30 + tCont.pct * 20;
          if (state.victoryMode === 'capital' && tt.isCapital) priority += 55;
          if (ownedTerritories(state, tt.owner).length <= 2 && state.players[tt.owner].cards.length >= 2) priority += 45;
          if (!state.conqueredThisTurn && tt.troops <= 2 && ft.troops >= 4) priority += 20;

          var req = priority >= 40 ? Math.max(1.05, minRatio - 0.2) : minRatio;
          if (ratio < req && !(ft.troops >= 6 && tt.troops <= 2)) continue;
          var score = ratio * 18 + priority + (diff === 'easy' ? (Math.random() - 0.5) * 25 : 0);
          if (score > bestScore) {
            bestScore = score;
            bestAtk = { fromId: fid, toId: tid };
          }
        }
      }

      if (bestAtk) {
        var res = attackOnce(state, bestAtk.fromId, bestAtk.toId);
        var moved = 0;
        if (res.conquered && state.phase === 'conquer_advance' && state.pendingAdvance) {
          var adv = state.pendingAdvance;
          var fromHasEnemies = getAdjacentEnemies(state, adv.fromId).length > 0;
          var toHasEnemies = getAdjacentEnemies(state, adv.toId).length > 0;
          var keep = 1;
          if (fromHasEnemies && toHasEnemies) keep = Math.max(1, Math.floor((state.territories[adv.fromId].troops) * 0.4));
          else if (fromHasEnemies && !toHasEnemies) keep = Math.max(1, state.territories[adv.fromId].troops - adv.min);
          moved = Math.max(adv.min, Math.min(adv.max, state.territories[adv.fromId].troops - keep));
          advanceTroops(state, moved);
        }
        return { type: 'attack', battle: res, moved: moved };
      }

      var endRes = endAttackPhase(state);
      return { type: 'end_attack', card: endRes.card };
    }

    // 4. Smart Fortify: push surplus interior Contracts to threatened front lines
    if (state.phase === 'fortify') {
      var myIds = ownedTerritories(state, pIdx);
      var bestMove = null;
      var bestGain = 0;
      for (var x = 0; x < myIds.length; x++) {
        var sid = myIds[x];
        var st = state.territories[sid];
        if (st.troops < 3) continue;
        if (getAdjacentEnemies(state, sid).length > 0) continue; // Only pull from safe interior
        var conn = M.getConnectedOwned(sid, pIdx, state.territories);
        for (var y = 0; y < conn.length; y++) {
          var did = conn[y];
          var dFoes = getAdjacentEnemies(state, did);
          if (!dFoes.length) continue;
          var threat = 0;
          for (var z = 0; z < dFoes.length; z++) threat += state.territories[dFoes[z]].troops;
          var gain = (st.troops - 1) * 2 + threat - state.territories[did].troops;
          if (gain > bestGain) {
            bestGain = gain;
            bestMove = { fromId: sid, toId: did, amount: st.troops - 1 };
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
    calcReinforcements: calcReinforcements,
    ownedTerritories: ownedTerritories,
    totalTroops: totalTroops,
    ownedContinents: ownedContinents,
    getAdjacentEnemies: getAdjacentEnemies,
    hasAnyAttack: hasAnyAttack,
    claimTerritory: claimTerritory,
    placeSetupContract: placeSetupContract,
    autoFinishSetup: autoFinishSetup,
    pickCapital: pickCapital,
    tradeCards: tradeCards,
    deployTroops: deployTroops,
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
