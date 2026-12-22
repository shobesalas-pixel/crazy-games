/**
 * Pinoy Trivia / Quiz Show — pure 1–6 player multiple-choice engine.
 * Categories: PH History, Pagkain, Lugar, Sports, Pop Culture.
 */

export const TRIVIA_BANK = [
  { cat: 'PH History', q: 'Who is known as the "Brains of the Katipunan"?', choices: ['Emilio Jacinto', 'Jose Rizal', 'Apolinario Mabini', 'Marcelo H. del Pilar'], ans: 0 },
  { cat: 'PH History', q: 'In what year was Philippine Independence proclaimed in Kawit, Cavite?', choices: ['1896', '1898', '1901', '1946'], ans: 1 },
  { cat: 'PH History', q: 'What is the oldest university in the Philippines?', choices: ['UP Diliman', 'Ateneo de Manila', 'University of Santo Tomas', 'Silliman University'], ans: 2 },
  { cat: 'Pagkain', q: 'Which sour ingredient is traditionally used in classic Sinigang?', choices: ['Calamansi', 'Tamarind (Sampalok)', 'Vinegar', 'Mango'], ans: 1 },
  { cat: 'Pagkain', q: 'Kare-Kare is traditionally served with what savory condiment?', choices: ['Toyo', 'Patis', 'Bagoong Alamang', 'Ketchup'], ans: 2 },
  { cat: 'Pagkain', q: 'Which Pampanga dish is famously sizzling with pork mask & calamansi?', choices: ['Sisig', 'Bulalo', 'Dinuguan', 'Bicol Express'], ans: 0 },
  { cat: 'Pagkain', q: 'What vibrant purple yam is used in Halo-Halo & ice cream?', choices: ['Gabi', 'Kamote', 'Ube', 'Langka'], ans: 2 },
  { cat: 'Lugar', q: 'Where are the famous Chocolate Hills located?', choices: ['Cebu', 'Bohol', 'Palawan', 'Iloilo'], ans: 1 },
  { cat: 'Lugar', q: 'Which island is known as the Surfing Capital of the Philippines?', choices: ['Boracay', 'Siargao', 'Camiguin', 'Coron'], ans: 1 },
  { cat: 'Lugar', q: 'Which province is home to Mayon Volcano?', choices: ['Sorsogon', 'Albay', 'Batangas', 'Camarines Sur'], ans: 1 },
  { cat: 'Lugar', q: 'What is the coldest summer capital city of the Philippines?', choices: ['Tagaytay', 'Baguio', 'Sagada', 'Lipa'], ans: 1 },
  { cat: 'Sports', q: 'Who became the first Filipino Olympic gold medalist (Tokyo 2020)?', choices: ['Manny Pacquiao', 'Carlos Yulo', 'Hidilyn Diaz', 'Nesthy Petecio'], ans: 2 },
  { cat: 'Sports', q: 'How many gold medals did Carlos Yulo win at the Paris 2024 Olympics?', choices: ['1', '2', '3', '4'], ans: 1 },
  { cat: 'Sports', q: 'Which Filipino boxer won world titles in 8 weight divisions?', choices: ['Nonito Donaire', 'Flash Elorde', 'Manny Pacquiao', 'Donnie Nietes'], ans: 2 },
  { cat: 'Pop Culture', q: 'What is the colorful iconic public vehicle called the "King of the Road"?', choices: ['Tricycle', 'Jeepney', 'Kalesa', 'Pedicab'], ans: 1 },
  { cat: 'Pop Culture', q: 'Which classic Pinoy street game uses a tin can and slippers?', choices: ['Luksong Tinik', 'Patintero', 'Tumbang Preso', 'Tagu-Taguan'], ans: 2 },
  { cat: 'Pop Culture', q: 'Which bamboo pole folk dance mimics the tikling bird?', choices: ['Tinikling', 'Cariñosa', 'Pandanggo', 'Singkil'], ans: 0 },
  { cat: 'Pop Culture', q: 'What is the traditional Filipino shell-sowing board game called?', choices: ['Sungka', 'Dama', 'Piko', 'Sipa'], ans: 0 },
];

export const TOTAL_ROUNDS = 8;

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
  const questions = shuffle(TRIVIA_BANK, rng).slice(0, options.rounds || TOTAL_ROUNDS);

  return {
    gameId: 'trivia',
    status: 'playing',
    players: active.map((p, idx) => ({
      id: p.id, name: p.name, color: p.color, seat: idx,
      score: 0, streak: 0, isBot: Boolean(p.isBot), botLevel: p.botLevel || null,
    })),
    questions,
    roundIndex: 0,
    turnIndex: 0,
    answeredInRound: {},
    lastReveal: null,
    winnerId: null,
    isDraw: false,
    moveSeq: 0,
    history: [{ seq: 0, type: 'info', text: `Pinoy Trivia started! ${questions.length} questions — let's go!` }],
  };
}

export function applyAction(state, playerId, action) {
  if (state.status !== 'playing') return { ok: false, error: 'Game is already finished.', state };
  if (!action || action.type !== 'ANSWER') return { ok: false, error: 'Unknown action.', state };

  const actor = state.players[state.turnIndex];
  if (!actor || actor.id !== playerId) return { ok: false, error: 'Wait for your turn to answer.', state };

  const choice = action.choice;
  const q = state.questions[state.roundIndex];
  if (!Number.isInteger(choice) || choice < 0 || choice >= q.choices.length) {
    return { ok: false, error: 'Invalid choice.', state };
  }

  const next = structuredClone(state);
  const p = next.players[next.turnIndex];
  const correct = choice === q.ans;
  next.moveSeq += 1;

  if (correct) {
    p.streak += 1;
    const pts = 10 + (p.streak >= 2 ? 5 : 0);
    p.score += pts;
    next.lastReveal = { q: q.q, correctChoice: q.choices[q.ans], playerName: p.name, correct: true, pts };
    next.history.unshift({ seq: next.moveSeq, type: 'capture', text: `${p.name} got it RIGHT! +${pts} pts${p.streak >= 2 ? ' 🔥' : ''}` });
  } else {
    p.streak = 0;
    next.lastReveal = { q: q.q, correctChoice: q.choices[q.ans], playerName: p.name, correct: false, pts: 0 };
    next.history.unshift({ seq: next.moveSeq, type: 'pass', text: `${p.name} missed — Ans: "${q.choices[q.ans]}"` });
  }
  if (next.history.length > 14) next.history.length = 14;

  next.roundIndex += 1;
  if (next.roundIndex >= next.questions.length) {
    next.status = 'finished';
    const sorted = next.players.slice().sort((a, b) => b.score - a.score);
    if (sorted.length > 1 && sorted[0].score === sorted[1].score) next.isDraw = true;
    else next.winnerId = sorted[0].id;
    next.history.unshift({ seq: next.moveSeq, type: 'win', text: next.isDraw ? '🤝 Trivia tied!' : `🏆 ${sorted[0].name} wins Pinoy Trivia (${sorted[0].score} pts)!` });
    return { ok: true, state: next, event: { type: 'win', text: next.history[0].text } };
  }

  next.turnIndex = (next.turnIndex + 1) % next.players.length;
  return { ok: true, state: next, event: { type: correct ? 'hit' : 'miss', text: next.history[0].text } };
}
