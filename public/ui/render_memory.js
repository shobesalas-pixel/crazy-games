/**
 * Interactive 4×4 Memory Match (Pairs) Renderer.
 */

export function renderMemory(container, ctx) {
  const { gameState, myId, isLocalMode, onAction } = ctx;
  const active = gameState.players[gameState.turnIndex];
  const winner = gameState.winnerId ? gameState.players.find((p) => p.id === gameState.winnerId) : null;
  const canFlip = gameState.status === 'playing' && !active?.isBot && (isLocalMode || active?.id === myId);
  const flippedSet = new Set([...(gameState.flipped || []), ...(gameState.lastMismatch || [])]);

  const bannerClass = winner ? 'turn-banner win' : 'turn-banner';
  const bannerText = winner
    ? `🏆 ${winner.name} wins Memory Match!`
    : gameState.isDraw
    ? '🤝 Tied game!'
    : `Turn: <span style="color:${active.color}">●</span> ${active.name}${active.isBot ? ` (🤖 ${active.botLevel})` : ''}`;

  container.innerHTML = `
    <div class="${bannerClass}">
      <div>${bannerText}</div>
      <div class="badge badge-muted">Match = Go Again!</div>
    </div>

    <div class="card" style="margin-top:12px;">
      <div class="pusoy-seats" style="margin-bottom:12px;">
        ${gameState.players.map((p, idx) => `
          <div class="pusoy-seat ${idx === gameState.turnIndex && !winner ? 'active' : ''}">
            <span><span class="color-dot" style="display:inline-block;width:10px;height:10px;background:${p.color};margin-right:6px;"></span><strong>${p.name}${p.isBot ? ' 🤖' : ''}</strong></span>
            <span class="badge badge-live">${p.score} pts</span>
          </div>
        `).join('')}
      </div>

      <div class="mem-grid">
        ${gameState.deck.map((c) => {
          const isOpen = c.matched || flippedSet.has(c.idx);
          const isMismatch = (gameState.lastMismatch || []).includes(c.idx);
          return `
            <button type="button" class="mem-card ${isOpen ? 'open anim-disc-flip' : ''} ${c.matched ? 'matched anim-bounce-in' : ''} ${isMismatch ? 'mismatch' : ''}" data-mem="${c.idx}" ${!canFlip || c.matched || (gameState.flipped || []).includes(c.idx) ? 'disabled' : ''}>
              ${isOpen ? c.emoji : '👑'}
            </button>
          `;
        }).join('')}
      </div>
    </div>

    <div class="card" style="margin-top:12px;">
      <div class="section-title">Match Log</div>
      <div class="log-list">
        ${gameState.history.map((h) => `<div class="log-item ${h.type}">${h.text}</div>`).join('')}
      </div>
    </div>
  `;

  container.querySelectorAll('[data-mem]').forEach((btn) => {
    btn.addEventListener('click', () => onAction({ type: 'FLIP', index: Number(btn.dataset.mem) }));
  });
}
