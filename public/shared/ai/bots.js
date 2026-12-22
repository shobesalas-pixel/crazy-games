/**
 * AI Bot Engine (Easy / Normal / Hard) for all 6 playable Crazy Games!
 * Returns a single valid game action object for the active bot player.
 */

import * as chess from '../games/chess.js';
import * as dama from '../games/dama.js';
import * as pusoy from '../games/pusoy_dos.js';
import * as ludo from '../games/ludo.js';
import * as connect4 from '../games/connect4.js';
import * as sungka from '../games/sungka.js';
import * as crazy8s from '../games/crazy8s.js';
import * as lucky9 from '../games/lucky9.js';
import * as dotsBoxes from '../games/dots_boxes.js';
import * as sos from '../games/sos.js';
import * as reversi from '../games/reversi.js';

export const BOT_LEVELS = [
  { id: 'easy', label: 'Easy', icon: '🌱', desc: 'Relaxed & casual moves' },
  { id: 'normal', label: 'Normal', icon: '⚡', desc: 'Smart captures & combos' },
  { id: 'hard', label: 'Hard', icon: '🔥', desc: 'Minimax & strategic play' },
];

export const BOT_NAMES = [
  'Bot Alpha',
  'Bot Nova',
  'Bot Rex',
  'Bot Kai',
  'Bot Vega',
];

function pickRandom(arr) {
  return arr[Math.floor(Math.random() * arr.length)];
}

export function chooseBotAction(gameId, state, botPlayerId, level = 'normal') {
  if (!state || state.status !== 'playing') return null;

  switch (gameId) {
    case 'snake_ladder':
      return { type: 'ROLL_DICE' };

    case 'tictactoe':
      return chooseTicTacToe(state, level);

    case 'dama':
      return chooseDama(state, level);

    case 'chess':
      return chooseChess(state, level);

    case 'pusoy_dos':
      return choosePusoyDos(state, botPlayerId, level);

    case 'ludo':
      return chooseLudo(state, level);

    case 'connect4':
      return chooseConnect4(state, level);

    case 'sungka':
      return chooseSungka(state, level);

    case 'crazy8s':
      return chooseCrazy8s(state, botPlayerId, level);

    case 'bingo':
      return { type: 'DRAW' };

    case 'lucky9':
      return chooseLucky9(state, botPlayerId, level);

    case 'trivia': {
      const q = state.questions?.[state.roundIndex];
      if (!q) return null;
      const smart = level === 'hard' ? 0.85 : level === 'normal' ? 0.6 : 0.3;
      const choice = Math.random() < smart ? q.ans : Math.floor(Math.random() * q.choices.length);
      return { type: 'ANSWER', choice };
    }

    case 'emoji_quiz': {
      const r = state.rounds?.[state.roundIndex];
      if (!r) return null;
      const smart = level === 'hard' ? 0.85 : level === 'normal' ? 0.6 : 0.3;
      const correctIdx = r.choices.indexOf(r.answer);
      const choice = Math.random() < smart && correctIdx >= 0 ? correctIdx : Math.floor(Math.random() * r.choices.length);
      return { type: 'ANSWER', choice };
    }

    case 'dots_boxes':
      return chooseDotsBoxes(state, level);

    case 'sos':
      return chooseSos(state, level);

    case 'reversi':
      return chooseReversi(state, level);

    case 'pinoy_henyo':
      return { type: 'CLUE', label: ['OO', 'HINDI', 'PWEDE'][Math.floor(Math.random() * 3)] };

    case 'color_game':
      return { type: 'ROLL_COLORS' };

    case 'reaction_duel':
      return state.signal === 'go' ? { type: 'TAP' } : null;

    case 'tongits': {
      const hand = state.hands?.[botPlayerId] || [];
      if (state.turnPhase === 'draw') return { type: 'DRAW_DECK' };
      if (!hand.length) return { type: 'CALL_DRAW' };
      const highest = hand.slice().sort((a, b) => b.rank - a.rank)[0];
      return { type: 'DISCARD', cardId: highest.id };
    }

    case 'battleship':
      return chooseBattleship(state, botPlayerId);

    case 'hangman':
      return chooseHangman(state);

    case 'memory':
      return chooseMemory(state);

    default:
      return null;
  }
}

