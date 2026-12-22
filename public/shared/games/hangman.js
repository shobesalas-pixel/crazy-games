/**
 * Word Guess / Hangman (Pinoy Edition) — pure 1–4 player engine.
 * Categories: Pagkain, Lugar, Hayop, Pelikula/Games.
 */

export const PINOY_WORDS = [
  { word: 'ADOBO', cat: 'Pagkain', hint: 'Classic soy-vinegar dish' },
  { word: 'SINIGANG', cat: 'Pagkain', hint: 'Sour tamarind soup' },
  { word: 'LECHON', cat: 'Pagkain', hint: 'Crispy fiesta roast' },
  { word: 'BALUT', cat: 'Pagkain', hint: 'Famous street egg snack' },
  { word: 'HALOHALO', cat: 'Pagkain', hint: 'Sweet shaved-ice dessert' },
  { word: 'LUMPIA', cat: 'Pagkain', hint: 'Crispy spring roll' },
  { word: 'BORACAY', cat: 'Lugar', hint: 'White beach paradise' },
  { word: 'PALAWAN', cat: 'Lugar', hint: 'Underground river island' },
  { word: 'BAGUIO', cat: 'Lugar', hint: 'Summer capital in the mountains' },
  { word: 'SIARGAO', cat: 'Lugar', hint: 'Surfing capital of PH' },
  { word: 'MAYON', cat: 'Lugar', hint: 'Perfect cone volcano' },
  { word: 'CARABAO', cat: 'Hayop', hint: 'National animal helper' },
  { word: 'TARSIER', cat: 'Hayop', hint: 'Tiny big-eyed Bohol primate' },
  { word: 'BUTANDING', cat: 'Hayop', hint: 'Gentle giant whale shark' },
  { word: 'KALABAW', cat: 'Hayop', hint: 'Tagalog name for water buffalo' },
  { word: 'SUNGKA', cat: 'Laro', hint: 'Wooden shell-sowing board game' },
  { word: 'PATINTERO', cat: 'Laro', hint: 'Classic street tagging game' },
  { word: 'TINIKLING', cat: 'Kultura', hint: 'Bamboo pole folk dance' },
  { word: 'JEEPNEY', cat: 'Kultura', hint: 'Colorful King of the Road' },
];

export const MAX_WRONG = 6;

export const HANGMAN_CATEGORIES = ['All', 'Pagkain', 'Lugar', 'Hayop', 'Laro', 'Kultura'];

export function createInitialState(players, options = {}) {
  const rng = options.rng || Math.random;
  const catFilter = options.hangmanCategory && options.hangmanCategory !== 'All' ? options.hangmanCategory : null;
  const pool = catFilter ? PINOY_WORDS.filter((w) => w.cat === catFilter) : PINOY_WORDS;
  const safePool = pool.length ? pool : PINOY_WORDS;

  let pick = options.wordEntry;
  if (!pick && typeof options.hangmanCustomWord === 'string') {
    const cleaned = options.hangmanCustomWord.toUpperCase().replace(/[^A-Z]/g, '').slice(0, 14);
    if (cleaned.length >= 2) {
      pick = { word: cleaned, cat: 'Custom Word', hint: 'Typed by your barkada!' };
    }
  }
  if (!pick) {
    pick = safePool[Math.floor(rng() * safePool.length)];
  }
  const active = players.slice(0, 4);

  return {
    gameId: 'hangman',
    status: 'playing',
    players: active.map((p, idx) => ({
      id: p.id, name: p.name, color: p.color, seat: idx,
      isBot: Boolean(p.isBot), botLevel: p.botLevel || null,
    })),
    word: pick.word.toUpperCase(),
    category: pick.cat,
    hint: pick.hint,
    guessed: [],
    wrongCount: 0,
    turnIndex: 0,
    winnerId: null,
    moveCount: 0,
    history: [{ seq: 0, type: 'info', text: `Category: ${pick.cat} — Guess the Pinoy word! (6 lives)` }],
  };
}

export function getMaskedWord(word, guessed) {
  const set = new Set(guessed);
  return word.split('').map((ch) => (set.has(ch) ? ch : '_'));
}

export function applyAction(state, playerId, action) {
  if (state.status !== 'playing') {
    return { ok: false, error: 'Game is already finished.', state };
  }
  if (!action || action.type !== 'GUESS') {
    return { ok: false, error: 'Unknown action.', state };
  }
  const actor = state.players[state.turnIndex];
  if (!actor || actor.id !== playerId) {
    return { ok: false, error: 'Wait for your turn to guess.', state };
  }
  const letter = String(action.letter || '').toUpperCase();
  if (!/^[A-Z]$/.test(letter)) {
    return { ok: false, error: 'Pick a letter A–Z.', state };
  }
  if (state.guessed.includes(letter)) {
    return { ok: false, error: `"${letter}" was already guessed!`, state };
  }

  const next = structuredClone(state);
  next.guessed.push(letter);
  next.moveCount += 1;
  const hit = next.word.includes(letter);

  if (hit) {
    const solved = getMaskedWord(next.word, next.guessed).every((c) => c !== '_');
    const note = `${actor.name} guessed "${letter}" — HIT! ✓`;
    if (solved) {
      next.status = 'finished';
      next.winnerId = actor.id;
      next.history.unshift({ seq: next.moveCount, type: 'win', text: `${note} — SOLVED "${next.word}"!` });
      return { ok: true, state: next, event: { type: 'win', text: note } };
    }
    next.history.unshift({ seq: next.moveCount, type: 'move', text: note });
    return { ok: true, state: next, event: { type: 'hit', text: note } };
  }

  next.wrongCount += 1;
  const note = `${actor.name} guessed "${letter}" — Wrong (${next.wrongCount}/${MAX_WRONG})`;
  if (next.wrongCount >= MAX_WRONG) {
    next.status = 'finished';
    next.winnerId = null;
    next.history.unshift({ seq: next.moveCount, type: 'snake', text: `${note} — Word was "${next.word}"!` });
    return { ok: true, state: next, event: { type: 'lose', text: note } };
  }
  next.history.unshift({ seq: next.moveCount, type: 'pass', text: note });
  if (next.history.length > 14) next.history.length = 14;
  next.turnIndex = (next.turnIndex + 1) % next.players.length;
  return { ok: true, state: next, event: { type: 'miss', text: note } };
}
