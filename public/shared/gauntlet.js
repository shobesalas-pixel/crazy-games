/**
 * Barkada Gauntlet (Party Playlist) — chain 3 or 5 games in a row with an overall scoreboard!
 */

const GAUNTLET_POOL = [
  'tictactoe', 'connect4', 'memory', 'bingo', 'hangman',
  'trivia', 'emoji_quiz', 'dots_boxes', 'sos', 'reversi', 'lucky9', 'snake_ladder',
];

export function createGauntlet(length = 3, playerNames = ['Player 1', 'Player 2'], rng = Math.random) {
  const pool = GAUNTLET_POOL.slice();
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  const count = length === 5 ? 5 : 3;
  const players = playerNames.map((n) => String(n || '').trim()).filter(Boolean);
  const safePlayers = players.length >= 2 ? players.slice(0, 6) : ['Player 1', 'Player 2'];

  return {
    length: count,
    playlist: pool.slice(0, count),
    currentRound: 0,
    players: safePlayers.map((name) => ({ name, points: 0, wins: 0 })),
    results: [],
    champion: null,
  };
}

export function recordGauntletWinner(gauntlet, winnerName) {
  const next = structuredClone(gauntlet);
  const gameId = next.playlist[next.currentRound];
  const p = next.players.find((pl) => pl.name === winnerName);
  if (p) {
    p.points += 10;
    p.wins += 1;
  }
  next.results.push({ round: next.currentRound + 1, gameId, winnerName: winnerName || 'Draw' });
  next.currentRound += 1;

  if (next.currentRound >= next.playlist.length) {
    const sorted = next.players.slice().sort((a, b) => b.points - a.points || b.wins - a.wins);
    next.champion = sorted[0]?.name || 'Tie';
  }
  return next;
}
