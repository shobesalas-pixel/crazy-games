/**
 * Pinoy Henyo / Charades — pure 2–6 player party guessing engine!
 * One player gives clues/answers (Oo / Hindi / Pwede), guesser tries to guess the secret word!
 */

export const HENYO_WORDS = [
  { word: 'MANGGA', cat: 'Prutas' },
  { word: 'SAGING', cat: 'Prutas' },
  { word: 'KALABAW', cat: 'Hayop' },
  { word: 'BUTIKI', cat: 'Hayop' },
  { word: 'TSINELAS', cat: 'Bagay' },
  { word: 'ELECTRIC FAN', cat: 'Bagay' },
  { word: 'PAYONG', cat: 'Bagay' },
  { word: 'ADOBO', cat: 'Pagkain' },
  { word: 'SINIGANG', cat: 'Pagkain' },
  { word: 'BALUT', cat: 'Pagkain' },
  { word: 'JEEPNEY', cat: 'Sasakyan' },
  { word: 'TRICYCLE', cat: 'Sasakyan' },
  { word: 'BORACAY', cat: 'Lugar' },
  { word: 'BAGUIO', cat: 'Lugar' },
  { word: 'BASKETBALL', cat: 'Sports' },
  { word: 'KARAOKE', cat: 'Libangan' },
];

function pickWord(rng = Math.random) {
  return HENYO_WORDS[Math.floor(rng() * HENYO_WORDS.length)];
}

export function createInitialState(players, options = {}) {
  const rng = options.rng || Math.random;
  const active = players.slice(0, 6);
  const entry = options.wordEntry || pickWord(rng);
  return {
    gameId: 'pinoy_henyo',
    status: 'playing',
    players: active.map((p, idx) => ({
      id: p.id, name: p.name, color: p.color, seat: idx,
      score: 0, isBot: Boolean(p.isBot), botLevel: p.botLevel || null,
    })),
    secretWord: entry.word,
    category: entry.cat,
    startedAt: Date.now(),
    clues: [], // [{ text: 'OO' | 'HINDI' | 'PWEDE', seq }]
    round: 1,
    maxRounds: Math.max(2, active.length),
    turnIndex: 0, // active guesser
    winnerId: null,
    isDraw: false,
    moveSeq: 0,
    history: [{ seq: 0, type: 'info', text: `Pinoy Henyo! Category: ${entry.cat} — Ask Yes/No questions!` }],
  };
}

export function applyAction(state, playerId, action, rng = Math.random) {
  if (state.status !== 'playing') return { ok: false, error: 'Game is already finished.', state };
  const next = structuredClone(state);
  const guesser = next.players[next.turnIndex];
  next.moveSeq += 1;

  if (action?.type === 'CLUE') {
    const allowed = ['OO', 'HINDI', 'PWEDE'];
    const label = allowed.includes(action.label) ? action.label : 'PWEDE';
    next.clues.unshift({ seq: next.moveSeq, label });
    if (next.clues.length > 8) next.clues.length = 8;
    next.history.unshift({ seq: next.moveSeq, type: 'move', text: `Clue: ${label}!` });
    return { ok: true, state: next, event: { type: 'clue', text: label } };
  }

  if (action?.type === 'GOT_IT' || action?.type === 'PASS_WORD') {
    if (action.type === 'GOT_IT') {
      guesser.score += 10;
      next.history.unshift({ seq: next.moveSeq, type: 'win', text: `🎉 ${guesser.name} guessed "${next.secretWord}"! (+10 pts)` });
    } else {
      next.history.unshift({ seq: next.moveSeq, type: 'pass', text: `⏭ Skipped "${next.secretWord}".` });
    }
    if (next.history.length > 14) next.history.length = 14;

    if (next.round >= next.maxRounds) {
      next.status = 'finished';
      const sorted = next.players.slice().sort((a, b) => b.score - a.score);
      if (sorted.length > 1 && sorted[0].score === sorted[1].score) next.isDraw = true;
      else next.winnerId = sorted[0].id;
      return { ok: true, state: next, event: { type: 'win', text: 'Pinoy Henyo finished!' } };
    }
    next.round += 1;
    next.turnIndex = (next.turnIndex + 1) % next.players.length;
    const entry = pickWord(rng);
    next.secretWord = entry.word;
    next.category = entry.cat;
    next.clues = [];
    next.startedAt = Date.now();
    return { ok: true, state: next, event: { type: 'next_round', text: `Next: ${next.players[next.turnIndex].name}` } };
  }

  return { ok: false, error: 'Unknown action.', state };
}
