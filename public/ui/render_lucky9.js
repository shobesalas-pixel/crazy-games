/**
 * Lucky 9 (Pinoy Reunion Classic) Renderer — animated card pops & showdown reveal!
 */

import { scoreHand } from '../shared/games/lucky9.js';

function renderCard(c, extraClass = '') {
  return `
    <div class="playing-card ${c.red ? 'red' : 'black'} ${extraClass}">
      <span class="pc-rank">${c.label}</span>
      <span class="pc-suit">${c.suit}</span>
      <span class="pc-center">${c.suit}</span>
    </div>
  `;
}

export function renderLucky9(container, ctx) {
  const { gameState, myId, isLocalMode, onAction } = ctx;
  const active = gameState.players[gameState.currentTurnIndex];
  const winner = gameState.winnerId ? gameState.players.find((p) => p.id === gameState.winnerId) : null;
  const isFinished = gameState.status === 'finished';
  const canAct = !isFinished && !active?.isBot && (isLocalMode || active?.id === myId);
  const viewerId = isLocalMode ? gameState.players[0].id : myId;
  const myHand = isFinished ? (gameState.revealedHands?.[viewerId] || []) : (gameState.myHand || gameState.hands?.[viewerId] || []);
  const myScore = scoreHand(myHand);

  const bannerClass = winner ? 'turn-banner win' : 'turn-banner';
  const bannerText = winner
    ? `🎉 ${winner.name} wins Lucky 9!`
    : gameState.isDraw
    ? '🤝 Showdown Tie!'
    : `Turn: <span style="color:${active.color}">●</span> ${active.name}${active.isBot ? ` (🤖 ${active.botLevel})` : ''}`;

  container.innerHTML = `
    <div class="${bannerClass}">
      <div>${bannerText}</div>
      <div class="badge badge-sky">Natural 9 Wins All!</div>
    </div>

    <div class="card" style="margin-top:12px;">
      <div class="pusoy-seats" style="margin-bottom:14px;">
        ${gameState.players.map((p, idx) => {
          const revHand = isFinished ? (gameState.revealedHands?.[p.id] || []) : null;
          const isTurn = !isFinished && idx === gameState.currentTurnIndex;
          return `
            <div class="pusoy-seat ${isTurn ? 'active' : ''}" style="flex-direction:column;align-items:flex-start;gap:6px;">
              <div style="display:flex;width:100%;justify-content:space-between;align-items:center;">
                <span><span class="color-dot" style="display:inline-block;width:10px;height:10px;background:${p.color};margin-right:5px;"></span><strong>${p.name}${p.isBot ? ' 🤖' : ''}</strong></span>
                <span class="badge ${isFinished && p.id === gameState.winnerId ? 'badge-live' : 'badge-muted'}">
                  ${isFinished ? `Score: ${scoreHand(revHand)}` : p.done ? 'Ready ✓' : `${p.cardCount} cards`}
                </span>
              </div>
              ${isFinished && revHand ? `
                <div class="cards-row" style="gap:4px;">
                  ${revHand.map((c) => renderCard(c, 'mini anim-card-pop')).join('')}
                </div>
              ` : ''}
            </div>
          `;
        }).join('')}
      </div>

      ${!isFinished ? `
        <div class="pusoy-hand-area" style="text-align:center;">
          <div style="font-size:13px;color:var(--muted);margin-bottom:8px;">
            Your Hand · Current Score: <strong style="color:var(--accent-bright);font-size:18px;">${myScore}${myScore === 9 && myHand.length === 2 ? ' (NATURAL 9! 🔥)' : ''}</strong>
          </div>
          <div class="cards-row hand" style="gap:10px;margin-bottom:14px;">
            ${myHand.map((c) => renderCard(c, 'anim-card-pop')).join('')}
          </div>
          <div class="form-row" style="justify-content:center;">
            <button type="button" id="l9HitBtn" class="btn btn-primary" ${canAct && myHand.length < 3 ? '' : 'disabled'}>🃏 Hit (+1 Card)</button>
            <button type="button" id="l9StandBtn" class="btn btn-sky" ${canAct ? '' : 'disabled'}>✋ Stand</button>
          </div>
        </div>
      ` : ''}
    </div>
  `;

  container.querySelector('#l9HitBtn')?.addEventListener('click', () => onAction({ type: 'HIT' }));
  container.querySelector('#l9StandBtn')?.addEventListener('click', () => onAction({ type: 'STAND' }));
}
