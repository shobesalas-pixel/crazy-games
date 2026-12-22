/**
 * Dama / Checkers (Filipino-style 8x8) — pure host-authoritative engine.
 * Rules:
 * - 2 players: Red ('r', bottom, moves up) vs Dark/Black ('b', top, moves down)
 * - 12 pieces each on dark squares ((row + col) % 2 === 1)
 * - Mandatory capture! If any capture exists, player MUST capture.
 * - Multi-jump chaining: after capturing, if the same piece can capture again, turn stays on that piece.
 * - King ('Dama') promotion on reaching the back rank: kings move & capture diagonally in all 4 directions
 *   (flying king movement: slides across empty diagonal squares and jumps one enemy piece).
 * - Win when opponent has 0 pieces or 0 legal moves (or resigns).
 */

const FILES = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];

export function coordToSq(r, c) {
  return FILES[c] + String(8 - r);
}

export function sqToCoord(sq) {
  if (typeof sq !== 'string' || sq.length !== 2) return null;
  const c = FILES.indexOf(sq[0]);
  const r = 8 - Number(sq[1]);
  if (c < 0 || c > 7 || !Number.isInteger(r) || r < 0 || r > 7) return null;
  return { r, c };
}

function enemy(color) {
  return color === 'r' ? 'b' : 'r';
}

export function createInitialBoard() {
  const board = Array.from({ length: 8 }, () => Array(8).fill(null));
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      if ((r + c) % 2 === 1) {
        if (r < 3) board[r][c] = { color: 'b', king: false };
        else if (r > 4) board[r][c] = { color: 'r', king: false };
      }
    }
  }
  return board;
}

export function createInitialState(players) {
  const p0 = players[0] || { id: 'p1', name: 'Player 1' };
  const p1 = players[1] || { id: 'p2', name: 'Player 2' };
  return {
    gameId: 'dama',
    status: 'playing', // 'playing' | 'finished'
    resultReason: null, // 'capture_all' | 'blocked' | 'resign'
    winnerId: null,
    winnerColor: null,
    players: [
      { id: p0.id, name: p0.name, color: 'r' },
      { id: p1.id, name: p1.name, color: 'b' },
    ],
    turn: 'r',
    board: createInitialBoard(),
    chainSquare: null, // if non-null, only this piece may continue capturing
    lastMove: null,
    captured: { r: 0, b: 0 }, // count captured BY red / BY black
    moveCount: 0,
    history: [],
  };
}

function inBounds(r, c) {
  return r >= 0 && r < 8 && c >= 0 && c < 8;
}

function getPieceCaptures(board, r, c) {
  const piece = board[r][c];
  if (!piece) return [];
  const opp = enemy(piece.color);
  const dirs = [[-1, -1], [-1, 1], [1, -1], [1, 1]];
  const caps = [];

  if (!piece.king) {
    // Men capture diagonally in any of the 4 directions (Filipino Dama rule)
    for (const [dr, dc] of dirs) {
      const mr = r + dr;
      const mc = c + dc;
      const lr = r + dr * 2;
      const lc = c + dc * 2;
      if (inBounds(lr, lc) && board[mr][mc]?.color === opp && !board[lr][lc]) {
        caps.push({
          from: coordToSq(r, c),
          to: coordToSq(lr, lc),
          fr: r, fc: c, tr: lr, tc: lc,
          capture: { r: mr, c: mc },
        });
      }
    }
  } else {
    // Flying King: slide along diagonal, jump exactly 1 enemy, land on any empty square beyond it
    for (const [dr, dc] of dirs) {
      let nr = r + dr;
      let nc = c + dc;
      let foundEnemy = null;
      while (inBounds(nr, nc)) {
        const cell = board[nr][nc];
        if (!cell) {
          if (foundEnemy) {
            caps.push({
              from: coordToSq(r, c),
              to: coordToSq(nr, nc),
              fr: r, fc: c, tr: nr, tc: nc,
              capture: foundEnemy,
            });
          }
        } else if (cell.color === opp && !foundEnemy) {
          foundEnemy = { r: nr, c: nc };
        } else {
          break;
        }
        nr += dr;
        nc += dc;
      }
    }
  }

  return caps;
}

function getPieceSimpleMoves(board, r, c) {
  const piece = board[r][c];
  if (!piece) return [];
  const moves = [];

  if (!piece.king) {
    const forward = piece.color === 'r' ? -1 : 1;
    for (const dc of [-1, 1]) {
      const nr = r + forward;
      const nc = c + dc;
      if (inBounds(nr, nc) && !board[nr][nc]) {
        moves.push({
          from: coordToSq(r, c),
          to: coordToSq(nr, nc),
          fr: r, fc: c, tr: nr, tc: nc,
          capture: null,
        });
      }
    }
  } else {
    const dirs = [[-1, -1], [-1, 1], [1, -1], [1, 1]];
    for (const [dr, dc] of dirs) {
      let nr = r + dr;
      let nc = c + dc;
      while (inBounds(nr, nc) && !board[nr][nc]) {
        moves.push({
          from: coordToSq(r, c),
          to: coordToSq(nr, nc),
          fr: r, fc: c, tr: nr, tc: nc,
          capture: null,
        });
        nr += dr;
        nc += dc;
      }
    }
  }

  return moves;
}

