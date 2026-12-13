// The Glasshouse Wardens — main loop and turn orchestration.
// Initiative activations: fastest first, wardens and pests interleaved.
// A warden moves then acts (or acts then moves); pests run the AI in
// enemy-ai.js; turrets and the Sprout Cart act on their own initiative.
import { G, startBattle, buildInitiativeOrder, activeUnit, unitById, unitAt,
  tileAt, terrainAt, addLog, livingEnemies, livingHeroes, makeUnit,
  UPGRADE_CHOICES, makeRng } from './state.js';
import { MISSIONS, makeSkirmishMission } from './missions.js';
import { classOf } from './data-units.js';
import { reachableTiles, pathTo, rangeTiles, manhattan, heartTile, seizeTile } from './pathfinding.js';
import { forecastAttack, rollStrike, applyDamage, healUnit } from './combat.js';
import { chooseEnemyAction, chooseKingSlam, turretTarget } from './enemy-ai.js';
import { drawBoard } from './render-board.js';
import { clearButtons, drawBackground, drawTopBar, drawInitiativeStrip,
  drawSidePanel, drawLogBar, drawTitleScreen, drawCampaignScreen,
  drawEndScreen, drawHelpOverlay } from './render-hud.js';
import { LAYOUT, updateEffects, drawEffects, addFloater, burst, fireProjectile } from './effects.js';
import { attachInput } from './input.js';
import { sfx, toggleSound, soundOn } from './audio.js';

const canvas = document.getElementById('board');
const ctx = canvas.getContext('2d');
const params = new URLSearchParams(window.location.search);
const baseSeed = parseInt(params.get('seed') || '7', 10) || 7;
G.shotMode = params.get('shot');
G.soundOn = true;

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, G.shotMode ? Math.min(ms, 30) : ms));

// ---- Overlays & forecast ---------------------------------------------------

function currentOverlays() {
  const overlays = { move: null, attack: null, ability: null, aoe: null, path: null, hoverCost: null };
  const active = activeUnit();
  if (G.screen !== 'battle' || !active || active.side !== 'hero' || G.busy) return overlays;
  if (active.cls === 'turret' || active.cls === 'cart') return overlays;
  if (!active.moved) {
    const reach = reachableTiles(active);
    overlays.move = reach.tiles.filter((t) => t.x !== active.x || t.y !== active.y);
    if (G.hover && G.mode === 'move') {
      const dest = reach.tiles.find((t) => t.x === G.hover.x && t.y === G.hover.y);
      if (dest && dest.cost > 0) {
        overlays.path = pathTo(reach, active, dest.x, dest.y);
        overlays.hoverCost = dest.cost;
      }
    }
  }
  if (G.mode === 'attack') {
    overlays.attack = rangeTiles(active.x, active.y, active.rangeMin, active.rangeMax);
  } else if (G.mode === 'ability') {
    overlays.ability = abilityTargetTiles(active);
    if (G.hover && overlays.ability.some((t) => t.x === G.hover.x && t.y === G.hover.y)) {
      overlays.aoe = abilityAreaTiles(active, G.hover.x, G.hover.y);
    }
  }
  return overlays;
}

function abilityTargetTiles(unit) {
  const cls = classOf(unit);
  if (!cls || !cls.ability) return [];
  const range = cls.ability.range;
  if (cls.ability.id === 'turret') {
    return rangeTiles(unit.x, unit.y, 1, 1).filter((t) =>
      terrainAt(t.x, t.y).passable && !unitAt(t.x, t.y));
  }
  if (cls.ability.id === 'mend') {
    return G.units.filter((u) => u.alive && u.side === 'hero' &&
      manhattan(unit.x, unit.y, u.x, u.y) <= range).map((u) => ({ x: u.x, y: u.y }));
  }
  if (cls.ability.id === 'volley' || cls.ability.id === 'flare') {
    return rangeTiles(unit.x, unit.y, 1, range);
  }
  // shove / mark: enemy-occupied tiles in range.
  return G.units.filter((u) => u.alive && u.side === 'enemy' &&
    manhattan(unit.x, unit.y, u.x, u.y) <= range &&
    manhattan(unit.x, unit.y, u.x, u.y) >= 1).map((u) => ({ x: u.x, y: u.y }));
}

function abilityAreaTiles(unit, cx, cy) {
  const cls = classOf(unit);
  if (!cls || !cls.ability) return null;
  if (cls.ability.id === 'flare') {
    const tiles = [];
    for (let y = cy - 1; y <= cy + 1; y++)
      for (let x = cx - 1; x <= cx + 1; x++)
        if (x >= 0 && y >= 0 && x < 12 && y < 9) tiles.push({ x, y });
    return tiles;
  }
  if (cls.ability.id === 'volley') {
    return [{ x: cx, y: cy }, { x: cx + 1, y: cy }, { x: cx - 1, y: cy },
      { x: cx, y: cy + 1 }, { x: cx, y: cy - 1 }]
      .filter((t) => t.x >= 0 && t.y >= 0 && t.x < 12 && t.y < 9);
  }
  return [{ x: cx, y: cy }];
}

