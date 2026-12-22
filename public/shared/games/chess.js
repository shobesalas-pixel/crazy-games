/**
 * Full-rule 2-player Chess engine (Ahedres) — pure, zero-dependency, host-authoritative.
 * Supports: legal move validation, pins, check, checkmate, stalemate, castling (K/Q),
 * en passant, pawn promotion, captured pieces, SAN-like move notation, resign.
 */

const FILES = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];
const PROMO_TYPES = new Set(['q', 'r', 'b', 'n']);

export const PIECE_GLYPHS = {
  wp: '♙', wn: '♘', wb: '♗', wr: '♖', wq: '♕', wk: '♔',
  bp: '♟', bn: '♞', bb: '♝', br: '♜', bq: '♛', bk: '♚',
};

export function squareToCoord(sq) {
  if (typeof sq !== 'string' || sq.length !== 2) return null;
  const f = FILES.indexOf(sq[0]);
  const r = 8 - Number(sq[1]);
  if (f < 0 || f > 7 || !Number.isInteger(r) || r < 0 || r > 7) return null;
  return { r, c: f };
}

export function coordToSquare(r, c) {
  if (r < 0 || r > 7 || c < 0 || c > 7) return null;
  return FILES[c] + String(8 - r);
}

function enemy(color) {
  return color === 'w' ? 'b' : 'w';
}

function makePiece(color, type) {
  return color + type; // e.g. 'wp', 'bk'
}

export function createInitialBoard() {
  const board = Array.from({ length: 8 }, () => Array(8).fill(null));
  const back = ['r', 'n', 'b', 'q', 'k', 'b', 'n', 'r'];
  for (let c = 0; c < 8; c++) {
    board[0][c] = makePiece('b', back[c]);
    board[1][c] = 'bp';
    board[6][c] = 'wp';
    board[7][c] = makePiece('w', back[c]);
  }
  return board;
}

export function createInitialState(players) {
  const white = players[0] || { id: 'p1', name: 'White' };
  const black = players[1] || { id: 'p2', name: 'Black' };

  return {
    gameId: 'chess',
    status: 'playing', // 'playing' | 'finished'
    resultReason: null, // 'checkmate' | 'stalemate' | 'resign'
    winnerId: null,
    winnerColor: null,
    players: [
      { id: white.id, name: white.name, color: 'w' },
      { id: black.id, name: black.name, color: 'b' },
    ],
    turn: 'w',
    board: createInitialBoard(),
    castling: { wK: true, wQ: true, bK: true, bQ: true },
    enPassant: null, // target square like 'e3' or null
    inCheck: false,
    lastMove: null, // { from, to, piece, promotion, notation }
    captured: { w: [], b: [] }, // pieces captured BY white / BY black
    moveCount: 0,
    history: [],
  };
}

function cloneBoard(board) {
  return board.map((row) => row.slice());
}

function findKing(board, color) {
  const target = color + 'k';
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      if (board[r][c] === target) return { r, c };
    }
  }
  return null;
}

export function isSquareAttacked(board, r, c, byColor) {
  // Pawn attacks
  const pawnDir = byColor === 'w' ? 1 : -1; // look opposite direction from pawn move
  const pr = r + pawnDir;
  if (pr >= 0 && pr < 8) {
    if (c - 1 >= 0 && board[pr][c - 1] === byColor + 'p') return true;
    if (c + 1 < 8 && board[pr][c + 1] === byColor + 'p') return true;
  }

  // Knight attacks
  const knightMoves = [
    [-2, -1], [-2, 1], [-1, -2], [-1, 2],
    [1, -2], [1, 2], [2, -1], [2, 1],
  ];
  for (const [dr, dc] of knightMoves) {
    const nr = r + dr;
    const nc = c + dc;
    if (nr >= 0 && nr < 8 && nc >= 0 && nc < 8 && board[nr][nc] === byColor + 'n') {
      return true;
    }
  }

  // King attacks
  for (let dr = -1; dr <= 1; dr++) {
    for (let dc = -1; dc <= 1; dc++) {
      if (dr === 0 && dc === 0) continue;
      const nr = r + dr;
      const nc = c + dc;
      if (nr >= 0 && nr < 8 && nc >= 0 && nc < 8 && board[nr][nc] === byColor + 'k') {
        return true;
      }
    }
  }

  // Orthogonal sliders (rook, queen)
  const ortho = [[-1, 0], [1, 0], [0, -1], [0, 1]];
  for (const [dr, dc] of ortho) {
    let nr = r + dr;
    let nc = c + dc;
    while (nr >= 0 && nr < 8 && nc >= 0 && nc < 8) {
      const p = board[nr][nc];
      if (p) {
        if (p === byColor + 'r' || p === byColor + 'q') return true;
        break;
      }
      nr += dr;
      nc += dc;
    }
  }

  // Diagonal sliders (bishop, queen)
  const diag = [[-1, -1], [-1, 1], [1, -1], [1, 1]];
  for (const [dr, dc] of diag) {
    let nr = r + dr;
    let nc = c + dc;
    while (nr >= 0 && nr < 8 && nc >= 0 && nc < 8) {
      const p = board[nr][nc];
      if (p) {
        if (p === byColor + 'b' || p === byColor + 'q') return true;
        break;
      }
      nr += dr;
      nc += dc;
    }
  }

  return false;
}

