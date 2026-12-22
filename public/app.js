/**
 * BoardGame Hub — Main Client App Controller.
 * Connects the Hub, Room Lobby, Transport Picker (Wi-Fi/LAN, Pass & Play, Nearby, Bluetooth),
 * and auto-detected game renderers (Snake & Ladder, Chess, Tic-Tac-Toe).
 */

import { MSG, TRANSPORT_MODES } from './shared/protocol.js';
import { getGameList, getPlayableGames, getGame, detectEngineProfile } from './shared/registry.js';
import { WifiLanTransport } from './shared/transports/wifi_lan.js';
import { LocalPassPlayTransport } from './shared/transports/local_passplay.js';
import { NearbyConnectionsTransport } from './shared/transports/nearby_connections.js';
import { BluetoothTransport } from './shared/transports/bluetooth.js';
import { renderSnakeLadder } from './ui/render_snake_ladder.js';
import { renderChess, resetChessUi } from './ui/render_chess.js';
import { renderDama, resetDamaUi } from './ui/render_dama.js';
import { renderPusoyDos, resetPusoyUi } from './ui/render_pusoy_dos.js';
import { renderTicTacToe } from './ui/render_tictactoe.js';

const THEMES = ['gold', 'emerald', 'cyber', 'crimson'];
const THEME_META = {
  gold: { label: 'Gold', metaColor: '#f59e0b' },
  emerald: { label: 'Emerald', metaColor: '#10b981' },
  cyber: { label: 'Cyber', metaColor: '#06b6d4' },
  crimson: { label: 'Crimson', metaColor: '#ef4444' },
};

function applyTheme(themeId) {
  const valid = THEMES.includes(themeId) ? themeId : 'gold';
  document.documentElement.setAttribute('data-theme', valid);
  localStorage.setItem('cg_theme', valid);
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute('content', THEME_META[valid].metaColor);
  document.querySelectorAll('[data-theme-pick]').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.themePick === valid);
  });
}

function resetAllGameUi() {
  resetChessUi();
  resetDamaUi();
  resetPusoyUi();
}

const mainView = document.getElementById('mainView');
const connBadge = document.getElementById('connBadge');
const toastEl = document.getElementById('toast');
const brandHome = document.getElementById('brandHome');

const state = {
  playerName: localStorage.getItem('bgh_name') || '',
  selectedTransport: 'wifi_lan',
  selectedGameId: 'snake_ladder',
  joinCode: new URLSearchParams(location.search).get('room') || '',
  transport: null,
  myId: null,
  room: null,
  lanInfo: null,
  busy: false,
};

let toastTimer = null;
function showToast(msg, kind = '') {
  toastEl.textContent = msg;
  toastEl.className = `toast ${kind}`.trim();
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toastEl.classList.add('hidden'), 3400);
}

function setBadge(text, cls = 'badge-muted') {
  connBadge.textContent = text;
  connBadge.className = `badge ${cls}`;
}

function createTransport(modeId) {
  switch (modeId) {
    case 'wifi_lan': return new WifiLanTransport();
    case 'local_passplay': return new LocalPassPlayTransport();
    case 'nearby': return new NearbyConnectionsTransport();
    case 'bluetooth': return new BluetoothTransport();
    default: return new WifiLanTransport();
  }
}

async function ensureTransport(modeId) {
  if (state.transport && state.transport.modeId === modeId && state.transport.connected) {
    return state.transport;
  }
  if (state.transport) {
    await state.transport.disconnect();
    state.transport = null;
  }
  const t = createTransport(modeId);
  t.onEvent(handleTransportEvent);
  await t.connect();
  state.transport = t;
  state.myId = t.clientId;
  const label = TRANSPORT_MODES.find((m) => m.id === modeId)?.shortName || modeId;
  setBadge(`● ${label}`, 'badge-live');
  return t;
}

