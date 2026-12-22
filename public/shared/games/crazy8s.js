/**
 * Crazy 8s (Uno-style Card Game) — pure 2–4 player engine with host-private hands.
 * Features:
 * - 4 colors (Red, Blue, Green, Yellow)
 * - Values 1..9, Skip (⊘), Reverse (⇄), +2 (Draw 2), Wild 8 (change color anytime!)
 * - Automatic discard reshuffle when deck runs empty
 * - Server-side private hand filtering via `sanitizeStateForPlayer(state, playerId)`
 */

export const C8_COLORS = ['red', 'blue', 'green', 'yellow'];
export const COLOR_HEX = {
  red: '#ef4444',
  blue: '#3b82f6',
  green: '#22c55e',
  yellow: '#eab308',
  wild: '#a855f7',
};

export function createDeck() {
  const deck = [];
  let seq = 1;
  for (const color of C8_COLORS) {
    for (const val of ['1', '2', '3', '4', '5', '6', '7', '9', 'SKIP', 'REV', '+2']) {
      const copies = val === 'SKIP' || val === 'REV' || val === '+2' ? 2 : 1;
      for (let i = 0; i < copies; i++) {
        deck.push({ id: `c${seq++}`, color, value: val });
      }
    }
  }
  for (let i = 0; i < 6; i++) {
    deck.push({ id: `c${seq++}`, color: 'wild', value: '8' });
  }
  return deck;
}

