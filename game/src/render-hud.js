// Heads-up display and screens: top bar with the objective, the initiative
// turn-order strip, the side panel (unit card, action buttons, damage
// forecast with every modifier spelled out), the combat log, and the title,
// campaign, victory, defeat and help screens. Buttons are registered here
// each frame and hit-tested by input.js.
import { G, activeUnit, unitById, terrainAt, livingEnemies, livingHeroes } from './state.js';
import { classOf, TERRAIN } from './data-units.js';
import { MISSIONS } from './missions.js';
import { LAYOUT, roundRect } from './effects.js';
import { drawPortrait } from './render-board.js';
import { forecastAttack } from './combat.js';

export const uiButtons = [];
const FONT = '"Segoe UI", system-ui, sans-serif';

export function clearButtons() { uiButtons.length = 0; }

function button(ctx, id, x, y, w, h, label, opts) {
  const o = opts || {};
  const hovered = G.mouse && G.mouse.x >= x && G.mouse.x <= x + w &&
    G.mouse.y >= y && G.mouse.y <= y + h;
  ctx.save();
  if (o.disabled) ctx.globalAlpha = 0.45;
  const grad = ctx.createLinearGradient(0, y, 0, y + h);
  if (o.primary) { grad.addColorStop(0, '#ffd75e'); grad.addColorStop(1, '#e8a91c'); }
  else if (o.active) { grad.addColorStop(0, '#2fd3c5'); grad.addColorStop(1, '#149e92'); }
  else if (o.danger) { grad.addColorStop(0, '#ff7a5c'); grad.addColorStop(1, '#d94a30'); }
  else { grad.addColorStop(0, hovered ? '#2a6b58' : '#1d5445'); grad.addColorStop(1, '#143f33'); }
  ctx.fillStyle = grad;
  roundRect(ctx, x, y, w, h, 9); ctx.fill();
  ctx.strokeStyle = o.primary ? '#8a6a1a' : 'rgba(255,255,255,0.35)';
  ctx.lineWidth = 1.6; ctx.stroke();
  ctx.fillStyle = o.primary ? '#4a3405' : '#ffffff';
  ctx.font = '800 ' + (o.fontSize || 15) + 'px ' + FONT;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, x + w / 2, y + h / 2 + 1);
  ctx.restore();
  if (!o.disabled) uiButtons.push({ id, x, y, w, h });
  return hovered;
}

function panelBox(ctx, x, y, w, h) {
  ctx.fillStyle = 'rgba(13,43,36,0.94)';
  roundRect(ctx, x, y, w, h, 12); ctx.fill();
  ctx.strokeStyle = 'rgba(201,162,77,0.75)';
  ctx.lineWidth = 2; ctx.stroke();
}

function wrapText(ctx, text, x, y, maxWidth, lineHeight, maxLines) {
  const words = String(text).split(' ');
  let line = '', lines = 0;
  for (const word of words) {
    const trial = line ? line + ' ' + word : word;
    if (ctx.measureText(trial).width > maxWidth && line) {
      ctx.fillText(line, x, y + lines * lineHeight);
      lines++;
      if (maxLines && lines >= maxLines) return y + lines * lineHeight;
      line = word;
    } else line = trial;
  }
  if (line) { ctx.fillText(line, x, y + lines * lineHeight); lines++; }
  return y + lines * lineHeight;
}

export function drawBackground(ctx) {
  const grad = ctx.createLinearGradient(0, 0, 0, LAYOUT.H);
  grad.addColorStop(0, '#17473a');
  grad.addColorStop(0.55, '#123c31');
  grad.addColorStop(1, '#0c2d25');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, LAYOUT.W, LAYOUT.H);
  // Glasshouse arch panes, faint behind everything.
  ctx.strokeStyle = 'rgba(170,230,220,0.10)';
  ctx.lineWidth = 3;
  for (let i = 0; i < 7; i++) {
    ctx.beginPath();
    ctx.arc(640, 760, 300 + i * 105, Math.PI, Math.PI * 2);
    ctx.stroke();
  }
  for (let i = -4; i <= 4; i++) {
    ctx.beginPath();
    ctx.moveTo(640 + i * 150, 720);
    ctx.lineTo(640 + i * 60, 60);
    ctx.stroke();
  }
}

export function objectiveText() {
  const m = G.mission;
  if (!m) return '';
  const foes = livingEnemies().length;
  if (m.objective === 'rout') return 'Rout all pests · ' + foes + ' left';
  if (m.objective === 'defend') {
    return 'Defend the Glass Heart ' + Math.min(G.round, m.defendRounds) + '/' +
      m.defendRounds + ' rounds · Heart ' + Math.max(0, G.heartHp) + ' HP';
  }
  if (m.objective === 'seize') return 'Seize the sundial: end a round standing on it';
  if (m.objective === 'escort') {
    const cart = unitById(G.cartId);
    return 'Escort the Sprout Cart east · ' + (cart ? cart.hp + ' HP' : 'lost');
  }
  if (m.objective === 'boss') return 'Break the Rust King · mind his 3x3 slam';
  return m.brief;
}