function handleTransportEvent(msg) {
  if (msg.type === MSG.WELCOME) {
    state.myId = msg.clientId;
    return;
  }
  if (msg.type === 'TRANSPORT_STATUS') {
    if (msg.status === 'disconnected') {
      setBadge('Disconnected', 'badge-bridge');
      if (state.room && state.selectedTransport === 'wifi_lan') {
        showToast('Disconnected from Wi-Fi / LAN host.', 'error');
      }
    }
    return;
  }
  if (msg.type === MSG.ERROR) {
    showToast(msg.message || 'Action rejected.', 'error');
    return;
  }
  if (msg.type === MSG.ROOM_STATE) {
    const prevPhase = state.room?.phase;
    state.room = msg.room;
    if (state.room?.phase === 'playing' && prevPhase !== 'playing') {
      resetAllGameUi();
    }
    if (state.room?.lastEvent?.text && msg.room?.phase === 'lobby') {
      // Subtle feedback for joins/leaves
      showToast(state.room.lastEvent.text, 'ok');
    }
    render();
  }
}

async function fetchLanInfo() {
  try {
    const res = await fetch('/api/info');
    if (res.ok) {
      state.lanInfo = await res.json();
      if (!state.room) render();
    }
  } catch {
    // Running offline without LAN host API
  }
}

function saveName(name) {
  state.playerName = name;
  localStorage.setItem('bgh_name', name);
}

function copyText(text, label = 'Copied!') {
  if (navigator.clipboard?.writeText) {
    navigator.clipboard.writeText(text).then(() => showToast(label, 'ok')).catch(() => fallbackCopy(text, label));
  } else {
    fallbackCopy(text, label);
  }
}

function fallbackCopy(text, label) {
  const ta = document.createElement('textarea');
  ta.value = text;
  document.body.appendChild(ta);
  ta.select();
  try { document.execCommand('copy'); showToast(label, 'ok'); } catch {}
  ta.remove();
}

async function handleCreateRoom() {
  const name = state.playerName.trim() || 'Player 1';
  saveName(name);
  try {
    state.busy = true;
    const t = await ensureTransport(state.selectedTransport);
    await t.send({
      type: MSG.CREATE_ROOM,
      playerName: name,
      gameId: state.selectedGameId,
    });
  } catch (err) {
    showToast(err.message, 'error');
    setBadge('Idle', 'badge-muted');
  } finally {
    state.busy = false;
  }
}

async function handleJoinRoom() {
  const code = state.joinCode.trim().toUpperCase();
  if (code.length < 3) {
    showToast('Enter the 4-letter Room Code first.', 'error');
    return;
  }
  const name = state.playerName.trim() || 'Guest';
  saveName(name);
  try {
    state.busy = true;
    const t = await ensureTransport(state.selectedTransport);
    await t.send({
      type: MSG.JOIN_ROOM,
      roomCode: code,
      playerName: name,
    });
  } catch (err) {
    showToast(err.message, 'error');
    setBadge('Idle', 'badge-muted');
  } finally {
    state.busy = false;
  }
}

async function handleLeaveRoom() {
  if (state.transport) {
    try { await state.transport.send({ type: MSG.LEAVE_ROOM }); } catch {}
  }
  state.room = null;
  resetAllGameUi();
  render();
}