function currentForecast() {
  const active = activeUnit();
  const target = unitById(G.forecastTargetId);
  if (!active || !target || !target.alive || G.screen !== 'battle') return null;
  if (active.side !== 'hero') return null;
  const dist = manhattan(active.x, active.y, target.x, target.y);
  if (G.mode === 'ability') {
    const cls = classOf(active);
    if (cls && cls.ability && (cls.ability.id === 'volley' || cls.ability.id === 'flare')) {
      return { attacker: active, target, fc: forecastAttack(active, target, {
        ability: cls.ability.name, noCounter: true,
        damageScale: cls.ability.id === 'volley' ? 0.6 : 1,
      }) };
    }
    return null;
  }
  if (dist < active.rangeMin || dist > active.rangeMax) return null;
  return { attacker: active, target, fc: forecastAttack(active, target, {}) };
}

// ---- Animation helpers -----------------------------------------------------

async function animateMove(unit, path) {
  for (const step of path) {
    const fromX = unit.px, fromY = unit.py;
    unit.facing = step.x > unit.x ? 1 : step.x < unit.x ? -1 : unit.facing;
    const start = performance.now();
    const dur = G.shotMode ? 10 : 82;
    await new Promise((resolve) => {
      const tick = (now) => {
        const t = Math.min(1, (now - start) / dur);
        unit.px = fromX + (step.x - fromX) * t;
        unit.py = fromY + (step.y - fromY) * t - Math.sin(t * Math.PI) * 0.12;
        if (t < 1) requestAnimationFrame(tick);
        else resolve();
      };
      requestAnimationFrame(tick);
    });
    unit.x = step.x; unit.y = step.y;
    unit.px = step.x; unit.py = step.y;
    sfx.step();
  }
}

async function animateStrike(attacker, defender, result) {
  const dist = manhattan(attacker.x, attacker.y, defender.x, defender.y);
  attacker.facing = defender.x >= attacker.x ? 1 : -1;
  if (dist > 1) {
    const cls = classOf(attacker);
    fireProjectile(attacker.x, attacker.y, defender.x, defender.y,
      cls ? cls.accent : '#ffffff', attacker.cls === 'spitter' ? 70 : 40);
    sfx.shoot();
    await sleep(330);
  } else {
    attacker.lungeX = Math.sign(defender.x - attacker.x) * 15;
    attacker.lungeY = Math.sign(defender.y - attacker.y) * 9;
    sfx.slash();
    await sleep(170);
  }
  if (!result.hit) {
    addFloater(defender.x, defender.y, 'MISS', '#ffb09a');
    sfx.miss();
    addLog(attacker.short + ' missed ' + defender.short + ' — ' + result.reason +
      ' (' + result.forecast.hit + '% to hit).', 'miss');
    await sleep(320);
    return;
  }
  const lost = applyDamage(defender, result.amount, attacker.side);
  addFloater(defender.x, defender.y,
    (result.crit ? 'CRIT ' : '') + '-' + lost, result.crit ? '#ff8ad2' : '#ffd75e', result.crit);
  burst(defender.x, defender.y, result.crit ? '#ff8ad2' : '#ffb37a', result.crit ? 26 : 15);
  if (result.crit) { G.shake = 9; sfx.crit(); } else sfx.hit();
  addLog(attacker.short + ' hit ' + defender.short + ' for ' + lost +
    (result.crit ? ' — critical!' : '') +
    (defender.alive ? ' (' + defender.hp + ' HP left).' : ''), defender.alive ? 'info' : 'ko');
  if (!defender.alive) { burst(defender.x, defender.y, '#c9c9c9', 24, 120); sfx.ko(); }
  await sleep(380);
}

async function resolveAttack(attacker, defender, opts) {
  const result = rollStrike(attacker, defender, opts || {});
  await animateStrike(attacker, defender, result);
  if (checkBattleEnd()) return;
  const fc = result.forecast;
  if (defender.alive && fc.counter && attacker.alive && !(opts && opts.noCounter)) {
    await sleep(180);
    const counterResult = rollStrike(defender, attacker, { noCounter: true, damageScale: 0.6 });
    addLog(defender.short + ' counterattacks!', 'info');
    await animateStrike(defender, attacker, counterResult);
    checkBattleEnd();
  }
}

// ---- Abilities -------------------------------------------------------------

