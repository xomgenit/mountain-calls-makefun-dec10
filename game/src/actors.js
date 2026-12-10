// Ordinary foes of the pass. Every foe telegraphs its intent, so an
// everyday encounter is a tactical choice, not a dice roll in the dark.
import { makeRng } from './rng.js';

export const FOES = {
  wolf:  { glyph: 'w', name: 'Pass Wolf',  hp: 6, dmg: 3, verb: 'lunges' },
  goat:  { glyph: 'g', name: 'Crag Goat',  hp: 8, dmg: 4, verb: 'charges in a line' },
  raven: { glyph: 'r', name: 'Storm Raven', hp: 4, dmg: 2, verb: 'dives and steals a stone' },
  wisp:  { glyph: 's', name: 'Curse Wisp', hp: 5, dmg: 3, verb: 'chills through armour' },
};

export function spawnFoes(world) {
  const rng = makeRng('foes:' + world.seed);
  const kinds = ['wolf', 'goat', 'raven', 'wolf', 'wisp', 'goat', 'raven', 'wolf'];
  const spots = [[12, 4], [22, 3], [8, 12], [27, 13], [17, 20], [33, 17], [37, 8], [24, 23]];
  return kinds.map((kind, i) => {
    const [x, y] = spots[i];
    world.tiles[y][x] = '.';
    return {
      kind, x, y, hp: FOES[kind].hp, maxHp: FOES[kind].hp,
      intent: 'prowls', stunned: 0, id: i,
    };
  });
}

export function livingFoes(foes) { return foes.filter(f => f.hp > 0); }

export function foeAt(foes, x, y) {
  return foes.find(f => f.hp > 0 && f.x === x && f.y === y) || null;
}

// Intent is decided before the player acts and shown on screen:
// adjacent foes will strike; goats line up a charge; others close in.
export function planIntents(state) {
  const { player, foes } = state;
  for (const f of foes) {
    if (f.hp <= 0) { f.intent = 'down'; continue; }
    if (f.stunned > 0) { f.intent = 'stunned by the bell'; continue; }
    const dist = Math.abs(f.x - player.x) + Math.abs(f.y - player.y);
    const sameLine = f.x === player.x || f.y === player.y;
    if (dist === 1) f.intent = 'STRIKES next turn';
    else if (f.kind === 'goat' && sameLine && dist <= 4) f.intent = 'CHARGES down the line';
    else if (dist <= 6) f.intent = 'closes in';
    else f.intent = 'prowls';
  }
}