function renderHome() {
  const games = getGameList();
  const activeMode = TRANSPORT_MODES.find((m) => m.id === state.selectedTransport);
  const lanUrl = state.lanInfo?.lanUrls?.[0]?.url || location.origin;

  mainView.innerHTML = `
    <section class="card hero">
      <h1>Play Board Games Together — Offline &amp; Local</h1>
      <p>
        All-in-one Android · iOS · Web hub. Pick how phones connect, choose a game, and let the hub auto-detect the right game engine.
      </p>
      <div class="lan-banner">
        <div>
          <span style="color:var(--muted);font-size:12px;">Open on other phones (same Wi-Fi/Hotspot):</span><br />
          <span class="lan-url">${lanUrl}</span>
        </div>
        <button id="copyLanBtn" class="btn btn-sm btn-ghost">Copy URL</button>
      </div>
    </section>

    <section class="card">
      <div class="section-title">
        <span>1. Choose Connection Mode</span>
        <span class="badge ${activeMode.status === 'live' ? 'badge-live' : 'badge-bridge'}">${activeMode.statusLabel}</span>
      </div>
      <div class="transport-grid">
        ${TRANSPORT_MODES.map((m) => `
          <button class="transport-card ${state.selectedTransport === m.id ? 'active' : ''} ${m.status !== 'live' ? 'locked' : ''}" data-mode="${m.id}">
            <div class="transport-head">
              <div class="transport-name"><span>${m.icon}</span><span>${m.name}</span></div>
              <span class="badge ${m.status === 'live' ? 'badge-live' : 'badge-bridge'}">${m.status === 'live' ? 'Live' : 'Bridge'}</span>
            </div>
            <div class="transport-meta">
              <div><strong>Best:</strong> ${m.bestFor}</div>
              <div><strong>Range:</strong> ${m.range}</div>
            </div>
          </button>
        `).join('')}
      </div>
      <div style="margin-top:10px;font-size:12.5px;color:var(--muted);line-height:1.45;">
        ${activeMode.icon} <strong>${activeMode.name}:</strong> ${activeMode.description}
      </div>
    </section>

    <section class="card">
      <div class="section-title">
        <span>2. Pick a Game (Auto-Detects Engine)</span>
        <span class="badge badge-sky">Modular Registry</span>
      </div>
      <div class="games-grid">
        ${games.map((g) => {
          const eng = detectEngineProfile(g.id);
          const isPlayable = g.status === 'playable';
          return `
            <button class="game-card ${state.selectedGameId === g.id ? 'selected' : ''} ${isPlayable ? '' : 'planned'}" data-game="${g.id}" ${isPlayable ? '' : 'disabled'}>
              <div class="game-top">
                <div style="display:flex;align-items:center;gap:8px;">
                  <span class="game-icon">${g.icon}</span>
                  <div>
                    <div class="game-name">${g.name}</div>
                    <div class="game-hint">${g.tagalogHint}</div>
                  </div>
                </div>
                <span class="badge ${isPlayable ? 'badge-live' : 'badge-muted'}">${isPlayable ? `${g.minPlayers}–${g.maxPlayers}P` : 'Soon'}</span>
              </div>
              <div class="game-desc">${g.description}</div>
              <div class="game-foot">
                <span class="badge badge-sky">⚙ ${eng.label}</span>
              </div>
            </button>
          `;
        }).join('')}
      </div>
    </section>

    <section class="card">
      <div class="section-title"><span>3. Enter Lobby</span></div>
      <div class="form-row">
        <input id="nameInput" class="input" type="text" maxlength="18" placeholder="Your nickname (e.g. Juan)" value="${escapeAttr(state.playerName)}" />
        <button id="createBtn" class="btn btn-primary">
          ${activeMode.id === 'local_passplay' ? '▶ Start Pass & Play Lobby' : '＋ Create Room'}
        </button>
      </div>
      ${activeMode.id !== 'local_passplay' ? `
        <div class="form-row" style="margin-top:10px;">
          <input id="codeInput" class="input input-code" type="text" maxlength="6" placeholder="CODE" value="${escapeAttr(state.joinCode)}" />
          <button id="joinBtn" class="btn btn-sky" style="flex:1;">→ Join Existing Room</button>
        </div>
      ` : ''}
    </section>
  `;

  mainView.querySelector('#copyLanBtn')?.addEventListener('click', () => copyText(lanUrl, 'LAN URL copied!'));
  mainView.querySelector('#nameInput')?.addEventListener('input', (e) => saveName(e.target.value));
  mainView.querySelector('#codeInput')?.addEventListener('input', (e) => {
    state.joinCode = e.target.value.toUpperCase();
  });
  mainView.querySelector('#createBtn')?.addEventListener('click', handleCreateRoom);
  mainView.querySelector('#joinBtn')?.addEventListener('click', handleJoinRoom);

  mainView.querySelectorAll('[data-mode]').forEach((el) => {
    el.addEventListener('click', () => {
      state.selectedTransport = el.dataset.mode;
      render();
    });
  });

  mainView.querySelectorAll('[data-game]').forEach((el) => {
    el.addEventListener('click', () => {
      state.selectedGameId = el.dataset.game;
      render();
    });
  });
}