async function resolveAbility(unit, tx, ty) {
  const cls = classOf(unit);
  const ability = cls.ability;
  const target = unitAt(tx, ty);
  unit.cd = ability.cd + 1; // ticks down at the start of its own activations
  if (ability.id === 'shove' && target) {
    sfx.shove();
    unit.lungeX = Math.sign(tx - unit.x) * 16;
    unit.lungeY = Math.sign(ty - unit.y) * 10;
    await sleep(200);
    const dx = Math.sign(tx - unit.x), dy = Math.sign(ty - unit.y);
    let pushed = 0;
    for (let i = 0; i < 2; i++) {
      const nx = target.x + dx, ny = target.y + dy;
      if (nx < 0 || ny < 0 || nx >= 12 || ny >= 9 ||
          !terrainAt(nx, ny).passable || unitAt(nx, ny)) {
        const crash = applyDamage(target, 4, 'hero');
        addFloater(target.x, target.y, 'CRASH -' + crash, '#ffd75e', true);
        burst(target.x, target.y, '#d7dee6', 16);
        addLog(unit.short + ' shoved ' + target.short + ' into the ' +
          terrainAt(nx, ny).name.toLowerCase() + ' for ' + crash + '!', 'good');
        break;
      }
      await animateMove(target, [{ x: nx, y: ny }]);
      pushed++;
    }
    if (pushed) {
      addLog(unit.short + ' shoved ' + target.short + ' back ' + pushed + ' tile' +
        (pushed > 1 ? 's' : '') + '.', 'good');
      applyHazard(target);
    }
    if (tileAt(target.x, target.y) === '~') target.stalled = 1;
  } else if (ability.id === 'volley' || ability.id === 'flare') {
    const area = abilityAreaTiles(unit, tx, ty);
    if (ability.id === 'flare') { sfx.flare(); G.shake = 6; } else sfx.shoot();
    fireProjectile(unit.x, unit.y, tx, ty, ability.id === 'flare' ? '#ffd75e' : '#9fe2ff', 80);
    await sleep(340);
    for (const tile of area) burst(tile.x, tile.y,
      ability.id === 'flare' ? '#ffb02e' : '#9fe2ff', 10, 80);
    const victims = G.units.filter((u) => u.alive && u.side === 'enemy' &&
      area.some((t) => t.x === u.x && t.y === u.y));
    if (!victims.length) addLog(unit.short + '\'s ' + ability.name + ' hit only soil.', 'miss');
    for (const victim of victims) {
      const result = rollStrike(unit, victim, {
        ability: ability.name, noCounter: true,
        damageScale: ability.id === 'volley' ? 0.6 : 1,
      });
      await animateStrike(unit, victim, result);
      if (ability.id === 'flare' && victim.alive && result.hit) {
        victim.smoulder = 2;
        addFloater(victim.x, victim.y, 'SMOULDERING', '#ff8a3c');
      }
      if (checkBattleEnd()) return;
    }
  } else if (ability.id === 'mend' && target) {
    sfx.heal();
    const healed = healUnit(target, 12);
    addFloater(target.x, target.y, '+' + healed + ' ♥', '#7fe8a8', true);
    burst(target.x, target.y, '#f6a8c9', 18, 70);
    addLog(unit.short + ' mended ' + target.short + ' for ' + healed + ' HP.', 'good');
    await sleep(420);
  } else if (ability.id === 'mark' && target) {
    sfx.mark();
    target.marked = 2;
    addFloater(target.x, target.y, '◎ MARKED', '#ff5ad2', true);
    addLog(unit.short + ' marked ' + target.short +
      ' — wardens hit it +20% and crit far more often.', 'good');
    await sleep(420);
  } else if (ability.id === 'turret') {
    sfx.turret();
    const turret = makeUnit('turret', 'hero', tx, ty);
    G.units.push(turret);
    addFloater(tx, ty, 'TURRET DEPLOYED', '#ffd9c4');
    burst(tx, ty, '#e2603c', 16, 80);
    addLog(unit.short + ' planted a Seed Turret. It shoots on its own initiative.', 'good');
    await sleep(420);
  }
  checkBattleEnd();
}

function applyHazard(unit) {
  const terrain = terrainAt(unit.x, unit.y);
  if (terrain.hazard && unit.alive) {
    const lost = applyDamage(unit, terrain.hazard, unit.side === 'enemy' ? 'hero' : 'enemy');
    addFloater(unit.x, unit.y, 'THORNS -' + lost, '#c9e8a8');
    addLog(unit.short + ' ended in the thorns (-' + lost + ' HP).', 'info');
    burst(unit.x, unit.y, '#7a9e4f', 10, 70);
  }
}

// ---- Turn flow -------------------------------------------------------------

async function endActivation(unit) {
  unit.acted = true;
  G.forecastTargetId = null;
  G.mode = 'move';
  if (G.screen !== 'battle') return;
  advanceTurn();
  await runNonHeroActivations();
}