export function isKingInCheck(board, color) {
  const k = findKing(board, color);
  if (!k) return false;
  return isSquareAttacked(board, k.r, k.c, enemy(color));
}

function generatePseudoMoves(state, r, c) {
  const piece = state.board[r][c];
  if (!piece) return [];
  const color = piece[0];
  const type = piece[1];
  const moves = [];
  const board = state.board;

  const pushMove = (tr, tc, extra = {}) => {
    moves.push({ fr: r, fc: c, tr, tc, ...extra });
  };

  if (type === 'p') {
    const dir = color === 'w' ? -1 : 1;
    const startRank = color === 'w' ? 6 : 1;
    const promoRank = color === 'w' ? 0 : 7;

    const nr = r + dir;
    if (nr >= 0 && nr < 8 && !board[nr][c]) {
      pushMove(nr, c, { isPromotion: nr === promoRank });
      if (r === startRank && !board[r + dir * 2][c]) {
        pushMove(r + dir * 2, c, { doublePawn: true });
      }
    }

    for (const dc of [-1, 1]) {
      const nc = c + dc;
      if (nr < 0 || nr > 7 || nc < 0 || nc > 7) continue;
      const target = board[nr][nc];
      if (target && target[0] === enemy(color)) {
        pushMove(nr, nc, { isCapture: true, isPromotion: nr === promoRank });
      } else if (state.enPassant && coordToSquare(nr, nc) === state.enPassant) {
        pushMove(nr, nc, { isCapture: true, isEnPassant: true });
      }
    }
  } else if (type === 'n') {
    const jumps = [
      [-2, -1], [-2, 1], [-1, -2], [-1, 2],
      [1, -2], [1, 2], [2, -1], [2, 1],
    ];
    for (const [dr, dc] of jumps) {
      const nr = r + dr;
      const nc = c + dc;
      if (nr < 0 || nr > 7 || nc < 0 || nc > 7) continue;
      const t = board[nr][nc];
      if (!t || t[0] === enemy(color)) pushMove(nr, nc, { isCapture: Boolean(t) });
    }
  } else if (type === 'b' || type === 'r' || type === 'q') {
    const dirs = [];
    if (type === 'b' || type === 'q') dirs.push([-1, -1], [-1, 1], [1, -1], [1, 1]);
    if (type === 'r' || type === 'q') dirs.push([-1, 0], [1, 0], [0, -1], [0, 1]);
    for (const [dr, dc] of dirs) {
      let nr = r + dr;
      let nc = c + dc;
      while (nr >= 0 && nr < 8 && nc >= 0 && nc < 8) {
        const t = board[nr][nc];
        if (!t) {
          pushMove(nr, nc);
        } else {
          if (t[0] === enemy(color)) pushMove(nr, nc, { isCapture: true });
          break;
        }
        nr += dr;
        nc += dc;
      }
    }
  } else if (type === 'k') {
    for (let dr = -1; dr <= 1; dr++) {
      for (let dc = -1; dc <= 1; dc++) {
        if (dr === 0 && dc === 0) continue;
        const nr = r + dr;
        const nc = c + dc;
        if (nr < 0 || nr > 7 || nc < 0 || nc > 7) continue;
        const t = board[nr][nc];
        if (!t || t[0] === enemy(color)) pushMove(nr, nc, { isCapture: Boolean(t) });
      }
    }

    // Castling
    const homeRow = color === 'w' ? 7 : 0;
    const opp = enemy(color);
    if (r === homeRow && c === 4 && !isSquareAttacked(board, homeRow, 4, opp)) {
      const canK = color === 'w' ? state.castling.wK : state.castling.bK;
      if (
        canK &&
        board[homeRow][7] === color + 'r' &&
        !board[homeRow][5] &&
        !board[homeRow][6] &&
        !isSquareAttacked(board, homeRow, 5, opp) &&
        !isSquareAttacked(board, homeRow, 6, opp)
      ) {
        pushMove(homeRow, 6, { castle: 'K' });
      }

      const canQ = color === 'w' ? state.castling.wQ : state.castling.bQ;
      if (
        canQ &&
        board[homeRow][0] === color + 'r' &&
        !board[homeRow][3] &&
        !board[homeRow][2] &&
        !board[homeRow][1] &&
        !isSquareAttacked(board, homeRow, 3, opp) &&
        !isSquareAttacked(board, homeRow, 2, opp)
      ) {
        pushMove(homeRow, 2, { castle: 'Q' });
      }
    }
  }

  return moves;
}

