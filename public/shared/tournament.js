/**
 * Barkada Cup — 4-Player or 8-Player Knockout Tournament Bracket Engine.
 * Supports: Chess, Dama, Sungka, Connect 4, Tic-Tac-Toe.
 */

export const TOURNAMENT_GAMES = ['chess', 'dama', 'sungka', 'connect4', 'tictactoe'];

export function createTournament(gameId, playerNames, size = 4) {
  const n = size === 8 ? 8 : 4;
  const players = [];
  for (let i = 0; i < n; i++) {
    const raw = (playerNames[i] || '').trim();
    players.push(raw || `Player ${i + 1}`);
  }

  const rounds = [];
  if (n === 8) {
    rounds.push({
      name: 'Quarterfinals',
      matches: [
        { id: 'r0m0', p1: players[0], p2: players[1], winner: null },
        { id: 'r0m1', p1: players[2], p2: players[3], winner: null },
        { id: 'r0m2', p1: players[4], p2: players[5], winner: null },
        { id: 'r0m3', p1: players[6], p2: players[7], winner: null },
      ],
    });
    rounds.push({
      name: 'Semifinals',
      matches: [
        { id: 'r1m0', p1: null, p2: null, winner: null },
        { id: 'r1m1', p1: null, p2: null, winner: null },
      ],
    });
    rounds.push({
      name: 'Grand Finals',
      matches: [{ id: 'r2m0', p1: null, p2: null, winner: null }],
    });
  } else {
    rounds.push({
      name: 'Semifinals',
      matches: [
        { id: 'r0m0', p1: players[0], p2: players[1], winner: null },
        { id: 'r0m1', p1: players[2], p2: players[3], winner: null },
      ],
    });
    rounds.push({
      name: 'Grand Finals',
      matches: [{ id: 'r1m0', p1: null, p2: null, winner: null }],
    });
  }

  return { gameId, size: n, rounds, champion: null };
}

export function advanceWinner(tournament, roundIdx, matchIdx, winnerName) {
  const next = structuredClone(tournament);
  const round = next.rounds[roundIdx];
  const match = round?.matches?.[matchIdx];
  if (!match || !winnerName) return next;
  match.winner = winnerName;

  if (roundIdx + 1 < next.rounds.length) {
    const nextMatch = next.rounds[roundIdx + 1].matches[Math.floor(matchIdx / 2)];
    if (matchIdx % 2 === 0) nextMatch.p1 = winnerName;
    else nextMatch.p2 = winnerName;
  } else {
    next.champion = winnerName;
  }
  return next;
}