/* ==================== TIC-TAC-TOE ==================== */
const TTT_LINES = [
  [0, 1, 2], [3, 4, 5], [6, 7, 8],
  [0, 3, 6], [1, 4, 7], [2, 5, 8],
  [0, 4, 8], [2, 4, 6],
];

function tttWinner(b) {
  for (const [a, c, d] of TTT_LINES) {
    if (b[a] && b[a] === b[c] && b[c] === b[d]) return b[a];
  }
  return null;
}

function tttMinimax(b, isMax, me, opp, depth) {
  const w = tttWinner(b);
  if (w === me) return 10 - depth;
  if (w === opp) return depth - 10;
  if (b.every((v) => v !== null)) return 0;

  let best = isMax ? -Infinity : Infinity;
  for (let i = 0; i < 9; i++) {
    if (b[i] !== null) continue;
    b[i] = isMax ? me : opp;
    const score = tttMinimax(b, !isMax, me, opp, depth + 1);
    b[i] = null;
    best = isMax ? Math.max(best, score) : Math.min(best, score);
  }
  return best;
}

function chooseTicTacToe(state, level) {
  const me = state.players[state.turnIndex].mark;
  const opp = me === 'X' ? 'O' : 'X';
  const empty = state.board.map((v, i) => (v === null ? i : -1)).filter((i) => i !== -1);
  if (empty.length === 0) return null;

  if (level === 'easy') return { type: 'PLACE', index: pickRandom(empty) };

  if (level === 'normal') {
    for (const idx of empty) {
      const copy = state.board.slice();
      copy[idx] = me;
      if (tttWinner(copy) === me) return { type: 'PLACE', index: idx };
    }
    for (const idx of empty) {
      const copy = state.board.slice();
      copy[idx] = opp;
      if (tttWinner(copy) === opp) return { type: 'PLACE', index: idx };
    }
    if (state.board[4] === null) return { type: 'PLACE', index: 4 };
    return { type: 'PLACE', index: pickRandom(empty) };
  }

  // Hard: unbeatable minimax
  let bestScore = -Infinity;
  let bestMoves = [];
  for (const idx of empty) {
    const copy = state.board.slice();
    copy[idx] = me;
    const score = tttMinimax(copy, false, me, opp, 1);
    if (score > bestScore) {
      bestScore = score;
      bestMoves = [idx];
    } else if (score === bestScore) {
      bestMoves.push(idx);
    }
  }
  return { type: 'PLACE', index: pickRandom(bestMoves) };
}

/* ==================== DAMA / CHECKERS ==================== */
function evalDama(state, myColor) {
  let score = 0;
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const p = state.board[r][c];
      if (!p) continue;
      const val = p.king ? 3.5 : 1 + (p.color === 'r' ? (7 - r) * 0.08 : r * 0.08);
      score += p.color === myColor ? val : -val;
    }
  }
  return score;
}

function damaMinimax(state, depth, alpha, beta, myColor) {
  if (depth === 0 || state.status !== 'playing') {
    if (state.status === 'finished') {
      return state.winnerColor === myColor ? 1000 + depth : -1000 - depth;
    }
    return evalDama(state, myColor);
  }

  const activePlayer = state.players.find((p) => p.color === state.turn);
  const moves = dama.getAllLegalMoves(state, state.turn);
  if (moves.length === 0) return state.turn === myColor ? -900 : 900;

  const isMax = state.turn === myColor;
  let best = isMax ? -Infinity : Infinity;
  for (const m of moves) {
    const res = dama.applyAction(state, activePlayer.id, { type: 'MOVE', from: m.from, to: m.to });
    if (!res.ok) continue;
    const val = damaMinimax(res.state, depth - 1, alpha, beta, myColor);
    if (isMax) {
      best = Math.max(best, val);
      alpha = Math.max(alpha, val);
    } else {
      best = Math.min(best, val);
      beta = Math.min(beta, val);
    }
    if (beta <= alpha) break;
  }
  return best;
}

