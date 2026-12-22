/**
 * Reaction Duel / Tap Race Renderer — blazing-fast GREEN reflex buzzer!
 */

let duelTimer = null;

export function renderReactionDuel(container, ctx) {
  const { gameState, myId, isLocalMode, onAction } = ctx;
  const winner = gameState.winnerId ? gameState.players.find((p) => p.id === gameState.winnerId) : null;
  const isFinished = gameState.status === 'finished';
  const isGo = gameState.signal === 'go';

  if (duelTimer) { clearTimeout(duelTimer); duelTimer = null; }

  const bannerClass = winner ? 'turn-banner win' : 'turn-banner';
  const bannerText = winner
    ? `🏆 ${winner.name} wins Reaction Duel!`
    : `Round ${gameState.round} · First to ${gameState.targetScore}!`;

  container.innerHTML = `
    <div class="${bannerClass}">
      <div>${bannerText}</div>
      <div class="badge badge-sky">${gameState.lastWinnerName ? `Last: ${gameState.lastWinnerName}` : 'Reflex Battle'}</div>
    </div>

    <div class="card" style="margin-top:12px;text-align:center;">
      <div class="pusoy-seats" style="margin-bottom:14px;">
        ${gameState.players.map((p) => `
          <div class="pusoy-seat">
            <span><span class="color-dot" style="display:inline-block;width:10px;height:10px;background:${p.color};margin-right:6px;"></span><strong>${p.name}${p.isBot ? ' 🤖' : ''}</strong></span>
            <span class="badge badge-live">${p.score}/${gameState.targetScore}</span>
          </div>
        `).join('')}
      </div>

      ${!isFinished ? `
        <button type="button" id="duelPad" class="duel-pad ${isGo ? 'go anim-bounce-in' : 'wait'}">
          ${isGo ? '⚡ TAP NOW!! ⚡' : 'WAIT FOR GREEN…'}
        </button>
        ${!isGo ? `<div style="margin-top:8px;font-size:12px;color:var(--muted);">Get ready… tapping early gives opponent +1!</div>` : ''}
      ` : '<div style="font-size:16px;padding:14px;color:var(--accent-bright);font-weight:900;">GG! Hit Rematch for another duel!</div>'}
    </div>
  `;

  if (!isFinished && !isGo) {
    duelTimer = setTimeout(() => {
      if (document.getElementById('duelPad')) {
        onAction({ type: 'GREEN' });
      }
    }, 1200 + Math.floor(Math.random() * 1900));
  }

  container.querySelector('#duelPad')?.addEventListener('click', () => {
    onAction({ type: 'TAP' });
  });
}
