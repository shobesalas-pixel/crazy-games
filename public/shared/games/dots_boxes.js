/**
 * Dots & Boxes — pure 2–4 player classic notebook game (4×4 boxes = 5×5 dots).
 * Completing a box awards +1 point and grants an extra turn!
 */

export const BOX_SIZE = 4; // 4×4 boxes

export function createInitialState(players) {
  const active = players.slice(0, 4);
  return {
    gameId: 'dots_boxes',
    status: 'playing',
    players: active.map((p, idx) => ({
      id: p.id, name: p.name, color: p.color, seat: idx,
      score: 0, isBot: Boolean(p.isBot), botLevel: p.botLevel || null,
    })),
    hEdges: Array.from({ length: BOX_SIZE + 1 }, () => Array(BOX_SIZE).fill(null)),
    vEdges: Array.from({ length: BOX_SIZE }, () => Array(BOX_SIZE + 1).fill(null)),
    boxes: Array.from({ length: BOX_SIZE }, () => Array(BOX_SIZE).fill(null)),
    turnIndex: 0,
    lastEdge: null,
    lastClaimed: [],
    winnerId: null,
    isDraw: false,
    moveCount: 0,
    history: [{ seq: 0, type: 'info', text: 'Dots & Boxes started! Close a box to score + go again!' }],
  };
}

export function getAvailableEdges(state) {
  const list = [];
  for (let r = 0; r <= BOX_SIZE; r++) {
    for (let c = 0; c < BOX_SIZE; c++) {
      if (!state.hEdges[r][c]) list.push({ orient: 'h', r, c });
    }
  }
  for (let r = 0; r < BOX_SIZE; r++) {
    for (let c = 0; c <= BOX_SIZE; c++) {
      if (!state.vEdges[r][c]) list.push({ orient: 'v', r, c });
    }
  }
  return list;
}

function isBoxComplete(next, br, bc) {
  return Boolean(
    next.hEdges[br][bc] &&
    next.hEdges[br + 1][bc] &&
    next.vEdges[br][bc] &&
    next.vEdges[br][bc + 1]
  );
}

export function applyAction(state, playerId, action) {
  if (state.status !== 'playing') return { ok: false, error: 'Game is already finished.', state };
  if (!action || action.type !== 'DRAW_EDGE') return { ok: false, error: 'Unknown action.', state };
  const actor = state.players[state.turnIndex];
  if (!actor || actor.id !== playerId) return { ok: false, error: 'It is not your turn.', state };

  const { orient, r, c } = action;
  if (orient !== 'h' && orient !== 'v') return { ok: false, error: 'Invalid edge orientation.', state };

  if (orient === 'h') {
    if (r < 0 || r > BOX_SIZE || c < 0 || c >= BOX_SIZE || state.hEdges[r][c]) {
      return { ok: false, error: 'Line already drawn or out of bounds.', state };
    }
  } else {
    if (r < 0 || r >= BOX_SIZE || c < 0 || c > BOX_SIZE || state.vEdges[r][c]) {
      return { ok: false, error: 'Line already drawn or out of bounds.', state };
    }
  }

  const next = structuredClone(state);
  if (orient === 'h') next.hEdges[r][c] = actor.id;
  else next.vEdges[r][c] = actor.id;
  next.lastEdge = { orient, r, c };
  next.moveCount += 1;

  const claimed = [];
  for (let br = 0; br < BOX_SIZE; br++) {
    for (let bc = 0; bc < BOX_SIZE; bc++) {
      if (!next.boxes[br][bc] && isBoxComplete(next, br, bc)) {
        next.boxes[br][bc] = actor.id;
        claimed.push([br, bc]);
      }
    }
  }
  next.lastClaimed = claimed;

  if (claimed.length > 0) {
    next.players[next.turnIndex].score += claimed.length;
    next.history.unshift({ seq: next.moveCount, type: 'capture', text: `${actor.name} closed ${claimed.length} box(es)! (+${claimed.length}, go again!)` });
  } else {
    next.turnIndex = (next.turnIndex + 1) % next.players.length;
  }
  if (next.history.length > 14) next.history.length = 14;

  const allDone = next.boxes.every((row) => row.every(Boolean));
  if (allDone) {
    next.status = 'finished';
    const sorted = next.players.slice().sort((a, b) => b.score - a.score);
    if (sorted.length > 1 && sorted[0].score === sorted[1].score) next.isDraw = true;
    else next.winnerId = sorted[0].id;
    next.history.unshift({ seq: next.moveCount, type: 'win', text: next.isDraw ? '🤝 Dots & Boxes draw!' : `🏆 ${sorted[0].name} wins Dots & Boxes!` });
    return { ok: true, state: next, event: { type: 'win', text: next.history[0].text } };
  }

  return { ok: true, state: next, event: { type: claimed.length ? 'box' : 'move', text: 'Line drawn' } };
}
