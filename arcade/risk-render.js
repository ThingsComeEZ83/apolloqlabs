/* ApolloQLabs Games — RISK: Options War Room (v2.1 Renderer)
   High-Relief Natural Earth Terrain, 3 Distinct Sculpted Tabletop Miniatures (Contract / Spread / Whale),
   Floating 3D Dice & Clash Stage Renderer, Mobile Auto-Focus Zoom & Victory Confetti Engine. */
(function () {
  'use strict';

  var M = window.AQRiskMap;

  // ===== 3 DISTINCT SCULPTED TABLETOP MINIATURES (REUSABLE ON MAP & BATTLE STAGE) =====
  function drawMiniatureFigure(ctx, x, y, tier, owner, count, scale, opts) {
    opts = opts || {};
    var fill = owner ? owner.fill : '#64748b';
    var light = owner ? owner.light : '#e2e8f0';
    var dark = owner ? owner.dark : '#0f172a';
    var finish = opts.finish || 'classic';
    var rimCol = finish === 'gold' ? '#fde047'
      : finish === 'obsidian' ? '#e2e8f0'
      : finish === 'quant' ? '#22d3ee'
      : '#f0b93a';
    var bodyFill = finish === 'obsidian' ? dark : fill;
    var bodyHi = finish === 'gold' ? '#fef08a'
      : finish === 'quant' ? '#67e8f9'
      : light;

    ctx.save();
    ctx.translate(x, y);
    if (opts.flipX) ctx.scale(-scale, scale);
    else ctx.scale(scale, scale);

    // 1. Ground cast shadow
    ctx.fillStyle = 'rgba(0, 0, 0, 0.56)';
    ctx.beginPath();
    ctx.ellipse(2, 13, tier === 'whale' ? 27 : (tier === 'spread' ? 22 : 16), 8.5, 0, 0, Math.PI * 2);
    ctx.fill();

    // 2. 3D Sculpted Pedestal Base
    var bw = tier === 'whale' ? 24 : (tier === 'spread' ? 19.5 : 14.5);
    var bh = 7.5;
    if (tier === 'whale') {
      // Ornate Hexagonal Dreadnought Pedestal
      ctx.fillStyle = dark;
      ctx.beginPath();
      for (var h = 0; h < 6; h++) {
        var ang = (h / 6) * Math.PI * 2;
        var hx = Math.cos(ang) * bw, hy = 10 + Math.sin(ang) * bh;
        if (h === 0) ctx.moveTo(hx, hy); else ctx.lineTo(hx, hy);
      }
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = rimCol;
      ctx.lineWidth = 2.0;
      ctx.stroke();
      ctx.fillStyle = fill;
      ctx.beginPath();
      for (var h2 = 0; h2 < 6; h2++) {
        var ang2 = (h2 / 6) * Math.PI * 2;
        var hx2 = Math.cos(ang2) * (bw * 0.9), hy2 = 6.5 + Math.sin(ang2) * (bh * 0.85);
        if (h2 === 0) ctx.moveTo(hx2, hy2); else ctx.lineTo(hx2, hy2);
      }
      ctx.closePath();
      ctx.fill();
    } else {
      ctx.fillStyle = dark;
      ctx.beginPath();
      ctx.ellipse(0, 10.5, bw, bh, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = rimCol;
      ctx.lineWidth = 1.8;
      ctx.stroke();
      ctx.fillStyle = fill;
      ctx.beginPath();
      ctx.ellipse(0, 7, bw * 0.92, bh * 0.84, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // 3. Three Unmistakably Distinct Tabletop Sculpted Miniatures
    var grad = ctx.createLinearGradient(-18, -32, 18, 8);
    grad.addColorStop(0, bodyHi);
    grad.addColorStop(0.45, bodyFill);
    grad.addColorStop(1, dark);
    ctx.fillStyle = grad;
    ctx.strokeStyle = rimCol;
    ctx.lineWidth = 1.6;

    if (tier === 'contract') {
      // CONTRACT (1-4): Upright Sculpted Options Scroll / Heraldic Shield Token
      ctx.beginPath();
      ctx.moveTo(-9, 6);
      ctx.lineTo(-9, -18);
      ctx.quadraticCurveTo(-9, -23, -4, -23);
      ctx.lineTo(4, -23);
      ctx.quadraticCurveTo(9, -23, 9, -18);
      ctx.lineTo(9, 6);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Top & bottom scroll rollers
      ctx.fillStyle = rimCol;
      ctx.fillRect(-11, -24, 22, 3.2);
      ctx.fillRect(-10, 3, 20, 3);
      // Crisp contract ledger lines on scroll face
      ctx.fillStyle = 'rgba(255,255,255,0.82)';
      ctx.fillRect(-5.5, -16, 11, 2.2);
      ctx.fillRect(-5.5, -11, 8.5, 2.2);
      ctx.fillRect(-5.5, -6, 11, 2.2);
    } else if (tier === 'spread') {
      // SPREAD (5-9): Wide Twin-Winged Charging Bull / Cavalry Knight
      ctx.beginPath();
      ctx.moveTo(-9, 6);
      ctx.lineTo(-10, -6);
      ctx.lineTo(-22, -16); // Left swept wing tip
      ctx.lineTo(-19, -23);
      ctx.lineTo(-8, -17);
      ctx.lineTo(-5, -26);  // Left horn
      ctx.lineTo(0, -21);
      ctx.lineTo(5, -26);   // Right horn
      ctx.lineTo(8, -17);
      ctx.lineTo(19, -23);
      ctx.lineTo(22, -16);  // Right swept wing tip
      ctx.lineTo(10, -6);
      ctx.lineTo(9, 6);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Glowing golden V-chevron crest across chest
      ctx.strokeStyle = '#fde047';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(-9, -11);
      ctx.lineTo(0, -4);
      ctx.lineTo(9, -11);
      ctx.stroke();
      // Eye/core gem
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(0, -14, 2.4, 0, Math.PI * 2);
      ctx.fill();
    } else {
      // WHALE (10+): Massive Armored Market Whale / Heavy Dreadnought Sovereign
      ctx.beginPath();
      // Sweeping tail fluke on left -> massive arched whale back -> armored cannon prow on right
      ctx.moveTo(-16, 6);
      ctx.lineTo(-18, -6);
      ctx.lineTo(-27, -18); // Upper tail fluke
      ctx.lineTo(-22, -20);
      ctx.lineTo(-16, -12);
      ctx.quadraticCurveTo(-8, -30, 8, -28); // Massive arched dorsal hull
      ctx.quadraticCurveTo(22, -26, 24, -10); // Heavy armored prow
      ctx.quadraticCurveTo(24, 2, 14, 6);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Gilded Crowned Dorsal Turret on whale's back
      ctx.fillStyle = '#fde047';
      ctx.beginPath();
      ctx.moveTo(-5, -26);
      ctx.lineTo(-3, -34);
      ctx.lineTo(1, -29);
      ctx.lineTo(4, -35);
      ctx.lineTo(7, -28);
      ctx.lineTo(10, -33);
      ctx.lineTo(11, -25);
      ctx.closePath();
      ctx.fill();
      // Armored belly ribs & gleaming eye
      ctx.strokeStyle = 'rgba(255,255,255,0.65)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(-6, -10); ctx.lineTo(14, -10);
      ctx.moveTo(-4, -4);  ctx.lineTo(12, -4);
      ctx.stroke();
      ctx.fillStyle = '#fde047';
      ctx.beginPath();
      ctx.arc(16, -16, 2.8, 0, Math.PI * 2);
      ctx.fill();
    }

    // 4. Crisp Count Tag anchored on front of pedestal (if count provided)
    if (count !== null && count !== undefined) {
      if (opts.flipX) ctx.scale(-1, 1); // keep digits un-mirrored
      var pillW = count >= 100 ? 34 : (count >= 10 ? 27 : 22);
      var pillH = 16;
      var py = 6;
      ctx.fillStyle = '#050a18';
      ctx.strokeStyle = rimCol;
      ctx.lineWidth = 1.7;
      ctx.beginPath();
      if (ctx.roundRect) ctx.roundRect(-pillW * 0.5, py, pillW, pillH, 6);
      else ctx.rect(-pillW * 0.5, py, pillW, pillH);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#ffffff';
      ctx.font = '900 12px Inter, system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(String(count), 0, py + pillH * 0.5 + 0.5);
    }

    ctx.restore();
  }

  // ===== TRUE 3D CUBE DICE + CLASHING MINIATURES BATTLE STAGE RENDERER =====
  var PIP_LAYOUT = {
    1: [[0, 0]],
    2: [[-0.52, -0.52], [0.52, 0.52]],
    3: [[-0.52, -0.52], [0, 0], [0.52, 0.52]],
    4: [[-0.52, -0.52], [0.52, -0.52], [-0.52, 0.52], [0.52, 0.52]],
    5: [[-0.52, -0.52], [0.52, -0.52], [0, 0], [-0.52, 0.52], [0.52, 0.52]],
    6: [[-0.52, -0.55], [0.52, -0.55], [-0.52, 0], [0.52, 0], [-0.52, 0.55], [0.52, 0.55]]
  };

  var CUBE_FACES = [
    { n: [0, 0, 1],  u: [1, 0, 0],  v: [0, 1, 0] },
    { n: [0, 0, -1], u: [-1, 0, 0], v: [0, 1, 0] },
    { n: [1, 0, 0],  u: [0, 0, -1], v: [0, 1, 0] },
    { n: [-1, 0, 0], u: [0, 0, 1],  v: [0, 1, 0] },
    { n: [0, -1, 0], u: [1, 0, 0],  v: [0, 0, 1] },
    { n: [0, 1, 0],  u: [1, 0, 0],  v: [0, 0, -1] }
  ];

  function rotVec(v, rx, ry, rz) {
    var x = v[0], y = v[1], z = v[2];
    var cx = Math.cos(rx), sx = Math.sin(rx);
    var y1 = y * cx - z * sx, z1 = y * sx + z * cx;
    var cy = Math.cos(ry), sy = Math.sin(ry);
    var x2 = x * cy + z1 * sy, z2 = -x * sy + z1 * cy;
    var cz = Math.cos(rz), sz = Math.sin(rz);
    return [x2 * cz - y1 * sz, x2 * sz + y1 * cz, z2];
  }

  function draw3DDie(ctx, cx, cy, halfSize, val, isRed, rx, ry, rz, bounceY, won, lost) {
    var fov = 280;
    var s = halfSize;
    var by = cy - bounceY;

    ctx.save();
    var shScale = Math.max(0.55, 1 - bounceY / 70);
    ctx.fillStyle = 'rgba(0,0,0,' + (0.52 * shScale).toFixed(2) + ')';
    ctx.beginPath();
    ctx.ellipse(cx + 3, cy + s * 0.95, s * 1.12 * shScale, s * 0.44 * shScale, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    var opp = 7 - val;
    var sideVals = [1, 2, 3, 4, 5, 6].filter(function (v) { return v !== val && v !== opp; });
    var faceVals = [val, opp, sideVals[0], sideVals[1], sideVals[2], sideVals[3]];

    var facesToDraw = [];
    for (var f = 0; f < 6; f++) {
      var fd = CUBE_FACES[f];
      var rn = rotVec(fd.n, rx, ry, rz);
      if (rn[2] <= 0.02) continue;
      var corners3 = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(function (c) {
        var px = (fd.n[0] + c[0] * fd.u[0] + c[1] * fd.v[0]) * s;
        var py = (fd.n[1] + c[0] * fd.u[1] + c[1] * fd.v[1]) * s;
        var pz = (fd.n[2] + c[0] * fd.u[2] + c[1] * fd.v[2]) * s;
        var r = rotVec([px, py, pz], rx, ry, rz);
        var persp = fov / (fov - r[2]);
        return [cx + r[0] * persp, by + r[1] * persp, r[2]];
      });
      var avgZ = (corners3[0][2] + corners3[1][2] + corners3[2][2] + corners3[3][2]) * 0.25;
      var light = Math.max(0.28, Math.min(1.0, 0.55 + rn[2] * 0.35 - rn[1] * 0.25 - rn[0] * 0.15));
      facesToDraw.push({ val: faceVals[f], corners: corners3, avgZ: avgZ, light: light, fd: fd, rn: rn });
    }
    facesToDraw.sort(function (a, b) { return a.avgZ - b.avgZ; });

    for (var i = 0; i < facesToDraw.length; i++) {
      var face = facesToDraw[i];
      var pts = face.corners;
      var l = face.light;
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(pts[0][0], pts[0][1]);
      ctx.lineTo(pts[1][0], pts[1][1]);
      ctx.lineTo(pts[2][0], pts[2][1]);
      ctx.lineTo(pts[3][0], pts[3][1]);
      ctx.closePath();

      if (isRed) {
        ctx.fillStyle = 'rgb(' + Math.min(255, Math.round(224 * l + 18)) + ',' + Math.min(255, Math.round(32 * l + 6)) + ',' + Math.min(255, Math.round(40 * l + 8)) + ')';
      } else {
        var wv = Math.round(240 * l + 14);
        ctx.fillStyle = 'rgb(' + Math.min(255, wv) + ',' + Math.min(255, Math.round(wv * 0.98)) + ',' + Math.min(255, Math.round(wv * 0.93)) + ')';
      }
      ctx.fill();
      ctx.lineWidth = 1.5;
      ctx.strokeStyle = isRed ? 'rgba(255,220,175,0.52)' : 'rgba(15,23,42,0.38)';
      ctx.stroke();

      var pips = PIP_LAYOUT[face.val] || PIP_LAYOUT[1];
      var pipColor = isRed ? '#fffbeb' : '#0f172a';
      for (var p = 0; p < pips.length; p++) {
        var pu = pips[p][0], pv = pips[p][1];
        var px = (face.fd.n[0] * 1.01 + pu * face.fd.u[0] + pv * face.fd.v[0]) * s;
        var py = (face.fd.n[1] * 1.01 + pu * face.fd.u[1] + pv * face.fd.v[1]) * s;
        var pz = (face.fd.n[2] * 1.01 + pu * face.fd.u[2] + pv * face.fd.v[2]) * s;
        var rp = rotVec([px, py, pz], rx, ry, rz);
        var persp = fov / (fov - rp[2]);
        var sx = cx + rp[0] * persp;
        var sy = by + rp[1] * persp;
        var pr = Math.max(2.3, s * 0.195 * persp * Math.sqrt(Math.max(0.35, face.rn[2])));
        ctx.fillStyle = pipColor;
        ctx.beginPath();
        ctx.arc(sx, sy, pr, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    if (won || lost) {
      ctx.save();
      ctx.strokeStyle = won ? '#f0b93a' : 'rgba(248,113,113,0.45)';
      ctx.lineWidth = won ? 2.6 : 1.5;
      if (won) { ctx.shadowColor = '#f0b93a'; ctx.shadowBlur = 14; }
      ctx.beginPath();
      ctx.arc(cx, by, s * 1.4, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
  }

  function render3DDiceTray(canvas, battle, rollProgress, stageMeta) {
    if (!canvas) return;
    var rect = canvas.getBoundingClientRect();
    var w = Math.max(260, Math.round(rect.width || 480));
    var h = Math.max(96, Math.round(rect.height || 126));
    var dpr = Math.min(2, window.devicePixelRatio || 1);
    if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
    }
    var ctx = canvas.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    // Rich felt table with gold arena lighting
    var bg = ctx.createRadialGradient(w * 0.5, h * 0.45, 12, w * 0.5, h * 0.5, w * 0.65);
    bg.addColorStop(0, '#163b2c');
    bg.addColorStop(0.62, '#0c231b');
    bg.addColorStop(1, '#061311');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    ctx.strokeStyle = 'rgba(240,185,58,0.34)';
    ctx.lineWidth = 1.6;
    ctx.strokeRect(4, 4, w - 8, h - 8);

    var showFigs = !!(stageMeta && stageMeta.atkOwner && stageMeta.defOwner && w >= 360);
    var t = Math.max(0, Math.min(1, rollProgress));
    var settled = t >= 0.99;

    // Clashing Tabletop Miniatures on left & right flanks of the prominent Battle Stage!
    if (showFigs) {
      var lunge = t < 0.5 ? Math.sin(t * Math.PI * 2) * 14 : (1 - t) * 8;
      var atkTier = stageMeta.atkTroops >= 10 ? 'whale' : (stageMeta.atkTroops >= 5 ? 'spread' : 'contract');
      var defTier = stageMeta.defTroops >= 10 ? 'whale' : (stageMeta.defTroops >= 5 ? 'spread' : 'contract');
      drawMiniatureFigure(ctx, 44 + Math.max(0, lunge), h * 0.66, atkTier, stageMeta.atkOwner, stageMeta.atkTroops, 1.05, { finish: stageMeta.finish });
      drawMiniatureFigure(ctx, w - 44 - Math.max(0, lunge * 0.6), h * 0.66, defTier, stageMeta.defOwner, stageMeta.defTroops, 1.05, { finish: stageMeta.finish, flipX: true });
    }

    var leftBound = showFigs ? 88 : 10;
    var rightBound = showFigs ? w - 88 : w - 10;
    var innerW = rightBound - leftBound;
    var midX = leftBound + innerW * 0.57;

    ctx.strokeStyle = 'rgba(240,185,58,0.28)';
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.moveTo(midX, 12);
    ctx.lineTo(midX, h - 12);
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.font = '800 10px Inter, system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(252,165,165,0.92)';
    ctx.fillText('ATTACK DICE (RED)', leftBound + innerW * 0.28, 17);
    ctx.fillStyle = 'rgba(226,232,240,0.92)';
    ctx.fillText('DEFENSE DICE (WHITE)', leftBound + innerW * 0.79, 17);

    var atkDice = (battle && battle.atkDice && battle.atkDice.length) ? battle.atkDice : [6, 5, 4];
    var defDice = (battle && battle.defDice && battle.defDice.length) ? battle.defDice : [5, 3];
    var comps = (battle && battle.comparisons) ? battle.comparisons : [];
    var dieSize = Math.min(22, Math.max(15, h * 0.185));
    var cy = h * 0.58;

    // Attack 3D cubes
    var atkSpan = Math.min(innerW * 0.50, atkDice.length * (dieSize * 2.9));
    var atkStart = (leftBound + innerW * 0.28) - atkSpan * 0.5 + atkSpan / (atkDice.length * 2);
    for (var i = 0; i < atkDice.length; i++) {
      var ax = atkStart + i * (atkSpan / atkDice.length);
      var spin = (1 - t) * (1 - t);
      var bounce = Math.abs(Math.sin(t * Math.PI * 3)) * (1 - t) * 28;
      var comp = comps[i];
      draw3DDie(ctx, ax, cy, dieSize, atkDice[i], true, 0.26 + spin * (9.5 + i * 2.1), -0.30 + spin * (11.2 - i * 1.7), spin * (4.5 + i), bounce, settled && comp && comp.atkWin, settled && comp && !comp.atkWin);
    }

    // Defense 3D cubes
    var defSpan = Math.min(innerW * 0.36, defDice.length * (dieSize * 3.0));
    var defStart = (leftBound + innerW * 0.79) - defSpan * 0.5 + defSpan / (defDice.length * 2);
    for (var j = 0; j < defDice.length; j++) {
      var dx = defStart + j * (defSpan / defDice.length);
      var spinD = (1 - t) * (1 - t);
      var bounceD = Math.abs(Math.sin(t * Math.PI * 3 + 0.6)) * (1 - t) * 26;
      var compD = comps[j];
      draw3DDie(ctx, dx, cy, dieSize, defDice[j], false, 0.26 + spinD * (10.4 + j * 2.4), 0.28 + spinD * (-10.8 + j * 1.9), spinD * (-3.8 - j), bounceD, settled && compD && !compD.atkWin, settled && compD && compD.atkWin);
    }

    // Dramatic impact starburst at VS center during clash!
    if (battle && t > 0.12 && t < 0.96) {
      var burstAlpha = Math.sin(t * Math.PI);
      ctx.save();
      ctx.globalAlpha = Math.min(0.95, burstAlpha * 1.15);
      var grad = ctx.createRadialGradient(midX, cy, 2, midX, cy, 42 * burstAlpha + 12);
      grad.addColorStop(0, '#ffffff');
      grad.addColorStop(0.35, '#fde047');
      grad.addColorStop(0.75, 'rgba(239,68,68,0.45)');
      grad.addColorStop(1, 'rgba(239,68,68,0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(midX, cy, 42 * burstAlpha + 12, 0, Math.PI * 2);
      ctx.fill();
      for (var s = 0; s < 14; s++) {
        var ang = (s / 14) * Math.PI * 2 + t * 4;
        var rad = 10 + t * 68;
        ctx.fillStyle = s % 2 === 0 ? '#fde047' : '#f87171';
        ctx.beginPath();
        ctx.arc(midX + Math.cos(ang) * rad, cy + Math.sin(ang) * rad * 0.6, 3.0, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
  }

  // ===== VICTORY CEREMONY CONFETTI & GOLD STARBURST ENGINE =====
  function startVictoryConfetti(canvas) {
    if (!canvas) return function () {};
    var ctx = canvas.getContext('2d');
    var raf = 0;
    var alive = true;
    var pieces = [];
    var colors = ['#f0b93a', '#fde047', '#ffffff', '#38bdf8', '#22c55e', '#f97316'];

    function resize() {
      var r = canvas.getBoundingClientRect();
      var w = Math.max(300, Math.round(r.width || 620));
      var h = Math.max(300, Math.round(r.height || 520));
      var dpr = Math.min(2, window.devicePixelRatio || 1);
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      return { w: w, h: h, dpr: dpr };
    }

    var dim = resize();
    for (var i = 0; i < 85; i++) {
      pieces.push({
        x: Math.random() * dim.w,
        y: Math.random() * dim.h * 0.75 - 30,
        vx: (Math.random() - 0.5) * 90,
        vy: 55 + Math.random() * 115,
        w: 6 + Math.random() * 7,
        h: 4 + Math.random() * 5,
        rot: Math.random() * Math.PI * 2,
        vrot: (Math.random() - 0.5) * 8,
        col: colors[i % colors.length]
      });
    }

    var last = performance.now();
    var started = last;
    function tick(now) {
      if (!alive) return;
      var dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      var elapsed = Math.max(0, now - started);
      ctx.setTransform(dim.dpr, 0, 0, dim.dpr, 0, 0);
      ctx.clearRect(0, 0, dim.w, dim.h);
      if (elapsed >= 1200) { alive = false; raf = 0; return; }

      // Radial golden celebration rays behind top trophy
      ctx.save();
      ctx.translate(dim.w * 0.5, 68);
      ctx.rotate(now * 0.00035);
      for (var r = 0; r < 12; r++) {
        ctx.rotate((Math.PI * 2) / 12);
        ctx.fillStyle = 'rgba(240, 185, 58, 0.075)';
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(-18, -220);
        ctx.lineTo(18, -220);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();

      // Confetti ribbons
      for (var i = 0; i < pieces.length; i++) {
        var p = pieces[i];
        p.vy += 900 * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.rot += p.vrot * dt;
        if (p.y > dim.h + 15) continue;
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.fillStyle = p.col;
        ctx.globalAlpha = 0.88 * Math.max(0, 1 - elapsed / 1200);
        ctx.fillRect(-p.w * 0.5, -p.h * 0.5, p.w, p.h);
        ctx.restore();
      }

      raf = requestAnimationFrame(tick);
    }
    raf = requestAnimationFrame(tick);
    return function () { alive = false; if (raf) cancelAnimationFrame(raf); };
  }

  // ===== MAIN WORLD MAP + TABLETOP MINIATURES + VFX RENDERER =====
  function createRenderer(canvas) {
    var ctx = canvas.getContext('2d');
    var dpr = Math.min(2, window.devicePixelRatio || 1);
    var viewW = 1200, viewH = 680;
    var cam = { x: 0, y: 0, scale: 1, minScale: 0.45, maxScale: 3.0, fitScale: 1 };

    var terrainImg = new Image();
    var terrainReady = false;
    var terrainCanvas = null;
    var activeMapTheme = 'obsidian';
    var activePieceFinish = 'classic';

    function rebuildTerrainCache() {
      if (!terrainReady) return;
      if (!terrainCanvas) {
        terrainCanvas = document.createElement('canvas');
        terrainCanvas.width = M.MAP_W;
        terrainCanvas.height = M.MAP_H;
      }
      var tctx = terrainCanvas.getContext('2d');
      tctx.clearRect(0, 0, M.MAP_W, M.MAP_H);
      var theme = (M.MAP_THEMES || []).find(function (m) { return m.id === activeMapTheme; }) || { oceanFilter: 'none' };
      tctx.save();
      if (theme.oceanFilter && theme.oceanFilter !== 'none') tctx.filter = theme.oceanFilter;
      tctx.drawImage(terrainImg, 0, 0, M.MAP_W, M.MAP_H);
      tctx.restore();
    }

    terrainImg.onload = function () { terrainReady = true; rebuildTerrainCache(); };
    terrainImg.src = M.TERRAIN_URL + '?v=3';

    var ui = {
      state: null, hoverId: null, selectedId: null, targetId: null,
      validTargets: {}, validFortify: {}, highlightOwned: false, mobileMode: false
    };

    var marches = [], particles = [], popups = [], sweeps = [], banners = [], threats = [], flashes = [];
    var shake = { mag: 0, x: 0, y: 0 };
    var rafId = 0;
    var lastTime = performance.now();

    function fitToViewport(autoMobileFocus) {
      var rect = canvas.getBoundingClientRect();
      viewW = Math.max(260, Math.round(rect.width));
      viewH = Math.max(200, Math.round(rect.height));
      dpr = Math.min(2, window.devicePixelRatio || 1);
      canvas.width = Math.round(viewW * dpr);
      canvas.height = Math.round(viewH * dpr);
      ui.mobileMode = viewW < 640;

      var sx = viewW / M.MAP_W;
      var sy = viewH / M.MAP_H;
      cam.fitScale = Math.min(sx, sy);
      cam.minScale = cam.fitScale * 0.92;

      if (ui.mobileMode && autoMobileFocus) {
        // Fill viewport height generously on phone so territories, miniatures & labels are BIG and readable!
        cam.scale = Math.max(sy * 1.06, cam.fitScale * 1.85);
        // Center on Europe/Atlantic/North America action hub (or human's average region)
        var cx = 620, cy = 380;
        if (ui.state && ui.state.territories) {
          var xs = 0, ys = 0, n = 0;
          M.TERRITORIES.forEach(function (t) {
            if (ui.state.territories[t.id].owner === 0) { xs += t.cx; ys += t.cy; n++; }
          });
          if (n > 0) { cx = xs / n; cy = ys / n; }
        }
        cam.x = viewW * 0.5 - cx * cam.scale;
        cam.y = viewH * 0.5 - cy * cam.scale;
        clampCam();
      } else {
        cam.scale = cam.fitScale;
        cam.x = (viewW - M.MAP_W * cam.scale) * 0.5;
        cam.y = (viewH - M.MAP_H * cam.scale) * 0.5;
      }
    }

    function clampCam() {
      var mw = M.MAP_W * cam.scale;
      var mh = M.MAP_H * cam.scale;
      if (mw <= viewW) cam.x = (viewW - mw) * 0.5;
      else cam.x = Math.min(20, Math.max(viewW - mw - 20, cam.x));
      if (mh <= viewH) cam.y = (viewH - mh) * 0.5;
      else cam.y = Math.min(20, Math.max(viewH - mh - 20, cam.y));
    }

    function zoomAt(factor, clientX, clientY) {
      var rect = canvas.getBoundingClientRect();
      var sx = (clientX !== undefined ? clientX - rect.left : viewW * 0.5);
      var sy = (clientY !== undefined ? clientY - rect.top : viewH * 0.5);
      var beforeX = (sx - cam.x) / cam.scale;
      var beforeY = (sy - cam.y) / cam.scale;
      cam.scale = Math.max(cam.minScale, Math.min(cam.maxScale, cam.scale * factor));
      cam.x = sx - beforeX * cam.scale;
      cam.y = sy - beforeY * cam.scale;
      clampCam();
    }

    function panBy(dx, dy) { cam.x += dx; cam.y += dy; clampCam(); }

    function screenToMap(clientX, clientY) {
      var rect = canvas.getBoundingClientRect();
      return { x: (clientX - rect.left - cam.x) / cam.scale, y: (clientY - rect.top - cam.y) / cam.scale };
    }

    function mapToScreen(mx, my) {
      var rect = canvas.getBoundingClientRect();
      return { x: rect.left + cam.x + mx * cam.scale, y: rect.top + cam.y + my * cam.scale };
    }

    function setCosmetics(pieceFinish, mapTheme) {
      if (pieceFinish) activePieceFinish = pieceFinish;
      if (mapTheme && mapTheme !== activeMapTheme) { activeMapTheme = mapTheme; rebuildTerrainCache(); }
    }

    function spawnMarch(fromId, toId, color, count, kind) {
      var a = M.BY_ID[fromId], b = M.BY_ID[toId];
      if (!a || !b) return;
      var pieces = Math.max(1, Math.min(4, count || 2));
      for (var i = 0; i < pieces; i++) {
        marches.push({ ax: a.cx, ay: a.cy, bx: b.cx, by: b.cy, color: color || '#f0b93a', kind: kind || 'attack', t: -i * 0.08, dur: 0.45 });
      }
    }

    function spawnClash(toId, atkColor, defColor, atkLoss, defLoss, conquered, hedgeTriggered) {
      var t = M.BY_ID[toId];
      if (!t) return;
      shake.mag = Math.max(shake.mag, conquered ? 16 : 11);
      flashes.push({ x: t.cx, y: t.cy, color: conquered ? '#fde047' : '#ef4444', life: 0, maxLife: 0.45 });

      var sparkCount = conquered ? 46 : 32;
      for (var i = 0; i < sparkCount; i++) {
        var ang = Math.random() * Math.PI * 2;
        var spd = 70 + Math.random() * (conquered ? 230 : 175);
        particles.push({
          x: t.cx, y: t.cy,
          vx: Math.cos(ang) * spd, vy: Math.sin(ang) * spd - 26,
          r: 3.2 + Math.random() * 5.2,
          color: hedgeTriggered ? '#f0b93a' : (i % 3 === 0 ? '#fde047' : (i % 2 === 0 ? atkColor : '#ffffff')),
          life: 0, maxLife: 0.5 + Math.random() * 0.35
        });
      }

      if (defLoss > 0) popups.push({ x: t.cx + 26, y: t.cy - 30, text: '-' + defLoss, color: '#fde047', life: 0, maxLife: 1.15 });
      if (atkLoss > 0) popups.push({ x: t.cx - 28, y: t.cy - 22, text: '-' + atkLoss, color: '#fca5a5', life: 0, maxLife: 1.15 });
      if (hedgeTriggered) popups.push({ x: t.cx, y: t.cy - 50, text: '🛡️ HEDGE!', color: '#f0b93a', life: 0, maxLife: 1.25 });
      if (conquered) {
        sweeps.push({ terrId: toId, color: atkColor, life: 0, maxLife: 0.9 });
        spawnBanner(t.name.toUpperCase() + ' CAPTURED!', 'Market seized — advance Contracts', atkColor);
      }
    }

    function spawnDeployPulse(terrId, color, amt) {
      var t = M.BY_ID[terrId];
      if (!t) return;
      sweeps.push({ terrId: terrId, color: color, life: 0, maxLife: 0.55 });
      popups.push({ x: t.cx, y: t.cy - 36, text: '+' + amt, color: '#86efac', life: 0, maxLife: 0.95 });
    }

    function spawnBanner(title, subtitle, color) {
      banners = [{ title: title, subtitle: subtitle || '', color: color || '#f0b93a', life: 0, maxLife: 2.3 }];
    }

    function spawnThreat(fromId, toId) {
      var a = M.BY_ID[fromId], b = M.BY_ID[toId];
      if (!a || !b) return;
      threats.push({ ax: a.cx, ay: a.cy, bx: b.cx, by: b.cy, life: 0, maxLife: 0.85 });
    }

    function tracePoly(poly) {
      if (!poly || poly.length < 3) return;
      ctx.moveTo(poly[0][0], poly[0][1]);
      for (var i = 1; i < poly.length; i++) ctx.lineTo(poly[i][0], poly[i][1]);
      ctx.closePath();
    }

    function drawSeaLanes(now) {
      var dashOffset = -(now * 0.024) % 24;
      ctx.save();
      ctx.lineCap = 'round';
      for (var i = 0; i < M.SEA_LANES.length; i++) {
        var lane = M.SEA_LANES[i];
        var a = M.BY_ID[lane.a], b = M.BY_ID[lane.b];
        if (!a || !b) continue;
        ctx.strokeStyle = 'rgba(240, 185, 58, 0.36)';
        ctx.lineWidth = 2.0;
        ctx.setLineDash([7, 7]);
        ctx.lineDashOffset = dashOffset;
        if (lane.wrap) {
          ctx.beginPath();
          ctx.moveTo(a.cx, a.cy); ctx.lineTo(18, a.cy - 6);
          ctx.moveTo(b.cx, b.cy); ctx.lineTo(M.MAP_W - 18, b.cy - 6);
          ctx.stroke();
          ctx.setLineDash([]);
          ctx.fillStyle = '#f0b93a';
          ctx.font = '700 11px Inter, system-ui, sans-serif';
          ctx.textAlign = 'left'; ctx.fillText('◀ PACIFIC LANE', 16, a.cy - 14);
          ctx.textAlign = 'right'; ctx.fillText('PACIFIC LANE ▶', M.MAP_W - 16, b.cy - 14);
        } else {
          var mx = (a.cx + b.cx) * 0.5, my = (a.cy + b.cy) * 0.5;
          var curve = Math.hypot(b.cx - a.cx, b.cy - a.cy) > 180 ? -24 : -8;
          ctx.beginPath(); ctx.moveTo(a.cx, a.cy); ctx.quadraticCurveTo(mx, my + curve, b.cx, b.cy); ctx.stroke();
        }
      }
      ctx.setLineDash([]);
      ctx.restore();
    }

    function drawTerritories(now) {
      var st = ui.state;
      var pulse = 0.5 + 0.5 * Math.sin(now * 0.0065);
      var theme = (M.MAP_THEMES || []).find(function (m) { return m.id === activeMapTheme; }) || { borderColor: 'rgba(240,185,58,0.62)' };

      for (var i = 0; i < M.TERRITORIES.length; i++) {
        var t = M.TERRITORIES[i];
        var td = st && st.territories ? st.territories[t.id] : null;
        var owner = td && td.owner >= 0 && st.players[td.owner] ? st.players[td.owner] : null;
        var isHover = ui.hoverId === t.id;
        var isSel = ui.selectedId === t.id;
        var isTarget = ui.targetId === t.id;
        var isValidAtk = !!ui.validTargets[t.id];
        var isValidFort = !!ui.validFortify[t.id];

        ctx.save();
        ctx.beginPath();
        var polys = t.polys || [t.poly];
        for (var p = 0; p < polys.length; p++) tracePoly(polys[p]);

        // Translucent tint (0.29 base) lets high-relief mountains & hillshading pop vividly underneath!
        if (owner) {
          ctx.fillStyle = owner.fill;
          ctx.globalAlpha = isSel ? 0.48 : (isHover ? 0.40 : (isValidAtk ? 0.34 + pulse * 0.14 : 0.28));
          ctx.fill();
        } else {
          var cont = M.CONT_BY_ID[t.continent];
          ctx.fillStyle = cont ? cont.tint : '#475569';
          ctx.globalAlpha = isHover ? 0.38 : 0.20;
          ctx.fill();
        }

        ctx.globalAlpha = 1;
        if (isSel) {
          ctx.lineWidth = 3.4; ctx.strokeStyle = '#fde047'; ctx.shadowColor = '#f0b93a'; ctx.shadowBlur = 14;
        } else if (isTarget) {
          ctx.lineWidth = 3.4; ctx.strokeStyle = '#f87171'; ctx.shadowColor = '#ef4444'; ctx.shadowBlur = 16;
        } else if (isValidAtk) {
          ctx.lineWidth = 2.6; ctx.strokeStyle = 'rgba(252,165,165,' + (0.68 + pulse * 0.32).toFixed(2) + ')'; ctx.shadowColor = '#ef4444'; ctx.shadowBlur = 10;
        } else if (isValidFort) {
          ctx.lineWidth = 2.6; ctx.strokeStyle = 'rgba(134,239,172,' + (0.68 + pulse * 0.32).toFixed(2) + ')'; ctx.shadowColor = '#22c55e'; ctx.shadowBlur = 10;
        } else if (isHover) {
          ctx.lineWidth = 2.4; ctx.strokeStyle = '#fde047';
        } else {
          ctx.lineWidth = 1.6;
          ctx.strokeStyle = owner ? owner.light : theme.borderColor;
          ctx.globalAlpha = 0.68;
        }
        ctx.stroke();
        ctx.restore();
      }
    }

    function drawTabletopMiniature(t, td, owner, isSel, isHover, isHedged, now) {
      var count = td ? td.troops : 0;
      if (count <= 0) return;
      var tier = count >= 10 ? 'whale' : (count >= 5 ? 'spread' : 'contract');
      var sc = (isSel ? 1.15 : (isHover ? 1.08 : 1.0)) * (ui.mobileMode ? 1.05 : 1.04);
      var bob = isSel ? Math.sin(now * 0.008) * 2.5 : 0;

      if (isHedged) {
        var hp = 0.65 + 0.35 * Math.sin(now * 0.007);
        ctx.save();
        ctx.translate(t.cx, t.cy - bob);
        ctx.strokeStyle = 'rgba(240,185,58,' + hp.toFixed(2) + ')';
        ctx.fillStyle = 'rgba(240,185,58,0.16)';
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        for (var h = 0; h < 6; h++) {
          var ha = (h / 6) * Math.PI * 2 - Math.PI / 6;
          var hx = Math.cos(ha) * 29, hy = Math.sin(ha) * 24 - 8;
          if (h === 0) ctx.moveTo(hx, hy); else ctx.lineTo(hx, hy);
        }
        ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.restore();
      }

      drawMiniatureFigure(ctx, t.cx, t.cy - bob, tier, owner, count, sc, { finish: activePieceFinish });

      if (td && td.isCapital) {
        ctx.save();
        ctx.fillStyle = '#fde047';
        ctx.font = '800 14px Inter, system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('★', t.cx, t.cy - bob - (tier === 'whale' ? 38 : 30));
        ctx.restore();
      }
    }

    function drawTerritoryLabels() {
      ctx.save();
      ctx.font = ui.mobileMode ? '800 11.5px Inter, system-ui, sans-serif' : '700 11.5px Inter, system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';
      for (var i = 0; i < M.TERRITORIES.length; i++) {
        var t = M.TERRITORIES[i];
        var lbl = t.short || t.name;
        var ly = t.cy + 25;
        ctx.lineWidth = 3.5;
        ctx.strokeStyle = 'rgba(3, 7, 18, 0.95)';
        ctx.strokeText(lbl, t.cx, ly);
        ctx.fillStyle = ui.hoverId === t.id || ui.selectedId === t.id ? '#fde047' : 'rgba(248, 250, 252, 0.95)';
        ctx.fillText(lbl, t.cx, ly);
      }
      ctx.restore();
    }

    function drawContinentCartouches() {
      var st = ui.state;
      ctx.save();
      for (var i = 0; i < M.CONTINENTS.length; i++) {
        var c = M.CONTINENTS[i];
        var pos = c.labelPos;
        var ctrlOwner = null;
        if (st && st.territories) {
          var list = M.CONT_TERRITORIES[c.id];
          var o0 = st.territories[list[0]].owner;
          if (o0 >= 0 && list.every(function (id) { return st.territories[id].owner === o0; })) ctrlOwner = st.players[o0];
        }
        var bw = 152, bh = 36;
        var bx = pos[0] - bw * 0.5, by = pos[1] - bh * 0.5;
        ctx.fillStyle = 'rgba(5, 10, 24, 0.90)';
        ctx.strokeStyle = ctrlOwner ? ctrlOwner.fill : 'rgba(240, 185, 58, 0.56)';
        ctx.lineWidth = ctrlOwner ? 2.2 : 1.3;
        ctx.beginPath();
        if (ctx.roundRect) ctx.roundRect(bx, by, bw, bh, 8);
        else ctx.rect(bx, by, bw, bh);
        ctx.fill(); ctx.stroke();

        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillStyle = '#fde047'; ctx.font = '800 11px Inter, system-ui, sans-serif';
        ctx.fillText(c.name.toUpperCase() + ' +' + c.bonus, pos[0], pos[1] - 6);
        ctx.fillStyle = ctrlOwner ? ctrlOwner.light : 'rgba(203, 213, 225, 0.85)';
        ctx.font = '600 9.5px Inter, system-ui, sans-serif';
        ctx.fillText(ctrlOwner ? ('Controlled: ' + ctrlOwner.name) : c.subtitle, pos[0], pos[1] + 8);
      }
      ctx.restore();
    }

    function drawAttackVector(now) {
      if (!ui.selectedId || !ui.targetId) return;
      var a = M.BY_ID[ui.selectedId], b = M.BY_ID[ui.targetId];
      if (!a || !b) return;
      var dx = b.cx - a.cx, dy = b.cy - a.cy;
      if (Math.hypot(dx, dy) < 10) return;
      ctx.save();
      ctx.strokeStyle = '#ef4444'; ctx.lineWidth = 4.5;
      ctx.shadowColor = '#ef4444'; ctx.shadowBlur = 16;
      ctx.setLineDash([12, 8]); ctx.lineDashOffset = -(now * 0.09) % 20;
      ctx.beginPath(); ctx.moveTo(a.cx, a.cy); ctx.lineTo(b.cx, b.cy); ctx.stroke();
      ctx.setLineDash([]);
      var ang = Math.atan2(dy, dx);
      var ax = b.cx - Math.cos(ang) * 28, ay = b.cy - Math.sin(ang) * 28;
      ctx.fillStyle = '#fde047';
      ctx.beginPath();
      ctx.moveTo(b.cx - Math.cos(ang) * 14, b.cy - Math.sin(ang) * 14);
      ctx.lineTo(ax - Math.cos(ang - 0.5) * 15, ay - Math.sin(ang - 0.5) * 15);
      ctx.lineTo(ax - Math.cos(ang + 0.5) * 15, ay - Math.sin(ang + 0.5) * 15);
      ctx.closePath(); ctx.fill();
      ctx.restore();
    }

    function drawVfx(dt) {
      // Impact cannon flashes
      for (var fl = flashes.length - 1; fl >= 0; fl--) {
        var f = flashes[fl];
        f.life += dt;
        var fp = f.life / f.maxLife;
        if (fp >= 1) { flashes.splice(fl, 1); continue; }
        ctx.save();
        var r = 18 + fp * 68;
        var g = ctx.createRadialGradient(f.x, f.y, 2, f.x, f.y, r);
        g.addColorStop(0, 'rgba(255,255,255,' + ((1 - fp) * 0.95).toFixed(2) + ')');
        g.addColorStop(0.4, 'rgba(253,224,71,' + ((1 - fp) * 0.85).toFixed(2) + ')');
        g.addColorStop(0.75, 'rgba(239,68,68,' + ((1 - fp) * 0.55).toFixed(2) + ')');
        g.addColorStop(1, 'rgba(239,68,68,0)');
        ctx.fillStyle = g;
        ctx.beginPath(); ctx.arc(f.x, f.y, r, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
      }

      for (var s = sweeps.length - 1; s >= 0; s--) {
        var sw = sweeps[s]; sw.life += dt;
        var p = sw.life / sw.maxLife;
        if (p >= 1) { sweeps.splice(s, 1); continue; }
        var t = M.BY_ID[sw.terrId]; if (!t) continue;
        ctx.save();
        ctx.strokeStyle = sw.color; ctx.globalAlpha = (1 - p) * 0.9;
        ctx.lineWidth = 6 * (1 - p) + 2;
        ctx.beginPath(); ctx.arc(t.cx, t.cy, 18 + p * 86, 0, Math.PI * 2); ctx.stroke();
        ctx.restore();
      }

      for (var th = threats.length - 1; th >= 0; th--) {
        var tr = threats[th]; tr.life += dt;
        var tp = tr.life / tr.maxLife;
        if (tp >= 1) { threats.splice(th, 1); continue; }
        ctx.save();
        ctx.strokeStyle = '#ef4444'; ctx.lineWidth = 4; ctx.globalAlpha = (1 - tp) * 0.92;
        ctx.setLineDash([8, 6]);
        ctx.beginPath(); ctx.moveTo(tr.ax, tr.ay); ctx.lineTo(tr.bx, tr.by); ctx.stroke();
        ctx.setLineDash([]);
        ctx.beginPath(); ctx.arc(tr.bx, tr.by, 38 - tp * 14, 0, Math.PI * 2); ctx.stroke();
        ctx.restore();
      }

      for (var m = marches.length - 1; m >= 0; m--) {
        var mc = marches[m]; mc.t += dt / mc.dur;
        if (mc.t < 0) continue;
        if (mc.t >= 1) { marches.splice(m, 1); continue; }
        var e = mc.t < 0.5 ? 2 * mc.t * mc.t : 1 - Math.pow(-2 * mc.t + 2, 2) / 2;
        var mx = mc.ax + (mc.bx - mc.ax) * e;
        var my = mc.ay + (mc.by - mc.ay) * e - Math.sin(mc.t * Math.PI) * 30;
        ctx.save();
        ctx.fillStyle = mc.color; ctx.strokeStyle = '#fde047'; ctx.lineWidth = 2.2;
        ctx.shadowColor = mc.color; ctx.shadowBlur = 14;
        ctx.beginPath(); ctx.moveTo(mx, my - 12); ctx.lineTo(mx + 10, my + 7); ctx.lineTo(mx - 10, my + 7); ctx.closePath();
        ctx.fill(); ctx.stroke();
        ctx.restore();
      }

      for (var i = particles.length - 1; i >= 0; i--) {
        var pt = particles[i]; pt.life += dt;
        var pp = pt.life / pt.maxLife;
        if (pp >= 1) { particles.splice(i, 1); continue; }
        pt.x += pt.vx * dt; pt.y += pt.vy * dt; pt.vy += 240 * dt;
        ctx.save(); ctx.globalAlpha = 1 - pp; ctx.fillStyle = pt.color;
        ctx.beginPath(); ctx.arc(pt.x, pt.y, pt.r * (1 - pp * 0.45), 0, Math.PI * 2); ctx.fill();
        ctx.restore();
      }

      for (var k = popups.length - 1; k >= 0; k--) {
        var pop = popups[k]; pop.life += dt;
        var kp = pop.life / pop.maxLife;
        if (kp >= 1) { popups.splice(k, 1); continue; }
        ctx.save();
        ctx.globalAlpha = Math.min(1, (1 - kp) * 1.45);
        ctx.font = '900 22px Inter, system-ui, sans-serif';
        ctx.textAlign = 'center'; ctx.lineWidth = 5; ctx.strokeStyle = '#050a18';
        ctx.strokeText(pop.text, pop.x, pop.y - kp * 40);
        ctx.fillStyle = pop.color; ctx.fillText(pop.text, pop.x, pop.y - kp * 40);
        ctx.restore();
      }
    }

    function drawScreenBanners(dt) {
      if (!banners.length) return;
      var b = banners[0]; b.life += dt;
      var p = b.life / b.maxLife;
      if (p >= 1) { banners.shift(); return; }
      var alpha = p < 0.12 ? p / 0.12 : (p > 0.82 ? (1 - p) / 0.18 : 1);
      var bw = Math.min(viewW - 24, 380), bh = 46;
      var bx = (viewW - bw) * 0.5, by = 10;
      ctx.save();
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
      ctx.fillStyle = 'rgba(5, 10, 24, 0.94)'; ctx.strokeStyle = b.color; ctx.lineWidth = 2;
      ctx.shadowColor = b.color; ctx.shadowBlur = 16;
      ctx.beginPath();
      if (ctx.roundRect) ctx.roundRect(bx, by, bw, bh, 10); else ctx.rect(bx, by, bw, bh);
      ctx.fill(); ctx.stroke();
      ctx.shadowBlur = 0; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillStyle = '#fde047'; ctx.font = '800 13.5px Inter, system-ui, sans-serif';
      ctx.fillText(b.title, viewW * 0.5, by + 16);
      if (b.subtitle) {
        ctx.fillStyle = '#e2e8f0'; ctx.font = '600 11px Inter, system-ui, sans-serif';
        ctx.fillText(b.subtitle, viewW * 0.5, by + 33);
      }
      ctx.restore();
    }

    function frame(now) {
      var dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;

      if (shake.mag > 0.15) {
        shake.x = (Math.random() - 0.5) * shake.mag * 2;
        shake.y = (Math.random() - 0.5) * shake.mag * 2;
        shake.mag *= Math.pow(0.025, dt);
      } else { shake.mag = 0; shake.x = 0; shake.y = 0; }

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.fillStyle = '#040915';
      ctx.fillRect(0, 0, viewW, viewH);

      ctx.save();
      ctx.translate(cam.x + shake.x, cam.y + shake.y);
      ctx.scale(cam.scale, cam.scale);

      if (terrainCanvas) ctx.drawImage(terrainCanvas, 0, 0, M.MAP_W, M.MAP_H);
      else { ctx.fillStyle = '#071226'; ctx.fillRect(0, 0, M.MAP_W, M.MAP_H); }

      drawSeaLanes(now);
      drawTerritories(now);
      drawAttackVector(now);

      var st = ui.state;
      if (st && st.territories) {
        for (var i = 0; i < M.TERRITORIES.length; i++) {
          var t = M.TERRITORIES[i];
          var td = st.territories[t.id];
          var owner = td && td.owner >= 0 ? st.players[td.owner] : null;
          var isHedged = !!(st.optionsRules && st.hedges && st.hedges[t.id] && st.hedges[t.id].active);
          drawTabletopMiniature(t, td, owner, ui.selectedId === t.id, ui.hoverId === t.id, isHedged, now);
        }
      }

      drawTerritoryLabels();
      drawContinentCartouches();
      drawVfx(dt);
      ctx.restore();

      drawScreenBanners(dt);
      rafId = requestAnimationFrame(frame);
    }

    function start() {
      fitToViewport(true);
      lastTime = performance.now();
      rafId = requestAnimationFrame(frame);
    }

    function destroy() { if (rafId) cancelAnimationFrame(rafId); rafId = 0; }

    return {
      ui: ui, start: start, destroy: destroy,
      fitToViewport: fitToViewport,
      resetView: function () { fitToViewport(true); },
      zoomAt: zoomAt, panBy: panBy,
      screenToMap: screenToMap, mapToScreen: mapToScreen,
      setCosmetics: setCosmetics,
      spawnMarch: spawnMarch, spawnClash: spawnClash,
      spawnDeployPulse: spawnDeployPulse, spawnBanner: spawnBanner, spawnThreat: spawnThreat
    };
  }

  window.AQRiskRenderer = {
    create: createRenderer,
    render3DDiceTray: render3DDiceTray,
    startVictoryConfetti: startVictoryConfetti
  };
})();