function renderLobby() {
  const room = state.room;
  const game = getGame(room.gameId);
  const eng = detectEngineProfile(room.gameId);
  const isHost = room.hostId === state.myId;
  const isLocal = room.transport === 'local_passplay';
  const playableGames = getPlayableGames();
  const baseUrl = state.lanInfo?.lanUrls?.[0]?.url || location.origin;
  const shareUrl = `${baseUrl}/?room=${room.code}`;
  const canStart = isHost && room.players.length >= game.minPlayers;

  mainView.innerHTML = `
    <section class="card">
      <div class="lobby-header">
        <div>
          <div style="font-size:12px;color:var(--muted);margin-bottom:4px;">
            ${isLocal ? '📱 Local Pass & Play' : '📶 Wi-Fi / LAN Room'} · <span class="badge badge-sky">⚙ ${eng.label}</span>
          </div>
          <h2 style="margin:0;font-size:22px;">${game.icon} ${game.name} Lobby</h2>
        </div>
        ${!isLocal ? `
          <div class="room-code-box">
            <div class="room-code-label">Room Code</div>
            <div class="room-code-value">${room.code}</div>
          </div>
        ` : ''}
      </div>

      ${!isLocal ? `
        <div class="lan-banner">
          <div>
            <span style="color:var(--muted);font-size:12px;">Invite link for other phones:</span><br />
            <span class="lan-url">${shareUrl}</span>
          </div>
          <button id="copyInviteBtn" class="btn btn-sm btn-ghost">Copy Link</button>
        </div>
      ` : ''}
    </section>

    <section class="card">
      <div class="section-title">
        <span>Players (${room.players.length}/${game.maxPlayers})</span>
        <span class="badge badge-muted">Min ${game.minPlayers}</span>
      </div>
      <div class="players-list">
        ${room.players.map((p) => `
          <div class="player-chip">
            <div class="player-info">
              <span class="color-dot" style="background:${p.color};"></span>
              <span class="player-name">${escapeHtml(p.name)}${p.id === state.myId ? ' (You)' : ''}</span>
            </div>
            <div style="display:flex;gap:5px;align-items:center;">
              ${p.isHost ? '<span class="badge badge-bridge">Host</span>' : '<span class="badge badge-live">Ready</span>'}
              ${isLocal && room.players.length > 2 ? `<button class="btn btn-sm btn-ghost" data-remove="${p.id}" title="Remove">✕</button>` : ''}
            </div>
          </div>
        `).join('')}
      </div>

      ${isLocal && room.players.length < game.maxPlayers ? `
        <div class="form-row" style="margin-top:12px;">
          <input id="newLocalName" class="input" maxlength="18" placeholder="Add player name (e.g. Maria)" />
          <button id="addLocalBtn" class="btn btn-sky">＋ Add Player</button>
        </div>
      ` : ''}
    </section>

    <section class="card">
      <div class="section-title"><span>Switch Game</span></div>
      <div class="form-row">
        ${playableGames.map((g) => `
          <button class="btn ${g.id === room.gameId ? 'btn-primary' : 'btn-ghost'}" data-switch="${g.id}" ${isHost ? '' : 'disabled'}>
            ${g.icon} ${g.name}
          </button>
        `).join('')}
      </div>
    </section>

    <div class="form-row">
      <button id="leaveBtn" class="btn btn-ghost">← Leave Room</button>
      <button id="startBtn" class="btn btn-primary" style="flex:1;" ${canStart ? '' : 'disabled'}>
        ${!isHost
          ? 'Waiting for Host to start…'
          : room.players.length < game.minPlayers
          ? `Waiting for ${game.minPlayers - room.players.length} more player(s)…`
          : `▶ Start ${game.name}`}
      </button>
    </div>
  `;

  mainView.querySelector('#copyInviteBtn')?.addEventListener('click', () => copyText(shareUrl, 'Invite link copied!'));
  mainView.querySelector('#leaveBtn')?.addEventListener('click', handleLeaveRoom);
  mainView.querySelector('#startBtn')?.addEventListener('click', () => {
    state.transport.send({ type: MSG.START_GAME });
  });

  mainView.querySelector('#addLocalBtn')?.addEventListener('click', () => {
    const inp = mainView.querySelector('#newLocalName');
    state.transport.send({ type: 'LOCAL_ADD_PLAYER', name: inp.value });
  });

  mainView.querySelectorAll('[data-remove]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.transport.send({ type: 'LOCAL_REMOVE_PLAYER', playerId: btn.dataset.remove });
    });
  });

  mainView.querySelectorAll('[data-switch]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.transport.send({ type: MSG.SELECT_GAME, gameId: btn.dataset.switch });
    });
  });
}