export function drawTopBar(ctx) {
  ctx.fillStyle = 'rgba(9,34,28,0.96)';
  ctx.fillRect(0, 0, LAYOUT.W, LAYOUT.topH);
  ctx.fillStyle = '#c9a24d';
  ctx.fillRect(0, LAYOUT.topH - 2, LAYOUT.W, 2);
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = '#ffd75e';
  ctx.font = '900 21px ' + FONT;
  ctx.fillText('🌿 The Glasshouse Wardens', 18, 32);
  if (G.mission) {
    ctx.fillStyle = '#ffffff';
    ctx.font = '800 16.5px ' + FONT;
    ctx.fillText(G.mission.name, 372, 24);
    ctx.fillStyle = '#bfe9d8';
    ctx.font = '600 14.5px ' + FONT;
    ctx.fillText('◎ ' + objectiveText(), 372, 43);
  }
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 19px ' + FONT;
  ctx.textAlign = 'right';
  ctx.fillText('Round ' + G.round, 1010, 33);
  button(ctx, 'help', 1022, 8, 76, 34, '? Help', { fontSize: 14 });
  button(ctx, 'sound', 1104, 8, 76, 34, G.soundOn === false ? '🔇 Off' : '🔊 On', { fontSize: 14 });
  button(ctx, 'menu', 1186, 8, 76, 34, '☰ Menu', { fontSize: 14 });
}

export function drawInitiativeStrip(ctx) {
  const y = LAYOUT.stripY;
  ctx.fillStyle = 'rgba(9,34,28,0.82)';
  roundRect(ctx, 14, y, LAYOUT.W - 28, LAYOUT.stripH, 10); ctx.fill();
  ctx.strokeStyle = 'rgba(201,162,77,0.5)';
  ctx.lineWidth = 1.4; ctx.stroke();
  ctx.fillStyle = '#ffd75e';
  ctx.font = '900 12.5px ' + FONT;
  ctx.textAlign = 'left';
  ctx.fillText('TURN', 24, y + 19);
  ctx.fillText('ORDER', 24, y + 34);
  const alive = G.order.map(unitById).filter((u) => u && u.alive);
  const active = activeUnit();
  const slotW = Math.min(84, (LAYOUT.W - 120) / Math.max(1, alive.length));
  let x = 86;
  for (const unit of alive) {
    const isActive = active && unit.id === active.id;
    const cx = x + slotW / 2;
    if (isActive) {
      ctx.fillStyle = 'rgba(255,215,94,0.22)';
      roundRect(ctx, x + 2, y + 3, slotW - 4, LAYOUT.stripH - 6, 8); ctx.fill();
      ctx.strokeStyle = '#ffd75e'; ctx.lineWidth = 2; ctx.stroke();
    }
    ctx.save();
    if (unit.acted && !isActive) ctx.globalAlpha = 0.42;
    drawPortrait(ctx, unit, cx - 24, y + 22, isActive ? 15 : 13);
    ctx.restore();
    ctx.fillStyle = isActive ? '#ffd75e' : '#eaf6ee';
    ctx.font = (isActive ? '900 ' : '700 ') + (slotW < 92 ? '10px ' : '11.5px ') + FONT;
    ctx.textAlign = 'left';
    ctx.fillText(unit.short, cx - 6, y + 19);
    ctx.fillStyle = unit.side === 'hero' ? '#7fe8d8' : '#ffb09a';
    ctx.font = '700 10.5px ' + FONT;
    ctx.fillText('♥' + unit.hp + '  ⚡' + unit.speed, cx - 6, y + 34);
    x += slotW;
  }
  // Next-round preview at the far right when there is room.
  if (x < LAYOUT.W - 150) {
    ctx.fillStyle = 'rgba(234,246,238,0.65)';
    ctx.font = '600 12px ' + FONT;
    ctx.textAlign = 'left';
    ctx.fillText('Fastest acts first · ⚡ = speed', x + 14, y + 27);
  }
}

