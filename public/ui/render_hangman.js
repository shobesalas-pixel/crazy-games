/**
 * Word Guess / Hangman (Pinoy Edition) Renderer with SVG gallows & A–Z keypad.
 */

import { MAX_WRONG, getMaskedWord } from '../shared/games/hangman.js';

const ALPHA = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('');

function gallowsSvg(wrong) {
  return `
    <svg viewBox="0 0 120 120" width="120" height="120" class="hm-svg">
      <line x1="15" y1="110" x2="75" y2="110" stroke="#94a3b8" stroke-width="5" stroke-linecap="round"/>
      <line x1="35" y1="110" x2="35" y2="15" stroke="#94a3b8" stroke-width="5" stroke-linecap="round"/>
      <line x1="35" y1="15" x2="82" y2="15" stroke="#94a3b8" stroke-width="5" stroke-linecap="round"/>
      <line x1="82" y1="15" x2="82" y2="30" stroke="#f59e0b" stroke-width="3"/>
      ${wrong >= 1 ? '<circle cx="82" cy="40" r="10" fill="none" stroke="#fde047" stroke-width="3"/>' : ''}
      ${wrong >= 2 ? '<line x1="82" y1="50" x2="82" y2="78" stroke="#fde047" stroke-width="3"/>' : ''}
      ${wrong >= 3 ? '<line x1="82" y1="58" x2="66" y2="68" stroke="#fde047" stroke-width="3"/>' : ''}
      ${wrong >= 4 ? '<line x1="82" y1="58" x2="98" y2="68" stroke="#fde047" stroke-width="3"/>' : ''}
      ${wrong >= 5 ? '<line x1="82" y1="78" x2="68" y2="96" stroke="#ef4444" stroke-width="3"/>' : ''}
      ${wrong >= 6 ? '<line x1="82" y1="78" x2="96" y2="96" stroke="#ef4444" stroke-width="3"/>' : ''}
    </svg>
  `;
}

export function renderHangman(container, ctx) {
  const { gameState, myId, isLocalMode, onAction } = ctx;
  const active = gameState.players[gameState.turnIndex];
  const winner = gameState.winnerId ? gameState.players.find((p) => p.id === gameState.winnerId) : null;
  const canGuess = gameState.status === 'playing' && !active?.isBot && (isLocalMode || active?.id === myId);
  const guessedSet = new Set(gameState.guessed);
  const masked = gameState.status === 'finished' ? gameState.word.split('') : getMaskedWord(gameState.word, gameState.guessed);

  const bannerClass = winner ? 'turn-banner win' : gameState.status === 'finished' ? 'turn-banner check' : 'turn-banner';
  const bannerText = winner
    ? `🏆 ${winner.name} solved "${gameState.word}"!`
    : gameState.status === 'finished'
    ? `Out of lives! Word was "${gameState.word}"`
    : `Turn: <span style="color:${active.color}">●</span> ${active.name} · Lives: ${MAX_WRONG - gameState.wrongCount}/${MAX_WRONG}`;

  container.innerHTML = `
    <div class="${bannerClass}">
      <div>${bannerText}</div>
      <div class="badge badge-sky">Category: ${gameState.category}</div>
    </div>

    <div class="card" style="margin-top:12px;text-align:center;">
      ${gallowsSvg(gameState.wrongCount)}
      <div style="font-size:12.5px;color:var(--muted);margin-bottom:8px;">💡 Hint: ${gameState.hint}</div>
      <div class="hm-word">
        ${masked.map((ch) => `<span class="hm-slot">${ch}</span>`).join('')}
      </div>
      <div class="hm-keys">
        ${ALPHA.map((l) => {
          const used = guessedSet.has(l);
          const ok = used && gameState.word.includes(l);
          return `<button type="button" class="hm-key ${ok ? 'hit' : used ? 'miss' : ''}" data-hm="${l}" ${!canGuess || used ? 'disabled' : ''}>${l}</button>`;
        }).join('')}
      </div>
    </div>

    <div class="card" style="margin-top:12px;">
      <div class="section-title">Guesses</div>
      <div class="log-list">
        ${gameState.history.map((h) => `<div class="log-item ${h.type}">${h.text}</div>`).join('')}
      </div>
    </div>
  `;

  container.querySelectorAll('[data-hm]').forEach((btn) => {
    btn.addEventListener('click', () => onAction({ type: 'GUESS', letter: btn.dataset.hm }));
  });
}
