/**
 * Interactive Filipino Wooden Sungka Board Renderer (2 Ulo + 14 Bahay pits).
 */

import { P0_HEAD, P1_HEAD, getLegalPits } from '../shared/games/sungka.js';

export function renderSungka(container, ctx) {
  const { gameState, myId, isLocalMode, onAction } = ctx;
  const p0 = gameState.players[0];
  const p1 = gameState.players[1];
  const active = gameState.players[gameState.turnIndex];
  const winner = gameState.winnerId ? gameState.players.find((p) => p.id === gameState.winnerId) : null;
  const canMove = gameState.status === 'playing' && !active?.isBot && (isLocalMode || active?.id === myId);
  const legal = new Set(canMove ? getLegalPits(gameState, gameState.turnIndex) : []);

  // Top row = P1 pits displayed right-to-left (14..8)
  const topPits = [14, 13, 12, 11, 10, 9, 8];
  // Bottom row = P0 pits displayed left-to-right (0..6)
  const bottomPits = [0, 1, 2, 3, 4, 5, 6];

  const renderPit = (idx, label) => {
    const count = gameState.slots[idx];
    const ok = legal.has(idx);
    const isLast = gameState.lastPit === idx;
    return `
      <button type="button" class="sungka-pit ${ok ? 'playable' : ''} ${isLast ? 'last anim-bounce-in' : ''}" data-pit="${idx}" ${ok ? '' : 'disabled'} title="Pit ${label}: ${count} shells">
        <span class="sungka-count">${count}</span>
        <span class="sungka-shells">${'●'.repeat(Math.min(count, 10))}${count > 10 ? '+' : ''}</span>
      </button>
    `;
  };

  const bannerClass = winner ? 'turn-banner win' : 'turn-banner';
  const bannerText = winner
    ? `🏆 ${winner.name} wins Sungka (${gameState.slots[P0_HEAD]}–${gameState.slots[P1_HEAD]})!`
    : gameState.isDraw
    ? `🤝 Draw (${gameState.slots[P0_HEAD]}–${gameState.slots[P1_HEAD]})!`
    : `Turn: <span style="color:${active.color}">●</span> ${active.name}${active.isBot ? ` (🤖 ${active.botLevel})` : ''}`;

  container.innerHTML = `
    <div class="${bannerClass}">
      <div>${bannerText}</div>
      <div class="badge badge-muted">Ulo = Extra Turn · Sunog = Capture</div>
    </div>

    <div class="card sungka-card" style="margin-top:12px;">
      <div style="text-align:center;font-size:12.5px;margin-bottom:6px;color:#fde68a;font-weight:700;">
        ${p1.name}${p1.isBot ? ' 🤖' : ''} (Top)
      </div>
      <div class="sungka-board">
        <div class="sungka-head ${gameState.lastPit === P1_HEAD ? 'anim-bounce-in' : ''}" style="border-color:${p1.color};">
          <div class="sungka-head-lbl">Ulo</div>
          <div class="sungka-head-val">${gameState.slots[P1_HEAD]}</div>
        </div>

        <div class="sungka-rows">
          <div class="sungka-row">${topPits.map((i, k) => renderPit(i, 7 - k)).join('')}</div>
          <div class="sungka-row">${bottomPits.map((i, k) => renderPit(i, k + 1)).join('')}</div>
        </div>

        <div class="sungka-head ${gameState.lastPit === P0_HEAD ? 'anim-bounce-in' : ''}" style="border-color:${p0.color};">
          <div class="sungka-head-lbl">Ulo</div>
          <div class="sungka-head-val">${gameState.slots[P0_HEAD]}</div>
        </div>
      </div>
      <div style="text-align:center;font-size:12.5px;margin-top:6px;color:#fde68a;font-weight:700;">
        ${p0.name}${p0.isBot ? ' 🤖' : ''} (Bottom)
      </div>
    </div>

    <div class="card" style="margin-top:12px;">
      <div class="section-title">Sowing Log</div>
      <div class="log-list">
        ${gameState.history.map((h) => `<div class="log-item ${h.type}">${h.text}</div>`).join('')}
      </div>
    </div>
  `;

  container.querySelectorAll('[data-pit]').forEach((btn) => {
    btn.addEventListener('click', () => onAction({ type: 'SOW', pit: Number(btn.dataset.pit) }));
  });
}
