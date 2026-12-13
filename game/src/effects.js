// Screen layout constants and transient effects: floating damage numbers,
// particles, projectiles and screen shake. Everything here is cosmetic —
// the battle maths never waits on it for long.
import { G } from './state.js';

export const LAYOUT = {
  W: 1280, H: 720,
  boardX: 20, boardY: 104, tile: 62,
  panelX: 788, panelW: 472,
  topH: 50, stripY: 54, stripH: 44,
  logY: 668,
};

export function tileCenter(x, y) {
  return {
    x: LAYOUT.boardX + x * LAYOUT.tile + LAYOUT.tile / 2,
    y: LAYOUT.boardY + y * LAYOUT.tile + LAYOUT.tile / 2,
  };
}

export function tileFromPixel(px, py) {
  const x = Math.floor((px - LAYOUT.boardX) / LAYOUT.tile);
  const y = Math.floor((py - LAYOUT.boardY) / LAYOUT.tile);
  if (x < 0 || y < 0 || x >= 12 || y >= 9) return null;
  return { x, y };
}

export function addFloater(x, y, text, color, big) {
  const c = tileCenter(x, y);
  G.floaters.push({
    x: c.x + (Math.random() * 16 - 8), y: c.y - 26,
    text, color: color || '#ffffff', big: !!big, life: 1.25, age: 0,
  });
}

export function burst(x, y, color, count, speed) {
  const c = tileCenter(x, y);
  for (let i = 0; i < (count || 14); i++) {
    const angle = Math.random() * Math.PI * 2;
    const v = (speed || 90) * (0.35 + Math.random() * 0.85);
    G.particles.push({
      x: c.x, y: c.y, vx: Math.cos(angle) * v, vy: Math.sin(angle) * v - 40,
      life: 0.55 + Math.random() * 0.4, age: 0,
      size: 2 + Math.random() * 3.5, color,
    });
  }
}

export function fireProjectile(fromX, fromY, toX, toY, color, arc) {
  const a = tileCenter(fromX, fromY);
  const b = tileCenter(toX, toY);
  G.projectiles.push({
    x0: a.x, y0: a.y - 14, x1: b.x, y1: b.y - 10,
    t: 0, dur: 0.34, color, arc: arc || 46,
  });
}

export function updateEffects(dt) {
  for (const f of G.floaters) { f.age += dt; f.y -= dt * 34; }
  G.floaters = G.floaters.filter((f) => f.age < f.life);
  for (const p of G.particles) {
    p.age += dt;
    p.x += p.vx * dt; p.y += p.vy * dt;
    p.vy += 260 * dt;
  }
  G.particles = G.particles.filter((p) => p.age < p.life);
  for (const pr of G.projectiles) pr.t += dt / pr.dur;
  G.projectiles = G.projectiles.filter((pr) => pr.t < 1);
  G.shake = Math.max(0, G.shake - dt * 26);
  for (const u of G.units) {
    u.flash = Math.max(0, u.flash - dt * 3.2);
    u.lungeX *= Math.pow(0.0018, dt);
    u.lungeY *= Math.pow(0.0018, dt);
  }
}

export function drawEffects(ctx) {
  for (const pr of G.projectiles) {
    const t = Math.min(1, pr.t);
    const x = pr.x0 + (pr.x1 - pr.x0) * t;
    const y = pr.y0 + (pr.y1 - pr.y0) * t - Math.sin(t * Math.PI) * pr.arc;
    ctx.save();
    ctx.fillStyle = pr.color;
    ctx.shadowColor = pr.color;
    ctx.shadowBlur = 10;
    ctx.beginPath(); ctx.arc(x, y, 5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.beginPath(); ctx.arc(x - 1.5, y - 1.5, 2, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }
  for (const p of G.particles) {
    const alpha = 1 - p.age / p.life;
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.fillStyle = p.color;
    ctx.beginPath(); ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }
  ctx.save();
  ctx.textAlign = 'center';
  for (const f of G.floaters) {
    const alpha = f.age < f.life - 0.35 ? 1 : Math.max(0, (f.life - f.age) / 0.35);
    ctx.globalAlpha = alpha;
    ctx.font = '800 ' + (f.big ? 30 : 21) + 'px "Segoe UI", system-ui, sans-serif';
    ctx.lineWidth = 5;
    ctx.strokeStyle = 'rgba(8,30,24,0.9)';
    ctx.strokeText(f.text, f.x, f.y);
    ctx.fillStyle = f.color;
    ctx.fillText(f.text, f.x, f.y);
  }
  ctx.restore();
}

export function roundRect(ctx, x, y, w, h, r) {
  const rr = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.arcTo(x + w, y, x + w, y + h, rr);
  ctx.arcTo(x + w, y + h, x, y + h, rr);
  ctx.arcTo(x, y + h, x, y, rr);
  ctx.arcTo(x, y, x + w, y, rr);
  ctx.closePath();
}
