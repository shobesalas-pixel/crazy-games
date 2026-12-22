/**
 * Interactive 8×8 Reversi / Othello Renderer with legal hints & 3D disc flip animations!
 */

import { REV_SIZE, getLegalMoves } from '../shared/games/reversi.js';

export function renderReversi(container, ctx) {
  const { gameState, myId, isLocalMode, onAction } = ctx;
  const active = gameState.players[gameState.turnIndex];
  const winner = gameState.winnerId ? gameState.players.find((p) => p.id === gameState.winnerId) : null;
  const canMove = gameState.status === 'playing' && !active?.isBot && (isLocalMode || active?.id === myId);
  const legal = canMove ? getLegalMoves(gameState.board, active.disc) : [];
  const legalSet = new Set(legal.map((m) => `${m.r},${m.c}`));
  const flipSet = new Set((gameState.lastFlips || []).map(([r, c]) => `${r},${c}`));

  const bannerClass = winner ? 'turn-banner win' : 'turn-banner';
  const bannerText = winner
    ? `🏆 ${winner.name} wins Reversi (${gameState.counts.b}–${gameState.counts.w})!`
    : gameState.isDraw
    ? `🤝 Draw (${gameState.counts.b}–${gameState.counts.w})!`
    : `Turn: ${active.disc === 'b' ? '⚫' : '⚪'} ${active.name}${active.isBot ? ` (🤖 ${active.botLevel})` : ''}`;

  container.innerHTML = `
    <div class="${bannerClass}">
      <div>${bannerText}</div>
      <div class="badge badge-live">⚫ ${gameState.counts.b}  ·  ⚪ ${gameState.counts.w}</div>
    </div>

    <div class="card" style="margin-top:12px;">
      <div class="rev-grid">
        ${Array.from({ length: REV_SIZE }, (_, r) =>
          Array.from({ length: REV_SIZE }, (_, c) => {
            const val = gameState.board[r][c];
            const isLegal = legalSet.has(`${r},${c}`);
            const isFlip = flipSet.has(`${r},${c}`);
            const isLast = gameState.lastMove && gameState.lastMove.r === r && gameState.lastMove.c === c;
            return `
              <button type="button" class="rev-cell ${isLegal ? 'legal' : ''}" data-rev="${r},${c}" ${isLegal ? '' : 'disabled'}>
                ${val ? `<span class="rev-disc ${val} ${isFlip ? 'anim-disc-flip' : ''} ${isLast ? 'anim-bounce-in' : ''}"></span>` : isLegal ? '<span class="rev-hint"></span>' : ''}
              </button>
            `;
          }).join('')
        ).join('')}
      </div>
    </div>
  `;

  if (canMove) {
    container.querySelectorAll('[data-rev]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const [r, c] = btn.dataset.rev.split(',').map(Number);
        onAction({ type: 'PLACE_REV', r, c });
      });
    });
  }
}
