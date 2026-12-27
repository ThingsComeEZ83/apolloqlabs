/* ApolloQLabs Games — RISK: Options War Room
   60 FPS Cartographic World Map Canvas Renderer & All-Out Battle Animations */
(function () {
  'use strict';

  var M = window.AQRiskMap;
  if (!M) throw new Error('AQRiskMap must be loaded before AQRiskRender');

  function createRenderer(canvas, opts) {
    opts = opts || {};
    var ctx = canvas.getContext('2d');
    var W = M.MAP_W;
    var H = M.MAP_H;

    // Camera transform (fit-to-canvas + user zoom/pan)
    var cam = { scale: 1, tx: 0, ty: 0, userZoom: 1, panX: 0, panY: 0, baseScale: 1, baseTx: 0, baseTy: 0 };
    var cssW = 960, cssH = 540, dpr = 1;

    // Interactive state set by risk-game.js
    var view = {
      state: null,
      hoverId: null,
      selectedId: null,
      targetIds: {},     // id -> 'attack' | 'fortify' | 'deploy' | 'claim'
      previewToId: null  // active battle / attack arrow target
    };

    // 60 FPS VFX pools
    var fx = {
      marches: [],
      bursts: [],
      rings: [],
      floats: [],
      banners: [],
      shake: 0,
      time: 0
    };

    var rafId = 0;
    var lastTs = 0;
    var running = false;

    function recalcCamera() {
      var rect = canvas.getBoundingClientRect();
      cssW = Math.max(240, Math.round(rect.width || 960));
      cssH = Math.max(180, Math.round(rect.height || 540));
      dpr = Math.min(2, window.devicePixelRatio || 1);
      var pw = Math.round(cssW * dpr);
      var ph = Math.round(cssH * dpr);
      if (canvas.width !== pw || canvas.height !== ph) {
        canvas.width = pw;
        canvas.height = ph;
      }
      var sx = cssW / W;
      var sy = cssH / H;
      cam.baseScale = Math.min(sx, sy);
      cam.scale = cam.baseScale * cam.userZoom;
      cam.baseTx = (cssW - W * cam.scale) * 0.5;
      cam.baseTy = (cssH - H * cam.scale) * 0.5;
      clampPan();
      cam.tx = cam.baseTx + cam.panX;
      cam.ty = cam.baseTy + cam.panY;
    }

    function clampPan() {
      var maxX = Math.max(0, (W * cam.scale - cssW) * 0.5 + 80);
      var maxY = Math.max(0, (H * cam.scale - cssH) * 0.5 + 60);
      if (cam.userZoom <= 1.01) { cam.panX = 0; cam.panY = 0; return; }
      cam.panX = Math.max(-maxX, Math.min(maxX, cam.panX));
      cam.panY = Math.max(-maxY, Math.min(maxY, cam.panY));
    }

    function zoomBy(factor, cx, cy) {
      var prev = cam.userZoom;
      var next = Math.max(1, Math.min(2.8, prev * factor));
      if (Math.abs(next - prev) < 0.001) return;
      if (typeof cx === 'number' && typeof cy === 'number') {
        var mx = (cx - cam.tx) / cam.scale;
        var my = (cy - cam.ty) / cam.scale;
        cam.userZoom = next;
        recalcCamera();
        var nx = mx * cam.scale + cam.baseTx;
        var ny = my * cam.scale + cam.baseTy;
        cam.panX = cx - nx;
        cam.panY = cy - ny;
        clampPan();
      } else {
        cam.userZoom = next;
      }
      recalcCamera();
    }

    function resetView() {
      cam.userZoom = 1;
      cam.panX = 0;
      cam.panY = 0;
      recalcCamera();
    }

    function panBy(dx, dy) {
      if (cam.userZoom <= 1.01) return;
      cam.panX += dx;
      cam.panY += dy;
      clampPan();
      cam.tx = cam.baseTx + cam.panX;
      cam.ty = cam.baseTy + cam.panY;
    }

    function screenToMap(clientX, clientY) {
      var rect = canvas.getBoundingClientRect();
      var sx = clientX - rect.left;
      var sy = clientY - rect.top;
      return {
        x: (sx - cam.tx) / cam.scale,
        y: (sy - cam.ty) / cam.scale
      };
    }

    // ===== VFX SPAWNERS =====
    function spawnDeploy(terrId, color, amount) {
      var t = M.BY_ID[terrId];
      if (!t) return;
      fx.rings.push({ x: t.cx, y: t.cy, r: 10, maxR: 54, color: '#f0b93a', life: 0.55, maxLife: 0.55, width: 3.5 });
      fx.floats.push({ x: t.cx, y: t.cy - 18, vy: -36, text: '+' + amount, color: '#fde047', size: 22, life: 1.05, maxLife: 1.05 });
      for (var i = 0; i < 8; i++) {
        var a = (Math.PI * 2 * i) / 8;
        fx.bursts.push({ x: t.cx, y: t.cy, vx: Math.cos(a) * 65, vy: Math.sin(a) * 65, color: color || '#f0b93a', r: 3.2, life: 0.45, maxLife: 0.45 });
      }
    }

    function spawnMarch(fromId, toId, color, count, kind) {
      var a = M.BY_ID[fromId], b = M.BY_ID[toId];
      if (!a || !b) return;
      var wrap = (fromId === 'alaska' && toId === 'kamchatka') || (fromId === 'kamchatka' && toId === 'alaska');
      fx.marches.push({
        x1: a.cx, y1: a.cy, x2: b.cx, y2: b.cy,
        wrap: wrap, color: color || '#f0b93a',
        count: count || 1, kind: kind || 'attack',
        life: 0.55, maxLife: 0.55
      });
    }

    function spawnClash(toId, atkColor, defColor, atkLosses, defLosses) {
      var t = M.BY_ID[toId];
      if (!t) return;
      fx.shake = Math.min(10, fx.shake + 5.5);
      fx.rings.push({ x: t.cx, y: t.cy, r: 8, maxR: 62, color: '#fb7185', life: 0.45, maxLife: 0.45, width: 4 });
      for (var i = 0; i < 16; i++) {
        var ang = Math.random() * Math.PI * 2;
        var spd = 45 + Math.random() * 120;
        fx.bursts.push({
          x: t.cx, y: t.cy,
          vx: Math.cos(ang) * spd, vy: Math.sin(ang) * spd,
          color: i % 2 === 0 ? '#f97316' : '#fef08a',
          r: 2.5 + Math.random() * 3,
          life: 0.48 + Math.random() * 0.25, maxLife: 0.72
        });
      }
      if (defLosses > 0) {
        fx.floats.push({ x: t.cx + 16, y: t.cy - 22, vy: -42, text: '-' + defLosses, color: '#fca5a5', size: 24, life: 1.15, maxLife: 1.15 });
      }
      if (atkLosses > 0) {
        fx.floats.push({ x: t.cx - 22, y: t.cy - 14, vy: -34, text: '-' + atkLosses, color: '#fbbf24', size: 20, life: 1.05, maxLife: 1.05 });
      }
    }

    function spawnCapture(toId, color, label) {
      var t = M.BY_ID[toId];
      if (!t) return;
      fx.shake = Math.min(12, fx.shake + 7.5);
      fx.rings.push({ x: t.cx, y: t.cy, r: 12, maxR: 92, color: color || '#f0b93a', life: 0.75, maxLife: 0.75, width: 5.5 });
      fx.rings.push({ x: t.cx, y: t.cy, r: 6, maxR: 68, color: '#fef08a', life: 0.6, maxLife: 0.6, width: 3 });
      for (var i = 0; i < 24; i++) {
        var ang = (Math.PI * 2 * i) / 24 + Math.random() * 0.2;
        var spd = 70 + Math.random() * 140;
        fx.bursts.push({
          x: t.cx, y: t.cy,
          vx: Math.cos(ang) * spd, vy: Math.sin(ang) * spd,
          color: i % 3 === 0 ? '#fef08a' : (color || '#f0b93a'),
          r: 3 + Math.random() * 3.5,
          life: 0.65 + Math.random() * 0.3, maxLife: 0.95
        });
      }
      fx.floats.push({ x: t.cx, y: t.cy - 30, vy: -38, text: label || 'CAPTURED!', color: '#fde047', size: 23, life: 1.4, maxLife: 1.4 });
    }

    function spawnBanner(title, subtitle, accent) {
      fx.banners = [{
        title: title,
        subtitle: subtitle || '',
        accent: accent || '#f0b93a',
        life: 2.35,
        maxLife: 2.35
      }];
    }

    // ===== CARTOGRAPHIC DRAWING HELPERS =====
    function drawOceanBackground() {
      var bg = ctx.createRadialGradient(W * 0.48, H * 0.46, 120, W * 0.5, H * 0.5, W * 0.68);
      bg.addColorStop(0, '#0f233b');
      bg.addColorStop(0.55, '#091728');
      bg.addColorStop(1, '#040a14');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, W, H);

      // Subtle latitude / longitude cartographic grid
      ctx.save();
      ctx.strokeStyle = 'rgba(240, 185, 58, 0.065)';
      ctx.lineWidth = 1;
      for (var x = 100; x < W; x += 100) {
        ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke();
      }
      for (var y = 90; y < H; y += 90) {
        ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke();
      }
      // Equator dashed gold line
      ctx.strokeStyle = 'rgba(240, 185, 58, 0.14)';
      ctx.setLineDash([8, 8]);
      ctx.beginPath(); ctx.moveTo(0, 565); ctx.lineTo(W, 565); ctx.stroke();
      ctx.setLineDash([]);

      // Rhumb lines radiating from Compass Rose center (210, 725)
      var rx = 188, ry = 740;
      ctx.strokeStyle = 'rgba(240, 185, 58, 0.055)';
      for (var i = 0; i < 16; i++) {
        var ang = (Math.PI * 2 * i) / 16;
        ctx.beginPath();
        ctx.moveTo(rx, ry);
        ctx.lineTo(rx + Math.cos(ang) * 1800, ry + Math.sin(ang) * 1800);
        ctx.stroke();
      }

      // Ornate Gold Compass Rose
      drawCompassRose(rx, ry, 54);

      // Double gold cartographic frame border
      ctx.strokeStyle = 'rgba(240, 185, 58, 0.28)';
      ctx.lineWidth = 2;
      ctx.strokeRect(10, 10, W - 20, H - 20);
      ctx.strokeStyle = 'rgba(240, 185, 58, 0.12)';
      ctx.lineWidth = 1;
      ctx.strokeRect(16, 16, W - 32, H - 32);
      ctx.restore();
    }

    function drawCompassRose(cx, cy, r) {
      ctx.save();
      ctx.translate(cx, cy);
      ctx.strokeStyle = 'rgba(240, 185, 58, 0.42)';
      ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.stroke();
      ctx.beginPath(); ctx.arc(0, 0, r * 0.78, 0, Math.PI * 2); ctx.stroke();

      // 8-point star
      for (var i = 0; i < 8; i++) {
        var a = (Math.PI / 4) * i - Math.PI / 2;
        var len = (i % 2 === 0) ? r * 0.96 : r * 0.62;
        var spread = (i % 2 === 0) ? 0.22 : 0.16;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(Math.cos(a - spread) * r * 0.22, Math.sin(a - spread) * r * 0.22);
        ctx.lineTo(Math.cos(a) * len, Math.sin(a) * len);
        ctx.closePath();
        ctx.fillStyle = (i % 2 === 0) ? 'rgba(240, 185, 58, 0.52)' : 'rgba(240, 185, 58, 0.25)';
        ctx.fill();

        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(Math.cos(a + spread) * r * 0.22, Math.sin(a + spread) * r * 0.22);
        ctx.lineTo(Math.cos(a) * len, Math.sin(a) * len);
        ctx.closePath();
        ctx.fillStyle = 'rgba(15, 23, 42, 0.72)';
        ctx.fill();
        ctx.strokeStyle = 'rgba(240, 185, 58, 0.45)';
        ctx.lineWidth = 0.8;
        ctx.stroke();
      }
      ctx.fillStyle = '#f0b93a';
      ctx.font = '700 12px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('N', 0, -r - 11);
      ctx.fillText('S', 0, r + 11);
      ctx.fillText('E', r + 11, 0);
      ctx.fillText('W', -r - 11, 0);
      ctx.restore();
    }

    function drawSeaLanes() {
      ctx.save();
      ctx.strokeStyle = 'rgba(240, 201, 110, 0.42)';
      ctx.lineWidth = 2.2;
      ctx.setLineDash([7, 6]);
      ctx.lineDashOffset = -fx.time * 16;

      for (var i = 0; i < M.SEA_LANES.length; i++) {
        var lane = M.SEA_LANES[i];
        var a = M.BY_ID[lane[0]];
        var b = M.BY_ID[lane[1]];
        if (!a || !b) continue;
        if (lane[2] === 'wrap') {
          // Alaska left edge & Kamchatka right edge wrap
          ctx.beginPath(); ctx.moveTo(a.cx - 28, a.cy); ctx.lineTo(14, a.cy); ctx.stroke();
          ctx.beginPath(); ctx.moveTo(b.cx + 28, b.cy); ctx.lineTo(W - 14, b.cy); ctx.stroke();
          ctx.setLineDash([]);
          ctx.fillStyle = '#f0c96e';
          ctx.font = '700 11px system-ui, sans-serif';
          ctx.textAlign = 'left';
          ctx.fillText('◀ KAMCHATKA', 18, a.cy - 10);
          ctx.textAlign = 'right';
          ctx.fillText('ALASKA ▶', W - 18, b.cy - 10);
          ctx.setLineDash([7, 6]);
        } else {
          ctx.beginPath();
          ctx.moveTo(a.cx, a.cy);
          ctx.lineTo(b.cx, b.cy);
          ctx.stroke();
        }
      }
      ctx.restore();
    }

    function tracePoly(poly) {
      ctx.beginPath();
      ctx.moveTo(poly[0][0], poly[0][1]);
      for (var i = 1; i < poly.length; i++) ctx.lineTo(poly[i][0], poly[i][1]);
      ctx.closePath();
    }

    function drawTerritories() {
      var st = view.state;
      var pulse = 0.5 + 0.5 * Math.sin(fx.time * 5.2);

      // 1. Soft ocean drop-shadow under landmasses
      ctx.save();
      ctx.shadowColor = 'rgba(0, 0, 0, 0.55)';
      ctx.shadowBlur = 14;
      ctx.shadowOffsetY = 4;
      for (var s = 0; s < M.TERRITORIES.length; s++) {
        tracePoly(M.TERRITORIES[s].poly);
        ctx.fillStyle = '#1b2636';
        ctx.fill();
      }
      ctx.restore();

      // 2. Parchment + Continent tint + Player Ownership fill
      for (var i = 0; i < M.TERRITORIES.length; i++) {
        var t = M.TERRITORIES[i];
        var cont = M.CONT_BY_ID[t.continent];
        var ts = st ? st.territories[t.id] : null;
        var owner = (ts && ts.owner !== null) ? st.players[ts.owner] : null;
        var isHover = view.hoverId === t.id;
        var isSel = view.selectedId === t.id;
        var targetKind = view.targetIds[t.id];

        ctx.save();
        tracePoly(t.poly);

        // Warm parchment undercoat tinted by continent
        ctx.fillStyle = cont ? cont.tint : '#c9b38c';
        ctx.globalAlpha = owner ? 0.34 : 0.72;
        ctx.fill();

        // Player desk fill overlay
        if (owner) {
          ctx.globalAlpha = isHover || isSel ? 0.88 : 0.72;
          ctx.fillStyle = owner.fill;
          ctx.fill();
        }

        // Subtle highlight sheen for hover/selected
        if (isSel) {
          ctx.globalAlpha = 0.25 + pulse * 0.18;
          ctx.fillStyle = '#fde047';
          ctx.fill();
        } else if (isHover) {
          ctx.globalAlpha = 0.18;
          ctx.fillStyle = '#ffffff';
          ctx.fill();
        }

        // Territory border
        ctx.globalAlpha = 1;
        if (isSel) {
          ctx.strokeStyle = '#fde047';
          ctx.lineWidth = 4;
        } else if (targetKind === 'attack') {
          ctx.strokeStyle = 'rgba(251, 113, 133, ' + (0.65 + pulse * 0.35) + ')';
          ctx.lineWidth = 3.4;
        } else if (targetKind === 'fortify') {
          ctx.strokeStyle = 'rgba(52, 211, 153, ' + (0.65 + pulse * 0.35) + ')';
          ctx.lineWidth = 3.2;
        } else if (targetKind === 'deploy' || targetKind === 'claim') {
          ctx.strokeStyle = 'rgba(240, 185, 58, ' + (0.45 + pulse * 0.35) + ')';
          ctx.lineWidth = 2.4;
        } else if (isHover) {
          ctx.strokeStyle = '#f8fafc';
          ctx.lineWidth = 2.8;
        } else {
          ctx.strokeStyle = cont ? cont.stroke : 'rgba(240, 185, 58, 0.55)';
          ctx.lineWidth = 1.65;
        }
        ctx.stroke();
        ctx.restore();
      }

      // 3. Territory names (clean legible cartographic typography)
      ctx.save();
      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';
      ctx.font = '600 10.5px system-ui, -apple-system, sans-serif';
      for (var n = 0; n < M.TERRITORIES.length; n++) {
        var tn = M.TERRITORIES[n];
        var label = tn.name.replace('Northwest Territory', 'NW Territory').replace('Western United States', 'Western US').replace('Eastern United States', 'Eastern US').replace('Western Australia', 'W. Australia').replace('Eastern Australia', 'E. Australia');
        var lx = tn.cx;
        var ly = tn.cy + 18;
        ctx.lineWidth = 3;
        ctx.strokeStyle = 'rgba(4, 9, 18, 0.88)';
        ctx.strokeText(label, lx, ly);
        ctx.fillStyle = (view.hoverId === tn.id || view.selectedId === tn.id) ? '#fde047' : '#f1f5f9';
        ctx.fillText(label, lx, ly);
      }
      ctx.restore();
    }

    function drawAttackPreviewArrow() {
      if (!view.selectedId) return;
      var toId = view.previewToId || (view.hoverId && view.targetIds[view.hoverId] ? view.hoverId : null);
      if (!toId || toId === view.selectedId) return;
      var a = M.BY_ID[view.selectedId];
      var b = M.BY_ID[toId];
      if (!a || !b) return;
      var kind = view.targetIds[toId] || 'attack';
      var col = kind === 'fortify' ? '#34d399' : '#fb7185';
      var wrap = (a.id === 'alaska' && b.id === 'kamchatka') || (a.id === 'kamchatka' && b.id === 'alaska');

      ctx.save();
      ctx.strokeStyle = col;
      ctx.lineWidth = 4;
      ctx.shadowColor = col;
      ctx.shadowBlur = 10;
      ctx.setLineDash([10, 6]);
      ctx.lineDashOffset = -fx.time * 42;
      if (wrap) {
        ctx.beginPath(); ctx.moveTo(a.cx, a.cy); ctx.lineTo(a.id === 'alaska' ? 12 : W - 12, a.cy); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(b.id === 'alaska' ? 12 : W - 12, b.cy); ctx.lineTo(b.cx, b.cy); ctx.stroke();
      } else {
        ctx.beginPath(); ctx.moveTo(a.cx, a.cy); ctx.lineTo(b.cx, b.cy); ctx.stroke();
        // Arrowhead
        var ang = Math.atan2(b.cy - a.cy, b.cx - a.cx);
        var hx = b.cx - Math.cos(ang) * 22;
        var hy = b.cy - Math.sin(ang) * 22;
        ctx.setLineDash([]);
        ctx.fillStyle = col;
        ctx.beginPath();
        ctx.moveTo(hx, hy);
        ctx.lineTo(hx - Math.cos(ang - 0.45) * 14, hy - Math.sin(ang - 0.45) * 14);
        ctx.lineTo(hx - Math.cos(ang + 0.45) * 14, hy - Math.sin(ang + 0.45) * 14);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
    }

    function drawTroopBadges() {
      var st = view.state;
      if (!st) return;

      for (var i = 0; i < M.TERRITORIES.length; i++) {
        var t = M.TERRITORIES[i];
        var ts = st.territories[t.id];
        if (!ts || ts.owner === null) continue;
        var owner = st.players[ts.owner];
        var pieces = M.decomposePieces(ts.troops);
        var isSel = view.selectedId === t.id;
        var isTgt = view.targetIds[t.id] === 'attack';

        ctx.save();
        // Capital Crown above badge
        if (ts.isCapital) {
          ctx.fillStyle = '#fde047';
          ctx.strokeStyle = '#422006';
          ctx.lineWidth = 1.6;
          var cy = t.cy - 20;
          ctx.beginPath();
          ctx.moveTo(t.cx - 10, cy + 4);
          ctx.lineTo(t.cx - 12, cy - 5);
          ctx.lineTo(t.cx - 5, cy - 1);
          ctx.lineTo(t.cx, cy - 8);
          ctx.lineTo(t.cx + 5, cy - 1);
          ctx.lineTo(t.cx + 12, cy - 5);
          ctx.lineTo(t.cx + 10, cy + 4);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
        }

        // Crisp circular tabletop token badge
        var r = isSel ? 17.5 : 15.5;
        ctx.beginPath();
        ctx.arc(t.cx, t.cy, r, 0, Math.PI * 2);
        ctx.fillStyle = owner.dark;
        ctx.fill();
        ctx.lineWidth = isSel ? 3 : (isTgt ? 2.6 : 2);
        ctx.strokeStyle = isSel ? '#fde047' : (isTgt ? '#fb7185' : '#f0b93a');
        ctx.stroke();

        // Inner colored disc
        ctx.beginPath();
        ctx.arc(t.cx, t.cy, r - 2.6, 0, Math.PI * 2);
        ctx.fillStyle = owner.fill;
        ctx.fill();

        // Numeric contract count
        ctx.fillStyle = owner.text;
        ctx.font = '800 ' + (ts.troops >= 100 ? '11.5' : '13.5') + 'px system-ui, -apple-system, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(String(ts.troops), t.cx, t.cy + 0.5);

        // Iconic 10 / 5 / 1 tabletop piece pips right beside the badge (Whale=gold diamond, Spread=cyan triangle, Contract=dot)
        var pipX = t.cx + r + 5;
        var pipY = t.cy - 8;
        if (pieces.whales > 0) {
          ctx.fillStyle = '#fde047';
          ctx.strokeStyle = '#090d18';
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(pipX, pipY - 5);
          ctx.lineTo(pipX + 5, pipY);
          ctx.lineTo(pipX, pipY + 5);
          ctx.lineTo(pipX - 5, pipY);
          ctx.closePath();
          ctx.fill(); ctx.stroke();
          pipY += 9;
        }
        if (pieces.spreads > 0) {
          ctx.fillStyle = '#38bdf8';
          ctx.strokeStyle = '#090d18';
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(pipX, pipY - 4.5);
          ctx.lineTo(pipX + 4.5, pipY + 3.5);
          ctx.lineTo(pipX - 4.5, pipY + 3.5);
          ctx.closePath();
          ctx.fill(); ctx.stroke();
        }
        ctx.restore();
      }
    }

    function drawContinentCartouches() {
      var st = view.state;
      ctx.save();
      for (var i = 0; i < M.CONTINENTS.length; i++) {
        var c = M.CONTINENTS[i];
        var holder = null;
        if (st) {
          var list = M.CONT_TERRITORIES[c.id];
          var first = st.territories[list[0]].owner;
          if (first !== null && list.every(function (id) { return st.territories[id].owner === first; })) {
            holder = st.players[first];
          }
        }
        var x = c.labelPos[0], y = c.labelPos[1];
        var title = c.name.toUpperCase() + '  +' + c.bonus;
        var sub = c.subtitle;
        ctx.font = '800 11px system-ui, sans-serif';
        var tw = Math.max(ctx.measureText(title).width, ctx.measureText(sub).width) + 22;
        var bh = 32;

        ctx.fillStyle = holder ? 'rgba(15, 23, 42, 0.94)' : 'rgba(6, 12, 24, 0.80)';
        ctx.strokeStyle = holder ? holder.fill : 'rgba(240, 185, 58, 0.42)';
        ctx.lineWidth = holder ? 2.2 : 1.2;
        roundRect(x - tw / 2, y - bh / 2, tw, bh, 7);
        ctx.fill();
        ctx.stroke();

        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = holder ? '#fde047' : c.stroke;
        ctx.font = '800 11px system-ui, sans-serif';
        ctx.fillText(title, x, y - 6);
        ctx.fillStyle = 'rgba(226, 232, 240, 0.82)';
        ctx.font = '600 9.5px system-ui, sans-serif';
        ctx.fillText(holder ? (holder.name + ' Controls') : sub, x, y + 7);
      }
      ctx.restore();
    }

    function roundRect(x, y, w, h, r) {
      ctx.beginPath();
      ctx.moveTo(x + r, y);
      ctx.lineTo(x + w - r, y);
      ctx.quadraticCurveTo(x + w, y, x + w, y + r);
      ctx.lineTo(x + w, y + h - r);
      ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
      ctx.lineTo(x + r, y + h);
      ctx.quadraticCurveTo(x, y + h, x, y + h - r);
      ctx.lineTo(x, y + r);
      ctx.quadraticCurveTo(x, y, x + r, y);
      ctx.closePath();
    }

    function updateAndDrawFX(dt) {
      // Marches
      for (var m = fx.marches.length - 1; m >= 0; m--) {
        var mc = fx.marches[m];
        mc.life -= dt;
        if (mc.life <= 0) { fx.marches.splice(m, 1); continue; }
        var p = 1 - mc.life / mc.maxLife;
        var mx, my;
        if (mc.wrap) {
          mx = p < 0.5 ? (mc.x1 + (0 - mc.x1) * (p * 2)) : (W + (mc.x2 - W) * ((p - 0.5) * 2));
          my = mc.y1 + (mc.y2 - mc.y1) * p;
        } else {
          mx = mc.x1 + (mc.x2 - mc.x1) * p;
          my = mc.y1 + (mc.y2 - mc.y1) * p;
        }
        ctx.save();
        ctx.strokeStyle = mc.kind === 'fortify' ? 'rgba(52,211,153,0.75)' : 'rgba(251,113,133,0.8)';
        ctx.lineWidth = 3;
        if (!mc.wrap) {
          ctx.beginPath(); ctx.moveTo(mc.x1, mc.y1); ctx.lineTo(mx, my); ctx.stroke();
        }
        ctx.beginPath();
        ctx.arc(mx, my, 12, 0, Math.PI * 2);
        ctx.fillStyle = mc.color;
        ctx.fill();
        ctx.lineWidth = 2.4;
        ctx.strokeStyle = '#fde047';
        ctx.stroke();
        ctx.fillStyle = '#ffffff';
        ctx.font = '800 11px system-ui, sans-serif';
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText(String(mc.count), mx, my + 0.5);
        ctx.restore();
      }

      // Expanding rings
      for (var r = fx.rings.length - 1; r >= 0; r--) {
        var rg = fx.rings[r];
        rg.life -= dt;
        if (rg.life <= 0) { fx.rings.splice(r, 1); continue; }
        var prog = 1 - rg.life / rg.maxLife;
        var curR = rg.r + (rg.maxR - rg.r) * prog;
        ctx.save();
        ctx.globalAlpha = Math.max(0, 1 - prog);
        ctx.strokeStyle = rg.color;
        ctx.lineWidth = rg.width * (1 - prog * 0.5);
        ctx.beginPath();
        ctx.arc(rg.x, rg.y, curR, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      // Burst sparks
      for (var b = fx.bursts.length - 1; b >= 0; b--) {
        var pt = fx.bursts[b];
        pt.life -= dt;
        if (pt.life <= 0) { fx.bursts.splice(b, 1); continue; }
        pt.x += pt.vx * dt;
        pt.y += pt.vy * dt;
        pt.vx *= 0.94;
        pt.vy *= 0.94;
        ctx.save();
        ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
        ctx.fillStyle = pt.color;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, pt.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // Floating damage / deploy popups
      for (var f = fx.floats.length - 1; f >= 0; f--) {
        var fl = fx.floats[f];
        fl.life -= dt;
        if (fl.life <= 0) { fx.floats.splice(f, 1); continue; }
        fl.y += fl.vy * dt;
        ctx.save();
        ctx.globalAlpha = Math.min(1, (fl.life / fl.maxLife) * 1.4);
        ctx.font = '900 ' + fl.size + 'px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.lineWidth = 4;
        ctx.strokeStyle = 'rgba(4, 9, 18, 0.92)';
        ctx.strokeText(fl.text, fl.x, fl.y);
        ctx.fillStyle = fl.color;
        ctx.fillText(fl.text, fl.x, fl.y);
        ctx.restore();
      }

      // Golden fanfare banner overlay
      for (var bn = fx.banners.length - 1; bn >= 0; bn--) {
        var br = fx.banners[bn];
        br.life -= dt;
        if (br.life <= 0) { fx.banners.splice(bn, 1); continue; }
        var a = br.life > br.maxLife - 0.25
          ? (br.maxLife - br.life) / 0.25
          : Math.min(1, br.life / 0.4);
        ctx.save();
        ctx.globalAlpha = a;
        var bw = 540, bh = 74, bx = (W - bw) / 2, by = 42;
        ctx.fillStyle = 'rgba(6, 12, 26, 0.94)';
        ctx.strokeStyle = br.accent;
        ctx.lineWidth = 3;
        roundRect(bx, by, bw, bh, 12);
        ctx.fill();
        ctx.stroke();
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = '#fde047';
        ctx.font = '900 22px system-ui, sans-serif';
        ctx.fillText(br.title, W / 2, by + 26);
        if (br.subtitle) {
          ctx.fillStyle = '#e2e8f0';
          ctx.font = '600 13px system-ui, sans-serif';
          ctx.fillText(br.subtitle, W / 2, by + 51);
        }
        ctx.restore();
      }
    }

    function frame(ts) {
      if (!running) return;
      if (!lastTs) lastTs = ts;
      var dt = Math.min(0.05, (ts - lastTs) / 1000);
      lastTs = ts;
      fx.time += dt;
      if (fx.shake > 0) fx.shake = Math.max(0, fx.shake - dt * 26);

      recalcCamera();

      ctx.save();
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.fillStyle = '#040a14';
      ctx.fillRect(0, 0, cssW, cssH);

      var shx = fx.shake > 0.1 ? (Math.random() - 0.5) * fx.shake : 0;
      var shy = fx.shake > 0.1 ? (Math.random() - 0.5) * fx.shake : 0;
      ctx.translate(cam.tx + shx, cam.ty + shy);
      ctx.scale(cam.scale, cam.scale);

      drawOceanBackground();
      drawSeaLanes();
      drawTerritories();
      drawAttackPreviewArrow();
      drawTroopBadges();
      drawContinentCartouches();
      updateAndDrawFX(dt);

      ctx.restore();
      rafId = requestAnimationFrame(frame);
    }

    function start() {
      if (running) return;
      running = true;
      lastTs = 0;
      recalcCamera();
      rafId = requestAnimationFrame(frame);
    }

    function stop() {
      running = false;
      if (rafId) cancelAnimationFrame(rafId);
      rafId = 0;
    }

    return {
      start: start,
      stop: stop,
      resize: recalcCamera,
      zoomBy: zoomBy,
      panBy: panBy,
      resetView: resetView,
      screenToMap: screenToMap,
      setView: function (next) {
        if (next.state !== undefined) view.state = next.state;
        if (next.hoverId !== undefined) view.hoverId = next.hoverId;
        if (next.selectedId !== undefined) view.selectedId = next.selectedId;
        if (next.targetIds !== undefined) view.targetIds = next.targetIds;
        if (next.previewToId !== undefined) view.previewToId = next.previewToId;
      },
      spawnDeploy: spawnDeploy,
      spawnMarch: spawnMarch,
      spawnClash: spawnClash,
      spawnCapture: spawnCapture,
      spawnBanner: spawnBanner
    };
  }

  window.AQRiskRender = { createRenderer: createRenderer };
})();
