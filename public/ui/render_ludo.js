/**
 * Classic 15×15 Ludo Board Renderer with safe stars, colored yards, home stretches,
 * clickable highlighted tokens, animated die, and bot-aware turn banner.
 */

import { SAFE_ABS_SQUARES, FINISH_STEP, toAbsIndex } from '../shared/games/ludo.js';

const DIE_FACES = ['🎲', '⚀', '⚁', '⚂', '⚃', '⚄', '⚅'];

// 52-square clockwise outer track mapped to 15×15 (row, col)
const OUTER_COORDS = [
  [6, 1], [6, 2], [6, 3], [6, 4], [6, 5],
  [5, 6], [4, 6], [3, 6], [2, 6], [1, 6], [0, 6],
  [0, 7],
  [0, 8], [1, 8], [2, 8], [3, 8], [4, 8], [5, 8],
  [6, 9], [6, 10], [6, 11], [6, 12], [6, 13], [6, 14],
  [7, 14],
  [8, 14], [8, 13], [8, 12], [8, 11], [8, 10], [8, 9],
  [9, 8], [10, 8], [11, 8], [12, 8], [13, 8], [14, 8],
  [14, 7],
  [14, 6], [13, 6], [12, 6], [11, 6], [10, 6], [9, 6],
  [8, 5], [8, 4], [8, 3], [8, 2], [8, 1], [8, 0],
  [7, 0],
  [6, 0],
];

const HOME_LANES = {
  red: [[7, 1], [7, 2], [7, 3], [7, 4], [7, 5]],
  green: [[1, 7], [2, 7], [3, 7], [4, 7], [5, 7]],
  yellow: [[7, 13], [7, 12], [7, 11], [7, 10], [7, 9]],
  blue: [[13, 7], [12, 7], [11, 7], [10, 7], [9, 7]],
};

const YARD_SPOTS = {
  red: [[1.5, 1.5], [1.5, 3.5], [3.5, 1.5], [3.5, 3.5]],
  green: [[1.5, 10.5], [1.5, 12.5], [3.5, 10.5], [3.5, 12.5]],
  yellow: [[10.5, 10.5], [10.5, 12.5], [12.5, 10.5], [12.5, 12.5]],
  blue: [[10.5, 1.5], [10.5, 3.5], [12.5, 1.5], [12.5, 3.5]],
};

const FINISH_SPOTS = {
  red: [7, 6.2],
  green: [6.2, 7],
  yellow: [7, 7.8],
  blue: [7.8, 7],
};

function tokenGridPos(player, tokenIdx, relPos) {
  if (relPos === -1) {
    const [r, c] = YARD_SPOTS[player.colorId][tokenIdx];
    return { x: ((c + 0.5) / 15) * 100, y: ((r + 0.5) / 15) * 100 };
  }
  if (relPos === FINISH_STEP) {
    const [r, c] = FINISH_SPOTS[player.colorId];
    return { x: ((c + 0.5) / 15) * 100, y: ((r + 0.5) / 15) * 100 };
  }
  if (relPos >= 51) {
    const lane = HOME_LANES[player.colorId];
    const [r, c] = lane[relPos - 51];
    return { x: ((c + 0.5) / 15) * 100, y: ((r + 0.5) / 15) * 100 };
  }
  const abs = toAbsIndex(player.start, relPos);
  const [r, c] = OUTER_COORDS[abs];
  return { x: ((c + 0.5) / 15) * 100, y: ((r + 0.5) / 15) * 100 };
}

function buildStaticGridHtml() {
  const outerMap = new Map(OUTER_COORDS.map(([r, c], idx) => [`${r},${c}`, idx]));
  let html = '';
  for (let r = 0; r < 15; r++) {
    for (let c = 0; c < 15; c++) {
      const key = `${r},${c}`;
      let cls = 'ludo-cell';
      let content = '';
      const outerIdx = outerMap.get(key);

      if (r < 6 && c < 6) cls += ' yard-red';
      else if (r < 6 && c > 8) cls += ' yard-green';
      else if (r > 8 && c > 8) cls += ' yard-yellow';
      else if (r > 8 && c < 6) cls += ' yard-blue';
      else if (r >= 6 && r <= 8 && c >= 6 && c <= 8) cls += ' center-home';
      else if (r === 7 && c >= 1 && c <= 5) cls += ' lane-red';
      else if (c === 7 && r >= 1 && r <= 5) cls += ' lane-green';
      else if (r === 7 && c >= 9 && c <= 13) cls += ' lane-yellow';
      else if (c === 7 && r >= 9 && r <= 13) cls += ' lane-blue';
      else if (outerIdx !== undefined) {
        cls += ' track';
        if (outerIdx === 0) cls += ' lane-red';
        else if (outerIdx === 13) cls += ' lane-green';
        else if (outerIdx === 26) cls += ' lane-yellow';
        else if (outerIdx === 39) cls += ' lane-blue';
        if (SAFE_ABS_SQUARES.has(outerIdx)) content = '★';
      }

      if (r === 7 && c === 7) content = '🏆';
      html += `<div class="${cls}">${content}</div>`;
    }
  }
  return html;
}

