/**
 * Pinoy Trivia / Quiz Show Renderer — animated question slide-in & streak badges!
 */

export function renderTrivia(container, ctx) {
  const { gameState, myId, isLocalMode, onAction } = ctx;
  const active = gameState.players[gameState.turnIndex];
  const winner = gameState.winnerId ? gameState.players.find((p) => p.id === gameState.winnerId) : null;
  const isFinished = gameState.status === 'finished';
  const q = !isFinished ? gameState.questions[gameState.roundIndex] : null;
  const canAns = !isFinished && !active?.isBot && (isLocalMode || active?.id === myId);

  const bannerClass = winner ? 'turn-banner win' : 'turn-banner';
  const bannerText = winner
    ? `🏆 ${winner.name} wins Pinoy Trivia!`
    : gameState.isDraw
    ? '🤝 Tied Quiz Score!'
    : `Round ${gameState.roundIndex + 1}/${gameState.questions.length} · <span style="color:${active.color}">●</span> ${active.name}`;

  container.innerHTML = `
    <div class="${bannerClass}">
      <div>${bannerText}</div>
      <div class="badge badge-sky">${q ? q.cat : 'Final Results'}</div>
    </div>

    <div class="card" style="margin-top:12px;">
      <div class="pusoy-seats" style="margin-bottom:12px;">
        ${gameState.players.map((p, idx) => `
          <div class="pusoy-seat ${!isFinished && idx === gameState.turnIndex ? 'active' : ''}">
            <span><span class="color-dot" style="display:inline-block;width:10px;height:10px;background:${p.color};margin-right:6px;"></span><strong>${p.name}${p.isBot ? ' 🤖' : ''}</strong>${p.streak >= 2 ? ' 🔥' : ''}</span>
            <span class="badge badge-live">${p.score} pts</span>
          </div>
        `).join('')}
      </div>

      ${gameState.lastReveal ? `
        <div class="anim-pop" style="margin-bottom:12px;padding:8px 12px;border-radius:10px;font-size:12.5px;background:${gameState.lastReveal.correct ? 'rgba(16,185,129,0.2)' : 'rgba(239,68,68,0.18)'};border:1px solid ${gameState.lastReveal.correct ? '#10b981' : '#ef4444'};">
          ${gameState.lastReveal.correct ? `✅ ${gameState.lastReveal.playerName} +${gameState.lastReveal.pts} pts!` : `❌ ${gameState.lastReveal.playerName} missed — Ans: <strong>${gameState.lastReveal.correctChoice}</strong>`}
        </div>
      ` : ''}

      ${q ? `
        <div class="quiz-card anim-pop">
          <div style="font-size:18px;font-weight:800;line-height:1.4;margin-bottom:14px;text-align:center;">${q.q}</div>
          <div class="quiz-grid">
            ${q.choices.map((ch, idx) => `
              <button type="button" class="quiz-btn" data-tans="${idx}" ${canAns ? '' : 'disabled'}>
                <span class="badge badge-muted">${'ABCD'[idx]}</span>
                <span>${ch}</span>
              </button>
            `).join('')}
          </div>
        </div>
      ` : `<div style="text-align:center;font-size:15px;color:var(--muted);padding:14px;">Quiz complete! Hit Rematch for fresh questions!</div>`}
    </div>
  `;

  if (canAns) {
    container.querySelectorAll('[data-tans]').forEach((btn) => {
      btn.addEventListener('click', () => onAction({ type: 'ANSWER', choice: Number(btn.dataset.tans) }));
    });
  }
}
