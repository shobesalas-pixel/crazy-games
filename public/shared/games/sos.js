/**
 * SOS — pure 2–4 player classic 5×5 grid game.
 * Place 'S' or 'O' — forming S-O-S in any straight line scores +1 per SOS and grants an extra turn!
 */

export const SOS_SIZE = 5;
const DIRS = [[0, 1], [1, 0], [1, 1], [1, -1]];

export function createInitialState(players) {
  const active = players.slice(0, 4);
  return {
    gameId: 'sos',
    status: 'playing',
    players: active.map((p, idx) => ({
      id: p.id, name: p.name, color: p.color, seat: idx,
      score: 0, isBot: Boolean(p.isBot), botLevel: p.botLevel || null,
    })),
    board: Array.from({ length: SOS_SIZE }, () => Array(SOS_SIZE).fill(null)),
    turnIndex: 0,
    lastLines: [],
    lastMove: null,
    winnerId: null,
    isDraw: false,
    moveCount: 0,
    history: [{ seq: 0, type: 'info', text: 'SOS started! Place S or O to spell S-O-S!' }],
  };
}

function findNewSosLines(board, r, c, letter) {
  const lines = [];
  const inB = (x, y) => x >= 0 && x < SOS_SIZE && y >= 0 && y < SOS_SIZE;
  if (letter === 'O') {
    for (const [dr, dc] of DIRS) {
      const r1 = r - dr, c1 = c - dc, r2 = r + dr, c2 = c + dc;
      if (inB(r1, c1) && inB(r2, c2) && board[r1][c1] === 'S' && board[r2][c2] === 'S') {
        lines.push([[r1, c1], [r, c], [r2, c2]]);
      }
    }
  } else if (letter === 'S') {
    for (const [dr, dc] of DIRS) {
      for (const sgn of [1, -1]) {
        const mr = r + dr * sgn, mc = c + dc * sgn;
        const er = r + dr * sgn * 2, ec = c + dc * sgn * 2;
        if (inB(er, ec) && board[mr][mc] === 'O' && board[er][ec] === 'S') {
          lines.push([[r, c], [mr, mc], [er, ec]]);
        }
      }
    }
  }
  return lines;
}

export function applyAction(state, playerId, action) {
  if (state.status !== 'playing') return { ok: false, error: 'Game is already finished.', state };
  if (!action || action.type !== 'PLACE_SOS') return { ok: false, error: 'Unknown action.', state };
  const actor = state.players[state.turnIndex];
  if (!actor || actor.id !== playerId) return { ok: false, error: 'It is not your turn.', state };

  const { r, c, letter } = action;
  if (letter !== 'S' && letter !== 'O') return { ok: false, error: 'Choose S or O.', state };
  if (r < 0 || r >= SOS_SIZE || c < 0 || c >= SOS_SIZE || state.board[r][c]) {
    return { ok: false, error: 'Invalid or occupied square.', state };
  }

  const next = structuredClone(state);
  next.board[r][c] = letter;
  next.moveCount += 1;
  next.lastMove = { r, c, letter };
  const found = findNewSosLines(next.board, r, c, letter);
  next.lastLines = found;

  if (found.length > 0) {
    next.players[next.turnIndex].score += found.length;
    next.history.unshift({ seq: next.moveCount, type: 'capture', text: `${actor.name} scored ${found.length} SOS! (+${found.length}, go again!)` });
  } else {
    next.turnIndex = (next.turnIndex + 1) % next.players.length;
  }
  if (next.history.length > 14) next.history.length = 14;

  const full = next.board.every((row) => row.every(Boolean));
  if (full) {
    next.status = 'finished';
    const sorted = next.players.slice().sort((a, b) => b.score - a.score);
    if (sorted.length > 1 && sorted[0].score === sorted[1].score) next.isDraw = true;
    else next.winnerId = sorted[0].id;
    next.history.unshift({ seq: next.moveCount, type: 'win', text: next.isDraw ? '🤝 SOS draw!' : `🏆 ${sorted[0].name} wins SOS (${sorted[0].score} pts)!` });
    return { ok: true, state: next, event: { type: 'win', text: next.history[0].text } };
  }

  return { ok: true, state: next, event: { type: found.length ? 'capture' : 'move', text: 'Placed' } };
}
