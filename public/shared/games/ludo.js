/**
 * Ludo (Classic 4-player cross board) — pure host-authoritative game engine.
 * Supports 2–4 players, 4 tokens each.
 *
 * Track coordinates:
 * - Each token has `pos`:
 *   - `-1`     : In home yard (needs roll of 6 to enter track at step 0)
 *   - `0..50`  : Main shared loop (52 squares; mapped to absolute index `(startOffset + pos) % 52`)
 *   - `51..55` : Private colored home stretch (5 squares)
 *   - `56`     : FINISHED (Home triangle!)
 * - Safe absolute squares (cannot be captured): `[0, 8, 13, 21, 26, 34, 39, 47]`
 * - Rolling 6 grants a bonus turn (up to entering/moving).
 * - Landing on a single opponent token on a non-safe main-loop square captures it & sends it back to `-1` (bonus roll!).
 * - Exact roll required to reach `56`.
 */

export const LUDO_COLORS = [
  { id: 'red', hex: '#ef4444', name: 'Red', start: 0 },
  { id: 'green', hex: '#22c55e', name: 'Green', start: 13 },
  { id: 'yellow', hex: '#eab308', name: 'Yellow', start: 26 },
  { id: 'blue', hex: '#3b82f6', name: 'Blue', start: 39 },
];

export const SAFE_ABS_SQUARES = new Set([0, 8, 13, 21, 26, 34, 39, 47]);
export const FINISH_STEP = 56;
export const MAIN_LOOP_LEN = 52;

export function toAbsIndex(startOffset, relPos) {
  if (relPos < 0 || relPos > 50) return null;
  return (startOffset + relPos) % MAIN_LOOP_LEN;
}

export function createInitialState(players) {
  const active = players.slice(0, 4).map((p, idx) => {
    const c = LUDO_COLORS[idx % LUDO_COLORS.length];
    return {
      id: p.id,
      name: p.name,
      colorId: c.id,
      color: c.hex,
      start: c.start,
      tokens: [-1, -1, -1, -1],
      isBot: Boolean(p.isBot),
      botLevel: p.botLevel || null,
    };
  });

  return {
    gameId: 'ludo',
    status: 'playing',
    players: active,
    currentTurnIndex: 0,
    phase: 'roll', // 'roll' | 'move'
    dice: null,
    rollSeq: 0,
    validTokenIndices: [],
    winnerId: null,
    history: [
      { seq: 0, type: 'info', text: `Ludo started! ${active[0]?.name} rolls first. Roll 6 to launch a token!` },
    ],
  };
}

export function getMovableTokenIndices(player, dice) {
  const indices = [];
  player.tokens.forEach((pos, idx) => {
    if (pos === -1) {
      if (dice === 6) indices.push(idx);
    } else if (pos < FINISH_STEP) {
      if (pos + dice <= FINISH_STEP) indices.push(idx);
    }
  });
  return indices;
}

export function applyAction(state, playerId, action, rng) {
  if (state.status !== 'playing') {
    return { ok: false, error: 'Game is already finished.', state };
  }

  const current = state.players[state.currentTurnIndex];
  if (!current || current.id !== playerId) {
    return { ok: false, error: 'It is not your turn.', state };
  }

  const next = structuredClone(state);
  const actor = next.players[next.currentTurnIndex];

  if (action?.type === 'ROLL_DICE') {
    if (next.phase !== 'roll') {
      return { ok: false, error: 'Select a token to move first.', state };
    }
    const dice =
      typeof action._testRoll === 'number' && action._testRoll >= 1 && action._testRoll <= 6
        ? action._testRoll
        : typeof rng === 'function'
        ? Math.min(6, Math.max(1, Math.floor(rng() * 6) + 1))
        : Math.floor(Math.random() * 6) + 1;

    next.dice = dice;
    next.rollSeq += 1;
    const movable = getMovableTokenIndices(actor, dice);

    if (movable.length === 0) {
      const text = `${actor.name} rolled ${dice} — no legal moves.`;
      next.history.unshift({ seq: next.rollSeq, type: 'pass', text });
      if (next.history.length > 20) next.history.length = 20;
      next.phase = 'roll';
      next.validTokenIndices = [];
      if (dice !== 6) {
        next.currentTurnIndex = (next.currentTurnIndex + 1) % next.players.length;
      }
      return { ok: true, state: next, event: { type: 'no_move', dice, text } };
    }

    next.phase = 'move';
    next.validTokenIndices = movable;
    const text = `${actor.name} rolled ${dice}! Pick a token (${movable.map((i) => i + 1).join(', ')}).`;
    next.history.unshift({ seq: next.rollSeq, type: 'roll', text });
    if (next.history.length > 20) next.history.length = 20;
    return { ok: true, state: next, event: { type: 'roll', dice, text } };
  }

  if (action?.type === 'MOVE_TOKEN') {
    if (next.phase !== 'move') {
      return { ok: false, error: 'Roll the dice first.', state };
    }
    const tokenIdx = action.tokenIndex;
    if (!next.validTokenIndices.includes(tokenIdx)) {
      return { ok: false, error: 'That token cannot move right now.', state };
    }

    const from = actor.tokens[tokenIdx];
    const to = from === -1 ? 0 : from + next.dice;
    actor.tokens[tokenIdx] = to;

    let capturedName = null;
    let reachedHome = to === FINISH_STEP;
    const abs = toAbsIndex(actor.start, to);

    if (abs !== null && !SAFE_ABS_SQUARES.has(abs)) {
      for (const opp of next.players) {
        if (opp.id === actor.id) continue;
        opp.tokens.forEach((opPos, oIdx) => {
          if (toAbsIndex(opp.start, opPos) === abs) {
            opp.tokens[oIdx] = -1;
            capturedName = opp.name;
          }
        });
      }
    }

    const won = actor.tokens.every((t) => t === FINISH_STEP);
    let summary =
      from === -1
        ? `${actor.name} launched Token ${tokenIdx + 1} onto the board!`
        : `${actor.name} moved Token ${tokenIdx + 1}: ${from}→${to}`;
    if (capturedName) summary += ` — Captured ${capturedName}!`;
    if (reachedHome) summary += ' — HOME! 🏁';

    const bonusTurn = next.dice === 6 || Boolean(capturedName) || reachedHome;
    if (won) {
      next.status = 'finished';
      next.winnerId = actor.id;
      summary += ' — WINNER! 🏆';
    } else if (!bonusTurn) {
      next.currentTurnIndex = (next.currentTurnIndex + 1) % next.players.length;
    } else {
      summary += ' (Bonus roll!)';
    }

    next.phase = 'roll';
    next.validTokenIndices = [];
    next.history.unshift({
      seq: next.rollSeq,
      type: won ? 'win' : capturedName ? 'capture' : reachedHome ? 'home' : 'move',
      text: summary,
    });
    if (next.history.length > 20) next.history.length = 20;

    return { ok: true, state: next, event: { type: won ? 'win' : 'move', text: summary } };
  }

  return { ok: false, error: 'Unknown action.', state };
}
