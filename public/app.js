/**
 * Crazy Games — Main Client App Controller (Developer: R.D.L 👑).
 * Features:
 * - First-launch Onboarding Setup (Name, Avatar Upload/Emoji, Background Preset/Upload, Theme)
 * - Dedicated Profile Tab with persistent win/loss/streak stats
 * - Accent Color Theme Picker (Gold, Emerald, Cyber, Crimson)
 * - All 4 Connection Modes (Wi-Fi/LAN, Solo Bot / Pass & Play, Nearby P2P, Bluetooth RFCOMM)
 * - All 6 Playable Games (Snake & Ladder, Ludo, Chess, Dama, Pusoy Dos, Tic-Tac-Toe)
 * - AI Bots (Easy, Normal, Hard) across all 6 games!
 */

import { MSG, TRANSPORT_MODES } from './shared/protocol.js';
import { getGameList, getPlayableGames, getGame, detectEngineProfile } from './shared/registry.js';
import { BOT_LEVELS } from './shared/ai/bots.js';
import {
  AVATAR_EMOJIS,
  BG_PRESETS,
  loadProfile,
  saveProfile,
  recordMatchResult,
  applyBackground,
  compressImageFile,
  renderAvatarHtml,
} from './shared/profile.js';
import { WifiLanTransport } from './shared/transports/wifi_lan.js';
import { LocalPassPlayTransport } from './shared/transports/local_passplay.js';
import { NearbyConnectionsTransport } from './shared/transports/nearby_connections.js';
import { BluetoothTransport } from './shared/transports/bluetooth.js';
import { renderSnakeLadder } from './ui/render_snake_ladder.js';
import { renderLudo } from './ui/render_ludo.js';
import { renderChess, resetChessUi } from './ui/render_chess.js';
import { renderDama, resetDamaUi } from './ui/render_dama.js';
import { renderPusoyDos, resetPusoyUi } from './ui/render_pusoy_dos.js';
import { renderTicTacToe } from './ui/render_tictactoe.js';

const mainView = document.getElementById('mainView');
const modalRoot = document.getElementById('modalRoot');
const connBadge = document.getElementById('connBadge');
const toastEl = document.getElementById('toast');
const brandHome = document.getElementById('brandHome');
const navAvatar = document.getElementById('navAvatar');
const navProfileLabel = document.getElementById('navProfileLabel');

const THEMES = ['gold', 'emerald', 'cyber', 'crimson'];
const THEME_META = {
  gold: { label: 'Gold', metaColor: '#f59e0b' },
  emerald: { label: 'Emerald', metaColor: '#10b981' },
  cyber: { label: 'Cyber', metaColor: '#06b6d4' },
  crimson: { label: 'Crimson', metaColor: '#ef4444' },
};

const state = {
  profile: loadProfile(),
  activeTab: 'play', // 'play' | 'profile'
  selectedTransport: 'local_passplay',
  selectedGameId: 'snake_ladder',
  botLevel: 'normal',
  p2pRole: 'host', // 'host' | 'client' for Nearby / Bluetooth
  btAddress: '',
  joinCode: new URLSearchParams(location.search).get('room') || '',
  transport: null,
  myId: null,
  room: null,
  lanInfo: null,
  recordedMatchKey: null,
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

function updateNavUi() {
  document.querySelectorAll('[data-tab]').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.tab === state.activeTab);
  });
  navAvatar.innerHTML = renderAvatarHtml(state.profile, 22);
  navProfileLabel.textContent = state.profile.name ? state.profile.name : 'Profile';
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

async function ensureTransport(modeId, options = {}) {
  if (state.transport && state.transport.modeId === modeId && state.transport.connected) {
    return state.transport;
  }
  if (state.transport) {
    await state.transport.disconnect();
    state.transport = null;
  }
  const t = createTransport(modeId);
  t.onEvent(handleTransportEvent);
  await t.connect(options);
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
      state.recordedMatchKey = null;
    }
    // Track player stats when a match finishes!
    if (state.room?.phase === 'playing' && state.room.gameState?.status === 'finished') {
      const key = `${state.room.code}:${state.room.gameId}:${state.room.gameState.winnerId || 'draw'}:${state.room.gameState.moveSeq || state.room.gameState.rollSeq || state.room.gameState.moveCount || 1}`;
      if (state.recordedMatchKey !== key) {
        state.recordedMatchKey = key;
        const myGamePlayerId = state.room.transport === 'local_passplay' ? 'p1' : state.myId;
        const won = state.room.gameState.winnerId === myGamePlayerId;
        state.profile = recordMatchResult(state.profile, state.room.gameId, won);
      }
    }
    if (state.room) state.activeTab = 'play';
    render();
  }
}

