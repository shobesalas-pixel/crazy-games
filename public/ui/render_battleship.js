/**
 * Interactive 8×8 Battleship Renderer (Enemy Radar + Your Fleet).
 */

import { GRID_SIZE } from '../shared/games/battleship.js';

const COLS = 'ABCDEFGH'.split('');

export function renderBattleship(container, ctx) {
  const { gameState, myId, isLocalMode, onAction } = ctx;
  const active = gameState.players[gameState.turnIndex];
  const winner = gameState.winnerId ? gameState.players.find((p) => p.id === gameState.winnerId) : null;
  const viewerId = isLocalMode ? gameState.players[0].id : myId;
  const enemy = gameState.players.find((p) => p.id !== viewerId) || gameState.players[1];
  const canFire = gameState.status === 'playing' && !active?.isBot && (isLocalMode || active?.id === myId);

  const myFleetCells = new Set();
  (gameState.fleets[viewerId] || []).forEach((s) => s.cells.forEach((k) => myFleetCells.add(k)));
  const myShots = gameState.shots[viewerId] || {};
  const enemyShots = gameState.shots[enemy.id] || {};
  const sunkEnemyCells = new Set();
  (gameState.fleets[enemy.id] || []).forEach((s) => {
    if (s.hits.length >= s.size) s.cells.forEach((k) => sunkEnemyCells.add(k));
  });

  const renderGrid = (interactive) => {
    let html = '<div class="bs-hdr"></div>' + COLS.map((c) => `<div class="bs-hdr">${c}</div>`).join('');
    for (let r = 0; r < GRID_SIZE; r++) {
      html += `<div class="bs-hdr">${r + 1}</div>`;
      for (let c = 0; c < GRID_SIZE; c++) {
        const k = `${r},${c}`;
        if (interactive) {
          const shot = myShots[k];
          const isSunk = sunkEnemyCells.has(k);
          html += `<button type="button" class="bs-cell ${shot || ''} ${isSunk ? 'sunk' : ''}" data-fire="${r},${c}" ${canFire && !shot ? '' : 'disabled'}>${shot === 'hit' ? '🔥' : shot === 'miss' ? '•' : ''}</button>`;
        } else {
          const shot = enemyShots[k];
          const hasShip = myFleetCells.has(k);
          html += `<div class="bs-cell ${hasShip ? 'ship' : ''} ${shot || ''}">${shot === 'hit' ? '💥' : shot === 'miss' ? '•' : hasShip ? '▪' : ''}</div>`;
        }
      }
    }
    return `<div class="bs-grid">${html}</div>`;
  };

  const enemyShipsLeft = (gameState.fleets[enemy.id] || []).filter((s) => s.hits.length < s.size).length;
  const bannerClass = winner ? 'turn-banner win' : 'turn-banner';
  const bannerText = winner
    ? `🏆 ${winner.name} sank all enemy ships!`
    : `Turn: <span style="color:${active.color}">●</span> ${active.name}${active.isBot ? ` (🤖 ${active.botLevel})` : ''}`;

  container.innerHTML = `
    <div class="${bannerClass}">
      <div>${bannerText}</div>
      <div class="badge badge-sky">Enemy Ships Left: ${enemyShipsLeft}/4</div>
    </div>

    <div class="bs-boards" style="margin-top:12px;">
      <div class="card">
        <div class="section-title"><span>🎯 Enemy Radar (Tap to Fire!)</span></div>
        ${renderGrid(true)}
      </div>
      <div class="card">
        <div class="section-title">
          <span>🛡 Your Fleet</span>
          ${gameState.moveCount === 0 && !winner ? `<button type="button" id="bsShuffleBtn" class="btn btn-sm btn-ghost">🔀 Shuffle Ships</button>` : ''}
        </div>
        ${renderGrid(false)}
      </div>
    </div>

    <div class="card" style="margin-top:12px;">
      <div class="section-title">Combat Log</div>
      <div class="log-list">
        ${gameState.history.map((h) => `<div class="log-item ${h.type}">${h.text}</div>`).join('')}
      </div>
    </div>
  `;

  container.querySelector('#bsShuffleBtn')?.addEventListener('click', () => {
    onAction({ type: 'SHUFFLE_FLEET' });
  });
  container.querySelectorAll('[data-fire]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const [r, c] = btn.dataset.fire.split(',').map(Number);
      onAction({ type: 'FIRE', r, c });
    });
  });
}
