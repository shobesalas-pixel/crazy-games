/**
 * Interactive 4×4 Dots & Boxes Renderer with line-draw & box-claim pop animations!
 */

import { BOX_SIZE } from '../shared/games/dots_boxes.js';

export function renderDotsBoxes(container, ctx) {
  const { gameState, myId, isLocalMode, onAction } = ctx;
  const active = gameState.players[gameState.turnIndex];
  const winner = gameState.winnerId ? gameState.players.find((p) => p.id === gameState.winnerId) : null;
  const canMove = gameState.status === 'playing' && !active?.isBot && (isLocalMode || active?.id === myId);
  const byId = Object.fromEntries(gameState.players.map((p) => [p.id, p]));
  const claimedSet = new Set((gameState.lastClaimed || []).map(([r, c]) => `${r},${c}`));

  let gridHtml = '';
  for (let r = 0; r <= BOX_SIZE; r++) {
    // Dot + horizontal edge row
    for (let c = 0; c <= BOX_SIZE; c++) {
      gridHtml += `<div class="db-dot"></div>`;
      if (c < BOX_SIZE) {
        const owner = gameState.hEdges[r][c];
        const isLast = gameState.lastEdge?.orient === 'h' && gameState.lastEdge.r === r && gameState.lastEdge.c === c;
        const style = owner ? `background:${byId[owner]?.color || 'var(--accent)'};` : '';
        gridHtml += `<button type="button" class="db-h ${owner ? 'drawn' : ''} ${isLast ? 'anim-pop' : ''}" data-db="h:${r}:${c}" style="${style}" ${owner || !canMove ? 'disabled' : ''}></button>`;
      }
    }
    // Vertical edge + box row
    if (r < BOX_SIZE) {
      for (let c = 0; c <= BOX_SIZE; c++) {
        const owner = gameState.vEdges[r][c];
        const isLast = gameState.lastEdge?.orient === 'v' && gameState.lastEdge.r === r && gameState.lastEdge.c === c;
        const style = owner ? `background:${byId[owner]?.color || 'var(--accent)'};` : '';
        gridHtml += `<button type="button" class="db-v ${owner ? 'drawn' : ''} ${isLast ? 'anim-pop' : ''}" data-db="v:${r}:${c}" style="${style}" ${owner || !canMove ? 'disabled' : ''}></button>`;
        if (c < BOX_SIZE) {
          const bOwner = gameState.boxes[r][c];
          const p = bOwner ? byId[bOwner] : null;
          const isNew = claimedSet.has(`${r},${c}`);
          gridHtml += `<div class="db-box ${p ? 'claimed' : ''} ${isNew ? 'anim-bounce-in' : ''}" style="${p ? `background:${p.color}33;color:${p.color};border-color:${p.color};` : ''}">${p ? p.name.slice(0, 2).toUpperCase() : ''}</div>`;
        }
      }
    }
  }

  const bannerClass = winner ? 'turn-banner win' : 'turn-banner';
  const bannerText = winner
    ? `🏆 ${winner.name} wins Dots & Boxes!`
    : gameState.isDraw
    ? '🤝 Tied game!'
    : `Turn: <span style="color:${active.color}">●</span> ${active.name}${active.isBot ? ` (🤖 ${active.botLevel})` : ''}`;

  container.innerHTML = `
    <div class="${bannerClass}">
      <div>${bannerText}</div>
      <div class="badge badge-muted">Close box = +1 &amp; go again</div>
    </div>

    <div class="card" style="margin-top:12px;">
      <div class="pusoy-seats" style="margin-bottom:14px;">
        ${gameState.players.map((p, idx) => `
          <div class="pusoy-seat ${idx === gameState.turnIndex && !winner ? 'active' : ''}">
            <span><span class="color-dot" style="display:inline-block;width:10px;height:10px;background:${p.color};margin-right:6px;"></span><strong>${p.name}${p.isBot ? ' 🤖' : ''}</strong></span>
            <span class="badge badge-live">${p.score} boxes</span>
          </div>
        `).join('')}
      </div>
      <div class="db-grid">${gridHtml}</div>
    </div>
  `;

  if (canMove) {
    container.querySelectorAll('[data-db]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const [orient, r, c] = btn.dataset.db.split(':');
        onAction({ type: 'DRAW_EDGE', orient, r: Number(r), c: Number(c) });
      });
    });
  }
}