function chooseDama(state, level) {
  const moves = dama.getAllLegalMoves(state, state.turn);
  if (moves.length === 0) return null;
  if (level === 'easy') {
    const m = pickRandom(moves);
    return { type: 'MOVE', from: m.from, to: m.to };
  }

  const myColor = state.turn;
  const depth = level === 'hard' ? 3 : 1;
  let bestScore = -Infinity;
  let bestMoves = [];
  const activePlayer = state.players.find((p) => p.color === myColor);

  for (const m of moves) {
    const res = dama.applyAction(state, activePlayer.id, { type: 'MOVE', from: m.from, to: m.to });
    if (!res.ok) continue;
    const score = damaMinimax(res.state, depth - 1, -Infinity, Infinity, myColor) + Math.random() * 0.05;
    if (score > bestScore) {
      bestScore = score;
      bestMoves = [m];
    } else if (score === bestScore) {
      bestMoves.push(m);
    }
  }
  const pick = bestMoves.length ? pickRandom(bestMoves) : pickRandom(moves);
  return { type: 'MOVE', from: pick.from, to: pick.to };
}

/* ==================== CHESS ==================== */
const PIECE_VAL = { p: 1, n: 3, b: 3.15, r: 5, q: 9, k: 0 };

function evalChess(state, myColor) {
  if (state.status === 'finished') {
    if (state.resultReason === 'stalemate') return 0;
    return state.winnerColor === myColor ? 10000 : -10000;
  }
  let score = 0;
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const p = state.board[r][c];
      if (!p) continue;
      const centerBonus = (3.5 - Math.abs(3.5 - r)) * 0.04 + (3.5 - Math.abs(3.5 - c)) * 0.04;
      const v = (PIECE_VAL[p[1]] || 0) + (p[1] === 'k' ? 0 : centerBonus);
      score += p[0] === myColor ? v : -v;
    }
  }
  if (state.inCheck) score += state.turn === myColor ? -0.4 : 0.4;
  return score;
}

function chessMinimax(state, depth, alpha, beta, myColor) {
  if (depth === 0 || state.status !== 'playing') {
    return evalChess(state, myColor);
  }
  const actor = state.players.find((p) => p.color === state.turn);
  const moves = chess.getAllLegalMoves(state, state.turn);
  if (moves.length === 0) return evalChess(state, myColor);

  // Order captures first for better alpha-beta pruning
  moves.sort((a, b) => (b.isCapture ? 1 : 0) - (a.isCapture ? 1 : 0));

  const isMax = state.turn === myColor;
  let best = isMax ? -Infinity : Infinity;
  for (const m of moves) {
    const res = chess.applyAction(state, actor.id, { type: 'MOVE', from: m.from, to: m.to, promotion: 'q' });
    if (!res.ok) continue;
    const val = chessMinimax(res.state, depth - 1, alpha, beta, myColor);
    if (isMax) {
      best = Math.max(best, val);
      alpha = Math.max(alpha, val);
    } else {
      best = Math.min(best, val);
      beta = Math.min(beta, val);
    }
    if (beta <= alpha) break;
  }
  return best;
}

function chooseChess(state, level) {
  const moves = chess.getAllLegalMoves(state, state.turn);
  if (moves.length === 0) return null;
  if (level === 'easy') {
    const m = pickRandom(moves);
    return { type: 'MOVE', from: m.from, to: m.to, promotion: 'q' };
  }

  const myColor = state.turn;
  const actor = state.players.find((p) => p.color === myColor);
  const depth = level === 'hard' ? 2 : 1;
  let bestScore = -Infinity;
  let bestMove = moves[0];

  for (const m of moves) {
    const res = chess.applyAction(state, actor.id, { type: 'MOVE', from: m.from, to: m.to, promotion: 'q' });
    if (!res.ok) continue;
    const score = chessMinimax(res.state, depth - 1, -Infinity, Infinity, myColor) + Math.random() * 0.06;
    if (score > bestScore) {
      bestScore = score;
      bestMove = m;
    }
  }
  return { type: 'MOVE', from: bestMove.from, to: bestMove.to, promotion: 'q' };
}

