// Battle state for The Glasshouse Wardens: the seeded random generator, the
// one mutable game object every module reads, campaign progress, and the
// helpers that build a battle from a mission definition.
import { HERO_CLASSES, ENEMY_CLASSES, TERRAIN } from './data-units.js';
import { GRID_W, GRID_H } from './missions.js';

export function makeRng(seed) {
  let s = (seed >>> 0) || 1;
  return function nextRandom() {
    s ^= s << 13; s >>>= 0;
    s ^= s >> 17;
    s ^= s << 5; s >>>= 0;
    return s / 4294967296;
  };
}

export const G = {
  screen: 'title',        // title | campaign | battle | victory | defeat
  showHelp: false,
  seed: 1,
  rng: makeRng(1),
  mission: null,
  missionIndex: 0,
  grid: [],
  units: [],
  order: [],              // unit ids in initiative order
  turnIndex: 0,
  round: 1,
  phase: 'hero',          // hero | enemy | anim | over
  selectedId: null,       // unit shown in the side panel
  mode: 'move',           // move | attack | ability | inspect
  hover: null,            // {x, y} tile under the cursor
  cursor: { x: 1, y: 4 }, // keyboard cursor tile
  forecastTargetId: null,
  log: [],
  floaters: [],
  particles: [],
  projectiles: [],
  shake: 0,
  time: 0,
  busy: false,            // an animation or enemy activation is running
  heartHp: 0,
  heartMax: 0,
  cartId: null,
  stats: { dealt: 0, taken: 0, kos: 0, misses: 0 },
  upgrades: [],           // chosen between missions: {id, name, text}
  unlocked: 1,            // campaign missions unlocked
  completed: {},
  lastResult: null,
  shotMode: null,
};

let nextUnitId = 1;

export function makeUnit(cls, side, x, y) {
  const base = HERO_CLASSES[cls] || ENEMY_CLASSES[cls];
  const bonus = side === 'hero' ? upgradeBonuses() : { hp: 0, atk: 0, def: 0, move: 0 };
  const unit = {
    id: nextUnitId++, cls, side, x, y,
    name: base.name, short: base.short,
    maxHp: base.hp + bonus.hp, hp: base.hp + bonus.hp,
    atk: base.atk + bonus.atk, def: base.def + bonus.def,
    move: base.move + bonus.move,
    rangeMin: base.rangeMin, rangeMax: base.rangeMax, speed: base.speed,
    cd: 0, shield: 0, marked: 0, smoulder: 0,
    acted: false, moved: false, alive: true,
    px: x, py: y, flash: 0, lungeX: 0, lungeY: 0, bobSeed: Math.random() * 6.28,
    facing: side === 'hero' ? 1 : -1,
  };
  return unit;
}

export function upgradeBonuses() {
  const b = { hp: 0, atk: 0, def: 0, move: 0 };
  for (const up of G.upgrades) {
    if (up.id === 'plating') { b.hp += 6; b.def += 1; }
    if (up.id === 'sharpen') b.atk += 2;
    if (up.id === 'springs') b.move += 1;
  }
  return b;
}

export const UPGRADE_CHOICES = [
  { id: 'plating', name: 'Brass Plating', icon: '⛨',
    text: 'Every warden: +6 max HP and +1 defence, healed to full.' },
  { id: 'sharpen', name: 'Sharpened Tools', icon: '✂',
    text: 'Every warden: +2 attack. Shears, darts and sunbeams all bite harder.' },
  { id: 'springs', name: 'Overwound Springs', icon: '➰',
    text: 'Every warden: +1 movement. Outrun the swarm, take the terrace first.' },
];

export function tileAt(x, y) {
  if (x < 0 || y < 0 || x >= GRID_W || y >= GRID_H) return '#';
  return G.grid[y][x];
}

export function terrainAt(x, y) {
  return TERRAIN[tileAt(x, y)] || TERRAIN['.'];
}

export function unitAt(x, y) {
  return G.units.find((u) => u.alive && u.x === x && u.y === y) || null;
}

export function unitById(id) {
  return G.units.find((u) => u.id === id) || null;
}

export function activeUnit() {
  return unitById(G.order[G.turnIndex]);
}

export function livingHeroes() {
  return G.units.filter((u) => u.alive && u.side === 'hero' && u.cls !== 'turret' && u.cls !== 'cart');
}

export function livingEnemies() {
  return G.units.filter((u) => u.alive && u.side === 'enemy');
}

export function addLog(text, kind) {
  G.log.push({ text, kind: kind || 'info' });
  if (G.log.length > 40) G.log.shift();
}

export function startBattle(mission, missionIndex, seed) {
  G.mission = mission;
  G.missionIndex = missionIndex;
  G.seed = seed;
  G.rng = makeRng(seed * 2654435761 + missionIndex * 97 + 13);
  G.grid = mission.map.map((row) => row.split(''));
  G.units = [];
  nextUnitId = 1;
  for (const [cls, x, y] of mission.heroes) G.units.push(makeUnit(cls, 'hero', x, y));
  for (const [cls, x, y] of mission.enemies) G.units.push(makeUnit(cls, 'enemy', x, y));
  G.cartId = null;
  if (mission.cart) {
    const cart = makeUnit('turret', 'hero', mission.cart[0], mission.cart[1]);
    cart.cls = 'cart'; cart.name = 'Sprout Cart'; cart.short = 'Cart';
    cart.maxHp = 30; cart.hp = 30; cart.atk = 0; cart.def = 2; cart.speed = 2;
    G.units.push(cart);
    G.cartId = cart.id;
  }
  G.heartMax = mission.objective === 'defend' || mission.objective === 'boss' ? 40 : 0;
  G.heartHp = G.heartMax;
  G.round = 1;
  G.log = [];
  G.floaters = [];
  G.particles = [];
  G.projectiles = [];
  G.stats = { dealt: 0, taken: 0, kos: 0, misses: 0 };
  G.screen = 'battle';
  G.mode = 'move';
  G.forecastTargetId = null;
  buildInitiativeOrder();
  const first = activeUnit();
  G.selectedId = first ? first.id : null;
  G.cursor = first ? { x: first.x, y: first.y } : { x: 1, y: 4 };
  addLog(mission.name + ' — ' + mission.brief, 'banner');
  addLog('Tip: ' + mission.tip, 'tip');
  return first;
}

// Initiative: fastest first, heroes win ties so the player usually opens.
// The strip at the top of the screen is this exact list.
export function buildInitiativeOrder() {
  const sorted = G.units
    .filter((u) => u.alive)
    .sort((a, b) => (b.speed - a.speed) || (a.side === b.side ? a.id - b.id : a.side === 'hero' ? -1 : 1));
  G.order = sorted.map((u) => u.id);
  G.turnIndex = 0;
  for (const u of G.units) { u.acted = false; u.moved = false; }
}
