// Movement maths: Dijkstra over terrain costs for the blue move overlay,
// path reconstruction for the walk animation, and weapon-range tile sets.
import { GRID_W, GRID_H } from './missions.js';
import { G, tileAt, terrainAt, unitAt } from './state.js';

export function keyOf(x, y) { return x + ',' + y; }
export function manhattan(ax, ay, bx, by) { return Math.abs(ax - bx) + Math.abs(ay - by); }

const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]];

// Every tile `unit` can reach this activation, with its cheapest cost and
// the parent tile used to rebuild the walking path. Occupied tiles block
// passage for enemies; allies may be passed through but not stopped on.
export function reachableTiles(unit) {
  const cost = new Map();
  const parent = new Map();
  const startKey = keyOf(unit.x, unit.y);
  cost.set(startKey, 0);
  const frontier = [{ x: unit.x, y: unit.y, c: 0 }];
  while (frontier.length) {
    frontier.sort((a, b) => a.c - b.c);
    const cur = frontier.shift();
    if (cur.c > cost.get(keyOf(cur.x, cur.y))) continue;
    for (const [dx, dy] of DIRS) {
      const nx = cur.x + dx, ny = cur.y + dy;
      if (nx < 0 || ny < 0 || nx >= GRID_W || ny >= GRID_H) continue;
      const terrain = terrainAt(nx, ny);
      if (!terrain.passable) continue;
      const occupant = unitAt(nx, ny);
      if (occupant && occupant.side !== unit.side) continue;
      const nextCost = cur.c + terrain.cost;
      if (nextCost > unit.move) continue;
      const k = keyOf(nx, ny);
      if (cost.has(k) && cost.get(k) <= nextCost) continue;
      cost.set(k, nextCost);
      parent.set(k, keyOf(cur.x, cur.y));
      frontier.push({ x: nx, y: ny, c: nextCost });
    }
  }
  const tiles = [];
  for (const [k, c] of cost) {
    const [x, y] = k.split(',').map(Number);
    const occupant = unitAt(x, y);
    if (occupant && occupant.id !== unit.id) continue;
    tiles.push({ x, y, cost: c });
  }
  return { tiles, cost, parent };
}

export function pathTo(reach, unit, tx, ty) {
  const path = [];
  let k = keyOf(tx, ty);
  const startKey = keyOf(unit.x, unit.y);
  let guard = 0;
  while (k && k !== startKey && guard++ < 64) {
    const [x, y] = k.split(',').map(Number);
    path.unshift({ x, y });
    k = reach.parent.get(k);
  }
  return path;
}

// Tiles a weapon or ability can touch from a given tile (Manhattan ring).
export function rangeTiles(x, y, rangeMin, rangeMax) {
  const tiles = [];
  for (let ty = 0; ty < GRID_H; ty++) {
    for (let tx = 0; tx < GRID_W; tx++) {
      const d = manhattan(x, y, tx, ty);
      if (d >= rangeMin && d <= rangeMax) tiles.push({ x: tx, y: ty });
    }
  }
  return tiles;
}

export function inWeaponRange(unit, tx, ty) {
  const d = manhattan(unit.x, unit.y, tx, ty);
  return d >= unit.rangeMin && d <= unit.rangeMax;
}

// Is a defender flanked? An ally of the attacker stands on the opposite side.
export function isFlanked(attacker, defender) {
  const dx = Math.sign(defender.x - attacker.x);
  const dy = Math.sign(defender.y - attacker.y);
  if (dx === 0 && dy === 0) return false;
  const behind = unitAt(defender.x + dx, defender.y + dy);
  return !!(behind && behind.side === attacker.side && behind.id !== attacker.id);
}

export function isBackstab(attacker, defender) {
  // Rogue striking from the side the defender is not facing.
  const dx = Math.sign(attacker.x - defender.x);
  return dx !== 0 && dx === -defender.facing;
}

export function freeTilesAround(x, y) {
  const out = [];
  for (const [dx, dy] of DIRS) {
    const nx = x + dx, ny = y + dy;
    if (nx < 0 || ny < 0 || nx >= GRID_W || ny >= GRID_H) continue;
    if (!terrainAt(nx, ny).passable) continue;
    if (unitAt(nx, ny)) continue;
    out.push({ x: nx, y: ny });
  }
  return out;
}

export function heartTile() {
  for (let y = 0; y < GRID_H; y++)
    for (let x = 0; x < GRID_W; x++)
      if (tileAt(x, y) === 'H') return { x, y };
  return null;
}

export function seizeTile() {
  for (let y = 0; y < GRID_H; y++)
    for (let x = 0; x < GRID_W; x++)
      if (tileAt(x, y) === 'S') return { x, y };
  return null;
}

export { G };
