// Combat resolution and the damage forecast. The forecast is the contract:
// every modifier that will apply is listed in plain words before the player
// commits, and when a shot misses the log names the biggest reason why.
import { G, terrainAt, addLog } from './state.js';
import { manhattan, isFlanked, isBackstab } from './pathfinding.js';

// Build the full forecast for attacker -> defender from their current tiles.
// Returns hit chance, damage, crit chance, counterattack preview and the
// list of human-readable modifiers behind the numbers.
export function forecastAttack(attacker, defender, opts) {
  const options = opts || {};
  const mods = [];
  let hit = 88;
  let dmg = attacker.atk;
  let crit = attacker.cls === 'rogue' ? 18 : 10;

  const defTerrain = terrainAt(defender.x, defender.y);
  const atkTerrain = terrainAt(attacker.x, attacker.y);
  if (defTerrain.hitMod) {
    hit += defTerrain.hitMod;
    mods.push(defTerrain.name + ' cover ' + defTerrain.hitMod + '% hit' +
      (defTerrain.def ? ', +' + defTerrain.def + ' defence' : ''));
  }
  if (tileIsTerrace(attacker) && !tileIsTerrace(defender)) {
    hit += 10; dmg += 2;
    mods.push('High ground +10% hit, +2 dmg');
  }
  if (tileIsTerrace(defender) && !tileIsTerrace(attacker)) {
    hit -= 5;
    mods.push('Shooting uphill -5% hit');
  }
  const dist = manhattan(attacker.x, attacker.y, defender.x, defender.y);
  if (attacker.rangeMax >= 3 && dist >= 3) {
    hit -= 8;
    mods.push('Long shot -8% hit');
  }
  const flanked = isFlanked(attacker, defender);
  if (flanked) {
    hit += 15; dmg += 3;
    mods.push('Flanked +15% hit, +3 dmg');
  }
  let backstab = false;
  if (attacker.cls === 'rogue' && dist === 1 && (flanked || isBackstab(attacker, defender))) {
    backstab = true;
    mods.push('Backstab: damage doubled');
  }
  if (defender.marked > 0 && attacker.side === 'hero') {
    hit += 20; crit += 25;
    mods.push('Marked +20% hit, +25% crit');
  }
  if (options.ability) {
    hit = Math.min(100, hit + 10);
    mods.push(options.ability + ' +10% hit');
  }
  dmg -= defender.def + defTerrain.def;
  if (defTerrain.def && !defTerrain.hitMod) {
    mods.push(defTerrain.name + ' +' + defTerrain.def + ' defence');
  }
  if (defender.shield > 0) mods.push('Shield absorbs ' + defender.shield);
  if (options.damageScale) dmg = Math.round(dmg * options.damageScale);
  if (backstab) dmg *= 2;
  dmg = Math.max(1, dmg);
  hit = Math.max(5, Math.min(100, hit));

  let counter = null;
  if (!options.noCounter && defender.alive && defender.atk > 0) {
    const back = manhattan(defender.x, defender.y, attacker.x, attacker.y);
    if (back >= defender.rangeMin && back <= defender.rangeMax) {
      counter = {
        hit: Math.max(5, Math.min(95, 80 + terrainAt(attacker.x, attacker.y).hitMod)),
        dmg: Math.max(1, Math.round((defender.atk - attacker.def) * 0.6)),
      };
    }
  }
  return { hit, dmg, crit, counter, mods, flanked, backstab, dist };
}

function tileIsTerrace(unit) {
  return G.grid[unit.y] && G.grid[unit.y][unit.x] === '^';
}

// The single biggest reason a miss happened, for the combat log.
export function missReason(attacker, defender, forecast) {
  const defTerrain = terrainAt(defender.x, defender.y);
  if (defTerrain.hitMod <= -20) return 'the ' + defTerrain.name.toLowerCase() + ' cover (' + defTerrain.hitMod + '%)';
  if (tileIsTerrace(defender) && !tileIsTerrace(attacker)) return 'the high ground';
  if (forecast.dist >= 3) return 'the long range';
  if (defTerrain.hitMod < 0) return 'the ' + defTerrain.name.toLowerCase();
  return 'a whisker of luck';
}

// Apply damage, honouring shields. Returns the HP actually lost.
export function applyDamage(target, amount, sourceSide) {
  let left = amount;
  if (target.shield > 0) {
    const absorbed = Math.min(target.shield, left);
    target.shield -= absorbed;
    left -= absorbed;
  }
  target.hp -= left;
  target.flash = 1;
  if (sourceSide === 'hero') G.stats.dealt += left;
  if (target.side === 'hero') G.stats.taken += left;
  if (target.hp <= 0 && target.alive) {
    target.hp = 0;
    target.alive = false;
    if (target.side === 'enemy') G.stats.kos++;
    addLog(target.name + ' is ' + (target.side === 'enemy' ? 'scrapped!' : 'wound down!'), 'ko');
  }
  return left;
}

export function healUnit(target, amount) {
  const before = target.hp;
  target.hp = Math.min(target.maxHp, target.hp + amount);
  target.smoulder = 0;
  return target.hp - before;
}

// Roll one strike. Pure maths plus log lines; animation lives in main.js.
export function rollStrike(attacker, defender, opts) {
  const forecast = forecastAttack(attacker, defender, opts);
  const roll = G.rng() * 100;
  if (roll >= forecast.hit) {
    G.stats.misses++;
    return { hit: false, forecast, roll,
      reason: missReason(attacker, defender, forecast) };
  }
  const crit = G.rng() * 100 < forecast.crit;
  const amount = crit ? Math.round(forecast.dmg * 1.6) : forecast.dmg;
  return { hit: true, crit, amount, forecast, roll };
}
