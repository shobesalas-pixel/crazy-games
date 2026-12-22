/**
 * Interactive 10×10 Snake & Ladder Board Renderer (with SVG ladders & curved snakes).
 */

import { LADDERS, SNAKES } from '../shared/games/snake_ladder.js';
import { playHop, playLadder, playSnake } from '../shared/audio.js';

const DIE_FACES = ['🎲', '⚀', '⚁', '⚂', '⚃', '⚄', '⚅'];
let lastSnlAnimSeq = 0;
let snlAnimTimers = [];

export function resetSnakeLadderAnim() {
  snlAnimTimers.forEach((id) => clearTimeout(id));
  snlAnimTimers = [];
  lastSnlAnimSeq = 0;
}

function clearSnlTimers() {
  snlAnimTimers.forEach((id) => clearTimeout(id));
  snlAnimTimers = [];
}

function buildSnlSteps(ev) {
  const steps = [];
  const start = Math.max(0, ev.from || 0);
  const dice = ev.dice || 0;
  if (ev.bounced) {
    // Walk up to 100 then bounce back!
    for (let s = start + 1; s <= 100; s++) steps.push({ pos: s, mode: 'hop' });
    for (let s = 99; s >= ev.landedBeforeSpecial; s--) steps.push({ pos: s, mode: 'bounce' });
  } else if (ev.type === 'stay') {
    steps.push({ pos: start, mode: 'stay' });
  } else {
    const end = ev.landedBeforeSpecial;
    for (let s = start + 1; s <= end; s++) steps.push({ pos: s, mode: 'hop' });
  }
  return steps;
}

function cellToRowCol(num) {
  const zero = num - 1;
  const rowFromBottom = Math.floor(zero / 10);
  const colInRow = zero % 10;
  const col = rowFromBottom % 2 === 0 ? colInRow : 9 - colInRow;
  const row = 9 - rowFromBottom; // 0 = top row
  return { row, col };
}

function cellCenterPct(num) {
  const { row, col } = cellToRowCol(num);
  return {
    x: col * 10 + 5,
    y: row * 10 + 5,
  };
}

function buildOverlaySvg() {
  const laddersMarkup = Object.entries(LADDERS)
    .map(([fromStr, to]) => {
      const a = cellCenterPct(Number(fromStr));
      const b = cellCenterPct(to);
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const len = Math.hypot(dx, dy) || 1;
      const nx = (-dy / len) * 1.4;
      const ny = (dx / len) * 1.4;

      const rungs = Math.max(3, Math.floor(len / 6));
      let rungLines = '';
      for (let i = 1; i < rungs; i++) {
        const t = i / rungs;
        const rx = a.x + dx * t;
        const ry = a.y + dy * t;
        rungLines += `<line x1="${(rx - nx).toFixed(2)}" y1="${(ry - ny).toFixed(2)}" x2="${(rx + nx).toFixed(2)}" y2="${(ry + ny).toFixed(2)}" stroke="#fde68a" stroke-width="0.9" stroke-linecap="round"/>`;
      }

      return `
        <g opacity="0.94">
          <line x1="${(a.x - nx).toFixed(2)}" y1="${(a.y - ny).toFixed(2)}" x2="${(b.x - nx).toFixed(2)}" y2="${(b.y - ny).toFixed(2)}" stroke="#92400e" stroke-width="1.35" stroke-linecap="round"/>
          <line x1="${(a.x + nx).toFixed(2)}" y1="${(a.y + ny).toFixed(2)}" x2="${(b.x + nx).toFixed(2)}" y2="${(b.y + ny).toFixed(2)}" stroke="#92400e" stroke-width="1.35" stroke-linecap="round"/>
          ${rungLines}
        </g>
      `;
    })
    .join('');

  const snakesMarkup = Object.entries(SNAKES)
    .map(([headStr, tail]) => {
      const a = cellCenterPct(Number(headStr));
      const b = cellCenterPct(tail);
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const len = Math.hypot(dx, dy) || 1;
      const nx = (-dy / len) * 5.2;
      const ny = (dx / len) * 5.2;
      const c1x = a.x + dx * 0.33 + nx;
      const c1y = a.y + dy * 0.33 + ny;
      const c2x = a.x + dx * 0.66 - nx;
      const c2y = a.y + dy * 0.66 - ny;
      const d = `M ${a.x.toFixed(2)} ${a.y.toFixed(2)} C ${c1x.toFixed(2)} ${c1y.toFixed(2)}, ${c2x.toFixed(2)} ${c2y.toFixed(2)}, ${b.x.toFixed(2)} ${b.y.toFixed(2)}`;

      return `
        <g opacity="0.92">
          <path d="${d}" fill="none" stroke="#14532d" stroke-width="3.2" stroke-linecap="round"/>
          <path d="${d}" fill="none" stroke="#ef4444" stroke-width="1.9" stroke-linecap="round" stroke-dasharray="3.2 2.4"/>
          <circle cx="${a.x.toFixed(2)}" cy="${a.y.toFixed(2)}" r="2.2" fill="#dc2626" stroke="#fff" stroke-width="0.5"/>
          <circle cx="${(a.x - 0.7).toFixed(2)}" cy="${(a.y - 0.5).toFixed(2)}" r="0.45" fill="#fff"/>
          <circle cx="${(a.x + 0.7).toFixed(2)}" cy="${(a.y - 0.5).toFixed(2)}" r="0.45" fill="#fff"/>
        </g>
      `;
    })
    .join('');

  return `<svg class="snl-svg" viewBox="0 0 100 100" preserveAspectRatio="none">${laddersMarkup}${snakesMarkup}</svg>`;
}

