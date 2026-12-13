// Enemy decision-making. Each pest scores every tile it can reach by what it
// could hit from there, how hurt that target is, whether the tile gives
// cover or high ground, and how exposed it would be afterwards. Species
// flavour: hounds and drones hunt the weakest, spitters keep their distance,
// the Rust King walks at the densest cluster and slams it.
import { G, terrainAt, unitAt, livingHeroes } from './state.js';
import { reachableTiles, manhattan, heartTile } from './pathfinding.js';
import { forecastAttack } from './combat.js';

export function chooseEnemyAction(unit) {
  const heroes = livingHeroes();
  const cart = G.units.find((u) => u.alive && u.id === G.cartId);
  const targets = cart ? heroes.concat([cart]) : heroes;
  const heart = heartTile();
  const reach = reachableTiles(unit);
  let best = null;

  for (const tile of reach.tiles) {
    const ghost = Object.assign({}, unit, { x: tile.x, y: tile.y });
    // Best attack available from this tile.
    let attack = null;
    for (const target of targets) {
      const d = manhattan(tile.x, tile.y, target.x, target.y);
      if (d < unit.rangeMin || d > unit.rangeMax) continue;
      const fc = forecastAttack(ghost, target, {});
      let value = (fc.hit / 100) * fc.dmg * 10;
      if (fc.dmg >= target.hp) value += 260;              // secure the KO
      value += (1 - target.hp / target.maxHp) * 60;       // finish the hurt
      if (target.cls === 'cart') value += 90;             // stop the escort
      if (target.cls === 'medic') value += 25;            // bite the healer
      if (unit.cls === 'hound' || unit.cls === 'drone') {
        value += (1 - target.hp / target.maxHp) * 90;     // swarm the weak
      }
      if (fc.counter) value -= (fc.counter.hit / 100) * fc.counter.dmg * 5;
      if (!attack || value > attack.value) attack = { target, value, forecast: fc };
    }
    // Attacking the Glass Heart itself.
    let heartAttack = false;
    if (heart && G.heartHp > 0 && G.mission.objective === 'defend') {
      const d = manhattan(tile.x, tile.y, heart.x, heart.y);
      if (d >= unit.rangeMin && d <= unit.rangeMax) heartAttack = true;
    }

    let score = attack ? attack.value : 0;
    if (heartAttack) score += 150;
    // Approach: prefer tiles closer to a worthwhile target.
    const goal = nearestGoal(unit, targets, heart);
    if (goal) score -= manhattan(tile.x, tile.y, goal.x, goal.y) * (attack ? 2 : 14);
    // Terrain sense: cover and high ground are worth standing in.
    const terrain = terrainAt(tile.x, tile.y);
    score += -terrain.hitMod * 1.2 + terrain.def * 14;
    if (terrain.hazard) score -= 70;
    // Exposure: don't end the move surrounded if a safer tile hits as hard.
    let adjacentHeroes = 0;
    for (const h of heroes) if (manhattan(tile.x, tile.y, h.x, h.y) === 1) adjacentHeroes++;
    if (unit.rangeMax >= 3) score -= adjacentHeroes * 45; // spitters keep away
    else score -= Math.max(0, adjacentHeroes - 1) * 30;
    score += G.rng() * 6; // a little unpredictability between equal tiles

    if (!best || score > best.score) {
      best = { tile, attack, heartAttack, score, reach };
    }
  }
  return best;
}

function nearestGoal(unit, targets, heart) {
  if (G.mission.objective === 'defend' && heart && unit.cls !== 'spitter') {
    // Half the swarm goes for the Heart, half for the wardens.
    if (unit.id % 2 === 0) return heart;
  }
  let best = null, bestScore = Infinity;
  for (const t of targets) {
    const d = manhattan(unit.x, unit.y, t.x, t.y);
    const score = d - (1 - t.hp / t.maxHp) * 3 - (t.cls === 'cart' ? 2 : 0);
    if (score < bestScore) { bestScore = score; best = t; }
  }
  return best;
}

// The Rust King's slam: the 3x3 patch with the most wardens in it, if any
// patch catches at least two (or one very hurt warden).
export function chooseKingSlam(unit) {
  const heroes = livingHeroes();
  let best = null;
  for (let cy = unit.y - 1; cy <= unit.y + 1; cy++) {
    for (let cx = unit.x - 1; cx <= unit.x + 1; cx++) {
      const caught = heroes.filter((h) => Math.abs(h.x - cx) <= 1 && Math.abs(h.y - cy) <= 1);
      if (!caught.length) continue;
      const value = caught.length * 100 +
        caught.reduce((sum, h) => sum + (h.hp <= 14 ? 60 : 0), 0);
      if (!best || value > best.value) best = { x: cx, y: cy, caught, value };
    }
  }
  if (best && (best.caught.length >= 2 || best.caught[0].hp <= 14)) return best;
  return null;
}

export function turretTarget(turret) {
  const foes = G.units.filter((u) => u.alive && u.side === 'enemy');
  let best = null, bestDist = Infinity;
  for (const foe of foes) {
    const d = manhattan(turret.x, turret.y, foe.x, foe.y);
    if (d >= turret.rangeMin && d <= turret.rangeMax && d < bestDist) {
      best = foe; bestDist = d;
    }
  }
  return best;
}

export { unitAt };