async function fetchLanInfo() {
  try {
    const res = await fetch('/api/info');
    if (res.ok) {
      state.lanInfo = await res.json();
      if (!state.room && state.activeTab === 'play') render();
    }
  } catch {}
}

function copyText(text, label = 'Copied!') {
  if (navigator.clipboard?.writeText) {
    navigator.clipboard.writeText(text).then(() => showToast(label, 'ok')).catch(() => fallbackCopy(text, label));
  } else fallbackCopy(text, label);
}
function fallbackCopy(text, label) {
  const ta = document.createElement('textarea');
  ta.value = text;
  document.body.appendChild(ta);
  ta.select();
  try { document.execCommand('copy'); showToast(label, 'ok'); } catch {}
  ta.remove();
}

async function startRoom({ vsBot = false } = {}) {
  const name = state.profile.name?.trim() || 'Player 1';
  const mode = vsBot ? 'local_passplay' : state.selectedTransport;
  try {
    const t = await ensureTransport(mode, {
      role: state.p2pRole,
      nickname: name,
      deviceAddress: state.btAddress,
    });
    await t.send({
      type: MSG.CREATE_ROOM,
      playerName: name,
      gameId: state.selectedGameId,
      vsBot,
      botLevel: state.botLevel,
    });
  } catch (err) {
    showToast(err.message, 'error');
    setBadge('Idle', 'badge-muted');
  }
}

