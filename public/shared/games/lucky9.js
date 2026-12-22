/**
 * Lucky 9 (Pinoy Reunion Classic) — pure 2–6 player card game engine.
 * Cards: A=1, 2–9=face value, 10/J/Q/K=0. Hand value = sum % 10.
 * Each player gets 2 cards (private until showdown) and can HIT (draw 3rd card) or STAND.
 */

const SUITS = ['♠', '♥', '♦', '♣'];
const RANKS = [
  { label: 'A', val: 1 },
  { label: '2', val: 2 },
  { label: '3', val: 3 },
  { label: '4', val: 4 },
  { label: '5', val: 5 },
  { label: '6', val: 6 },
  { label: '7', val: 7 },
  { label: '8', val: 8 },
  { label: '9', val: 9 },
  { label: '10', val: 0 },
  { label: 'J', val: 0 },
  { label: 'Q', val: 0 },
  { label: 'K', val: 0 },
];

export function scoreHand(cards = []) {
  return cards.reduce((sum, c) => sum + c.val, 0) % 10;
}

function createDeck() {
  const deck = [];
  let seq = 1;
  for (const suit of SUITS) {
    for (const r of RANKS) {
      deck.push({
        id: `l9_${seq++}`,
        suit,
        label: r.label,
        val: r.val,
        red: suit === '♥' || suit === '♦',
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
  const active = players.slice(0, 6);
  const deck = shuffle(createDeck(), rng);
  const hands = {};
  active.forEach((p) => {
    hands[p.id] = [deck.pop(), deck.pop()];
  });

  return {
    gameId: 'lucky9',
    status: 'playing',
    players: active.map((p, idx) => ({
      id: p.id,
      name: p.name,
      color: p.color,
      seat: idx,
      cardCount: 2,
      done: false,
      score: null,
      natural: scoreHand(hands[p.id]) === 9,
      isBot: Boolean(p.isBot),
      botLevel: p.botLevel || null,
    })),
    hands, // PRIVATE during playing
    deck,  // PRIVATE
    currentTurnIndex: 0,
    winnerId: null,
    isDraw: false,
    moveSeq: 0,
    history: [{ seq: 0, type: 'info', text: 'Lucky 9 dealt! Get closest to 9 (draw max 1 extra card).' }],
  };
}

export function sanitizeStateForPlayer(state, viewerPlayerId) {
  if (!state) return state;
  const pub = structuredClone(state);
  pub.myHand = state.hands?.[viewerPlayerId] || [];
  pub.myScore = scoreHand(pub.myHand);
  if (state.status === 'finished') {
    pub.revealedHands = state.hands;
  }
  delete pub.hands;
  delete pub.deck;
  return pub;
}

function resolveShowdown(next) {
  next.status = 'finished';
  let best = -1;
  let winners = [];
  for (const p of next.players) {
    const sc = scoreHand(next.hands[p.id]);
    const natBonus = next.hands[p.id].length === 2 && sc === 9 ? 0.5 : 0;
    p.score = sc;
    const rank = sc + natBonus;
    if (rank > best) {
      best = rank;
      winners = [p];
    } else if (rank === best) {
      winners.push(p);
    }
  }
  if (winners.length === 1) {
    next.winnerId = winners[0].id;
    const label = winners[0].natural && next.hands[winners[0].id].length === 2 ? 'NATURAL 9!' : `${winners[0].score}!`;
    next.history.unshift({ seq: next.moveSeq, type: 'win', text: `🎉 Showdown: ${winners[0].name} wins with ${label}` });
  } else {
    next.isDraw = true;
    next.history.unshift({ seq: next.moveSeq, type: 'info', text: `🤝 Tie at ${winners[0].score}! (${winners.map((w) => w.name).join(', ')})` });
  }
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
  const p = next.players[next.currentTurnIndex];
  const hand = next.hands[playerId];
  next.moveSeq += 1;

  if (action?.type === 'HIT') {
    if (hand.length >= 3) {
      return { ok: false, error: 'Maximum 3 cards in Lucky 9.', state };
    }
    const card = next.deck.pop();
    if (card) hand.push(card);
    p.cardCount = hand.length;
    p.done = true;
    next.history.unshift({ seq: next.moveSeq, type: 'move', text: `${p.name} drew a 3rd card!` });
  } else if (action?.type === 'STAND') {
    p.done = true;
    next.history.unshift({ seq: next.moveSeq, type: 'pass', text: `${p.name} stands with ${hand.length} cards.` });
  } else {
    return { ok: false, error: 'Unknown action.', state };
  }

  if (next.history.length > 14) next.history.length = 14;

  const nextIdx = next.players.findIndex((pl) => !pl.done);
  if (nextIdx === -1) {
    resolveShowdown(next);
    return { ok: true, state: next, event: { type: 'win', text: 'Showdown!' } };
  }
  next.currentTurnIndex = nextIdx;
  return { ok: true, state: next, event: { type: action.type === 'HIT' ? 'card' : 'stand', text: next.history[0].text } };
}