function applyRawMove(board, m, promoType = 'q') {
  const b = cloneBoard(board);
  const piece = b[m.fr][m.fc];
  const color = piece[0];
  let captured = b[m.tr][m.tc];

  b[m.fr][m.fc] = null;
  if (m.isEnPassant) {
    const capRow = color === 'w' ? m.tr + 1 : m.tr - 1;
    captured = b[capRow][m.tc];
    b[capRow][m.tc] = null;
  }

  b[m.tr][m.tc] = m.isPromotion ? color + promoType : piece;

  if (m.castle === 'K') {
    b[m.fr][5] = b[m.fr][7];
    b[m.fr][7] = null;
  } else if (m.castle === 'Q') {
    b[m.fr][3] = b[m.fr][0];
    b[m.fr][0] = null;
  }

  return { board: b, captured };
}

export function getLegalMovesForSquare(state, square) {
  const coord = squareToCoord(square);
  if (!coord) return [];
  const piece = state.board[coord.r][coord.c];
  if (!piece || piece[0] !== state.turn) return [];

  const pseudo = generatePseudoMoves(state, coord.r, coord.c);
  return pseudo
    .filter((m) => {
      const { board } = applyRawMove(state.board, m);
      return !isKingInCheck(board, piece[0]);
    })
    .map((m) => ({
      from: coordToSquare(m.fr, m.fc),
      to: coordToSquare(m.tr, m.tc),
      isCapture: Boolean(m.isCapture),
      isPromotion: Boolean(m.isPromotion),
      castle: m.castle || null,
      isEnPassant: Boolean(m.isEnPassant),
      _raw: m,
    }));
}

export function getAllLegalMoves(state, color = state.turn) {
  const all = [];
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const p = state.board[r][c];
      if (!p || p[0] !== color) continue;
      const sq = coordToSquare(r, c);
      const pseudo = generatePseudoMoves({ ...state, turn: color }, r, c);
      for (const m of pseudo) {
        const { board } = applyRawMove(state.board, m);
        if (!isKingInCheck(board, color)) {
          all.push({ ...m, from: sq, to: coordToSquare(m.tr, m.tc) });
        }
      }
    }
  }
  return all;
}

function buildNotation(piece, move, promo, isCheck, isMate) {
  if (move.castle === 'K') return 'O-O' + (isMate ? '#' : isCheck ? '+' : '');
  if (move.castle === 'Q') return 'O-O-O' + (isMate ? '#' : isCheck ? '+' : '');
  const type = piece[1];
  let n = type === 'p' ? '' : type.toUpperCase();
  if (move.isCapture) {
    if (type === 'p') n += move.from[0];
    n += 'x';
  }
  n += move.to;
  if (move.isPromotion) n += '=' + promo.toUpperCase();
  if (isMate) n += '#';
  else if (isCheck) n += '+';
  return n;
}

