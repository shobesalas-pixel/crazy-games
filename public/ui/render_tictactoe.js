/**
 * Interactive 3×3 Tic-Tac-Toe Board Renderer with scoreboard & win-line highlight.
 */

export function renderTicTacToe(container, ctx) {
  const { gameState, myId, isLocalMode, onAction } = ctx;
  const active = gameState.players[gameState.turnIndex];
  const winner = gameState.winnerId ? gameState.players.find((p) => p.id === gameState.winnerId) : null;
  const canPlay = gameState.status === 'playing' && !active?.isBot && (isLocalMode || active?.id === myId);
  const winSet = new Set(gameState.winningLine || []);

  const bannerClass = winner ? 'turn-banner win' : 'turn-banner';
  const bannerText = winner
    ? `🏆 ${winner.name} (${gameState.winnerMark}) wins!`
    : gameState.isDraw
    ? '🤝 Draw!'
    : `Turn: <strong>${active.mark}</strong> — ${active.name}${!isLocalMode && active.id === myId ? ' (YOU)' : ''}`;

  container.innerHTML = `
    <div class="${bannerClass}">
      <div>${bannerText}</div>
      <div class="badge badge-muted">Quick Test Game</div>
    </div>

    <div class="card" style="margin-top:12px;">
      <div class="score-row" style="margin-bottom:14px;">
        <div class="score-box">
          <div class="score-num" style="color:#38bdf8;">${gameState.scores.X}</div>
          <div class="score-lbl">X Wins</div>
        </div>
        <div class="score-box">
          <div class="score-num">${gameState.scores.draw}</div>
          <div class="score-lbl">Draws</div>
        </div>
        <div class="score-box">
          <div class="score-num" style="color:#f472b6;">${gameState.scores.O}</div>
          <div class="score-lbl">O Wins</div>
        </div>
      </div>

      <div class="ttt-board">
        ${gameState.board.map((val, idx) => {
          const cls = [
            'ttt-cell',
            val ? val.toLowerCase() : '',
            winSet.has(idx) ? 'win' : '',
          ].filter(Boolean).join(' ');
          return `<button class="${cls}" data-idx="${idx}" ${!canPlay || val !== null ? 'disabled' : ''}>${val || ''}</button>`;
        }).join('')}
      </div>

      <div style="text-align:center;margin-top:12px;font-size:12.5px;color:var(--muted);">
        ${gameState.players.map((p) => `${p.mark}: ${p.name}`).join('  •  ')}
      </div>
    </div>
  `;

  container.querySelectorAll('.ttt-cell').forEach((btn) => {
    btn.addEventListener('click', () => {
      onAction({ type: 'PLACE', index: Number(btn.dataset.idx) });
    });
  });
}