function advanceTurn() {
  G.turnIndex++;
  while (G.turnIndex < G.order.length) {
    const unit = unitById(G.order[G.turnIndex]);
    if (unit && unit.alive) break;
    G.turnIndex++;
  }
  if (G.turnIndex >= G.order.length) {
    if (roundEnd()) return;
    G.round++;
    buildInitiativeOrder();
    addLog('— Round ' + G.round + ' — ' + objectiveTextShort(), 'banner');
  }
  const active = activeUnit();
  if (active) {
    G.selectedId = active.id;
    G.cursor = { x: active.x, y: active.y };
    if (active.side === 'hero' && active.cls !== 'turret' && active.cls !== 'cart') sfx.heroTurn();
  }
}

function objectiveTextShort() {
  const foes = livingEnemies().length;
  return foes + ' pest' + (foes === 1 ? '' : 's') + ' left.';
}

// Returns true when the battle ended at the round boundary.
function roundEnd() {
  for (const unit of G.units) {
    if (unit.marked > 0) unit.marked--;
  }
  const mission = G.mission;
  if (mission.objective === 'seize') {
    const tile = seizeTile();
    const holder = tile && unitAt(tile.x, tile.y);
    if (holder && holder.side === 'hero') {
      finishBattle(true, holder.short + ' holds the sundial as the round ends. The terraces are yours.');
      return true;
    }
  }
  if (mission.objective === 'defend' && G.round >= mission.defendRounds) {
    finishBattle(true, 'Six rounds weathered and the Glass Heart still shines. The swarm breaks and flees.');
    return true;
  }
  return checkBattleEnd();
}

async function runNonHeroActivations() {
  if (G.busy) return;
  G.busy = true;
  try {
    let guard = 0;
    while (G.screen === 'battle' && guard++ < 40) {
      const active = activeUnit();
      if (!active) break;
      const isPlayerUnit = active.side === 'hero' &&
        active.cls !== 'turret' && active.cls !== 'cart';
      if (isPlayerUnit) {
        beginActivation(active);
        if (!active.alive) {
          // Smouldering finished this warden before it could act.
          if (checkBattleEnd()) break;
          active.acted = true;
          advanceTurn();
          continue;
        }
        break;
      }
      await runAutomaticActivation(active);
      if (G.screen !== 'battle') break;
      active.acted = true;
      advanceTurn();
    }
  } finally {
    G.busy = false;
  }
}

// Start-of-activation upkeep: cooldowns tick, smouldering burns, stalls skip.
function beginActivation(unit) {
  if (unit.cd > 0) unit.cd--;
  if (unit.smoulder > 0 && unit.alive) {
    unit.smoulder--;
    const lost = applyDamage(unit, 2, unit.side === 'enemy' ? 'hero' : 'enemy');
    addFloater(unit.x, unit.y, '🔥 -' + lost, '#ff8a3c');
    addLog(unit.short + ' smoulders (-' + lost + ' HP).', 'info');
  }
}

async function runAutomaticActivation(unit) {
  beginActivation(unit);
  if (!unit.alive) { checkBattleEnd(); return; }
  if (unit.stalled) {
    unit.stalled = 0;
    addLog(unit.short + ' is waterlogged and loses its turn.', 'good');
    addFloater(unit.x, unit.y, 'STALLED', '#9fe2ff');
    await sleep(420);
    return;
  }
  G.selectedId = unit.id;
  await sleep(170);
  if (unit.cls === 'turret') {
    const target = turretTarget(unit);
    if (target) {
      addLog('Seed Turret fires at ' + target.short + '.', 'info');
      await resolveAttack(unit, target, { noCounter: true });
    }
    return;
  }
  if (unit.cls === 'cart') {
    await moveCart(unit);
    return;
  }
  // Enemy pest.
  sfx.enemyTurn();
  if (unit.cls === 'rustking') {
    const slam = chooseKingSlam(unit);
    if (slam) {
      addLog('The Rust King slams the beds!', 'ko');
      G.shake = 12;
      sfx.flare();
      for (let y = slam.y - 1; y <= slam.y + 1; y++)
        for (let x = slam.x - 1; x <= slam.x + 1; x++)
          if (x >= 0 && y >= 0 && x < 12 && y < 9) burst(x, y, '#b0512f', 8, 110);
      await sleep(360);
      for (const victim of slam.caught) {
        const lost = applyDamage(victim, Math.max(1, 13 - victim.def), 'enemy');
        addFloater(victim.x, victim.y, 'SLAM -' + lost, '#ff8a6b', true);
        addLog('The slam catches ' + victim.short + ' for ' + lost + '.', 'info');
      }
      checkBattleEnd();
      await sleep(420);
      return;
    }
  }
  const plan = chooseEnemyAction(unit);
  if (!plan) return;
  if (plan.tile.x !== unit.x || plan.tile.y !== unit.y) {
    const path = pathTo(plan.reach, unit, plan.tile.x, plan.tile.y);
    await animateMove(unit, path);
    unit.moved = true;
    applyHazard(unit);
    if (!unit.alive) { checkBattleEnd(); return; }
  }
  if (plan.heartAttack && G.heartHp > 0) {
    const heart = heartTile();
    unit.lungeX = Math.sign(heart.x - unit.x) * 14;
    unit.lungeY = Math.sign(heart.y - unit.y) * 9;
    sfx.hit();
    await sleep(220);
    const dmg = Math.max(1, unit.atk - 2);
    G.heartHp -= dmg;
    addFloater(heart.x, heart.y, 'HEART -' + dmg, '#54c8e8', true);
    burst(heart.x, heart.y, '#54c8e8', 18);
    G.shake = 7;
    addLog(unit.short + ' cracks the Glass Heart for ' + dmg + ' (' +
      Math.max(0, G.heartHp) + ' HP left)!', 'ko');
    checkBattleEnd();
    await sleep(400);
    return;
  }
  if (plan.attack && plan.attack.target.alive) {
    await resolveAttack(unit, plan.attack.target, {});
  } else {
    await sleep(200);
  }
}

