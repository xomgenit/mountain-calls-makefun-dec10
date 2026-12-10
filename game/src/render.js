// Rendering: the whole pass at a glance in ASCII, with a panel that names
// the seed, region, quest, true clue, gear and the foe's telegraphed intent.
import { W, H, RW, RH, REGION_NAMES, GEAR, regionOf } from './world.js';
import { FOES } from './actors.js';

const TILE_STYLE = {
  '#': ['#5b6b8c', '#141b30'], 'T': ['#3fae6a', '#10241a'], '.': ['#8fa3c7', '#0d1426'],
  ',': ['#7d8fb3', '#0d1426'], '^': ['#e0a458', '#2a1c0d'], '~': ['#4db8e8', '#0a2436'],
  '*': ['#bfe9ff', '#16324a'], ':': ['#9a7bff', '#1c1236'], 'X': ['#ff7a59', '#33150d'],
  'O': ['#ffd94d', '#33290a'], 'K': ['#ff5da2', '#33102a'], 'M': ['#ff5d5d', '#331010'],
};
const CW = 19, CH = 21, MX = 18, MY = 108; // map block: 855 x 567 px

function wrap(ctx, text, x, y, maxW, lh) {
  const words = text.split(' '); let line = '', yy = y;
  for (const w of words) {
    if (ctx.measureText(line + w).width > maxW && line) { ctx.fillText(line, x, yy); yy += lh; line = ''; }
    line += w + ' ';
  }
  if (line) ctx.fillText(line, x, yy);
  return yy + lh;
}

