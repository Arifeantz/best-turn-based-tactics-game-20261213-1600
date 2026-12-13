// Board rendering: terrain with readable cover/high-ground/water language,
// move and range overlays that tint rather than hide the board, and a
// distinct hand-drawn silhouette for every warden and pest class.
import { G, tileAt, unitById, activeUnit } from './state.js';
import { classOf } from './data-units.js';
import { GRID_W, GRID_H } from './missions.js';
import { LAYOUT, tileCenter, roundRect } from './effects.js';

const T = LAYOUT.tile;

export function drawBoard(ctx, overlays) {
  const { boardX, boardY } = LAYOUT;
  ctx.save();
  if (G.shake > 0) {
    ctx.translate((Math.random() - 0.5) * G.shake, (Math.random() - 0.5) * G.shake);
  }
  // Brass frame around the beds.
  ctx.fillStyle = '#8a6a2a';
  roundRect(ctx, boardX - 7, boardY - 7, GRID_W * T + 14, GRID_H * T + 14, 12); ctx.fill();
  ctx.fillStyle = '#c9a24d';
  roundRect(ctx, boardX - 4, boardY - 4, GRID_W * T + 8, GRID_H * T + 8, 10); ctx.fill();

  for (let y = 0; y < GRID_H; y++)
    for (let x = 0; x < GRID_W; x++) drawTerrainTile(ctx, x, y);

  drawOverlays(ctx, overlays || {});

  // Units sorted by row so lower ones overlap naturally.
  const sorted = G.units.filter((u) => u.alive).slice().sort((a, b) => a.py - b.py);
  for (const unit of sorted) drawUnit(ctx, unit);

  drawCursorAndHover(ctx);
  ctx.restore();
}

