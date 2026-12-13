// Unit classes for The Glasshouse Wardens: six clockwork gardeners and the
// Rust Blight pests they defend the glasshouse against. Every class has a
// distinct silhouette, colour, weapon range and one signature ability, and
// the abilities are built to combine (shove into thorns, mark for the
// archer, shield the rogue, turret crossfire).

export const HERO_CLASSES = {
  knight: {
    id: 'knight', name: 'Bramble Knight', short: 'Knight', icon: '✂',
    color: '#2e9e5b', dark: '#17603a', accent: '#ffd75e',
    hp: 34, atk: 11, def: 4, move: 4, rangeMin: 1, rangeMax: 1, speed: 6,
    weapon: 'Hedge shears',
    ability: { id: 'shove', name: 'Shove', cd: 2, range: 1,
      text: 'Push an adjacent pest 2 tiles. Thorns and ponds punish the landing.' },
    blurb: 'Armoured topiary with shears. Holds the line and shoves pests into trouble.',
  },
  archer: {
    id: 'archer', name: 'Sprinkler Archer', short: 'Archer', icon: '➶',
    color: '#2b8fd9', dark: '#175a8c', accent: '#bfe9ff',
    hp: 24, atk: 10, def: 2, move: 5, rangeMin: 2, rangeMax: 3, speed: 8,
    weapon: 'Seed-dart sprinkler',
    ability: { id: 'volley', name: 'Seed Volley', cd: 3, range: 3,
      text: 'Rain darts on a tile and its neighbours at 60% damage. No counter.' },
    blurb: 'A walking sprinkler head. Deadly from a sun terrace, fragile up close.',
  },
  sage: {
    id: 'sage', name: 'Sunlens Sage', short: 'Sage', icon: '☀',
    color: '#f2a81d', dark: '#a86a08', accent: '#fff3b0',
    hp: 22, atk: 12, def: 1, move: 4, rangeMin: 1, rangeMax: 2, speed: 5,
    weapon: 'Focused sunbeam',
    ability: { id: 'flare', name: 'Sunflare', cd: 3, range: 2,
      text: 'Blast a 3x3 patch for full damage and set pests smouldering (-2 HP/turn).' },
    blurb: 'Bends noon through a brass lens. Slow, frail, and melts clustered pests.',
  },
  medic: {
    id: 'medic', name: 'Pollen Medic', short: 'Medic', icon: '✿',
    color: '#ef7fb8', dark: '#b34a84', accent: '#ffe3f1',
    hp: 25, atk: 7, def: 2, move: 5, rangeMin: 1, rangeMax: 2, speed: 7,
    weapon: 'Pollen puffer',
    ability: { id: 'mend', name: 'Mend', cd: 2, range: 2,
      text: 'Restore 12 HP to a warden and clear smouldering. Can target self.' },
    blurb: 'A bee-keeping automaton with a pollen satchel. Keeps the wardens wound.',
  },
  rogue: {
    id: 'rogue', name: 'Pruner Rogue', short: 'Rogue', icon: '🗡',
    color: '#8b5cf6', dark: '#5b34b8', accent: '#e4d7ff',
    hp: 26, atk: 10, def: 2, move: 6, rangeMin: 1, rangeMax: 1, speed: 10,
    weapon: 'Pruning knives',
    ability: { id: 'mark', name: 'Mark', cd: 2, range: 3,
      text: 'Mark a pest: wardens hit it +20% and crit it far more often for 2 rounds.' },
    blurb: 'First to act, last seen. Flank or backstab for double damage.',
  },
  tinker: {
    id: 'tinker', name: 'Tinker', short: 'Tinker', icon: '⚙',
    color: '#e2603c', dark: '#9c3c20', accent: '#ffd9c4',
    hp: 27, atk: 9, def: 3, move: 4, rangeMin: 1, rangeMax: 2, speed: 6,
    weapon: 'Rivet pistol',
    ability: { id: 'turret', name: 'Deploy Turret', cd: 4, range: 1,
      text: 'Plant a seed-turret on a free tile. It shoots the nearest pest each round.' },
    blurb: 'Winds the others up. A turret turns a corridor into a crossfire.',
  },
};

