/**
 * Tong-its (Classic Pinoy Rummy — Streamlined 2–3 Player Edition) with private hands!
 * Rules: Draw from deck or discard pile, meld valid 3+ sets (same rank) or runs (same suit),
 * discard 1 card per turn. First to empty hand OR lowest deadwood when deck runs out (Draw/Showdown) wins!
 */

const SUITS = ['♣', '♦', '♥', '♠'];
const RANKS = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];

function cardPoints(rankIdx) {
  if (rankIdx === 0) return 1;
  if (rankIdx >= 9) return 10;
  return rankIdx + 1;
}

export function deadwoodPoints(cards = []) {
  return cards.reduce((s, c) => s + cardPoints(c.rank), 0);
}

export function isValidMeld(cards = []) {
  if (cards.length < 3) return false;
  // Set: all same rank
  if (cards.every((c) => c.rank === cards[0].rank)) return true;
  // Run: same suit, consecutive ranks
  if (cards.every((c) => c.suit === cards[0].suit)) {
    const sorted = cards.slice().sort((a, b) => a.rank - b.rank);
    for (let i = 1; i < sorted.length; i++) {
      if (sorted[i].rank !== sorted[i - 1].rank + 1) return false;
    }
    return true;
  }
  return false;
}

function createDeck() {
  const deck = [];
  let seq = 1;
  for (let s = 0; s < SUITS.length; s++) {
    for (let r = 0; r < RANKS.length; r++) {
      deck.push({
        id: `ti_${seq++}`,
        suit: s,
        suitChar: SUITS[s],
        rank: r,
        rankChar: RANKS[r],
        red: s === 1 || s === 2,
      });
    }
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

export function createInitialState(players, options = {}) {
  const rng = options.rng || Math.random;
  const active = players.slice(0, 3);
  const deck = shuffle(createDeck(), rng);
  const hands = {};
  const melds = {};
  active.forEach((p, idx) => {
    const count = idx === 0 ? 13 : 12;
    hands[p.id] = deck.splice(0, count).sort((a, b) => a.rank - b.rank || a.suit - b.suit);
    melds[p.id] = [];
  });
  const discard = [deck.pop()];

  return {
    gameId: 'tongits',
    status: 'playing',
    players: active.map((p, idx) => ({
      id: p.id, name: p.name, color: p.color, seat: idx,
      cardCount: hands[p.id].length,
      isBot: Boolean(p.isBot), botLevel: p.botLevel || null,
    })),
    hands, // PRIVATE
    deck,  // PRIVATE
    melds,
    discard,
    turnPhase: 'discard', // player 0 starts with 13 cards so discards first!
    currentTurnIndex: 0,
    winnerId: null,
    moveSeq: 0,
    history: [{ seq: 0, type: 'info', text: 'Tong-its dealt! Form 3+ sets/runs & discard lowest!' }],
  };
}

export function sanitizeStateForPlayer(state, viewerId) {
  if (!state) return state;
  const pub = structuredClone(state);
  pub.myHand = state.hands?.[viewerId] || [];
  pub.deckCount = state.deck?.length || 0;
  if (state.status === 'finished') pub.revealedHands = state.hands;
  delete pub.hands;
  delete pub.deck;
  return pub;
}

function finishByDeadwood(next, reason) {
  next.status = 'finished';
  const scored = next.players
    .map((p) => ({ p, pts: deadwoodPoints(next.hands[p.id]) }))
    .sort((a, b) => a.pts - b.pts);
  next.winnerId = scored[0].p.id;
  next.history.unshift({ seq: next.moveSeq, type: 'win', text: `🏆 ${reason}: ${scored[0].p.name} wins (${scored[0].pts} deadwood pts)!` });
}

export function applyAction(state, playerId, action) {
  if (state.status !== 'playing') return { ok: false, error: 'Game is already finished.', state };
  const actor = state.players[state.currentTurnIndex];
  if (!actor || actor.id !== playerId) return { ok: false, error: 'It is not your turn.', state };

  const next = structuredClone(state);
  const hand = next.hands[playerId];
  const p = next.players[next.currentTurnIndex];
  next.moveSeq += 1;

  if (action?.type === 'DRAW_DECK') {
    if (next.turnPhase !== 'draw') return { ok: false, error: 'You already drew — discard 1 card.', state };
    if (next.deck.length === 0) {
      finishByDeadwood(next, 'Deck Empty Showdown');
      return { ok: true, state: next, event: { type: 'win', text: 'Showdown!' } };
    }
    hand.push(next.deck.pop());
    hand.sort((a, b) => a.rank - b.rank || a.suit - b.suit);
    p.cardCount = hand.length;
    next.turnPhase = 'discard';
    next.history.unshift({ seq: next.moveSeq, type: 'move', text: `${p.name} drew from deck.` });
    return { ok: true, state: next, event: { type: 'card', text: 'Drew card' } };
  }

  if (action?.type === 'DRAW_DISCARD') {
    if (next.turnPhase !== 'draw') return { ok: false, error: 'Discard first.', state };
    if (!next.discard.length) return { ok: false, error: 'Discard pile is empty.', state };
    hand.push(next.discard.pop());
    hand.sort((a, b) => a.rank - b.rank || a.suit - b.suit);
    p.cardCount = hand.length;
    next.turnPhase = 'discard';
    next.history.unshift({ seq: next.moveSeq, type: 'move', text: `${p.name} picked top discard.` });
    return { ok: true, state: next, event: { type: 'card', text: 'Picked discard' } };
  }

  if (action?.type === 'MELD') {
    const ids = Array.isArray(action.cardIds) ? action.cardIds : [];
    const chosen = hand.filter((c) => ids.includes(c.id));
    if (!isValidMeld(chosen)) {
      return { ok: false, error: 'Select 3+ cards forming a Set (same rank) or Run (same suit, in order)!', state };
    }
    const idSet = new Set(ids);
    next.hands[playerId] = hand.filter((c) => !idSet.has(c.id));
    next.melds[playerId].push(chosen);
    p.cardCount = next.hands[playerId].length;
    next.history.unshift({ seq: next.moveSeq, type: 'capture', text: `${p.name} dropped a meld (${chosen.map((c) => c.rankChar + c.suitChar).join(' ')})!` });
    if (next.hands[playerId].length === 0) {
      next.status = 'finished';
      next.winnerId = playerId;
      next.history.unshift({ seq: next.moveSeq, type: 'win', text: `🎉 TONG-ITS!! ${p.name} WINS!` });
      return { ok: true, state: next, event: { type: 'win', text: 'TONG-ITS!' } };
    }
    return { ok: true, state: next, event: { type: 'meld', text: 'Meld dropped!' } };
  }

  if (action?.type === 'CALL_DRAW') {
    finishByDeadwood(next, `${p.name} called DRAW`);
    return { ok: true, state: next, event: { type: 'win', text: 'Showdown!' } };
  }

  if (action?.type === 'DISCARD') {
    if (next.turnPhase !== 'discard') return { ok: false, error: 'Draw a card first.', state };
    const idx = hand.findIndex((c) => c.id === action.cardId);
    if (idx === -1) return { ok: false, error: 'Card not in hand.', state };
    const [card] = hand.splice(idx, 1);
    next.discard.push(card);
    p.cardCount = hand.length;
    next.history.unshift({ seq: next.moveSeq, type: 'pass', text: `${p.name} discarded ${card.rankChar}${card.suitChar}.` });
    if (next.history.length > 14) next.history.length = 14;
    if (hand.length === 0) {
      next.status = 'finished';
      next.winnerId = playerId;
      next.history.unshift({ seq: next.moveSeq, type: 'win', text: `🎉 TONG-ITS!! ${p.name} WINS!` });
      return { ok: true, state: next, event: { type: 'win', text: 'TONG-ITS!' } };
    }
    if (next.deck.length === 0) {
      finishByDeadwood(next, 'Deck Empty Showdown');
      return { ok: true, state: next, event: { type: 'win', text: 'Showdown!' } };
    }
    next.currentTurnIndex = (next.currentTurnIndex + 1) % next.players.length;
    next.turnPhase = 'draw';
    return { ok: true, state: next, event: { type: 'discard', text: 'Discarded' } };
  }

  return { ok: false, error: 'Unknown action.', state };
}