function renderGame() {
  const room = state.room;
  const game = getGame(room.gameId);
  const isHost = room.hostId === state.myId;
  const isLocal = room.transport === 'local_passplay';

  mainView.innerHTML = `
    <div class="card game-toolbar">
      <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
        <strong style="font-size:16px;">${game.icon} ${game.name}</strong>
        ${!isLocal ? `<span class="badge badge-muted">Room ${room.code}</span>` : '<span class="badge badge-live">Pass &amp; Play</span>'}
      </div>
      <div style="display:flex;gap:8px;flex-wrap:wrap;">
        ${isHost ? '<button id="rematchBtn" class="btn btn-sm btn-primary">↻ Rematch</button>' : ''}
        ${isHost ? '<button id="lobbyBtn" class="btn btn-sm btn-ghost">Lobby</button>' : ''}
        <button id="exitGameBtn" class="btn btn-sm btn-ghost">Leave</button>
      </div>
    </div>
    <div id="gameBoardMount"></div>
  `;

  mainView.querySelector('#rematchBtn')?.addEventListener('click', () => {
    resetAllGameUi();
    state.transport.send({ type: MSG.REMATCH });
  });
  mainView.querySelector('#lobbyBtn')?.addEventListener('click', () => {
    resetAllGameUi();
    state.transport.send({ type: MSG.RETURN_LOBBY });
  });
  mainView.querySelector('#exitGameBtn')?.addEventListener('click', handleLeaveRoom);

  const mount = mainView.querySelector('#gameBoardMount');
  const ctx = {
    gameState: room.gameState,
    myId: state.myId,
    isLocalMode: isLocal,
    onAction: (action) => state.transport.send({ type: MSG.GAME_ACTION, action }),
  };

  if (room.gameId === 'snake_ladder') renderSnakeLadder(mount, ctx);
  else if (room.gameId === 'chess') renderChess(mount, ctx);
  else if (room.gameId === 'dama') renderDama(mount, ctx);
  else if (room.gameId === 'pusoy_dos') renderPusoyDos(mount, ctx);
  else if (room.gameId === 'tictactoe') renderTicTacToe(mount, ctx);
}

function render() {
  if (!state.room) {
    renderHome();
  } else if (state.room.phase === 'lobby') {
    renderLobby();
  } else {
    renderGame();
  }
}

function escapeHtml(s) {
  return String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}
function escapeAttr(s) {
  return escapeHtml(s);
}

brandHome.addEventListener('click', () => {
  if (state.room && confirm('Leave the current room and return to Hub?')) {
    handleLeaveRoom();
  }
});

// Theme Picker wiring
document.querySelectorAll('[data-theme-pick]').forEach((btn) => {
  btn.addEventListener('click', () => {
    const pick = btn.dataset.themePick;
    applyTheme(pick);
    showToast(`Theme: ${THEME_META[pick].label}`, 'ok');
  });
});

// Boot
applyTheme(localStorage.getItem('cg_theme') || 'gold');
render();
fetchLanInfo();