async function handleJoinRoom() {
  const name = state.profile.name?.trim() || 'Guest';
  const code = state.joinCode.trim().toUpperCase();
  if (state.selectedTransport === 'wifi_lan' && code.length < 3) {
    showToast('Enter the 4-letter Room Code first.', 'error');
    return;
  }
  try {
    const t = await ensureTransport(state.selectedTransport, {
      role: 'client',
      nickname: name,
      deviceAddress: state.btAddress,
    });
    await t.send({
      type: MSG.JOIN_ROOM,
      roomCode: code || 'P2P1',
      playerName: name,
    });
  } catch (err) {
    showToast(err.message, 'error');
    setBadge('Idle', 'badge-muted');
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

/* ==================== ONBOARDING MODAL ==================== */
function renderOnboardingModal() {
  if (state.profile.onboarded) {
    modalRoot.innerHTML = '';
    return;
  }

  const p = state.profile;
  modalRoot.innerHTML = `
    <div class="modal-backdrop">
      <div class="modal-card">
        <div style="text-align:center;">
          <img src="/icons/crazy-games-icon.svg" alt="Crazy Games" style="width:64px;height:64px;border-radius:16px;box-shadow:0 0 22px var(--accent-glow);" />
          <h2 style="margin:8px 0 2px;font-size:22px;">Welcome to Crazy Games 👑</h2>
          <div class="dev-credit" style="margin-top:4px;">Developer: R.D.L 👑</div>
          <p style="font-size:13px;color:var(--muted);margin:10px 0 0;">Set up your player profile first — you can edit this anytime in the Profile tab.</p>
        </div>

        <div style="display:flex;align-items:center;gap:12px;">
          ${renderAvatarHtml(p, 58)}
          <div style="flex:1;display:flex;flex-direction:column;gap:6px;">
            <input id="obName" class="input" maxlength="18" placeholder="Enter your nickname…" value="${escapeAttr(p.name)}" />
            <label class="btn btn-sm btn-ghost upload-btn">
              📷 Upload Avatar Photo
              <input id="obAvatarFile" type="file" accept="image/*" />
            </label>
          </div>
        </div>

        <div>
          <div class="section-title" style="margin-bottom:6px;">Or Pick Emoji Avatar</div>
          <div class="emoji-grid">
            ${AVATAR_EMOJIS.map((em) => `
              <button type="button" class="emoji-btn ${!p.avatarDataUrl && p.avatarEmoji === em ? 'active' : ''}" data-ob-emoji="${em}">${em}</button>
            `).join('')}
          </div>
        </div>

        <div>
          <div class="section-title" style="margin-bottom:6px;">
            <span>Background</span>
            <label class="btn btn-sm btn-ghost upload-btn">
              🖼 Upload BG
              <input id="obBgFile" type="file" accept="image/*" />
            </label>
          </div>
          <div class="bg-grid">
            ${BG_PRESETS.map((bg) => `
              <button type="button" class="bg-swatch ${!p.bgImageDataUrl && p.bgPreset === bg.id ? 'active' : ''}" data-ob-bg="${bg.id}" style="background:${bg.css};">${bg.label}</button>
            `).join('')}
          </div>
        </div>

        <div>
          <div class="section-title" style="margin-bottom:6px;">Accent Theme (Changes Glow!)</div>
          <div class="bot-level-row">
            ${THEMES.map((t) => `<button type="button" class="bot-pill ${document.documentElement.getAttribute('data-theme') === t ? 'active' : ''}" data-ob-theme="${t}">${THEME_META[t].label}</button>`).join('')}
          </div>
        </div>

        <div class="form-row">
          <button type="button" id="obSkip" class="btn btn-ghost">Skip</button>
          <button type="button" id="obSave" class="btn btn-primary" style="flex:1;">Save &amp; Enter Crazy Games</button>
        </div>
      </div>
    </div>
  `;

  modalRoot.querySelector('#obName')?.addEventListener('input', (e) => {
    state.profile.name = e.target.value;
  });

  modalRoot.querySelector('#obAvatarFile')?.addEventListener('change', async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      state.profile.avatarDataUrl = await compressImageFile(file, 200, 0.82);
      renderOnboardingModal();
    } catch (err) {
      showToast(err.message, 'error');
    }
  });

  modalRoot.querySelector('#obBgFile')?.addEventListener('change', async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      state.profile.bgImageDataUrl = await compressImageFile(file, 960, 0.72);
      applyBackground(state.profile);
      renderOnboardingModal();
      showToast('Background uploaded!', 'ok');
    } catch (err) {
      showToast(err.message, 'error');
    }
  });

  modalRoot.querySelectorAll('[data-ob-emoji]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.profile.avatarDataUrl = '';
      state.profile.avatarEmoji = btn.dataset.obEmoji;
      renderOnboardingModal();
    });
  });

  modalRoot.querySelectorAll('[data-ob-bg]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.profile.bgImageDataUrl = '';
      state.profile.bgPreset = btn.dataset.obBg;
      applyBackground(state.profile);
      renderOnboardingModal();
    });
  });

  modalRoot.querySelectorAll('[data-ob-theme]').forEach((btn) => {
    btn.addEventListener('click', () => {
      applyTheme(btn.dataset.obTheme);
      renderOnboardingModal();
    });
  });

  const finish = (useDefaultName) => {
    if (useDefaultName && !state.profile.name.trim()) state.profile.name = 'Player 1';
    state.profile.name = state.profile.name.trim() || 'Player 1';
    state.profile.onboarded = true;
    saveProfile(state.profile);
    applyBackground(state.profile);
    modalRoot.innerHTML = '';
    updateNavUi();
    render();
    showToast(`Welcome, ${state.profile.name}!`, 'ok');
  };

  modalRoot.querySelector('#obSkip')?.addEventListener('click', () => finish(true));
  modalRoot.querySelector('#obSave')?.addEventListener('click', () => finish(false));
}

