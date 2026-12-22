/**
 * Interactive 7×6 Connect 4 Board Renderer with glowing winning line.
 */

import { ROWS, COLS, getValidColumns } from '../shared/games/connect4.js';

export function renderConnect4(container, ctx) {
  const { gameState, myId, isLocalMode, onAction } = ctx;
  const active = gameState.players[gameState.turnIndex];
  const winner = gameState.winnerId ? gameState.players.find((p) => p.id === gameState.winnerId) : null;
  const canDrop = gameState.status === 'playing' && !active?.isBot && (isLocalMode || active?.id === myId);
  const validCols = new Set(canDrop ? getValidColumns(gameState.board) : []);
  const winSet = new Set((gameState.winningCells || []).map(([r, c]) => `${r},${c}`));

  const bannerClass = winner ? 'turn-banner win' : 'turn-banner';
  const bannerText = winner
    ? `🏆 ${winner.name} wins Connect 4!`
    : gameState.isDraw
    ? '🤝 Board Full — Draw!'
    : `Turn: <span style="color:${active.color}">●</span> ${active.name}${active.isBot ? ` (🤖 ${active.botLevel})` : ''}`;

  let colsHtml = '';
  for (let c = 0; c < COLS; c++) {
    colsHtml += `<button type="button" class="c4-drop-btn" data-col="${c}" ${validCols.has(c) ? '' : 'disabled'}>▼</button>`;
  }

  let cellsHtml = '';
  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      const val = gameState.board[r][c];
      const isWin = winSet.has(`${r},${c}`);
      const isLast = gameState.lastDrop && gameState.lastDrop.r === r && gameState.lastDrop.c === c;
      cellsHtml += `
        <div class="c4-cell" data-dropcol="${c}">
          <div class="c4-disc ${val ? val.toLowerCase() : ''} ${isWin ? 'win' : ''} ${isLast ? 'last c4-fall' : ''}" ${isLast ? `style="--drop-rows:${r + 1};"` : ''}></div>
        </div>
      `;
    }
  }

  container.innerHTML = `
    <div class="${bannerClass}">
      <div>${bannerText}</div>
      <div class="badge badge-muted">Tap any column</div>
    </div>
    <div class="card" style="margin-top:12px;">
      <div class="c4-wrap">
        <div class="c4-arrows">${colsHtml}</div>
        <div class="c4-board">${cellsHtml}</div>
      </div>
      <div style="display:flex;justify-content:center;gap:14px;margin-top:12px;font-size:13px;">
        ${gameState.players.map((p) => `<span><span style="color:${p.color};">●</span> ${p.name}${p.isBot ? ' 🤖' : ''}</span>`).join('')}
      </div>
    </div>
  `;

  if (canDrop) {
    container.querySelectorAll('[data-col]').forEach((btn) => {
      btn.addEventListener('click', () => onAction({ type: 'DROP', col: Number(btn.dataset.col) }));
    });
    container.querySelectorAll('[data-dropcol]').forEach((cell) => {
      cell.addEventListener('click', () => {
        const c = Number(cell.dataset.dropcol);
        if (validCols.has(c)) onAction({ type: 'DROP', col: c });
      });
    });
  }
}