export function getAllLegalMoves(state, color = state.turn) {
  if (state.chainSquare && color === state.turn) {
    const coord = sqToCoord(state.chainSquare);
    if (!coord) return [];
    return getPieceCaptures(state.board, coord.r, coord.c);
  }

  const captures = [];
  const simples = [];

  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const p = state.board[r][c];
      if (!p || p.color !== color) continue;
      captures.push(...getPieceCaptures(state.board, r, c));
      simples.push(...getPieceSimpleMoves(state.board, r, c));
    }
  }

  // Mandatory capture rule
  return captures.length > 0 ? captures : simples;
}

export function getLegalMovesForSquare(state, sq) {
  const all = getAllLegalMoves(state, state.turn);
  return all.filter((m) => m.from === sq);
}

function countPieces(board, color) {
  let n = 0;
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      if (board[r][c]?.color === color) n += 1;
    }
  }
  return n;
}

export function applyAction(state, playerId, action) {
  if (state.status !== 'playing') {
    return { ok: false, error: 'Game is already finished.', state };
  }

  const pIdx = state.players.findIndex((p) => p.id === playerId);
  if (pIdx === -1) {
    return { ok: false, error: 'You are not a player in this game.', state };
  }
  const actor = state.players[pIdx];

  if (action?.type === 'RESIGN') {
    const next = structuredClone(state);
    const opp = next.players[1 - pIdx];
    next.status = 'finished';
    next.resultReason = 'resign';
    next.winnerId = opp.id;
    next.winnerColor = opp.color;
    return {
      ok: true,
      state: next,
      event: { type: 'resign', text: `${actor.name} resigned. ${opp.name} wins!` },
    };
  }

  if (!action || action.type !== 'MOVE') {
    return { ok: false, error: 'Unknown action.', state };
  }

  if (actor.color !== state.turn) {
    return { ok: false, error: 'It is not your turn.', state };
  }

  const legal = getAllLegalMoves(state, state.turn);
  const chosen = legal.find((m) => m.from === action.from && m.to === action.to);
  if (!chosen) {
    const hasCapture = legal.some((m) => m.capture !== null);
    return {
      ok: false,
      error: hasCapture ? 'Mandatory capture! You must jump an enemy piece.' : 'Illegal move.',
      state,
    };
  }

  const next = structuredClone(state);
  const piece = next.board[chosen.fr][chosen.fc];
  next.board[chosen.fr][chosen.fc] = null;

  let promoted = false;
  let capturedPiece = false;

  if (chosen.capture) {
    next.board[chosen.capture.r][chosen.capture.c] = null;
    next.captured[actor.color] += 1;
    capturedPiece = true;
  }

  next.board[chosen.tr][chosen.tc] = piece;
  next.lastMove = { from: chosen.from, to: chosen.to, capture: capturedPiece };
  next.moveCount += 1;

  // Check if piece can continue capturing in a chain BEFORE crowning terminates turn
  const moreCaps = capturedPiece ? getPieceCaptures(next.board, chosen.tr, chosen.tc) : [];
  const promoRank = piece.color === 'r' ? 0 : 7;

  if (moreCaps.length > 0 && !(!piece.king && chosen.tr === promoRank)) {
    next.chainSquare = chosen.to;
    const text = `${actor.name}: ${chosen.from}×${chosen.to} (multi-jump!)`;
    next.history.unshift(text);
    if (next.history.length > 16) next.history.length = 16;
    return { ok: true, state: next, event: { type: 'chain', text } };
  }

  // Promote on back rank when turn ends there
  if (!piece.king && chosen.tr === promoRank) {
    piece.king = true;
    promoted = true;
  }

  next.chainSquare = null;
  const oppColor = enemy(actor.color);
  const oppPlayer = next.players.find((p) => p.color === oppColor);
  const oppCount = countPieces(next.board, oppColor);
  next.turn = oppColor;
  const oppMoves = getAllLegalMoves(next, oppColor);

  const note = `${actor.name}: ${chosen.from}${capturedPiece ? '×' : '→'}${chosen.to}${promoted ? ' (DAMA!)' : ''}`;
  next.history.unshift(note);
  if (next.history.length > 16) next.history.length = 16;

  if (oppCount === 0 || oppMoves.length === 0) {
    next.status = 'finished';
    next.resultReason = oppCount === 0 ? 'capture_all' : 'blocked';
    next.winnerId = actor.id;
    next.winnerColor = actor.color;
    return {
      ok: true,
      state: next,
      event: { type: 'win', text: `${note} — ${actor.name} wins! (${oppPlayer.name} has no ${oppCount === 0 ? 'pieces' : 'moves'})` },
    };
  }

  return { ok: true, state: next, event: { type: promoted ? 'promote' : capturedPiece ? 'capture' : 'move', text: note } };
}