export function drawSidePanel(ctx, forecast) {
  const x = LAYOUT.panelX, w = LAYOUT.panelW, y = LAYOUT.boardY;
  panelBox(ctx, x, y, w, 558);
  const active = activeUnit();
  const selected = unitById(G.selectedId) || active;
  let cy = y + 14;

  if (selected) cy = drawUnitCard(ctx, selected, x + 14, cy, w - 28, active);
  cy += 8;
  cy = drawActionButtons(ctx, x + 14, cy, w - 28, active);
  cy += 10;
  if (forecast && forecast.target) {
    cy = drawForecastPanel(ctx, forecast, x + 14, cy, w - 28);
    cy += 10;
  } else {
    cy = drawHintBox(ctx, x + 14, cy, w - 28, active);
    cy += 10;
  }
  drawTerrainLegend(ctx, x + 14, Math.min(cy, y + 558 - 92), w - 28);
}

function drawUnitCard(ctx, unit, x, y, w, active) {
  const cls = classOf(unit);
  const isActive = active && unit.id === active.id;
  ctx.fillStyle = unit.side === 'hero' ? 'rgba(25,90,74,0.9)' : 'rgba(96,44,32,0.9)';
  roundRect(ctx, x, y, w, 104, 10); ctx.fill();
  ctx.strokeStyle = isActive ? '#ffd75e' : 'rgba(255,255,255,0.25)';
  ctx.lineWidth = isActive ? 2.6 : 1.4; ctx.stroke();
  drawPortrait(ctx, unit, x + 40, y + 42, 33);
  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 21px ' + FONT;
  ctx.fillText((cls ? cls.icon + ' ' : '') + unit.name, x + 86, y + 30);
  ctx.fillStyle = unit.side === 'hero' ? '#7fe8d8' : '#ffb09a';
  ctx.font = '700 13px ' + FONT;
  const tag = unit.side === 'hero'
    ? (isActive ? '▶ YOUR MOVE — move, then act' : unit.acted ? 'Already acted this round' : 'Warden · waiting its turn')
    : (isActive ? '▶ Pest is acting…' : 'Rust Blight pest');
  ctx.fillText(tag, x + 86, y + 49);
  // HP bar.
  const bw = w - 100;
  ctx.fillStyle = 'rgba(0,0,0,0.45)';
  roundRect(ctx, x + 86, y + 57, bw, 15, 5); ctx.fill();
  const frac = Math.max(0, unit.hp / unit.maxHp);
  ctx.fillStyle = frac > 0.45 ? '#35d97e' : frac > 0.22 ? '#ffb02e' : '#ff5a3c';
  if (frac > 0) { roundRect(ctx, x + 87.5, y + 58.5, (bw - 3) * frac, 12, 4); ctx.fill(); }
  ctx.fillStyle = '#ffffff';
  ctx.font = '800 11.5px ' + FONT;
  ctx.fillText('♥ ' + unit.hp + ' / ' + unit.maxHp + (unit.shield ? '   ⛨ shield ' + unit.shield : ''), x + 92, y + 68.5);
  // Stat chips.
  const stats = [
    ['ATK', unit.atk], ['DEF', unit.def], ['MOV', unit.move],
    ['RNG', unit.rangeMin + '-' + unit.rangeMax], ['SPD', unit.speed],
  ];
  let sx = x + 86;
  for (const [label, value] of stats) {
    ctx.fillStyle = 'rgba(0,0,0,0.4)';
    roundRect(ctx, sx, y + 78, 62, 20, 6); ctx.fill();
    ctx.fillStyle = '#ffd75e';
    ctx.font = '800 11px ' + FONT;
    ctx.fillText(label, sx + 7, y + 92);
    ctx.fillStyle = '#ffffff';
    ctx.font = '900 13px ' + FONT;
    ctx.fillText(String(value), sx + 38, y + 92.5);
    sx += 68;
  }
  // Ability line.
  ctx.fillStyle = '#eaf6ee';
  ctx.font = '600 13px ' + FONT;
  let text;
  if (cls && cls.ability) {
    text = '✦ ' + cls.ability.name + (unit.cd > 0 ? ' (ready in ' + unit.cd + ')' : ' — ready') +
      ': ' + cls.ability.text;
  } else if (cls) {
    text = cls.weapon + '. ' + (cls.blurb || '');
  } else text = '';
  const endY = wrapText(ctx, text, x + 4, y + 122, w - 8, 17, 2);
  return Math.max(y + 104, endY - 4);
}

