/**
 * Perya Color Game Renderer — 3 animated colored fiesta dice & free-chip betting!
 */

import { PERYA_COLORS } from '../shared/games/color_game.js';

const COLOR_HEX = Object.fromEntries(PERYA_COLORS.map((c) => [c.id, c.hex]));

export function renderColorGame(container, ctx) {
  const { gameState, myId, isLocalMode, onAction } = ctx;
  const winner = gameState.winnerId ? gameState.players.find((p) => p.id === gameState.winnerId) : null;
  const isFinished = gameState.status === 'finished';
  const me = isLocalMode ? gameState.players[0] : (gameState.players.find((p) => p.id === myId) || gameState.players[0]);

  const bannerClass = winner ? 'turn-banner win' : 'turn-banner';
  const bannerText = winner
    ? `🏆 ${winner.name} wins Perya Color Game!`
    : gameState.isDraw
    ? '🤝 Tied Chips!'
    : `Round ${gameState.round}/${gameState.maxRounds} · Pick Your Color &amp; Roll!`;

  container.innerHTML = `
    <div class="${bannerClass}">
      <div>${bannerText}</div>
      <div class="badge badge-sky">100% Free Chips</div>
    </div>

    <div class="card" style="margin-top:12px;">
      <div style="display:flex;justify-content:center;gap:14px;margin:10px 0 16px;">
        ${gameState.dice.map((col) => `
          <div class="perya-die ${gameState.rollSeq > 0 ? 'anim-bounce-in' : ''}" style="background:${COLOR_HEX[col] || '#fff'};color:${col === 'white' || col === 'yellow' ? '#0f172a' : '#fff'};">
            ${col.toUpperCase()}
          </div>
        `).join('')}
      </div>

      ${!isFinished ? `
        <div style="font-size:12.5px;color:var(--muted);text-align:center;margin-bottom:8px;">
          ${me.name}'s Bet: <strong>${me.betColor ? me.betColor.toUpperCase() : 'Tap a color below!'}</strong> (🪙 ${me.betAmount || 10})
        </div>
        <div class="perya-grid">
          ${PERYA_COLORS.map((c) => `
            <button type="button" class="perya-tile ${me.betColor === c.id ? 'active' : ''}" data-pcol="${c.id}" style="background:${c.hex};color:${c.id === 'white' || c.id === 'yellow' ? '#0f172a' : '#fff'};">
              ${c.label}
            </button>
          `).join('')}
        </div>
        <button type="button" id="peryaRollBtn" class="btn btn-primary" style="width:100%;margin-top:12px;">🎲 Roll 3 Fiesta Dice!</button>
      ` : ''}

      <div class="pusoy-seats" style="margin-top:14px;">
        ${gameState.players.map((p) => `
          <div class="pusoy-seat">
            <span><span class="color-dot" style="display:inline-block;width:10px;height:10px;background:${p.color};margin-right:6px;"></span><strong>${p.name}${p.isBot ? ' 🤖' : ''}</strong></span>
            <span class="badge badge-live">🪙 ${p.chips}</span>
          </div>
        `).join('')}
      </div>
    </div>
  `;

  container.querySelectorAll('[data-pcol]').forEach((btn) => {
    btn.addEventListener('click', () => onAction({ type: 'BET', color: btn.dataset.pcol, amount: 20 }));
  });
  container.querySelector('#peryaRollBtn')?.addEventListener('click', () => onAction({ type: 'ROLL_COLORS' }));
}