const STATIC_GRID = buildStaticGridHtml();

export function renderLudo(container, ctx) {
  const { gameState, myId, isLocalMode, onAction } = ctx;
  const active = gameState.players[gameState.currentTurnIndex];
  const winner = gameState.winnerId ? gameState.players.find((p) => p.id === gameState.winnerId) : null;
  const isHumanTurn =
    gameState.status === 'playing' &&
    !active?.isBot &&
    (isLocalMode || active?.id === myId);
  const canRoll = isHumanTurn && gameState.phase === 'roll';
  const canMoveToken = isHumanTurn && gameState.phase === 'move';
  const validSet = new Set(canMoveToken ? gameState.validTokenIndices : []);

  // Group tokens that overlap slightly
  const tokensMarkup = [];
  const buckets = new Map();
  gameState.players.forEach((p) => {
    p.tokens.forEach((relPos, tIdx) => {
      const pos = tokenGridPos(p, tIdx, relPos);
      const bKey = `${pos.x.toFixed(0)},${pos.y.toFixed(0)}`;
      if (!buckets.has(bKey)) buckets.set(bKey, []);
      buckets.get(bKey).push({ p, tIdx, pos });
    });
  });

  const offsets = [[0, 0], [-1.7, -1.4], [1.7, -1.4], [-1.7, 1.4], [1.7, 1.4]];
  for (const group of buckets.values()) {
    group.forEach(({ p, tIdx, pos }, i) => {
      const [ox, oy] = group.length === 1 ? [0, 0] : offsets[i % offsets.length];
      const selectable = p.id === active.id && validSet.has(tIdx);
      const isLastTok = gameState.lastMove && gameState.lastMove.playerId === p.id && gameState.lastMove.tokenIndex === tIdx;
      tokensMarkup.push(`
        <button
          type="button"
          class="ludo-token ${selectable ? 'selectable' : ''} ${isLastTok ? 'anim-bounce-in' : ''}"
          data-token="${tIdx}"
          style="left:${(pos.x + ox).toFixed(2)}%;top:${(pos.y + oy).toFixed(2)}%;background:${p.color};"
          ${selectable ? '' : 'disabled'}
          title="${p.name} Token ${tIdx + 1}"
        >${tIdx + 1}</button>
      `);
    });
  }

  const bannerClass = winner ? 'turn-banner win' : 'turn-banner';
  const bannerText = winner
    ? `🏆 ${winner.name} wins Ludo!`
    : `Turn: <span style="color:${active.color}">●</span> ${active.name}${active.isBot ? ` (🤖 ${active.botLevel})` : ''}${gameState.phase === 'move' ? ' — Pick a glowing token!' : ''}`;

  container.innerHTML = `
    <div class="${bannerClass}">
      <div>${bannerText}</div>
      <div class="badge badge-muted">Roll 6 to enter · ★ Safe</div>
    </div>

    <div class="game-layout" style="margin-top:12px;">
      <div class="board-wrap">
        <div class="ludo-board">
          <div class="ludo-grid">${STATIC_GRID}</div>
          <div class="ludo-tokens">${tokensMarkup.join('')}</div>
        </div>
      </div>

      <div style="display:flex;flex-direction:column;gap:12px;">
        <div class="card dice-box">
          <div class="die-face">${DIE_FACES[gameState.dice || 0]}</div>
          <button id="ludoRollBtn" class="btn btn-primary" style="width:100%;" ${canRoll ? '' : 'disabled'}>
            ${winner
              ? 'Match Finished'
              : active.isBot
              ? `🤖 ${active.name} thinking…`
              : gameState.phase === 'move'
              ? 'Tap a glowing token!'
              : canRoll
              ? `🎲 Roll Dice (${active.name})`
              : `Waiting for ${active.name}…`}
          </button>
        </div>

        <div class="card">
          <div class="section-title">Progress</div>
          <div style="display:flex;flex-direction:column;gap:6px;">
            ${gameState.players.map((p, idx) => {
              const homeCount = p.tokens.filter((t) => t === FINISH_STEP).length;
              return `
                <div class="player-chip" style="${idx === gameState.currentTurnIndex && !winner ? 'border-color:var(--accent);' : ''}">
                  <div class="player-info">
                    <span class="color-dot" style="background:${p.color};"></span>
                    <span class="player-name">${p.name}${p.isBot ? ' 🤖' : ''}</span>
                  </div>
                  <span class="badge badge-muted">🏁 ${homeCount}/4</span>
                </div>
              `;
            }).join('')}
          </div>
        </div>

        <div class="card">
          <div class="section-title">Move Log</div>
          <div class="log-list">
            ${gameState.history.map((h) => `<div class="log-item ${h.type}">${h.text}</div>`).join('')}
          </div>
        </div>
      </div>
    </div>
  `;

  container.querySelector('#ludoRollBtn')?.addEventListener('click', () => {
    onAction({ type: 'ROLL_DICE' });
  });

  container.querySelectorAll('[data-token]').forEach((btn) => {
    btn.addEventListener('click', () => {
      if (!canMoveToken) return;
      onAction({ type: 'MOVE_TOKEN', tokenIndex: Number(btn.dataset.token) });
    });
  });
}
