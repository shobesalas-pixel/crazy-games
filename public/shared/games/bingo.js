/**
 * Pinoy Fiesta Bingo — pure 2–6 player engine.
 * Each player gets a unique 5×5 B-I-N-G-O card (center FREE).
 * Active caller draws numbers 1–75; players tap cells (or auto-daub) and call BINGO when any row/col/diag completes!
 */

const RANGES = [[1, 15], [16, 30], [31, 45], [46, 60], [61, 75]];
export const BINGO_LETTERS = ['B', 'I', 'N', 'G', 'O'];

function shuffle(arr, rng = Math.random) {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export function formatBingoCall(num) {
  if (!num) return '—';
  const col = Math.floor((num - 1) / 15);
  return `${BINGO_LETTERS[col]}-${num}`;
}

export function generateCard(rng = Math.random) {
  const cols = RANGES.map(([min, max]) => {
    const pool = [];
    for (let n = min; n <= max; n++) pool.push(n);
    return shuffle(pool, rng).slice(0, 5);
  });
  const grid = [];
  for (let r = 0; r < 5; r++) {
    for (let c = 0; c < 5; c++) {
      const isFree = r === 2 && c === 2;
      grid.push({ num: isFree ? 0 : cols[c][r], marked: isFree, free: isFree });
    }
  }
  return grid;
}

export const BINGO_PATTERNS = [
  { id: 'line', label: 'Straight Line' },
  { id: 'four_corners', label: '4 Corners' },
  { id: 'x_pattern', label: 'X-Pattern' },
  { id: 'blackout', label: 'Blackout (Full)' },
];

export function checkBingoWin(card, pattern = 'line') {
  const at = (r, c) => card[r * 5 + c]?.marked;
  if (pattern === 'four_corners') {
    const corners = [0, 4, 20, 24];
    return corners.every((i) => card[i]?.marked) ? corners : null;
  }
  if (pattern === 'x_pattern') {
    const xs = [...new Set([0, 6, 12, 18, 24, 4, 8, 16, 20])];
    return xs.every((i) => card[i]?.marked) ? xs : null;
  }
  if (pattern === 'blackout') {
    return card.every((c) => c.marked) ? card.map((_, i) => i) : null;
  }
  for (let r = 0; r < 5; r++) {
    if ([0, 1, 2, 3, 4].every((c) => at(r, c))) return [0, 1, 2, 3, 4].map((c) => r * 5 + c);
  }
  for (let c = 0; c < 5; c++) {
    if ([0, 1, 2, 3, 4].every((r) => at(r, c))) return [0, 1, 2, 3, 4].map((r) => r * 5 + c);
  }
  if ([0, 1, 2, 3, 4].every((i) => at(i, i))) return [0, 1, 2, 3, 4].map((i) => i * 5 + i);
  if ([0, 1, 2, 3, 4].every((i) => at(i, 4 - i))) return [0, 1, 2, 3, 4].map((i) => i * 5 + (4 - i));
  return null;
}

export function createInitialState(players, options = {}) {
  const rng = options.rng || Math.random;
  const active = players.slice(0, 6);
  const pattern = ['line', 'four_corners', 'x_pattern', 'blackout'].includes(options.bingoPattern)
    ? options.bingoPattern
    : 'line';
  const deck = [];
  for (let n = 1; n <= 75; n++) deck.push(n);
  const cards = {};
  active.forEach((p) => { cards[p.id] = generateCard(rng); });

  return {
    gameId: 'bingo',
    status: 'playing',
    pattern,
    players: active.map((p, idx) => ({
      id: p.id, name: p.name, color: p.color, seat: idx,
      isBot: Boolean(p.isBot), botLevel: p.botLevel || null,
    })),
    cards,
    pool: shuffle(deck, rng),
    drawn: [],
    lastNumber: null,
    currentTurnIndex: 0,
    winnerId: null,
    winningCells: null,
    rollSeq: 0,
    history: [{ seq: 0, type: 'info', text: `Pinoy Bingo started! Mode: ${BINGO_PATTERNS.find((b) => b.id === pattern)?.label}` }],
  };
}

export function applyAction(state, playerId, action) {
  if (state.status !== 'playing') {
    return { ok: false, error: 'Game is already finished.', state };
  }
  const next = structuredClone(state);

  if (action?.type === 'DRAW') {
    const actor = next.players[next.currentTurnIndex];
    if (!actor || actor.id !== playerId) {
      return { ok: false, error: 'Wait for your turn to call the next number.', state };
    }
    if (next.pool.length === 0) {
      next.status = 'finished';
      return { ok: true, state: next, event: { type: 'draw', text: 'All 75 balls called!' } };
    }
    const num = next.pool.pop();
    next.drawn.push(num);
    next.lastNumber = num;
    next.rollSeq += 1;
    const callText = formatBingoCall(num);

    // Auto-mark matching square on all cards so fiesta pace stays super fun!
    let winner = null;
    let winCells = null;
    for (const p of next.players) {
      const card = next.cards[p.id];
      const cell = card?.find((c) => c.num === num);
      if (cell) cell.marked = true;
      const line = checkBingoWin(card, next.pattern || 'line');
      if (line && !winner) {
        winner = p;
        winCells = line;
      }
    }

    if (winner) {
      next.status = 'finished';
      next.winnerId = winner.id;
      next.winningCells = winCells;
      const note = `Called ${callText} — BINGO!! ${winner.name} wins! 🎉`;
      next.history.unshift({ seq: next.rollSeq, type: 'win', text: note });
      return { ok: true, state: next, event: { type: 'win', text: note } };
    }

    const note = `${actor.name} called ${callText}`;
    next.history.unshift({ seq: next.rollSeq, type: 'move', text: note });
    if (next.history.length > 18) next.history.length = 18;
    next.currentTurnIndex = (next.currentTurnIndex + 1) % next.players.length;
    return { ok: true, state: next, event: { type: 'call', text: note } };
  }

  return { ok: false, error: 'Unknown action.', state };
}