export const ENEMY_CLASSES = {
  beetle: {
    id: 'beetle', name: 'Rust Beetle', short: 'Beetle', icon: '●',
    color: '#b0512f', dark: '#6e2f1a', accent: '#ffb37a',
    hp: 26, atk: 9, def: 3, move: 4, rangeMin: 1, rangeMax: 1, speed: 5,
    weapon: 'Rust jaws', blurb: 'Armoured, patient, and hungry for brass.',
  },
  drone: {
    id: 'drone', name: 'Aphid Drone', short: 'Drone', icon: '✦',
    color: '#c9c23a', dark: '#7d7a1e', accent: '#f6ffb0',
    hp: 16, atk: 8, def: 1, move: 6, rangeMin: 1, rangeMax: 1, speed: 9,
    weapon: 'Sap sting', blurb: 'Fast and frail. Swarms whoever is already hurt.',
  },
  hound: {
    id: 'hound', name: 'Thorn Hound', short: 'Hound', icon: '◆',
    color: '#5d7a3a', dark: '#35481f', accent: '#d7f0a8',
    hp: 22, atk: 11, def: 2, move: 6, rangeMin: 1, rangeMax: 1, speed: 8,
    weapon: 'Thorn fangs', blurb: 'A briar given legs. Charges the weakest warden.',
  },
  spitter: {
    id: 'spitter', name: 'Blight Spitter', short: 'Spitter', icon: '◉',
    color: '#7a4fa3', dark: '#4a2c66', accent: '#e0c2ff',
    hp: 19, atk: 10, def: 1, move: 4, rangeMin: 2, rangeMax: 3, speed: 6,
    weapon: 'Blight glob', blurb: 'Lobs rot from cover. Corner it and it folds.',
  },
  mite: {
    id: 'mite', name: 'Clock Mite', short: 'Mite', icon: '•',
    color: '#d98a2b', dark: '#8c5410', accent: '#ffe0ae',
    hp: 13, atk: 7, def: 0, move: 5, rangeMin: 1, rangeMax: 1, speed: 7,
    weapon: 'Gear nibble', blurb: 'Tiny, numerous, and inside the works.',
  },
  rustking: {
    id: 'rustking', name: 'The Rust King', short: 'Rust King', icon: '♛',
    color: '#8c2f39', dark: '#521a20', accent: '#ffc46b',
    hp: 78, atk: 15, def: 5, move: 3, rangeMin: 1, rangeMax: 1, speed: 4,
    weapon: 'Corroded crown-jaws',
    blurb: 'A beetle the size of a potting bench, crowned in verdigris. Slams 3x3.',
    boss: true,
  },
  turret: {
    id: 'turret', name: 'Seed Turret', short: 'Turret', icon: '⚙',
    color: '#e2603c', dark: '#9c3c20', accent: '#ffd9c4',
    hp: 14, atk: 8, def: 2, move: 0, rangeMin: 1, rangeMax: 3, speed: 3,
    weapon: 'Seed darts', blurb: 'Planted by the Tinker. Shoots on its own.',
  },
};

// Terrain table: movement cost (99 = impassable), defence bonus, hit-chance
// modifier for a defender standing there, and the legend text shown in game.
export const TERRAIN = {
  '.': { name: 'Soil bed', cost: 1, def: 0, hitMod: 0, passable: true,
    text: 'Open soil. No cover.' },
  ',': { name: 'Stone path', cost: 1, def: 0, hitMod: 0, passable: true,
    text: 'Stone path. Fast, exposed.' },
  f: { name: 'Hedge', cost: 2, def: 2, hitMod: -20, passable: true,
    text: 'Hedge: -20% to be hit, +2 defence, costs 2 to enter.' },
  '^': { name: 'Sun terrace', cost: 2, def: 1, hitMod: -10, passable: true,
    text: 'High ground: +10% hit and +2 damage shooting down, harder to hit.' },
  '~': { name: 'Pond', cost: 99, def: 0, hitMod: 0, passable: false,
    text: 'Pond. Impassable — shoved pests splash and stall.' },
  x: { name: 'Thorn patch', cost: 2, def: 0, hitMod: 0, passable: true, hazard: 4,
    text: 'Thorns: 4 damage to end a move here.' },
  '#': { name: 'Glass wall', cost: 99, def: 0, hitMod: 0, passable: false,
    text: 'Glasshouse wall. Blocks movement and sight lines for shoves.' },
  H: { name: 'Glass Heart', cost: 99, def: 0, hitMod: 0, passable: false,
    text: 'The Glass Heart. If pests break it, the glasshouse falls.' },
  S: { name: 'Seize tile', cost: 1, def: 1, hitMod: -10, passable: true,
    text: 'The old sundial. A warden ending a round here seizes the bed.' },
};

export function classOf(unit) {
  return HERO_CLASSES[unit.cls] || ENEMY_CLASSES[unit.cls];
}

export const HERO_ORDER = ['knight', 'archer', 'sage', 'medic', 'rogue', 'tinker'];