/* ==================== PUSOY DOS ==================== */
function findPusoyCandidates(hand, mustCardId, tableCombo) {
  const candidates = [];
  const needCard = mustCardId ? (c) => c.id === mustCardId : null;
  const valid = (cards) => {
    if (needCard && !cards.some(needCard)) return false;
    const combo = pusoy.evaluateCombo(cards);
    return combo && pusoy.canBeat(combo, tableCombo) ? combo : null;
  };

  // Group by rank for pairs/triples
  const byRank = new Map();
  for (const c of hand) {
    if (!byRank.has(c.rank)) byRank.set(c.rank, []);
    byRank.get(c.rank).push(c);
  }

  if (!tableCombo || tableCombo.count === 1) {
    for (const c of hand) {
      const combo = valid([c]);
      if (combo) candidates.push({ cardIds: [c.id], combo });
    }
  }
  if (!tableCombo || tableCombo.count === 2) {
    for (const grp of byRank.values()) {
      if (grp.length >= 2) {
        const pair = grp.slice(0, 2);
        const combo = valid(pair);
        if (combo) candidates.push({ cardIds: pair.map((c) => c.id), combo });
      }
    }
  }
  if (!tableCombo || tableCombo.count === 3) {
    for (const grp of byRank.values()) {
      if (grp.length >= 3) {
        const triple = grp.slice(0, 3);
        const combo = valid(triple);
        if (combo) candidates.push({ cardIds: triple.map((c) => c.id), combo });
      }
    }
  }
  // Check quick 5-card flushes & full houses
  if (!tableCombo || tableCombo.count === 5) {
    const bySuit = new Map();
    for (const c of hand) {
      if (!bySuit.has(c.suit)) bySuit.set(c.suit, []);
      bySuit.get(c.suit).push(c);
    }
    for (const grp of bySuit.values()) {
      if (grp.length >= 5) {
        const flush = grp.slice(0, 5);
        const combo = valid(flush);
        if (combo) candidates.push({ cardIds: flush.map((c) => c.id), combo });
      }
    }
    const triples = [...byRank.values()].filter((g) => g.length >= 3);
    const pairs = [...byRank.values()].filter((g) => g.length >= 2);
    for (const t of triples) {
      for (const p of pairs) {
        if (p[0].rank === t[0].rank) continue;
        const fh = [...t.slice(0, 3), ...p.slice(0, 2)];
        const combo = valid(fh);
        if (combo) candidates.push({ cardIds: fh.map((c) => c.id), combo });
      }
    }
  }

  return candidates;
}

function choosePusoyDos(state, botPlayerId, level) {
  const hand = state.hands?.[botPlayerId] || [];
  const mustCard = !state.firstPlayDone ? state.mustIncludeCardId : null;
  const candidates = findPusoyCandidates(hand, mustCard, state.tableCombo);

  if (candidates.length === 0) {
    return state.tableCombo ? { type: 'PASS' } : null;
  }

  if (level === 'easy') {
    const pick = pickRandom(candidates);
    return { type: 'PLAY', cardIds: pick.cardIds };
  }

  if (level === 'hard' && !state.tableCombo) {
    // Shed largest combo first (5-card > triple > pair > single) using lowest tiebreak
    candidates.sort((a, b) => b.combo.count - a.combo.count || a.combo.tiebreak - b.combo.tiebreak);
    return { type: 'PLAY', cardIds: candidates[0].cardIds };
  }

  // Normal & Hard response: play lowest winning combo (avoid burning 2♠ early if possible)
  candidates.sort((a, b) => a.combo.tiebreak - b.combo.tiebreak);
  return { type: 'PLAY', cardIds: candidates[0].cardIds };
}

