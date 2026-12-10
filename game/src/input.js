// Keyboard turns: arrows / WASD / vi-keys move, letters choose tactics.
const MOVES = {
  ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0],
  w: [0, -1], s: [0, 1], a: [-1, 0], d: [1, 0],
  k: [0, -1], j: [0, 1], h: [-1, 0], l: [1, 0],
  y: [-1, -1], u: [1, -1], n: [1, 1],
};

export function bindInput(onAction) {
  window.addEventListener('keydown', (e) => {
    const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
    if (MOVES[k]) {
      onAction({ type: 'move', dx: MOVES[k][0], dy: MOVES[k][1] });
      e.preventDefault();
    } else if (k === 'b') onAction({ type: 'brace' });
    else if (k === 't') onAction({ type: 'throw' });
    else if (k === 'g') onAction({ type: 'bell' });
    else if (k === '.' || k === ' ') { onAction({ type: 'wait' }); e.preventDefault(); }
    else if (k === 'r') onAction({ type: 'restart' });
  });
}
