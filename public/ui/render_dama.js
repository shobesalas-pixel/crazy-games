/**
 * Interactive 8×8 Dama / Checkers Board Renderer (mandatory capture, multi-jump, flying kings).
 */

import { coordToSq, getAllLegalMoves, getLegalMovesForSquare } from '../shared/games/dama.js';
import { getSettings } from '../shared/audio.js';

let selectedSq = null;
let manualFlip = null;

export function resetDamaUi() {
  selectedSq = null;
}

export function renderDama(container, ctx) {
  const { gameState, myId, isLocalMode, onAction } = ctx;
  const redP = gameState.players[0];
  const blackP = gameState.players[1];
  const myPlayer = isLocalMode
    ? gameState.players.find((p) => p.color === gameState.turn)
    : gameState.players.find((p) => p.id === myId);
  const activePlayer = gameState.players.find((p) => p.color === gameState.turn);
  const canMove = gameState.status === 'playing' && !activePlayer?.isBot && (isLocalMode || myPlayer?.color === gameState.turn);
  const flipped = manualFlip !== null ? manualFlip : (!isLocalMode && myPlayer?.color === 'b');

  // Auto-select chain piece if mid multi-jump
  if (canMove && gameState.chainSquare) {
    selectedSq = gameState.chainSquare;
  }
  if (!canMove) selectedSq = null;

  const allLegal = canMove ? getAllLegalMoves(gameState, gameState.turn) : [];
  const mustCapture = allLegal.some((m) => m.capture !== null);
  const movableSources = new Set(allLegal.map((m) => m.from));
  const selectedMoves = selectedSq ? getLegalMovesForSquare(gameState, selectedSq) : [];
  const destMap = new Map(selectedMoves.map((m) => [m.to, m]));

  const winner = gameState.winnerId ? gameState.players.find((p) => p.id === gameState.winnerId) : null;

  let bannerClass = 'turn-banner';
  let bannerText = '';
  if (gameState.status === 'finished') {
    bannerClass += ' win';
    bannerText = `🏆 ${winner?.name} wins Dama! (${gameState.resultReason === 'resign' ? 'resignation' : gameState.resultReason === 'capture_all' ? 'all pieces captured' : 'opponent blocked'})`;
  } else {
    if (mustCapture) bannerClass += ' check';
    bannerText = `${mustCapture ? '⚡ MUST CAPTURE — ' : ''}Turn: ${gameState.turn === 'r' ? '🔴 Red' : '⚫ Dark'} (${activePlayer?.name})${!isLocalMode && myPlayer?.color === gameState.turn ? ' — YOU' : ''}`;
  }

  let boardHtml = '';
  for (let vi = 0; vi < 8; vi++) {
    const r = flipped ? 7 - vi : vi;
    for (let vj = 0; vj < 8; vj++) {
      const c = flipped ? 7 - vj : vj;
      const sq = coordToSq(r, c);
      const piece = gameState.board[r][c];
      const isDark = (r + c) % 2 === 1;
      const isSel = selectedSq === sq;
      const isLast = gameState.lastMove && (gameState.lastMove.from === sq || gameState.lastMove.to === sq);
      const isDest = destMap.get(sq);
      const isForced = mustCapture && movableSources.has(sq);

      const sqClasses = [
        'dama-sq',
        isDark ? 'dark' : 'light',
        isSel ? 'selected' : '',
        isLast ? 'last-move' : '',
        isForced && !isSel ? 'forced' : '',
      ].filter(Boolean).join(' ');

      boardHtml += `
        <div class="${sqClasses}" data-sq="${sq}">
          ${isDest ? `<span class="${isDest.capture ? 'capture-ring' : 'move-dot'}"></span>` : ''}
          ${piece ? `
            <span class="dama-piece ${piece.color} ${piece.king ? 'king' : ''}">
              ${piece.king ? '♛' : ''}
            </span>
          ` : ''}
        </div>
      `;
    }
  }

  container.innerHTML = `
    <div class="${bannerClass}">
      <div>${bannerText}</div>
      <div style="display:flex;gap:6px;">
        <button id="damaFlipBtn" class="btn btn-ghost btn-sm">⇅ Flip</button>
        ${gameState.status === 'playing' && (isLocalMode || myPlayer) ? '<button id="damaResignBtn" class="btn btn-danger btn-sm">Resign</button>' : ''}
      </div>
    </div>

    <div class="game-layout" style="margin-top:12px;">
      <div class="board-wrap">
        <div class="dama-board">${boardHtml}</div>
        <div class="staging-tray" style="justify-content:space-between;">
          <span>🔴 ${redP.name} captured: <strong>${gameState.captured.r}</strong></span>
          <span>⚫ ${blackP.name} captured: <strong>${gameState.captured.b}</strong></span>
        </div>
      </div>

      <div style="display:flex;flex-direction:column;gap:12px;">
        <div class="card">
          <div class="section-title">Pinoy Dama Rules</div>
          <div style="font-size:12.5px;color:var(--muted);line-height:1.5;">
            • Mandatory capture &amp; multi-jump chains<br/>
            • Regular chips capture forward &amp; backward<br/>
            • Back rank promotes to <strong>♛ Dama</strong> (flying diagonal king)
          </div>
        </div>
        <div class="card">
          <div class="section-title">Move Log</div>
          <div class="log-list">
            ${gameState.history.length ? gameState.history.map((h) => `<div class="log-item">${h}</div>`).join('') : '<div style="font-size:12.5px;color:var(--muted);">No moves yet. Red moves first.</div>'}
          </div>
        </div>
      </div>
    </div>
  `;

  container.querySelector('#damaFlipBtn')?.addEventListener('click', () => {
    manualFlip = !flipped;
    renderDama(container, ctx);
  });

  container.querySelector('#damaResignBtn')?.addEventListener('click', () => {
    if (!getSettings().confirmResign || confirm('Resign this Dama match?')) {
      selectedSq = null;
      onAction({ type: 'RESIGN' });
    }
  });

  container.querySelectorAll('.dama-sq').forEach((sqEl) => {
    sqEl.addEventListener('click', () => {
      if (!canMove) return;
      const sq = sqEl.dataset.sq;
      const move = destMap.get(sq);
      if (move) {
        const from = selectedSq;
        selectedSq = null;
        onAction({ type: 'MOVE', from, to: sq });
        return;
      }
      if (gameState.chainSquare) return; // locked to chain piece
      if (movableSources.has(sq)) {
        selectedSq = selectedSq === sq ? null : sq;
      } else {
        selectedSq = null;
      }
      renderDama(container, ctx);
    });
  });
}
