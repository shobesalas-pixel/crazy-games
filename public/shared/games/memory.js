/**
 * Memory Match (Pairs) — pure 2–4 player 4×4 emoji card matching game.
 */

const EMOJI_PAIRS = ['👑', '🔥', '🎲', '🃏', '🐍', '🐚', '🚀', '💎'];

function shuffle(arr, rng = Math.random) {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export function createInitialState(players, options = {}) {
  const rng = options.rng || Math.random;
  const active = players.slice(0, 4);
  const deck = shuffle([...EMOJI_PAIRS, ...EMOJI_PAIRS], rng).map((emoji, idx) => ({
    idx, emoji, matched: false, matchedBy: null,
  }));

  return {
    gameId: 'memory',
    status: 'playing',
    players: active.map((p, idx) => ({
      id: p.id, name: p.name, color: p.color, seat: idx, score: 0,
      isBot: Boolean(p.isBot), botLevel: p.botLevel || null,
    })),
    deck,
    flipped: [], // indices currently face-up (0, 1, or 2 briefly)
    lastMismatch: null, // [i, j] shown briefly until next flip
    turnIndex: 0,
    winnerId: null,
    isDraw: false,
    moveCount: 0,
    history: [{ seq: 0, type: 'info', text: 'Memory Match started! Find the most emoji pairs to win!' }],
  };
}

export function applyAction(state, playerId, action) {
  if (state.status !== 'playing') {
    return { ok: false, error: 'Game is already finished.', state };
  }
  if (!action || action.type !== 'FLIP') {
    return { ok: false, error: 'Unknown action.', state };
  }
  const actor = state.players[state.turnIndex];
  if (!actor || actor.id !== playerId) {
    return { ok: false, error: 'Wait for your turn.', state };
  }
  const idx = action.index;
  if (!Number.isInteger(idx) || idx < 0 || idx >= state.deck.length) {
    return { ok: false, error: 'Invalid card.', state };
  }
  if (state.deck[idx].matched || state.flipped.includes(idx)) {
    return { ok: false, error: 'Card already revealed.', state };
  }

  const next = structuredClone(state);
  next.lastMismatch = null;
  next.flipped.push(idx);
  next.moveCount += 1;

  if (next.flipped.length < 2) {
    return { ok: true, state: next, event: { type: 'flip', text: `${actor.name} flipped a card.` } };
  }

  const [a, b] = next.flipped;
  next.flipped = [];
  const cardA = next.deck[a];
  const cardB = next.deck[b];

  if (cardA.emoji === cardB.emoji) {
    cardA.matched = true; cardA.matchedBy = actor.id;
    cardB.matched = true; cardB.matchedBy = actor.id;
    next.players[next.turnIndex].score += 1;
    const note = `${actor.name} matched ${cardA.emoji}! (+1 & go again!)`;

    if (next.deck.every((c) => c.matched)) {
      next.status = 'finished';
      const sorted = next.players.slice().sort((x, y) => y.score - x.score);
      if (sorted.length > 1 && sorted[0].score === sorted[1].score) {
        next.isDraw = true;
      } else {
        next.winnerId = sorted[0].id;
      }
      next.history.unshift({ seq: next.moveCount, type: 'win', text: `${note} — Game Over!` });
      return { ok: true, state: next, event: { type: 'win', text: note } };
    }
    next.history.unshift({ seq: next.moveCount, type: 'capture', text: note });
    return { ok: true, state: next, event: { type: 'match', text: note } };
  }

  next.lastMismatch = [a, b];
  const note = `${actor.name} flipped ${cardA.emoji} & ${cardB.emoji} — no match.`;
  next.history.unshift({ seq: next.moveCount, type: 'move', text: note });
  if (next.history.length > 14) next.history.length = 14;
  next.turnIndex = (next.turnIndex + 1) % next.players.length;
  return { ok: true, state: next, event: { type: 'miss', text: note } };
}
