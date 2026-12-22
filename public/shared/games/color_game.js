/**
 * Perya Color Game — pure 2–6 player fiesta 3-dice betting game (100% Free Virtual Coins!).
 */

export const PERYA_COLORS = [
  { id: 'red', label: 'Red', hex: '#ef4444' },
  { id: 'blue', label: 'Blue', hex: '#3b82f6' },
  { id: 'green', label: 'Green', hex: '#22c55e' },
  { id: 'yellow', label: 'Yellow', hex: '#eab308' },
  { id: 'pink', label: 'Pink', hex: '#ec4899' },
  { id: 'white', label: 'White', hex: '#f1f5f9' },
];

export function createInitialState(players) {
  const active = players.slice(0, 6);
  return {
    gameId: 'color_game',
    status: 'playing',
    players: active.map((p, idx) => ({
      id: p.id, name: p.name, color: p.color, seat: idx,
      chips: 100, betColor: null, betAmount: 10,
      isBot: Boolean(p.isBot), botLevel: p.botLevel || null,
    })),
    dice: ['red', 'blue', 'green'],
    round: 1,
    maxRounds: 6,
    rollSeq: 0,
    turnIndex: 0,
    winnerId: null,
    isDraw: false,
    history: [{ seq: 0, type: 'info', text: 'Perya Color Game! Pick your lucky color & roll 3 dice!' }],
  };
}

export function applyAction(state, playerId, action, rng = Math.random) {
  if (state.status !== 'playing') return { ok: false, error: 'Game is already finished.', state };
  const next = structuredClone(state);
  const p = next.players.find((pl) => pl.id === playerId) || next.players[next.turnIndex];

  if (action?.type === 'BET') {
    if (!PERYA_COLORS.some((c) => c.id === action.color)) {
      return { ok: false, error: 'Pick a valid color.', state };
    }
    const amt = Math.min(Math.max(10, Number(action.amount) || 10), Math.max(10, p.chips));
    p.betColor = action.color;
    p.betAmount = amt;
    // Advance to next player who hasn't bet yet, or wait for host/active roll
    return { ok: true, state: next, event: { type: 'bet', text: `${p.name} bet ${amt} on ${action.color.toUpperCase()}` } };
  }

  if (action?.type === 'ROLL_COLORS') {
    // Auto-assign default random bet for any player who hasn't picked yet
    for (const pl of next.players) {
      if (!pl.betColor) {
        pl.betColor = PERYA_COLORS[Math.floor(rng() * PERYA_COLORS.length)].id;
        pl.betAmount = Math.min(10, Math.max(10, pl.chips));
      }
    }
    const dice = [0, 1, 2].map(() => {
      const idx = Array.isArray(action._testDice) ? action._testDice.shift() : Math.floor(rng() * PERYA_COLORS.length);
      return PERYA_COLORS[idx % PERYA_COLORS.length].id;
    });
    next.dice = dice;
    next.rollSeq += 1;

    const results = [];
    for (const pl of next.players) {
      const hits = dice.filter((d) => d === pl.betColor).length;
      if (hits > 0) {
        const winAmt = pl.betAmount * hits;
        pl.chips += winAmt;
        results.push(`${pl.name} +${winAmt} (${hits}x)`);
      } else {
        pl.chips = Math.max(0, pl.chips - pl.betAmount);
        results.push(`${pl.name} -${pl.betAmount}`);
      }
      pl.betColor = null;
    }

    const note = `Rolled [${dice.map((d) => d.toUpperCase()).join(' · ')}] → ${results.join(', ')}`;
    next.history.unshift({ seq: next.rollSeq, type: 'move', text: note });
    if (next.history.length > 14) next.history.length = 14;

    if (next.round >= next.maxRounds) {
      next.status = 'finished';
      const sorted = next.players.slice().sort((a, b) => b.chips - a.chips);
      if (sorted.length > 1 && sorted[0].chips === sorted[1].chips) next.isDraw = true;
      else next.winnerId = sorted[0].id;
      next.history.unshift({ seq: next.rollSeq, type: 'win', text: next.isDraw ? '🤝 Tied chips!' : `🏆 ${sorted[0].name} wins Perya Color Game (${sorted[0].chips} chips)!` });
      return { ok: true, state: next, event: { type: 'win', text: note } };
    }
    next.round += 1;
    return { ok: true, state: next, event: { type: 'roll', text: note } };
  }

  return { ok: false, error: 'Unknown action.', state };
}