function drawActionButtons(ctx, x, y, w, active) {
  const heroTurn = active && active.side === 'hero' && active.cls !== 'turret' &&
    active.cls !== 'cart' && !G.busy && G.screen === 'battle';
  const bw = (w - 18) / 4;
  const cls = active ? classOf(active) : null;
  const abilityLabel = cls && cls.ability
    ? '✦ ' + cls.ability.name + (active.cd > 0 ? ' ' + active.cd : '') : '✦ Ability';
  button(ctx, 'mode-move', x, y, bw, 42, '➤ Move', {
    active: G.mode === 'move', disabled: !heroTurn || active.moved, fontSize: 14.5,
  });
  button(ctx, 'mode-attack', x + bw + 6, y, bw, 42, '⚔ Attack', {
    active: G.mode === 'attack', disabled: !heroTurn, fontSize: 14.5,
  });
  button(ctx, 'mode-ability', x + (bw + 6) * 2, y, bw, 42, abilityLabel, {
    active: G.mode === 'ability',
    disabled: !heroTurn || !cls || !cls.ability || active.cd > 0, fontSize: 13,
  });
  button(ctx, 'wait', x + (bw + 6) * 3, y, bw, 42, '⏭ Wait', {
    disabled: !heroTurn, fontSize: 14.5,
  });
  button(ctx, 'end-activation', x, y + 50, w, 46,
    heroTurn ? 'End Turn  (Space) — ' + active.short + ' stands down' : '⏳ Pest phase…',
    { primary: !!heroTurn, disabled: !heroTurn, fontSize: 16.5 });
  return y + 96;
}

function drawForecastPanel(ctx, forecast, x, y, w) {
  const { attacker, target, fc } = forecast;
  const h = 188; // room for three modifier lines plus the counterattack line
  ctx.fillStyle = 'rgba(74,24,16,0.92)';
  roundRect(ctx, x, y, w, h, 10); ctx.fill();
  ctx.strokeStyle = '#ff8a5c'; ctx.lineWidth = 2.2; ctx.stroke();
  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffd9c4';
  ctx.font = '900 15px ' + FONT;
  ctx.fillText('⚔ DAMAGE FORECAST', x + 14, y + 24);
  ctx.fillStyle = '#ffffff';
  ctx.font = '800 17px ' + FONT;
  ctx.fillText(attacker.short + '  →  ' + target.short, x + 14, y + 48);
  // Big numbers.
  const big = (label, value, bx, color) => {
    ctx.fillStyle = 'rgba(0,0,0,0.42)';
    roundRect(ctx, bx, y + 54, 104, 52, 9); ctx.fill();
    ctx.fillStyle = color;
    ctx.font = '900 30px ' + FONT;
    ctx.textAlign = 'center';
    ctx.fillText(value, bx + 52, y + 86);
    ctx.fillStyle = '#eaf6ee';
    ctx.font = '700 11px ' + FONT;
    ctx.fillText(label, bx + 52, y + 100);
    ctx.textAlign = 'left';
  };
  big('HIT CHANCE', fc.hit + '%', x + 14, fc.hit >= 75 ? '#35d97e' : fc.hit >= 50 ? '#ffb02e' : '#ff5a3c');
  big('DAMAGE', String(fc.dmg), x + 128, '#ffd75e');
  big('CRIT', fc.crit + '%', x + 242, '#ff8ad2');
  const ko = fc.dmg >= target.hp;
  ctx.fillStyle = ko ? '#ff5a3c' : 'rgba(0,0,0,0.42)';
  roundRect(ctx, x + 356, y + 54, w - 370, 52, 9); ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 16px ' + FONT;
  ctx.textAlign = 'center';
  ctx.fillText(ko ? 'KO!' : '♥ ' + target.hp + '→' + Math.max(0, target.hp - fc.dmg),
    x + 356 + (w - 370) / 2, y + 78);
  ctx.font = '700 11px ' + FONT;
  ctx.fillText(ko ? 'finishing blow' : 'target HP after', x + 356 + (w - 370) / 2, y + 96);
  ctx.textAlign = 'left';
  // Modifier list — why the numbers are what they are.
  ctx.fillStyle = '#ffe9d8';
  ctx.font = '600 13.5px ' + FONT;
  let my = y + 124;
  const lines = fc.mods.length ? fc.mods : ['No terrain or flank modifiers — a clean shot.'];
  for (const mod of lines.slice(0, 3)) {
    ctx.fillText('• ' + mod, x + 14, my);
    my += 18;
  }
  ctx.fillStyle = fc.counter ? '#ffb09a' : '#9fe8c8';
  ctx.font = '800 13.5px ' + FONT;
  ctx.fillText(fc.counter
    ? '↩ Counterattack: ' + fc.counter.hit + '% for ' + fc.counter.dmg + ' dmg'
    : '↩ No counterattack — safe strike', x + 14, y + h - 12);
  return y + h;
}

