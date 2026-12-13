// Campaign missions and the skirmish map generator. Maps are 12x9 grids of
// terrain letters (see TERRAIN in data-units.js). Each mission changes the
// question the terrain asks: hedges to hide in, a heart to defend, a sundial
// to seize, a cart to escort, and finally the Rust King in his flooded court.

export const GRID_W = 12;
export const GRID_H = 9;

export const MISSIONS = [
  {
    id: 'm1', name: '1 · First Rust', objective: 'rout', par: 6,
    brief: 'Rust beetles are chewing the east beds. Rout every pest.',
    tip: 'Hedges give -20% to be hit. The Rogue acts first — Mark a beetle, then shoot it.',
    map: [
      '............',
      '..ff....ff..',
      '....~~......',
      '.f..~~..f...',
      '....,,......',
      '..f.,,..,f..',
      '......xx....',
      '..ff....ff..',
      '............',
    ],
    heroes: [['knight', 1, 4], ['archer', 1, 2], ['rogue', 1, 6], ['medic', 0, 4]],
    enemies: [['beetle', 9, 3], ['beetle', 10, 5], ['mite', 8, 6], ['mite', 9, 1], ['drone', 10, 2]],
  },
  {
    id: 'm2', name: '2 · The Glass Heart', objective: 'defend', par: 7, defendRounds: 6,
    brief: 'Pests swarm the Glass Heart. Keep it whole for 6 rounds — or rout them sooner.',
    tip: 'The Knight shoves pests off the Heart. A turret on the path covers both doors.',
    map: [
      '....#..#....',
      '..f.#..#.f..',
      '....#..#....',
      '.ff......ff.',
      '....,.H.,...',
      '.ff......ff.',
      '....#..#....',
      '..f.#..#.f..',
      '....#..#....',
    ],
    heroes: [['knight', 4, 4], ['archer', 5, 2], ['sage', 5, 6], ['tinker', 3, 4], ['medic', 6, 4]],
    enemies: [['beetle', 10, 4], ['hound', 11, 1], ['hound', 11, 7], ['drone', 0, 0],
      ['drone', 0, 8], ['spitter', 10, 0], ['mite', 1, 4], ['mite', 10, 8]],
  },
  {
    id: 'm3', name: '3 · Sun Terraces', objective: 'seize', par: 7,
    brief: 'Take the old sundial on the terraces. End a round with a warden on it.',
    tip: 'Terraces shoot downhill for +10% hit and +2 damage. Spitters love them too.',
    map: [
      '..^^....^^..',
      '.^^^^..^^^^.',
      '..^^.ff.^^..',
      '....f..f....',
      '.~~...S..~~.',
      '....f..f....',
      '..^^.ff.^^..',
      '.^^^^..^^^^.',
      '..^^....^^..',
    ],
    heroes: [['rogue', 0, 4], ['archer', 1, 3], ['knight', 1, 5], ['sage', 0, 2], ['medic', 0, 6]],
    enemies: [['spitter', 8, 1], ['spitter', 8, 7], ['beetle', 7, 4], ['hound', 10, 4],
      ['drone', 9, 2], ['drone', 9, 6], ['beetle', 10, 0]],
  },
  {
    id: 'm4', name: '4 · The Sprout Cart', objective: 'escort', par: 8,
    brief: 'Escort the Sprout Cart to the east gate. It rolls 2 tiles each round on its own.',
    tip: 'Hounds hunt the weakest target — body-block the lane and Mend the cart.',
    map: [
      '....ff......',
      '..f....xx.f.',
      '....~~......',
      '.f..~~...f..',
      ',,,,,,,,,,,,',
      '.f......xx..',
      '....~~......',
      '..f.~~....f.',
      '....ff......',
    ],
    heroes: [['knight', 2, 3], ['archer', 1, 5], ['tinker', 2, 5], ['medic', 0, 3], ['rogue', 2, 4]],
    cart: [1, 4],
    enemies: [['hound', 6, 1], ['hound', 8, 7], ['beetle', 9, 4], ['drone', 7, 0],
      ['drone', 7, 8], ['spitter', 10, 2], ['mite', 5, 6], ['mite', 11, 5]],
  },
  {
    id: 'm5', name: '5 · Thorn Maze', objective: 'rout', par: 8,
    brief: 'The maze beds are overrun. Rout the swarm — mind where you end a move.',
    tip: 'Thorns bite for 4. Shove pests in, Mark the hounds, Sunflare the clusters.',
    map: [
      '.xx..ff..xx.',
      '.x...ff...x.',
      '...f....f...',
      '.ff.xx.xx.ff',
      '.....~~.....',
      '.ff.xx.xx.ff',
      '...f....f...',
      '.x...ff...x.',
      '.xx..ff..xx.',
    ],
    heroes: [['knight', 0, 4], ['sage', 1, 3], ['archer', 1, 5], ['rogue', 0, 2],
      ['medic', 0, 6], ['tinker', 1, 4]],
    enemies: [['hound', 9, 2], ['hound', 9, 6], ['beetle', 10, 4], ['drone', 11, 1],
      ['drone', 11, 7], ['spitter', 10, 0], ['spitter', 10, 8], ['mite', 8, 4], ['mite', 11, 4]],
  },
  {
    id: 'm6', name: '6 · Court of the Rust King', objective: 'boss', par: 9,
    brief: 'The Rust King holds the flooded court. Break his crown. Mind his 3x3 slam.',
    tip: 'Spread out so the slam catches one warden, not three. Mark him, then focus fire.',
    map: [
      '..ff....ff..',
      '.f..~~~~..f.',
      '....~~~~....',
      '..^......^..',
      '....,.H.,...',
      '..^......^..',
      '....~~~~....',
      '.f..~~~~..f.',
      '..ff....ff..',
    ],
    heroes: [['knight', 2, 4], ['archer', 1, 2], ['sage', 1, 6], ['rogue', 2, 3],
      ['medic', 0, 4], ['tinker', 1, 4]],
    enemies: [['rustking', 9, 4], ['beetle', 8, 2], ['beetle', 8, 6], ['spitter', 10, 1],
      ['spitter', 10, 7], ['drone', 11, 3], ['drone', 11, 5]],
  },
];