async function moveCart(cart) {
  let steps = 0;
  while (steps < 2 && cart.alive) {
    const candidates = [
      { x: cart.x + 1, y: cart.y },
      { x: cart.x + 1, y: cart.y - 1 },
      { x: cart.x + 1, y: cart.y + 1 },
      { x: cart.x, y: cart.y - 1 },
      { x: cart.x, y: cart.y + 1 },
    ].filter((t) => t.x < 12 && t.y >= 0 && t.y < 9 &&
      terrainAt(t.x, t.y).passable && !unitAt(t.x, t.y));
    if (!candidates.length) {
      addLog('The Sprout Cart is blocked — clear its lane!', 'miss');
      break;
    }
    await animateMove(cart, [candidates[0]]);
    steps++;
    if (cart.x >= 11) {
      finishBattle(true, 'The Sprout Cart rolls through the east gate, seedlings intact. Escort complete!');
      return;
    }
  }
  if (steps) addLog('The Sprout Cart rolls east (' + (11 - cart.x) + ' tiles to the gate).', 'info');
}

// ---- Battle end ------------------------------------------------------------

function checkBattleEnd() {
  if (G.screen !== 'battle') return true;
  const mission = G.mission;
  const boss = G.units.find((u) => u.cls === 'rustking');
  if (mission.objective === 'boss' && boss && !boss.alive) {
    finishBattle(true, 'The Rust King\'s crown splits and the court goes quiet. The glasshouse is safe.');
    return true;
  }
  if (livingEnemies().length === 0) {
    finishBattle(true, 'Every pest is scrapped. The beds are quiet, the glass unbroken.');
    return true;
  }
  if (G.heartMax > 0 && G.heartHp <= 0 && mission.objective === 'defend') {
    finishBattle(false, 'The Glass Heart shatters. Without its warmth, the glasshouse goes dark.');
    return true;
  }
  const cart = unitById(G.cartId);
  if (mission.objective === 'escort' && cart && !cart.alive) {
    finishBattle(false, 'The Sprout Cart is splinters. This season\'s seedlings are lost.');
    return true;
  }
  if (livingHeroes().length === 0) {
    finishBattle(false, 'Every warden is wound down. The pests inherit the glasshouse — for now.');
    return true;
  }
  return false;
}

function finishBattle(won, headline) {
  if (G.screen !== 'battle') return;
  const mission = G.mission;
  const isCampaign = mission.id !== 'skirmish';
  let stars = 0, starText = '';
  if (won) {
    stars = 1;
    if (G.round <= mission.par) stars++;
    if (livingHeroes().length >= Math.ceil(mission.heroes.length * 0.75)) stars++;
    starText = '★ win  ·  ★ within par ' + mission.par + ' rounds  ·  ★ most wardens standing';
    if (isCampaign) {
      G.completed[mission.id] = true;
      G.unlocked = Math.max(G.unlocked, Math.min(MISSIONS.length, G.missionIndex + 2));
    }
    sfx.victory();
  } else {
    sfx.defeat();
  }
  const nextMission = isCampaign && G.missionIndex + 1 < MISSIONS.length
    ? G.missionIndex + 1 : null;
  G.lastResult = {
    won, headline, stars, starText, nextMission,
    upgradeChoices: won && isCampaign && nextMission != null ? UPGRADE_CHOICES : null,
  };
  G.screen = won ? 'victory' : 'defeat';
  G.busy = false;
}