function shuffle(arr, rng = Math.random) {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export function canPlayCard(card, topCard, activeColor) {
  if (!card) return false;
  if (card.color === 'wild' || card.value === '8') return true;
  if (card.color === activeColor) return true;
  if (topCard && card.value === topCard.value) return true;
  return false;
}

export function createInitialState(players, options = {}) {
  const rng = options.rng || Math.random;
  const active = players.slice(0, 4);
  const deck = shuffle(createDeck(), rng);
  const hands = {};
  active.forEach((p) => {
    hands[p.id] = deck.splice(0, 7);
  });

  // Flip first non-wild starter card
  let firstIdx = deck.findIndex((c) => c.color !== 'wild');
  if (firstIdx === -1) firstIdx = 0;
  const starter = deck.splice(firstIdx, 1)[0];

  return {
    gameId: 'crazy8s',
    status: 'playing',
    players: active.map((p, idx) => ({
      id: p.id,
      name: p.name,
      color: p.color,
      seat: idx,
      cardCount: hands[p.id].length,
      isBot: Boolean(p.isBot),
      botLevel: p.botLevel || null,
    })),
    hands, // PRIVATE
    deck,  // PRIVATE
    discard: [starter],
    activeColor: starter.color === 'wild' ? 'red' : starter.color,
    direction: 1, // 1 or -1
    currentTurnIndex: 0,
    pendingDrawCount: 0,
    stackPlusTwo: Boolean(options.stackPlusTwo),
    winnerId: null,
    moveSeq: 0,
    history: [{ seq: 0, type: 'info', text: `Crazy 8s started! First card: ${starter.color.toUpperCase()} ${starter.value}.` }],
  };
}

export function sanitizeStateForPlayer(state, viewerPlayerId) {
  if (!state) return state;
  const pub = structuredClone(state);
  pub.myHand = state.hands?.[viewerPlayerId] || [];
  pub.deckCount = state.deck?.length || 0;
  delete pub.hands;
  delete pub.deck;
  if (state.status === 'finished') {
    pub.revealedHands = state.hands;
  }
  return pub;
}

function drawFromDeck(next, playerId, count) {
  const hand = next.hands[playerId];
  let drawn = 0;
  for (let i = 0; i < count; i++) {
    if (next.deck.length === 0) {
      if (next.discard.length <= 1) break;
      const top = next.discard.pop();
      next.deck = shuffle(next.discard);
      next.discard = [top];
    }
    const card = next.deck.pop();
    if (card) {
      hand.push(card);
      drawn += 1;
    }
  }
  const p = next.players.find((pl) => pl.id === playerId);
  if (p) p.cardCount = hand.length;
  return drawn;
}

function advance(next, steps = 1) {
  const n = next.players.length;
  next.currentTurnIndex = (next.currentTurnIndex + next.direction * steps + n * 4) % n;
}

export function applyAction(state, playerId, action) {
  if (state.status !== 'playing') {
    return { ok: false, error: 'Game is already finished.', state };
  }
  const actor = state.players[state.currentTurnIndex];
  if (!actor || actor.id !== playerId) {
    return { ok: false, error: 'It is not your turn.', state };
  }

  const next = structuredClone(state);
  const top = next.discard[next.discard.length - 1];

  if (action?.type === 'DRAW') {
    const drawN = next.pendingDrawCount > 0 ? next.pendingDrawCount : 1;
    next.pendingDrawCount = 0;
    const drawn = drawFromDeck(next, playerId, drawN);
    next.moveSeq += 1;
    const text = drawn > 0 ? `${actor.name} drew ${drawn} card(s).` : `${actor.name} passed (deck empty).`;
    next.history.unshift({ seq: next.moveSeq, type: 'draw', text });
    if (next.history.length > 18) next.history.length = 18;
    advance(next, 1);
    return { ok: true, state: next, event: { type: 'draw', text } };
  }

  if (action?.type === 'PLAY') {
    const hand = next.hands[playerId] || [];
    const idx = hand.findIndex((c) => c.id === action.cardId);
    if (idx === -1) return { ok: false, error: 'Card not in your hand.', state };
    const card = hand[idx];
    if (next.pendingDrawCount > 0 && card.value !== '+2') {
      return { ok: false, error: `Stack a +2 or draw ${next.pendingDrawCount} cards!`, state };
    }
    if (!canPlayCard(card, top, next.activeColor)) {
      return { ok: false, error: `Match color (${next.activeColor.toUpperCase()}) or value (${top.value}), or play Wild 8!`, state };
    }

    hand.splice(idx, 1);
    next.players[next.currentTurnIndex].cardCount = hand.length;
    next.discard.push(card);
    next.moveSeq += 1;

    if (card.color === 'wild') {
      const chosen = C8_COLORS.includes(action.chosenColor) ? action.chosenColor : 'red';
      next.activeColor = chosen;
    } else {
      next.activeColor = card.color;
    }

    let note = `${actor.name} played ${card.color === 'wild' ? `WILD 8 → ${next.activeColor.toUpperCase()}` : `${card.color.toUpperCase()} ${card.value}`}`;
    let steps = 1;

    if (hand.length === 0) {
      next.status = 'finished';
      next.winnerId = playerId;
      note += ' — WINNER! 🎉';
      next.history.unshift({ seq: next.moveSeq, type: 'win', text: note });
      if (next.history.length > 18) next.history.length = 18;
      return { ok: true, state: next, event: { type: 'win', text: note } };
    }

    if (card.value === 'SKIP') {
      steps = 2;
      note += ' (Next player skipped!)';
    } else if (card.value === 'REV') {
      if (next.players.length === 2) steps = 2;
      else next.direction *= -1;
      note += ' (Reversed!)';
    } else if (card.value === '+2') {
      if (next.stackPlusTwo) {
        next.pendingDrawCount += 2;
        note += ` (Stack! Next player plays +2 or draws ${next.pendingDrawCount}!)`;
      } else {
        const victimIdx = (next.currentTurnIndex + next.direction + next.players.length) % next.players.length;
        const victim = next.players[victimIdx];
        drawFromDeck(next, victim.id, 2);
        steps = 2;
        note += ` (${victim.name} draws 2 & skipped!)`;
      }
    }

    next.history.unshift({ seq: next.moveSeq, type: 'play', text: note });
    if (next.history.length > 18) next.history.length = 18;
    advance(next, steps);
    return { ok: true, state: next, event: { type: 'play', text: note } };
  }

  return { ok: false, error: 'Unknown action.', state };
}