/* ==================== PROFILE TAB ==================== */
function renderProfileTab() {
  const p = state.profile;
  const st = p.stats;
  const winRate = st.played > 0 ? Math.round((st.wins / st.played) * 100) : 0;

  mainView.innerHTML = `
    <section class="card">
      <div class="profile-hero">
        ${renderAvatarHtml(p, 72)}
        <div style="flex:1;min-width:180px;">
          <h2 style="margin:0 0 4px;">${escapeHtml(p.name || 'Player 1')}</h2>
          <div style="font-size:12.5px;color:var(--muted);">Crazy Games Profile · Saved offline on device</div>
          <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:8px;">
            <label class="btn btn-sm btn-primary upload-btn">
              📷 Upload Avatar
              <input id="pfAvatarFile" type="file" accept="image/*" />
            </label>
            ${p.avatarDataUrl ? '<button id="pfClearAvatar" class="btn btn-sm btn-ghost">Remove Photo</button>' : ''}
          </div>
        </div>
      </div>

      <div class="form-row" style="margin-top:14px;">
        <input id="pfName" class="input" maxlength="18" placeholder="Your nickname" value="${escapeAttr(p.name)}" />
        <button id="pfSaveName" class="btn btn-primary">Save Name</button>
      </div>
    </section>

    <section class="card">
      <div class="section-title"><span>Player Stats</span></div>
      <div class="stats-grid">
        <div class="stat-card"><div class="stat-val">${st.played}</div><div class="stat-lbl">Played</div></div>
        <div class="stat-card"><div class="stat-val">${st.wins}</div><div class="stat-lbl">Wins</div></div>
        <div class="stat-card"><div class="stat-val">${winRate}%</div><div class="stat-lbl">Win Rate</div></div>
        <div class="stat-card"><div class="stat-val">${st.bestStreak}</div><div class="stat-lbl">Best Streak</div></div>
      </div>
    </section>

    <section class="card">
      <div class="section-title"><span>Emoji Avatar</span></div>
      <div class="emoji-grid">
        ${AVATAR_EMOJIS.map((em) => `
          <button type="button" class="emoji-btn ${!p.avatarDataUrl && p.avatarEmoji === em ? 'active' : ''}" data-pf-emoji="${em}">${em}</button>
        `).join('')}
      </div>
    </section>

    <section class="card">
      <div class="section-title">
        <span>Custom Background</span>
        <div style="display:flex;gap:6px;">
          <label class="btn btn-sm btn-sky upload-btn">
            🖼 Upload Image
            <input id="pfBgFile" type="file" accept="image/*" />
          </label>
          ${p.bgImageDataUrl ? '<button id="pfClearBg" class="btn btn-sm btn-ghost">Clear</button>' : ''}
        </div>
      </div>
      <div class="bg-grid">
        ${BG_PRESETS.map((bg) => `
          <button type="button" class="bg-swatch ${!p.bgImageDataUrl && p.bgPreset === bg.id ? 'active' : ''}" data-pf-bg="${bg.id}" style="background:${bg.css};">${bg.label}</button>
        `).join('')}
      </div>
    </section>

    <section class="card">
      <div class="section-title"><span>Accent Theme (Live Glow)</span></div>
      <div class="bot-level-row">
        ${THEMES.map((t) => `<button type="button" class="bot-pill ${document.documentElement.getAttribute('data-theme') === t ? 'active' : ''}" data-pf-theme="${t}">${THEME_META[t].label}</button>`).join('')}
      </div>
    </section>

    <div class="form-row">
      <button id="pfReopenOb" class="btn btn-ghost" style="flex:1;">Open Welcome Setup Again</button>
      <button id="pfResetStats" class="btn btn-danger">Reset Stats</button>
    </div>
  `;

  mainView.querySelector('#pfSaveName')?.addEventListener('click', () => {
    const val = mainView.querySelector('#pfName').value.trim();
    state.profile.name = val || 'Player 1';
    saveProfile(state.profile);
    updateNavUi();
    showToast('Profile name saved!', 'ok');
    renderProfileTab();
  });

  mainView.querySelector('#pfAvatarFile')?.addEventListener('change', async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      state.profile.avatarDataUrl = await compressImageFile(file, 200, 0.82);
      saveProfile(state.profile);
      updateNavUi();
      renderProfileTab();
      showToast('Avatar updated!', 'ok');
    } catch (err) {
      showToast(err.message, 'error');
    }
  });

  mainView.querySelector('#pfClearAvatar')?.addEventListener('click', () => {
    state.profile.avatarDataUrl = '';
    saveProfile(state.profile);
    updateNavUi();
    renderProfileTab();
  });

  mainView.querySelectorAll('[data-pf-emoji]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.profile.avatarDataUrl = '';
      state.profile.avatarEmoji = btn.dataset.pfEmoji;
      saveProfile(state.profile);
      updateNavUi();
      renderProfileTab();
    });
  });

  mainView.querySelector('#pfBgFile')?.addEventListener('change', async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      state.profile.bgImageDataUrl = await compressImageFile(file, 960, 0.72);
      saveProfile(state.profile);
      applyBackground(state.profile);
      renderProfileTab();
      showToast('Background photo saved!', 'ok');
    } catch (err) {
      showToast(err.message, 'error');
    }
  });

  mainView.querySelector('#pfClearBg')?.addEventListener('click', () => {
    state.profile.bgImageDataUrl = '';
    saveProfile(state.profile);
    applyBackground(state.profile);
    renderProfileTab();
  });

  mainView.querySelectorAll('[data-pf-bg]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.profile.bgImageDataUrl = '';
      state.profile.bgPreset = btn.dataset.pfBg;
      saveProfile(state.profile);
      applyBackground(state.profile);
      renderProfileTab();
    });
  });

  mainView.querySelectorAll('[data-pf-theme]').forEach((btn) => {
    btn.addEventListener('click', () => {
      applyTheme(btn.dataset.pfTheme);
      renderProfileTab();
      showToast(`Theme: ${THEME_META[btn.dataset.pfTheme].label}`, 'ok');
    });
  });

  mainView.querySelector('#pfReopenOb')?.addEventListener('click', () => {
    state.profile.onboarded = false;
    renderOnboardingModal();
  });

  mainView.querySelector('#pfResetStats')?.addEventListener('click', () => {
    if (confirm('Reset your match stats?')) {
      state.profile.stats = { played: 0, wins: 0, streak: 0, bestStreak: 0, byGame: {} };
      saveProfile(state.profile);
      renderProfileTab();
      showToast('Stats cleared.', 'ok');
    }
  });
}