function launchMission(index) {
  const mission = MISSIONS[index];
  startBattle(mission, index, baseSeed + index * 131);
  runNonHeroActivations();
}

function launchSkirmish() {
  const rng = makeRng(baseSeed * 7919 + Math.floor(Math.random() * 100000));
  const mission = makeSkirmishMission(rng, 2);
  startBattle(mission, 0, baseSeed + 999);
  runNonHeroActivations();
}

// ---- Player input ----------------------------------------------------------

async function heroMoveTo(unit, tx, ty) {
  const reach = reachableTiles(unit);
  const dest = reach.tiles.find((t) => t.x === tx && t.y === ty);
  if (!dest || dest.cost === 0) return false;
  G.busy = true;
  const path = pathTo(reach, unit, tx, ty);
  await animateMove(unit, path);
  unit.moved = true;
  applyHazard(unit);
  G.busy = false;
  if (!unit.alive) { checkBattleEnd(); if (G.screen === 'battle') await endActivation(unit); return true; }
  G.mode = 'attack';
  addLog(unit.short + ' moved. Now attack, use the ability, or Wait.', 'info');
  return true;
}

async function heroActAndEnd(unit, action) {
  G.busy = true;
  await action();
  G.busy = false;
  if (G.screen === 'battle') await endActivation(unit);
}

function onTileClick(x, y) {
  if (G.showHelp) return;
  if (G.screen !== 'battle' || G.busy) return;
  const active = activeUnit();
  const clicked = unitAt(x, y);
  if (clicked) G.selectedId = clicked.id;
  if (!active || active.side !== 'hero' || active.cls === 'turret' || active.cls === 'cart') return;

  if (G.mode === 'ability') {
    const targets = abilityTargetTiles(active);
    if (targets.some((t) => t.x === x && t.y === y)) {
      heroActAndEnd(active, () => resolveAbility(active, x, y));
    } else {
      sfx.denied();
      addLog('That is not a valid ' + classOf(active).ability.name + ' target. Esc cancels.', 'miss');
    }
    return;
  }
  if (clicked && clicked.side === 'enemy') {
    const dist = manhattan(active.x, active.y, x, y);
    if (G.forecastTargetId === clicked.id && G.mode === 'attack' &&
        dist >= active.rangeMin && dist <= active.rangeMax) {
      heroActAndEnd(active, () => resolveAttack(active, clicked, {}));
    } else {
      G.forecastTargetId = clicked.id;
      G.mode = 'attack';
      sfx.select();
      if (dist < active.rangeMin) {
        addLog(clicked.short + ' is too close for ' + active.short +
          '\'s weapon (min range ' + active.rangeMin + '). Move back or use an ability.', 'miss');
      } else if (dist > active.rangeMax) {
        addLog(clicked.short + ' is out of range (' + dist + ' tiles, weapon reaches ' +
          active.rangeMax + '). Move closer first.', 'miss');
      }
    }
    return;
  }
  if (clicked && clicked.id === active.id) {
    G.mode = G.mode === 'attack' ? 'move' : 'attack';
    sfx.click();
    return;
  }
  if (!active.moved) {
    heroMoveTo(active, x, y).then((moved) => {
      if (!moved && clicked) G.selectedId = clicked.id;
    });
  } else if (clicked) {
    G.selectedId = clicked.id;
  }
}

function onButton(id) {
  if (id === 'help') { G.showHelp = true; sfx.click(); return; }
  if (id === 'close-help') { G.showHelp = false; sfx.click(); return; }
  if (G.showHelp) return;
  if (id === 'sound') { G.soundOn = toggleSound(); return; }
  if (id === 'menu' || id === 'title') { G.screen = 'title'; sfx.click(); return; }
  if (id === 'campaign') { G.screen = 'campaign'; sfx.click(); return; }
  if (id === 'skirmish') { sfx.select(); launchSkirmish(); return; }
  if (id.startsWith('mission-')) {
    sfx.select();
    launchMission(parseInt(id.slice(8), 10));
    return;
  }
  if (id === 'retry') { sfx.select(); launchMission(G.missionIndex); return; }
  if (id === 'next-mission') { sfx.select(); launchMission(G.lastResult.nextMission); return; }
  if (id.startsWith('upgrade-')) {
    const choice = UPGRADE_CHOICES.find((c) => c.id === id.slice(8));
    if (choice) {
      G.upgrades.push(choice);
      addLog('Upgrade fitted: ' + choice.name, 'good');
      sfx.heal();
      launchMission(G.lastResult.nextMission);
    }
    return;
  }
  const active = activeUnit();
  if (G.screen !== 'battle' || G.busy || !active || active.side !== 'hero') return;
  if (id === 'mode-move' && !active.moved) { G.mode = 'move'; sfx.click(); }
  else if (id === 'mode-attack') { G.mode = 'attack'; sfx.click(); }
  else if (id === 'mode-ability') {
    const cls = classOf(active);
    if (cls && cls.ability && active.cd <= 0) { G.mode = 'ability'; sfx.click(); }
    else sfx.denied();
  } else if (id === 'wait' || id === 'end-activation') {
    addLog(active.short + ' waits, shears ready.', 'info');
    endActivation(active);
  }
}