/* ==================== LUDO ==================== */
function chooseLudo(state, level) {
  if (state.phase === 'roll') {
    return { type: 'ROLL_DICE' };
  }
  const actor = state.players[state.currentTurnIndex];
  const valid = state.validTokenIndices || [];
  if (valid.length === 0) return null;
  if (level === 'easy' || valid.length === 1) {
    return { type: 'MOVE_TOKEN', tokenIndex: level === 'easy' ? pickRandom(valid) : valid[0] };
  }

  let bestIdx = valid[0];
  let bestScore = -Infinity;

  for (const idx of valid) {
    const from = actor.tokens[idx];
    const to = from === -1 ? 0 : from + state.dice;
    let score = to * 0.5;

    if (from === -1) score += 20; // Launch onto board
    if (to === ludo.FINISH_STEP) score += 50; // Finish!
    if (to > 50 && to < ludo.FINISH_STEP) score += 18; // Safe home stretch

    const abs = ludo.toAbsIndex(actor.start, to);
    if (abs !== null) {
      if (ludo.SAFE_ABS_SQUARES.has(abs)) score += level === 'hard' ? 14 : 8;
      else {
        // Check capture opportunity
        for (const opp of state.players) {
          if (opp.id === actor.id) continue;
          if (opp.tokens.some((op) => ludo.toAbsIndex(opp.start, op) === abs)) {
            score += 35;
          }
        }
      }
    }

    if (level === 'hard') {
      // Avoid leaving a token near an enemy behind it
      const fromAbs = ludo.toAbsIndex(actor.start, from);
      if (fromAbs !== null && !ludo.SAFE_ABS_SQUARES.has(fromAbs)) {
        for (const opp of state.players) {
          if (opp.id === actor.id) continue;
          for (const op of opp.tokens) {
            const oAbs = ludo.toAbsIndex(opp.start, op);
            if (oAbs === null) continue;
            const dist = (fromAbs - oAbs + 52) % 52;
            if (dist >= 1 && dist <= 6) score += 12; // escape danger!
          }
        }
      }
    }

    if (score > bestScore) {
      bestScore = score;
      bestIdx = idx;
    }
  }

  return { type: 'MOVE_TOKEN', tokenIndex: bestIdx };
}

/* ==================== CONNECT 4 ==================== */
function evalConnect4(board, myDisc, oppDisc) {
  let score = 0;
  // Prefer center column
  for (let r = 0; r < connect4.ROWS; r++) {
    if (board[r][3] === myDisc) score += 3;
    else if (board[r][3] === oppDisc) score -= 3;
  }
  const scoreWindow = (w) => {
    const m = w.filter((x) => x === myDisc).length;
    const o = w.filter((x) => x === oppDisc).length;
    const e = w.filter((x) => x === null).length;
    if (m === 4) return 1000;
    if (o === 4) return -1000;
    if (m === 3 && e === 1) return 10;
    if (m === 2 && e === 2) return 3;
    if (o === 3 && e === 1) return -12;
    return 0;
  };
  for (let r = 0; r < connect4.ROWS; r++) {
    for (let c = 0; c <= connect4.COLS - 4; c++) {
      score += scoreWindow([board[r][c], board[r][c + 1], board[r][c + 2], board[r][c + 3]]);
    }
  }
  for (let c = 0; c < connect4.COLS; c++) {
    for (let r = 0; r <= connect4.ROWS - 4; r++) {
      score += scoreWindow([board[r][c], board[r + 1][c], board[r + 2][c], board[r + 3][c]]);
    }
  }
  for (let r = 0; r <= connect4.ROWS - 4; r++) {
    for (let c = 0; c <= connect4.COLS - 4; c++) {
      score += scoreWindow([board[r][c], board[r + 1][c + 1], board[r + 2][c + 2], board[r + 3][c + 3]]);
      score += scoreWindow([board[r + 3][c], board[r + 2][c + 1], board[r + 1][c + 2], board[r][c + 3]]);
    }
  }
  return score;
}

