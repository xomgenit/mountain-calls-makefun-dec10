// World generation: a seeded pass of nine connected regions (3x3),
// one quest chosen by the seed, a true clue, and gear that gates danger.
import { makeRng } from './rng.js';

export const W = 45, H = 27, RW = 15, RH = 9;
export const REGION_NAMES = [
  'Trailhead', 'Pine Shelf', 'Meltwater Steps',
  'Goat Ledge', 'Wind Saddle', 'Scree Bowl',
  'Dark Hollow', 'Ice Teeth', 'Summit Shrine',
];
export const GEAR = {
  rope:    { glyph: 'R', name: 'Climbing Rope', opens: '^', blurb: 'climb scree ^' },
  lantern: { glyph: 'L', name: 'Storm Lantern', opens: ':', blurb: 'enter darkness :' },
  crampon: { glyph: 'C', name: 'Crampons',      opens: '*', blurb: 'cross black ice *' },
  bell:    { glyph: 'B', name: 'Storm Bell',    opens: '!', blurb: 'ring: stuns beasts' },
};
export const GATE_GEAR = { '^': 'rope', ':': 'lantern', '*': 'crampon' };
const QUESTS = [
  { kind: 'relic', title: 'RECOVER THE SUN RELIC', goalGlyph: 'O',
    clue: 'True clue: the relic sleeps in Region 9, behind scree. Carry the Rope.' ,
    need: 'rope', done: 'Relic recovered! The pass changes on the way back.' },
  { kind: 'curse', title: 'BREAK THE CURSE STONE', goalGlyph: 'K',
    clue: 'True clue: the curse stone waits in dark Region 9. Carry the Lantern.',
    need: 'lantern', done: 'Curse broken! The pass changes on the way back.' },
  { kind: 'beast', title: 'DRIVE OUT THE BEAST', goalGlyph: 'M',
    clue: 'True clue: the beast dens beyond black ice in Region 9. Carry Crampons.',
    need: 'crampon', done: 'Beast driven out! The pass changes on the way back.' },
];

export const regionOf = (x, y) => Math.floor(y / RH) * 3 + Math.floor(x / RW) + 1;
export const regionName = (x, y) => REGION_NAMES[regionOf(x, y) - 1];
export const key = (x, y) => x + ',' + y;

export function buildWorld(seed) {
  const rng = makeRng('mountain:' + seed);
  const quest = QUESTS[rng.int(3)];
  const tiles = [];
  for (let y = 0; y < H; y++) {
    const row = [];
    for (let x = 0; x < W; x++) {
      const edge = x === 0 || y === 0 || x === W - 1 || y === H - 1;
      row.push(edge ? '#' : (rng.chance(0.16) ? '#' : rng.chance(0.12) ? 'T' : '.'));
    }
    tiles.push(row);
  }
  const carve = (x, y, ch = '.') => { if (x > 0 && y > 0 && x < W - 1 && y < H - 1) tiles[y][x] = ch; };
  // A guaranteed winding trail through all nine region centres, in order.
  const centres = [];
  for (let r = 0; r < 9; r++) centres.push([ (r % 3) * RW + 7, Math.floor(r / 3) * RH + 4 ]);
  const trail = [];
  let [cx, cy] = centres[0];
  const order = [0, 1, 2, 5, 4, 3, 6, 7, 8];
  for (const idx of order) {
    const [tx, ty] = centres[idx];
    while (cx !== tx) { carve(cx, cy); trail.push([cx, cy]); cx += Math.sign(tx - cx); }
    while (cy !== ty) { carve(cx, cy); trail.push([cx, cy]); cy += Math.sign(ty - cy); }
    carve(cx, cy); trail.push([cx, cy]);
  }
  // Region flavour: each region gets its own hazard sprinkled off-trail.
  const flavour = [null, 'T', '~', '^', null, '^', ':', '*', null];
  for (let r = 0; r < 9; r++) {
    const ch = flavour[r]; if (!ch) continue;
    for (let n = 0; n < 16; n++) {
      const x = (r % 3) * RW + rng.range(1, RW - 2);
      const y = Math.floor(r / 3) * RH + rng.range(1, RH - 2);
      if (tiles[y][x] === '.') tiles[y][x] = ch;
    }
  }
  // Objective shrine in region 9, ringed by the quest's gate terrain.
  const goal = { x: 38, y: 22 };
  const gateCh = GEAR[quest.need].opens;
  for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) {
    const ring = Math.max(Math.abs(dx), Math.abs(dy)) === 2;
    if (ring) tiles[goal.y + dy][goal.x + dx] = gateCh;
    else tiles[goal.y + dy][goal.x + dx] = '.';
  }
  tiles[goal.y][goal.x] = quest.goalGlyph;
  // Gear: the quest's key gear sits mid-pass (region 5); the rest are scattered.
  const gearSpots = { [quest.need]: centres[4] };
  const spare = rng.shuffle([centres[1], centres[3], centres[6], centres[7], centres[2]]);
  Object.keys(GEAR).filter(g => g !== quest.need).forEach((g, i) => { gearSpots[g] = spare[i]; });
  const items = Object.entries(gearSpots).map(([gear, [x, y]]) => ({ gear, x, y, taken: false }));
  for (const it of items) carve(it.x, it.y);
  // Stones to throw, and a few trail rations that heal.
  const pickups = [];
  for (let n = 0; n < 14; n++) {
    const [x, y] = trail[rng.int(trail.length)];
    if (tiles[y][x] === '.') pickups.push({ kind: n < 10 ? 'stone' : 'ration', x, y, taken: false });
  }
  return {
    seed, quest, tiles, trail, centres, goal, items, pickups,
    start: { x: centres[0][0], y: centres[0][1] },
    exit: { x: 2, y: 2 },
    changed: false,
  };
}

// The return journey: an avalanche seals the old saddle trail and meltwater
// rises, so the way home is not the way you came.
export function changePass(world) {
  world.changed = true;
  const blocked = [];
  for (let y = 10; y <= 16; y++) {
    if (world.tiles[y][22] === '.') { world.tiles[y][22] = 'X'; blocked.push([22, y]); }
  }
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    if (world.tiles[y][x] === '~' && x + 1 < W && world.tiles[y][x + 1] === '.') {
      world.tiles[y][x + 1] = '~';
    }
  }
  return blocked;
}