function onHover(tile) {
  if (G.screen !== 'battle' || G.busy) return;
  const active = activeUnit();
  if (!tile || !active || active.side !== 'hero') return;
  const hovered = unitAt(tile.x, tile.y);
  if (hovered && hovered.side === 'enemy' && (G.mode === 'attack' || G.mode === 'ability')) {
    G.forecastTargetId = hovered.id;
  }
}

function onInspectNext() {
  if (G.screen !== 'battle') return;
  const heroes = livingHeroes();
  if (!heroes.length) return;
  const idx = heroes.findIndex((u) => u.id === G.selectedId);
  const next = heroes[(idx + 1) % heroes.length];
  G.selectedId = next.id;
  G.cursor = { x: next.x, y: next.y };
  sfx.click();
}

attachInput(canvas, {
  onButton,
  onTile: onTileClick,
  onHover,
  onInspectNext,
  onCancel() {
    if (G.showHelp) { G.showHelp = false; return; }
    G.mode = 'move';
    G.forecastTargetId = null;
  },
});

// ---- Render loop -----------------------------------------------------------

let lastFrame = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - lastFrame) / 1000);
  lastFrame = now;
  G.time += dt;
  updateEffects(dt);
  clearButtons();
  if (G.screen === 'title') {
    drawTitleScreen(ctx);
  } else if (G.screen === 'campaign') {
    drawCampaignScreen(ctx);
  } else {
    drawBackground(ctx);
    drawBoard(ctx, currentOverlays());
    drawTopBar(ctx);
    drawInitiativeStrip(ctx);
    drawSidePanel(ctx, currentForecast());
    drawLogBar(ctx);
    drawEffects(ctx);
    if (G.screen === 'victory') drawEndScreen(ctx, true);
    if (G.screen === 'defeat') drawEndScreen(ctx, false);
  }
  if (G.showHelp) drawHelpOverlay(ctx);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// ---- Staged screenshot states ----------------------------------------------
// ?shot=<name>&seed=1 sets up a rich, deterministic mid-battle frame and
// flags window.__shotReady once it is on screen.

function stageUnit(cls, x, y, hp) {
  const unit = G.units.find((u) => u.cls === cls && u.alive);
  if (!unit) return null;
  unit.x = x; unit.y = y; unit.px = x; unit.py = y;
  if (hp != null) unit.hp = hp;
  return unit;
}

function makeActive(unit, actedBefore) {
  buildInitiativeOrder();
  G.turnIndex = Math.max(0, G.order.indexOf(unit.id));
  G.order.forEach((id, i) => {
    const u = unitById(id);
    if (u) u.acted = actedBefore && i < G.turnIndex;
  });
  unit.acted = false;
  unit.moved = false;
  G.selectedId = unit.id;
  G.cursor = { x: unit.x, y: unit.y };
  G.busy = false;
}