export function applyAction(state, playerId, action) {
  if (state.status !== 'playing') {
    return { ok: false, error: 'Game is already finished.', state };
  }

  const playerIdx = state.players.findIndex((p) => p.id === playerId);
  if (playerIdx === -1) {
    return { ok: false, error: 'You are not a player in this game.', state };
  }
  const actor = state.players[playerIdx];

  if (action?.type === 'RESIGN') {
    const next = structuredClone(state);
    const opponent = next.players[1 - playerIdx];
    next.status = 'finished';
    next.resultReason = 'resign';
    next.winnerId = opponent.id;
    next.winnerColor = opponent.color;
    return {
      ok: true,
      state: next,
      event: { type: 'resign', text: `${actor.name} resigned. ${opponent.name} wins!` },
    };
  }

  if (!action || action.type !== 'MOVE') {
    return { ok: false, error: 'Unknown action.', state };
  }

  if (actor.color !== state.turn) {
    return { ok: false, error: 'It is not your turn.', state };
  }

  const legal = getLegalMovesForSquare(state, action.from);
  const chosen = legal.find((m) => m.to === action.to);
  if (!chosen) {
    return { ok: false, error: 'Illegal move.', state };
  }

  const promo = PROMO_TYPES.has(String(action.promotion || '').toLowerCase())
    ? String(action.promotion).toLowerCase()
    : 'q';

  const next = structuredClone(state);
  const piece = next.board[chosen._raw.fr][chosen._raw.fc];
  const { board: nextBoard, captured } = applyRawMove(next.board, chosen._raw, promo);
  next.board = nextBoard;

  if (captured) {
    next.captured[actor.color].push(captured);
  }

  // Update castling rights when king/rook moves or a corner rook is captured
  if (piece === 'wk') {
    next.castling.wK = false;
    next.castling.wQ = false;
  } else if (piece === 'bk') {
    next.castling.bK = false;
    next.castling.bQ = false;
  }
  if (action.from === 'h1' || action.to === 'h1') next.castling.wK = false;
  if (action.from === 'a1' || action.to === 'a1') next.castling.wQ = false;
  if (action.from === 'h8' || action.to === 'h8') next.castling.bK = false;
  if (action.from === 'a8' || action.to === 'a8') next.castling.bQ = false;

  // Update en passant square
  if (chosen._raw.doublePawn) {
    const epRow = (chosen._raw.fr + chosen._raw.tr) / 2;
    next.enPassant = coordToSquare(epRow, chosen._raw.fc);
  } else {
    next.enPassant = null;
  }

  const oppColor = enemy(actor.color);
  next.turn = oppColor;
  next.moveCount += 1;

  const oppInCheck = isKingInCheck(next.board, oppColor);
  const oppMoves = getAllLegalMoves(next, oppColor);
  const isMate = oppInCheck && oppMoves.length === 0;
  const isStalemate = !oppInCheck && oppMoves.length === 0;

  next.inCheck = oppInCheck;
  const notation = buildNotation(
    piece,
    { ...chosen._raw, from: action.from, to: action.to },
    promo,
    oppInCheck,
    isMate
  );

  next.lastMove = {
    from: action.from,
    to: action.to,
    piece,
    promotion: chosen._raw.isPromotion ? promo : null,
    notation,
  };
  next.history.push({
    moveNo: Math.ceil(next.moveCount / 2),
    color: actor.color,
    notation,
  });

  if (isMate) {
    next.status = 'finished';
    next.resultReason = 'checkmate';
    next.winnerId = actor.id;
    next.winnerColor = actor.color;
  } else if (isStalemate) {
    next.status = 'finished';
    next.resultReason = 'stalemate';
    next.winnerId = null;
    next.winnerColor = null;
  }

  return {
    ok: true,
    state: next,
    event: {
      type: isMate ? 'checkmate' : isStalemate ? 'stalemate' : oppInCheck ? 'check' : 'move',
      text: `${actor.name}: ${notation}${isMate ? ' — Checkmate!' : isStalemate ? ' — Stalemate!' : oppInCheck ? ' — Check!' : ''}`,
    },
  };
}
