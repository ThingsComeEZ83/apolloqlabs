/* ApolloQLabs Games — Debtris (60 FPS Native Canvas 2D, Black & Gold 2.0) */
(function () {
  'use strict';
  window.AQGamesModules = window.AQGamesModules || {};

  var COLS = 10, ROWS = 20, BUFFER = 4, H = ROWS + BUFFER;
  var SPEEDS = [780, 700, 610, 520, 440, 360, 285, 215, 160, 120, 92, 72, 56, 46, 38, 32];
  var PAYOFF = [0, 700, 1800, 3300, 6600];
  var CAMPAIGN_LOANS = 12;

  var PIECES = {
    I: { name: 'MORTGAGE',    rate: '6.8%',  color: '#38bdf8', hi: '#bae6fd', lo: '#0369a1', cells: [[0,1],[1,1],[2,1],[3,1]], size: 4 },
    O: { name: 'AUTO LOAN',   rate: '8.4%',  color: '#f0b93a', hi: '#fef08a', lo: '#a16207', cells: [[1,0],[2,0],[1,1],[2,1]], size: 4 },
    T: { name: 'CREDIT CARD', rate: '28.9%', color: '#fb7185', hi: '#fecdd3', lo: '#be123c', cells: [[1,0],[0,1],[1,1],[2,1]], size: 3 },
    S: { name: 'BNPL STACK',  rate: '19.5%', color: '#4ade80', hi: '#bbf7d0', lo: '#15803d', cells: [[1,0],[2,0],[0,1],[1,1]], size: 3 },
    Z: { name: 'MARGIN CALL', rate: '13.2%', color: '#f43f5e', hi: '#fda4af', lo: '#9f1239', cells: [[0,0],[1,0],[1,1],[2,1]], size: 3 },
    J: { name: 'STUDENT',     rate: '7.1%',  color: '#a78bfa', hi: '#ddd6fe', lo: '#5b21b6', cells: [[0,0],[0,1],[1,1],[2,1]], size: 3 },
    L: { name: 'PAYDAY',      rate: '39.9%', color: '#fb923c', hi: '#fed7aa', lo: '#c2410c', cells: [[2,0],[0,1],[1,1],[2,1]], size: 3 }
  };
  var KEYS = Object.keys(PIECES);

  var MARKETS = [
    { name: 'BULL RUN',  cls: 'up', mult: 1.25, aprMod: 0.85, desc: '+25% payoff' },
    { name: 'STEADY',    cls: 'eq', mult: 1.00, aprMod: 1.00, desc: 'Normal APR' },
    { name: 'RATE CUT',  cls: 'up', mult: 1.15, aprMod: 0.70, desc: '-30% APR' },
    { name: 'HIGH VOL',  cls: 'dn', mult: 1.35, aprMod: 1.25, desc: 'Big swings' },
    { name: 'FED HIKE',  cls: 'dn', mult: 0.95, aprMod: 1.40, desc: '+40% APR' }
  ];

  function fmt(n) { return '$' + Math.round(n).toLocaleString('en-US'); }
  function fmtSigned(n) { return (n < 0 ? '-$' : '$') + Math.abs(Math.round(n)).toLocaleString('en-US'); }

  function createAudio(SFX) {
    function play(k) {
      var s = window.AQGamesSFX || SFX;
      if (s && s.play) s.play(k);
    }
    return {
      move:   function () { play('click'); },
      rot:    function () { play('place'); },
      drop:   function () { play('hardDrop'); },
      lock:   function () { play('hit'); },
      hold:   function () { play('shield'); },
      clear:  function (n) { play(n >= 4 ? 'crit' : (n >= 2 ? 'combo' : 'lineClear')); },
      payoff: function () { play('win'); },
      over:   function () { play('lose'); }
    };
  }

  window.AQGamesModules.debtris = function (mount, helpers) {
    var Store = helpers && helpers.Store;
    var SFX = helpers && helpers.SFX;
    var sfx = createAudio(SFX);

    var bestPaid = 0;
    try { bestPaid = parseInt(localStorage.getItem('aq_debtris_best') || '0', 10) || 0; } catch (_) {}

    mount.innerHTML =
      '<div class="aqa-db-wrap">' +
        '<div class="aq-char-strip"><span class="aq-char you" id="dbCharJoe">Joe $0</span><span class="aq-char-vs">vs</span><span class="aq-char" id="dbCharAki">AKI $0</span><span class="aq-char-vs">vs</span><span class="aq-char" id="dbCharJoey">Joey $0</span><span class="aq-char-vs">vs</span><span class="aq-char" id="dbCharJen">Jen $0</span><span class="aq-char ultra">🤖 ULTRA assistant</span><span class="aq-char-save" id="dbSaveTag">12-loan campaign · Auto-saved</span></div>' +
        '<div class="aqa-db-hud">' +
          '<div class="aqa-db-stat debt"><span>DEBT LEFT</span><b id="dbDebt">$100,000</b></div>' +
          '<div class="aqa-db-stat paid"><span>PAID OFF</span><b id="dbPaid">$0</b></div>' +
          '<div class="aqa-db-stat apr"><span>APR / LVL</span><b id="dbApr">6.6% · L1</b></div>' +
          '<div class="aqa-db-stat cred"><span>CREDIT</span><b id="dbCred">640</b></div>' +
          '<div class="aqa-db-hud-acts">' +
            '<button type="button" class="aqa-gbtn sm" id="dbPauseBtn" aria-label="Pause">Pause</button>' +
            '<button type="button" class="aqa-gbtn sm" id="dbRestartTopBtn" aria-label="Restart">Restart</button>' +
          '</div>' +
        '</div>' +
        '<div class="aqa-db-stage">' +
          '<div class="aqa-db-rail aqa-db-rail-l">' +
            '<div class="aqa-db-panel">' +
              '<div class="aqa-db-pk">HOLD</div>' +
              '<canvas id="dbHoldCv" class="aqa-db-mini-cv" width="76" height="52"></canvas>' +
              '<div class="aqa-db-pname" id="dbHoldName">—</div>' +
            '</div>' +
            '<div class="aqa-db-panel">' +
              '<div class="aqa-db-pk">MARKET</div>' +
              '<div class="aqa-db-mkt eq" id="dbMkt">STEADY</div>' +
              '<div class="aqa-db-msub" id="dbMktSub">Normal APR</div>' +
            '</div>' +
            '<div class="aqa-db-panel">' +
              '<div class="aqa-db-pk">LINES</div>' +
              '<div class="aqa-db-bigv" id="dbLines">0</div>' +
              '<div class="aqa-db-msub" id="dbLoans">Loan #1</div>' +
            '</div>' +
            '<div class="aqa-db-panel aqa-db-nw-panel">' +
              '<div class="aqa-db-pk">NET WORTH</div>' +
              '<canvas id="dbNwCv" class="aqa-db-nw-cv" width="76" height="32"></canvas>' +
              '<div class="aqa-db-msub" id="dbNwVal">-$100,000</div>' +
            '</div>' +
          '</div>' +
          '<div class="aqa-db-board-wrap" id="dbBoardWrap">' +
            '<canvas id="dbBoard" class="aqa-db-board" aria-label="Debtris Game Board"></canvas>' +
            '<div class="aqa-db-danger-tag" id="dbDangerTag">MARGIN CALL WARNING</div>' +
            '<div class="aqa-db-overlay on" id="dbOverlay">' +
              '<div class="aqa-db-card" id="dbCard"></div>' +
            '</div>' +
          '</div>' +
          '<div class="aqa-db-rail aqa-db-rail-r">' +
            '<div class="aqa-db-panel aqa-db-next-panel">' +
              '<div class="aqa-db-pk">NEXT</div>' +
              '<div class="aqa-db-slot"><canvas class="aqa-db-mini-cv db-next-cv" width="76" height="52"></canvas><div class="aqa-db-pname db-next-name"></div></div>' +
              '<div class="aqa-db-slot"><canvas class="aqa-db-mini-cv db-next-cv" width="76" height="52"></canvas><div class="aqa-db-pname db-next-name"></div></div>' +
              '<div class="aqa-db-slot"><canvas class="aqa-db-mini-cv db-next-cv" width="76" height="52"></canvas><div class="aqa-db-pname db-next-name"></div></div>' +
            '</div>' +
            '<div class="aqa-db-panel aqa-db-best-panel">' +
              '<div class="aqa-db-pk">BEST PAID</div>' +
              '<div class="aqa-db-bestv" id="dbBest">' + fmt(bestPaid) + '</div>' +
            '</div>' +
          '</div>' +
        '</div>' +
        '<div class="aqa-db-controls" id="dbControls">' +
          '<button type="button" class="aqa-db-ctl" id="dbLeft" aria-label="Move Left"><b>◀</b><span>LEFT</span></button>' +
          '<button type="button" class="aqa-db-ctl" id="dbRight" aria-label="Move Right"><b>▶</b><span>RIGHT</span></button>' +
          '<button type="button" class="aqa-db-ctl" id="dbRot" aria-label="Rotate"><b>↻</b><span>ROTATE</span></button>' +
          '<button type="button" class="aqa-db-ctl" id="dbDown" aria-label="Soft Drop"><b>▼</b><span>SOFT</span></button>' +
          '<button type="button" class="aqa-db-ctl" id="dbHoldBtn" aria-label="Hold Piece"><b>⇄</b><span>HOLD</span></button>' +
          '<button type="button" class="aqa-db-ctl drop" id="dbDrop" aria-label="Hard Drop"><b>⤓</b><span>DROP</span></button>' +
        '</div>' +
        '<div class="aqa-db-ticker"><div class="aqa-db-ticker-in" id="dbTicker"></div></div>' +
      '</div>';

    var board = mount.querySelector('#dbBoard');
    var ctx = board.getContext('2d');
    var holdCv = mount.querySelector('#dbHoldCv');
    var nwCv = mount.querySelector('#dbNwCv');
    var nextCvs = Array.prototype.slice.call(mount.querySelectorAll('.db-next-cv'));
    var nextNames = Array.prototype.slice.call(mount.querySelectorAll('.db-next-name'));
    var overlayEl = mount.querySelector('#dbOverlay');
    var cardEl = mount.querySelector('#dbCard');
    var dangerTag = mount.querySelector('#dbDangerTag');

    var elDebt = mount.querySelector('#dbDebt');
    var elPaid = mount.querySelector('#dbPaid');
    var elApr = mount.querySelector('#dbApr');
    var elCred = mount.querySelector('#dbCred');
    var elMkt = mount.querySelector('#dbMkt');
    var elMktSub = mount.querySelector('#dbMktSub');
    var elLines = mount.querySelector('#dbLines');
    var elLoans = mount.querySelector('#dbLoans');
    var elNwVal = mount.querySelector('#dbNwVal');
    var elBest = mount.querySelector('#dbBest');
    var elHoldName = mount.querySelector('#dbHoldName');
    var btnPause = mount.querySelector('#dbPauseBtn');
    var btnRestartTop = mount.querySelector('#dbRestartTopBtn');

    // Populate ticker
    var tickerItems = [
      '<b>DEBTRIS</b>', 'SPX <span class="up">+0.84%</span>', 'QQQ <span class="up">+1.21%</span>',
      'VIX <span class="dn">18.4 ▲</span>', 'APR <span class="dn">24.99% ▲</span>',
      'CREDIT SCORE <span class="up">+14</span>', 'THETA DECAY <span class="dn">-$142/day</span>',
      'REFI WINDOW <span class="up">OPEN</span>', 'PAY OFF THE PRINCIPAL', 'CLEAR 4 LINES = TETRIS PAYOFF'
    ];
    var tHtml = tickerItems.join(' &nbsp;·&nbsp; ') + ' &nbsp;·&nbsp; ';
    mount.querySelector('#dbTicker').innerHTML = tHtml + tHtml;

    var grid = [], queue = [], bag = [], cur = null, holdKey = null, canHold = true;
    var state = 'ready'; // ready | playing | paused | gameover
    var debt = 100000, loanSize = 100000, paid = 0, lines = 0, level = 1, combo = -1, b2b = 0, loansCleared = 0;
    var credit = 640, market = MARKETS[1], marketTimer = 14, histTimer = 0, history = [-100000];
    var dropAcc = 0, lockTimer = 0, lockResets = 0, clearRows = [], clearTimer = 0;
    var softHeld = false, particles = [], callouts = [], dropBeams = [], shake = 0, hitStopT = 0, maxCombo = 0;
    var dasDir = 0, dasTimer = 0, arrTimer = 0;
    var DAS_DELAY = 0.135, ARR_RATE = 0.032;
    var cell = 24, bw = 240, bh = 480, dpr = 1;
    var destroyed = false, rafId = 0, lastTs = 0;
    var SAVE_KEY = 'aq_debtris_campaign_v1', saveTimer = 0;
    function autosave(force) {
      try {
        if (state === 'gameover') { localStorage.removeItem(SAVE_KEY); return; }
        if (state !== 'playing' && state !== 'paused') return;
        var now = Date.now();
        if (!force && now - saveTimer < 700) return;
        saveTimer = now;
        localStorage.setItem(SAVE_KEY, JSON.stringify({ grid: grid, queue: queue, bag: bag, cur: cur, holdKey: holdKey, canHold: canHold, debt: debt, loanSize: loanSize, paid: paid, lines: lines, level: level, combo: combo, b2b: b2b, loansCleared: loansCleared, credit: credit, marketIdx: MARKETS.indexOf(market), marketTimer: marketTimer, history: history, maxCombo: maxCombo, savedAt: now }));
      } catch (_) {}
    }
    function loadSave() {
      try { var d = JSON.parse(localStorage.getItem(SAVE_KEY) || 'null'); return (d && d.grid && d.grid.length === H) ? d : null; } catch (_) { return null; }
    }
    function restoreSave(d) {
      grid = d.grid; queue = d.queue || []; bag = d.bag || []; cur = d.cur || null; holdKey = d.holdKey || null; canHold = d.canHold !== false;
      debt = Number(d.debt) || 100000; loanSize = Number(d.loanSize) || 100000; paid = Number(d.paid) || 0; lines = Number(d.lines) || 0;
      level = Number(d.level) || 1; combo = Number(d.combo); if (isNaN(combo)) combo = -1; b2b = Number(d.b2b) || 0;
      loansCleared = Number(d.loansCleared) || 0; credit = Number(d.credit) || 640;
      market = MARKETS[Math.max(0, Math.min(MARKETS.length - 1, Number(d.marketIdx) || 1))]; marketTimer = Number(d.marketTimer) || 14;
      history = Array.isArray(d.history) && d.history.length ? d.history : [-debt]; maxCombo = Number(d.maxCombo) || 0;
      clearRows = []; clearTimer = 0; particles = []; callouts = []; shake = 0; softHeld = false;
      state = 'playing'; btnPause.textContent = 'Pause'; overlayEl.classList.remove('on');
      while (queue.length < 5) queue.push(nextKey());
      if (!cur) spawnNext(); else { drawPreviews(); }
      updateHud(); drawSpark();
    }
    var holdTimers = [];

    function emptyGrid() {
      var g = [];
      for (var y = 0; y < H; y++) {
        var row = [];
        for (var x = 0; x < COLS; x++) row.push(null);
        g.push(row);
      }
      return g;
    }

    function newBag() {
      bag = KEYS.slice();
      for (var i = bag.length - 1; i > 0; i--) {
        var j = Math.floor(Math.random() * (i + 1));
        var tmp = bag[i]; bag[i] = bag[j]; bag[j] = tmp;
      }
    }
    function nextKey() { if (!bag.length) newBag(); return bag.pop(); }
    function cellsOf(p) { return p.cells.map(function (c) { return [p.x + c[0], p.y + c[1]]; }); }

    function collides(cells) {
      for (var i = 0; i < cells.length; i++) {
        var x = cells[i][0], y = cells[i][1];
        if (x < 0 || x >= COLS || y >= H) return true;
        if (y >= 0 && grid[y][x]) return true;
      }
      return false;
    }

    function spawn(key) {
      var def = PIECES[key];
      cur = {
        key: key,
        cells: def.cells.map(function (c) { return [c[0], c[1]]; }),
        size: def.size,
        x: Math.floor((COLS - def.size) / 2),
        y: BUFFER - 2
      };
      lockTimer = 0;
      lockResets = 0;
      dropAcc = 0;
      if (collides(cellsOf(cur))) {
        endGame();
      }
    }

    function spawnNext() {
      var k = queue.shift();
      while (queue.length < 5) queue.push(nextKey());
      spawn(k);
      drawPreviews();
    }

    function aprNum() { return (4.9 + level * 1.7) * market.aprMod; }
    function speedMs() { return SPEEDS[Math.min(level - 1, SPEEDS.length - 1)]; }

    function stackHeight() {
      for (var y = BUFFER; y < H; y++) {
        for (var x = 0; x < COLS; x++) if (grid[y][x]) return H - y;
      }
      return 0;
    }

    function grounded() {
      if (!cur) return false;
      return collides(cellsOf({ key: cur.key, cells: cur.cells, size: cur.size, x: cur.x, y: cur.y + 1 }));
    }

    function ghostY() {
      if (!cur) return 0;
      var y = cur.y;
      while (!collides(cellsOf({ key: cur.key, cells: cur.cells, size: cur.size, x: cur.x, y: y + 1 }))) y++;
      return y;
    }

    function tryMove(dx, dy) {
      if (state !== 'playing' || !cur || clearRows.length) return false;
      var t = { key: cur.key, cells: cur.cells, size: cur.size, x: cur.x + dx, y: cur.y + dy };
      if (!collides(cellsOf(t))) {
        cur.x = t.x; cur.y = t.y;
        if (dx !== 0) {
          sfx.move();
          if (grounded() && lockResets < 15) { lockTimer = 0; lockResets++; }
        }
        return true;
      }
      return false;
    }

    function rotate(dir) {
      if (state !== 'playing' || !cur || clearRows.length) return false;
      if (cur.key === 'O') return true;
      var s = cur.size - 1;
      var rc = cur.cells.map(function (c) {
        return dir > 0 ? [s - c[1], c[0]] : [c[1], s - c[0]];
      });
      var kicks = [[0,0],[-1,0],[1,0],[-2,0],[2,0],[0,-1],[-1,-1],[1,-1],[0,1]];
      for (var i = 0; i < kicks.length; i++) {
        var kx = kicks[i][0], ky = kicks[i][1];
        var t = { key: cur.key, cells: rc, size: cur.size, x: cur.x + kx, y: cur.y + ky };
        if (!collides(cellsOf(t))) {
          cur.cells = rc; cur.x = t.x; cur.y = t.y;
          sfx.rot();
          if (grounded() && lockResets < 15) { lockTimer = 0; lockResets++; }
          return true;
        }
      }
      return false;
    }

    function hardDrop() {
      if (state !== 'playing' || !cur || clearRows.length) return;
      var startY = cur.y;
      var gy = ghostY();
      var dist = Math.max(0, gy - startY);
      var def = PIECES[cur.key];
      if (dist > 0) {
        var minX = COLS, maxX = 0;
        for (var i = 0; i < cur.cells.length; i++) {
          var cx = cur.x + cur.cells[i][0];
          if (cx < minX) minX = cx;
          if (cx > maxX) maxX = cx;
        }
        dropBeams.push({
          x: minX * cell,
          w: (maxX - minX + 1) * cell,
          y1: Math.max(0, (startY - BUFFER) * cell),
          y2: Math.max(cell, (gy - BUFFER + 2) * cell),
          color: def.color,
          life: 0.22,
          maxLife: 0.22
        });
        for (var di = 0; di < 10; di++) {
          particles.push({
            x: (minX + Math.random() * (maxX - minX + 1)) * cell,
            y: Math.max(0, (gy - BUFFER + 1.5) * cell),
            vx: (Math.random() - 0.5) * 140,
            vy: -30 - Math.random() * 80,
            size: 2.5 + Math.random() * 2.5,
            color: def.hi,
            life: 0.35 + Math.random() * 0.2,
            maxLife: 0.55
          });
        }
        var bonus = dist * 25;
        payDebt(bonus, false);
      }
      cur.y = gy;
      sfx.drop();
      shake = Math.max(shake, 5.5);
      lockPiece();
    }

    function holdPiece() {
      if (state !== 'playing' || !cur || !canHold || clearRows.length) return;
      var k = cur.key;
      canHold = false;
      sfx.hold();
      if (holdKey) {
        var prev = holdKey;
        holdKey = k;
        spawn(prev);
      } else {
        holdKey = k;
        spawnNext();
      }
      drawPreviews();
    }

    function addCallout(text, color, yNorm) {
      callouts.push({
        text: text,
        color: color || '#f5c65c',
        x: bw * 0.5,
        y: bh * (yNorm || 0.42),
        vy: -38,
        life: 1.25,
        maxLife: 1.25
      });
    }

    function burstRow(rowIdx, color) {
      var py = (rowIdx - BUFFER + 0.5) * cell;
      for (var i = 0; i < 18; i++) {
        particles.push({
          x: Math.random() * bw,
          y: py + (Math.random() - 0.5) * cell,
          vx: (Math.random() - 0.5) * 180,
          vy: -40 - Math.random() * 140,
          size: 2.5 + Math.random() * 3.5,
          color: color || '#f0b93a',
          life: 0.55 + Math.random() * 0.35,
          maxLife: 0.9
        });
      }
    }

    function payDebt(amount, showFx) {
      if (amount <= 0) return;
      paid += amount;
      debt -= amount;
      if (paid > bestPaid) {
        bestPaid = Math.round(paid);
        try { localStorage.setItem('aq_debtris_best', String(bestPaid)); } catch (_) {}
      }
      if (Store && Store.recordGameScore) {
        Store.recordGameScore('debtris', Math.round(paid), { stage: level, streak: maxCombo });
      }
      if (debt <= 0) {
        loansCleared++;
        var overflow = -debt;
        loanSize = Math.round(loanSize * 1.35 / 5000) * 5000;
        debt = Math.max(25000, loanSize - overflow);
        credit = Math.min(850, credit + 28);
        sfx.payoff();
        addCallout(loansCleared >= CAMPAIGN_LOANS ? 'CAMPAIGN COMPLETE — DEBT FREE!' : ('LOAN #' + loansCleared + ' OF ' + CAMPAIGN_LOANS + ' PAID OFF!'), '#4ade80', 0.30);
        if (Store && Store.award) Store.award(35, 50, { streak: true });
      } else if (showFx) {
        addCallout('-' + fmt(amount), '#4ade80', 0.45);
      }
    }

    function lockPiece() {
      if (!cur) return;
      var cs = cellsOf(cur);
      var allAbove = true;
      for (var i = 0; i < cs.length; i++) {
        var x = cs[i][0], y = cs[i][1];
        if (y >= BUFFER) allAbove = false;
        if (y >= 0 && y < H && x >= 0 && x < COLS) grid[y][x] = cur.key;
      }
      cur = null;
      canHold = true;
      if (allAbove) { endGame(); return; }

      var full = [];
      for (var r = 0; r < H; r++) {
        var filled = true;
        for (var c = 0; c < COLS; c++) if (!grid[r][c]) { filled = false; break; }
        if (filled) full.push(r);
      }

      if (full.length) {
        clearRows = full;
        clearTimer = 0.22;
        sfx.clear(full.length);
        if (combo >= 1 && SFX && SFX.playCombo) SFX.playCombo(Math.min(8, combo + 1));
        if (combo + 1 > maxCombo) maxCombo = combo + 1;
        if (full.length >= 4) { hitStopT = 0.045; shake = Math.max(shake, 9); }
        else if (full.length >= 2) { shake = Math.max(shake, 5.5); }
        for (var k = 0; k < full.length; k++) burstRow(full[k], full.length >= 4 ? '#f5c65c' : '#38bdf8');
        shake = Math.max(shake, full.length >= 4 ? 9 : 5);
      } else {
        combo = -1;
        sfx.lock();
        spawnNext();
      }
      updateHud();
    }

    function finishClear() {
      var n = clearRows.length;
      for (var i = 0; i < n; i++) {
        grid.splice(clearRows[i], 1);
        var blank = [];
        for (var c = 0; c < COLS; c++) blank.push(null);
        grid.unshift(blank);
      }
      clearRows = [];

      lines += n;
      combo++;
      var newLvl = Math.floor(lines / 15) + 1;
      if (newLvl > level) {
        level = newLvl;
        addCallout('LEVEL ' + level + ' · APR UP', '#f5c65c', 0.24);
      }
      var mult = market.mult * (1 + (level - 1) * 0.14) * (1 + Math.max(0, combo) * 0.15);
      if (n === 4) { b2b++; if (b2b > 1) mult *= 1.35; } else b2b = 0;
      var amount = Math.round(PAYOFF[n] * mult);
      payDebt(amount, true);
      if (n === 4) addCallout('DEBTRIS! -' + fmt(amount), '#f5c65c', 0.36);
      else if (n === 3) addCallout('TRIPLE PAYDOWN!', '#38bdf8', 0.36);
      else if (combo >= 2) addCallout((combo + 1) + 'x COMBO!', '#4ade80', 0.36);

      credit = Math.min(850, credit + n * 4 + (n === 4 ? 10 : 0));
      if (Store && Store.award && n >= 2) Store.award(n * 3, n * 6, { streak: true });
      spawnNext();
      updateHud();
    }

    function pickMarket() {
      var next = MARKETS[Math.floor(Math.random() * MARKETS.length)];
      if (next === market) next = MARKETS[(MARKETS.indexOf(market) + 1) % MARKETS.length];
      market = next;
      addCallout('MARKET: ' + market.name, market.cls === 'up' ? '#4ade80' : market.cls === 'dn' ? '#fb7185' : '#38bdf8', 0.20);
      updateHud();
    }

    function startGame() {
      try { localStorage.removeItem(SAVE_KEY); } catch (_) {}
      grid = emptyGrid();
      bag = [];
      queue = [];
      while (queue.length < 5) queue.push(nextKey());
      holdKey = null;
      canHold = true;
      loanSize = 100000;
      debt = loanSize;
      paid = 0;
      lines = 0;
      level = 1;
      combo = -1;
      b2b = 0;
      loansCleared = 0;
      credit = 640;
      market = MARKETS[1];
      marketTimer = 15;
      histTimer = 0;
      history = [-debt];
      clearRows = [];
      clearTimer = 0;
      particles = [];
      callouts = [];
      shake = 0;
      softHeld = false;
      state = 'playing';
      btnPause.textContent = 'Pause';
      overlayEl.classList.remove('on');
      spawnNext();
      updateHud();
      drawPreviews();
      drawSpark();
    }

    function togglePause() {
      if (state === 'playing') {
        state = 'paused';
        btnPause.textContent = 'Resume';
        cardEl.innerHTML =
          '<div class="aqa-db-logo">PAUSED</div>' +
          '<p class="aqa-db-sub">Interest is frozen while paused.</p>' +
          '<button type="button" class="aqa-db-bigbtn" id="dbResumeBtn">RESUME</button>' +
          '<button type="button" class="aqa-db-ghostbtn" id="dbOverRestart">RESTART RUN</button>';
        overlayEl.classList.add('on');
        cardEl.querySelector('#dbResumeBtn').onclick = togglePause;
        cardEl.querySelector('#dbOverRestart').onclick = startGame;
      } else if (state === 'paused') {
        state = 'playing';
        btnPause.textContent = 'Pause';
        overlayEl.classList.remove('on');
        lastTs = 0;
      }
    }

    function endGame() {
      state = 'gameover';
      autosave(true);
      sfx.over();
      var rewardCoins = Math.min(40, Math.floor(paid / 5000));
      if (rewardCoins > 0 && Store && Store.award) Store.award(rewardCoins, rewardCoins * 2, { streak: true });
      cardEl.innerHTML =
        '<div class="aqa-db-logo red">DEFAULTED</div>' +
        '<p class="aqa-db-sub">Debt stacked past the ceiling. Ready to refinance?</p>' +
        '<div class="aqa-db-endgrid">' +
          '<div><span>PAID OFF</span><b class="up">' + fmt(paid) + '</b></div>' +
          '<div><span>BEST PAID</span><b class="gold">' + fmt(bestPaid) + '</b></div>' +
          '<div><span>LINES</span><b>' + lines + '</b></div>' +
          '<div><span>CREDIT</span><b class="gold">' + Math.round(credit) + '</b></div>' +
        '</div>' +
        '<button type="button" class="aqa-db-bigbtn" id="dbPlayAgain">PLAY AGAIN</button>';
      overlayEl.classList.add('on');
      cardEl.querySelector('#dbPlayAgain').onclick = startGame;
      updateHud();
    }

    function showReady() {
      state = 'ready';
      var savedRun = loadSave();
      cardEl.innerHTML =
        '<div class="aqa-db-logo">DEB<span class="red">TRIS</span></div>' +
        '<p class="aqa-db-tag">Joe vs AKI vs Joey vs Jen — clear lines, pay off 12 loans. ULTRA assistant keeps score. Auto-saved.</p>' +
        '<p class="aqa-db-sub"><b>Desktop:</b> ←/→ Move · ↑ Rotate · ↓ Soft · Space Drop · C Hold<br><b>Phone:</b> Tap buttons below or swipe/tap the board</p>' +
        (savedRun ? '<button type="button" class="aqa-db-bigbtn" id="dbContinueBtn">CONTINUE · LOAN #' + ((savedRun.loansCleared || 0) + 1) + ' · ' + fmt(savedRun.paid || 0) + ' PAID</button>' : '') +
        '<button type="button" class="aqa-db-bigbtn" id="dbStartBtn">' + (savedRun ? 'NEW CAMPAIGN' : 'START PAYDOWN') + '</button>';
      overlayEl.classList.add('on');
      cardEl.querySelector('#dbStartBtn').onclick = startGame;
      var contBtn = cardEl.querySelector('#dbContinueBtn');
      if (contBtn) contBtn.onclick = function () { restoreSave(savedRun); };
    }

    function updateHud() {
      elDebt.textContent = fmt(debt);
      elPaid.textContent = fmt(paid);
      elApr.textContent = aprNum().toFixed(1) + '% · L' + level;
      elCred.textContent = String(Math.round(credit));
      elMkt.textContent = market.name;
      elMkt.className = 'aqa-db-mkt ' + market.cls;
      elMktSub.textContent = market.desc;
      elLines.textContent = String(lines);
      elLoans.textContent = 'Loan #' + Math.min(CAMPAIGN_LOANS, loansCleared + 1) + '/' + CAMPAIGN_LOANS;
      elNwVal.textContent = fmtSigned(paid - debt);
      elBest.textContent = fmt(bestPaid);
      var h = stackHeight();
      var danger = state === 'playing' && h >= 14;
      board.classList.toggle('danger', danger);
      dangerTag.classList.toggle('on', danger);
      var rivalBase = paid + lines * 350 + loansCleared * 4000;
      var setChar = function (id, name, val) { var el = mount.querySelector(id); if (el) el.textContent = name + ' ' + fmt(val); };
      setChar('#dbCharJoe', 'Joe', paid);
      setChar('#dbCharAki', 'AKI', rivalBase * 0.92);
      setChar('#dbCharJoey', 'Joey', rivalBase * 0.78);
      setChar('#dbCharJen', 'Jen', rivalBase * 1.04);
      autosave(false);
    }

    function drawMiniPiece(cv, key) {
      var c = cv.getContext('2d');
      var w = cv.width, h = cv.height;
      c.clearRect(0, 0, w, h);
      if (!key || !PIECES[key]) return;
      var def = PIECES[key];
      var xs = def.cells.map(function (p) { return p[0]; });
      var ys = def.cells.map(function (p) { return p[1]; });
      var minX = Math.min.apply(null, xs), maxX = Math.max.apply(null, xs);
      var minY = Math.min.apply(null, ys), maxY = Math.max.apply(null, ys);
      var pw = maxX - minX + 1, ph = maxY - minY + 1;
      var sz = Math.min(Math.floor((w - 10) / pw), Math.floor((h - 8) / ph), 16);
      var ox = Math.floor((w - pw * sz) / 2);
      var oy = Math.floor((h - ph * sz) / 2);
      for (var i = 0; i < def.cells.length; i++) {
        var bx = ox + (def.cells[i][0] - minX) * sz;
        var by = oy + (def.cells[i][1] - minY) * sz;
        drawBlock(c, bx, by, sz, def, 1);
      }
    }

    function drawPreviews() {
      drawMiniPiece(holdCv, holdKey);
      elHoldName.textContent = holdKey ? PIECES[holdKey].name : '—';
      for (var i = 0; i < nextCvs.length; i++) {
        var k = queue[i];
        drawMiniPiece(nextCvs[i], k);
        nextNames[i].textContent = k ? PIECES[k].name : '';
      }
    }

    function drawSpark() {
      var c = nwCv.getContext('2d');
      var w = nwCv.width, h = nwCv.height;
      c.clearRect(0, 0, w, h);
      if (history.length < 2) return;
      var lo = Math.min.apply(null, history.concat([0]));
      var hi = Math.max.apply(null, history.concat([0]));
      var span = (hi - lo) || 1;
      c.beginPath();
      for (var i = 0; i < history.length; i++) {
        var x = 2 + (i / (history.length - 1)) * (w - 4);
        var y = h - 3 - ((history[i] - lo) / span) * (h - 6);
        if (i === 0) c.moveTo(x, y); else c.lineTo(x, y);
      }
      c.strokeStyle = history[history.length - 1] >= history[0] ? '#4ade80' : '#fb7185';
      c.lineWidth = 1.8;
      c.stroke();
    }

    function drawBlock(c, x, y, sz, def, alpha) {
      c.save();
      c.globalAlpha = alpha;
      var r = Math.max(2, Math.floor(sz * 0.16));
      var pad = 1;
      var bx = x + pad, by = y + pad, bs = sz - pad * 2;
      c.fillStyle = def.color;
      c.beginPath();
      c.roundRect(bx, by, bs, bs, r);
      c.fill();
      // Top bevel highlight
      c.fillStyle = def.hi;
      c.globalAlpha = alpha * 0.42;
      c.fillRect(bx + 2, by + 2, bs - 4, Math.max(2, Math.floor(bs * 0.22)));
      // Bottom shade
      c.fillStyle = def.lo;
      c.globalAlpha = alpha * 0.52;
      c.fillRect(bx + 2, by + bs - Math.max(2, Math.floor(bs * 0.22)) - 1, bs - 4, Math.max(2, Math.floor(bs * 0.22)));
      // Subtle crisp rim
      c.globalAlpha = alpha * 0.35;
      c.strokeStyle = '#ffffff';
      c.lineWidth = 1;
      c.strokeRect(bx + 0.5, by + 0.5, bs - 1, bs - 1);
      c.restore();
    }

    function resize() {
      var wrap = mount.querySelector('#dbBoardWrap');
      if (!wrap) return;
      var isPhone = window.innerWidth <= 640;
      var maxH = isPhone ? Math.min(window.innerHeight * 0.44, 380) : Math.min(window.innerHeight * 0.56, 510);
      var mountW = mount.clientWidth || window.innerWidth; var maxW = isPhone ? Math.min(mountW - 148, 205) : Math.min(mountW - 216, 255);
      cell = Math.max(13, Math.min(Math.floor(maxH / ROWS), Math.floor(maxW / COLS), 25));
      bw = cell * COLS;
      bh = cell * ROWS;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      board.width = Math.round(bw * dpr);
      board.height = Math.round(bh * dpr);
      board.style.width = bw + 'px';
      board.style.height = bh + 'px';
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    function step(dt) {
      if (hitStopT > 0) {
        hitStopT = Math.max(0, hitStopT - dt);
        if (shake > 0) shake = Math.max(0, shake - dt * 22);
        return;
      }
      if (shake > 0) shake = Math.max(0, shake - dt * 28);
      for (var bi = dropBeams.length - 1; bi >= 0; bi--) {
        dropBeams[bi].life -= dt;
        if (dropBeams[bi].life <= 0) dropBeams.splice(bi, 1);
      }
      if (state === 'playing' && dasDir !== 0 && !clearRows.length) {
        dasTimer += dt;
        if (dasTimer >= DAS_DELAY) {
          arrTimer += dt;
          while (arrTimer >= ARR_RATE) {
            arrTimer -= ARR_RATE;
            tryMove(dasDir, 0);
          }
        }
      }
      for (var i = particles.length - 1; i >= 0; i--) {
        var p = particles[i];
        p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 320 * dt;
        p.life -= dt;
        if (p.life <= 0) particles.splice(i, 1);
      }
      for (var j = callouts.length - 1; j >= 0; j--) {
        var co = callouts[j];
        co.y += co.vy * dt; co.life -= dt;
        if (co.life <= 0) callouts.splice(j, 1);
      }

      if (state !== 'playing') return;

      // Compounding interest tick
      var interestPerSec = debt * (aprNum() / 100) * 0.0085;
      debt += interestPerSec * dt;

      marketTimer -= dt;
      if (marketTimer <= 0) {
        marketTimer = 14 + Math.random() * 6;
        pickMarket();
      }
      histTimer += dt;
      if (histTimer >= 1.2) {
        histTimer = 0;
        history.push(paid - debt);
        if (history.length > 36) history.shift();
        drawSpark();
        updateHud();
      }

      if (clearRows.length) {
        clearTimer -= dt;
        if (clearTimer <= 0) finishClear();
        return;
      }

      if (!cur) return;
      var spd = softHeld ? Math.min(45, speedMs()) : speedMs();
      dropAcc += dt * 1000;
      if (dropAcc >= spd) {
        dropAcc = 0;
        if (tryMove(0, 1)) {
          if (softHeld) payDebt(15, false);
        }
      }
      if (grounded()) {
        lockTimer += dt * 1000;
        if (lockTimer >= 500) lockPiece();
      } else {
        lockTimer = 0;
      }
    }

    function draw() {
      ctx.save();
      if (shake > 0.2) {
        ctx.translate((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake);
      }
      // Deep trading-floor board backdrop
      var bg = ctx.createLinearGradient(0, 0, 0, bh);
      bg.addColorStop(0, '#070e20');
      bg.addColorStop(1, '#040812');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, bw, bh);

      // Subtle grid
      ctx.strokeStyle = 'rgba(240, 185, 58, 0.065)';
      ctx.lineWidth = 1;
      for (var x = 1; x < COLS; x++) {
        ctx.beginPath(); ctx.moveTo(x * cell + 0.5, 0); ctx.lineTo(x * cell + 0.5, bh); ctx.stroke();
      }
      for (var y = 1; y < ROWS; y++) {
        ctx.beginPath(); ctx.moveTo(0, y * cell + 0.5); ctx.lineTo(bw, y * cell + 0.5); ctx.stroke();
      }

      // Danger line at row 4
      ctx.strokeStyle = 'rgba(251, 113, 133, 0.16)';
      ctx.setLineDash([4, 4]);
      ctx.beginPath(); ctx.moveTo(0, 4 * cell + 0.5); ctx.lineTo(bw, 4 * cell + 0.5); ctx.stroke();
      ctx.setLineDash([]);

      // Locked grid blocks
      for (var r = BUFFER; r < H; r++) {
        var clearing = clearRows.indexOf(r) >= 0;
        for (var c = 0; c < COLS; c++) {
          var k = grid[r][c];
          if (!k) continue;
          if (clearing) {
            ctx.fillStyle = '#fef08a';
            ctx.fillRect(c * cell + 1, (r - BUFFER) * cell + 1, cell - 2, cell - 2);
          } else {
            drawBlock(ctx, c * cell, (r - BUFFER) * cell, cell, PIECES[k], 1);
          }
        }
      }

      // Hard-drop vertical light beams
      for (var dbi = 0; dbi < dropBeams.length; dbi++) {
        var bm = dropBeams[dbi];
        var ba = Math.max(0, bm.life / bm.maxLife);
        var grad = ctx.createLinearGradient(0, bm.y1, 0, bm.y2);
        grad.addColorStop(0, 'rgba(255,255,255,0)');
        grad.addColorStop(0.55, bm.color);
        grad.addColorStop(1, '#fef08a');
        ctx.save();
        ctx.globalAlpha = ba * 0.42;
        ctx.fillStyle = grad;
        ctx.fillRect(bm.x + 2, bm.y1, bm.w - 4, Math.max(8, bm.y2 - bm.y1));
        ctx.restore();
      }

      // Ghost & active piece
      if (cur && !clearRows.length) {
        var def = PIECES[cur.key];
        var gy = ghostY();
        for (var i = 0; i < cur.cells.length; i++) {
          var gx = cur.x + cur.cells[i][0];
          var ry = gy + cur.cells[i][1] - BUFFER;
          if (ry >= 0) {
            ctx.save();
            ctx.strokeStyle = def.color;
            ctx.globalAlpha = 0.42;
            ctx.lineWidth = 1.5;
            ctx.strokeRect(gx * cell + 2, ry * cell + 2, cell - 4, cell - 4);
            ctx.restore();
          }
        }
        for (var j = 0; j < cur.cells.length; j++) {
          var ax = cur.x + cur.cells[j][0];
          var ay = cur.y + cur.cells[j][1] - BUFFER;
          if (ay >= 0) drawBlock(ctx, ax * cell, ay * cell, cell, def, 1);
        }
      }

      // Particles
      for (var pi = 0; pi < particles.length; pi++) {
        var pt = particles[pi];
        ctx.save();
        ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
        ctx.fillStyle = pt.color;
        ctx.fillRect(pt.x - pt.size / 2, pt.y - pt.size / 2, pt.size, pt.size);
        ctx.restore();
      }

      // Floating callouts
      for (var ci = 0; ci < callouts.length; ci++) {
        var co = callouts[ci];
        ctx.save();
        ctx.globalAlpha = Math.min(1, co.life / (co.maxLife * 0.55));
        ctx.font = '800 13px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillStyle = '#050a18';
        ctx.fillText(co.text, co.x + 1, co.y + 1);
        ctx.fillStyle = co.color;
        ctx.fillText(co.text, co.x, co.y);
        ctx.restore();
      }

      ctx.restore();
    }

    function frame(ts) {
      if (destroyed) return;
      if (document.hidden) { lastTs = ts; rafId = requestAnimationFrame(frame); return; }
      var dt = lastTs ? Math.min((ts - lastTs) / 1000, 0.05) : 0.016;
      lastTs = ts;
      step(dt);
      draw();
      rafId = requestAnimationFrame(frame);
    }

    function onKeyDown(e) {
      if (destroyed) return;
      var k = e.key;
      if (k === 'ArrowLeft' || k === 'ArrowRight' || k === 'ArrowDown' || k === 'ArrowUp' || k === ' ') {
        if (state === 'playing' || state === 'paused') e.preventDefault();
      }
      if (k === 'p' || k === 'P' || k === 'Escape') {
        if (state === 'playing' || state === 'paused') { e.preventDefault(); togglePause(); }
        return;
      }
      if (state === 'ready' && (k === 'Enter' || k === ' ')) { e.preventDefault(); startGame(); return; }
      if (state !== 'playing') return;
      if (k === 'ArrowLeft' || k === 'a' || k === 'A') { if (dasDir !== -1) { dasDir = -1; dasTimer = 0; arrTimer = 0; tryMove(-1, 0); } }
      else if (k === 'ArrowRight' || k === 'd' || k === 'D') { if (dasDir !== 1) { dasDir = 1; dasTimer = 0; arrTimer = 0; tryMove(1, 0); } }
      else if (k === 'ArrowDown' || k === 's' || k === 'S') { softHeld = true; tryMove(0, 1); }
      else if (k === 'ArrowUp' || k === 'x' || k === 'X' || k === 'w' || k === 'W') rotate(1);
      else if (k === 'z' || k === 'Z') rotate(-1);
      else if (k === ' ') hardDrop();
      else if (k === 'c' || k === 'C' || k === 'Shift') holdPiece();
    }

    function onKeyUp(e) {
      if (e.key === 'ArrowDown' || e.key === 's' || e.key === 'S') softHeld = false;
      if ((e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') && dasDir === -1) { dasDir = 0; dasTimer = 0; arrTimer = 0; }
      if ((e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') && dasDir === 1) { dasDir = 0; dasTimer = 0; arrTimer = 0; }
    }

    function bindHoldButton(btn, fn, repeatMs) {
      var iv = null, to = null;
      function stop() {
        btn.classList.remove('held');
        if (to) { clearTimeout(to); to = null; }
        if (iv) { clearInterval(iv); iv = null; }
      }
      function start(e) {
        e.preventDefault();
        btn.classList.add('held');
        fn();
        if (repeatMs) {
          to = setTimeout(function () { iv = setInterval(fn, repeatMs); holdTimers.push(iv); }, 150);
          holdTimers.push(to);
        }
      }
      btn.addEventListener('pointerdown', start);
      btn.addEventListener('pointerup', stop);
      btn.addEventListener('pointercancel', stop);
      btn.addEventListener('pointerleave', stop);
    }

    bindHoldButton(mount.querySelector('#dbLeft'), function () { tryMove(-1, 0); }, 70);
    bindHoldButton(mount.querySelector('#dbRight'), function () { tryMove(1, 0); }, 70);
    bindHoldButton(mount.querySelector('#dbRot'), function () { rotate(1); }, 0);
    bindHoldButton(mount.querySelector('#dbHoldBtn'), function () { holdPiece(); }, 0);
    bindHoldButton(mount.querySelector('#dbDrop'), function () { hardDrop(); }, 0);

    var downBtn = mount.querySelector('#dbDown');
    downBtn.addEventListener('pointerdown', function (e) { e.preventDefault(); downBtn.classList.add('held'); softHeld = true; tryMove(0, 1); });
    ['pointerup', 'pointercancel', 'pointerleave'].forEach(function (ev) {
      downBtn.addEventListener(ev, function () { downBtn.classList.remove('held'); softHeld = false; });
    });

    // Touch gestures directly on board
    var gStart = null;
    board.addEventListener('pointerdown', function (e) {
      if (state !== 'playing') return;
      gStart = { x: e.clientX, y: e.clientY, lx: e.clientX, ly: e.clientY, t: performance.now(), moved: false };
    });
    board.addEventListener('pointermove', function (e) {
      if (!gStart || state !== 'playing') return;
      var dx = e.clientX - gStart.lx;
      var dy = e.clientY - gStart.ly;
      if (Math.abs(dx) >= cell * 0.9) {
        tryMove(dx > 0 ? 1 : -1, 0);
        gStart.lx = e.clientX;
        gStart.moved = true;
      }
      if (dy >= cell * 1.1) {
        tryMove(0, 1);
        gStart.ly = e.clientY;
        gStart.moved = true;
      }
    });
    board.addEventListener('pointerup', function (e) {
      if (!gStart) return;
      var dt = performance.now() - gStart.t;
      var totalY = e.clientY - gStart.y;
      var totalX = e.clientX - gStart.x;
      if (state === 'playing') {
        if (!gStart.moved && dt < 240 && Math.hypot(totalX, totalY) < 14) rotate(1);
        else if (totalY > 68 && Math.abs(totalY) > Math.abs(totalX) * 1.6 && dt < 260) hardDrop();
      }
      gStart = null;
    });
    board.addEventListener('pointercancel', function () { gStart = null; });

    btnPause.addEventListener('click', togglePause);
    btnRestartTop.addEventListener('click', startGame);

    board.__debtrisDebug = {
      getState: function () {
        return {
          state: state,
          debt: Math.round(debt),
          paid: Math.round(paid),
          lines: lines,
          level: level,
          credit: Math.round(credit),
          cur: cur ? { key: cur.key, x: cur.x, y: cur.y } : null,
          holdKey: holdKey,
          queueLen: queue.length
        };
      }
    };

    var onResize = function () { resize(); };
    window.addEventListener('resize', onResize);
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);

    grid = emptyGrid();
    resize();
    showReady();
    rafId = requestAnimationFrame(frame);

    return {
      destroy: function () {
        autosave(true);
        destroyed = true;
        cancelAnimationFrame(rafId);
        holdTimers.forEach(function (id) { clearTimeout(id); clearInterval(id); });
        window.removeEventListener('resize', onResize);
        window.removeEventListener('keydown', onKeyDown);
        window.removeEventListener('keyup', onKeyUp);
      }
    };
  };
})();