function stageShot(name) {
  if (name === 'cover') {
    // Sun Terraces mid-battle: archer on high ground forecasting a spitter,
    // move + attack overlays both visible, flank set up below.
    startBattle(MISSIONS[2], 2, baseSeed);
    G.round = 3;
    const archer = stageUnit('archer', 3, 1, 19);
    stageUnit('rogue', 6, 4, 21);
    stageUnit('knight', 4, 4, 27);
    stageUnit('sage', 1, 6, 22);
    stageUnit('medic', 2, 7, 25);
    const spitter = stageUnit('spitter', 5, 2, 14);
    stageUnit('beetle', 5, 4, 18);
    stageUnit('hound', 7, 5, 22);
    stageUnit('drone', 6, 2, 16);
    const turret = makeUnit('turret', 'hero', 3, 3);
    G.units.push(turret);
    makeActive(archer, true);
    G.mode = 'attack';
    G.forecastTargetId = spitter.id;
    G.hover = { x: 5, y: 2 };
    G.log = [
      { text: 'Rogue stands on the sundial, flanking the beetle with the Knight.', kind: 'good' },
      { text: 'Archer on the terrace vs Spitter in hedge cover — forecast shows every modifier.', kind: 'banner' },
    ];
  } else if (name === 'ability') {
    // Thorn Maze: the Sage lines up a Sunflare on a clustered swarm.
    startBattle(MISSIONS[4], 4, baseSeed);
    G.round = 4;
    const sage = stageUnit('sage', 3, 4, 18);
    stageUnit('knight', 3, 3, 24);
    stageUnit('archer', 2, 6, 20);
    stageUnit('rogue', 4, 6, 15);
    stageUnit('medic', 2, 3, 25);
    stageUnit('tinker', 3, 5, 27);
    const hound = stageUnit('hound', 5, 3, 13);
    hound.marked = 2;
    const beetle = stageUnit('beetle', 6, 3, 21);
    stageUnit('drone', 6, 5, 16);
    stageUnit('mite', 5, 5, 9);
    stageUnit('spitter', 8, 2, 19);
    const turret = makeUnit('turret', 'hero', 4, 6);
    G.units.push(turret);
    makeActive(sage, true);
    G.mode = 'ability';
    G.hover = { x: 5, y: 4 };
    G.forecastTargetId = beetle.id;
    G.log = [
      { text: 'Thorn Hound is ◎ MARKED and smouldering.', kind: 'good' },
      { text: 'Sunlens Sage aims Sunflare — 3x3 blast, sets pests smouldering.', kind: 'banner' },
    ];
  } else if (name === 'boss') {
    // Court of the Rust King: knight forecasting the marked King, Heart behind.
    startBattle(MISSIONS[5], 5, baseSeed);
    G.round = 5;
    G.heartHp = 31;
    const knight = stageUnit('knight', 8, 3, 22);
    stageUnit('archer', 4, 3, 17);
    stageUnit('sage', 4, 5, 22);
    stageUnit('rogue', 6, 6, 19);
    stageUnit('medic', 5, 4, 25);
    stageUnit('tinker', 5, 6, 20);
    const king = stageUnit('rustking', 8, 4, 47);
    king.marked = 2;
    stageUnit('beetle', 9, 2, 15);
    stageUnit('spitter', 10, 6, 12);
    stageUnit('drone', 9, 6, 16);
    const turret = makeUnit('turret', 'hero', 6, 3);
    G.units.push(turret);
    makeActive(knight, true);
    G.mode = 'attack';
    G.forecastTargetId = king.id;
    G.hover = { x: 8, y: 4 };
    G.log = [
      { text: 'The Rust King slammed the beds — spread out!', kind: 'ko' },
      { text: 'Bramble Knight faces the marked King. The Glass Heart holds at 31 HP.', kind: 'banner' },
    ];
  } else if (name === 'victory') {
    startBattle(MISSIONS[1], 1, baseSeed);
    G.round = 5;
    G.heartHp = 34;
    stageUnit('knight', 5, 4, 26);
    stageUnit('archer', 4, 2, 24);
    stageUnit('sage', 5, 6, 18);
    stageUnit('tinker', 4, 5, 27);
    stageUnit('medic', 6, 4, 25);
    for (const enemy of livingEnemies()) enemy.alive = false;
    G.stats = { dealt: 142, taken: 38, kos: 8, misses: 3 };
    G.completed[MISSIONS[1].id] = true;
    G.unlocked = 3;
    finishBattle(true, 'Six rounds weathered and the Glass Heart still shines at 34 HP. The swarm breaks and flees.');
    G.log = [{ text: 'Victory — the Glass Heart holds.', kind: 'banner' }];
  } else if (name === 'campaign') {
    G.unlocked = 4;
    G.completed = { m1: true, m2: true, m3: true };
    G.upgrades = [UPGRADE_CHOICES[0], UPGRADE_CHOICES[1]];
    G.screen = 'campaign';
  } else if (name === 'title') {
    G.screen = 'title';
  }
  setTimeout(() => { window.__shotReady = true; }, 450);
}

if (G.shotMode) stageShot(G.shotMode);

// Debug / play-test hooks.
window.__debugState = () => ({
  screen: G.screen,
  round: G.round,
  mission: G.mission ? G.mission.id : null,
  active: activeUnit() ? { cls: activeUnit().cls, side: activeUnit().side } : null,
  heroes: livingHeroes().map((u) => ({ cls: u.cls, x: u.x, y: u.y, hp: u.hp })),
  enemies: livingEnemies().map((u) => ({ cls: u.cls, x: u.x, y: u.y, hp: u.hp })),
  heartHp: G.heartHp,
  log: G.log.slice(-4).map((e) => e.text),
});
window.__testHooks = {
  startMission: (i) => launchMission(i),
  clickTile: (x, y) => onTileClick(x, y),
  pressButton: (id) => onButton(id),
  forceWin: () => { for (const e of livingEnemies()) e.alive = false; checkBattleEnd(); },
  forceLose: () => { for (const h of livingHeroes()) h.alive = false; checkBattleEnd(); },
  state: () => G,
};