function drawHintBox(ctx, x, y, w, active) {
  const h = 140;
  ctx.fillStyle = 'rgba(20,63,51,0.9)';
  roundRect(ctx, x, y, w, h, 10); ctx.fill();
  ctx.strokeStyle = 'rgba(127,232,216,0.45)'; ctx.lineWidth = 1.6; ctx.stroke();
  ctx.textAlign = 'left';
  ctx.fillStyle = '#7fe8d8';
  ctx.font = '900 14.5px ' + FONT;
  ctx.fillText('HOW THIS TURN WORKS', x + 14, y + 24);
  ctx.fillStyle = '#eaf6ee';
  ctx.font = '600 14px ' + FONT;
  let text;
  if (!active) text = 'The round is resolving…';
  else if (active.side === 'enemy') {
    text = active.name + ' is acting. Pests hunt hurt wardens, use hedge cover, ' +
      'and spitters keep their distance. Watch the log for why shots miss.';
  } else if (G.mode === 'attack') {
    text = 'Red tiles are ' + active.short + '\'s weapon range. Hover a pest for the ' +
      'full damage forecast, click to strike. Flanks and terraces hit harder.';
  } else if (G.mode === 'ability') {
    const cls = classOf(active);
    text = cls && cls.ability ? cls.ability.name + ': ' + cls.ability.text +
      ' Gold tiles are valid targets. Esc cancels.' : 'No ability ready.';
  } else if (active.moved) {
    text = active.short + ' has moved. Now Attack, use the ✦ ability, or Wait. ' +
      'Hover any pest in range to preview damage before you commit.';
  } else {
    text = 'Blue tiles are where ' + active.short + ' can walk (hedges and thorns cost 2). ' +
      'Click a tile to move, then attack — or attack first from here. Tab inspects wardens.';
  }
  wrapText(ctx, text, x + 14, y + 48, w - 28, 19, 5);
  return y + h;
}

function drawTerrainLegend(ctx, x, y, w) {
  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffd75e';
  ctx.font = '900 12.5px ' + FONT;
  ctx.fillText('TERRAIN', x, y + 12);
  const items = [
    ['#3d8a4f', 'Hedge ⛨ -20% hit'], ['#d9b45f', 'Terrace ▲ high'],
    ['#2f7fb8', 'Pond blocked'], ['#6b4a2a', 'Thorns -4♥'],
    ['#9fd4d9', 'Glass wall'], ['#54c8e8', 'Glass Heart'],
  ];
  let lx = x, ly = y + 22;
  ctx.font = '700 12px ' + FONT;
  for (const [color, label] of items) {
    ctx.fillStyle = color;
    roundRect(ctx, lx, ly, 15, 15, 3); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.5)'; ctx.lineWidth = 1; ctx.stroke();
    ctx.fillStyle = '#eaf6ee';
    ctx.fillText(label, lx + 20, ly + 12.5);
    lx += 152;
    if (lx > x + w - 140) { lx = x; ly += 24; }
  }
  // Hovered terrain detail.
  if (G.hover && G.screen === 'battle') {
    const terrain = terrainAt(G.hover.x, G.hover.y);
    ctx.fillStyle = '#bfe9d8';
    ctx.font = '600 12.5px ' + FONT;
    ctx.fillText('▸ ' + terrain.name + ': ' + terrain.text, x, ly + 38);
  }
}

export function drawLogBar(ctx) {
  const x = 14, y = LAYOUT.logY, w = LAYOUT.panelX - 28, h = 46;
  ctx.fillStyle = 'rgba(9,34,28,0.92)';
  roundRect(ctx, x, y, w, h, 10); ctx.fill();
  ctx.strokeStyle = 'rgba(201,162,77,0.55)'; ctx.lineWidth = 1.4; ctx.stroke();
  ctx.textAlign = 'left';
  const lines = G.log.slice(-2);
  lines.forEach((entry, i) => {
    ctx.fillStyle = entry.kind === 'ko' ? '#ffd75e'
      : entry.kind === 'miss' ? '#ffb09a'
      : entry.kind === 'good' ? '#9fe8c8'
      : entry.kind === 'banner' ? '#ffffff' : '#cfe8da';
    ctx.font = (entry.kind === 'banner' ? '800 ' : '600 ') + '14px ' + FONT;
    ctx.fillText(entry.text, x + 14, y + 20 + i * 19);
  });
  ctx.fillStyle = 'rgba(234,246,238,0.6)';
  ctx.font = '600 12px ' + FONT;
  ctx.textAlign = 'right';
  ctx.fillText('Arrows/WASD cursor · Enter confirm · Esc cancel · Tab inspect · Space end turn',
    LAYOUT.W - 16, y + 28);
}

export { button, panelBox, wrapText, FONT, forecastAttack, TERRAIN, MISSIONS, livingHeroes };

// ---- Screens ---------------------------------------------------------------

function fakeUnit(cls, side) {
  return { id: -1, cls, side, hp: 20, maxHp: 20, acted: false, flash: 0,
    bobSeed: cls.length, facing: 1, shield: 0, marked: 0, smoulder: 0, cd: 0 };
}

