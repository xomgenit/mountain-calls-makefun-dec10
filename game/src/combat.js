// Tactical choices in an ordinary encounter. The foe's intent is known,
// so strike / brace / throw / bell / retreat each change how it ends.
import { FOES, foeAt } from './actors.js';
import { GATE_GEAR, GEAR, W, H } from './world.js';

export function tilePassable(state, x, y, who = 'player') {
  if (x < 0 || y < 0 || x >= W || y >= H) return false;
  const ch = state.world.tiles[y][x];
  if (ch === '#' || ch === 'T' || ch === 'X') return false;
  if (GATE_GEAR[ch]) {
    if (who !== 'player') return false;
    return state.gear.has(GATE_GEAR[ch]);
  }
  if (ch === '~') return who === 'player'; // foes will not wade the ford
  return true;
}

export function gateHint(state, x, y) {
  const ch = state.world.tiles[y]?.[x];
  const need = GATE_GEAR[ch];
  if (need && !state.gear.has(need)) return `Blocked: ${ch} needs the ${GEAR[need].name}.`;
  if (ch === 'X') return 'Avalanche rubble X seals the old trail. Find another way.';
  if (ch === '#' || ch === 'T') return 'Solid rock and pine. No way through.';
  return null;
}

function hurtFoe(state, foe, dmg, how) {
  foe.hp -= dmg;
  state.log.push(`${how} ${FOES[foe.kind].name} for ${dmg}.` + (foe.hp <= 0 ? ' It flees the pass!' : ` (${foe.hp} HP left)`));
  if (foe.hp <= 0) state.kills++;
}

export function playerStrike(state, foe) {
  hurtFoe(state, foe, state.gear.has('bell') ? 4 : 3, 'You strike the');
}

export function playerBrace(state) {
  state.braced = true;
  state.log.push('You brace behind your pack: next hit halved, and you counter.');
}

export function playerThrow(state) {
  if (state.stones <= 0) { state.log.push('No stones left to throw.'); return false; }
  const near = state.foes.filter(f => f.hp > 0)
    .map(f => [Math.abs(f.x - state.player.x) + Math.abs(f.y - state.player.y), f])
    .filter(([d]) => d <= 4).sort((a, b) => a[0] - b[0])[0];
  if (!near) { state.log.push('No foe within throwing range (4).'); return false; }
  state.stones--;
  hurtFoe(state, near[1], 3, 'Your stone cracks the');
  return true;
}

export function playerBell(state) {
  if (!state.gear.has('bell')) { state.log.push('You carry no Storm Bell yet.'); return false; }
  if (state.bellCooldown > 0) { state.log.push(`The bell needs ${state.bellCooldown} turns to settle.`); return false; }
  let rung = 0;
  for (const f of state.foes) {
    const d = Math.abs(f.x - state.player.x) + Math.abs(f.y - state.player.y);
    if (f.hp > 0 && d <= 3) { f.stunned = 2; rung++; }
  }
  state.bellCooldown = 6;
  state.log.push(rung ? `BONG! The Storm Bell stuns ${rung} foe(s) for 2 turns.` : 'BONG! Nothing close enough to stun.');
  return true;
}

export function foeTurn(state) {
  const p = state.player;
  for (const f of state.foes) {
    if (f.hp <= 0 || state.over) continue;
    if (f.stunned > 0) { f.stunned--; continue; }
    const dist = Math.abs(f.x - p.x) + Math.abs(f.y - p.y);
    if (dist === 1) {
      let dmg = FOES[f.kind].dmg;
      if (f.kind === 'wisp' && !state.braced) dmg += 1;
      if (state.braced) {
        dmg = Math.ceil(dmg / 2);
        hurtFoe(state, f, 2, 'Braced, you counter the');
      }
      p.hp -= dmg;
      state.log.push(`${FOES[f.kind].name} ${FOES[f.kind].verb}: -${dmg} HP.`);
      if (f.kind === 'raven' && state.stones > 0) { state.stones--; state.log.push('The raven steals a stone!'); }
      if (p.hp <= 0) { state.over = 'death'; state.log.push('The mountain keeps you. Run over.'); }
      continue;
    }
    if (dist > 6) continue;
    const steps = f.kind === 'goat' && (f.x === p.x || f.y === p.y) ? 2 : 1;
    for (let s = 0; s < steps; s++) {
      const dx = Math.sign(p.x - f.x), dy = Math.sign(p.y - f.y);
      const tries = Math.abs(p.x - f.x) >= Math.abs(p.y - f.y) ? [[dx, 0], [0, dy]] : [[0, dy], [dx, 0]];
      for (const [mx, my] of tries) {
        if (!mx && !my) continue;
        const nx = f.x + mx, ny = f.y + my;
        if (tilePassable(state, nx, ny, 'foe') && !foeAt(state.foes, nx, ny) && !(nx === p.x && ny === p.y)) {
          f.x = nx; f.y = ny; break;
        }
      }
    }
  }
  state.braced = false;
  if (state.bellCooldown > 0) state.bellCooldown--;
}
