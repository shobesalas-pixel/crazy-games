/**
 * Sungka (Classic Filipino Wooden Mancala) — pure 2-player engine.
 * Board layout:
 * - P0 (bottom, moves right->left or counter-clockwise): pits[0..6] -> head[0]
 * - P1 (top): pits[7..13] -> head[1]
 * Counter-clockwise track of 16 positions:
 *   0..6   (P0 pits, displayed left-to-right 0..6)
 *   7      (P0 head / Ulo)
 *   8..14  (P1 pits, displayed right-to-left above P0: 14..8)
 *   15     (P1 head / Ulo)
 * Rules:
 * - Each of the 14 pits starts with 7 shells (sigay). Both heads start at 0.
 * - Pick any non-empty pit on your side. Sow 1 shell counter-clockwise per slot, skipping opponent's head.
 * - If last shell lands in your own head -> extra turn!
 * - If last shell lands in an EMPTY pit on your side and opposite pit has shells -> CAPTURE (sunog!) both into your head!
 * - When one side runs completely empty, remaining shells on the other side go to that player's head, and highest head wins!
 */

export const P0_HEAD = 7;
export const P1_HEAD = 15;

export function createInitialState(players) {
  const p0 = players[0] || { id: 'p1', name: 'Player 1' };
  const p1 = players[1] || { id: 'p2', name: 'Player 2' };
  const slots = Array(16).fill(7);
  slots[P0_HEAD] = 0;
  slots[P1_HEAD] = 0;

  return {
    gameId: 'sungka',
    status: 'playing',
    players: [
      { id: p0.id, name: p0.name, side: 0, head: P0_HEAD, color: '#f59e0b', isBot: Boolean(p0.isBot), botLevel: p0.botLevel || null },
      { id: p1.id, name: p1.name, side: 1, head: P1_HEAD, color: '#38bdf8', isBot: Boolean(p1.isBot), botLevel: p1.botLevel || null },
    ],
    slots,
    turnIndex: 0,
    winnerId: null,
    isDraw: false,
    lastPit: null,
    moveCount: 0,
    history: [{ seq: 0, type: 'info', text: `Sungka started! ${p0.name} picks a house (bahay) with 7 shells.` }],
  };
}

export function getLegalPits(state, side = state.turnIndex) {
  const start = side === 0 ? 0 : 8;
  const pits = [];
  for (let i = start; i < start + 7; i++) {
    if (state.slots[i] > 0) pits.push(i);
  }
  return pits;
}

export function oppositePit(pit) {
  return 14 - pit;
}

export function applyAction(state, playerId, action) {
  if (state.status !== 'playing') {
    return { ok: false, error: 'Game is already finished.', state };
  }
  if (!action || action.type !== 'SOW') {
    return { ok: false, error: 'Unknown action.', state };
  }
  const actor = state.players[state.turnIndex];
  if (!actor || actor.id !== playerId) {
    return { ok: false, error: 'It is not your turn.', state };
  }

  const legal = getLegalPits(state, actor.side);
  const pit = action.pit;
  if (!legal.includes(pit)) {
    return { ok: false, error: 'Pick a non-empty pit on your side.', state };
  }

  const next = structuredClone(state);
  const oppHead = actor.side === 0 ? P1_HEAD : P0_HEAD;
  const ownHead = actor.head;
  const ownStart = actor.side === 0 ? 0 : 8;

  let shells = next.slots[pit];
  next.slots[pit] = 0;
  let pos = pit;
  while (shells > 0) {
    pos = (pos + 1) % 16;
    if (pos === oppHead) continue;
    next.slots[pos] += 1;
    shells -= 1;
  }

  next.lastPit = pit;
  next.moveCount += 1;
  let eventType = 'move';
  let note = `${actor.name} sowed from pit ${pit - ownStart + 1}`;
  let extraTurn = false;

  if (pos === ownHead) {
    extraTurn = true;
    eventType = 'bonus';
    note += ' → landed in Ulo! Extra turn!';
  } else if (pos >= ownStart && pos < ownStart + 7 && next.slots[pos] === 1) {
    const opp = oppositePit(pos);
    if (next.slots[opp] > 0) {
      const gained = next.slots[opp] + 1;
      next.slots[ownHead] += gained;
      next.slots[opp] = 0;
      next.slots[pos] = 0;
      eventType = 'capture';
      note += ` → SUNOG! Captured ${gained} shells!`;
    }
  }

  // Check if either side is empty
  const p0Rem = next.slots.slice(0, 7).reduce((a, b) => a + b, 0);
  const p1Rem = next.slots.slice(8, 15).reduce((a, b) => a + b, 0);
  if (p0Rem === 0 || p1Rem === 0) {
    next.slots[P0_HEAD] += p0Rem;
    next.slots[P1_HEAD] += p1Rem;
    for (let i = 0; i < 7; i++) { next.slots[i] = 0; next.slots[8 + i] = 0; }
    next.status = 'finished';
    if (next.slots[P0_HEAD] > next.slots[P1_HEAD]) {
      next.winnerId = next.players[0].id;
      note += ` — ${next.players[0].name} wins (${next.slots[P0_HEAD]}–${next.slots[P1_HEAD]})!`;
    } else if (next.slots[P1_HEAD] > next.slots[P0_HEAD]) {
      next.winnerId = next.players[1].id;
      note += ` — ${next.players[1].name} wins (${next.slots[P1_HEAD]}–${next.slots[P0_HEAD]})!`;
    } else {
      next.isDraw = true;
      note += ` — Draw (${next.slots[P0_HEAD]}–${next.slots[P1_HEAD]})!`;
    }
    eventType = 'win';
  } else if (!extraTurn) {
    next.turnIndex = 1 - next.turnIndex;
  }

  next.history.unshift({ seq: next.moveCount, type: eventType, text: note });
  if (next.history.length > 16) next.history.length = 16;

  return { ok: true, state: next, event: { type: eventType, text: note } };
}
