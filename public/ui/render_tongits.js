/**
 * Tong-its (Classic Pinoy Rummy) Renderer — private hand, melds, draw & discard!
 */

let selectedIds = new Set();

export function resetTongitsUi() {
  selectedIds = new Set();
}

export function renderTongits(container, ctx) {
  const { gameState, myId, isLocalMode, onAction } = ctx;
  const active = gameState.players[gameState.currentTurnIndex];
  const winner = gameState.winnerId ? gameState.players.find((p) => p.id === gameState.winnerId) : null;
  const isFinished = gameState.status === 'finished';
  const viewerId = isLocalMode ? gameState.players[0].id : myId;
  const canAct = !isFinished && !active?.isBot && (isLocalMode || active?.id === myId);
  const hand = isFinished ? (gameState.revealedHands?.[viewerId] || []) : (gameState.myHand || gameState.hands?.[viewerId] || []);
  const topDiscard = gameState.discard?.[gameState.discard.length - 1];

  const cardHtml = (c, sel = false, extra = '') => `
    <button type="button" class="playing-card ${c.red ? 'red' : 'black'} ${sel ? 'selected' : ''} ${extra}" data-ti-card="${c.id}">
      <span class="pc-rank">${c.rankChar}</span>
      <span class="pc-suit">${c.suitChar}</span>
      <span class="pc-center">${c.suitChar}</span>
    </button>
  `;

  const bannerClass = winner ? 'turn-banner win' : 'turn-banner';
  const bannerText = winner
    ? `🎉 TONG-ITS! ${winner.name} wins!`
    : `Turn: <span style="color:${active.color}">●</span> ${active.name} (${gameState.turnPhase.toUpperCase()})`;

  container.innerHTML = `
    <div class="${bannerClass}">
      <div>${bannerText}</div>
      <div class="badge badge-sky">Deck: ${gameState.deckCount ?? gameState.deck?.length ?? 0}</div>
    </div>

    <div class="card" style="margin-top:12px;">
      <div class="pusoy-seats" style="margin-bottom:12px;">
        ${gameState.players.map((p, idx) => `
          <div class="pusoy-seat ${!isFinished && idx === gameState.currentTurnIndex ? 'active' : ''}" style="flex-direction:column;align-items:flex-start;gap:4px;">
            <div style="display:flex;width:100%;justify-content:space-between;">
              <span><span class="color-dot" style="display:inline-block;width:10px;height:10px;background:${p.color};margin-right:5px;"></span><strong>${p.name}${p.isBot ? ' 🤖' : ''}</strong></span>
              <span class="badge badge-muted">${p.cardCount} cards</span>
            </div>
            ${(gameState.melds?.[p.id] || []).length > 0 ? `<div style="font-size:11px;color:var(--accent-bright);">Melds: ${gameState.melds[p.id].map((m) => `[${m.map((c) => c.rankChar + c.suitChar).join('')}]`).join(' ')}</div>` : ''}
          </div>
        `).join('')}
      </div>

      <div style="display:flex;justify-content:center;gap:14px;align-items:center;margin-bottom:12px;">
        <button type="button" id="tiDrawDeck" class="btn btn-sky btn-sm" ${canAct && gameState.turnPhase === 'draw' ? '' : 'disabled'}>🃏 Draw Deck</button>
        ${topDiscard ? `<button type="button" id="tiDrawDisc" class="playing-card mini ${topDiscard.red ? 'red' : 'black'} anim-card-pop" ${canAct && gameState.turnPhase === 'draw' ? '' : 'disabled'} title="Pick Top Discard"><span class="pc-rank">${topDiscard.rankChar}</span><span class="pc-suit">${topDiscard.suitChar}</span></button>` : ''}
        <button type="button" id="tiCallDraw" class="btn btn-ghost btn-sm" ${canAct ? '' : 'disabled'}>⚖ Call Draw</button>
      </div>

      <div class="pusoy-hand-area">
        <div class="cards-row hand" style="flex-wrap:wrap;gap:6px;margin-bottom:10px;">
          ${hand.map((c) => cardHtml(c, selectedIds.has(c.id), 'anim-card-pop')).join('')}
        </div>
        ${!isFinished ? `
          <div class="form-row" style="justify-content:center;">
            <button type="button" id="tiMeldBtn" class="btn btn-sky btn-sm" ${canAct && selectedIds.size >= 3 ? '' : 'disabled'}>✨ Drop Meld (${selectedIds.size})</button>
            <button type="button" id="tiDiscBtn" class="btn btn-primary btn-sm" ${canAct && gameState.turnPhase === 'discard' && selectedIds.size === 1 ? '' : 'disabled'}>Discard Selected (1)</button>
          </div>
        ` : ''}
      </div>
    </div>
  `;

  container.querySelectorAll('[data-ti-card]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const id = btn.dataset.tiCard;
      if (selectedIds.has(id)) selectedIds.delete(id);
      else selectedIds.add(id);
      renderTongits(container, ctx);
    });
  });
  container.querySelector('#tiDrawDeck')?.addEventListener('click', () => onAction({ type: 'DRAW_DECK' }));
  container.querySelector('#tiDrawDisc')?.addEventListener('click', () => onAction({ type: 'DRAW_DISCARD' }));
  container.querySelector('#tiCallDraw')?.addEventListener('click', () => onAction({ type: 'CALL_DRAW' }));
  container.querySelector('#tiMeldBtn')?.addEventListener('click', () => {
    const ids = [...selectedIds];
    selectedIds.clear();
    onAction({ type: 'MELD', cardIds: ids });
  });
  container.querySelector('#tiDiscBtn')?.addEventListener('click', () => {
    const [cardId] = [...selectedIds];
    selectedIds.clear();
    onAction({ type: 'DISCARD', cardId });
  });
}
