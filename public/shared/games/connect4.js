/**
 * Connect 4 (Four in a Row) — pure 2-player gravity grid engine (7 cols × 6 rows).
 */

export const ROWS = 6;
export const COLS = 7;

export function createInitialState(players) {
  const p0 = players[0] || { id: 'p1', name: 'Player 1' };
  const p1 = players[1] || { id: 'p2', name: 'Player 2' };
  return {
    gameId: 'connect4',
    status: 'playing',
    players: [
      { id: p0.id, name: p0.name, color: '#ef4444', disc: 'R', isBot: Boolean(p0.isBot), botLevel: p0.botLevel || null },
      { id: p1.id, name: p1.name, color: '#facc15', disc: 'Y', isBot: Boolean(p1.isBot), botLevel: p1.botLevel || null },
    ],
    board: Array.from({ length: ROWS }, () => Array(COLS).fill(null)),
    turnIndex: 0,
    winnerId: null,
    winnerDisc: null,
    winningCells: null,
    isDraw: false,
    lastDrop: null, // { r, c }
    moveCount: 0,
    lastEvent: null,
  };
}

export function getValidColumns(board) {
  const cols = [];
  for (let c = 0; c < COLS; c++) {
    if (board[0][c] === null) cols.push(c);
  }
  return cols;
}

export function findDropRow(board, col) {
  for (let r = ROWS - 1; r >= 0; r--) {
    if (board[r][col] === null) return r;
  }
  return -1;
}

export function checkWin(board, disc) {
  const dirs = [[0, 1], [1, 0], [1, 1], [1, -1]];
  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      if (board[r][c] !== disc) continue;
      for (const [dr, dc] of dirs) {
        const cells = [[r, c]];
        for (let k = 1; k < 4; k++) {
          const nr = r + dr * k;
          const nc = c + dc * k;
          if (nr < 0 || nr >= ROWS || nc < 0 || nc >= COLS || board[nr][nc] !== disc) break;
          cells.push([nr, nc]);
        }
        if (cells.length === 4) return cells;
      }
    }
  }
  return null;
}

export function applyAction(state, playerId, action) {
  if (state.status !== 'playing') {
    return { ok: false, error: 'Game is already finished.', state };
  }
  if (!action || action.type !== 'DROP') {
    return { ok: false, error: 'Unknown action.', state };
  }
  const actor = state.players[state.turnIndex];
  if (!actor || actor.id !== playerId) {
    return { ok: false, error: 'It is not your turn.', state };
  }
  const col = action.col;
  if (!Number.isInteger(col) || col < 0 || col >= COLS) {
    return { ok: false, error: 'Invalid column.', state };
  }
  const row = findDropRow(state.board, col);
  if (row === -1) {
    return { ok: false, error: 'That column is full.', state };
  }

  const next = structuredClone(state);
  next.board[row][col] = actor.disc;
  next.lastDrop = { r: row, c: col };
  next.moveCount += 1;

  const winCells = checkWin(next.board, actor.disc);
  if (winCells) {
    next.status = 'finished';
    next.winnerId = actor.id;
    next.winnerDisc = actor.disc;
    next.winningCells = winCells;
    next.lastEvent = { type: 'win', text: `${actor.name} connected 4 and wins!` };
  } else if (getValidColumns(next.board).length === 0) {
    next.status = 'finished';
    next.isDraw = true;
    next.lastEvent = { type: 'draw', text: 'Board full — Draw!' };
  } else {
    next.turnIndex = 1 - next.turnIndex;
    next.lastEvent = { type: 'move', text: `${actor.name} dropped in column ${col + 1}` };
  }

  return { ok: true, state: next, event: next.lastEvent };
}
