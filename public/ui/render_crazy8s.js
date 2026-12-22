/**
 * Interactive Crazy 8s (Uno-style) Card Table Renderer with Wild-8 Color Picker
 * & Pass-and-Play privacy curtain.
 */

import { C8_COLORS, COLOR_HEX, canPlayCard } from '../shared/games/crazy8s.js';

let localRevealOwner = null;
let lastTurnKey = '';
let pendingWildCardId = null;

export function resetCrazy8sUi() {
  localRevealOwner = null;
  lastTurnKey = '';
  pendingWildCardId = null;
}

function cardLabel(val) {
  if (val === 'SKIP') return '⊘';
  if (val === 'REV') return '⇄';
  if (val === '8') return '8★';
  return val;
}

function renderCard(c, opts = {}) {
  const bg = COLOR_HEX[c.color] || '#334155';
  const lbl = cardLabel(c.value);
  const cls = ['c8-card', opts.playable ? 'playable' : '', opts.mini ? 'mini' : ''].filter(Boolean).join(' ');
  return `
    <button type="button" class="${cls}" style="background:linear-gradient(155deg,${bg},#0f172a 140%);" ${opts.interactive ? `data-c8card="${c.id}"` : ''} ${opts.disabled ? 'disabled' : ''}>
      <span class="c8-corner">${lbl}</span>
      <span class="c8-big">${lbl}</span>
    </button>
  `;
}

export function renderCrazy8s(container, ctx) {
  const { gameState, myId, isLocalMode, onAction } = ctx;
  const active = gameState.players[gameState.currentTurnIndex];
  const winner = gameState.winnerId ? gameState.players.find((p) => p.id === gameState.winnerId) : null;
  const top = gameState.discard[gameState.discard.length - 1];
  const turnKey = `${gameState.moveSeq}:${active?.id}`;

  if (turnKey !== lastTurnKey) {
    lastTurnKey = turnKey;
    pendingWildCardId = null;
    if (isLocalMode) localRevealOwner = null;
  }

  const viewerId = isLocalMode ? active?.id : myId;
  const isMyTurn = gameState.status === 'playing' && !active?.isBot && (isLocalMode || active?.id === myId);
  const myHand = !active?.isBot || !isLocalMode
    ? (gameState.myHand || (gameState.hands ? gameState.hands[viewerId] : []) || [])
    : [];
  const needCurtain = isLocalMode && !active?.isBot && gameState.status === 'playing' && localRevealOwner !== viewerId;

  const bannerClass = winner ? 'turn-banner win' : 'turn-banner';
  const bannerText = winner
    ? `🏆 ${winner.name} wins Crazy 8s!`
    : `Turn: <span style="color:${active.color}">●</span> ${active.name}${active.isBot ? ` (🤖 ${active.botLevel})` : ''}`;

  container.innerHTML = `
    <div class="${bannerClass}">
      <div>${bannerText}</div>
      <div class="badge" style="background:${COLOR_HEX[gameState.activeColor]};color:#fff;">
        Active: ${gameState.activeColor.toUpperCase()}
      </div>
    </div>

    <div class="card felt-table" style="margin-top:12px;">
      <div class="pusoy-seats">
        ${gameState.players.map((p, idx) => `
          <div class="pusoy-seat ${idx === gameState.currentTurnIndex && !winner ? 'active' : ''}">
            <div style="display:flex;align-items:center;gap:6px;">
              <span class="color-dot" style="background:${p.color};width:12px;height:12px;"></span>
              <strong>${p.name}${p.isBot ? ' 🤖' : ''}</strong>
            </div>
            <span class="badge badge-muted">🂠 ${p.cardCount}</span>
          </div>
        `).join('')}
      </div>

      <div class="pusoy-center">
        <div style="display:flex;align-items:center;gap:18px;justify-content:center;">
          <div style="text-align:center;">
            <button type="button" id="c8DrawBtn" class="c8-deck" ${isMyTurn && !needCurtain ? '' : 'disabled'}>
              <div>DECK</div>
              <div style="font-size:11px;opacity:0.8;">${gameState.deckCount ?? gameState.deck?.length ?? 0} left</div>
            </button>
          </div>
          <div style="text-align:center;">
            ${renderCard(top, { disabled: true })}
            <div style="font-size:11px;color:#cbd5e1;margin-top:4px;">Top Discard</div>
          </div>
        </div>
      </div>

      ${gameState.status === 'finished' ? `
        <div style="text-align:center;margin-top:12px;font-weight:800;color:#fde047;">
          🎉 ${winner?.name} emptied their hand first!
        </div>
      ` : isLocalMode && active?.isBot ? `
        <div class="privacy-curtain">
          <div style="font-size:19px;font-weight:800;">🤖 ${active.name} is thinking…</div>
        </div>
      ` : needCurtain ? `
        <div class="privacy-curtain">
          <div style="font-size:19px;font-weight:800;">Pass device to ${active.name}</div>
          <div style="font-size:13px;color:var(--muted);margin:6px 0 12px;">Hidden so other players can't peek!</div>
          <button id="c8RevealBtn" class="btn btn-primary">👁 Tap to Reveal Hand</button>
        </div>
      ` : `
        <div class="pusoy-hand-area">
          <div style="font-size:12.5px;color:#e2e8f0;font-weight:700;margin-bottom:8px;">
            Your Hand (${myHand.length}) — tap a glowing card or draw from deck
          </div>
          <div class="cards-row hand">
            ${myHand.map((c) => {
              const ok = isMyTurn && canPlayCard(c, top, gameState.activeColor);
              return renderCard(c, { interactive: true, playable: ok, disabled: !ok });
            }).join('')}
          </div>
        </div>
      `}
    </div>

    ${pendingWildCardId ? `
      <div class="promo-overlay">
        <div class="promo-card">
          <div style="font-weight:800;margin-bottom:10px;">Wild 8! Choose Next Color</div>
          <div style="display:flex;gap:10px;justify-content:center;">
            ${C8_COLORS.map((col) => `
              <button type="button" data-wildcol="${col}" style="width:52px;height:52px;border-radius:14px;border:3px solid #fff;background:${COLOR_HEX[col]};cursor:pointer;font-weight:900;color:#fff;">
                ${col[0].toUpperCase()}
              </button>
            `).join('')}
          </div>
        </div>
      </div>
    ` : ''}

    <div class="card" style="margin-top:12px;">
      <div class="section-title">Table Log</div>
      <div class="log-list">
        ${gameState.history.map((h) => `<div class="log-item ${h.type}">${h.text}</div>`).join('')}
      </div>
    </div>
  `;

  container.querySelector('#c8RevealBtn')?.addEventListener('click', () => {
    localRevealOwner = viewerId;
    renderCrazy8s(container, ctx);
  });

  container.querySelector('#c8DrawBtn')?.addEventListener('click', () => {
    if (!isMyTurn) return;
    onAction({ type: 'DRAW' });
  });

  container.querySelectorAll('[data-c8card]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const cardId = btn.dataset.c8card;
      const card = myHand.find((c) => c.id === cardId);
      if (!card) return;
      if (card.color === 'wild') {
        pendingWildCardId = cardId;
        renderCrazy8s(container, ctx);
        return;
      }
      onAction({ type: 'PLAY', cardId });
    });
  });

  container.querySelectorAll('[data-wildcol]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const cardId = pendingWildCardId;
      pendingWildCardId = null;
      onAction({ type: 'PLAY', cardId, chosenColor: btn.dataset.wildcol });
    });
  });
}