export function render(ctx, state) {
  const { world, player } = state;
  ctx.fillStyle = '#0b1020'; ctx.fillRect(0, 0, 1280, 800);
  // Title merged into a mountain skyline, not a pasted-on band.
  ctx.font = 'bold 17px monospace'; ctx.fillStyle = '#2c3d63';
  ctx.fillText('        /\\          /\\    /\\        /\\            /\\      /\\', 18, 30);
  ctx.fillText('       /  \\   /\\   /  \\  /  \\  /\\  /  \\    /\\    /  \\    /  \\', 18, 48);
  ctx.font = 'bold 40px monospace'; ctx.fillStyle = '#ffd94d';
  ctx.fillText('WHEN THE MOUNTAIN CALLS', 18, 78);
  ctx.font = 'bold 17px monospace'; ctx.fillStyle = '#bfe9ff';
  ctx.fillText('an ASCII roguelike of gear, clues and the changed way home', 640, 76);

  // Map: nine regions, tinted in a checker, numbered, borders drawn.
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const r = regionOf(x, y);
    const ch = world.tiles[y][x];
    const [fg, bg] = TILE_STYLE[ch] || TILE_STYLE['.'];
    ctx.fillStyle = (r % 2 === 0) ? bg : shade(bg);
    ctx.fillRect(MX + x * CW, MY + y * CH, CW, CH);
    ctx.font = 'bold 16px monospace'; ctx.fillStyle = fg; ctx.textAlign = 'center';
    ctx.fillText(ch === '.' ? '·' : ch, MX + x * CW + CW / 2, MY + y * CH + 16);
    ctx.textAlign = 'left';
  }
  ctx.strokeStyle = '#3d4f7d'; ctx.lineWidth = 2;
  for (let i = 0; i <= 3; i++) {
    ctx.beginPath(); ctx.moveTo(MX + i * RW * CW, MY); ctx.lineTo(MX + i * RW * CW, MY + H * CH); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(MX, MY + i * RH * CH); ctx.lineTo(MX + W * CW, MY + i * RH * CH); ctx.stroke();
  }
  ctx.font = 'bold 15px monospace';
  for (let r = 0; r < 9; r++) {
    const x = MX + (r % 3) * RW * CW + 6, y = MY + Math.floor(r / 3) * RH * CH + 17;
    ctx.fillStyle = '#0b1020'; ctx.fillRect(x - 3, y - 14, 58, 19);
    ctx.fillStyle = '#ffd94d'; ctx.fillText('R' + (r + 1), x, y);
  }
  // Pickups, gear, foes, adventurer.
  ctx.font = 'bold 16px monospace'; ctx.textAlign = 'center';
  for (const p of world.pickups) if (!p.taken) {
    ctx.fillStyle = p.kind === 'stone' ? '#cfd8ea' : '#7be495';
    ctx.fillText(p.kind === 'stone' ? 'o' : '+', MX + p.x * CW + CW / 2, MY + p.y * CH + 16);
  }
  for (const it of world.items) if (!it.taken) {
    ctx.fillStyle = '#0b1020'; ctx.fillRect(MX + it.x * CW + 1, MY + it.y * CH + 1, CW - 2, CH - 2);
    ctx.fillStyle = '#ffd94d';
    ctx.fillText(GEAR[it.gear].glyph, MX + it.x * CW + CW / 2, MY + it.y * CH + 16);
  }
  for (const f of state.foes) if (f.hp > 0) {
    ctx.fillStyle = f.stunned > 0 ? '#8fa3c7' : '#ff8a7a';
    ctx.fillText(FOES[f.kind].glyph, MX + f.x * CW + CW / 2, MY + f.y * CH + 16);
  }
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(MX + player.x * CW, MY + player.y * CH, CW, CH);
  ctx.fillStyle = '#0b1020'; ctx.font = 'bold 18px monospace';
  ctx.fillText('@', MX + player.x * CW + CW / 2, MY + player.y * CH + 17);
  ctx.textAlign = 'left';
  ctx.font = 'bold 15px monospace'; ctx.fillStyle = '#7be495';
  ctx.fillText('EXIT <', MX + world.exit.x * CW - 8, MY + world.exit.y * CH - 4);

  drawPanel(ctx, state);
  // Log + controls along the foot.
  ctx.font = '16px monospace'; ctx.fillStyle = '#dbe6ff';
  state.log.slice(-3).forEach((line, i) => ctx.fillText(line.slice(0, 92), 18, 712 + i * 20));
  ctx.fillStyle = '#8fa3c7'; ctx.font = 'bold 15px monospace';
  ctx.fillText('Move: arrows/WASD   Bump foe: strike   B brace   T throw stone   G ring bell   . wait   R new seed', 18, 786);
  if (state.banner) drawBanner(ctx, state.banner);
  if (state.over) drawOutcome(ctx, state);
}

function shade(hex) {
  const n = parseInt(hex.slice(1), 16);
  const r = Math.min(255, (n >> 16) + 14), g = Math.min(255, ((n >> 8) & 255) + 14), b = Math.min(255, (n & 255) + 18);
  return `rgb(${r},${g},${b})`;
}