/* ==================== PLAY HUB ==================== */
function renderHome() {
  const games = getGameList();
  const activeMode = TRANSPORT_MODES.find((m) => m.id === state.selectedTransport);
  const lanUrl = state.lanInfo?.lanUrls?.[0]?.url || location.origin;
  const isP2P = activeMode.id === 'nearby' || activeMode.id === 'bluetooth';

  mainView.innerHTML = `
    <section class="card hero">
      <h1>Crazy Games — Play Offline, Online LAN, or vs AI Bot!</h1>
      <p>
        All-in-one Android · iOS · Web hub. Challenge friends via Wi-Fi, Nearby P2P, or Bluetooth — or beat <strong>Easy / Normal / Hard</strong> AI bots solo!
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
        <span>1. Pick a Game (6 Playable!)</span>
        <span class="badge badge-sky">Auto-Detects Engine</span>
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
      <div class="section-title">
        <span>2. Quick Play vs AI Bot (Offline Solo!)</span>
        <span class="badge badge-live">All 6 Games</span>
      </div>
      <div class="bot-level-row" style="margin-bottom:10px;">
        ${BOT_LEVELS.map((lvl) => `
          <button type="button" class="bot-pill ${state.botLevel === lvl.id ? 'active' : ''}" data-bot-lvl="${lvl.id}">
            ${lvl.icon} ${lvl.label}
            <div style="font-size:10.5px;font-weight:400;color:var(--muted);">${lvl.desc}</div>
          </button>
        `).join('')}
      </div>
      <button id="playVsBotBtn" class="btn btn-primary" style="width:100%;">
        🤖 Play ${getGame(state.selectedGameId)?.name} vs Bot (${state.botLevel.toUpperCase()})
      </button>
    </section>

    <section class="card">
      <div class="section-title">
        <span>3. Multiplayer Connection Mode</span>
        <span class="badge ${activeMode.status === 'live' ? 'badge-live' : 'badge-bridge'}">${activeMode.statusLabel}</span>
      </div>
      <div class="transport-grid">
        ${TRANSPORT_MODES.map((m) => `
          <button class="transport-card ${state.selectedTransport === m.id ? 'active' : ''} ${m.status !== 'live' ? 'locked' : ''}" data-mode="${m.id}">
            <div class="transport-head">
              <div class="transport-name"><span>${m.icon}</span><span>${m.name}</span></div>
              <span class="badge ${m.status === 'live' ? 'badge-live' : 'badge-bridge'}">${m.status === 'live' ? 'Live' : 'APK'}</span>
            </div>
            <div class="transport-meta">
              <div><strong>Best:</strong> ${m.bestFor}</div>
              <div><strong>Range:</strong> ${m.range}</div>
            </div>
          </button>
        `).join('')}
      </div>

      ${isP2P ? `
        <div class="bot-level-row" style="margin-top:10px;">
          <button type="button" class="bot-pill ${state.p2pRole === 'host' ? 'active' : ''}" data-p2p-role="host">👑 Host Room on This Phone</button>
          <button type="button" class="bot-pill ${state.p2pRole === 'client' ? 'active' : ''}" data-p2p-role="client">📲 Join Nearby Host</button>
        </div>
        ${activeMode.id === 'bluetooth' && state.p2pRole === 'client' ? `
          <input id="btAddrInput" class="input" style="width:100%;margin-top:8px;" placeholder="Host Bluetooth MAC (e.g. AA:BB:CC:DD:EE:FF)" value="${escapeAttr(state.btAddress)}" />
        ` : ''}
      ` : ''}

      <div class="form-row" style="margin-top:12px;">
        <button id="createBtn" class="btn btn-primary" style="flex:1;">
          ${activeMode.id === 'local_passplay' ? '📱 Open Pass & Play Lobby' : '＋ Create Multiplayer Room'}
        </button>
      </div>
      ${activeMode.id !== 'local_passplay' ? `
        <div class="form-row" style="margin-top:8px;">
          ${activeMode.id === 'wifi_lan' ? `<input id="codeInput" class="input input-code" type="text" maxlength="6" placeholder="CODE" value="${escapeAttr(state.joinCode)}" />` : ''}
          <button id="joinBtn" class="btn btn-sky" style="flex:1;">→ Join Existing Room</button>
        </div>
      ` : ''}
    </section>
  `;

  mainView.querySelector('#copyLanBtn')?.addEventListener('click', () => copyText(lanUrl, 'LAN URL copied!'));
  mainView.querySelector('#playVsBotBtn')?.addEventListener('click', () => startRoom({ vsBot: true }));
  mainView.querySelector('#createBtn')?.addEventListener('click', () => startRoom({ vsBot: false }));
  mainView.querySelector('#joinBtn')?.addEventListener('click', handleJoinRoom);
  mainView.querySelector('#codeInput')?.addEventListener('input', (e) => { state.joinCode = e.target.value.toUpperCase(); });
  mainView.querySelector('#btAddrInput')?.addEventListener('input', (e) => { state.btAddress = e.target.value; });

  mainView.querySelectorAll('[data-game]').forEach((el) => {
    el.addEventListener('click', () => { state.selectedGameId = el.dataset.game; render(); });
  });
  mainView.querySelectorAll('[data-bot-lvl]').forEach((el) => {
    el.addEventListener('click', () => { state.botLevel = el.dataset.botLvl; render(); });
  });
  mainView.querySelectorAll('[data-mode]').forEach((el) => {
    el.addEventListener('click', () => { state.selectedTransport = el.dataset.mode; render(); });
  });
  mainView.querySelectorAll('[data-p2p-role]').forEach((el) => {
    el.addEventListener('click', () => { state.p2pRole = el.dataset.p2pRole; render(); });
  });
}

