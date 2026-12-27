/* ApolloQLabs Games — RISK: Options War Room (v2.0 Renderer)
   Natural Earth Pre-Rendered Terrain, Real Tabletop Miniatures (Contract / Spread / Whale),
   Glowing Sea Lanes, Battle VFX & True 3D Perspective-Projected Dice Tray Renderer. */
(function () {
  'use strict';

  var M = window.AQRiskMap;

  // ===== TRUE 3D CUBE DICE RENDERER (CSP-Safe High-DPI Canvas) =====
  var PIP_LAYOUT = {
    1: [[0, 0]],
    2: [[-0.52, -0.52], [0.52, 0.52]],
    3: [[-0.52, -0.52], [0, 0], [0.52, 0.52]],
    4: [[-0.52, -0.52], [0.52, -0.52], [-0.52, 0.52], [0.52, 0.52]],
    5: [[-0.52, -0.52], [0.52, -0.52], [0, 0], [-0.52, 0.52], [0.52, 0.52]],
    6: [[-0.52, -0.55], [0.52, -0.55], [-0.52, 0], [0.52, 0], [-0.52, 0.55], [0.52, 0.55]]
  };

  // Cube faces in local coords: normal, u-axis, v-axis, face value
  var CUBE_FACES = [
    { n: [0, 0, 1],  u: [1, 0, 0],  v: [0, 1, 0],  val: 1 }, // front (+z) -> overridden to target face on settle
    { n: [0, 0, -1], u: [-1, 0, 0], v: [0, 1, 0],  val: 6 },
    { n: [1, 0, 0],  u: [0, 0, -1], v: [0, 1, 0],  val: 2 },
    { n: [-1, 0, 0], u: [0, 0, 1],  v: [0, 1, 0],  val: 5 },
    { n: [0, -1, 0], u: [1, 0, 0],  v: [0, 0, 1],  val: 3 },
    { n: [0, 1, 0],  u: [1, 0, 0],  v: [0, 0, -1], val: 4 }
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
    var fov = 260;
    var s = halfSize;
    var by = cy - bounceY;

    // Soft contact shadow on felt
    ctx.save();
    var shScale = Math.max(0.55, 1 - bounceY / 70);
    ctx.fillStyle = 'rgba(0,0,0,' + (0.48 * shScale).toFixed(2) + ')';
    ctx.beginPath();
    ctx.ellipse(cx + 3, cy + s * 0.92, s * 1.05 * shScale, s * 0.42 * shScale, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Map front face (+z) to rolled value so when settled near (0.28, -0.32, 0) the winning value faces camera cleanly
    var opp = 7 - val;
    var sideVals = [1, 2, 3, 4, 5, 6].filter(function (v) { return v !== val && v !== opp; });
    var faceVals = [val, opp, sideVals[0], sideVals[1], sideVals[2], sideVals[3]];

    var facesToDraw = [];
    for (var f = 0; f < 6; f++) {
      var fd = CUBE_FACES[f];
      var rn = rotVec(fd.n, rx, ry, rz);
      if (rn[2] <= 0.02) continue; // back-face cull
      var ru = rotVec(fd.u, rx, ry, rz);
      var rv = rotVec(fd.v, rx, ry, rz);
      var corners3 = [
        [-1, -1], [1, -1], [1, 1], [-1, 1]
      ].map(function (c) {
        var px = (fd.n[0] + c[0] * fd.u[0] + c[1] * fd.v[0]) * s;
        var py = (fd.n[1] + c[0] * fd.u[1] + c[1] * fd.v[1]) * s;
        var pz = (fd.n[2] + c[0] * fd.u[2] + c[1] * fd.v[2]) * s;
        var r = rotVec([px, py, pz], rx, ry, rz);
        var persp = fov / (fov - r[2]);
        return [cx + r[0] * persp, by + r[1] * persp, r[2]];
      });
      var avgZ = (corners3[0][2] + corners3[1][2] + corners3[2][2] + corners3[3][2]) * 0.25;
      // Directional light from top-left-front
      var light = Math.max(0.28, Math.min(1.0, 0.55 + rn[2] * 0.35 - rn[1] * 0.25 - rn[0] * 0.15));
      facesToDraw.push({ f: f, val: faceVals[f], corners: corners3, avgZ: avgZ, light: light, fd: fd, rn: rn });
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
        var rr = Math.round(218 * l + 16);
        var gg = Math.round(34 * l + 6);
        var bb = Math.round(42 * l + 8);
        ctx.fillStyle = 'rgb(' + Math.min(255, rr) + ',' + Math.min(255, gg) + ',' + Math.min(255, bb) + ')';
      } else {
        var wv = Math.round(238 * l + 14);
        ctx.fillStyle = 'rgb(' + Math.min(255, wv) + ',' + Math.min(255, Math.round(wv * 0.98)) + ',' + Math.min(255, Math.round(wv * 0.93)) + ')';
      }
      ctx.fill();
      ctx.lineWidth = 1.4;
      ctx.strokeStyle = isRed ? 'rgba(255,215,170,0.45)' : 'rgba(15,23,42,0.35)';
      ctx.stroke();

      // Recessed pips projected cleanly onto this 3D face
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
        var pr = Math.max(2.1, s * 0.19 * persp * Math.sqrt(Math.max(0.35, face.rn[2])));
        ctx.fillStyle = pipColor;
        ctx.beginPath();
        ctx.arc(sx, sy, pr, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // Winner / Loser ring highlight once settled
    if (won || lost) {
      ctx.save();
      ctx.strokeStyle = won ? '#f0b93a' : 'rgba(248,113,113,0.45)';
      ctx.lineWidth = won ? 2.4 : 1.5;
      if (won) {
        ctx.shadowColor = '#f0b93a';
        ctx.shadowBlur = 12;
      }
      ctx.beginPath();
      ctx.arc(cx, by, s * 1.38, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
  }

  function render3DDiceTray(canvas, battle, rollProgress) {
    if (!canvas) return;
    var rect = canvas.getBoundingClientRect();
    var w = Math.max(260, Math.round(rect.width || 360));
    var h = Math.max(92, Math.round(rect.height || 104));
    var dpr = Math.min(2, window.devicePixelRatio || 1);
    if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
    }
    var ctx = canvas.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    // Rich felt table surface
    var bg = ctx.createRadialGradient(w * 0.5, h * 0.45, 10, w * 0.5, h * 0.5, w * 0.65);
    bg.addColorStop(0, '#133326');
    bg.addColorStop(0.65, '#0b211a');
    bg.addColorStop(1, '#071412');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    // Subtle felt inner gold trim
    ctx.strokeStyle = 'rgba(240,185,58,0.28)';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(4, 4, w - 8, h - 8);

    // Center VS divider
    ctx.strokeStyle = 'rgba(240,185,58,0.22)';
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.moveTo(w * 0.56, 12);
    ctx.lineTo(w * 0.56, h - 12);
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.font = '800 10px Inter, system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(252,165,165,0.88)';
    ctx.fillText('ATTACK DICE (RED)', w * 0.28, 16);
    ctx.fillStyle = 'rgba(226,232,240,0.88)';
    ctx.fillText('DEFENSE DICE (WHITE)', w * 0.78, 16);

    var atkDice = (battle && battle.atkDice && battle.atkDice.length) ? battle.atkDice : [6, 5, 4];
    var defDice = (battle && battle.defDice && battle.defDice.length) ? battle.defDice : [5, 3];
    var comps = (battle && battle.comparisons) ? battle.comparisons : [];
    var t = Math.max(0, Math.min(1, rollProgress)); // 0..1 animation progress
    var settled = t >= 0.99;
    var dieSize = Math.min(18, Math.max(13, h * 0.175));
    var cy = h * 0.58;

    // Attack dice (left side, up to 3)
    var atkSpan = Math.min(w * 0.44, atkDice.length * (dieSize * 3.0));
    var atkStart = w * 0.28 - atkSpan * 0.5 + atkSpan / (atkDice.length * 2);
    for (var i = 0; i < atkDice.length; i++) {
      var ax = atkStart + i * (atkSpan / atkDice.length);
      var spin = (1 - t) * (1 - t);
      var rx = 0.26 + spin * (9.5 + i * 2.1);
      var ry = -0.30 + spin * (11.2 - i * 1.7);
      var rz = spin * (4.5 + i);
      var bounce = Math.abs(Math.sin(t * Math.PI * 3)) * (1 - t) * 26;
      var comp = comps[i];
      draw3DDie(ctx, ax, cy, dieSize, atkDice[i], true, rx, ry, rz, bounce, settled && comp && comp.atkWin, settled && comp && !comp.atkWin);
    }

    // Defense dice (right side, up to 2)
    var defSpan = Math.min(w * 0.34, defDice.length * (dieSize * 3.2));
    var defStart = w * 0.78 - defSpan * 0.5 + defSpan / (defDice.length * 2);
    for (var j = 0; j < defDice.length; j++) {
      var dx = defStart + j * (defSpan / defDice.length);
      var spinD = (1 - t) * (1 - t);
      var rxD = 0.26 + spinD * (10.4 + j * 2.4);
      var ryD = 0.28 + spinD * (-10.8 + j * 1.9);
      var rzD = spinD * (-3.8 - j);
      var bounceD = Math.abs(Math.sin(t * Math.PI * 3 + 0.6)) * (1 - t) * 24;
      var compD = comps[j];
      draw3DDie(ctx, dx, cy, dieSize, defDice[j], false, rxD, ryD, rzD, bounceD, settled && compD && !compD.atkWin, settled && compD && compD.atkWin);
    }

    // Golden impact sparks at VS divider during roll impact
    if (t > 0.72 && t < 0.99 && battle) {
      var spAlpha = 1 - Math.abs(t - 0.86) / 0.14;
      ctx.save();
      ctx.globalAlpha = Math.max(0, spAlpha);
      for (var s = 0; s < 10; s++) {
        var ang = (s / 10) * Math.PI * 2 + t * 5;
        var rad = 6 + (t - 0.72) * 85;
        ctx.fillStyle = s % 2 === 0 ? '#fde047' : '#f87171';
        ctx.beginPath();
        ctx.arc(w * 0.56 + Math.cos(ang) * rad, cy + Math.sin(ang) * rad * 0.65, 2.5, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
  }

  // ===== MAIN WORLD MAP + TABLETOP MINIATURES + VFX RENDERER =====
  function createRenderer(canvas) {
    var ctx = canvas.getContext('2d');
    var dpr = Math.min(2, window.devicePixelRatio || 1);
    var viewW = 1200, viewH = 680;

    // Camera pan & zoom
    var cam = { x: 0, y: 0, scale: 1, minScale: 0.45, maxScale: 2.6, fitScale: 1 };

    // Pre-rendered Natural Earth terrain WebP image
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
      if (theme.oceanFilter && theme.oceanFilter !== 'none') {
        tctx.filter = theme.oceanFilter;
      }
      tctx.drawImage(terrainImg, 0, 0, M.MAP_W, M.MAP_H);
      tctx.restore();
    }

    terrainImg.onload = function () {
      terrainReady = true;
      rebuildTerrainCache();
    };
    terrainImg.src = M.TERRAIN_URL + '?v=2';

    // Interactive highlight state set by risk-game.js
    var ui = {
      state: null,
      hoverId: null,
      selectedId: null,
      targetId: null,
      validTargets: {},
      validFortify: {},
      highlightOwned: false,
      mobileMode: false
    };

    // Active animations
    var marches = [];
    var particles = [];
    var popups = [];
    var sweeps = [];
    var banners = [];
    var threats = [];
    var shake = { mag: 0, x: 0, y: 0 };
    var rafId = 0;
    var lastTime = performance.now();

    function fitToViewport() {
      var rect = canvas.getBoundingClientRect();
      viewW = Math.max(260, Math.round(rect.width));
      viewH = Math.max(200, Math.round(rect.height));
      dpr = Math.min(2, window.devicePixelRatio || 1);
      canvas.width = Math.round(viewW * dpr);
      canvas.height = Math.round(viewH * dpr);
      ui.mobileMode = viewW < 640;

      // Fill board cleanly (on mobile allow slight zoom-fit so map fills container edge-to-edge)
      var sx = viewW / M.MAP_W;
      var sy = viewH / M.MAP_H;
      cam.fitScale = Math.min(sx, sy);
      cam.minScale = cam.fitScale * 0.92;
      cam.scale = cam.fitScale;
      cam.x = (viewW - M.MAP_W * cam.scale) * 0.5;
      cam.y = (viewH - M.MAP_H * cam.scale) * 0.5;
    }

    function clampCam() {
      var mw = M.MAP_W * cam.scale;
      var mh = M.MAP_H * cam.scale;
      if (mw <= viewW) cam.x = (viewW - mw) * 0.5;
      else cam.x = Math.min(28, Math.max(viewW - mw - 28, cam.x));
      if (mh <= viewH) cam.y = (viewH - mh) * 0.5;
      else cam.y = Math.min(28, Math.max(viewH - mh - 28, cam.y));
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

    function panBy(dx, dy) {
      cam.x += dx;
      cam.y += dy;
      clampCam();
    }

    function screenToMap(clientX, clientY) {
      var rect = canvas.getBoundingClientRect();
      var sx = clientX - rect.left;
      var sy = clientY - rect.top;
      return { x: (sx - cam.x) / cam.scale, y: (sy - cam.y) / cam.scale };
    }

    function setCosmetics(pieceFinish, mapTheme) {
      if (pieceFinish) activePieceFinish = pieceFinish;
      if (mapTheme && mapTheme !== activeMapTheme) {
        activeMapTheme = mapTheme;
        rebuildTerrainCache();
      }
    }

    // ===== VFX SPAWNERS =====
    function spawnMarch(fromId, toId, color, count, kind) {
      var a = M.BY_ID[fromId], b = M.BY_ID[toId];
      if (!a || !b) return;
      var pieces = Math.max(1, Math.min(4, count || 2));
      for (var i = 0; i < pieces; i++) {
        marches.push({
          ax: a.cx, ay: a.cy, bx: b.cx, by: b.cy,
          color: color || '#f0b93a',
          kind: kind || 'attack',
          t: -i * 0.08,
          dur: 0.48
        });
      }
    }

    function spawnClash(toId, atkColor, defColor, atkLoss, defLoss, conquered, hedgeTriggered) {
      var t = M.BY_ID[toId];
      if (!t) return;
      shake.mag = Math.max(shake.mag, conquered ? 13 : 8);

      // Explosive clash sparks & shockwave ring
      var sparkCount = conquered ? 34 : 20;
      for (var i = 0; i < sparkCount; i++) {
        var ang = Math.random() * Math.PI * 2;
        var spd = 55 + Math.random() * (conquered ? 190 : 125);
        particles.push({
          x: t.cx, y: t.cy,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd - 20,
          r: 2.5 + Math.random() * 4.5,
          color: hedgeTriggered ? '#f0b93a' : (i % 3 === 0 ? '#fde047' : (i % 2 === 0 ? atkColor : '#ffffff')),
          life: 0,
          maxLife: 0.45 + Math.random() * 0.35
        });
      }

      if (defLoss > 0) {
        popups.push({ x: t.cx + 22, y: t.cy - 26, text: '-' + defLoss, color: '#fde047', life: 0, maxLife: 1.05 });
      }
      if (atkLoss > 0) {
        popups.push({ x: t.cx - 26, y: t.cy - 18, text: '-' + atkLoss, color: '#fca5a5', life: 0, maxLife: 1.05 });
      }
      if (hedgeTriggered) {
        popups.push({ x: t.cx, y: t.cy - 44, text: '🛡️ HEDGE!', color: '#f0b93a', life: 0, maxLife: 1.2 });
      }
      if (conquered) {
        sweeps.push({ terrId: toId, color: atkColor, life: 0, maxLife: 0.85 });
        spawnBanner(t.name.toUpperCase() + ' CAPTURED!', 'Market seized — advance Contracts', atkColor);
      }
    }

    function spawnDeployPulse(terrId, color, amt) {
      var t = M.BY_ID[terrId];
      if (!t) return;
      sweeps.push({ terrId: terrId, color: color, life: 0, maxLife: 0.55 });
      popups.push({ x: t.cx, y: t.cy - 34, text: '+' + amt, color: '#86efac', life: 0, maxLife: 0.95 });
    }

    function spawnBanner(title, subtitle, color) {
      // Replace oldest if >1 so banners never stack on top of pieces
      banners = [{ title: title, subtitle: subtitle || '', color: color || '#f0b93a', life: 0, maxLife: 2.3 }];
    }

    function spawnThreat(fromId, toId) {
      var a = M.BY_ID[fromId], b = M.BY_ID[toId];
      if (!a || !b) return;
      threats.push({ ax: a.cx, ay: a.cy, bx: b.cx, by: b.cy, life: 0, maxLife: 0.85 });
    }

    // ===== DRAWING HELPERS =====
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

        ctx.strokeStyle = 'rgba(240, 185, 58, 0.34)';
        ctx.lineWidth = 2.0;
        ctx.setLineDash([7, 7]);
        ctx.lineDashOffset = dashOffset;

        if (lane.wrap) {
          // Pacific wrap bridge: Anchorage <-> left edge & Bering <-> right edge
          ctx.beginPath();
          ctx.moveTo(a.cx, a.cy);
          ctx.lineTo(18, a.cy - 6);
          ctx.moveTo(b.cx, b.cy);
          ctx.lineTo(M.MAP_W - 18, b.cy - 6);
          ctx.stroke();
          // Subtle glowing ocean portal chevrons at edges
          ctx.setLineDash([]);
          ctx.fillStyle = '#f0b93a';
          ctx.font = '700 11px Inter, system-ui, sans-serif';
          ctx.textAlign = 'left';
          ctx.fillText('◀ PACIFIC LANE', 16, a.cy - 14);
          ctx.textAlign = 'right';
          ctx.fillText('PACIFIC LANE ▶', M.MAP_W - 16, b.cy - 14);
        } else {
          // Graceful subtle curve for long ocean crossings
          var mx = (a.cx + b.cx) * 0.5;
          var my = (a.cy + b.cy) * 0.5;
          var dist = Math.hypot(b.cx - a.cx, b.cy - a.cy);
          var curve = dist > 180 ? -24 : -8;
          ctx.beginPath();
          ctx.moveTo(a.cx, a.cy);
          ctx.quadraticCurveTo(mx, my + curve, b.cx, b.cy);
          ctx.stroke();
        }
      }
      ctx.setLineDash([]);
      ctx.restore();
    }

    function drawTerritories(now) {
      var st = ui.state;
      var pulse = 0.5 + 0.5 * Math.sin(now * 0.0065);
      var theme = (M.MAP_THEMES || []).find(function (m) { return m.id === activeMapTheme; }) || { borderColor: 'rgba(240,185,58,0.58)' };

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

        // Translucent owner fill lets shaded relief mountains & terrain shine right through!
        if (owner) {
          ctx.fillStyle = owner.fill;
          ctx.globalAlpha = isSel ? 0.62 : (isHover ? 0.54 : (isValidAtk ? 0.44 + pulse * 0.16 : 0.40));
          ctx.fill();
        } else {
          var cont = M.CONT_BY_ID[t.continent];
          ctx.fillStyle = cont ? cont.tint : '#475569';
          ctx.globalAlpha = isHover ? 0.48 : 0.28;
          ctx.fill();
        }

        // Crisp border & interactive glows
        ctx.globalAlpha = 1;
        if (isSel) {
          ctx.lineWidth = 3.2;
          ctx.strokeStyle = '#fde047';
          ctx.shadowColor = '#f0b93a';
          ctx.shadowBlur = 14;
        } else if (isTarget) {
          ctx.lineWidth = 3.2;
          ctx.strokeStyle = '#f87171';
          ctx.shadowColor = '#ef4444';
          ctx.shadowBlur = 16;
        } else if (isValidAtk) {
          ctx.lineWidth = 2.4;
          ctx.strokeStyle = 'rgba(252,165,165,' + (0.65 + pulse * 0.35).toFixed(2) + ')';
          ctx.shadowColor = '#ef4444';
          ctx.shadowBlur = 10;
        } else if (isValidFort) {
          ctx.lineWidth = 2.4;
          ctx.strokeStyle = 'rgba(134,239,172,' + (0.65 + pulse * 0.35).toFixed(2) + ')';
          ctx.shadowColor = '#22c55e';
          ctx.shadowBlur = 10;
        } else if (isHover) {
          ctx.lineWidth = 2.2;
          ctx.strokeStyle = '#fde047';
        } else {
          ctx.lineWidth = 1.25;
          ctx.strokeStyle = theme.borderColor;
        }
        ctx.stroke();
        ctx.restore();
      }
    }

    // ===== REAL STYLIZED TABLETOP MINIATURES STANDING ON 3D BASES =====
    function drawTabletopMiniature(t, td, owner, isSel, isHover, isHedged, now) {
      var x = t.cx;
      var y = t.cy;
      var count = td ? td.troops : 0;
      if (count <= 0) return;

      var tier = count >= 10 ? 'whale' : (count >= 5 ? 'spread' : 'contract');
      var fill = owner ? owner.fill : '#64748b';
      var light = owner ? owner.light : '#e2e8f0';
      var dark = owner ? owner.dark : '#0f172a';
      var sc = (isSel ? 1.16 : (isHover ? 1.08 : 1.0)) * (ui.mobileMode ? 1.14 : 1.0);
      var bob = isSel ? Math.sin(now * 0.008) * 2.5 : 0;

      // Finish accents
      var rimCol = activePieceFinish === 'gold' ? '#fde047'
        : activePieceFinish === 'obsidian' ? '#e2e8f0'
        : activePieceFinish === 'quant' ? '#22d3ee'
        : '#f0b93a';
      var bodyFill = activePieceFinish === 'obsidian' ? dark : fill;
      var bodyHi = activePieceFinish === 'gold' ? '#fef08a'
        : activePieceFinish === 'quant' ? '#67e8f9'
        : light;

      ctx.save();
      ctx.translate(x, y - bob);
      ctx.scale(sc, sc);

      // Put Hedge golden hex shield aura
      if (isHedged) {
        var hp = 0.65 + 0.35 * Math.sin(now * 0.007);
        ctx.save();
        ctx.strokeStyle = 'rgba(240,185,58,' + hp.toFixed(2) + ')';
        ctx.fillStyle = 'rgba(240,185,58,0.14)';
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        for (var h = 0; h < 6; h++) {
          var ha = (h / 6) * Math.PI * 2 - Math.PI / 6;
          var hx = Math.cos(ha) * 25, hy = Math.sin(ha) * 21 - 6;
          if (h === 0) ctx.moveTo(hx, hy); else ctx.lineTo(hx, hy);
        }
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }

      // 1. Cast drop shadow on tabletop terrain
      ctx.fillStyle = 'rgba(0, 0, 0, 0.52)';
      ctx.beginPath();
      ctx.ellipse(2, 11, tier === 'whale' ? 20 : (tier === 'spread' ? 17 : 14), 7.5, 0, 0, Math.PI * 2);
      ctx.fill();

      // 2. Sculpted 3D Beveled Pedestal Base
      var bw = tier === 'whale' ? 18 : (tier === 'spread' ? 15.5 : 13);
      var bh = 6.5;
      // Base cylinder side
      ctx.fillStyle = dark;
      ctx.beginPath();
      ctx.ellipse(0, 9.5, bw, bh, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = rimCol;
      ctx.lineWidth = 1.6;
      ctx.stroke();
      // Base top face
      ctx.fillStyle = fill;
      ctx.beginPath();
      ctx.ellipse(0, 6.2, bw * 0.94, bh * 0.86, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.4)';
      ctx.lineWidth = 0.9;
      ctx.stroke();

      // 3. Sculpted Tabletop Figurine Silhouette (Contract / Spread / Whale)
      var grad = ctx.createLinearGradient(-12, -26, 12, 6);
      grad.addColorStop(0, bodyHi);
      grad.addColorStop(0.42, bodyFill);
      grad.addColorStop(1, dark);
      ctx.fillStyle = grad;
      ctx.strokeStyle = rimCol;
      ctx.lineWidth = 1.4;

      if (tier === 'contract') {
        // CONTRACT (1-4): Sculpted Tabletop Pawn / Bull-Horn Rook Spire
        ctx.beginPath();
        ctx.moveTo(-7.5, 6);
        ctx.quadraticCurveTo(-6, -4, -4.5, -11);
        ctx.lineTo(-7.5, -15);
        ctx.lineTo(-3.5, -16);
        ctx.lineTo(0, -22);
        ctx.lineTo(3.5, -16);
        ctx.lineTo(7.5, -15);
        ctx.lineTo(4.5, -11);
        ctx.quadraticCurveTo(6, -4, 7.5, 6);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        // Specular highlight ridge
        ctx.fillStyle = 'rgba(255,255,255,0.45)';
        ctx.beginPath();
        ctx.ellipse(-2, -13, 1.8, 4.5, -0.18, 0, Math.PI * 2);
        ctx.fill();
      } else if (tier === 'spread') {
        // SPREAD (5-9): Sculpted Charging Bull / Twin-Winged Cavalry Knight
        ctx.beginPath();
        ctx.moveTo(-10, 6);
        ctx.quadraticCurveTo(-11, -3, -8, -11);
        ctx.lineTo(-13, -18); // Left horn/wing
        ctx.lineTo(-5, -15);
        ctx.lineTo(-2, -22);  // Crest
        ctx.lineTo(3, -18);
        ctx.lineTo(13, -18);  // Right horn/wing
        ctx.lineTo(8, -10);
        ctx.quadraticCurveTo(11, -2, 10, 6);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        // Gold chest chevron
        ctx.strokeStyle = '#fde047';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(-5, -7);
        ctx.lineTo(0, -11);
        ctx.lineTo(5, -7);
        ctx.stroke();
      } else {
        // WHALE (10+): Sculpted Crowned Market Whale / Institutional Dreadnought Sovereign
        ctx.beginPath();
        ctx.moveTo(-13, 6);
        ctx.quadraticCurveTo(-15, -6, -10, -15);
        ctx.lineTo(-13, -24); // Left crown peak
        ctx.lineTo(-6, -19);
        ctx.lineTo(0, -28);   // Center crown spire
        ctx.lineTo(6, -19);
        ctx.lineTo(13, -24);  // Right crown peak
        ctx.lineTo(10, -15);
        ctx.quadraticCurveTo(15, -6, 13, 6);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        // Crown gem + gilded collar
        ctx.fillStyle = '#fde047';
        ctx.beginPath();
        ctx.arc(0, -15, 3.2, 0, Math.PI * 2);
        ctx.fill();
      }

      // Headquarters crown indicator (Capital Conquest)
      if (td && td.isCapital) {
        ctx.fillStyle = '#fde047';
        ctx.font = '700 13px Inter, system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('★', 0, tier === 'whale' ? -30 : -24);
      }

      // 4. Crisp High-Contrast Count Pill anchored at front of pedestal base
      var pillW = count >= 100 ? 30 : (count >= 10 ? 24 : 20);
      var pillH = 15;
      var py = 6;
      ctx.fillStyle = '#050a18';
      ctx.strokeStyle = rimCol;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      if (ctx.roundRect) ctx.roundRect(-pillW * 0.5, py, pillW, pillH, 6);
      else ctx.rect(-pillW * 0.5, py, pillW, pillH);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#ffffff';
      ctx.font = '800 11.5px Inter, system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(String(count), 0, py + pillH * 0.5 + 0.5);

      ctx.restore();
    }

    function drawTerritoryLabels() {
      ctx.save();
      ctx.font = ui.mobileMode ? '700 10.5px Inter, system-ui, sans-serif' : '700 11px Inter, system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';
      for (var i = 0; i < M.TERRITORIES.length; i++) {
        var t = M.TERRITORIES[i];
        var lbl = t.short || t.name;
        var ly = t.cy + 23;
        ctx.lineWidth = 3.2;
        ctx.strokeStyle = 'rgba(3, 7, 18, 0.92)';
        ctx.strokeText(lbl, t.cx, ly);
        ctx.fillStyle = ui.hoverId === t.id || ui.selectedId === t.id ? '#fde047' : 'rgba(241, 245, 249, 0.92)';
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
          if (o0 >= 0 && list.every(function (id) { return st.territories[id].owner === o0; })) {
            ctrlOwner = st.players[o0];
          }
        }
        var bw = 152, bh = 36;
        var bx = pos[0] - bw * 0.5, by = pos[1] - bh * 0.5;
        ctx.fillStyle = 'rgba(5, 10, 24, 0.88)';
        ctx.strokeStyle = ctrlOwner ? ctrlOwner.fill : 'rgba(240, 185, 58, 0.52)';
        ctx.lineWidth = ctrlOwner ? 2.2 : 1.2;
        ctx.beginPath();
        if (ctx.roundRect) ctx.roundRect(bx, by, bw, bh, 8);
        else ctx.rect(bx, by, bw, bh);
        ctx.fill();
        ctx.stroke();

        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = '#fde047';
        ctx.font = '800 11px Inter, system-ui, sans-serif';
        ctx.fillText(c.name.toUpperCase() + ' +' + c.bonus, pos[0], pos[1] - 6);
        ctx.fillStyle = ctrlOwner ? ctrlOwner.light : 'rgba(203, 213, 225, 0.82)';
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
      var len = Math.hypot(dx, dy);
      if (len < 10) return;

      ctx.save();
      ctx.strokeStyle = '#ef4444';
      ctx.lineWidth = 4;
      ctx.shadowColor = '#ef4444';
      ctx.shadowBlur = 14;
      ctx.setLineDash([12, 8]);
      ctx.lineDashOffset = -(now * 0.08) % 20;
      ctx.beginPath();
      ctx.moveTo(a.cx, a.cy);
      ctx.lineTo(b.cx, b.cy);
      ctx.stroke();
      ctx.setLineDash([]);

      // Arrowhead
      var ang = Math.atan2(dy, dx);
      var ax = b.cx - Math.cos(ang) * 26;
      var ay = b.cy - Math.sin(ang) * 26;
      ctx.fillStyle = '#fde047';
      ctx.beginPath();
      ctx.moveTo(b.cx - Math.cos(ang) * 14, b.cy - Math.sin(ang) * 14);
      ctx.lineTo(ax - Math.cos(ang - 0.5) * 14, ay - Math.sin(ang - 0.5) * 14);
      ctx.lineTo(ax - Math.cos(ang + 0.5) * 14, ay - Math.sin(ang + 0.5) * 14);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    function drawVfx(dt, now) {
      // 1. Capture sweep waves
      for (var s = sweeps.length - 1; s >= 0; s--) {
        var sw = sweeps[s];
        sw.life += dt;
        var p = sw.life / sw.maxLife;
        if (p >= 1) { sweeps.splice(s, 1); continue; }
        var t = M.BY_ID[sw.terrId];
        if (!t) continue;
        ctx.save();
        ctx.strokeStyle = sw.color;
        ctx.globalAlpha = (1 - p) * 0.85;
        ctx.lineWidth = 5 * (1 - p) + 1.5;
        ctx.beginPath();
        ctx.arc(t.cx, t.cy, 16 + p * 78, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      // 2. Threat telegraphs (pulsing red lock before AI hits player)
      for (var th = threats.length - 1; th >= 0; th--) {
        var tr = threats[th];
        tr.life += dt;
        var tp = tr.life / tr.maxLife;
        if (tp >= 1) { threats.splice(th, 1); continue; }
        ctx.save();
        ctx.strokeStyle = '#ef4444';
        ctx.lineWidth = 3.5;
        ctx.globalAlpha = (1 - tp) * 0.9;
        ctx.setLineDash([8, 6]);
        ctx.beginPath();
        ctx.moveTo(tr.ax, tr.ay);
        ctx.lineTo(tr.bx, tr.by);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.beginPath();
        ctx.arc(tr.bx, tr.by, 34 - tp * 12, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      // 3. Animated marching miniatures
      for (var m = marches.length - 1; m >= 0; m--) {
        var mc = marches[m];
        mc.t += dt / mc.dur;
        if (mc.t < 0) continue;
        if (mc.t >= 1) { marches.splice(m, 1); continue; }
        var e = mc.t < 0.5 ? 2 * mc.t * mc.t : 1 - Math.pow(-2 * mc.t + 2, 2) / 2;
        var mx = mc.ax + (mc.bx - mc.ax) * e;
        var my = mc.ay + (mc.by - mc.ay) * e - Math.sin(mc.t * Math.PI) * 26;
        ctx.save();
        ctx.fillStyle = mc.color;
        ctx.strokeStyle = '#fde047';
        ctx.lineWidth = 2;
        ctx.shadowColor = mc.color;
        ctx.shadowBlur = 12;
        ctx.beginPath();
        ctx.moveTo(mx, my - 10);
        ctx.lineTo(mx + 8, my + 6);
        ctx.lineTo(mx - 8, my + 6);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }

      // 4. Particles
      for (var i = particles.length - 1; i >= 0; i--) {
        var pt = particles[i];
        pt.life += dt;
        var pp = pt.life / pt.maxLife;
        if (pp >= 1) { particles.splice(i, 1); continue; }
        pt.x += pt.vx * dt;
        pt.y += pt.vy * dt;
        pt.vy += 240 * dt;
        ctx.save();
        ctx.globalAlpha = 1 - pp;
        ctx.fillStyle = pt.color;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, pt.r * (1 - pp * 0.5), 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // 5. Floating casualty / deploy popups
      for (var k = popups.length - 1; k >= 0; k--) {
        var pop = popups[k];
        pop.life += dt;
        var kp = pop.life / pop.maxLife;
        if (kp >= 1) { popups.splice(k, 1); continue; }
        ctx.save();
        ctx.globalAlpha = Math.min(1, (1 - kp) * 1.4);
        ctx.font = '900 18px Inter, system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.lineWidth = 4;
        ctx.strokeStyle = '#050a18';
        ctx.strokeText(pop.text, pop.x, pop.y - kp * 36);
        ctx.fillStyle = pop.color;
        ctx.fillText(pop.text, pop.x, pop.y - kp * 36);
        ctx.restore();
      }
    }

    // Dedicated screen-space top-center toast banner (NEVER overlaps pieces or clips off edges!)
    function drawScreenBanners(dt) {
      if (!banners.length) return;
      var b = banners[0];
      b.life += dt;
      var p = b.life / b.maxLife;
      if (p >= 1) { banners.shift(); return; }
      var alpha = p < 0.12 ? p / 0.12 : (p > 0.82 ? (1 - p) / 0.18 : 1);
      var bw = Math.min(viewW - 28, 380);
      var bh = 46;
      var bx = (viewW - bw) * 0.5;
      var by = 10;

      ctx.save();
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
      ctx.fillStyle = 'rgba(5, 10, 24, 0.94)';
      ctx.strokeStyle = b.color;
      ctx.lineWidth = 2;
      ctx.shadowColor = b.color;
      ctx.shadowBlur = 16;
      ctx.beginPath();
      if (ctx.roundRect) ctx.roundRect(bx, by, bw, bh, 10);
      else ctx.rect(bx, by, bw, bh);
      ctx.fill();
      ctx.stroke();

      ctx.shadowBlur = 0;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = '#fde047';
      ctx.font = '800 13.5px Inter, system-ui, sans-serif';
      ctx.fillText(b.title, viewW * 0.5, by + 16);
      if (b.subtitle) {
        ctx.fillStyle = '#e2e8f0';
        ctx.font = '600 11px Inter, system-ui, sans-serif';
        ctx.fillText(b.subtitle, viewW * 0.5, by + 33);
      }
      ctx.restore();
    }

    function frame(now) {
      var dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;

      // Update camera screen shake
      if (shake.mag > 0.15) {
        shake.x = (Math.random() - 0.5) * shake.mag * 2;
        shake.y = (Math.random() - 0.5) * shake.mag * 2;
        shake.mag *= Math.pow(0.03, dt);
      } else {
        shake.mag = 0; shake.x = 0; shake.y = 0;
      }

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.fillStyle = '#040915';
      ctx.fillRect(0, 0, viewW, viewH);

      ctx.save();
      ctx.translate(cam.x + shake.x, cam.y + shake.y);
      ctx.scale(cam.scale, cam.scale);

      // 1. Pre-rendered Natural Earth Terrain WebP
      if (terrainCanvas) {
        ctx.drawImage(terrainCanvas, 0, 0, M.MAP_W, M.MAP_H);
      } else {
        ctx.fillStyle = '#071226';
        ctx.fillRect(0, 0, M.MAP_W, M.MAP_H);
      }

      // 2. Glowing Sea Lanes
      drawSeaLanes(now);

      // 3. Territory ownership overlays & borders
      drawTerritories(now);

      // 4. Attack vector arrow
      drawAttackVector(now);

      // 5. Real Stylized Tabletop Miniatures (Contract / Spread / Whale)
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

      // 6. Crisp Territory Market Labels
      drawTerritoryLabels();

      // 7. Non-overlapping Ocean Continent Cartouches
      drawContinentCartouches();

      // 8. Map-space Battle VFX
      drawVfx(dt, now);

      ctx.restore();

      // 9. Screen-space Top-Center Capture/Event Banner
      drawScreenBanners(dt);

      rafId = requestAnimationFrame(frame);
    }

    function start() {
      fitToViewport();
      lastTime = performance.now();
      rafId = requestAnimationFrame(frame);
    }

    function destroy() {
      if (rafId) cancelAnimationFrame(rafId);
      rafId = 0;
    }

    return {
      ui: ui,
      start: start,
      destroy: destroy,
      fitToViewport: fitToViewport,
      resetView: fitToViewport,
      zoomAt: zoomAt,
      panBy: panBy,
      screenToMap: screenToMap,
      setCosmetics: setCosmetics,
      spawnMarch: spawnMarch,
      spawnClash: spawnClash,
      spawnDeployPulse: spawnDeployPulse,
      spawnBanner: spawnBanner,
      spawnThreat: spawnThreat
    };
  }

  window.AQRiskRenderer = {
    create: createRenderer,
    render3DDiceTray: render3DDiceTray
  };
})();
