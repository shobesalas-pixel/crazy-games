/**
 * Tic-Tac-Toe (Tres en Raya) — pure 2-player engine with persistent scoreboard.
 */

const WIN_LINES = [
  [0, 1, 2], [3, 4, 5], [6, 7, 8], // rows
  [0, 3, 6], [1, 4, 7], [2, 5, 8], // cols
  [0, 4, 8], [2, 4, 6],            // diagonals
];

export function createInitialState(players, options = {}) {
  const prevScores = options.scores || { X: 0, O: 0, draw: 0 };
  const swap = Boolean(options.swapStarter);
  const p0 = players[0] || { id: 'p1', name: 'Player 1' };
  const p1 = players[1] || { id: 'p2', name: 'Player 2' };
  const ordered = swap ? [p1, p0] : [p0, p1];

  return {
    gameId: 'tictactoe',
    status: 'playing', // 'playing' | 'finished'
    players: [
      { id: ordered[0].id, name: ordered[0].name, mark: 'X' },
      { id: ordered[1].id, name: ordered[1].name, mark: 'O' },
    ],
    board: Array(9).fill(null),
    turnIndex: 0,
    winnerId: null,
    winnerMark: null,
    winningLine: null,
    isDraw: false,
    scores: { ...prevScores },
    lastEvent: null,
  };
}

export function applyAction(state, playerId, action) {
  if (state.status !== 'playing') {
    return { ok: false, error: 'Game is already finished.', state };
  }
  if (!action || action.type !== 'PLACE') {
    return { ok: false, error: 'Unknown action.', state };
  }
  const index = action.index;
  if (!Number.isInteger(index) || index < 0 || index > 8) {
    return { ok: false, error: 'Invalid cell.', state };
  }

  const actor = state.players[state.turnIndex];
  if (!actor || actor.id !== playerId) {
    return { ok: false, error: 'It is not your turn.', state };
  }
  if (state.board[index] !== null) {
    return { ok: false, error: 'Cell is already taken.', state };
  }

  const next = structuredClone(state);
  next.board[index] = actor.mark;

  let winningLine = null;
  for (const line of WIN_LINES) {
    const [a, b, c] = line;
    if (next.board[a] && next.board[a] === next.board[b] && next.board[b] === next.board[c]) {
      winningLine = line;
      break;
    }
  }

  if (winningLine) {
    next.status = 'finished';
    next.winnerId = actor.id;
    next.winnerMark = actor.mark;
    next.winningLine = winningLine;
    next.scores[actor.mark] += 1;
    next.lastEvent = { type: 'win', text: `${actor.name} (${actor.mark}) wins!` };
  } else if (next.board.every((cell) => cell !== null)) {
    next.status = 'finished';
    next.isDraw = true;
    next.scores.draw += 1;
    next.lastEvent = { type: 'draw', text: 'Draw!' };
  } else {
    next.turnIndex = 1 - next.turnIndex;
    next.lastEvent = { type: 'move', text: `${actor.name} placed ${actor.mark}` };
  }

  return { ok: true, state: next, event: next.lastEvent };
}
