/**
 * Pinoy Emoji Quiz — pure 1–6 player fast party guessing game!
 * Guess Filipino food, places, games & culture from emoji clues.
 */

export const EMOJI_BANK = [
  { emojis: '🍜 🍋 🐖', cat: 'Pagkain', answer: 'Sinigang', choices: ['Sinigang', 'Tinola', 'Bulalo', 'Nilaga'] },
  { emojis: '🍗 🧄 🫗', cat: 'Pagkain', answer: 'Adobo', choices: ['Afritada', 'Adobo', 'Menudo', 'Mechado'] },
  { emojis: '🍧 🍠 🥛', cat: 'Pagkain', answer: 'Halo-Halo', choices: ['Mais con Yelo', 'Buko Pandan', 'Halo-Halo', 'Leche Flan'] },
  { emojis: '🐷 🔥 🥳', cat: 'Pagkain', answer: 'Lechon', choices: ['Crispy Pata', 'Sisig', 'Lechon', 'Inasal'] },
  { emojis: '🥟 🥕 🥢', cat: 'Pagkain', answer: 'Lumpia', choices: ['Siomai', 'Lumpia', 'Empanada', 'Kwek-Kwek'] },
  { emojis: '🍫 ⛰️ 🌿', cat: 'Lugar', answer: 'Chocolate Hills', choices: ['Mayon', 'Chocolate Hills', 'Tagaytay', 'Baguio'] },
  { emojis: '🌋 🔺 ☁️', cat: 'Lugar', answer: 'Mayon Volcano', choices: ['Taal Volcano', 'Mt. Apo', 'Mayon Volcano', 'Mt. Pulag'] },
  { emojis: '🏄 🌴 🌊', cat: 'Lugar', answer: 'Siargao', choices: ['Siargao', 'Baguio', 'Vigan', 'Iloilo'] },
  { emojis: '🏖️ 🤍 🌅', cat: 'Lugar', answer: 'Boracay', choices: ['Davao', 'Boracay', 'Subic', 'Batanes'] },
  { emojis: '🚌 🌈 🛣️', cat: 'Kultura', answer: 'Jeepney', choices: ['Tricycle', 'Bus', 'Jeepney', 'Kalesa'] },
  { emojis: '🎋 💃 🎶', cat: 'Kultura', answer: 'Tinikling', choices: ['Cariñosa', 'Tinikling', 'Singkil', 'Pandanggo'] },
  { emojis: '🥫 🩴 🎯', cat: 'Laro', answer: 'Tumbang Preso', choices: ['Patintero', 'Tumbang Preso', 'Luksong Baka', 'Piko'] },
  { emojis: '🐚 🕳️ 🪵', cat: 'Laro', answer: 'Sungka', choices: ['Dama', 'Sipa', 'Sungka', 'Jolen'] },
  { emojis: '🐃 🌾 🇵🇭', cat: 'Hayop', answer: 'Kalabaw', choices: ['Agila', 'Kalabaw', 'Tarsier', 'Pawikan'] },
  { emojis: '🐵 👀 🌳', cat: 'Hayop', answer: 'Tarsier', choices: ['Tarsier', 'Butanding', 'Aso', 'Pilandok'] },
  { emojis: '🐋 🦈 🌊', cat: 'Hayop', answer: 'Butanding', choices: ['Pating', 'Lumba-Lumba', 'Butanding', 'Balyena'] },
];

export const EMOJI_ROUNDS = 8;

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
  const rounds = shuffle(EMOJI_BANK, rng).slice(0, options.rounds || EMOJI_ROUNDS).map((item) => ({
    ...item,
    choices: shuffle(item.choices, rng),
  }));

  return {
    gameId: 'emoji_quiz',
    status: 'playing',
    players: active.map((p, idx) => ({
      id: p.id, name: p.name, color: p.color, seat: idx,
      score: 0, isBot: Boolean(p.isBot), botLevel: p.botLevel || null,
    })),
    rounds,
    roundIndex: 0,
    turnIndex: 0,
    lastReveal: null,
    winnerId: null,
    isDraw: false,
    moveSeq: 0,
    history: [{ seq: 0, type: 'info', text: 'Pinoy Emoji Quiz! Decode the emoji clue!' }],
  };
}

export function applyAction(state, playerId, action) {
  if (state.status !== 'playing') return { ok: false, error: 'Game is already finished.', state };
  if (!action || action.type !== 'ANSWER') return { ok: false, error: 'Unknown action.', state };
  const actor = state.players[state.turnIndex];
  if (!actor || actor.id !== playerId) return { ok: false, error: 'Wait for your turn.', state };

  const cur = state.rounds[state.roundIndex];
  const pick = cur.choices[action.choice];
  if (!pick) return { ok: false, error: 'Invalid option.', state };

  const next = structuredClone(state);
  const p = next.players[next.turnIndex];
  const ok = pick === cur.answer;
  next.moveSeq += 1;

  if (ok) {
    p.score += 10;
    next.lastReveal = { emojis: cur.emojis, answer: cur.answer, correct: true, playerName: p.name };
    next.history.unshift({ seq: next.moveSeq, type: 'capture', text: `${p.name} nailed ${cur.emojis} = ${cur.answer}! (+10)` });
  } else {
    next.lastReveal = { emojis: cur.emojis, answer: cur.answer, correct: false, playerName: p.name };
    next.history.unshift({ seq: next.moveSeq, type: 'pass', text: `${p.name} guessed "${pick}" — it was ${cur.answer}!` });
  }
  if (next.history.length > 14) next.history.length = 14;

  next.roundIndex += 1;
  if (next.roundIndex >= next.rounds.length) {
    next.status = 'finished';
    const sorted = next.players.slice().sort((a, b) => b.score - a.score);
    if (sorted.length > 1 && sorted[0].score === sorted[1].score) next.isDraw = true;
    else next.winnerId = sorted[0].id;
    next.history.unshift({ seq: next.moveSeq, type: 'win', text: next.isDraw ? '🤝 Emoji Quiz tied!' : `🏆 ${sorted[0].name} wins Emoji Quiz (${sorted[0].score} pts)!` });
    return { ok: true, state: next, event: { type: 'win', text: next.history[0].text } };
  }

  next.turnIndex = (next.turnIndex + 1) % next.players.length;
  return { ok: true, state: next, event: { type: ok ? 'hit' : 'miss', text: next.history[0].text } };
}