function drawTerrainTile(ctx, x, y) {
  const px = LAYOUT.boardX + x * T, py = LAYOUT.boardY + y * T;
  const ch = tileAt(x, y);
  const checker = (x + y) % 2 === 0;
  // Base bed.
  ctx.fillStyle = checker ? '#7fae56' : '#74a24e';
  if (ch === ',' || ch === 'S') ctx.fillStyle = checker ? '#cbb98d' : '#c0ab7c';
  if (ch === '~') ctx.fillStyle = '#2f7fb8';
  if (ch === '^') ctx.fillStyle = checker ? '#d9b45f' : '#cfa94f';
  if (ch === '#') ctx.fillStyle = '#9fd4d9';
  ctx.fillRect(px, py, T, T);

  if (ch === '.' || ch === 'f' || ch === 'x') {
    // Furrows in the soil.
    ctx.strokeStyle = 'rgba(70,45,20,0.20)';
    ctx.lineWidth = 3;
    for (let i = 1; i <= 2; i++) {
      ctx.beginPath();
      ctx.moveTo(px + 6, py + i * T / 3);
      ctx.lineTo(px + T - 6, py + i * T / 3);
      ctx.stroke();
    }
    // A few seedlings, deterministic per tile.
    const seed = (x * 31 + y * 17) % 5;
    ctx.fillStyle = '#4e7d33';
    for (let i = 0; i < seed; i++) {
      const sx = px + 10 + ((x * 13 + i * 19) % 42);
      const sy = py + 12 + ((y * 11 + i * 23) % 40);
      ctx.beginPath(); ctx.ellipse(sx, sy, 4, 2.4, 0.6, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.ellipse(sx + 4, sy - 2, 4, 2.4, -0.6, 0, Math.PI * 2); ctx.fill();
    }
  }
  if (ch === ',' || ch === 'S') {
    ctx.fillStyle = 'rgba(120,100,60,0.35)';
    for (let i = 0; i < 3; i++) {
      ctx.beginPath();
      ctx.ellipse(px + 14 + i * 18, py + 16 + (i % 2) * 26, 8, 5.5, 0.3, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  if (ch === 'f') drawHedge(ctx, px, py, x, y);
  if (ch === '^') drawTerrace(ctx, px, py);
  if (ch === '~') drawPond(ctx, px, py, x, y);
  if (ch === 'x') drawThorns(ctx, px, py, x, y);
  if (ch === '#') drawGlassWall(ctx, px, py);
  if (ch === 'H') drawGlassHeart(ctx, px, py);
  if (ch === 'S') drawSundial(ctx, px, py);

  ctx.strokeStyle = 'rgba(20,50,30,0.28)';
  ctx.lineWidth = 1;
  ctx.strokeRect(px + 0.5, py + 0.5, T - 1, T - 1);
}

function drawHedge(ctx, px, py, x, y) {
  const blobs = [[18, 22, 17], [42, 18, 16], [30, 38, 19], [14, 44, 14], [48, 44, 15]];
  for (const [bx, by, r] of blobs) {
    ctx.fillStyle = '#2c6e3e';
    ctx.beginPath(); ctx.arc(px + bx, py + by, r, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#3d8a4f';
    ctx.beginPath(); ctx.arc(px + bx - 4, py + by - 5, r * 0.62, 0, Math.PI * 2); ctx.fill();
  }
  ctx.fillStyle = '#e86a92';
  const seed = (x * 7 + y * 13) % 4;
  for (let i = 0; i < 3 + seed; i++) {
    ctx.beginPath();
    ctx.arc(px + 12 + ((x * 17 + i * 21) % 40), py + 14 + ((y * 19 + i * 15) % 36), 2.6, 0, Math.PI * 2);
    ctx.fill();
  }
  // Cover shield badge so the rule reads at a glance.
  ctx.fillStyle = 'rgba(10,40,26,0.75)';
  roundRect(ctx, px + T - 21, py + 3, 18, 15, 4); ctx.fill();
  ctx.fillStyle = '#bff0cd';
  ctx.font = '700 10px "Segoe UI", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('⛨', px + T - 12, py + 14.5);
}

function drawTerrace(ctx, px, py) {
  ctx.fillStyle = 'rgba(255,240,190,0.55)';
  ctx.fillRect(px + 3, py + 3, T - 6, 10);
  ctx.fillStyle = 'rgba(120,84,20,0.5)';
  ctx.fillRect(px + 3, py + T - 9, T - 6, 6);
  ctx.strokeStyle = 'rgba(120,84,20,0.65)';
  ctx.lineWidth = 2;
  ctx.strokeRect(px + 4, py + 4, T - 8, T - 8);
  ctx.fillStyle = '#7a5510';
  ctx.font = '800 13px "Segoe UI", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('▲', px + T / 2, py + 17);
}

function drawPond(ctx, px, py, x, y) {
  const grad = ctx.createLinearGradient(px, py, px, py + T);
  grad.addColorStop(0, '#3d9bd6');
  grad.addColorStop(1, '#25689c');
  ctx.fillStyle = grad;
  ctx.fillRect(px, py, T, T);
  ctx.strokeStyle = 'rgba(220,245,255,0.75)';
  ctx.lineWidth = 2.4;
  for (let i = 0; i < 3; i++) {
    const wy = py + 16 + i * 17;
    const wob = Math.sin(G.time * 2.2 + x * 1.7 + y + i * 2.1) * 4;
    ctx.beginPath();
    ctx.moveTo(px + 8 + wob, wy);
    ctx.quadraticCurveTo(px + T / 2, wy - 6, px + T - 8 + wob, wy);
    ctx.stroke();
  }
  ctx.fillStyle = '#3f9e57';
  ctx.beginPath(); ctx.ellipse(px + 18, py + 44, 10, 6, 0.4, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#f6a8c9';
  ctx.beginPath(); ctx.arc(px + 18, py + 42, 3.4, 0, Math.PI * 2); ctx.fill();
}

function drawThorns(ctx, px, py, x, y) {
  ctx.strokeStyle = '#4a3421';
  ctx.lineWidth = 3.4;
  ctx.lineCap = 'round';
  for (let i = 0; i < 5; i++) {
    const bx = px + 9 + i * 11;
    const lean = ((x + i * 3 + y) % 3 - 1) * 6;
    ctx.beginPath();
    ctx.moveTo(bx, py + T - 7);
    ctx.quadraticCurveTo(bx + lean, py + T / 2, bx + lean * 1.6, py + 9 + (i % 2) * 7);
    ctx.stroke();
    ctx.fillStyle = '#c9d6b8';
    ctx.beginPath();
    ctx.moveTo(bx + lean * 1.6 - 3.4, py + 16 + (i % 2) * 7);
    ctx.lineTo(bx + lean * 1.6 + 3.4, py + 16 + (i % 2) * 7);
    ctx.lineTo(bx + lean * 1.6, py + 5 + (i % 2) * 7);
    ctx.closePath(); ctx.fill();
  }
  ctx.fillStyle = 'rgba(60,20,10,0.8)';
  roundRect(ctx, px + 3, py + 3, 25, 15, 4); ctx.fill();
  ctx.fillStyle = '#ffd9c4';
  ctx.font = '700 10px "Segoe UI", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('-4♥', px + 15.5, py + 14.5);
}

function drawGlassWall(ctx, px, py) {
  const grad = ctx.createLinearGradient(px, py, px + T, py + T);
  grad.addColorStop(0, '#cdeef2');
  grad.addColorStop(0.5, '#8fc9d4');
  grad.addColorStop(1, '#b7e2ea');
  ctx.fillStyle = grad;
  ctx.fillRect(px + 2, py + 2, T - 4, T - 4);
  ctx.strokeStyle = '#5d8a94';
  ctx.lineWidth = 3;
  ctx.strokeRect(px + 3, py + 3, T - 6, T - 6);
  ctx.beginPath();
  ctx.moveTo(px + T / 2, py + 3); ctx.lineTo(px + T / 2, py + T - 3);
  ctx.moveTo(px + 3, py + T / 2); ctx.lineTo(px + T - 3, py + T / 2);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,0.85)';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(px + 12, py + T - 14); ctx.lineTo(px + 30, py + 12);
  ctx.stroke();
}

function drawGlassHeart(ctx, px, py) {
  ctx.fillStyle = '#e8dcc0';
  ctx.beginPath(); ctx.ellipse(px + T / 2, py + T - 12, 22, 8, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#b08a3e';
  ctx.fillRect(px + T / 2 - 4, py + T - 26, 8, 16);
  const pulse = 1 + Math.sin(G.time * 3) * 0.06;
  ctx.save();
  ctx.translate(px + T / 2, py + 26);
  ctx.scale(pulse, pulse);
  ctx.shadowColor = '#7fe7ff';
  ctx.shadowBlur = 18;
  const grad = ctx.createLinearGradient(0, -20, 0, 20);
  grad.addColorStop(0, '#d8fbff');
  grad.addColorStop(0.55, '#54c8e8');
  grad.addColorStop(1, '#1d7fb8');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(0, -21); ctx.lineTo(14, -4); ctx.lineTo(8, 18); ctx.lineTo(-8, 18); ctx.lineTo(-14, -4);
  ctx.closePath(); ctx.fill();
  ctx.shadowBlur = 0;
  ctx.strokeStyle = 'rgba(255,255,255,0.9)';
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(0, -21); ctx.lineTo(0, 18); ctx.stroke();
  ctx.restore();
  if (G.heartMax > 0) {
    ctx.fillStyle = 'rgba(8,30,24,0.8)';
    roundRect(ctx, px + 7, py + 2, T - 14, 13, 4); ctx.fill();
    ctx.fillStyle = '#54c8e8';
    roundRect(ctx, px + 9, py + 4.5, (T - 18) * Math.max(0, G.heartHp / G.heartMax), 8, 3); ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = '700 9.5px "Segoe UI", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('HEART ' + Math.max(0, G.heartHp), px + T / 2, py + 12.5);
  }
}

function drawSundial(ctx, px, py) {
  ctx.fillStyle = '#a8a29a';
  ctx.beginPath(); ctx.ellipse(px + T / 2, py + T / 2 + 4, 23, 17, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#cfc9bd';
  ctx.beginPath(); ctx.ellipse(px + T / 2, py + T / 2, 23, 17, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#7a7466';
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.ellipse(px + T / 2, py + T / 2, 17, 12, 0, 0, Math.PI * 2); ctx.stroke();
  ctx.fillStyle = '#b08a3e';
  ctx.beginPath();
  ctx.moveTo(px + T / 2, py + T / 2 + 8);
  ctx.lineTo(px + T / 2 + 15, py + T / 2 - 12);
  ctx.lineTo(px + T / 2 + 3, py + T / 2 + 8);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#5d4a16';
  ctx.font = '800 10px "Segoe UI", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('SEIZE', px + T / 2, py + 13);
}

function drawOverlays(ctx, overlays) {
  const paint = (tiles, fill, stroke) => {
    if (!tiles) return;
    for (const t of tiles) {
      const px = LAYOUT.boardX + t.x * T, py = LAYOUT.boardY + t.y * T;
      ctx.fillStyle = fill;
      ctx.fillRect(px + 1.5, py + 1.5, T - 3, T - 3);
      if (stroke) {
        ctx.strokeStyle = stroke;
        ctx.lineWidth = 2;
        ctx.strokeRect(px + 2.5, py + 2.5, T - 5, T - 5);
      }
    }
  };
  paint(overlays.move, 'rgba(50,150,255,0.42)', 'rgba(160,225,255,0.9)');
  paint(overlays.attack, 'rgba(255,70,45,0.42)', 'rgba(255,170,150,0.95)');
  paint(overlays.ability, 'rgba(255,190,40,0.42)', 'rgba(255,230,150,0.95)');
  paint(overlays.aoe, 'rgba(255,110,30,0.55)', 'rgba(255,220,140,1)');
  if (overlays.path && overlays.path.length) {
    ctx.save();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 4;
    ctx.setLineDash([2, 9]);
    ctx.lineCap = 'round';
    const active = activeUnit();
    if (active) {
      const start = tileCenter(active.x, active.y);
      ctx.beginPath(); ctx.moveTo(start.x, start.y);
      for (const step of overlays.path) {
        const c = tileCenter(step.x, step.y);
        ctx.lineTo(c.x, c.y);
      }
      ctx.stroke();
    }
    ctx.restore();
  }
  // Move-cost pips on the hovered destination.
  if (overlays.hoverCost != null && G.hover) {
    const c = tileCenter(G.hover.x, G.hover.y);
    ctx.fillStyle = 'rgba(8,30,24,0.85)';
    roundRect(ctx, c.x - 17, c.y - T / 2 - 2, 34, 17, 5); ctx.fill();
    ctx.fillStyle = '#bfe9ff';
    ctx.font = '700 11px "Segoe UI", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(overlays.hoverCost + ' move', c.x, c.y - T / 2 + 10.5);
  }
}

function drawCursorAndHover(ctx) {
  const drawBox = (tile, color, width) => {
    if (!tile) return;
    const px = LAYOUT.boardX + tile.x * T, py = LAYOUT.boardY + tile.y * T;
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    const L = 13, o = 3;
    ctx.beginPath();
    for (const [cx, cy, dx, dy] of [[px + o, py + o, 1, 1], [px + T - o, py + o, -1, 1],
      [px + o, py + T - o, 1, -1], [px + T - o, py + T - o, -1, -1]]) {
      ctx.moveTo(cx + dx * L, cy); ctx.lineTo(cx, cy); ctx.lineTo(cx, cy + dy * L);
    }
    ctx.stroke();
  };
  drawBox(G.hover, 'rgba(255,255,255,0.95)', 3);
  if (!G.hover || G.cursor.x !== G.hover.x || G.cursor.y !== G.hover.y) {
    drawBox(G.cursor, 'rgba(255,215,94,0.9)', 2.5);
  }
}

// ---- Unit silhouettes -----------------------------------------------------
// Wardens are round clockwork gardeners with a brass winding key; each class
// carries one unmistakable tool. Pests are low, wide and rusty. Team is read
// from the ring under the unit (teal warden, rust pest) plus the HP bar.

export function drawUnit(ctx, unit) {
  const c = tileCenter(unit.px, unit.py);
  const bob = Math.sin(G.time * 3.2 + unit.bobSeed) * 1.6;
  const cx = c.x + unit.lungeX, cy = c.y + 8 + bob + unit.lungeY;
  const cls = classOf(unit) || { color: '#888', dark: '#555', accent: '#fff' };
  const active = activeUnit();
  const isActive = active && active.id === unit.id && G.screen === 'battle';
  const isSelected = G.selectedId === unit.id;

  // Ground shadow + team ring.
  ctx.fillStyle = 'rgba(10,35,22,0.35)';
  ctx.beginPath(); ctx.ellipse(c.x, c.y + 22, 21, 7, 0, 0, Math.PI * 2); ctx.fill();
  ctx.lineWidth = isActive ? 4 : 3;
  ctx.strokeStyle = unit.side === 'hero' ? '#19d3c5' : '#ff5a3c';
  if (unit.acted && G.screen === 'battle') ctx.strokeStyle = 'rgba(160,160,160,0.55)';
  ctx.beginPath(); ctx.ellipse(c.x, c.y + 21, 22, 8.5, 0, 0, Math.PI * 2); ctx.stroke();
  if (isActive) {
    const pulse = 24 + Math.sin(G.time * 6) * 2.5;
    ctx.strokeStyle = 'rgba(255,215,94,0.95)';
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.ellipse(c.x, c.y + 21, pulse, pulse * 0.38, 0, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = '#ffd75e';
    ctx.beginPath();
    const ay = cy - 52 + Math.sin(G.time * 6) * 3;
    ctx.moveTo(c.x - 8, ay); ctx.lineTo(c.x + 8, ay); ctx.lineTo(c.x, ay + 10);
    ctx.closePath(); ctx.fill();
  }
  if (isSelected && !isActive) {
    ctx.strokeStyle = 'rgba(255,255,255,0.85)';
    ctx.lineWidth = 2;
    ctx.setLineDash([5, 4]);
    ctx.beginPath(); ctx.ellipse(c.x, c.y + 21, 25, 10, 0, 0, Math.PI * 2); ctx.stroke();
    ctx.setLineDash([]);
  }

  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(unit.facing || 1, 1);
  if (unit.acted && unit.side === 'hero' && !isActive) ctx.globalAlpha = 0.72;
  const draw = UNIT_ART[unit.cls] || UNIT_ART.beetle;
  draw(ctx, cls, unit);
  if (unit.flash > 0) {
    ctx.globalAlpha = unit.flash * 0.75;
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.ellipse(0, -8, 21, 24, 0, 0, Math.PI * 2); ctx.fill();
    ctx.globalAlpha = 1;
  }
  ctx.restore();

  drawUnitBadges(ctx, unit, c);
}

function drawUnitBadges(ctx, unit, c) {
  // HP bar with numbers — readable when the screenshot is shrunk.
  const w = 46, x = c.x - w / 2, y = c.y + 27;
  ctx.fillStyle = 'rgba(8,28,22,0.88)';
  roundRect(ctx, x - 1.5, y - 1.5, w + 3, 12, 4); ctx.fill();
  const frac = Math.max(0, unit.hp / unit.maxHp);
  ctx.fillStyle = unit.side === 'hero'
    ? (frac > 0.45 ? '#35d97e' : frac > 0.22 ? '#ffb02e' : '#ff5a3c')
    : (frac > 0.45 ? '#ff7a4d' : '#ff3b30');
  if (frac > 0) { roundRect(ctx, x, y, w * frac, 9, 3); ctx.fill(); }
  ctx.fillStyle = '#ffffff';
  ctx.font = '800 9.5px "Segoe UI", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(unit.hp + '/' + unit.maxHp, c.x, y + 8.5);
  // Status pips: shield, marked, smouldering, cooldown.
  const pips = [];
  if (unit.shield > 0) pips.push(['⛨' + unit.shield, '#54c8e8']);
  if (unit.marked > 0) pips.push(['◎MARK', '#ff5ad2']);
  if (unit.smoulder > 0) pips.push(['🔥', '#ff8a3c']);
  if (unit.side === 'hero' && unit.cd > 0 && unit.cls !== 'turret' && unit.cls !== 'cart') {
    pips.push(['⏳' + unit.cd, '#ffd75e']);
  }
  const pipWidths = pips.map(([text]) => Math.max(26, text.length * 6.4 + 8));
  let px = c.x - pipWidths.reduce((a, b) => a + b + 2, 0) / 2;
  pips.forEach(([text, color], i) => {
    ctx.fillStyle = 'rgba(8,28,22,0.85)';
    roundRect(ctx, px, c.y - 46, pipWidths[i], 14, 4); ctx.fill();
    ctx.fillStyle = color;
    ctx.font = '700 9px "Segoe UI", system-ui, sans-serif';
    ctx.fillText(text, px + pipWidths[i] / 2, c.y - 35.5);
    px += pipWidths[i] + 2;
  });
}

function circle(ctx, x, y, r, fill) {
  ctx.fillStyle = fill;
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
}
function ellipse(ctx, x, y, rx, ry, rot, fill) {
  ctx.fillStyle = fill;
  ctx.beginPath(); ctx.ellipse(x, y, rx, ry, rot || 0, 0, Math.PI * 2); ctx.fill();
}
function limb(ctx, x1, y1, x2, y2, width, color) {
  ctx.strokeStyle = color; ctx.lineWidth = width; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
}

// Shared warden body: brass feet, round enamel belly, glass dome head with
// two eyes, and the winding key turning slowly on the back.
function wardenBody(ctx, cls, unit) {
  const keySpin = Math.sin(G.time * 2.4 + unit.bobSeed) * 0.5;
  ctx.save();
  ctx.translate(-15, -12); ctx.rotate(keySpin);
  ctx.strokeStyle = '#c9a24d'; ctx.lineWidth = 3.4;
  ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(-7, 0); ctx.stroke();
  circle(ctx, -11, -5, 4.6, '#e3bc5e'); circle(ctx, -11, 5, 4.6, '#e3bc5e');
  circle(ctx, -11, -5, 2, '#8a6a2a'); circle(ctx, -11, 5, 2, '#8a6a2a');
  ctx.restore();
  ellipse(ctx, -8, 15, 8, 4.6, 0, '#6b4a1e');
  ellipse(ctx, 9, 15, 8, 4.6, 0, '#6b4a1e');
  const grad = ctx.createLinearGradient(0, -26, 0, 16);
  grad.addColorStop(0, cls.color); grad.addColorStop(1, cls.dark);
  ctx.fillStyle = grad;
  ctx.beginPath(); ctx.ellipse(0, -2, 16.5, 18, 0, 0, Math.PI * 2); ctx.fill();
  ellipse(ctx, 0, 3, 10.5, 11, 0, cls.accent);
  circle(ctx, 0, 0, 4.2, '#c9a24d'); circle(ctx, 0, 0, 1.8, '#6b4a1e');
  // Glass dome head.
  const dome = ctx.createLinearGradient(0, -42, 0, -18);
  dome.addColorStop(0, '#eafcff'); dome.addColorStop(1, '#a8d8e2');
  ctx.fillStyle = dome;
  ctx.beginPath(); ctx.arc(1, -27, 12.5, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#c9a24d'; ctx.lineWidth = 2.6;
  ctx.beginPath(); ctx.arc(1, -27, 12.5, Math.PI * 0.95, Math.PI * 2.05); ctx.stroke();
  circle(ctx, 5.5, -28, 2.5, '#17352b'); circle(ctx, 12, -27, 2.1, '#17352b');
  circle(ctx, 6.3, -29, 0.9, '#ffffff');
  ctx.strokeStyle = 'rgba(255,255,255,0.9)'; ctx.lineWidth = 2.4;
  ctx.beginPath(); ctx.arc(-2, -31, 7, Math.PI * 1.05, Math.PI * 1.55); ctx.stroke();
}

const UNIT_ART = {
  knight(ctx, cls, unit) {
    wardenBody(ctx, cls, unit);
    // Big leaf shield on the front arm.
    ctx.fillStyle = '#1d7a44';
    ctx.beginPath();
    ctx.moveTo(13, -24); ctx.quadraticCurveTo(27, -18, 25, 2);
    ctx.quadraticCurveTo(23, 14, 14, 16); ctx.quadraticCurveTo(8, 2, 10, -14);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#ffd75e'; ctx.lineWidth = 2.4; ctx.stroke();
    limb(ctx, 17, -20, 17, 12, 2, '#8fd6a8');
    // Hedge shears raised.
    limb(ctx, -12, -8, -20, -20, 5, cls.dark);
    ctx.fillStyle = '#d7dee6';
    ctx.beginPath(); ctx.moveTo(-20, -20); ctx.lineTo(-30, -36); ctx.lineTo(-23, -38); ctx.lineTo(-16, -24); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.moveTo(-20, -20); ctx.lineTo(-12, -38); ctx.lineTo(-6, -35); ctx.lineTo(-15, -22); ctx.closePath(); ctx.fill();
    circle(ctx, -19, -21, 3, '#c9a24d');
    // Plume.
    ctx.fillStyle = '#ffd75e';
    ctx.beginPath(); ctx.ellipse(0, -42, 4, 9, 0.5, 0, Math.PI * 2); ctx.fill();
  },
  archer(ctx, cls, unit) {
    wardenBody(ctx, cls, unit);
    // Sprinkler nozzle hat with droplets.
    ctx.fillStyle = '#175a8c';
    ctx.beginPath(); ctx.moveTo(-9, -38); ctx.lineTo(11, -38); ctx.lineTo(4, -48); ctx.lineTo(-2, -48); ctx.closePath(); ctx.fill();
    circle(ctx, 1, -50, 4.4, '#54c8e8');
    ctx.fillStyle = '#9fe2ff';
    for (let i = 0; i < 5; i++) {
      const a = -0.4 + i * 0.42 + Math.sin(G.time * 5 + i) * 0.05;
      circle(ctx, 1 + Math.sin(a) * 17, -50 + Math.cos(a) * 6 - 4, 2.1, '#9fe2ff');
    }
    // Seed-dart crossbow.
    limb(ctx, 8, -8, 22, -12, 5.5, '#6b4a1e');
    limb(ctx, 20, -22, 20, -2, 3.4, '#8a6a2a');
    limb(ctx, 12, -12, 29, -12, 2.4, '#d7dee6');
    ctx.fillStyle = '#bfe9ff';
    ctx.beginPath(); ctx.moveTo(29, -15); ctx.lineTo(35, -12); ctx.lineTo(29, -9); ctx.closePath(); ctx.fill();
    limb(ctx, -12, -6, -18, 4, 5, cls.dark);
  },
  sage(ctx, cls, unit) {
    // Robe instead of round belly.
    ellipse(ctx, -8, 15, 8, 4.6, 0, '#6b4a1e');
    ellipse(ctx, 9, 15, 8, 4.6, 0, '#6b4a1e');
    const grad = ctx.createLinearGradient(0, -30, 0, 16);
    grad.addColorStop(0, cls.color); grad.addColorStop(1, cls.dark);
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(-6, -26); ctx.lineTo(8, -26); ctx.lineTo(17, 15); ctx.lineTo(-16, 15);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = cls.accent;
    ctx.beginPath(); ctx.moveTo(-16, 15); ctx.lineTo(17, 15); ctx.lineTo(15, 8); ctx.lineTo(-13, 8); ctx.closePath(); ctx.fill();
    wardenHeadOnly(ctx, cls, unit);
    // Sun lens on a staff.
    limb(ctx, 14, 12, 20, -30, 4, '#6b4a1e');
    ctx.save();
    ctx.shadowColor = '#ffd75e'; ctx.shadowBlur = 14;
    circle(ctx, 21, -36, 10, '#ffe98a');
    ctx.restore();
    ctx.strokeStyle = '#c9a24d'; ctx.lineWidth = 3.4;
    ctx.beginPath(); ctx.arc(21, -36, 10.5, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = '#f2a81d'; ctx.lineWidth = 2.6;
    for (let i = 0; i < 8; i++) {
      const a = i * Math.PI / 4 + G.time * 0.7;
      limb(ctx, 21 + Math.cos(a) * 13, -36 + Math.sin(a) * 13,
        21 + Math.cos(a) * 17.5, -36 + Math.sin(a) * 17.5, 2.6, '#f2a81d');
    }
  },
  medic(ctx, cls, unit) {
    wardenBody(ctx, cls, unit);
    // Flower hat.
    for (let i = 0; i < 6; i++) {
      const a = i * Math.PI / 3;
      ellipse(ctx, 1 + Math.cos(a) * 10, -40 + Math.sin(a) * 5, 6.4, 4, a, '#f6a8c9');
    }
    circle(ctx, 1, -40, 5.4, '#ffd75e');
    // Satchel with a cross.
    ctx.fillStyle = '#fff6fa';
    roundRect(ctx, 9, -4, 15, 14, 3); ctx.fill();
    ctx.strokeStyle = '#b34a84'; ctx.lineWidth = 2; ctx.stroke();
    ctx.fillStyle = '#e23b6e';
    ctx.fillRect(14.6, -1.5, 3.8, 9); ctx.fillRect(12, 1.1, 9, 3.8);
    // Pollen puffer.
    limb(ctx, -12, -8, -21, -16, 5, cls.dark);
    circle(ctx, -24, -19, 6.4, '#f6c453');
    circle(ctx, -29, -25, 2.6, '#ffe3f1'); circle(ctx, -20, -28, 2.2, '#ffe3f1');
  },
  rogue(ctx, cls, unit) {
    wardenBody(ctx, cls, unit);
    // Hood.
    ctx.fillStyle = cls.dark;
    ctx.beginPath();
    ctx.moveTo(-13, -22); ctx.quadraticCurveTo(-12, -44, 3, -46);
    ctx.quadraticCurveTo(17, -43, 15, -24); ctx.quadraticCurveTo(2, -32, -13, -22);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#e23b6e';
    ctx.beginPath(); ctx.ellipse(-13, -16, 5, 11, 0.45, 0, Math.PI * 2); ctx.fill();
    // Twin pruning knives.
    for (const [hx, hy, flip] of [[17, -10, 1], [-17, -14, -1]]) {
      limb(ctx, hx - flip * 5, hy + 6, hx, hy, 5, cls.dark);
      ctx.fillStyle = '#e8eef4';
      ctx.beginPath();
      ctx.moveTo(hx, hy); ctx.lineTo(hx + flip * 13, hy - 9); ctx.lineTo(hx + flip * 4, hy + 3);
      ctx.closePath(); ctx.fill();
    }
  },
  tinker(ctx, cls, unit) {
    wardenBody(ctx, cls, unit);
    // Goggles.
    ctx.strokeStyle = '#5d3a16'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(4, -29, 6, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath(); ctx.arc(14, -28, 5, 0, Math.PI * 2); ctx.stroke();
    circle(ctx, 4, -29, 4.4, 'rgba(140,220,255,0.55)');
    circle(ctx, 14, -28, 3.6, 'rgba(140,220,255,0.55)');
    // Backpack gear.
    ctx.save(); ctx.translate(-16, -2); ctx.rotate(G.time * 1.4 + unit.bobSeed);
    ctx.fillStyle = '#c9a24d';
    for (let i = 0; i < 6; i++) {
      ctx.save(); ctx.rotate(i * Math.PI / 3); ctx.fillRect(-2.4, -11, 4.8, 6); ctx.restore();
    }
    circle(ctx, 0, 0, 7, '#e3bc5e'); circle(ctx, 0, 0, 3, '#6b4a1e');
    ctx.restore();
    // Rivet pistol + wrench.
    limb(ctx, 10, -8, 21, -11, 5.5, '#4a4a52');
    ctx.fillStyle = '#2e2e36'; ctx.fillRect(19, -15, 11, 6);
    circle(ctx, 31, -12, 2.6, '#ffd9c4');
    limb(ctx, -12, -6, -19, -18, 4.4, '#8a8a96');
    ctx.strokeStyle = '#8a8a96'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.arc(-21, -22, 5, 0.7, 5.2); ctx.stroke();
  },
  turret(ctx, cls, unit) {
    ellipse(ctx, 0, 14, 15, 6, 0, '#6b4a1e');
    ctx.fillStyle = '#b85c38';
    ctx.beginPath(); ctx.moveTo(-13, 14); ctx.lineTo(13, 14); ctx.lineTo(9, -4); ctx.lineTo(-9, -4); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#8c3c20'; ctx.fillRect(-13, -8, 26, 6);
    circle(ctx, 0, -16, 10, '#e2603c');
    ctx.fillStyle = '#4a4a52'; ctx.fillRect(6, -20, 19, 7);
    circle(ctx, 26, -16.5, 3.4, '#2e2e36');
    ellipse(ctx, -6, -27, 7, 3.6, -0.6, '#3d8a4f');
    ellipse(ctx, 5, -29, 7, 3.6, 0.6, '#4e9e5f');
    circle(ctx, 2, -17, 2.6, '#17352b');
  },
  cart(ctx, cls, unit) {
    ctx.fillStyle = '#8a6a2a';
    roundRect(ctx, -19, -8, 38, 17, 3); ctx.fill();
    ctx.strokeStyle = '#6b4a1e'; ctx.lineWidth = 2.4;
    for (let i = -1; i <= 1; i++) { ctx.beginPath(); ctx.moveTo(i * 11, -8); ctx.lineTo(i * 11, 9); ctx.stroke(); }
    for (const wx of [-12, 12]) {
      circle(ctx, wx, 13, 7.4, '#5d3a16'); circle(ctx, wx, 13, 3, '#c9a24d');
    }
    // Sprouts in the cart.
    for (let i = 0; i < 4; i++) {
      const sx = -13 + i * 9;
      limb(ctx, sx, -8, sx, -19 - (i % 2) * 5, 2.6, '#3d8a4f');
      ellipse(ctx, sx - 4, -20 - (i % 2) * 5, 5, 2.8, -0.6, '#4e9e5f');
      ellipse(ctx, sx + 4, -22 - (i % 2) * 5, 5, 2.8, 0.6, '#63b873');
    }
    limb(ctx, 19, 2, 28, -3, 3.4, '#6b4a1e');
  },
  beetle(ctx, cls, unit) { beetleBody(ctx, cls, unit, 1); },
  rustking(ctx, cls, unit) {
    beetleBody(ctx, cls, unit, 1.38);
    // Verdigris crown.
    ctx.fillStyle = '#3fa08a';
    ctx.beginPath();
    ctx.moveTo(4, -34); ctx.lineTo(6, -48); ctx.lineTo(13, -38); ctx.lineTo(19, -50);
    ctx.lineTo(24, -37); ctx.lineTo(30, -46); ctx.lineTo(30, -32);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#c9a24d'; ctx.lineWidth = 2.2; ctx.stroke();
    circle(ctx, 17, -36, 3.2, '#ff5a3c');
  },
  drone(ctx, cls, unit) {
    const flap = Math.sin(G.time * 26 + unit.bobSeed) * 0.55;
    ellipse(ctx, -6, -24, 15, 6, -0.5 - flap, 'rgba(230,250,255,0.8)');
    ellipse(ctx, 8, -26, 13, 5.4, 0.35 + flap, 'rgba(230,250,255,0.65)');
    ellipse(ctx, 0, -6, 13, 15, 0, cls.color);
    ctx.fillStyle = cls.dark;
    for (let i = 0; i < 3; i++) ctx.fillRect(-12, -14 + i * 8, 24, 3.6);
    circle(ctx, 8, -14, 5.6, '#fff6d8');
    circle(ctx, 10, -14, 2.8, '#7d1e1e');
    ctx.fillStyle = '#4a3a10';
    ctx.beginPath(); ctx.moveTo(-12, 2); ctx.lineTo(-24, 8); ctx.lineTo(-11, 9); ctx.closePath(); ctx.fill();
    limb(ctx, -4, 8, -8, 16, 3, cls.dark); limb(ctx, 5, 8, 8, 16, 3, cls.dark);
  },
  hound(ctx, cls, unit) {
    // Legs.
    for (const lx of [-13, -6, 8, 14]) limb(ctx, lx, 4, lx + (lx > 0 ? 2 : -2), 16, 4.4, cls.dark);
    ellipse(ctx, -1, -4, 20, 11.5, 0, cls.color);
    // Thorn spikes along the back.
    ctx.fillStyle = '#d7e8b8';
    for (let i = 0; i < 5; i++) {
      const sx = -16 + i * 8;
      ctx.beginPath();
      ctx.moveTo(sx - 3.4, -12); ctx.lineTo(sx + 3.4, -12); ctx.lineTo(sx - 2, -24 - (i % 2) * 4);
      ctx.closePath(); ctx.fill();
    }
    // Head with snout and fangs.
    ellipse(ctx, 19, -10, 10.5, 8, 0, cls.color);
    ellipse(ctx, 28, -6, 7, 4.6, 0, cls.dark);
    circle(ctx, 30, -8, 2.2, '#2b1a10');
    circle(ctx, 20, -13, 2.7, '#ffdf5e'); circle(ctx, 20.8, -13, 1.3, '#2b1a10');
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.moveTo(24, -2); ctx.lineTo(27, -2); ctx.lineTo(25.5, 3.4); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.moveTo(29, -2); ctx.lineTo(32, -2); ctx.lineTo(30.5, 3); ctx.closePath(); ctx.fill();
    // Briar tail.
    ctx.strokeStyle = cls.dark; ctx.lineWidth = 3.6;
    ctx.beginPath(); ctx.moveTo(-20, -8); ctx.quadraticCurveTo(-30, -16, -27, -26); ctx.stroke();
  },
  spitter(ctx, cls, unit) {
    ellipse(ctx, -7, 14, 8, 4.4, 0, cls.dark);
    ellipse(ctx, 8, 14, 8, 4.4, 0, cls.dark);
    const grad = ctx.createLinearGradient(0, -30, 0, 14);
    grad.addColorStop(0, cls.color); grad.addColorStop(1, cls.dark);
    ctx.fillStyle = grad;
    ctx.beginPath(); ctx.ellipse(0, -6, 15.5, 19, 0, 0, Math.PI * 2); ctx.fill();
    ellipse(ctx, -3, 0, 9, 11, 0, '#9a6fc0');
    circle(ctx, -6, -8, 3.4, '#c9a2e8'); circle(ctx, 3, -14, 2.6, '#c9a2e8');
    circle(ctx, 1, -24, 8.6, cls.color);
    circle(ctx, 5, -26, 3, '#fff6d8'); circle(ctx, 6.2, -26, 1.6, '#2b1030');
    // Blight tube mouth, dripping.
    ctx.fillStyle = cls.dark;
    ctx.beginPath(); ctx.ellipse(13, -19, 8, 5, 0.5, 0, Math.PI * 2); ctx.fill();
    circle(ctx, 19, -15, 3.4, '#a8e063');
    circle(ctx, 20, -7 + Math.sin(G.time * 4 + unit.bobSeed) * 2, 2.2, '#a8e063');
    // Back sacs.
    circle(ctx, -14, -16, 6.4, '#9a6fc0'); circle(ctx, -16, -6, 5.2, '#a8e063');
  },
  mite(ctx, cls, unit) {
    for (let i = 0; i < 6; i++) {
      const lx = -10 + i * 4.4;
      limb(ctx, lx, 2, lx - 4 + (i % 2) * 7, 14, 2.8, cls.dark);
    }
    ellipse(ctx, 0, -4, 13.5, 11, 0, cls.color);
    ctx.strokeStyle = cls.dark; ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.ellipse(0, -4, 8.5, 11, 0, 0, Math.PI * 2); ctx.stroke();
    // Gear teeth on its back.
    ctx.save(); ctx.translate(-3, -15); ctx.rotate(G.time * 2 + unit.bobSeed);
    ctx.fillStyle = '#8c8c96';
    for (let i = 0; i < 6; i++) {
      ctx.save(); ctx.rotate(i * Math.PI / 3); ctx.fillRect(-1.8, -8, 3.6, 4.4); ctx.restore();
    }
    circle(ctx, 0, 0, 5, '#b8b8c2'); circle(ctx, 0, 0, 2, '#5d5d66');
    ctx.restore();
    circle(ctx, 9, -8, 3.4, '#fff6d8'); circle(ctx, 10.4, -8, 1.8, '#7d1e1e');
    ctx.fillStyle = '#5d3a10';
    ctx.beginPath(); ctx.moveTo(12, -2); ctx.lineTo(19, 1); ctx.lineTo(12, 4); ctx.closePath(); ctx.fill();
  },
};

function wardenHeadOnly(ctx, cls, unit) {
  const dome = ctx.createLinearGradient(0, -42, 0, -18);
  dome.addColorStop(0, '#eafcff'); dome.addColorStop(1, '#a8d8e2');
  ctx.fillStyle = dome;
  ctx.beginPath(); ctx.arc(1, -27, 12.5, 0, Math.PI * 2); ctx.fill();
  circle(ctx, 5.5, -28, 2.5, '#17352b'); circle(ctx, 12, -27, 2.1, '#17352b');
  ctx.fillStyle = '#f2a81d';
  ctx.beginPath(); ctx.ellipse(0, -41, 13, 4.4, -0.12, 0, Math.PI * 2); ctx.fill();
}

function beetleBody(ctx, cls, unit, scale) {
  ctx.save();
  ctx.scale(scale, scale);
  for (let i = 0; i < 6; i++) {
    const lx = -14 + i * 6;
    limb(ctx, lx, 4, lx - 5 + (i % 2) * 9, 16, 3.6, cls.dark);
  }
  const grad = ctx.createLinearGradient(0, -26, 0, 12);
  grad.addColorStop(0, cls.color); grad.addColorStop(1, cls.dark);
  ctx.fillStyle = grad;
  ctx.beginPath(); ctx.ellipse(-2, -6, 20, 15.5, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = 'rgba(40,16,8,0.55)'; ctx.lineWidth = 2.4;
  ctx.beginPath(); ctx.moveTo(-21, -7); ctx.lineTo(13, -7); ctx.stroke();
  for (const sx of [-12, -3, 6]) {
    ctx.beginPath(); ctx.moveTo(sx, -20); ctx.quadraticCurveTo(sx + 3, -6, sx, 8); ctx.stroke();
  }
  ellipse(ctx, -8, -15, 9, 4.6, -0.4, 'rgba(255,190,140,0.5)');
  // Rust patches.
  circle(ctx, -14, 0, 4.4, '#7a3a20'); circle(ctx, 2, -16, 3.6, '#8c4a26');
  circle(ctx, 8, 3, 3, '#7a3a20');
  // Head, horns, jaws, angry eye.
  circle(ctx, 17, -8, 9.4, cls.dark);
  ctx.strokeStyle = '#4a2412'; ctx.lineWidth = 3.6; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(20, -16); ctx.quadraticCurveTo(28, -26, 34, -24); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(14, -17); ctx.quadraticCurveTo(18, -28, 25, -29); ctx.stroke();
  ctx.fillStyle = '#d7dee6';
  ctx.beginPath(); ctx.moveTo(23, -3); ctx.lineTo(32, 0); ctx.lineTo(23, 3.4); ctx.closePath(); ctx.fill();
  ctx.beginPath(); ctx.moveTo(22, 3); ctx.lineTo(30, 7); ctx.lineTo(21, 7.4); ctx.closePath(); ctx.fill();
  circle(ctx, 19, -11, 3.2, '#ffdf5e'); circle(ctx, 20.2, -11, 1.7, '#7d1e1e');
  limb(ctx, 14, -16, 23, -14, 2.8, '#2b1208');
  ctx.restore();
}

// Small portrait used by the initiative strip and unit cards: draws the same
// silhouette scaled into a circle.
export function drawPortrait(ctx, unit, cx, cy, r) {
  const cls = classOf(unit) || { color: '#888', dark: '#555', accent: '#fff' };
  ctx.save();
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.clip();
  const grad = ctx.createLinearGradient(cx, cy - r, cx, cy + r);
  grad.addColorStop(0, unit.side === 'hero' ? '#d9f4e4' : '#f6ddd2');
  grad.addColorStop(1, unit.side === 'hero' ? '#9fd8b4' : '#e0aa92');
  ctx.fillStyle = grad;
  ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
  ctx.translate(cx, cy + r * 0.62);
  const s = r / 30;
  ctx.scale(s * (unit.side === 'hero' ? 1 : -1), s);
  const fake = Object.assign({}, unit, { acted: false, flash: 0 });
  (UNIT_ART[unit.cls] || UNIT_ART.beetle)(ctx, cls, fake);
  ctx.restore();
  ctx.lineWidth = 2.6;
  ctx.strokeStyle = unit.side === 'hero' ? '#19d3c5' : '#ff5a3c';
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.stroke();
}

export { unitById };
