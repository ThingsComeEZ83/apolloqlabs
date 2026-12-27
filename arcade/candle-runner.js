/* ApolloQLabs Games — Jupiter&#39;s Candlestick Runner (60 FPS Canvas 2D)
   Black & Gold 2.0 Endless Action Runner starring Jupiter & Joey */
(function () {
  'use strict';
  window.AQGamesModules = window.AQGamesModules || {};

  var LOGICAL_W = 960;
  var LOGICAL_H = 500;
  var GRAVITY = 2150;
  var JUMP_VEL = -760;
  var DOUBLE_JUMP_VEL = -690;
  var FAST_DROP_VEL = 1120;
  var PLAYER_X = 185;
  var PLAYER_R = 32;
  var BEST_KEY = 'aq.runner.best.v1';
  var REGIMES = [
    { minDist: 0,   name: 'Stage 1 · Bull Run',         color: '#4ade80', speedAdd: 0,   scoreMul: 1.0 },
    { minDist: 220, name: 'Stage 2 · Volatility Storm', color: '#f0b93a', speedAdd: 45,  scoreMul: 1.25 },
    { minDist: 520, name: 'Stage 3 · Breakout Surge',   color: '#38bdf8', speedAdd: 90,  scoreMul: 1.5 },
    { minDist: 880, name: 'Stage 4 · Gamma Hyperdrive', color: '#a78bfa', speedAdd: 135, scoreMul: 2.0 }
  ];

  var CHARS = {
    jupiter: {
      id: 'jupiter',
      name: 'Jupiter',
      title: 'Gold Jet-Aura Runner',
      img: 'arcade/assets/jupiter.webp',
      color: '#f0b93a',
      trail: '#fde68a',
      glow: 'rgba(240,185,58,0.55)'
    },
    aiultra: {
      id: 'aiultra',
      name: 'AI Ultra',
      title: 'Probability Bot Runner',
      img: 'data:image/svg+xml;utf8,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect width="100" height="100" fill="#0b1026"/><rect x="22" y="18" width="56" height="52" rx="16" fill="#f8fafc"/><rect x="30" y="34" width="40" height="14" rx="7" fill="#111827"/><rect x="36" y="39" width="28" height="4" rx="2" fill="#f5a623"/><path d="M50 74 L38 94 L50 88 L62 94 Z" fill="#f0b93a"/><circle cx="50" cy="12" r="4" fill="#a78bfa"/></svg>'),
      color: '#a78bfa',
      trail: '#ddd6fe',
      glow: 'rgba(167,139,250,0.55)'
    },
    joey: {
      id: 'joey',
      name: 'Joey',
      title: 'Proton-Pack Sprinter',
      img: 'arcade/assets/joey.webp',
      color: '#38bdf8',
      trail: '#bae6fd',
      glow: 'rgba(56,189,248,0.55)'
    }
  };

  function loadBest() {
    try {
      var raw = localStorage.getItem(BEST_KEY);
      if (raw) {
        var o = JSON.parse(raw);
        return { dist: Number(o.dist) || 0, score: Number(o.score) || 0 };
      }
    } catch (_) {}
    return { dist: 0, score: 0 };
  }
  function saveBest(b) {
    try { localStorage.setItem(BEST_KEY, JSON.stringify(b)); } catch (_) {}
  }

  function createRunnerSfx(SFX) {
    function play(k) {
      var s = window.AQGamesSFX || SFX;
      if (s && s.play) s.play(k);
    }
    return {
      jump:   function () { play('jump'); },
      djump:  function () { play('doubleJump'); },
      slide:  function () { play('slide'); },
      coin:   function (mult) { play(mult >= 3 ? 'combo' : 'coin'); },
      shield: function () { play('shield'); },
      breakS: function () { play('explosion'); },
      bank:   function () { play('win'); },
      hit:    function () { play('lose'); }
    };
  }

  window.AQGamesModules.candlerunner = function createCandleRunner(mount, helpers) {
    var Store = helpers.Store;
    var SFX = helpers.SFX;
    var assetUrl = helpers.assetUrl;
    var sound = createRunnerSfx(SFX);

    // Preload portraits & Clock Monster drone
    var imgs = {
      jupiter: new Image(),
      joey: new Image(),
      aiultra: new Image(),
      drone: new Image()
    };
    imgs.jupiter.decoding = 'async'; imgs.jupiter.src = assetUrl(CHARS.jupiter.img);
    imgs.joey.decoding = 'async'; imgs.joey.src = assetUrl(CHARS.joey.img);
    imgs.aiultra.decoding = 'async'; imgs.aiultra.src = CHARS.aiultra.img;
    imgs.drone.decoding = 'async'; imgs.drone.src = assetUrl('arcade/assets/card-clock-monster.webp');

    var best = loadBest();
    var state = {
      mode: 'title', // title | playing | gameover
      charId: 'jupiter',
      speed: 360,
      distance: 0,
      score: 0,
      coinsRun: 0,
      bankedCoins: 0,
      streak: 0,
      maxStreak: 0,
      mult: 1,
      regimeIdx: 0,
      nextCheckpoint: 250,
      shield: false,
      magnetT: 0,
      invulnT: 0,
      shakeT: 0,
      shakeAmt: 0,
      hitStopT: 0,
      bannerT: 0,
      bannerText: '',
      bannerColor: '#f0b93a',
      worldT: 0,
      bgScroll: 0,
      starsScroll: 0
    };

    var player = {
      x: PLAYER_X,
      y: 260,
      vy: 0,
      jumpsUsed: 0,
      onGround: false,
      coyoteT: 0,
      jumpBufT: 0,
      sliding: false,
      slideT: 0,
      squashX: 1,
      squashY: 1,
      tilt: 0
    };

    var platforms = [];
    var coins = [];
    var powerups = [];
    var lasers = [];
    var drones = [];
    var checkpoints = [];
    var particles = [];
    var rings = [];
    var floats = [];
    function showBanner(text, color) {
      state.bannerText = text;
      state.bannerColor = color || '#f5c65c';
      state.bannerT = 1.9;
    }

    // Pre-generate static parallax skyline & stars
    var stars = [];
    for (var si = 0; si < 55; si++) {
      stars.push({ x: (si * 137) % LOGICAL_W, y: 18 + ((si * 73) % 190), r: 1 + (si % 2) * 0.8, p: si * 0.7 });
    }
    var buildings = [];
    var bxCursor = 0;
    for (var bi = 0; bi < 24; bi++) {
      var bw = 42 + ((bi * 29) % 44);
      var bh = 85 + ((bi * 53) % 130);
      buildings.push({ x: bxCursor, w: bw, h: bh, gold: bi % 3 === 0 });
      bxCursor += bw + 10;
    }
    var skylineW = bxCursor;

    // Render layout
    mount.innerHTML =
      '<div class="aqa-cr-wrap">' +
        '<div class="aqa-cr-topbar">' +
          '<div class="aqa-cr-stats">' +
            '<div class="aqa-cr-stat dist"><span>Distance</span><b id="aqaCrDist">0m</b></div>' +
            '<div class="aqa-cr-stat score"><span>Score</span><b id="aqaCrScore">0</b></div>' +
            '<div class="aqa-cr-stat mult"><span>Multiplier</span><b id="aqaCrMult">×1</b></div>' +
            '<div class="aqa-cr-stat best"><span>Best</span><b id="aqaCrBest">' + best.dist + 'm</b></div>' +
            '<div class="aqa-cr-stat stage"><span>Regime</span><b id="aqaCrStage">Bull Run</b></div>' +
          '</div>' +
          '<div class="aqa-cr-badges">' +
            '<span class="aqa-cr-pill hidden" id="aqaCrShieldBadge">Hedge Shield Active</span>' +
            '<span class="aqa-cr-pill magnet hidden" id="aqaCrMagBadge">IV Magnet</span>' +
            '<button type="button" class="aqa-gbtn sm" id="aqaCrBankBtn" disabled>Bank Gains</button>' +
          '</div>' +
        '</div>' +
        '<div class="aqa-cr-stage">' +
          '<canvas class="aqa-cr-canvas" id="aqaCrCanvas" aria-label="Jupiter Candlestick Runner 60 FPS Action Canvas"></canvas>' +
          '<div class="aqa-cr-overlay" id="aqaCrOverlay"></div>' +
        '</div>' +
        '<div class="aqa-cr-controls">' +
          '<button type="button" class="aqa-cr-ctrl jump" id="aqaCrJumpBtn">JUMP / DOUBLE JUMP</button>' +
          '<button type="button" class="aqa-cr-ctrl slide" id="aqaCrSlideBtn">SLIDE / FAST-DROP</button>' +
        '</div>' +
      '</div>';

    var canvas = mount.querySelector('#aqaCrCanvas');
    var ctx = canvas.getContext('2d');
    var elDist = mount.querySelector('#aqaCrDist');
    var elScore = mount.querySelector('#aqaCrScore');
    var elMult = mount.querySelector('#aqaCrMult');
    var elBest = mount.querySelector('#aqaCrBest');
    var elStage = mount.querySelector('#aqaCrStage');
    var elShieldBadge = mount.querySelector('#aqaCrShieldBadge');
    var elMagBadge = mount.querySelector('#aqaCrMagBadge');
    var elBankBtn = mount.querySelector('#aqaCrBankBtn');
    var elOverlay = mount.querySelector('#aqaCrOverlay');
    var elJumpBtn = mount.querySelector('#aqaCrJumpBtn');
    var elSlideBtn = mount.querySelector('#aqaCrSlideBtn');

    function addFloat(x, y, text, color) {
      if (floats.length > 36) floats.shift();
      floats.push({ x: x, y: y, vy: -48, text: text, color: color || '#fde68a', t: 0, dur: 0.9 });
    }
    function addBurst(x, y, color, count, spd) {
      for (var i = 0; i < count; i++) {
        if (particles.length > 200) particles.shift();
        var a = Math.random() * Math.PI * 2;
        var sp = (spd || 130) * (0.35 + Math.random() * 0.85);
        particles.push({
          x: x, y: y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp,
          r: 2.2 + Math.random() * 3.2, color: color, t: 0, dur: 0.35 + Math.random() * 0.32
        });
      }
    }
    function addShake(amt, dur) {
      state.shakeAmt = Math.max(state.shakeAmt, amt);
      state.shakeT = Math.max(state.shakeT, dur);
    }

    function renderTitleOverlay() {
      elOverlay.classList.remove('hidden');
      elOverlay.innerHTML =
        '<div class="aqa-cr-modal">' +
          '<div class="aqa-cr-tag">60 FPS CANDLESTICK ACTION</div>' +
          '<h3>Jupiter&#39;s Candlestick Runner</h3>' +
          '<p>Leap across glowing market candles, double-jump Volatility Gaps, slide under Margin-Call Lasers, and bank profits at every 250m Support Checkpoint!</p>' +
          '<div class="aqa-cr-chars">' +
            '<button type="button" class="aqa-cr-char' + (state.charId === 'jupiter' ? ' active' : '') + '" data-char="jupiter">' +
              '<img src="' + assetUrl(CHARS.jupiter.img) + '" alt="Jupiter" decoding="async">' +
              '<b>Jupiter</b><small>Gold Jet-Aura</small>' +
            '</button>' +
            '<button type="button" class="aqa-cr-char' + (state.charId === 'joey' ? ' active' : '') + '" data-char="joey">' +
              '<img src="' + assetUrl(CHARS.joey.img) + '" alt="Joey" decoding="async">' +
              '<b>Joey</b><small>Proton-Pack</small>' +
            '</button>' +
            '<button type="button" class="aqa-cr-char' + (state.charId === 'aiultra' ? ' active' : '') + '" data-char="aiultra">' +
              '<img src="' + CHARS.aiultra.img + '" alt="AI Ultra" decoding="async">' +
              '<b>AI Ultra</b><small>Probability Bot</small>' +
            '</button>' +
          '</div>' +
          '<div class="aqa-cr-keys">Desktop: <b>Space / ↑</b> Jump & Double-Jump · <b>↓ / S</b> Slide / Drop · <b>R</b> Restart</div>' +
          '<button type="button" class="aqa-gbtn primary" id="aqaCrStartBtn">Launch Run</button>' +
        '</div>';

      elOverlay.querySelectorAll('[data-char]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          state.charId = btn.getAttribute('data-char');
          SFX.play('click');
          renderTitleOverlay();
        });
      });
      elOverlay.querySelector('#aqaCrStartBtn').addEventListener('click', function () { startRun(); });
    }

    function renderGameOverOverlay(reason) {
      elOverlay.classList.remove('hidden');
      var distInt = Math.floor(state.distance);
      var newRecord = false;
      if (distInt > best.dist) { best.dist = distInt; newRecord = true; }
      if (state.score > best.score) { best.score = state.score; newRecord = true; }
      if (newRecord) saveBest(best);
      elBest.textContent = best.dist + 'm';

      // Award partial run reward if they covered meaningful ground
      var runBonus = Math.min(40, Math.floor(distInt / 45));
      if (runBonus > 0) {
        Store.award(runBonus, Math.max(10, Math.floor(distInt / 20)), { streak: true });
      }

      elOverlay.innerHTML =
        '<div class="aqa-cr-modal">' +
          '<div class="aqa-cr-tag">' + (newRecord ? 'NEW PERSONAL BEST!' : 'RUN COMPLETE') + '</div>' +
          '<h3>' + reason + '</h3>' +
          '<div class="aqa-cr-overstats">' +
            '<span>Distance <b>' + distInt + 'm</b></span>' +
            '<span>Score <b>' + state.score + '</b></span>' +
            '<span>Coins Banked <b>+' + (state.bankedCoins + runBonus) + '</b></span>' +
          '</div>' +
          '<div class="aqa-cr-chars compact">' +
            '<button type="button" class="aqa-cr-char' + (state.charId === 'jupiter' ? ' active' : '') + '" data-char="jupiter">' +
              '<img src="' + assetUrl(CHARS.jupiter.img) + '" alt="Jupiter" decoding="async"><b>Jupiter</b>' +
            '</button>' +
            '<button type="button" class="aqa-cr-char' + (state.charId === 'joey' ? ' active' : '') + '" data-char="joey">' +
              '<img src="' + assetUrl(CHARS.joey.img) + '" alt="Joey" decoding="async"><b>Joey</b>' +
            '</button>' +
          '</div>' +
          '<button type="button" class="aqa-gbtn primary" id="aqaCrRetryBtn">Run Again (R)</button>' +
        '</div>';

      elOverlay.querySelectorAll('[data-char]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          state.charId = btn.getAttribute('data-char');
          SFX.play('click');
          if (Store && Store.recordGameScore) Store.recordGameScore('candlerunner', state.score, { stage: state.regimeIdx + 1, streak: state.maxStreak });
      renderGameOverOverlay(reason);
        });
      });
      elOverlay.querySelector('#aqaCrRetryBtn').addEventListener('click', function () { startRun(); });
    }

    function spawnSegment(startX, prevY, isFirst) {
      var w = isFirst ? 560 : (190 + Math.random() * 190);
      var gap = isFirst ? 0 : (72 + Math.random() * Math.min(95, 45 + state.distance * 0.08));
      var x = startX + gap;
      var y = isFirst ? 360 : Math.max(245, Math.min(415, prevY + (Math.random() - 0.5) * 105));
      var bullish = isFirst ? true : (Math.random() > 0.34);
      var plat = {
        x: x, y: y, w: w, h: LOGICAL_H - y + 40,
        bullish: bullish,
        wickTop: 14 + Math.random() * 24,
        wickX: x + w * (0.25 + Math.random() * 0.5)
      };
      platforms.push(plat);

      // Coins arc on platform
      var coinCount = isFirst ? 5 : (3 + Math.floor(Math.random() * 4));
      for (var c = 0; c < coinCount; c++) {
        var cx = x + 36 + (c / Math.max(1, coinCount - 1)) * (w - 72);
        var arcLift = Math.sin((c / Math.max(1, coinCount - 1)) * Math.PI) * 34;
        coins.push({ x: cx, y: y - 40 - arcLift, r: 10, collected: false, bob: Math.random() * 6 });
      }

      if (!isFirst) {
        // Power-up spawn probability
        var rPow = Math.random();
        if (rPow < 0.16 && !state.shield) {
          powerups.push({ kind: 'shield', x: x + w * 0.5, y: y - 74, r: 15, taken: false });
        } else if (rPow >= 0.16 && rPow < 0.30) {
          powerups.push({ kind: 'magnet', x: x + w * 0.5, y: y - 78, r: 15, taken: false });
        }

        // Margin-Call Laser Beam (duckable or double-jumpable!)
        if (w >= 230 && Math.random() < 0.42) {
          lasers.push({ x: x + w * 0.45, y: y - 46, w: 68, h: 12, hit: false });
        }

        // Swooping Clock Monster Drone
        if (state.distance > 40 && Math.random() < 0.32) {
          drones.push({
            x: x + w * 0.72, baseY: y - 105, y: y - 105, r: 21,
            phase: Math.random() * Math.PI * 2, speedX: 48, hit: false
          });
        }
      }
      return plat;
    }

    function startRun() {
      state.mode = 'playing';
      state.speed = 360;
      state.distance = 0;
      state.score = 0;
      state.coinsRun = 0;
      state.bankedCoins = 0;
      state.streak = 0;
      state.maxStreak = 0;
      state.mult = 1;
      state.regimeIdx = 0;
      player.jumpBufT = 0;
      state.nextCheckpoint = 250;
      state.shield = false;
      state.magnetT = 0;
      state.invulnT = 0;
      state.shakeT = 0;
      state.shakeAmt = 0;

      player.x = PLAYER_X;
      player.y = 320;
      player.vy = 0;
      player.jumpsUsed = 0;
      player.onGround = true;
      player.coyoteT = 0;
      player.sliding = false;
      player.slideT = 0;
      player.squashX = 1;
      player.squashY = 1;
      player.tilt = 0;

      platforms = [];
      coins = [];
      powerups = [];
      lasers = [];
      drones = [];
      checkpoints = [];
      particles = [];
      floats = [];

      var p = spawnSegment(0, 360, true);
      while (p.x + p.w < LOGICAL_W + 600) {
        p = spawnSegment(p.x + p.w, p.y, false);
      }

      elOverlay.classList.add('hidden');
      elBankBtn.disabled = true;
      sound.jump();
      addFloat(player.x, player.y - 44, CHARS[state.charId].name.toUpperCase() + ' GO!', CHARS[state.charId].color);
      syncHud();
    }

    function releaseJump() {
      if (state.mode === 'playing' && player.vy < -240) {
        player.vy *= 0.54;
      }
    }

    function executeJump(isDouble) {
      if (!isDouble) {
        player.vy = JUMP_VEL;
        player.onGround = false;
        player.coyoteT = 0;
        player.jumpBufT = 0;
        player.jumpsUsed = 1;
        player.sliding = false;
        player.squashX = 0.78;
        player.squashY = 1.28;
        sound.jump();
        addBurst(player.x, player.y + PLAYER_R, CHARS[state.charId].trail, 10, 120);
      } else {
        player.vy = DOUBLE_JUMP_VEL;
        player.jumpsUsed = 2;
        player.jumpBufT = 0;
        player.sliding = false;
        player.squashX = 0.80;
        player.squashY = 1.24;
        sound.djump();
        rings.push({ x: player.x, y: player.y + 18, r: 8, maxR: 48, color: CHARS[state.charId].color, t: 0, dur: 0.28 });
        addBurst(player.x, player.y + 12, CHARS[state.charId].color, 14, 150);
      }
    }

    function doJump() {
      if (state.mode === 'title') { startRun(); return; }
      if (state.mode !== 'playing') return;
      player.sliding = false;
      player.slideT = 0;
      if (player.onGround || player.coyoteT > 0) {
        executeJump(false); return;
      } else if (player.jumpsUsed < 2) {
        executeJump(true); return;
      } else {
        player.jumpBufT = 0.14;
        return;
      }
      if (false) {
        player.vy = JUMP_VEL;
        player.onGround = false;
        player.coyoteT = 0;
        player.jumpsUsed = 1;
        player.squashX = 0.82;
        player.squashY = 1.22;
        sound.jump();
        addBurst(player.x, player.y + PLAYER_R, CHARS[state.charId].trail, 8, 95);
      } else if (player.jumpsUsed < 2) {
        player.vy = DOUBLE_JUMP_VEL;
        player.jumpsUsed = 2;
        player.squashX = 0.8;
        player.squashY = 1.25;
        sound.djump();
        addBurst(player.x, player.y + 12, CHARS[state.charId].color, 14, 130);
        addFloat(player.x, player.y - 34, 'DOUBLE JUMP!', '#fde68a');
      }
    }

    function doSlideOrDrop() {
      if (state.mode !== 'playing') return;
      if (!player.onGround) {
        player.vy = Math.max(player.vy, FAST_DROP_VEL);
        player.sliding = true;
        player.slideT = 0.45;
        sound.slide();
      } else {
        player.sliding = true;
        player.slideT = 0.58;
        player.squashX = 1.25;
        player.squashY = 0.72;
        sound.slide();
      }
    }

    function bankVoluntaryGains() {
      if (state.mode !== 'playing' || state.coinsRun < 5) return;
      var bankVal = Math.max(5, Math.floor(state.coinsRun * 0.5));
      state.bankedCoins += bankVal;
      state.coinsRun = 0;
      state.streak = 0;
      state.mult = 1;
      Store.award(bankVal, bankVal * 2, { streak: true });
      if (Store && Store.recordGameScore) Store.recordGameScore('candlerunner', state.score, { stage: state.regimeIdx + 1, streak: state.maxStreak });
      sound.bank();
      addBurst(player.x, player.y, '#4ade80', 18, 150);
      addFloat(player.x, player.y - 46, 'PROFIT BANKED +' + bankVal + '!', '#4ade80');
      syncHud();
    }

    function takeHazardHit(reason) {
      if (state.invulnT > 0) return;
      if (state.shield) {
        state.shield = false;
        state.invulnT = 1.1;
        state.hitStopT = 0.038;
        sound.breakS();
        addShake(9, 0.35);
        rings.push({ x: player.x, y: player.y, r: 10, maxR: 115, color: '#38bdf8', t: 0, dur: 0.45 });
        addBurst(player.x, player.y, '#38bdf8', 32, 210);
        addBurst(player.x, player.y, '#ffffff', 12, 150);
        addFloat(player.x, player.y - 46, 'HEDGE SHIELD SAVED!', '#38bdf8');
        showBanner('SHIELD ABSORBED HIT!', '#38bdf8');
        syncHud();
        return;
      }
      state.mode = 'gameover';
      state.hitStopT = 0.042;
      sound.hit();
      addShake(13, 0.48);
      rings.push({ x: player.x, y: player.y, r: 10, maxR: 120, color: '#fb7185', t: 0, dur: 0.48 });
      addBurst(player.x, player.y, '#fb7185', 38, 225);
      renderGameOverOverlay(reason);
    }

    function syncHud() {
      elDist.textContent = Math.floor(state.distance) + 'm';
      elScore.textContent = String(state.score);
      elMult.textContent = '×' + state.mult;
      elBest.textContent = Math.max(best.dist, Math.floor(state.distance)) + 'm';
      if (elStage) elStage.textContent = REGIMES[state.regimeIdx].name.replace(/^Stage \d+ · /, '');
      elShieldBadge.classList.toggle('hidden', !state.shield);
      elMagBadge.classList.toggle('hidden', state.magnetT <= 0);
      elBankBtn.disabled = !(state.mode === 'playing' && state.coinsRun >= 5);
    }

    function step(dt) {
      state.worldT += dt;
      if (state.bannerT > 0) state.bannerT = Math.max(0, state.bannerT - dt);
      if (state.hitStopT > 0) {
        state.hitStopT = Math.max(0, state.hitStopT - dt);
        if (state.shakeT > 0) state.shakeT = Math.max(0, state.shakeT - dt);
        return;
      }
      if (state.shakeT > 0) {
        state.shakeT = Math.max(0, state.shakeT - dt);
        if (state.shakeT === 0) state.shakeAmt = 0;
      }

      if (state.mode !== 'playing') {
        state.bgScroll = (state.bgScroll + 45 * dt) % skylineW;
        state.starsScroll = (state.starsScroll + 12 * dt) % LOGICAL_W;
        return;
      }

      // Escalating Market Regimes
      var nextReg = 0;
      for (var ri = REGIMES.length - 1; ri >= 0; ri--) {
        if (state.distance >= REGIMES[ri].minDist) { nextReg = ri; break; }
      }
      if (nextReg !== state.regimeIdx) {
        state.regimeIdx = nextReg;
        var reg = REGIMES[nextReg];
        showBanner(reg.name.toUpperCase() + '!', reg.color);
        if (SFX && SFX.play) SFX.play('waveStart');
        rings.push({ x: player.x, y: player.y, r: 12, maxR: 130, color: reg.color, t: 0, dur: 0.45 });
      }
      var curReg = REGIMES[state.regimeIdx];
      state.speed = Math.min(760, 360 + state.distance * 0.36 + curReg.speedAdd);
      var dx = state.speed * dt;
      state.distance += dx * 0.042;
      state.score += Math.round(dx * 0.042 * state.mult * REGIMES[state.regimeIdx].scoreMul);
      if (state.streak > state.maxStreak) state.maxStreak = state.streak;
      if (player.jumpBufT > 0) player.jumpBufT = Math.max(0, player.jumpBufT - dt);
      state.bgScroll = (state.bgScroll + dx * 0.25) % skylineW;
      state.starsScroll = (state.starsScroll + dx * 0.06) % LOGICAL_W;

      if (state.magnetT > 0) state.magnetT = Math.max(0, state.magnetT - dt);
      if (state.invulnT > 0) state.invulnT = Math.max(0, state.invulnT - dt);

      // Spawn 250m Support Checkpoint Gate
      if (state.distance >= state.nextCheckpoint - 25) {
        var lastPlat = platforms[platforms.length - 1];
        if (lastPlat) {
          checkpoints.push({ x: LOGICAL_W + 120, distMark: state.nextCheckpoint, cleared: false });
          state.nextCheckpoint += 250;
        }
      }

      // Player physics
      if (player.slideT > 0) {
        player.slideT -= dt;
        if (player.slideT <= 0) player.sliding = false;
      }
      var effR = player.sliding ? 17 : PLAYER_R;
      var prevBottom = player.y + effR;
      player.vy += GRAVITY * dt;
      player.y += player.vy * dt;

      // Smooth squash/stretch recovery
      player.squashX += (1 - player.squashX) * Math.min(1, dt * 14);
      player.squashY += (1 - player.squashY) * Math.min(1, dt * 14);
      player.tilt = Math.max(-0.28, Math.min(0.32, player.vy * 0.00045));

      // Move platforms & check ground landing
      var wasOnGround = player.onGround;
      player.onGround = false;
      for (var i = platforms.length - 1; i >= 0; i--) {
        var pl = platforms[i];
        pl.x -= dx;
        pl.wickX -= dx;
        if (player.x + 14 > pl.x && player.x - 14 < pl.x + pl.w) {
          var newBottom = player.y + effR;
          if (player.vy >= 0 && prevBottom <= pl.y + 18 && newBottom >= pl.y) {
            player.y = pl.y - effR;
            player.vy = 0;
            player.onGround = true;
            player.jumpsUsed = 0;
            player.coyoteT = 0.105;
            if (player.jumpBufT > 0) { executeJump(false); }
            else if (!wasOnGround) {
              player.squashX = 1.28;
              player.squashY = 0.74;
              addBurst(player.x, pl.y, '#e2e8f0', 8, 95);
              addBurst(player.x, pl.y, pl.bullish ? '#4ade80' : '#fb7185', 7, 110);
            }
          }
        }
        if (pl.x + pl.w < -140) platforms.splice(i, 1);
      }
      if (!player.onGround && player.coyoteT > 0) player.coyoteT = Math.max(0, player.coyoteT - dt);

      // Keep generating candlestick ledges ahead
      var tail = platforms[platforms.length - 1];
      while (tail && tail.x + tail.w < LOGICAL_W + 520) {
        tail = spawnSegment(tail.x + tail.w, tail.y, false);
      }

      // Fall into Volatility Gap
      if (player.y - PLAYER_R > LOGICAL_H + 35) {
        takeHazardHit('Fell Into a Volatility Gap!');
        return;
      }

      // Jet trail particles
      if (Math.random() < 0.65) {
        var ch = CHARS[state.charId];
        particles.push({
          x: player.x - 20, y: player.y + (player.sliding ? 6 : 4) + (Math.random() - 0.5) * 10,
          vx: -110 - Math.random() * 60, vy: (Math.random() - 0.5) * 35,
          r: 2.5 + Math.random() * 2.5, color: Math.random() > 0.4 ? ch.color : ch.trail,
          t: 0, dur: 0.28
        });
      }

      // Coins
      for (var ci = coins.length - 1; ci >= 0; ci--) {
        var c = coins[ci];
        c.x -= dx;
        if (state.magnetT > 0 && !c.collected) {
          var md = Math.hypot(player.x - c.x, player.y - c.y);
          if (md < 240) {
            c.x += ((player.x - c.x) / Math.max(1, md)) * 520 * dt;
            c.y += ((player.y - c.y) / Math.max(1, md)) * 520 * dt;
          }
        }
        if (!c.collected && Math.hypot(player.x - c.x, player.y - c.y) < effR + c.r + 6) {
          c.collected = true;
          state.coinsRun++;
          state.streak++;
          state.mult = Math.min(5, 1 + Math.floor(state.streak / 5));
          var pts = 25 * state.mult;
          state.score += pts;
          sound.coin(state.mult);
          addBurst(c.x, c.y, '#fde047', 12, 130);
          addBurst(c.x, c.y, '#ffffff', 5, 85);
          rings.push({ x: c.x, y: c.y, r: 6, maxR: 36, color: '#fde047', t: 0, dur: 0.28 });
          addFloat(c.x, c.y - 16, '+' + pts, '#fde047');
          if (state.streak === 5 || state.streak === 10 || state.streak === 15 || state.streak === 20) {
            showBanner('COMBO ×' + state.mult + ' STREAK!', '#fde047');
          }
        }
        if (c.collected || c.x < -40) coins.splice(ci, 1);
      }

      // Power-ups
      for (var pwi = powerups.length - 1; pwi >= 0; pwi--) {
        var pw = powerups[pwi];
        pw.x -= dx;
        if (!pw.taken && Math.hypot(player.x - pw.x, player.y - pw.y) < effR + pw.r + 6) {
          pw.taken = true;
          if (pw.kind === 'shield') {
            state.shield = true;
            sound.shield();
            addBurst(pw.x, pw.y, '#38bdf8', 16, 130);
            addFloat(pw.x, pw.y - 18, 'HEDGE SHIELD!', '#38bdf8');
          } else {
            state.magnetT = 7.5;
            sound.shield();
            addBurst(pw.x, pw.y, '#c084fc', 16, 130);
            addFloat(pw.x, pw.y - 18, 'IV MAGNET BOOST!', '#e9d5ff');
          }
        }
        if (pw.taken || pw.x < -40) powerups.splice(pwi, 1);
      }

      // Margin-Call Lasers
      for (var li = lasers.length - 1; li >= 0; li--) {
        var lz = lasers[li];
        lz.x -= dx;
        if (!lz.hit) {
          var pTop = player.y - effR + 4;
          var pBot = player.y + effR - 4;
          if (player.x + 14 > lz.x && player.x - 14 < lz.x + lz.w && pBot > lz.y && pTop < lz.y + lz.h) {
            lz.hit = true;
            takeHazardHit('Hit a Margin-Call Laser!');
          }
        }
        if (lz.x + lz.w < -60) lasers.splice(li, 1);
      }

      // Clock Monster Drones
      for (var di = drones.length - 1; di >= 0; di--) {
        var dr = drones[di];
        dr.x -= dx + dr.speedX * dt;
        dr.phase += dt * 4.2;
        dr.y = dr.baseY + Math.sin(dr.phase) * 28;
        if (!dr.hit && Math.hypot(player.x - dr.x, player.y - dr.y) < effR + dr.r - 5) {
          dr.hit = true;
          takeHazardHit('Caught by a Clock Monster Drone!');
        }
        if (dr.x < -60) drones.splice(di, 1);
      }

      // 250m Support Checkpoints
      for (var chi = checkpoints.length - 1; chi >= 0; chi--) {
        var cp = checkpoints[chi];
        cp.x -= dx;
        if (!cp.cleared && cp.x <= player.x) {
          cp.cleared = true;
          state.bankedCoins += 20;
          Store.award(20, 30, { streak: true });
          sound.bank();
          rings.push({ x: player.x, y: player.y, r: 12, maxR: 130, color: '#4ade80', t: 0, dur: 0.5 });
          addBurst(player.x, player.y - 20, '#4ade80', 34, 200);
          addFloat(player.x, player.y - 56, cp.distMark + 'm PROFIT BANKED! +20', '#4ade80');
          showBanner(cp.distMark + 'm CHECKPOINT · +20 COINS!', '#4ade80');
        }
        if (cp.x < -80) checkpoints.splice(chi, 1);
      }

      // Rings, particles & floats
      for (var ri = rings.length - 1; ri >= 0; ri--) {
        rings[ri].t += dt / rings[ri].dur;
        if (rings[ri].t >= 1) rings.splice(ri, 1);
      }
      if (player.sliding && player.onGround && Math.random() < 0.75) {
        particles.push({ x: player.x - 16, y: player.y + 18, vx: -180 - Math.random() * 90, vy: -30 - Math.random() * 50, r: 3 + Math.random() * 2, color: '#fef08a', t: 0, dur: 0.24 });
      }
      for (var ki = particles.length - 1; ki >= 0; ki--) {
        var ptc = particles[ki];
        ptc.t += dt / ptc.dur;
        ptc.x += ptc.vx * dt; ptc.y += ptc.vy * dt;
        if (ptc.t >= 1) particles.splice(ki, 1);
      }
      for (var fi = floats.length - 1; fi >= 0; fi--) {
        var fl = floats[fi];
        fl.t += dt / fl.dur;
        fl.y += fl.vy * dt;
        if (fl.t >= 1) floats.splice(fi, 1);
      }

      syncHud();
    }

    function draw() {
      ctx.save();
      if (state.shakeT > 0 && state.shakeAmt > 0) {
        ctx.translate((Math.random() - 0.5) * state.shakeAmt * 2, (Math.random() - 0.5) * state.shakeAmt * 2);
      }

      // 1. Nocturnal Black & Gold 2.0 sky gradient
      var sky = ctx.createLinearGradient(0, 0, 0, LOGICAL_H);
      sky.addColorStop(0, '#050814');
      sky.addColorStop(0.55, '#0b1326');
      sky.addColorStop(1, '#111827');
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, LOGICAL_W, LOGICAL_H);

      // Stars
      for (var si = 0; si < stars.length; si++) {
        var st = stars[si];
        var sx = (st.x - state.starsScroll + LOGICAL_W) % LOGICAL_W;
        ctx.fillStyle = 'rgba(253,230,138,' + (0.25 + 0.35 * Math.sin(state.worldT * 2.5 + st.p)) + ')';
        ctx.beginPath(); ctx.arc(sx, st.y, st.r, 0, Math.PI * 2); ctx.fill();
      }

      // Parallax skyline
      for (var rep = 0; rep < 2; rep++) {
        var baseOff = rep * skylineW - state.bgScroll;
        for (var bi = 0; bi < buildings.length; bi++) {
          var b = buildings[bi];
          var bx = baseOff + b.x;
          if (bx + b.w < -20 || bx > LOGICAL_W + 20) continue;
          ctx.fillStyle = '#0c1528';
          ctx.fillRect(bx, LOGICAL_H - b.h, b.w, b.h);
          ctx.strokeStyle = b.gold ? 'rgba(240,185,58,0.16)' : 'rgba(56,189,248,0.12)';
          ctx.lineWidth = 1;
          ctx.strokeRect(bx, LOGICAL_H - b.h, b.w, b.h);
        }
      }

      // 2. Support Checkpoint Gates
      for (var chi = 0; chi < checkpoints.length; chi++) {
        var cp = checkpoints[chi];
        ctx.save();
        var g = ctx.createLinearGradient(cp.x - 16, 0, cp.x + 16, 0);
        g.addColorStop(0, 'rgba(74,222,128,0)');
        g.addColorStop(0.5, 'rgba(74,222,128,0.34)');
        g.addColorStop(1, 'rgba(74,222,128,0)');
        ctx.fillStyle = g;
        ctx.fillRect(cp.x - 16, 0, 32, LOGICAL_H);
        ctx.strokeStyle = '#4ade80';
        ctx.lineWidth = 2;
        ctx.setLineDash([8, 6]);
        ctx.beginPath(); ctx.moveTo(cp.x, 0); ctx.lineTo(cp.x, LOGICAL_H); ctx.stroke();
        ctx.fillStyle = '#dcfce7';
        ctx.font = '800 12px system-ui,sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(cp.distMark + 'm SUPPORT CHECKPOINT', cp.x, 34);
        ctx.restore();
      }

      // 2b. AAA Speed-Streak Wind Lines
      if (state.mode === 'playing') {
        ctx.save();
        ctx.strokeStyle = 'rgba(245, 198, 92, 0.14)';
        ctx.lineWidth = 1.6;
        for (var sl = 0; sl < 9; sl++) {
          var sx2 = LOGICAL_W - ((state.worldT * (state.speed * 1.35) + sl * 173) % (LOGICAL_W + 180));
          var sy2 = 46 + ((sl * 53) % (LOGICAL_H - 130));
          ctx.beginPath(); ctx.moveTo(sx2, sy2); ctx.lineTo(sx2 + 65 + (sl % 3) * 28, sy2); ctx.stroke();
        }
        ctx.restore();
      }

      // 3. High-Contrast Neon Candlestick Ledges
      for (var pi = 0; pi < platforms.length; pi++) {
        var pl = platforms[pi];
        var col = pl.bullish ? '#10b981' : '#f43f5e';
        var hi = pl.bullish ? '#86efac' : '#fda4af';
        var bodyTop = pl.bullish ? 'rgba(16,185,129,0.48)' : 'rgba(244,63,94,0.46)';

        // Upper candlestick wick
        ctx.strokeStyle = hi;
        ctx.lineWidth = 3;
        ctx.beginPath(); ctx.moveTo(pl.wickX, pl.y - pl.wickTop); ctx.lineTo(pl.wickX, pl.y); ctx.stroke();

        // Candlestick body
        var grad = ctx.createLinearGradient(0, pl.y, 0, LOGICAL_H);
        grad.addColorStop(0, bodyTop);
        grad.addColorStop(1, 'rgba(5,10,24,0.96)');
        ctx.fillStyle = grad;
        ctx.fillRect(pl.x, pl.y, pl.w, pl.h);

        // Glowing neon top support rail + white specular edge
        ctx.fillStyle = col;
        ctx.fillRect(pl.x, pl.y, pl.w, 8);
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(pl.x, pl.y, pl.w, 2.5);
        ctx.strokeStyle = hi;
        ctx.lineWidth = 2;
        ctx.strokeRect(pl.x + 1, pl.y + 1, pl.w - 2, pl.h);
      }

      // 4. Big Gleaming 3D-Spinning Gold Premium Coins (additive halo)
      for (var ci = 0; ci < coins.length; ci++) {
        var c = coins[ci];
        var cy = c.y + Math.sin(state.worldT * 5.2 + c.bob) * 5;
        var cr = Math.max(15, c.r + 4);
        var spinX = Math.max(0.28, Math.abs(Math.cos(state.worldT * 4.5 + c.bob)));
        ctx.save();
        ctx.translate(c.x, cy);
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        var cg = ctx.createRadialGradient(0, 0, 2, 0, 0, cr * 1.9);
        cg.addColorStop(0, 'rgba(253, 224, 71, 0.7)');
        cg.addColorStop(1, 'rgba(240, 185, 58, 0)');
        ctx.fillStyle = cg;
        ctx.beginPath(); ctx.arc(0, 0, cr * 1.9, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
        ctx.scale(spinX, 1);
        ctx.fillStyle = '#f59e0b';
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 2.4;
        ctx.beginPath(); ctx.arc(0, 0, cr, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#fef08a';
        ctx.beginPath(); ctx.arc(0, 0, cr * 0.72, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#78350f';
        ctx.font = '900 13px system-ui,sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('$', 0, 4.5);
        ctx.restore();
      }

      // 5. Glowing Power-ups (Hedge Shield & IV Magnet)
      for (var pwi = 0; pwi < powerups.length; pwi++) {
        var pw = powerups[pwi];
        var py = pw.y + Math.sin(state.worldT * 4.5) * 6;
        var pCol = pw.kind === 'shield' ? '#38bdf8' : '#c084fc';
        var pR = Math.max(19, pw.r + 4);
        ctx.save();
        ctx.translate(pw.x, py);
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        var pwg = ctx.createRadialGradient(0, 0, 3, 0, 0, pR * 2);
        pwg.addColorStop(0, pCol + '99');
        pwg.addColorStop(1, pCol + '00');
        ctx.fillStyle = pwg;
        ctx.beginPath(); ctx.arc(0, 0, pR * 2, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
        ctx.fillStyle = '#09152b';
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 2.6;
        ctx.beginPath(); ctx.arc(0, 0, pR, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.strokeStyle = pCol;
        ctx.lineWidth = 2.2;
        ctx.beginPath(); ctx.arc(0, 0, pR - 3, 0, Math.PI * 2); ctx.stroke();
        ctx.fillStyle = '#ffffff';
        ctx.font = '900 11px system-ui,sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(pw.kind === 'shield' ? 'SHLD' : 'MAG', 0, 4);
        ctx.restore();
      }

      // 6. High-Contrast Pulsing Margin-Call Laser Beams
      for (var li = 0; li < lasers.length; li++) {
        var lz = lasers[li];
        var lPulse = 0.75 + Math.sin(state.worldT * 22 + li) * 0.25;
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.fillStyle = 'rgba(255, 46, 85, ' + (0.45 * lPulse).toFixed(2) + ')';
        ctx.fillRect(lz.x - 8, lz.y - 8, lz.w + 16, lz.h + 16);
        ctx.fillStyle = '#ff2e55';
        ctx.fillRect(lz.x, lz.y, lz.w, lz.h);
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(lz.x + 2, lz.y + 3, lz.w - 4, Math.max(4, lz.h * 0.35));
        ctx.restore();
      }

      // 7. High-Contrast Clock Monster Drones with Spinning Danger Spikes
      for (var di = 0; di < drones.length; di++) {
        var dr = drones[di];
        var dR = Math.max(24, dr.r + 4);
        ctx.save();
        ctx.translate(dr.x, dr.y);
        ctx.save();
        ctx.rotate(state.worldT * 4.5);
        ctx.fillStyle = '#ff2e55';
        for (var sp = 0; sp < 8; sp++) {
          ctx.rotate(Math.PI / 4);
          ctx.beginPath(); ctx.moveTo(dR - 2, -4); ctx.lineTo(dR + 8, 0); ctx.lineTo(dR - 2, 4); ctx.closePath(); ctx.fill();
        }
        ctx.restore();
        ctx.beginPath(); ctx.arc(0, 0, dR, 0, Math.PI * 2); ctx.closePath(); ctx.clip();
        if (imgs.drone.complete && imgs.drone.naturalWidth > 0) {
          ctx.drawImage(imgs.drone, -dR, -dR, dR * 2, dR * 2);
        } else {
          ctx.fillStyle = '#fb7185'; ctx.fillRect(-dR, -dR, dR * 2, dR * 2);
        }
        ctx.restore();
        ctx.save();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 3;
        ctx.beginPath(); ctx.arc(dr.x, dr.y, dR, 0, Math.PI * 2); ctx.stroke();
        ctx.strokeStyle = '#ff2e55';
        ctx.lineWidth = 2.4;
        ctx.beginPath(); ctx.arc(dr.x, dr.y, dR + 3, 0, Math.PI * 2); ctx.stroke();
        ctx.restore();
      }

      // 8. Large Unmistakable Hero Sprite (Jupiter / Joey / AI Ultra) with Additive Halo & Double Rim
      var ch = CHARS[state.charId];
      var pImg = imgs[state.charId];
      var effR = player.sliding ? 21 : PLAYER_R;
      var idleBreath = player.onGround ? (1 + Math.sin(state.worldT * 7) * 0.03) : 1;
      ctx.save();
      ctx.translate(player.x, player.y);
      ctx.rotate(player.sliding ? -0.18 : player.tilt);
      ctx.scale(player.squashX * (player.sliding ? 1.28 : idleBreath), player.squashY * (player.sliding ? 0.72 : idleBreath));

      if (state.invulnT > 0 && Math.floor(state.worldT * 16) % 2 === 0) {
        ctx.globalAlpha = 0.55;
      }

      // Additive bloom jet aura halo
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      var aura = ctx.createRadialGradient(0, 0, effR * 0.35, 0, 0, effR + 22);
      aura.addColorStop(0, ch.glow);
      aura.addColorStop(0.55, ch.color + '44');
      aura.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = aura;
      ctx.beginPath(); ctx.arc(0, 0, effR + 22, 0, Math.PI * 2); ctx.fill();
      ctx.restore();

      // Portrait circle
      ctx.save();
      ctx.beginPath(); ctx.arc(0, 0, effR, 0, Math.PI * 2); ctx.closePath(); ctx.clip();
      if (pImg.complete && pImg.naturalWidth > 0) {
        ctx.drawImage(pImg, -effR, -effR, effR * 2, effR * 2);
      } else {
        ctx.fillStyle = ch.color; ctx.fillRect(-effR, -effR, effR * 2, effR * 2);
      }
      ctx.restore();

      // Luminous double rim outline (white + gold/cyan)
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 4.2;
      ctx.beginPath(); ctx.arc(0, 0, effR, 0, Math.PI * 2); ctx.stroke();
      ctx.strokeStyle = ch.color;
      ctx.lineWidth = 2.6;
      ctx.beginPath(); ctx.arc(0, 0, effR + 2.5, 0, Math.PI * 2); ctx.stroke();

      // Glowing Cyan Hedge Shield Bubble
      if (state.shield) {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.strokeStyle = '#38bdf8';
        ctx.fillStyle = 'rgba(56,189,248,0.22)';
        ctx.lineWidth = 3.5;
        ctx.beginPath(); ctx.arc(0, 0, effR + 10, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.strokeStyle = '#e0f2fe';
        ctx.lineWidth = 1.6;
        ctx.setLineDash([8, 6]);
        ctx.rotate(state.worldT * 3);
        ctx.beginPath(); ctx.arc(0, 0, effR + 14, 0, Math.PI * 2); ctx.stroke();
        ctx.restore();
      }
      ctx.restore();

      // 9. Additive Shockwave Rings, Particles & Bold Outlined Floating Popups
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (var ri = 0; ri < rings.length; ri++) {
        var rg = rings[ri];
        var rNow = rg.r + (rg.maxR - rg.r) * rg.t;
        ctx.globalAlpha = Math.max(0, 1 - rg.t);
        ctx.strokeStyle = rg.color;
        ctx.lineWidth = 5 * (1 - rg.t * 0.5);
        ctx.beginPath(); ctx.arc(rg.x, rg.y, rNow, 0, Math.PI * 2); ctx.stroke();
      }
      for (var ki = 0; ki < particles.length; ki++) {
        var ptc = particles[ki];
        ctx.globalAlpha = Math.max(0, 1 - ptc.t);
        ctx.fillStyle = ptc.color;
        ctx.beginPath(); ctx.arc(ptc.x, ptc.y, ptc.r * (1 - ptc.t * 0.35), 0, Math.PI * 2); ctx.fill();
      }
      ctx.restore();
      for (var fi = 0; fi < floats.length; fi++) {
        var fl = floats[fi];
        ctx.save();
        ctx.globalAlpha = Math.max(0, 1 - fl.t);
        ctx.font = '900 18px system-ui,sans-serif';
        ctx.textAlign = 'center';
        ctx.strokeStyle = '#020617';
        ctx.lineWidth = 4.5;
        ctx.lineJoin = 'round';
        ctx.strokeText(fl.text, fl.x, fl.y);
        ctx.fillStyle = fl.color;
        ctx.fillText(fl.text, fl.x, fl.y);
        ctx.restore();
      }
      if (state.bannerT > 0) {
        ctx.save();
        ctx.globalAlpha = Math.min(1, state.bannerT * 1.5);
        var bw = 380, bh = 44, bx = (LOGICAL_W - bw) / 2, by = 18;
        ctx.fillStyle = 'rgba(5, 10, 24, 0.92)';
        ctx.strokeStyle = state.bannerColor;
        ctx.lineWidth = 2.5;
        ctx.beginPath(); ctx.roundRect(bx, by, bw, bh, 12); ctx.fill(); ctx.stroke();
        ctx.fillStyle = state.bannerColor;
        ctx.font = '900 18px system-ui,sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(state.bannerText, LOGICAL_W / 2, by + 28);
        ctx.restore();
      }

      ctx.restore();
    }

    // Input handlers (Keyboard + Touch Swipe + Tap + Thumb Buttons)
    var touchStartY = null;
    function onPointerDown(ev) {
      touchStartY = ev.clientY;
      if (state.mode === 'playing') doJump();
    }
    function onPointerMove(ev) {
      if (touchStartY !== null && ev.clientY - touchStartY > 36) {
        touchStartY = null;
        doSlideOrDrop();
      }
    }
    function onPointerUp() { touchStartY = null; }

    function onKeyDown(ev) {
      if (!document.body.contains(canvas)) return;
      if (ev.code === 'Space' || ev.code === 'ArrowUp' || ev.code === 'KeyW') {
        ev.preventDefault();
        if (state.mode === 'gameover') startRun();
        else doJump();
      } else if (ev.code === 'ArrowDown' || ev.code === 'KeyS') {
        ev.preventDefault();
        doSlideOrDrop();
      } else if (ev.code === 'KeyR') {
        ev.preventDefault();
        startRun();
      }
    }

    canvas.addEventListener('pointerdown', onPointerDown);
    canvas.addEventListener('pointermove', onPointerMove);
    canvas.addEventListener('pointerup', onPointerUp);
    function onKeyUp(ev) {
      if (ev.code === 'Space' || ev.code === 'ArrowUp' || ev.code === 'KeyW') releaseJump();
    }
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);

    elJumpBtn.addEventListener('pointerdown', function (e) { e.preventDefault(); doJump(); });
    elJumpBtn.addEventListener('pointerup', function () { releaseJump(); });
    elSlideBtn.addEventListener('pointerdown', function (e) { e.preventDefault(); doSlideOrDrop(); });
    elBankBtn.addEventListener('click', bankVoluntaryGains);

    function resizeCanvas() {
      var dpr = Math.min(window.devicePixelRatio || 1, 2.5);
      var tw = Math.round(LOGICAL_W * dpr), th = Math.round(LOGICAL_H * dpr);
      if (canvas.width !== tw || canvas.height !== th) {
        canvas.width = tw; canvas.height = th;
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    var rafId = 0, lastTs = 0, destroyed = false;
    function frame(ts) {
      if (destroyed) return;
      if (document.hidden) { lastTs = ts; rafId = requestAnimationFrame(frame); return; }
      var dt = lastTs ? Math.min((ts - lastTs) / 1000, 0.05) : 0.016;
      lastTs = ts;
      step(dt);
      draw();
      rafId = requestAnimationFrame(frame);
    }

    // Safe read-only QA hook
    canvas.__crDebug = {
      getState: function () {
        return {
          mode: state.mode,
          charId: state.charId,
          distance: Math.floor(state.distance),
          score: state.score,
          coinsRun: state.coinsRun,
          mult: state.mult,
          jumpsUsed: player.jumpsUsed,
          sliding: player.sliding,
          shield: state.shield
        };
      }
    };

    var onResize = function () { resizeCanvas(); };
    window.addEventListener('resize', onResize);
    resizeCanvas();
    // Seed initial scene behind title modal
    var seedP = spawnSegment(0, 360, true);
    while (seedP.x + seedP.w < LOGICAL_W + 400) seedP = spawnSegment(seedP.x + seedP.w, seedP.y, false);
    renderTitleOverlay();
    rafId = requestAnimationFrame(frame);

    return {
      destroy: function () {
        destroyed = true;
        cancelAnimationFrame(rafId);
        window.removeEventListener('resize', onResize);
        window.removeEventListener('keydown', onKeyDown);
        window.removeEventListener('keyup', onKeyUp);
      }
    };
  };
})();
