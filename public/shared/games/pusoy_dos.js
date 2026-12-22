/**
 * Pusoy Dos (Filipino Big Two) — pure host-authoritative card game engine.
 * Supports 2–4 players, private hands via `sanitizeStateForPlayer(state, playerId)`.
 *
 * Rank order (low → high): 3, 4, 5, 6, 7, 8, 9, 10, J, Q, K, A, 2
 * Suit order (low → high): ♣ (0) < ♦ (1) < ♥ (2) < ♠ (3)  (classic PH Pusoy Dos!)
 * Supported plays: Single, Pair, Triple, 5-card hands (Straight, Flush, Full House, Four-of-a-Kind, Straight Flush)
 * First turn: holder of 3♣ (or lowest card in 2–3 player deals) starts, free to play any combo containing it.
 */

export const RANKS = ['3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K', 'A', '2'];
export const SUITS = ['♣', '♦', '♥', '♠']; // 0=Clubs (lowest) .. 3=Spades (highest)

export function createDeck() {
  const deck = [];
  for (let r = 0; r < RANKS.length; r++) {
    for (let s = 0; s < SUITS.length; s++) {
      deck.push({
        id: `${RANKS[r]}${SUITS[s]}`,
        rank: r,
        suit: s,
        label: RANKS[r],
        suitSymbol: SUITS[s],
        color: s === 1 || s === 2 ? 'red' : 'black',
        value: r * 4 + s,
      });
    }
  }
  return deck;
}