// A seeded random skirmish: mirrored-ish terrain blobs, a full warden squad,
// and a pest force that scales with the chosen difficulty.
export function makeSkirmishMission(rng, difficulty) {
  const grid = [];
  for (let y = 0; y < GRID_H; y++) grid.push(new Array(GRID_W).fill('.'));
  const blobs = [['f', 7], ['^', 4], ['~', 3], ['x', 3], ['#', 2]];
  for (const [ch, count] of blobs) {
    for (let i = 0; i < count; i++) {
      const x = 2 + Math.floor(rng() * 8);
      const y = Math.floor(rng() * GRID_H);
      grid[y][x] = ch;
      if (rng() < 0.6 && y + 1 < GRID_H) grid[y + 1][x] = ch;
    }
  }
  for (let y = 0; y < GRID_H; y++) { grid[y][0] = '.'; grid[y][1] = '.'; grid[y][11] = '.'; grid[y][10] = '.'; }
  const kinds = ['beetle', 'drone', 'hound', 'spitter', 'mite'];
  const total = 6 + difficulty * 2;
  const enemies = [];
  const used = new Set();
  for (let i = 0; i < total; i++) {
    let x, y, key, guard = 0;
    do {
      x = 8 + Math.floor(rng() * 4); y = Math.floor(rng() * GRID_H);
      key = x + ',' + y; guard++;
    } while (used.has(key) && guard < 40);
    used.add(key);
    enemies.push([kinds[Math.floor(rng() * kinds.length)], x, y]);
  }
  if (difficulty >= 3) enemies.push(['rustking', 10, 4]);
  return {
    id: 'skirmish', name: 'Skirmish · Random Beds', objective: 'rout', par: 8,
    brief: 'A random bed, a full squad, and whatever crawled in overnight. Rout them all.',
    tip: 'Hedges and terraces decide skirmishes. Take the high ground first.',
    map: grid.map((row) => row.join('')),
    heroes: [['knight', 1, 4], ['archer', 1, 2], ['sage', 0, 6], ['rogue', 1, 6],
      ['medic', 0, 4], ['tinker', 0, 2]],
    enemies,
  };
}
