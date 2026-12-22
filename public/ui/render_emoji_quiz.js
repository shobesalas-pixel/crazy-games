/**
 * Pinoy Emoji Quiz Renderer — bouncing big emoji clues & quick 4-choice buttons!
 */

export function renderEmojiQuiz(container, ctx) {
  const { gameState, myId, isLocalMode, onAction } = ctx;
  const active = gameState.players[gameState.turnIndex];
  const winner = gameState.winnerId ? gameState.players.find((p) => p.id === gameState.winnerId) : null;
  const isFinished = gameState.status === 'finished';
  const r = !isFinished ? gameState.rounds[gameState.roundIndex] : null;
  const canAns = !isFinished && !active?.isBot && (isLocalMode || active?.id === myId);

  const bannerClass = winner ? 'turn-banner win' : 'turn-banner';
  const bannerText = winner
    ? `🏆 ${winner.name} wins Emoji Quiz!`
    : gameState.isDraw
    ? '🤝 Tied Score!'
    : `Clue ${gameState.roundIndex + 1}/${gameState.rounds.length} · <span style="color:${active.color}">●</span> ${active.name}`;

  container.innerHTML = `
    <div class="${bannerClass}">
      <div>${bannerText}</div>
      <div class="badge badge-sky">${r ? r.cat : 'Finished'}</div>
    </div>

    <div class="card" style="margin-top:12px;">
      <div class="pusoy-seats" style="margin-bottom:12px;">
        ${gameState.players.map((p, idx) => `
          <div class="pusoy-seat ${!isFinished && idx === gameState.turnIndex ? 'active' : ''}">
            <span><span class="color-dot" style="display:inline-block;width:10px;height:10px;background:${p.color};margin-right:6px;"></span><strong>${p.name}${p.isBot ? ' 🤖' : ''}</strong></span>
            <span class="badge badge-live">${p.score} pts</span>
          </div>
        `).join('')}
      </div>

      ${gameState.lastReveal ? `
        <div class="anim-pop" style="margin-bottom:10px;padding:7px 10px;border-radius:10px;font-size:12.5px;text-align:center;background:${gameState.lastReveal.correct ? 'rgba(16,185,129,0.2)' : 'rgba(239,68,68,0.18)'};">
          ${gameState.lastReveal.emojis} = <strong>${gameState.lastReveal.answer}</strong> (${gameState.lastReveal.correct ? '✅' : '❌'} ${gameState.lastReveal.playerName})
        </div>
      ` : ''}

      ${r ? `
        <div class="emoji-clue-box anim-bounce-in">${r.emojis}</div>
        <div class="quiz-grid">
          ${r.choices.map((ch, idx) => `
            <button type="button" class="quiz-btn" data-eans="${idx}" ${canAns ? '' : 'disabled'}>${ch}</button>
          `).join('')}
        </div>
      ` : '<div style="text-align:center;color:var(--muted);padding:12px;">All clues decoded! Rematch to play again!</div>'}
    </div>
  `;

  if (canAns) {
    container.querySelectorAll('[data-eans]').forEach((btn) => {
      btn.addEventListener('click', () => onAction({ type: 'ANSWER', choice: Number(btn.dataset.eans) }));
    });
  }
}