export function shuffleDeck(deck, rng = Math.random) {
  const arr = deck.slice();
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function sortCards(cards) {
  return cards.slice().sort((a, b) => a.value - b.value);
}

/**
 * Evaluates a 1, 2, 3, or 5 card combination.
 * Returns { type, name, count, strength, tiebreak } or null if invalid.
 */
export function evaluateCombo(cards) {
  if (!Array.isArray(cards) || cards.length === 0) return null;
  const sorted = sortCards(cards);
  const n = sorted.length;

  if (n === 1) {
    return { type: 'single', name: 'Single', count: 1, category: 1, tiebreak: sorted[0].value };
  }

  if (n === 2) {
    if (sorted[0].rank !== sorted[1].rank) return null;
    return { type: 'pair', name: 'Pair', count: 2, category: 2, tiebreak: sorted[1].value };
  }

  if (n === 3) {
    if (sorted[0].rank !== sorted[1].rank || sorted[1].rank !== sorted[2].rank) return null;
    return { type: 'triple', name: 'Triple', count: 3, category: 3, tiebreak: sorted[2].value };
  }

  if (n === 5) {
    const ranks = sorted.map((c) => c.rank);
    const suits = sorted.map((c) => c.suit);
    const isFlush = suits.every((s) => s === suits[0]);

    // Check straight (standard sequential ranks; 2 cannot be in middle; allow A-2-3-4-5? keep strict consecutive + wheel A2345)
    let isStraight = true;
    for (let i = 1; i < 5; i++) {
      if (ranks[i] !== ranks[i - 1] + 1) {
        isStraight = false;
        break;
      }
    }
    let straightHigh = sorted[4].value;
    // Wheel A-2-3-4-5: ranks sorted = [0(3),1(4),2(5),11(A),12(2)]
    if (!isStraight && ranks[0] === 0 && ranks[1] === 1 && ranks[2] === 2 && ranks[3] === 11 && ranks[4] === 12) {
      isStraight = true;
      straightHigh = sorted[2].value; // 5 high
    }

    const counts = new Map();
    for (const c of sorted) counts.set(c.rank, (counts.get(c.rank) || 0) + 1);
    const groups = [...counts.entries()].sort((a, b) => b[1] - a[1] || b[0] - a[0]);

    if (isStraight && isFlush) {
      return { type: 'straight_flush', name: 'Straight Flush', count: 5, category: 5, tiebreak: straightHigh };
    }
    if (groups[0][1] === 4) {
      return { type: 'quads', name: 'Four of a Kind', count: 5, category: 4, tiebreak: groups[0][0] * 4 + 3 };
    }
    if (groups[0][1] === 3 && groups[1][1] === 2) {
      return { type: 'full_house', name: 'Full House', count: 5, category: 3, tiebreak: groups[0][0] * 4 + 3 };
    }
    if (isFlush) {
      return { type: 'flush', name: 'Flush', count: 5, category: 2, tiebreak: sorted[4].suit * 100 + sorted[4].rank };
    }
    if (isStraight) {
      return { type: 'straight', name: 'Straight', count: 5, category: 1, tiebreak: straightHigh };
    }
    return null;
  }

  return null;
}

export function canBeat(candidate, tableCombo) {
  if (!candidate) return false;
  if (!tableCombo) return true;
  if (candidate.count !== tableCombo.count) return false;
  if (candidate.count === 5 && candidate.category !== tableCombo.category) {
    return candidate.category > tableCombo.category;
  }
  return candidate.tiebreak > tableCombo.tiebreak;
}

export function createInitialState(players, options = {}) {
  const rng = options.rng || Math.random;
  const active = players.slice(0, 4);
  const deck = shuffleDeck(createDeck(), rng);
  const handSize = Math.floor(52 / active.length); // 13 cards for 4P, 17 for 3P, 13 for 2P
  const dealtCount = active.length === 2 ? 13 : handSize;

  const hands = {};
  active.forEach((p, idx) => {
    hands[p.id] = sortCards(deck.slice(idx * dealtCount, (idx + 1) * dealtCount));
  });

  // Find who holds the lowest card (3♣ in 4P; lowest dealt card otherwise)
  let starterIndex = 0;
  let lowestCard = null;
  active.forEach((p, idx) => {
    const first = hands[p.id][0];
    if (first && (!lowestCard || first.value < lowestCard.value)) {
      lowestCard = first;
      starterIndex = idx;
    }
  });

  return {
    gameId: 'pusoy_dos',
    status: 'playing', // 'playing' | 'finished'
    players: active.map((p, idx) => ({
      id: p.id,
      name: p.name,
      color: p.color,
      seat: idx,
      cardCount: hands[p.id].length,
      passed: false,
    })),
    hands, // PRIVATE — stripped for other players via sanitizeStateForPlayer()
    currentTurnIndex: starterIndex,
    tableCards: [],
    tableCombo: null,
    lastPlayedById: null,
    mustIncludeCardId: lowestCard ? lowestCard.id : null,
    firstPlayDone: false,
    winnerId: null,
    passCount: 0,
    moveSeq: 0,
    history: [
      {
        seq: 0,
        text: `Pusoy Dos started! ${active[starterIndex]?.name} has the lowest card (${lowestCard?.id}) and leads.`,
        type: 'info',
      },
    ],
  };
}

/**
 * Removes opponents' private cards before broadcasting over Wi-Fi/LAN/Nearby/BT.
 */
export function sanitizeStateForPlayer(state, viewerPlayerId) {
  if (!state) return state;
  const pub = structuredClone(state);
  const myHand = state.hands?.[viewerPlayerId] || [];
  pub.myHand = myHand;
  delete pub.hands;
  if (state.status === 'finished') {
    pub.revealedHands = state.hands;
  }
  return pub;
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
  const currentPlayer = next.players[next.currentTurnIndex];

  if (action?.type === 'PASS') {
    if (!next.tableCombo) {
      return { ok: false, error: 'You cannot pass on a fresh lead — play any valid card/combo!', state };
    }
    currentPlayer.passed = true;
    next.passCount += 1;
    next.moveSeq += 1;
    next.history.unshift({ seq: next.moveSeq, text: `${currentPlayer.name} passed.`, type: 'pass' });

    // Move to next player
    let nextIdx = (next.currentTurnIndex + 1) % next.players.length;
    next.currentTurnIndex = nextIdx;

    // If everyone else passed back to the player who owns the table combo -> reset table!
    if (next.players[nextIdx].id === next.lastPlayedById) {
      next.tableCards = [];
      next.tableCombo = null;
      next.passCount = 0;
      next.players.forEach((p) => { p.passed = false; });
      next.history.unshift({
        seq: next.moveSeq,
        text: `Everyone passed! ${next.players[nextIdx].name} gets a free lead.`,
        type: 'lead',
      });
    }

    if (next.history.length > 20) next.history.length = 20;
    return { ok: true, state: next, event: { type: 'pass', text: `${currentPlayer.name} passed.` } };
  }

  if (action?.type === 'PLAY') {
    const ids = Array.isArray(action.cardIds) ? action.cardIds : [];
    if (ids.length === 0) {
      return { ok: false, error: 'Select at least 1 card to play.', state };
    }

    const hand = next.hands[playerId] || [];
    const uniqueIds = new Set(ids);
    if (uniqueIds.size !== ids.length) {
      return { ok: false, error: 'Duplicate cards in selection.', state };
    }

    const selectedCards = ids.map((id) => hand.find((c) => c.id === id)).filter(Boolean);
    if (selectedCards.length !== ids.length) {
      return { ok: false, error: 'You do not hold all selected cards.', state };
    }

    if (!next.firstPlayDone && next.mustIncludeCardId && !uniqueIds.has(next.mustIncludeCardId)) {
      return {
        ok: false,
        error: `First play must include ${next.mustIncludeCardId}!`,
        state,
      };
    }

    const combo = evaluateCombo(selectedCards);
    if (!combo) {
      return { ok: false, error: 'Invalid combo (use Single, Pair, Triple, or valid 5-card poker hand).', state };
    }

    if (!canBeat(combo, next.tableCombo)) {
      return {
        ok: false,
        error: `Must beat table ${next.tableCombo.name} (${next.tableCombo.count} cards).`,
        state,
      };
    }

    // Remove played cards from hand
    const remaining = hand.filter((c) => !uniqueIds.has(c.id));
    next.hands[playerId] = remaining;
    currentPlayer.cardCount = remaining.length;
    currentPlayer.passed = false;

    next.firstPlayDone = true;
    next.mustIncludeCardId = null;
    next.tableCards = sortCards(selectedCards);
    next.tableCombo = combo;
    next.lastPlayedById = playerId;
    next.passCount = 0;
    next.players.forEach((p) => { p.passed = false; });
    next.moveSeq += 1;

    const playedText = next.tableCards.map((c) => c.id).join(' ');
    const line = `${currentPlayer.name} played ${combo.name}: ${playedText}`;

    if (remaining.length === 0) {
      next.status = 'finished';
      next.winnerId = playerId;
      next.history.unshift({ seq: next.moveSeq, text: `${line} — WINNER!`, type: 'win' });
      if (next.history.length > 20) next.history.length = 20;
      return { ok: true, state: next, event: { type: 'win', text: `${currentPlayer.name} wins Pusoy Dos!` } };
    }

    next.history.unshift({ seq: next.moveSeq, text: line, type: 'play' });
    if (next.history.length > 20) next.history.length = 20;
    next.currentTurnIndex = (next.currentTurnIndex + 1) % next.players.length;
    return { ok: true, state: next, event: { type: 'play', text: line } };
  }

  return { ok: false, error: 'Unknown action.', state };
}