/* ==================== LOBBY ==================== */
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
            ${isLocal ? '🤖 Solo Bot / Pass & Play' : `📡 ${room.transport.toUpperCase()} Room`} · <span class="badge badge-sky">⚙ ${eng.label}</span>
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

      ${!isLocal && room.transport === 'wifi_lan' ? `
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
              <span class="player-name">${escapeHtml(p.name)}${p.isBot ? ' 🤖' : p.id === state.myId ? ' (You)' : ''}</span>
            </div>
            <div style="display:flex;gap:5px;align-items:center;">
              ${p.isBot ? `
                <select class="btn btn-sm btn-ghost" data-bot-select="${p.id}" style="padding:4px 6px;">
                  ${BOT_LEVELS.map((l) => `<option value="${l.id}" ${p.botLevel === l.id ? 'selected' : ''}>${l.label}</option>`).join('')}
                </select>
              ` : p.isHost ? '<span class="badge badge-bridge">Host</span>' : '<span class="badge badge-live">Ready</span>'}
              ${isLocal && room.players.length > 2 ? `<button class="btn btn-sm btn-ghost" data-remove="${p.id}" title="Remove">✕</button>` : ''}
            </div>
          </div>
        `).join('')}
      </div>

      ${isLocal && room.players.length < game.maxPlayers ? `
        <div class="form-row" style="margin-top:12px;">
          <input id="newLocalName" class="input" maxlength="18" placeholder="Add human player name…" />
          <button id="addLocalBtn" class="btn btn-sky">＋ Human</button>
          <button id="addBotBtn" class="btn btn-primary">＋ AI Bot (${state.botLevel})</button>
        </div>
      ` : ''}
    </section>

    <section class="card">
      <div class="section-title"><span>Switch Game</span></div>
      <div class="form-row">
        ${playableGames.map((g) => `
          <button class="btn btn-sm ${g.id === room.gameId ? 'btn-primary' : 'btn-ghost'}" data-switch="${g.id}" ${isHost ? '' : 'disabled'}>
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
  mainView.querySelector('#startBtn')?.addEventListener('click', () => state.transport.send({ type: MSG.START_GAME }));
  mainView.querySelector('#addLocalBtn')?.addEventListener('click', () => {
    state.transport.send({ type: 'LOCAL_ADD_PLAYER', name: mainView.querySelector('#newLocalName').value, isBot: false });
  });
  mainView.querySelector('#addBotBtn')?.addEventListener('click', () => {
    state.transport.send({ type: 'LOCAL_ADD_PLAYER', isBot: true, botLevel: state.botLevel });
  });
  mainView.querySelectorAll('[data-bot-select]').forEach((sel) => {
    sel.addEventListener('change', () => {
      state.transport.send({ type: 'LOCAL_SET_BOT_LEVEL', playerId: sel.dataset.botSelect, botLevel: sel.value });
    });
  });
  mainView.querySelectorAll('[data-remove]').forEach((btn) => {
    btn.addEventListener('click', () => state.transport.send({ type: 'LOCAL_REMOVE_PLAYER', playerId: btn.dataset.remove }));
  });
  mainView.querySelectorAll('[data-switch]').forEach((btn) => {
    btn.addEventListener('click', () => state.transport.send({ type: MSG.SELECT_GAME, gameId: btn.dataset.switch }));
  });
}

/* ==================== GAME VIEW ==================== */
function renderGame() {
  const room = state.room;
  const game = getGame(room.gameId);
  const isHost = room.hostId === state.myId;
  const isLocal = room.transport === 'local_passplay';

  mainView.innerHTML = `
    <div class="card game-toolbar">
      <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
        <strong style="font-size:16px;">${game.icon} ${game.name}</strong>
        ${!isLocal ? `<span class="badge badge-muted">Room ${room.code}</span>` : '<span class="badge badge-live">Bot / Local</span>'}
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
    state.recordedMatchKey = null;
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
  else if (room.gameId === 'ludo') renderLudo(mount, ctx);
  else if (room.gameId === 'chess') renderChess(mount, ctx);
  else if (room.gameId === 'dama') renderDama(mount, ctx);
  else if (room.gameId === 'pusoy_dos') renderPusoyDos(mount, ctx);
  else if (room.gameId === 'tictactoe') renderTicTacToe(mount, ctx);
}

function render() {
  updateNavUi();
  if (state.activeTab === 'profile' && !state.room) {
    renderProfileTab();
    return;
  }
  if (!state.room) renderHome();
  else if (state.room.phase === 'lobby') renderLobby();
  else renderGame();
}

function escapeHtml(s) {
  return String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}
function escapeAttr(s) { return escapeHtml(s); }

document.querySelectorAll('[data-theme-pick]').forEach((btn) => {
  btn.addEventListener('click', () => {
    const pick = btn.dataset.themePick;
    applyTheme(pick);
    showToast(`Theme: ${THEME_META[pick].label}`, 'ok');
  });
});

document.querySelectorAll('[data-tab]').forEach((btn) => {
  btn.addEventListener('click', () => {
    if (btn.dataset.tab === 'profile' && state.room) {
      if (!confirm('Leave current game to open your Profile?')) return;
      handleLeaveRoom();
    }
    state.activeTab = btn.dataset.tab;
    render();
  });
});

brandHome.addEventListener('click', () => {
  if (state.room && confirm('Leave the current room and return to Hub?')) {
    handleLeaveRoom();
  } else if (!state.room) {
    state.activeTab = 'play';
    render();
  }
});

// Boot
applyTheme(localStorage.getItem('cg_theme') || 'gold');
applyBackground(state.profile);
renderOnboardingModal();
render();
fetchLanInfo();