function c4Minimax(board, depth, alpha, beta, isMax, myDisc, oppDisc) {
  if (connect4.checkWin(board, myDisc)) return 10000 + depth;
  if (connect4.checkWin(board, oppDisc)) return -10000 - depth;
  const cols = connect4.getValidColumns(board);
  if (depth === 0 || cols.length === 0) return evalConnect4(board, myDisc, oppDisc);

  cols.sort((a, b) => Math.abs(a - 3) - Math.abs(b - 3));
  let best = isMax ? -Infinity : Infinity;
  for (const col of cols) {
    const r = connect4.findDropRow(board, col);
    board[r][col] = isMax ? myDisc : oppDisc;
    const val = c4Minimax(board, depth - 1, alpha, beta, !isMax, myDisc, oppDisc);
    board[r][col] = null;
    if (isMax) {
      best = Math.max(best, val);
      alpha = Math.max(alpha, val);
    } else {
      best = Math.min(best, val);
      beta = Math.min(beta, val);
    }
    if (beta <= alpha) break;
  }
  return best;
}

function chooseConnect4(state, level) {
  const cols = connect4.getValidColumns(state.board);
  if (cols.length === 0) return null;
  if (level === 'easy') return { type: 'DROP', col: pickRandom(cols) };

  const myDisc = state.players[state.turnIndex].disc;
  const oppDisc = myDisc === 'R' ? 'Y' : 'R';
  const depth = level === 'hard' ? 4 : 2;
  const board = state.board.map((row) => row.slice());

  let bestScore = -Infinity;
  let bestCols = [];
  for (const col of cols) {
    const r = connect4.findDropRow(board, col);
    board[r][col] = myDisc;
    const val = c4Minimax(board, depth - 1, -Infinity, Infinity, false, myDisc, oppDisc);
    board[r][col] = null;
    if (val > bestScore) {
      bestScore = val;
      bestCols = [col];
    } else if (val === bestScore) {
      bestCols.push(col);
    }
  }
  return { type: 'DROP', col: pickRandom(bestCols) };
}

/* ==================== SUNGKA ==================== */
function chooseSungka(state, level) {
  const legal = sungka.getLegalPits(state, state.turnIndex);
  if (legal.length === 0) return null;
  if (level === 'easy') return { type: 'SOW', pit: pickRandom(legal) };

  const actor = state.players[state.turnIndex];
  const oppHead = actor.side === 0 ? sungka.P1_HEAD : sungka.P0_HEAD;
  let bestPit = legal[0];
  let bestScore = -Infinity;

  for (const pit of legal) {
    const res = sungka.applyAction(state, actor.id, { type: 'SOW', pit });
    if (!res.ok) continue;
    let score = (res.state.slots[actor.head] - state.slots[actor.head]) * 4;
    score -= (res.state.slots[oppHead] - state.slots[oppHead]) * 2;
    if (res.state.turnIndex === state.turnIndex && res.state.status === 'playing') {
      score += level === 'hard' ? 12 : 6; // extra turn bonus!
    }
    if (res.state.status === 'finished' && res.state.winnerId === actor.id) score += 200;
    score += Math.random() * 0.2;
    if (score > bestScore) {
      bestScore = score;
      bestPit = pit;
    }
  }
  return { type: 'SOW', pit: bestPit };
}

/* ==================== CRAZY 8s ==================== */
function chooseCrazy8s(state, botPlayerId, level) {
  const hand = state.hands?.[botPlayerId] || [];
  const top = state.discard[state.discard.length - 1];
  const playable = hand.filter((c) => crazy8s.canPlayCard(c, top, state.activeColor));
  if (playable.length === 0) return { type: 'DRAW' };

  const colorCounts = { red: 0, blue: 0, green: 0, yellow: 0 };
  hand.forEach((c) => {
    if (colorCounts[c.color] !== undefined) colorCounts[c.color] += 1;
  });
  const bestColor = Object.entries(colorCounts).sort((a, b) => b[1] - a[1])[0][0];

  if (level === 'easy') {
    const c = pickRandom(playable);
    return { type: 'PLAY', cardId: c.id, chosenColor: bestColor };
  }

  // Prefer action cards & non-wild matches; save Wild 8 for when needed on Hard
  const sorted = playable.slice().sort((a, b) => {
    const rank = (c) => {
      if (c.color === 'wild') return level === 'hard' ? -10 : 1;
      if (c.value === '+2') return 9;
      if (c.value === 'SKIP' || c.value === 'REV') return 7;
      return 3;
    };
    return rank(b) - rank(a);
  });
  const chosen = sorted[0];
  return { type: 'PLAY', cardId: chosen.id, chosenColor: bestColor };
}

