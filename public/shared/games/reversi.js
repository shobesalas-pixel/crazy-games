/**
 * Reversi / Othello — pure 2-player 8×8 disc-flipping strategy game!
 * Includes legal move detection, automatic pass, and `lastFlips` for flip animations.
 */

export const REV_SIZE = 8;
const DIRS = [[-1, -1], [-1, 0], [-1, 1], [0, -1], [0, 1], [1, -1], [1, 0], [1, 1]];

export function getFlips(board, r, c, color) {
  if (board[r][c] !== null) return [];
  const opp = color === 'b' ? 'w' : 'b';
  const allFlips = [];
  for (const [dr, dc] of DIRS) {
    let nr = r + dr, nc = c + dc;
    const line = [];
    while (nr >= 0 && nr < REV_SIZE && nc >= 0 && nc < REV_SIZE && board[nr][nc] === opp) {
      line.push([nr, nc]);
      nr += dr;
      nc += dc;
    }
    if (line.length > 0 && nr >= 0 && nr < REV_SIZE && nc >= 0 && nc < REV_SIZE && board[nr][nc] === color) {
      allFlips.push(...line);
    }
  }
  return allFlips;
}

export function getLegalMoves(board, color) {
  const moves = [];
  for (let r = 0; r < REV_SIZE; r++) {
    for (let c = 0; c < REV_SIZE; c++) {
      const flips = getFlips(board, r, c, color);
      if (flips.length > 0) moves.push({ r, c, flips });
    }
  }
  return moves;
}

export function countDiscs(board) {
  let b = 0, w = 0;
  for (const row of board) {
    for (const cell of row) {
      if (cell === 'b') b += 1;
      else if (cell === 'w') w += 1;
    }
  }
  return { b, w };
}

export function createInitialState(players) {
  const board = Array.from({ length: REV_SIZE }, () => Array(REV_SIZE).fill(null));
  board[3][3] = 'w';
  board[3][4] = 'b';
  board[4][3] = 'b';
  board[4][4] = 'w';

  const p0 = players[0] || { id: 'p1', name: 'Black' };
  const p1 = players[1] || { id: 'p2', name: 'White' };

  return {
    gameId: 'reversi',
    status: 'playing',
    players: [
      { id: p0.id, name: p0.name, color: '#0f172a', disc: 'b', isBot: Boolean(p0.isBot), botLevel: p0.botLevel || null },
      { id: p1.id, name: p1.name, color: '#f8fafc', disc: 'w', isBot: Boolean(p1.isBot), botLevel: p1.botLevel || null },
    ],
    board,
    turnIndex: 0,
    lastMove: null,
    lastFlips: [],
    counts: { b: 2, w: 2 },
    winnerId: null,
    isDraw: false,
    moveCount: 0,
    history: [{ seq: 0, type: 'info', text: 'Reversi started! Black moves first.' }],
  };
}

export function applyAction(state, playerId, action) {
  if (state.status !== 'playing') return { ok: false, error: 'Game is already finished.', state };
  if (!action || action.type !== 'PLACE_REV') return { ok: false, error: 'Unknown action.', state };
  const actor = state.players[state.turnIndex];
  if (!actor || actor.id !== playerId) return { ok: false, error: 'It is not your turn.', state };

  const { r, c } = action;
  const flips = getFlips(state.board, r, c, actor.disc);
  if (flips.length === 0) return { ok: false, error: 'Illegal move — must flank opponent discs.', state };

  const next = structuredClone(state);
  next.board[r][c] = actor.disc;
  for (const [fr, fc] of flips) next.board[fr][fc] = actor.disc;
  next.lastMove = { r, c };
  next.lastFlips = flips;
  next.moveCount += 1;
  next.counts = countDiscs(next.board);
  next.history.unshift({ seq: next.moveCount, type: 'move', text: `${actor.name} flipped ${flips.length} disc(s)!` });
  if (next.history.length > 14) next.history.length = 14;

  const oppIdx = 1 - next.turnIndex;
  const oppMoves = getLegalMoves(next.board, next.players[oppIdx].disc);
  const myMoves = getLegalMoves(next.board, actor.disc);

  if (oppMoves.length > 0) {
    next.turnIndex = oppIdx;
  } else if (myMoves.length > 0) {
    next.history.unshift({ seq: next.moveCount, type: 'pass', text: `${next.players[oppIdx].name} has no moves — pass!` });
  } else {
    next.status = 'finished';
    if (next.counts.b > next.counts.w) next.winnerId = next.players[0].id;
    else if (next.counts.w > next.counts.b) next.winnerId = next.players[1].id;
    else next.isDraw = true;
    const winText = next.isDraw ? `🤝 Tie ${next.counts.b}–${next.counts.w}!` : `🏆 ${next.players.find((p) => p.id === next.winnerId).name} wins ${next.counts.b}–${next.counts.w}!`;
    next.history.unshift({ seq: next.moveCount, type: 'win', text: winText });
    return { ok: true, state: next, event: { type: 'win', text: winText } };
  }

  return { ok: true, state: next, event: { type: 'flip', text: 'Discs flipped' } };
}
