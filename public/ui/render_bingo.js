/**
 * Pinoy Fiesta Bingo Renderer — 5×5 B-I-N-G-O cards + glowing ball caller!
 */

import { BINGO_LETTERS, formatBingoCall } from '../shared/games/bingo.js';

export function renderBingo(container, ctx) {
  const { gameState, myId, isLocalMode, onAction } = ctx;
  const active = gameState.players[gameState.currentTurnIndex];
  const winner = gameState.winnerId ? gameState.players.find((p) => p.id === gameState.winnerId) : null;
  const canCall = gameState.status === 'playing' && !active?.isBot && (isLocalMode || active?.id === myId);
  const myCardId = isLocalMode ? gameState.players[0].id : myId;
  const myCard = gameState.cards[myCardId] || [];
  const winSet = new Set(winner && winner.id === myCardId ? (gameState.winningCells || []) : []);

  const bannerClass = winner ? 'turn-banner win' : 'turn-banner';
  const bannerText = winner
    ? `🎉 BINGO!! ${winner.name} WINS!`
    : `Caller: <span style="color:${active.color}">●</span> ${active.name}${active.isBot ? ` (🤖 ${active.botLevel})` : ''}`;

  container.innerHTML = `
    <div class="${bannerClass}">
      <div>${bannerText}</div>
      <div class="badge badge-sky">${gameState.pattern ? gameState.pattern.replace('_', ' ').toUpperCase() : 'LINE'} · ${gameState.drawn.length}/75</div>
    </div>

    <div class="game-layout" style="margin-top:12px;">
      <div class="card">
        <div class="section-title"><span>Your B-I-N-G-O Card (${gameState.players.find((p) => p.id === myCardId)?.name || 'You'})</span></div>
        <div class="bingo-grid">
          ${BINGO_LETTERS.map((l) => `<div class="bingo-head">${l}</div>`).join('')}
          ${myCard.map((cell, idx) => `
            <div class="bingo-cell ${cell.marked ? 'marked' : ''} ${cell.free ? 'free' : ''} ${winSet.has(idx) ? 'win' : ''}">
              ${cell.free ? 'FREE' : cell.num}
            </div>
          `).join('')}
        </div>
      </div>

      <div style="display:flex;flex-direction:column;gap:12px;">
        <div class="card dice-box">
          <div class="bingo-ball ${gameState.lastNumber ? 'anim-bounce-in' : ''}">${formatBingoCall(gameState.lastNumber)}</div>
          <button id="bingoCallBtn" class="btn btn-primary" style="width:100%;" ${canCall ? '' : 'disabled'}>
            ${winner ? 'BINGO Complete!' : active.isBot ? `🤖 ${active.name} drawing…` : canCall ? '🎱 Call Next Ball' : `Waiting for ${active.name}…`}
          </button>
          <div style="font-size:11.5px;color:var(--muted);text-align:center;">
            Recent: ${gameState.drawn.slice(-6).reverse().map(formatBingoCall).join(' · ') || '—'}
          </div>
        </div>
        <div class="card">
          <div class="section-title">Log</div>
          <div class="log-list">
            ${gameState.history.map((h) => `<div class="log-item ${h.type}">${h.text}</div>`).join('')}
          </div>
        </div>
      </div>
    </div>
  `;

  container.querySelector('#bingoCallBtn')?.addEventListener('click', () => onAction({ type: 'DRAW' }));
}
