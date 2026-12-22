/**
 * Reaction Duel / Tap Race — pure 2-player reflex game (Best of 3!).
 * Phase: 'ready' -> 'go' -> tap first to win the round!
 */

export function createInitialState(players) {
  const p0 = players[0] || { id: 'p1', name: 'Player 1' };
  const p1 = players[1] || { id: 'p2', name: 'Player 2' };
  return {
    gameId: 'reaction_duel',
    status: 'playing',
    players: [
      { id: p0.id, name: p0.name, color: '#38bdf8', score: 0, isBot: Boolean(p0.isBot), botLevel: p0.botLevel || null },
      { id: p1.id, name: p1.name, color: '#f43f5e', score: 0, isBot: Boolean(p1.isBot), botLevel: p1.botLevel || null },
    ],
    signal: 'go', // 'wait' | 'go'
    round: 1,
    targetScore: 3,
    turnIndex: 0,
    lastWinnerName: null,
    winnerId: null,
    moveSeq: 0,
    history: [{ seq: 0, type: 'info', text: 'Reaction Duel! First to 3 rounds wins! Tap when it turns GREEN!' }],
  };
}

export function applyAction(state, playerId, action) {
  if (state.status !== 'playing') return { ok: false, error: 'Game is already finished.', state };
  const next = structuredClone(state);
  const p = next.players.find((pl) => pl.id === playerId) || next.players[0];
  next.moveSeq += 1;

  if (action?.type === 'ARM') {
    next.signal = 'wait';
    return { ok: true, state: next, event: { type: 'arm', text: 'Get ready…' } };
  }
  if (action?.type === 'GREEN') {
    next.signal = 'go';
    return { ok: true, state: next, event: { type: 'go', text: 'GO!!' } };
  }
  if (action?.type === 'TAP') {
    if (next.signal !== 'go') {
      const opp = next.players.find((pl) => pl.id !== p.id) || p;
      opp.score += 1;
      next.lastWinnerName = `${opp.name} (False start!)`;
      next.history.unshift({ seq: next.moveSeq, type: 'pass', text: `⚡ ${p.name} false-started! Point to ${opp.name}!` });
    } else {
      p.score += 1;
      next.lastWinnerName = p.name;
      next.history.unshift({ seq: next.moveSeq, type: 'capture', text: `⚡ ${p.name} tapped first! (${p.score}/${next.targetScore})` });
    }
    if (next.history.length > 14) next.history.length = 14;
    next.round += 1;

    const champ = next.players.find((pl) => pl.score >= next.targetScore);
    if (champ) {
      next.status = 'finished';
      next.winnerId = champ.id;
      next.history.unshift({ seq: next.moveSeq, type: 'win', text: `🏆 ${champ.name} wins Reaction Duel ${champ.score}–${next.players.find((x) => x.id !== champ.id).score}!` });
      return { ok: true, state: next, event: { type: 'win', text: 'Match finished!' } };
    }
    next.signal = 'wait';
    return { ok: true, state: next, event: { type: 'point', text: next.history[0].text } };
  }

  return { ok: false, error: 'Unknown action.', state };
}
