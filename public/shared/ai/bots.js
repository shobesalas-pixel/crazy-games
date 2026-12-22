/**
 * AI Bot Engine (Easy / Normal / Hard) for all 6 playable Crazy Games!
 * Returns a single valid game action object for the active bot player.
 */

import * as chess from '../games/chess.js';
import * as dama from '../games/dama.js';
import * as pusoy from '../games/pusoy_dos.js';
import * as ludo from '../games/ludo.js';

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