function drawPanel(ctx, state) {
  const { world, player } = state;
  const x = 892, w = 370;
  ctx.fillStyle = '#101830'; ctx.fillRect(x, 96, w, 600);
  ctx.strokeStyle = '#3d4f7d'; ctx.strokeRect(x, 96, w, 600);
  let y = 126;
  const head = (t, c = '#ffd94d') => { ctx.font = 'bold 19px monospace'; ctx.fillStyle = c; ctx.fillText(t, x + 16, y); y += 26; };
  const body = (t, c = '#dbe6ff') => { ctx.font = '16px monospace'; ctx.fillStyle = c; y = wrap(ctx, t, x + 16, y, w - 32, 20); };
  const region = regionOf(player.x, player.y);
  head(`SEED ${world.seed}   TURN ${state.turn}`);
  body(`REGION ${region} / 9 — ${REGION_NAMES[region - 1]}`, '#bfe9ff');
  y += 6; head('QUEST');
  body(world.quest.title, '#ffffff');
  body(state.objectiveDone ? 'Done. Return to EXIT < in Region 1 — the pass has changed!' : world.quest.clue, '#7be495');
  y += 6; head(`HP ${Math.max(0, player.hp)} / ${player.maxHp}   STONES o x${state.stones}`);
  ctx.fillStyle = '#33150d'; ctx.fillRect(x + 16, y - 14, w - 32, 14);
  ctx.fillStyle = player.hp > 6 ? '#7be495' : '#ff7a59';
  ctx.fillRect(x + 16, y - 14, (w - 32) * Math.max(0, player.hp) / player.maxHp, 14);
  y += 16; head('GEAR (gates danger)');
  for (const [id, g] of Object.entries(GEAR)) {
    body(`${state.gear.has(id) ? '[x]' : '[ ]'} ${g.glyph} ${g.name} — ${g.blurb}`,
      state.gear.has(id) ? '#ffd94d' : '#8fa3c7');
  }
  y += 6; head('ENCOUNTER — YOUR CHOICE', '#ff8a7a');
  const near = state.foes.filter(f => f.hp > 0)
    .map(f => [Math.abs(f.x - player.x) + Math.abs(f.y - player.y), f])
    .sort((a, b) => a[0] - b[0])[0];
  if (near && near[0] <= 6) {
    const f = near[1];
    body(`${FOES[f.kind].glyph} ${FOES[f.kind].name} ${f.hp} HP, ${near[0]} step(s) away.`, '#ffffff');
    body(`Intent: ${f.intent} (${FOES[f.kind].dmg} dmg).`, '#ffb59d');
    body('Strike: bump it.  B: brace + counter.  T: throw stone (3 dmg).  G: bell stuns.  Or retreat to a choke point.', '#dbe6ff');
  } else {
    body('No foe close. The pass is quiet — for now.', '#8fa3c7');
  }
  y += 8;
  body('Art: original ASCII drawn in code by the maker; no external art pack used.', '#8fa3c7');
}

function drawBanner(ctx, text) {
  ctx.fillStyle = 'rgba(11,16,32,0.88)'; ctx.fillRect(120, 330, 740, 92);
  ctx.strokeStyle = '#ffd94d'; ctx.lineWidth = 3; ctx.strokeRect(120, 330, 740, 92);
  ctx.font = 'bold 30px monospace'; ctx.fillStyle = '#ffd94d'; ctx.textAlign = 'center';
  wrap(ctx, text, 490, 368, 700, 34);
  ctx.textAlign = 'left';
}

function drawOutcome(ctx, state) {
  ctx.fillStyle = 'rgba(11,16,32,0.93)'; ctx.fillRect(190, 220, 900, 360);
  ctx.strokeStyle = state.over === 'win' ? '#7be495' : '#ff7a59'; ctx.lineWidth = 4;
  ctx.strokeRect(190, 220, 900, 360);
  ctx.textAlign = 'center';
  ctx.font = 'bold 44px monospace';
  ctx.fillStyle = state.over === 'win' ? '#7be495' : '#ff7a59';
  ctx.fillText(state.over === 'win' ? 'YOU CAME HOME' : 'THE MOUNTAIN KEEPS YOU', 640, 292);
  ctx.font = '20px monospace'; ctx.fillStyle = '#dbe6ff';
  const lines = [
    `Outcome: ${state.over === 'win' ? 'quest complete, returned alive' : 'death ends the run'}`,
    `Quest: ${state.world.quest.title} — ${state.objectiveDone ? 'done' : 'unfinished'}`,
    `Seed ${state.world.seed} · Turns ${state.turn} · Foes driven off ${state.kills}`,
    `Gear carried: ${[...state.gear].map(g => GEAR[g].name).join(', ') || 'none'}`,
    'Press R for a new seed, or share this seed and retry the same pass.',
  ];
  lines.forEach((l, i) => ctx.fillText(l, 640, 348 + i * 38));
  ctx.textAlign = 'left';
}
