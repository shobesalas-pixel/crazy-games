/**
 * Pinoy Henyo / Charades Renderer — live countdown timer + Oo / Hindi / Pwede controls!
 */

let henyoTimer = null;

export function renderPinoyHenyo(container, ctx) {
  const { gameState, myId, isLocalMode, onAction } = ctx;
  const guesser = gameState.players[gameState.turnIndex];
  const winner = gameState.winnerId ? gameState.players.find((p) => p.id === gameState.winnerId) : null;
  const isFinished = gameState.status === 'finished';
  const showWord = isLocalMode || myId !== guesser?.id || isFinished;

  if (henyoTimer) { clearInterval(henyoTimer); henyoTimer = null; }
  const leftSec = () => Math.max(0, 90 - Math.floor((Date.now() - (gameState.startedAt || Date.now())) / 1000));

  const bannerClass = winner ? 'turn-banner win' : 'turn-banner';
  const bannerText = winner
    ? `🏆 ${winner.name} wins Pinoy Henyo!`
    : gameState.isDraw
    ? '🤝 Tied Score!'
    : `Round ${gameState.round}/${gameState.maxRounds} · Guesser: <span style="color:${guesser.color}">●</span> ${guesser.name}`;

  container.innerHTML = `
    <div class="${bannerClass}">
      <div>${bannerText}</div>
      <div class="badge badge-bridge" id="henyoClock">⏱ ${leftSec()}s</div>
    </div>

    <div class="card" style="margin-top:12px;text-align:center;">
      <div class="pusoy-seats" style="margin-bottom:12px;">
        ${gameState.players.map((p, idx) => `
          <div class="pusoy-seat ${!isFinished && idx === gameState.turnIndex ? 'active' : ''}">
            <span><span class="color-dot" style="display:inline-block;width:10px;height:10px;background:${p.color};margin-right:6px;"></span><strong>${p.name}</strong></span>
            <span class="badge badge-live">${p.score} pts</span>
          </div>
        `).join('')}
      </div>

      <div class="badge badge-sky" style="margin-bottom:8px;">Category: ${gameState.category}</div>
      <div class="emoji-clue-box anim-bounce-in" style="font-size:34px;letter-spacing:2px;">
        ${showWord ? gameState.secretWord : '🙈 GUESS ME!'}
      </div>

      ${!isFinished ? `
        <div class="form-row" style="justify-content:center;margin-bottom:10px;">
          <button type="button" class="btn btn-sm btn-primary" data-hclue="OO">✅ OO</button>
          <button type="button" class="btn btn-sm btn-danger" data-hclue="HINDI">❌ HINDI</button>
          <button type="button" class="btn btn-sm btn-sky" data-hclue="PWEDE">🤔 PWEDE</button>
        </div>
        <div class="form-row" style="justify-content:center;">
          <button type="button" id="hGotIt" class="btn btn-primary" style="flex:1;">🎉 Got It! (+10 pts)</button>
          <button type="button" id="hSkip" class="btn btn-ghost">⏭ Skip</button>
        </div>
        <div style="display:flex;gap:6px;flex-wrap:wrap;justify-content:center;margin-top:10px;">
          ${gameState.clues.map((c) => `<span class="badge ${c.label === 'OO' ? 'badge-live' : c.label === 'HINDI' ? 'badge-danger' : 'badge-sky'} anim-pop">${c.label}</span>`).join('')}
        </div>
      ` : ''}
    </div>
  `;

  if (!isFinished) {
    henyoTimer = setInterval(() => {
      const el = document.getElementById('henyoClock');
      if (!el) { clearInterval(henyoTimer); henyoTimer = null; return; }
      const s = leftSec();
      el.textContent = `⏱ ${s}s`;
      if (s === 0) { clearInterval(henyoTimer); henyoTimer = null; }
    }, 500);
  }

  container.querySelectorAll('[data-hclue]').forEach((b) => {
    b.addEventListener('click', () => onAction({ type: 'CLUE', label: b.dataset.hclue }));
  });
  container.querySelector('#hGotIt')?.addEventListener('click', () => onAction({ type: 'GOT_IT' }));
  container.querySelector('#hSkip')?.addEventListener('click', () => onAction({ type: 'PASS_WORD' }));
}