const OVERLAY_SVG = buildOverlaySvg();

export function renderSnakeLadder(container, ctx) {
  const { gameState, myId, isLocalMode, onAction } = ctx;
  const current = gameState.players[gameState.currentTurnIndex];
  const canRoll = gameState.status === 'playing' && !current?.isBot && (isLocalMode || current?.id === myId);
  const winner = gameState.winnerId ? gameState.players.find((p) => p.id === gameState.winnerId) : null;

  // Build cells 100 down to 1 visually
  let cellsHtml = '';
  for (let row = 0; row < 10; row++) {
    const rowFromBottom = 9 - row;
    for (let col = 0; col < 10; col++) {
      const colInRow = rowFromBottom % 2 === 0 ? col : 9 - col;
      const num = rowFromBottom * 10 + colInRow + 1;
      const colorClass = num === 1 ? 'is-start' : num === 100 ? 'is-finish' : `c${(row + col) % 4}`;
      const badge = num === 100 ? ' 🏆' : num === 1 ? ' ▶' : '';
      cellsHtml += `<div class="snl-cell ${colorClass}">${num}${badge}</div>`;
    }
  }

  // Group tokens sharing the same square so they don't hide each other
  const ev = gameState.lastEvent;
  const shouldAnimate = Boolean(ev && ev.seq && ev.seq !== lastSnlAnimSeq && gameState.rollSeq > 0);
  if (shouldAnimate) {
    lastSnlAnimSeq = ev.seq;
    clearSnlTimers();
  }
  if (gameState.rollSeq === 0) {
    lastSnlAnimSeq = 0;
    clearSnlTimers();
  }

  const animPlayerId = shouldAnimate ? ev.playerId : null;
  const groups = new Map();
  const offBoard = [];
  gameState.players.forEach((p, idx) => {
    const drawPos = p.id === animPlayerId ? (ev.from || 0) : p.position;
    if (drawPos <= 0) {
      offBoard.push({ p, idx });
    } else {
      if (!groups.has(drawPos)) groups.set(drawPos, []);
      groups.get(drawPos).push({ p, idx });
    }
  });

  const offsets = [
    [0, 0], [-2.1, -1.7], [2.1, -1.7], [-2.1, 1.9], [2.1, 1.9], [0, -2.5],
  ];
  let tokensHtml = '';
  for (const [pos, list] of groups.entries()) {
    const center = cellCenterPct(pos);
    list.forEach(({ p, idx }, subIdx) => {
      const [ox, oy] = list.length === 1 ? [0, 0] : offsets[subIdx % offsets.length];
      tokensHtml += `<div class="snl-token" data-snl-tok="${p.id}" style="left:${(center.x + ox).toFixed(2)}%;top:${(center.y + oy).toFixed(2)}%;background:${p.color}" title="${p.name} (#${pos})">${idx + 1}</div>`;
    });
  }
  // Ensure animating player who started at 0 still has a movable DOM token
  if (animPlayerId && (ev.from || 0) <= 0) {
    const pIdx = gameState.players.findIndex((p) => p.id === animPlayerId);
    const p = gameState.players[pIdx];
    const startPt = cellCenterPct(1);
    if (p) {
      tokensHtml += `<div class="snl-token" data-snl-tok="${p.id}" style="left:${startPt.x.toFixed(2)}%;top:${(startPt.y + 6).toFixed(2)}%;background:${p.color};opacity:0.9;" title="${p.name}">${pIdx + 1}</div>`;
    }
  }

  const bannerClass = winner ? 'turn-banner win' : 'turn-banner';
  const bannerText = winner
    ? `🏆 ${winner.name} wins Snake & Ladder!`
    : `Turn: <span style="color:${current.color}">●</span> ${current.name}${!isLocalMode && current.id === myId ? ' (YOU)' : ''}`;

  container.innerHTML = `
    <div class="${bannerClass}">
      <div>${bannerText}</div>
      <div class="badge badge-muted">Exact 100 · Bonus on 6</div>
    </div>

    <div class="game-layout" style="margin-top:12px;">
      <div class="board-wrap">
        <div class="snl-board" id="snlBoard">
          <div class="snl-grid">${cellsHtml}</div>
          ${OVERLAY_SVG}
          <div class="snl-tokens">${tokensHtml}</div>
          <div class="snl-fx-badge hidden" id="snlFxBadge"></div>
        </div>
        ${offBoard.length > 0 ? `
          <div class="staging-tray">
            <span>Waiting to enter:</span>
            ${offBoard.map(({ p, idx }) => `<span class="badge badge-muted"><span style="display:inline-block;width:10px;height:10px;border-radius:50%;background:${p.color}"></span>${idx + 1}. ${p.name}</span>`).join('')}
          </div>
        ` : ''}
      </div>

      <div style="display:flex;flex-direction:column;gap:12px;">
        <div class="card dice-box">
          <div class="die-face" id="snlDie">${DIE_FACES[gameState.lastRoll || 0]}</div>
          <div style="font-size:12px;color:var(--muted);">
            ${gameState.lastRoll ? `Last roll: <strong>${gameState.lastRoll}</strong>` : 'Tap Roll to start'}
          </div>
          <button id="rollBtn" class="btn btn-primary" style="width:100%;" ${canRoll ? '' : 'disabled'}>
            ${winner ? 'Match Finished' : current.isBot ? `🤖 ${current.name} thinking…` : canRoll ? `🎲 Roll Dice (${current.name})` : `Waiting for ${current.name}…`}
          </button>
        </div>

        <div class="card">
          <div class="section-title">Players</div>
          <div style="display:flex;flex-direction:column;gap:6px;">
            ${gameState.players.map((p, idx) => `
              <div class="player-chip" style="${idx === gameState.currentTurnIndex && !winner ? 'border-color:var(--accent);' : ''}">
                <div class="player-info">
                  <span class="color-dot" style="background:${p.color};display:flex;align-items:center;justify-content:center;font-size:9px;font-weight:900;color:#fff;">${idx + 1}</span>
                  <span class="player-name">${p.name}</span>
                </div>
                <span class="badge badge-muted">${p.position === 0 ? 'Start' : `#${p.position}`}</span>
              </div>
            `).join('')}
          </div>
        </div>

        <div class="card">
          <div class="section-title">Move Log</div>
          <div class="log-list">
            ${gameState.history.map((h) => `<div class="log-item ${h.type}">${h.text}</div>`).join('')}
          </div>
        </div>
      </div>
    </div>
  `;

  const rollBtn = container.querySelector('#rollBtn');
  if (rollBtn && canRoll) {
    rollBtn.addEventListener('click', () => {
      const dieEl = container.querySelector('#snlDie');
      if (dieEl) dieEl.classList.add('rolling');
      onAction({ type: 'ROLL_DICE' });
    });
  }

  // Run smooth step-by-step hop, ladder climb & snake bite animations!
  if (shouldAnimate && ev) {
    const tok = container.querySelector(`[data-snl-tok="${ev.playerId}"]`);
    const dieEl = container.querySelector('#snlDie');
    const boardEl = container.querySelector('#snlBoard');
    const fxBadge = container.querySelector('#snlFxBadge');

    if (dieEl) {
      dieEl.classList.remove('rolling');
      void dieEl.offsetWidth;
      dieEl.classList.add('rolling');
    }

    const showFx = (text, kind) => {
      if (!fxBadge) return;
      fxBadge.textContent = text;
      fxBadge.className = `snl-fx-badge ${kind}`;
    };

    const moveTokTo = (pos, cls) => {
      if (!tok || pos < 1 || pos > 100) return;
      const pt = cellCenterPct(pos);
      tok.classList.remove('hop', 'climb', 'bitten');
      void tok.offsetWidth;
      tok.style.left = `${pt.x.toFixed(2)}%`;
      tok.style.top = `${pt.y.toFixed(2)}%`;
      if (cls) tok.classList.add(cls);
    };

    const steps = buildSnlSteps(ev);
    let delay = 140;
    steps.forEach((st) => {
      snlAnimTimers.push(setTimeout(() => {
        moveTokTo(st.pos, 'hop');
        if (st.mode === 'bounce') showFx(`↩ Bounce #${st.pos}`, 'warn');
        playHop();
      }, delay));
      delay += 210;
    });

    if (ev.climbed) {
      snlAnimTimers.push(setTimeout(() => {
        showFx(`🪜 Ladder! ${ev.climbed.from} → ${ev.climbed.to}`, 'ladder');
        playLadder();
        if (tok) {
          tok.style.transition = 'left 0.65s cubic-bezier(0.22,1,0.36,1), top 0.65s cubic-bezier(0.22,1,0.36,1)';
          moveTokTo(ev.climbed.to, 'climb');
        }
      }, delay + 100));
      delay += 820;
    } else if (ev.bitten) {
      snlAnimTimers.push(setTimeout(() => {
        showFx(`🐍 Snake Bite! ${ev.bitten.from} → ${ev.bitten.to}`, 'snake');
        boardEl?.classList.add('snl-shake');
        playSnake();
        if (tok) {
          tok.style.transition = 'left 0.65s ease-in, top 0.65s ease-in';
          moveTokTo(ev.bitten.to, 'bitten');
        }
      }, delay + 100));
      snlAnimTimers.push(setTimeout(() => boardEl?.classList.remove('snl-shake'), delay + 520));
      delay += 820;
    } else if (ev.extraTurn) {
      snlAnimTimers.push(setTimeout(() => showFx('🎲 Rolled 6! Bonus Turn!', 'ladder'), delay));
    }

    snlAnimTimers.push(setTimeout(() => {
      if (fxBadge) fxBadge.classList.add('hidden');
      if (tok) tok.style.transition = '';
    }, delay + 950));
  }
}
