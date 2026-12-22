/**
 * Interactive 5×5 SOS Grid Renderer with letter toggle & glowing SOS line highlights!
 */

import { SOS_SIZE } from '../shared/games/sos.js';

let chosenLetter = 'S';

export function renderSos(container, ctx) {
  const { gameState, myId, isLocalMode, onAction } = ctx;
  const active = gameState.players[gameState.turnIndex];
  const winner = gameState.winnerId ? gameState.players.find((p) => p.id === gameState.winnerId) : null;
  const canMove = gameState.status === 'playing' && !active?.isBot && (isLocalMode || active?.id === myId);
  const hlSet = new Set();
  (gameState.lastLines || []).forEach((line) => line.forEach(([r, c]) => hlSet.add(`${r},${c}`)));

  const bannerClass = winner ? 'turn-banner win' : 'turn-banner';
  const bannerText = winner
    ? `🏆 ${winner.name} wins SOS!`
    : gameState.isDraw
    ? '🤝 Tied game!'
    : `Turn: <span style="color:${active.color}">●</span> ${active.name}${active.isBot ? ` (🤖 ${active.botLevel})` : ''}`;

  container.innerHTML = `
    <div class="${bannerClass}">
      <div>${bannerText}</div>
      <div class="badge badge-muted">Form S-O-S = +1 &amp; go again</div>
    </div>

    <div class="card" style="margin-top:12px;">
      <div class="pusoy-seats" style="margin-bottom:10px;">
        ${gameState.players.map((p, idx) => `
          <div class="pusoy-seat ${idx === gameState.turnIndex && !winner ? 'active' : ''}">
            <span><span class="color-dot" style="display:inline-block;width:10px;height:10px;background:${p.color};margin-right:6px;"></span><strong>${p.name}${p.isBot ? ' 🤖' : ''}</strong></span>
            <span class="badge badge-live">${p.score} SOS</span>
          </div>
        `).join('')}
      </div>

      <div class="bot-level-row" style="max-width:220px;margin:0 auto 12px;">
        <button type="button" class="bot-pill ${chosenLetter === 'S' ? 'active' : ''}" data-sos-let="S">Place <strong>S</strong></button>
        <button type="button" class="bot-pill ${chosenLetter === 'O' ? 'active' : ''}" data-sos-let="O">Place <strong>O</strong></button>
      </div>

      <div class="sos-grid">
        ${Array.from({ length: SOS_SIZE }, (_, r) =>
          Array.from({ length: SOS_SIZE }, (_, c) => {
            const val = gameState.board[r][c];
            const isLast = gameState.lastMove && gameState.lastMove.r === r && gameState.lastMove.c === c;
            const isHl = hlSet.has(`${r},${c}`);
            return `<button type="button" class="sos-cell ${isHl ? 'sos-hit' : ''} ${isLast ? 'anim-bounce-in' : ''}" data-sos="${r},${c}" ${val || !canMove ? 'disabled' : ''}>${val || ''}</button>`;
          }).join('')
        ).join('')}
      </div>
    </div>
  `;

  container.querySelectorAll('[data-sos-let]').forEach((btn) => {
    btn.addEventListener('click', () => {
      chosenLetter = btn.dataset.sosLet;
      renderSos(container, ctx);
    });
  });
  if (canMove) {
    container.querySelectorAll('[data-sos]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const [r, c] = btn.dataset.sos.split(',').map(Number);
        onAction({ type: 'PLACE_SOS', r, c, letter: chosenLetter });
      });
    });
  }
}
