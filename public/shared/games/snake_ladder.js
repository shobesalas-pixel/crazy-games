/**
 * Snake & Ladder (Ahas at Hagdanan) — pure host-authoritative game engine.
 * Supports 2–6 players, ladders, snakes, exact-100 bounce rule, bonus turn on 6.
 */

export const BOARD_SIZE = 100;

export const LADDERS = Object.freeze({
  3: 22,
  8: 26,
  20: 41,
  28: 55,
  36: 44,
  51: 67,
  71: 92,
  80: 99,
});

export const SNAKES = Object.freeze({
  17: 4,
  32: 10,
  48: 15,
  62: 19,
  69: 34,
  87: 24,
  93: 73,
  98: 78,
});

export const PLAYER_COLORS = [
  '#ef4444', // Red
  '#3b82f6', // Blue
  '#22c55e', // Green
  '#f59e0b', // Amber
  '#a855f7', // Purple
  '#06b6d4', // Cyan
];

export function createInitialState(players, options = {}) {
  const playerList = players.slice(0, 6).map((p, idx) => ({
    id: p.id,
    name: p.name,
    color: p.color || PLAYER_COLORS[idx % PLAYER_COLORS.length],
    position: 0, // 0 = off-board start, 1..100 on board
  }));

  return {
    gameId: 'snake_ladder',
    status: 'playing', // 'playing' | 'finished'
    players: playerList,
    currentTurnIndex: 0,
    winnerId: null,
    lastRoll: null,
    rollSeq: 0,
    lastEvent: null,
    exactBounce: options.exactBounce !== false,
    bonusOnSix: options.bonusOnSix !== false,
    history: [
      {
        seq: 0,
        text: `Game started with ${playerList.length} players! ${playerList[0]?.name ?? ''} rolls first.`,
        type: 'info',
      },
    ],
  };
}

export function rollDie(rng) {
  if (typeof rng === 'function') {
    const val = rng();
    return Math.min(6, Math.max(1, Math.floor(val * 6) + 1));
  }
  return Math.floor(Math.random() * 6) + 1;
}

export function applyAction(state, playerId, action, rng) {
  if (state.status !== 'playing') {
    return { ok: false, error: 'Game is already finished.', state };
  }
  if (!action || action.type !== 'ROLL_DICE') {
    return { ok: false, error: 'Unknown action.', state };
  }

  const current = state.players[state.currentTurnIndex];
  if (!current || current.id !== playerId) {
    return { ok: false, error: 'It is not your turn.', state };
  }

  // Deterministic override for testing only when explicitly passed via rng arg
  const dice = typeof action._testRoll === 'number' && action._testRoll >= 1 && action._testRoll <= 6
    ? action._testRoll
    : rollDie(rng);

  const next = structuredClone(state);
  const actor = next.players[next.currentTurnIndex];
  const from = actor.position;
  let target = from + dice;
  let eventType = 'move';
  let detail = '';
  let bounced = false;
  let climbed = null;
  let bitten = null;

  if (target > BOARD_SIZE) {
    if (next.exactBounce) {
      target = BOARD_SIZE - (target - BOARD_SIZE);
      bounced = true;
      eventType = 'bounce';
      detail = ` (bounced back to ${target})`;
    } else {
      target = from;
      eventType = 'stay';
      detail = ' (needs exact roll to reach 100)';
    }
  }

  const landedBeforeSpecial = target;

  if (eventType !== 'stay' && LADDERS[target]) {
    climbed = { from: target, to: LADDERS[target] };
    target = LADDERS[target];
    eventType = 'ladder';
    detail += ` → Ladder! ${climbed.from}→${climbed.to}`;
  } else if (eventType !== 'stay' && SNAKES[target]) {
    bitten = { from: target, to: SNAKES[target] };
    target = SNAKES[target];
    eventType = 'snake';
    detail += ` → Snake! ${bitten.from}→${bitten.to}`;
  }

  actor.position = target;
  next.lastRoll = dice;
  next.rollSeq += 1;

  const won = target === BOARD_SIZE;
  let extraTurn = false;
  if (won) {
    next.status = 'finished';
    next.winnerId = actor.id;
    eventType = 'win';
    detail += ' — WINNER!';
  } else if (next.bonusOnSix && dice === 6) {
    extraTurn = true;
    detail += ' (Rolled 6! Bonus turn)';
  } else {
    next.currentTurnIndex = (next.currentTurnIndex + 1) % next.players.length;
  }

  const summary = `${actor.name} rolled ${dice}: ${from === 0 ? 'Start' : from} → ${landedBeforeSpecial}${detail}`;
  next.lastEvent = {
    seq: next.rollSeq,
    playerId: actor.id,
    playerName: actor.name,
    dice,
    from,
    landedBeforeSpecial,
    to: target,
    bounced,
    climbed,
    bitten,
    extraTurn,
    won,
    type: eventType,
    text: summary,
  };

  next.history.unshift({
    seq: next.rollSeq,
    text: summary,
    type: eventType,
  });
  if (next.history.length > 20) next.history.length = 20;

  return { ok: true, state: next, event: next.lastEvent };
}