export function drawTitleScreen(ctx) {
  // Sunlit glasshouse backdrop: arched panes and plant silhouettes.
  const grad = ctx.createLinearGradient(0, 0, 0, 720);
  grad.addColorStop(0, '#2a7a63');
  grad.addColorStop(0.6, '#17503f');
  grad.addColorStop(1, '#0c2d25');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 1280, 720);
  ctx.save();
  ctx.strokeStyle = 'rgba(200,245,235,0.28)';
  ctx.lineWidth = 4;
  for (let i = 0; i < 6; i++) {
    ctx.beginPath(); ctx.arc(640, 780, 340 + i * 110, Math.PI, Math.PI * 2); ctx.stroke();
  }
  for (let i = -5; i <= 5; i++) {
    ctx.beginPath(); ctx.moveTo(640 + i * 170, 720); ctx.lineTo(640 + i * 55, 40); ctx.stroke();
  }
  const sun = ctx.createRadialGradient(1010, 110, 10, 1010, 110, 190);
  sun.addColorStop(0, 'rgba(255,240,170,0.95)');
  sun.addColorStop(1, 'rgba(255,240,170,0)');
  ctx.fillStyle = sun;
  ctx.fillRect(760, 0, 520, 360);
  // Plant silhouettes along the bottom.
  ctx.fillStyle = 'rgba(8,38,28,0.85)';
  for (let i = 0; i < 26; i++) {
    const px = i * 52 + (i % 3) * 9;
    const ph = 60 + ((i * 37) % 90);
    ctx.beginPath();
    ctx.ellipse(px, 720 - ph / 2, 16, ph / 2, (i % 2 ? 0.35 : -0.35), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(255,215,94,0.95)';
  ctx.font = '800 19px ' + FONT;
  ctx.fillText('✦  A TURN-BASED TACTICS GAME  ✦', 640, 92);
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 76px ' + FONT;
  ctx.shadowColor = 'rgba(0,0,0,0.45)';
  ctx.shadowBlur = 0;
  ctx.shadowOffsetY = 5;
  ctx.fillText('The Glasshouse', 640, 168);
  ctx.fillStyle = '#ffd75e';
  ctx.fillText('WARDENS', 640, 242);
  ctx.shadowOffsetY = 0;
  ctx.fillStyle = '#eaf6ee';
  ctx.font = '600 20px ' + FONT;
  ctx.fillText('Six clockwork gardeners. One glass heart. The Rust Blight is chewing through the beds.', 640, 284);
  ctx.font = '600 16.5px ' + FONT;
  ctx.fillStyle = '#bfe9d8';
  ctx.fillText('Initiative turns · hedge cover · terraces · flanks · damage forecasts that explain every miss', 640, 312);

  // The squad, in portrait.
  const squad = ['knight', 'archer', 'sage', 'medic', 'rogue', 'tinker'];
  squad.forEach((cls, i) => {
    const cx = 640 + (i - 2.5) * 118;
    drawPortrait(ctx, fakeUnit(cls, 'hero'), cx, 392, 46);
    ctx.fillStyle = '#ffffff';
    ctx.font = '800 14px ' + FONT;
    ctx.fillText(classOf(fakeUnit(cls, 'hero')).short, cx, 462);
  });
  ctx.fillStyle = '#ffb09a';
  ctx.font = '700 14px ' + FONT;
  ctx.fillText('vs the Rust Beetles · Aphid Drones · Thorn Hounds · Blight Spitters · and the Rust King ♛', 640, 492);

  button(ctx, 'campaign', 440, 522, 400, 58, '▶  Campaign — 6 missions', { primary: true, fontSize: 20 });
  button(ctx, 'skirmish', 440, 592, 192, 48, '⚄ Skirmish', { fontSize: 17 });
  button(ctx, 'help', 648, 592, 192, 48, '? How to play', { fontSize: 17 });
  ctx.fillStyle = 'rgba(234,246,238,0.75)';
  ctx.font = '600 13.5px ' + FONT;
  ctx.fillText('Mouse + keyboard · seed via ?seed= · every miss tells you why', 640, 682);
}

export function drawCampaignScreen(ctx) {
  drawBackground(ctx);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd75e';
  ctx.font = '900 42px ' + FONT;
  ctx.fillText('🌿 Campaign — Defend the Glasshouse', 640, 66);
  ctx.fillStyle = '#bfe9d8';
  ctx.font = '600 16.5px ' + FONT;
  ctx.fillText('Win a mission to unlock the next and choose a permanent upgrade for the whole squad.', 640, 94);
  if (G.upgrades.length) {
    ctx.fillStyle = '#9fe8c8';
    ctx.font = '700 14.5px ' + FONT;
    ctx.fillText('Squad upgrades: ' + G.upgrades.map((u) => u.icon + ' ' + u.name).join('   ·   '), 640, 118);
  }
  const cardW = 392, cardH = 206, gap = 22;
  MISSIONS.forEach((mission, i) => {
    const cx = 640 + ((i % 3) - 1) * (cardW + gap) - cardW / 2;
    const cy = 140 + Math.floor(i / 3) * (cardH + gap);
    const locked = i + 1 > G.unlocked;
    const done = !!G.completed[mission.id];
    panelBox(ctx, cx, cy, cardW, cardH);
    if (locked) { ctx.save(); ctx.globalAlpha = 0.55; }
    ctx.textAlign = 'left';
    ctx.fillStyle = done ? '#9fe8c8' : '#ffd75e';
    ctx.font = '900 20px ' + FONT;
    ctx.fillText((done ? '✓ ' : locked ? '🔒 ' : '') + mission.name, cx + 18, cy + 34);
    ctx.fillStyle = '#7fe8d8';
    ctx.font = '800 13px ' + FONT;
    const objLabel = { rout: '◎ ROUT', defend: '◎ DEFEND THE HEART', seize: '◎ SEIZE THE SUNDIAL',
      escort: '◎ ESCORT THE CART', boss: '◎ BOSS — THE RUST KING' }[mission.objective];
    ctx.fillText(objLabel + '   ·   par ' + mission.par + ' rounds', cx + 18, cy + 56);
    ctx.fillStyle = '#eaf6ee';
    ctx.font = '600 14.5px ' + FONT;
    wrapText(ctx, mission.brief, cx + 18, cy + 82, cardW - 36, 19, 3);
    ctx.fillStyle = '#bfe9d8';
    ctx.font = '600 13px ' + FONT;
    wrapText(ctx, 'Tip: ' + mission.tip, cx + 18, cy + 134, cardW - 36, 17, 2);
    if (locked) ctx.restore();
    if (!locked) {
      button(ctx, 'mission-' + i, cx + 18, cy + cardH - 44, 150, 34,
        done ? '↻ Replay' : '▶ Play', { primary: !done, fontSize: 15 });
      // Enemy preview portraits.
      const kinds = [...new Set(mission.enemies.map((e) => e[0]))].slice(0, 4);
      kinds.forEach((cls, k) => {
        drawPortrait(ctx, fakeUnit(cls, 'enemy'), cx + cardW - 34 - k * 44, cy + cardH - 27, 17);
      });
    }
  });
  button(ctx, 'skirmish', 390, 618, 240, 50, '⚄ Random Skirmish', { fontSize: 17 });
  button(ctx, 'title', 650, 618, 240, 50, '← Title', { fontSize: 17 });
}

export function drawEndScreen(ctx, won) {
  ctx.fillStyle = 'rgba(6,24,19,0.72)';
  ctx.fillRect(0, 0, 1280, 720);
  const x = 290, y = won ? 74 : 130, w = 700, h = won ? 572 : 440;
  panelBox(ctx, x, y, w, h);
  ctx.textAlign = 'center';
  ctx.font = '900 54px ' + FONT;
  ctx.fillStyle = won ? '#ffd75e' : '#ff8a6b';
  ctx.fillText(won ? '🌻 Victory!' : '🥀 The beds are lost', 640, y + 72);
  const result = G.lastResult || {};
  ctx.fillStyle = '#eaf6ee';
  ctx.font = '600 18px ' + FONT;
  ctx.textAlign = 'left';
  wrapText(ctx, result.headline || '', 640 - 300, y + 108, 600, 24, 2);
  ctx.textAlign = 'center';
  if (won && result.stars) {
    ctx.font = '44px ' + FONT;
    ctx.fillStyle = '#ffd75e';
    ctx.fillText('★★★'.slice(0, result.stars) + '☆☆☆'.slice(0, 3 - result.stars), 640, y + 168);
    ctx.font = '600 14.5px ' + FONT;
    ctx.fillStyle = '#bfe9d8';
    ctx.fillText(result.starText || '', 640, y + 192);
  }
  // Battle report.
  const stats = [
    ['Rounds', G.round], ['Pests scrapped', G.stats.kos],
    ['Damage dealt', G.stats.dealt], ['Damage taken', G.stats.taken],
    ['Shots missed', G.stats.misses], ['Wardens standing', livingHeroes().length],
  ];
  stats.forEach(([label, value], i) => {
    const sx = 640 + ((i % 3) - 1) * 205;
    const sy = y + (won ? 222 : 196) + Math.floor(i / 3) * 74;
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    roundRect(ctx, sx - 92, sy - 30, 184, 62, 10); ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = '900 27px ' + FONT;
    ctx.fillText(String(value), sx, sy + 2);
    ctx.fillStyle = '#bfe9d8';
    ctx.font = '700 12.5px ' + FONT;
    ctx.fillText(label.toUpperCase(), sx, sy + 22);
  });
  if (won && result.upgradeChoices) {
    ctx.fillStyle = '#ffd75e';
    ctx.font = '900 19px ' + FONT;
    ctx.fillText('Choose a permanent squad upgrade:', 640, y + 392);
    result.upgradeChoices.forEach((choice, i) => {
      const cx = 640 + (i - 1) * 222 - 103;
      const cy = y + 408;
      ctx.fillStyle = 'rgba(25,90,74,0.95)';
      roundRect(ctx, cx, cy, 206, 96, 11); ctx.fill();
      ctx.strokeStyle = '#ffd75e'; ctx.lineWidth = 1.8; ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.font = '900 16.5px ' + FONT;
      ctx.fillText(choice.icon + ' ' + choice.name, cx + 103, cy + 28);
      ctx.fillStyle = '#eaf6ee';
      ctx.font = '600 12.5px ' + FONT;
      ctx.textAlign = 'left';
      wrapText(ctx, choice.text, cx + 14, cy + 50, 178, 16, 3);
      ctx.textAlign = 'center';
      uiButtons.push({ id: 'upgrade-' + choice.id, x: cx, y: cy, w: 206, h: 96 });
    });
  }
  const by = y + h - 58;
  if (won && result.nextMission != null && !result.upgradeChoices) {
    button(ctx, 'next-mission', 470, by, 340, 48, '▶ Next mission', { primary: true, fontSize: 18 });
  } else if (!won) {
    button(ctx, 'retry', 400, by, 220, 48, '↻ Retry mission', { primary: true, fontSize: 17 });
    button(ctx, 'campaign', 640, by, 220, 48, 'Campaign', { fontSize: 17 });
  } else if (!result.upgradeChoices) {
    button(ctx, 'campaign', 470, by, 340, 48, '🌿 Campaign map', { primary: true, fontSize: 18 });
  } else {
    button(ctx, 'campaign', 545, by - 6, 190, 40, 'Skip → Campaign', { fontSize: 14.5 });
  }
}

export function drawHelpOverlay(ctx) {
  ctx.fillStyle = 'rgba(6,24,19,0.82)';
  ctx.fillRect(0, 0, 1280, 720);
  const x = 190, y = 56, w = 900, h = 608;
  panelBox(ctx, x, y, w, h);
  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffd75e';
  ctx.font = '900 34px ' + FONT;
  ctx.fillText('🌿 How to play — The Glasshouse Wardens', x + 36, y + 52);
  const columns = [
    ['THE TURN ORDER', [
      'Everyone acts in ⚡ speed order — the strip at the top is the exact queue.',
      'On a warden\'s turn: move (blue tiles), then Attack or use the ✦ ability. Or attack first, then move away.',
      'Space / End Turn stands the warden down. Tab inspects the next warden.',
    ]],
    ['HITTING THINGS', [
      'Hover a pest in red range for the full forecast: hit %, damage, crit, counterattack, and every modifier.',
      'Hedges: -20% to be hit, +2 defence. Terraces: +10% hit and +2 damage shooting down.',
      'Flank a pest (ally opposite) for +15% hit. The Rogue backstabs for double.',
      'When a shot misses, the log names the biggest reason. No mystery whiffs.',
    ]],
    ['COMBOS', [
      'Rogue Marks (+20% hit) → Archer volleys the cluster → Sage Sunflares what is left.',
      'Knight Shoves pests into thorns (-4♥) or ponds (they stall a turn).',
      'Tinker turret + hedge = a corridor pests regret entering. Medic Mends and clears fire.',
    ]],
    ['CONTROLS', [
      'Mouse: click tiles, pests and buttons. Right-click / Esc: cancel.',
      'Arrows or WASD: move the gold cursor. Enter: confirm. 1/2/3: Move/Attack/Ability.',
      'Objectives vary: rout, defend the Heart, seize the sundial, escort the cart, break the King.',
    ]],
  ];
  columns.forEach(([title, lines], i) => {
    const cx = x + 36 + (i % 2) * 440;
    let cy = y + 96 + Math.floor(i / 2) * 228;
    ctx.fillStyle = '#7fe8d8';
    ctx.font = '900 16px ' + FONT;
    ctx.fillText(title, cx, cy);
    cy += 10;
    ctx.fillStyle = '#eaf6ee';
    ctx.font = '600 14.5px ' + FONT;
    for (const line of lines) {
      cy = wrapText(ctx, '• ' + line, cx, cy + 20, 404, 19, 4);
    }
  });
  button(ctx, 'close-help', 540, y + h - 62, 200, 46, '✓ Got it', { primary: true, fontSize: 17 });
}
