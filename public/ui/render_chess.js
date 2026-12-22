/**
 * Interactive 8×8 Chess Board Renderer with legal-move hints, check glow,
 * pawn promotion picker, board flip, captured tray, and SAN move history.
 */

import {
  PIECE_GLYPHS,
  coordToSquare,
  getLegalMovesForSquare,
} from '../shared/games/chess.js';
import { getSettings } from '../shared/audio.js';

const FILES = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];

// Keep selection UI state across re-renders of the same match
let selectedSquare = null;
let manualFlip = null;
let pendingPromotion = null;

export function resetChessUi() {
  selectedSquare = null;
  pendingPromotion = null;
}

export function renderChess(container, ctx) {
  const { gameState, myId, isLocalMode, onAction } = ctx;
  const whitePlayer = gameState.players[0];
  const blackPlayer = gameState.players[1];
  const myPlayer = isLocalMode
    ? gameState.players.find((p) => p.color === gameState.turn)
    : gameState.players.find((p) => p.id === myId);
  const activePlayer = gameState.players.find((p) => p.color === gameState.turn);
  const canMove = gameState.status === 'playing' && !activePlayer?.isBot && (isLocalMode || myPlayer?.color === gameState.turn);

  // Auto-flip board so Black plays from the bottom in LAN mode
  const flipped = manualFlip !== null ? manualFlip : (!isLocalMode && myPlayer?.color === 'b');

  // Ensure selectedSquare still has a movable piece for the current turn
  if (selectedSquare && !canMove) selectedSquare = null;
  const legalMoves = selectedSquare ? getLegalMovesForSquare(gameState, selectedSquare) : [];
  const legalMap = new Map(legalMoves.map((m) => [m.to, m]));

  const kingPos = findKingSquare(gameState.board, gameState.turn);
  const winner = gameState.winnerId ? gameState.players.find((p) => p.id === gameState.winnerId) : null;

  let bannerClass = 'turn-banner';
  let bannerText = '';
  if (gameState.status === 'finished') {
    if (gameState.resultReason === 'stalemate') {
      bannerText = '🤝 Draw by Stalemate!';
    } else if (gameState.resultReason === 'resign') {
      bannerClass += ' win';
      bannerText = `🏆 ${winner?.name} wins by resignation!`;
    } else {
      bannerClass += ' win';
      bannerText = `🏆 Checkmate! ${winner?.name} (${gameState.winnerColor === 'w' ? 'White' : 'Black'}) wins!`;
    }
  } else {
    if (gameState.inCheck) bannerClass += ' check';
    bannerText = `${gameState.inCheck ? '⚠️ CHECK — ' : ''}Turn: ${gameState.turn === 'w' ? '⬜ White' : '⬛ Black'} (${activePlayer?.name})${!isLocalMode && myPlayer?.color === gameState.turn ? ' — YOU' : ''}`;
  }

  let boardHtml = '';
  for (let vi = 0; vi < 8; vi++) {
    const r = flipped ? 7 - vi : vi;
    for (let vj = 0; vj < 8; vj++) {
      const c = flipped ? 7 - vj : vj;
      const sq = coordToSquare(r, c);
      const piece = gameState.board[r][c];
      const isLight = (r + c) % 2 === 0;
      const isSelected = selectedSquare === sq;
      const isLast = gameState.lastMove && (gameState.lastMove.from === sq || gameState.lastMove.to === sq);
      const isCheckSq = gameState.inCheck && kingPos === sq;
      const targetMove = legalMap.get(sq);

      const classes = [
        'chess-sq',
        isLight ? 'light' : 'dark',
        isSelected ? 'selected' : '',
        isLast ? 'last-move' : '',
        isCheckSq ? 'in-check' : '',
      ].filter(Boolean).join(' ');

      boardHtml += `
        <div class="${classes}" data-sq="${sq}">
          ${vj === 0 ? `<span class="coord-rank">${8 - r}</span>` : ''}
          ${vi === 7 ? `<span class="coord-file">${FILES[c]}</span>` : ''}
          ${targetMove ? `<span class="${targetMove.isCapture ? 'capture-ring' : 'move-dot'}"></span>` : ''}
          ${piece ? `<span class="chess-piece ${piece[0]}">${PIECE_GLYPHS[piece]}</span>` : ''}
        </div>
      `;
    }
  }

  // Pair up move history for clean display
  let movesHtml = '';
  for (let i = 0; i < gameState.history.length; i += 2) {
    const mW = gameState.history[i];
    const mB = gameState.history[i + 1];
    movesHtml += `
      <div class="moves-num">${mW.moveNo}.</div>
      <div>${mW.notation}</div>
      <div>${mB ? mB.notation : ''}</div>
    `;
  }

  const capturedByW = gameState.captured.w.map((p) => PIECE_GLYPHS[p]).join(' ');
  const capturedByB = gameState.captured.b.map((p) => PIECE_GLYPHS[p]).join(' ');

  container.innerHTML = `
    <div class="${bannerClass}">
      <div>${bannerText}</div>
      <div style="display:flex;gap:6px;">
        <button id="flipBtn" class="btn btn-ghost btn-sm">⇅ Flip</button>
        ${gameState.status === 'playing' && (isLocalMode || myPlayer) ? '<button id="resignBtn" class="btn btn-danger btn-sm">Resign</button>' : ''}
      </div>
    </div>

    <div class="game-layout" style="margin-top:12px;">
      <div class="board-wrap">
        <div class="chess-board">${boardHtml}</div>
        <div class="staging-tray" style="justify-content:space-between;">
          <span>⬜ ${whitePlayer.name}: ${capturedByW || '—'}</span>
          <span>⬛ ${blackPlayer.name}: ${capturedByB || '—'}</span>
        </div>
      </div>

      <div style="display:flex;flex-direction:column;gap:12px;">
        <div class="card">
          <div class="section-title">Match Info</div>
          <div style="display:flex;flex-direction:column;gap:6px;font-size:13px;">
            <div class="player-chip">
              <span>⬜ ${whitePlayer.name}</span>
              <span class="badge ${gameState.turn === 'w' && gameState.status === 'playing' ? 'badge-live' : 'badge-muted'}">White</span>
            </div>
            <div class="player-chip">
              <span>⬛ ${blackPlayer.name}</span>
              <span class="badge ${gameState.turn === 'b' && gameState.status === 'playing' ? 'badge-live' : 'badge-muted'}">Black</span>
            </div>
          </div>
          <div style="margin-top:10px;font-size:12px;color:var(--muted);">
            Tip: Tap a piece to highlight legal moves. Supports castling, en passant &amp; pawn promotion.
          </div>
        </div>

        <div class="card">
          <div class="section-title">Move History</div>
          ${movesHtml ? `<div class="moves-grid">${movesHtml}</div>` : '<div style="font-size:12.5px;color:var(--muted);">No moves yet. White plays first.</div>'}
        </div>
      </div>
    </div>

    ${pendingPromotion ? `
      <div class="promo-overlay" id="promoOverlay">
        <div class="promo-card">
          <div style="font-weight:800;">Promote Pawn To</div>
          <div class="promo-options">
            ${['q', 'r', 'b', 'n'].map((t) => `<button class="promo-btn" data-promo="${t}">${PIECE_GLYPHS[pendingPromotion.color + t]}</button>`).join('')}
          </div>
        </div>
      </div>
    ` : ''}
  `;

  container.querySelector('#flipBtn')?.addEventListener('click', () => {
    manualFlip = !flipped;
    renderChess(container, ctx);
  });

  container.querySelector('#resignBtn')?.addEventListener('click', () => {
    if (!getSettings().confirmResign || confirm('Resign this chess match?')) {
      selectedSquare = null;
      pendingPromotion = null;
      onAction({ type: 'RESIGN' });
    }
  });

  container.querySelectorAll('.chess-sq').forEach((sqEl) => {
    sqEl.addEventListener('click', () => {
      if (!canMove || pendingPromotion) return;
      const sq = sqEl.dataset.sq;
      const move = legalMap.get(sq);
      if (move) {
        if (move.isPromotion) {
          pendingPromotion = { from: selectedSquare, to: sq, color: gameState.turn };
          renderChess(container, ctx);
          return;
        }
        const from = selectedSquare;
        selectedSquare = null;
        onAction({ type: 'MOVE', from, to: sq });
        return;
      }

      const coord = { r: 8 - Number(sq[1]), c: FILES.indexOf(sq[0]) };
      const piece = gameState.board[coord.r]?.[coord.c];
      if (piece && piece[0] === gameState.turn) {
        selectedSquare = selectedSquare === sq ? null : sq;
      } else {
        selectedSquare = null;
      }
      renderChess(container, ctx);
    });
  });

  container.querySelectorAll('[data-promo]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const promo = btn.dataset.promo;
      const { from, to } = pendingPromotion;
      pendingPromotion = null;
      selectedSquare = null;
      onAction({ type: 'MOVE', from, to, promotion: promo });
    });
  });
}

function findKingSquare(board, color) {
  const target = color + 'k';
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      if (board[r][c] === target) return coordToSquare(r, c);
    }
  }
  return null;
}
