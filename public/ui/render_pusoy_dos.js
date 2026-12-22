/**
 * Interactive Pusoy Dos Card Table Renderer.
 * Supports private server-filtered hands (LAN) and a pass-the-phone privacy curtain (Pass & Play).
 */

import { evaluateCombo, canBeat } from '../shared/games/pusoy_dos.js';

let selectedIds = new Set();
let lastTurnKey = '';
let localRevealOwner = null;

export function resetPusoyUi() {
  selectedIds = new Set();
  lastTurnKey = '';
  localRevealOwner = null;
}

function renderCardHtml(card, opts = {}) {
  const cls = [
    'playing-card',
    card.color,
    opts.selected ? 'selected' : '',
    opts.mini ? 'mini' : '',
  ].filter(Boolean).join(' ');
  return `
    <button type="button" class="${cls}" ${opts.cardId ? `data-card="${card.id}"` : ''} ${opts.interactive ? '' : 'tabindex="-1"'}>
      <span class="pc-rank">${card.label}</span>
      <span class="pc-suit">${card.suitSymbol}</span>
      <span class="pc-center">${card.suitSymbol}</span>
    </button>
  `;
}

export function renderPusoyDos(container, ctx) {
  const { gameState, myId, isLocalMode, onAction } = ctx;
  const active = gameState.players[gameState.currentTurnIndex];
  const winner = gameState.winnerId ? gameState.players.find((p) => p.id === gameState.winnerId) : null;
  const turnKey = `${gameState.moveSeq}:${active?.id}`;

  if (turnKey !== lastTurnKey) {
    selectedIds = new Set();
    lastTurnKey = turnKey;
    if (isLocalMode) localRevealOwner = null;
  }

  const viewerId = isLocalMode ? active?.id : myId;
  const isMyTurn = gameState.status === 'playing' && !active?.isBot && (isLocalMode || active?.id === myId);
  const myHand = !active?.isBot || !isLocalMode
    ? (gameState.myHand || (gameState.hands ? gameState.hands[viewerId] : []) || [])
    : [];
  const needCurtain = isLocalMode && !active?.isBot && gameState.status === 'playing' && localRevealOwner !== viewerId;

  const selectedCards = myHand.filter((c) => selectedIds.has(c.id));
  const previewCombo = selectedCards.length > 0 ? evaluateCombo(selectedCards) : null;
  const comboIsPlayable = previewCombo && canBeat(previewCombo, gameState.tableCombo) &&
    (gameState.firstPlayDone || !gameState.mustIncludeCardId || selectedIds.has(gameState.mustIncludeCardId));

  let bannerClass = 'turn-banner';
  let bannerText = '';
  if (winner) {
    bannerClass += ' win';
    bannerText = `🏆 ${winner.name} wins Pusoy Dos!`;
  } else {
    bannerText = `Turn: <span style="color:${active.color}">●</span> ${active.name}${!isLocalMode && active.id === myId ? ' (YOU)' : ''}`;
  }

  const comboLabel = gameState.tableCombo
    ? `${gameState.tableCombo.name} (${gameState.tableCombo.count})`
    : 'Free Lead — play any valid combo!';

  container.innerHTML = `
    <div class="${bannerClass}">
      <div>${bannerText}</div>
      <div class="badge badge-sky">3♣ Low → 2♠ High</div>
    </div>

    <div class="card felt-table" style="margin-top:12px;">
      <div class="pusoy-seats">
        ${gameState.players.map((p, idx) => `
          <div class="pusoy-seat ${idx === gameState.currentTurnIndex && !winner ? 'active' : ''}">
            <div style="display:flex;align-items:center;gap:6px;">
              <span class="color-dot" style="background:${p.color};width:12px;height:12px;"></span>
              <strong>${p.name}</strong>
            </div>
            <div style="display:flex;gap:5px;align-items:center;">
              ${p.passed ? '<span class="badge badge-bridge">PASS</span>' : ''}
              <span class="badge badge-muted">🂠 ${p.cardCount}</span>
            </div>
          </div>
        `).join('')}
      </div>

      <div class="pusoy-center">
        <div style="font-size:12px;color:rgba(255,255,255,0.82);margin-bottom:8px;font-weight:700;">
          ${gameState.tableCards.length > 0 ? `Table: ${comboLabel}` : comboLabel}
        </div>
        <div class="cards-row center">
          ${gameState.tableCards.length > 0
            ? gameState.tableCards.map((c) => renderCardHtml(c)).join('')
            : '<div class="empty-table">No cards on table yet</div>'}
        </div>
        ${!gameState.firstPlayDone && gameState.mustIncludeCardId ? `
          <div class="badge badge-bridge" style="margin-top:10px;">First play must include ${gameState.mustIncludeCardId}</div>
        ` : ''}
      </div>

      ${gameState.status === 'finished' ? `
        <div style="text-align:center;margin-top:14px;">
          <div style="font-weight:800;margin-bottom:8px;">All cards revealed!</div>
          ${gameState.revealedHands ? gameState.players.map((p) => `
            <div style="margin-bottom:8px;">
              <div style="font-size:12px;color:#cbd5e1;margin-bottom:4px;">${p.name} (${gameState.revealedHands[p.id]?.length || 0} left)</div>
              <div class="cards-row center">
                ${(gameState.revealedHands[p.id] || []).map((c) => renderCardHtml(c, { mini: true })).join('') || '<span class="badge badge-live">OUT (WINNER!)</span>'}
              </div>
            </div>
          `).join('') : ''}
        </div>
      ` : isLocalMode && active?.isBot ? `
        <div class="privacy-curtain">
          <div style="font-size:20px;font-weight:800;">🤖 ${active.name} is thinking…</div>
          <div style="font-size:13px;color:var(--muted);margin-top:6px;">Playing at <strong>${(active.botLevel || 'normal').toUpperCase()}</strong> difficulty</div>
        </div>
      ` : needCurtain ? `
        <div class="privacy-curtain">
          <div style="font-size:20px;font-weight:800;">Pass device to ${active.name}</div>
          <div style="font-size:13px;color:var(--muted);margin:6px 0 14px;">Hidden so other players can't see your cards!</div>
          <button id="revealHandBtn" class="btn btn-primary">👁 Tap to Reveal ${active.name}'s Hand</button>
        </div>
      ` : `
        <div class="pusoy-hand-area">
          <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;margin-bottom:8px;">
            <div style="font-size:12.5px;color:#e2e8f0;font-weight:700;">
              Your Hand (${myHand.length})
              ${selectedCards.length > 0 ? ` — ${previewCombo ? `${previewCombo.name}${comboIsPlayable ? ' ✓' : ' (too low)'}` : 'Invalid combo'}` : ''}
            </div>
            <div style="display:flex;gap:6px;flex-wrap:wrap;">
              <button id="clearSelBtn" class="btn btn-sm btn-ghost" ${selectedIds.size === 0 ? 'disabled' : ''}>Clear</button>
              <button id="passBtn" class="btn btn-sm btn-ghost" ${isMyTurn && gameState.tableCombo ? '' : 'disabled'}>Pass</button>
              <button id="playBtn" class="btn btn-sm btn-primary" ${isMyTurn && comboIsPlayable ? '' : 'disabled'}>Play (${selectedIds.size})</button>
            </div>
          </div>
          <div class="cards-row hand">
            ${myHand.map((c) => renderCardHtml(c, { cardId: true, interactive: true, selected: selectedIds.has(c.id) })).join('')}
          </div>
        </div>
      `}
    </div>

    <div class="card" style="margin-top:12px;">
      <div class="section-title">Table Log</div>
      <div class="log-list">
        ${gameState.history.map((h) => `<div class="log-item ${h.type}">${h.text}</div>`).join('')}
      </div>
    </div>
  `;

  container.querySelector('#revealHandBtn')?.addEventListener('click', () => {
    localRevealOwner = viewerId;
    renderPusoyDos(container, ctx);
  });

  container.querySelectorAll('[data-card]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const id = btn.dataset.card;
      if (selectedIds.has(id)) selectedIds.delete(id);
      else if (selectedIds.size < 5) selectedIds.add(id);
      renderPusoyDos(container, ctx);
    });
  });

  container.querySelector('#clearSelBtn')?.addEventListener('click', () => {
    selectedIds.clear();
    renderPusoyDos(container, ctx);
  });

  container.querySelector('#passBtn')?.addEventListener('click', () => {
    selectedIds.clear();
    onAction({ type: 'PASS' });
  });

  container.querySelector('#playBtn')?.addEventListener('click', () => {
    const cardIds = Array.from(selectedIds);
    selectedIds.clear();
    onAction({ type: 'PLAY', cardIds });
  });
}
