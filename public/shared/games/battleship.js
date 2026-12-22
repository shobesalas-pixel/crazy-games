/**
 * Battleship (Naval War) — pure 2-player 8×8 grid engine with private ship layouts!
 * Uses `sanitizeStateForPlayer(state, playerId)` so enemy ships stay hidden until sunk.
 */

export const GRID_SIZE = 8;
export const SHIP_SPECS = [
  { id: 'carrier', name: 'Carrier', size: 4 },
  { id: 'cruiser', name: 'Cruiser', size: 3 },
  { id: 'destroyer', name: 'Destroyer', size: 2 },
  { id: 'sub', name: 'Submarine', size: 2 },
];

export function placeFleetRandomly(rng = Math.random) {
  const occupied = new Set();
  const ships = [];

  for (const spec of SHIP_SPECS) {
    let placed = false;
    for (let attempt = 0; attempt < 200; attempt++) {
      const horiz = rng() < 0.5;
      const r0 = Math.floor(rng() * (horiz ? GRID_SIZE : GRID_SIZE - spec.size + 1));
      const c0 = Math.floor(rng() * (horiz ? GRID_SIZE - spec.size + 1 : GRID_SIZE));
      const cells = [];
      let clash = false;
      for (let i = 0; i < spec.size; i++) {
        const r = r0 + (horiz ? 0 : i);
        const c = c0 + (horiz ? i : 0);
        const k = `${r},${c}`;
        if (occupied.has(k)) { clash = true; break; }
        cells.push(k);
      }
      if (!clash) {
        cells.forEach((k) => occupied.add(k));
        ships.push({ ...spec, cells, hits: [] });
        placed = true;
        break;
      }
    }
    if (!placed) {
      throw new Error('Could not place battleship fleet');
    }
  }
  return ships;
}

export function createInitialState(players, options = {}) {
  const rng = options.rng || Math.random;
  const p0 = players[0] || { id: 'p1', name: 'Player 1' };
  const p1 = players[1] || { id: 'p2', name: 'Player 2' };
  return {
    gameId: 'battleship',
    status: 'playing',
    players: [
      { id: p0.id, name: p0.name, color: '#38bdf8', isBot: Boolean(p0.isBot), botLevel: p0.botLevel || null },
      { id: p1.id, name: p1.name, color: '#ef4444', isBot: Boolean(p1.isBot), botLevel: p1.botLevel || null },
    ],
    fleets: {
      [p0.id]: placeFleetRandomly(rng),
      [p1.id]: placeFleetRandomly(rng),
    },
    shots: {
      [p0.id]: {}, // key "r,c" -> 'hit' | 'miss'
      [p1.id]: {},
    },
    turnIndex: 0,
    winnerId: null,
    moveCount: 0,
    history: [{ seq: 0, type: 'info', text: 'Battleship ready! Sink all 4 enemy ships to win!' }],
  };
}

export function sanitizeStateForPlayer(state, viewerId) {
  if (!state) return state;
  const pub = structuredClone(state);
  const opp = state.players.find((p) => p.id !== viewerId);
  if (opp && state.status === 'playing' && pub.fleets?.[opp.id]) {
    // Only expose sunk enemy ship positions — un-sunk enemy ships stay secret!
    pub.fleets[opp.id] = pub.fleets[opp.id].map((s) =>
      s.hits.length >= s.size ? s : { ...s, cells: [] }
    );
  }
  return pub;
}

export function applyAction(state, playerId, action) {
  if (state.status !== 'playing') {
    return { ok: false, error: 'Game is already finished.', state };
  }
  if (action?.type === 'SHUFFLE_FLEET') {
    if (state.moveCount > 0) {
      return { ok: false, error: 'Cannot reposition ships after firing starts!', state };
    }
    if (!state.fleets[playerId]) {
      return { ok: false, error: 'Unknown player.', state };
    }
    const next = structuredClone(state);
    next.fleets[playerId] = placeFleetRandomly();
    next.history.unshift({ seq: 0, type: 'info', text: 'Ship layout randomized!' });
    return { ok: true, state: next, event: { type: 'shuffle', text: 'Fleet shuffled' } };
  }
  if (!action || action.type !== 'FIRE') {
    return { ok: false, error: 'Unknown action.', state };
  }
  const actor = state.players[state.turnIndex];
  if (!actor || actor.id !== playerId) {
    return { ok: false, error: 'It is not your turn.', state };
  }
  const { r, c } = action;
  if (!Number.isInteger(r) || !Number.isInteger(c) || r < 0 || r >= GRID_SIZE || c < 0 || c >= GRID_SIZE) {
    return { ok: false, error: 'Invalid target coordinates.', state };
  }

  const key = `${r},${c}`;
  if (state.shots[playerId][key]) {
    return { ok: false, error: 'You already fired there!', state };
  }

  const next = structuredClone(state);
  const opp = next.players[1 - next.turnIndex];
  const oppFleet = next.fleets[opp.id];
  const coordLabel = `${'ABCDEFGH'[c]}${r + 1}`;
  next.moveCount += 1;

  let hitShip = null;
  for (const ship of oppFleet) {
    if (ship.cells.includes(key)) {
      ship.hits.push(key);
      hitShip = ship;
      break;
    }
  }

  if (hitShip) {
    next.shots[playerId][key] = 'hit';
    const sunk = hitShip.hits.length >= hitShip.size;
    const allSunk = oppFleet.every((s) => s.hits.length >= s.size);
    const note = `${actor.name} fired ${coordLabel} → ${sunk ? `SUNK ${hitShip.name}! 💥` : 'HIT! 🔥'}`;
    if (allSunk) {
      next.status = 'finished';
      next.winnerId = actor.id;
      next.history.unshift({ seq: next.moveCount, type: 'win', text: `${note} — ${actor.name} WINS!` });
      return { ok: true, state: next, event: { type: 'win', text: note } };
    }
    next.history.unshift({ seq: next.moveCount, type: 'capture', text: note });
    // Keep turn on hit!
    return { ok: true, state: next, event: { type: 'hit', text: note } };
  }

  next.shots[playerId][key] = 'miss';
  const note = `${actor.name} fired ${coordLabel} → Miss 💦`;
  next.history.unshift({ seq: next.moveCount, type: 'move', text: note });
  if (next.history.length > 16) next.history.length = 16;
  next.turnIndex = 1 - next.turnIndex;
  return { ok: true, state: next, event: { type: 'miss', text: note } };
}