/* ==================== BATTLESHIP / HANGMAN / MEMORY ==================== */
function chooseBattleship(state, botPlayerId) {
  const shots = state.shots?.[botPlayerId] || {};
  const open = [];
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      if (!shots[`${r},${c}`]) open.push({ r, c });
    }
  }
  if (!open.length) return null;
  const pick = pickRandom(open);
  return { type: 'FIRE', r: pick.r, c: pick.c };
}

function chooseHangman(state) {
  const guessed = new Set(state.guessed || []);
  const common = 'AEIOULNRSTBCDGHKMPY'.split('').filter((ch) => !guessed.has(ch));
  const fallback = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('').filter((ch) => !guessed.has(ch));
  const pool = common.length ? common : fallback;
  return pool.length ? { type: 'GUESS', letter: pickRandom(pool) } : null;
}

function chooseMemory(state) {
  const avail = (state.deck || [])
    .filter((c) => !c.matched && !(state.flipped || []).includes(c.idx))
    .map((c) => c.idx);
  return avail.length ? { type: 'FLIP', index: pickRandom(avail) } : null;
}

function chooseLucky9(state, botPlayerId, level) {
  const hand = state.hands?.[botPlayerId] || [];
  const sc = lucky9.scoreHand(hand);
  if (hand.length >= 3) return { type: 'STAND' };
  const threshold = level === 'easy' ? 4 : 5;
  return sc <= threshold ? { type: 'HIT' } : { type: 'STAND' };
}

function chooseDotsBoxes(state, level) {
  const edges = dotsBoxes.getAvailableEdges(state);
  if (!edges.length) return null;
  if (level !== 'easy') {
    for (const e of edges) {
      const res = dotsBoxes.applyAction(state, state.players[state.turnIndex].id, { type: 'DRAW_EDGE', ...e });
      if (res.ok && res.state.lastClaimed?.length > 0) return { type: 'DRAW_EDGE', ...e };
    }
  }
  const pick = pickRandom(edges);
  return { type: 'DRAW_EDGE', ...pick };
}

function chooseSos(state, level) {
  const empties = [];
  for (let r = 0; r < sos.SOS_SIZE; r++) {
    for (let c = 0; c < sos.SOS_SIZE; c++) {
      if (!state.board[r][c]) empties.push([r, c]);
    }
  }
  if (!empties.length) return null;
  const actorId = state.players[state.turnIndex].id;
  if (level !== 'easy') {
    for (const [r, c] of empties) {
      for (const letter of ['S', 'O']) {
        const res = sos.applyAction(state, actorId, { type: 'PLACE_SOS', r, c, letter });
        if (res.ok && res.state.lastLines?.length > 0) {
          return { type: 'PLACE_SOS', r, c, letter };
        }
      }
    }
  }
  const [r, c] = pickRandom(empties);
  return { type: 'PLACE_SOS', r, c, letter: Math.random() < 0.5 ? 'S' : 'O' };
}

function chooseReversi(state, level) {
  const actor = state.players[state.turnIndex];
  const moves = reversi.getLegalMoves(state.board, actor.disc);
  if (!moves.length) return null;
  if (level === 'easy') {
    const m = pickRandom(moves);
    return { type: 'PLACE_REV', r: m.r, c: m.c };
  }
  const scored = moves.map((m) => {
    const isCorner = (m.r === 0 || m.r === 7) && (m.c === 0 || m.c === 7);
    const isEdge = m.r === 0 || m.r === 7 || m.c === 0 || m.c === 7;
    return { m, s: m.flips.length + (level === 'hard' && isCorner ? 10 : isEdge ? 2 : 0) };
  }).sort((a, b) => b.s - a.s);
  return { type: 'PLACE_REV', r: scored[0].m.r, c: scored[0].m.c };
}
