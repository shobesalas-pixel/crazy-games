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

import { MSG, TRANSPORT_MODES, QUICK_REACTIONS } from './shared/protocol.js';
import { getGameList, getPlayableGames, getGame, detectEngineProfile } from './shared/registry.js';
import { BOT_LEVELS } from './shared/ai/bots.js';
import { evaluateBadges, getLeaderboardEntries } from './shared/achievements.js';
import { renderQrSvg } from './shared/qr.js';
import { launchConfetti } from './shared/confetti.js';
import { GAME_TUTORIALS, renderMiniDemoHtml, getEmbedUrl } from './shared/tutorials.js';
import { startAppTour, hasSeenTour } from './shared/tour.js';
import { LANGUAGES, getLang, setLang, getLangMeta, t } from './shared/i18n.js';
import {
  AVATAR_EMOJIS,
  BG_PRESETS,
  loadProfile,
  saveProfile,
  recordMatchResult,
  getLevelInfo,
  getDailyMissionsList,
  saveOfflineMatch,
  loadSavedOfflineMatch,
  clearSavedOfflineMatch,
  applyBackground,
  compressImageFile,
  renderAvatarHtml,
} from './shared/profile.js';
import {
  getSettings,
  updateSettings,
  playClick,
  playDice,
  playMove,
  playCapture,
  playCard,
  playWin,
  playError,
  playBoom,
  playSplash,
  playCheck,
  playBingoCall,
  playFlip,
  startMusic,
} from './shared/audio.js';
import { WifiLanTransport } from './shared/transports/wifi_lan.js';
import { LocalPassPlayTransport } from './shared/transports/local_passplay.js';
import { NearbyConnectionsTransport } from './shared/transports/nearby_connections.js';
import { BluetoothTransport } from './shared/transports/bluetooth.js';
import { renderSnakeLadder, resetSnakeLadderAnim } from './ui/render_snake_ladder.js';
import { renderLudo } from './ui/render_ludo.js';
import { renderChess, resetChessUi } from './ui/render_chess.js';
import { renderDama, resetDamaUi } from './ui/render_dama.js';
import { renderSungka } from './ui/render_sungka.js';
import { renderConnect4 } from './ui/render_connect4.js';
import { renderPusoyDos, resetPusoyUi } from './ui/render_pusoy_dos.js';
import { renderCrazy8s, resetCrazy8sUi } from './ui/render_crazy8s.js';
import { renderTicTacToe } from './ui/render_tictactoe.js';
import { renderBingo } from './ui/render_bingo.js';
import { renderBattleship } from './ui/render_battleship.js';
import { renderHangman } from './ui/render_hangman.js';
import { renderMemory } from './ui/render_memory.js';
import { renderLucky9 } from './ui/render_lucky9.js';
import { renderTrivia } from './ui/render_trivia.js';
import { renderEmojiQuiz } from './ui/render_emoji_quiz.js';
import { renderDotsBoxes } from './ui/render_dots_boxes.js';
import { renderSos } from './ui/render_sos.js';
import { renderReversi } from './ui/render_reversi.js';
import { renderPinoyHenyo } from './ui/render_pinoy_henyo.js';
import { renderColorGame } from './ui/render_color_game.js';
import { renderReactionDuel } from './ui/render_reaction_duel.js';
import { renderTongits, resetTongitsUi } from './ui/render_tongits.js';
import { shareOrDownloadVictoryCard } from './shared/share_card.js';
import { TOURNAMENT_GAMES, createTournament, advanceWinner } from './shared/tournament.js';
import { SHOP_ITEMS, isItemUnlocked, buyShopItem, getFrameStyle } from './shared/shop.js';
import { createGauntlet, recordGauntletWinner } from './shared/gauntlet.js';
import { getDailyPuzzle } from './shared/chess_puzzles.js';
import { APP_VERSION, PERMANENT_APK_URL, RELEASES_PAGE_URL, checkForUpdates } from './shared/updater.js';
import { renderRetroArcade, fetchRetroRoms } from './ui/render_retro_arcade.js';
import { renderRadarView } from './ui/render_radar.js';

const mainView = document.getElementById('mainView');
const modalRoot = document.getElementById('modalRoot');
const connBadge = document.getElementById('connBadge');
const toastEl = document.getElementById('toast');
const brandHome = document.getElementById('brandHome');
const settingsBtn = document.getElementById('settingsBtn');
const headerAvatar = document.getElementById('headerAvatar');
const headerHud = document.getElementById('headerHud');
const headerSearchWrap = document.getElementById('headerSearchWrap');
const headerSearch = document.getElementById('headerSearch');

const THEMES = ['gold', 'emerald', 'cyber', 'crimson'];
const THEME_META = {
  gold: { label: 'Gold', metaColor: '#f59e0b' },
  emerald: { label: 'Emerald', metaColor: '#10b981' },
  cyber: { label: 'Cyber', metaColor: '#06b6d4' },
  crimson: { label: 'Crimson', metaColor: '#ef4444' },
};

const state = {
  profile: loadProfile(),
  settingsOpen: false,
  settingsPage: 'menu', // 'menu' | 'account' | 'audio' | 'appearance' | 'gameplay' | 'language' | 'share' | 'about'
  tutGameId: null,
  retroMode: null, // null | 'arcade' | 'tournament' | 'gauntlet' | 'puzzle' | 'radar'
  retroScan: null,
  radarPeers: [],
  radarMode: 'wifi_lan',
  radarRadioStatus: null,
  radarListenerAttached: false,
  tournament: null,
  tournSetupGame: 'chess',
  tournSetupSize: 4,
  gauntlet: null,
  gauntletLen: 3,
  puzzleSolved: false,
  chatLog: [],
  searchQuery: '',
  apkDownloadUrl: localStorage.getItem('cg_apk_url') || PERMANENT_APK_URL,
  updateInfo: null,
  selectedTransport: 'wifi_lan',
  selectedGameId: 'snake_ladder',
  botLevel: 'normal',
  p2pRole: 'host', // 'host' | 'client' for Nearby / Bluetooth
  btAddress: '',
  lanHostUrl: localStorage.getItem('cg_lan_host_url') || '',
  joinCode: new URLSearchParams(location.search).get('room') || '',
  transport: null,
  myId: null,
  room: null,
  lanInfo: null,
  selectedLanIp: null,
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

function applySkins() {
  const cfg = getSettings();
  document.documentElement.setAttribute('data-board-skin', cfg.boardSkin || 'wood');
  document.documentElement.setAttribute('data-card-back', cfg.cardBack || 'royal');
}

function getHouseOptions() {
  const cfg = getSettings();
  return {
    exactBounce: cfg.snlBounce !== false,
    bonusOnSix: cfg.snlBonusSix !== false,
    stackPlusTwo: Boolean(cfg.c8StackPlusTwo),
    bingoPattern: cfg.bingoPattern || 'line',
    hangmanCategory: cfg.hangmanCategory || 'All',
    hangmanCustomWord: cfg.hangmanCustomWord || '',
  };
}

let blitzTimerHandle = null;
let blitzSecs = { w: 0, b: 0 };
let lastBlitzKey = '';

function stopBlitzTimer() {
  if (blitzTimerHandle) {
    clearInterval(blitzTimerHandle);
    blitzTimerHandle = null;
  }
}

function formatClock(s) {
  const clamped = Math.max(0, Math.floor(s));
  const m = Math.floor(clamped / 60);
  const r = clamped % 60;
  return `${m}:${String(r).padStart(2, '0')}`;
}

function renderChatDrawerHtml() {
  const lines = state.chatLog.slice(-24).map((m) => `
    <div class="chat-line"><strong>${escapeHtml(m.avatarEmoji || '👑')} ${escapeHtml(m.fromName)}:</strong> ${escapeHtml(m.text)}</div>
  `).join('');
  return `
    <div class="chat-box">
      <div class="chat-msgs" id="chatMsgs">${lines || '<div style="color:var(--muted);font-size:12px;">Say hi to the barkada! 💬</div>'}</div>
      <div class="form-row">
        <input id="chatInput" class="input" maxlength="120" placeholder="Message lobby / tropa…" style="flex:1;padding:7px 10px;font-size:12.5px;" />
        <button type="button" id="chatSendBtn" class="btn btn-sm btn-primary">Send</button>
      </div>
    </div>
  `;
}

function appendChatLineToDom(msg) {
  const box = document.getElementById('chatMsgs');
  if (!box) return;
  if (state.chatLog.length === 1) box.innerHTML = '';
  const el = document.createElement('div');
  el.className = 'chat-line';
  el.innerHTML = `<strong>${escapeHtml(msg.avatarEmoji || '👑')} ${escapeHtml(msg.fromName)}:</strong> ${escapeHtml(msg.text)}`;
  box.appendChild(el);
  box.scrollTop = box.scrollHeight;
}

function bindChatDrawer() {
  const send = () => {
    const inp = mainView.querySelector('#chatInput');
    const txt = inp?.value.trim();
    if (!txt || !state.transport) return;
    inp.value = '';
    state.transport.send({ type: MSG.CHAT, text: txt });
  };
  mainView.querySelector('#chatSendBtn')?.addEventListener('click', send);
  mainView.querySelector('#chatInput')?.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      send();
    }
  });
}

function resetAllGameUi() {
  resetChessUi();
  resetDamaUi();
  resetPusoyUi();
  resetCrazy8sUi();
  resetTongitsUi();
  resetSnakeLadderAnim();
}

let wakeLockSentinel = null;
async function toggleWakeLock(enable) {
  try {
    if (enable && navigator.wakeLock?.request) {
      wakeLockSentinel = await navigator.wakeLock.request('screen');
      return true;
    } else if (!enable && wakeLockSentinel) {
      await wakeLockSentinel.release();
      wakeLockSentinel = null;
    }
  } catch {}
  return false;
}

function toggleFullscreen() {
  try {
    if (!document.fullscreenElement) document.documentElement.requestFullscreen?.();
    else document.exitFullscreen?.();
  } catch {}
}

let turnTimerHandle = null;
let turnSecondsLeft = 0;
let lastTurnTimerKey = '';

function stopTurnTimer() {
  if (turnTimerHandle) {
    clearInterval(turnTimerHandle);
    turnTimerHandle = null;
  }
}

function showReactionBubble(fromName, emoji, text) {
  const bubble = document.createElement('div');
  bubble.className = 'reaction-bubble';
  bubble.innerHTML = `<span>${escapeHtml(emoji || '👑')}</span><span><strong>${escapeHtml(fromName)}:</strong> ${escapeHtml(text)}</span>`;
  document.body.appendChild(bubble);
  playClick();
  setTimeout(() => bubble.remove(), 2250);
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

function updateHeaderUi() {
  headerAvatar.innerHTML = renderAvatarHtml(state.profile, 26);
  const avEl = headerAvatar.querySelector('.avatar-img, .avatar-emoji');
  if (avEl && state.profile.equippedFrame) {
    avEl.style.cssText += `;${getFrameStyle(state.profile.equippedFrame)}`;
  }
  settingsBtn.title = `${t('settings_title')} (${state.profile.name || 'Player 1'})`;

  // Show Search bar only on the Play Hub
  if (headerSearchWrap) {
    headerSearchWrap.classList.toggle('hidden', Boolean(state.room));
  }
  if (headerSearch) {
    const lang = getLang();
    headerSearch.placeholder = lang === 'tl' ? 'Maghanap ng laro…' : 'Search games…';
  }

  // Update Mini Player HUD pill (Level + XP bar + Coins + Wins + Streak)
  if (headerHud) {
    const st = state.profile.stats || {};
    const lvl = getLevelInfo(st.xp || 0);
    headerHud.innerHTML = `
      <span class="hud-lvl">${lvl.rank.icon} Lv.${lvl.level}</span>
      <span class="hud-bar" title="${lvl.intoLevel}/${lvl.nextLevelXp} XP"><span class="hud-bar-fill" style="width:${lvl.intoLevel}%;"></span></span>
      <span class="hud-stat">🪙 ${state.profile.coins || 0}</span>
      <span class="hud-stat">🏆 ${st.wins || 0}W</span>
      <span class="hud-stat">🔥 ${st.streak || 0}</span>
    `;
  }
}

function createTransport(modeId, options = {}) {
  switch (modeId) {
    case 'wifi_lan': {
      const isNative = Boolean(window.Capacitor?.isNativePlatform?.());
      const wantsHost = options?.role === 'host';
      return new WifiLanTransport(isNative && !wantsHost && state.lanHostUrl ? state.lanHostUrl : null);
    }
    case 'local_passplay': return new LocalPassPlayTransport();
    case 'nearby': return new NearbyConnectionsTransport();
    case 'bluetooth': return new BluetoothTransport();
    default: return new WifiLanTransport();
  }
}

async function ensureTransport(modeId, options = {}) {
  const isNative = Boolean(window.Capacitor?.isNativePlatform?.());
  const canReuseWifi = modeId !== 'wifi_lan'
    || !isNative
    || !options.role
    || (options.role === 'host' && state.transport?.mode === 'native_host')
    || (options.role === 'client' && state.transport?.mode !== 'native_host' && state.transport?.serverUrl && state.lanHostUrl && state.transport.serverUrl.includes(state.lanHostUrl.replace(/^https?:\/\//i, '').replace(/\/+$/, '')));
  if (
    state.transport &&
    state.transport.modeId === modeId &&
    state.transport.connected &&
    canReuseWifi
  ) {
    return state.transport;
  }
  if (state.transport) {
    await state.transport.disconnect();
    state.transport = null;
  }
  const t = createTransport(modeId, options);
  t.onEvent(handleTransportEvent);
  await t.connect(options);
  if (t.hostInfo) {
    state.lanInfo = t.hostInfo;
  }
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
  if (msg.type === MSG.REACTION_EVENT) {
    showReactionBubble(msg.fromName, msg.avatarEmoji, msg.text);
    return;
  }
  if (msg.type === MSG.CHAT_EVENT) {
    state.chatLog.push(msg);
    if (state.chatLog.length > 30) state.chatLog.shift();
    appendChatLineToDom(msg);
    return;
  }
  if (msg.type === MSG.ERROR) {
    playError();
    showToast(msg.message || 'Action rejected.', 'error');
    return;
  }
  if (msg.type === MSG.ROOM_STATE) {
    const prevPhase = state.room?.phase;
    const prevStatus = state.room?.gameState?.status;
    state.room = msg.room;
    if (state.room?.phase === 'playing' && prevPhase !== 'playing') {
      resetAllGameUi();
      state.recordedMatchKey = null;
      lastTurnTimerKey = '';
      playClick();
    }
    if (state.room?.tournament) {
      state.tournament = state.room.tournament;
    }
    // Broadcast live room metadata on Android Hotspot UDP Radar beacon!
    if (state.room && state.transport?.mode === 'native_host' && state.transport.hostInfo?.lanUrls?.[0]?.url) {
      const pHost = state.room.players?.[0];
      const gName = state.room.gameId === 'retro_ppsspp'
        ? 'Retro / PPSSPP'
        : getGame(state.room.gameId)?.name || 'Crazy Games';
      window.Capacitor?.Plugins?.LocalTransport?.updateHostMeta?.({
        name: pHost?.name || state.profile.name || 'Host',
        gameName: gName,
        roomCode: state.room.code || '',
        avatarEmoji: pHost?.avatarEmoji || state.profile.avatarEmoji || '👑',
        url: state.transport.hostInfo.lanUrls[0].url,
      }).catch(() => {});
    }
    if (state.room?.lastEvent && state.room.phase === 'playing') {
      const evType = state.room.lastEvent.type;
      if (state.room.gameId === 'battleship') {
        if (evType === 'hit' || evType === 'sunk' || evType === 'win') playBoom();
        else if (evType === 'miss') playSplash();
      } else if (state.room.gameId === 'chess' && state.room.gameState?.inCheck) {
        playCheck();
      } else if (state.room.gameId === 'bingo' && evType === 'call') {
        playBingoCall();
      } else if ((state.room.gameId === 'memory' || state.room.gameId === 'reversi') && evType === 'flip') {
        playFlip();
      }
    }
    if (state.room?.phase !== 'playing' || state.room.gameState?.status !== 'playing') {
      stopTurnTimer();
      stopBlitzTimer();
    } else if (state.room.transport === 'local_passplay') {
      saveOfflineMatch(state.room);
    }
    // Track player stats, unlock badges, confetti & win chime when a match finishes!
    if (state.room?.phase === 'playing' && state.room.gameState?.status === 'finished') {
      if (state.room.transport === 'local_passplay') clearSavedOfflineMatch();
      if (prevStatus !== 'finished') {
        playWin();
        launchConfetti();
      }
      const key = `${state.room.code}:${state.room.gameId}:${state.room.gameState.winnerId || 'draw'}:${state.room.gameState.moveSeq || state.room.gameState.rollSeq || state.room.gameState.moveCount || 1}`;
      if (state.recordedMatchKey !== key) {
        state.recordedMatchKey = key;
        const myGamePlayerId = state.room.transport === 'local_passplay' ? 'p1' : state.myId;
        const won = state.room.gameState.winnerId === myGamePlayerId;
        const oppObj = (state.room.players || []).find((pl) => pl.id !== myGamePlayerId);
        const prevUnlocked = new Set(evaluateBadges(state.profile.stats).filter((b) => b.unlocked).map((b) => b.id));
        state.profile = recordMatchResult(state.profile, state.room.gameId, won, oppObj?.name || '');
        const newlyUnlocked = evaluateBadges(state.profile.stats).filter((b) => b.unlocked && !prevUnlocked.has(b.id));
        if (newlyUnlocked.length > 0) {
          showToast(`🏅 Badge Unlocked: ${newlyUnlocked[0].icon} ${newlyUnlocked[0].title}!`, 'ok');
        }
      }
    }
    if (state.room) state.settingsOpen = false;
    render();
  }
}

function inferLanKind(entry) {
  if (entry?.kind === 'hotspot' || entry?.kind === 'wifi' || entry?.kind === 'lan') return entry.kind;
  const iface = String(entry?.iface || '').toLowerCase();
  const ip = String(entry?.ip || '');
  if (
    iface.includes('hotspot') || iface.includes('softap') || iface.startsWith('ap')
    || iface.includes('swlan') || iface.includes('wlan1') || iface.includes('tether')
    || ip.startsWith('192.168.43.') || ip.startsWith('192.168.137.') || ip.startsWith('192.168.49.')
  ) {
    return 'hotspot';
  }
  if (iface.includes('wi-fi') || iface.includes('wifi') || iface.includes('wlan')) return 'wifi';
  return 'lan';
}

function getLobbyLanEntries() {
  const raw = Array.isArray(state.lanInfo?.lanUrls) ? state.lanInfo.lanUrls : [];
  const seen = new Set();
  const list = [];
  for (const item of raw) {
    const ip = String(item?.ip || '').trim();
    if (!ip || seen.has(ip)) continue;
    seen.add(ip);
    const kind = inferLanKind(item);
    list.push({
      ip,
      url: item.url || `${location.protocol}//${ip}${location.port ? `:${location.port}` : ''}`,
      iface: item.iface || (kind === 'hotspot' ? 'Hotspot' : kind === 'wifi' ? 'Wi-Fi' : 'LAN'),
      kind,
    });
  }
  const rank = { hotspot: 0, wifi: 1, lan: 2 };
  list.sort((a, b) => (rank[a.kind] ?? 2) - (rank[b.kind] ?? 2));
  if (list.length === 0) {
    const fallbackIp = location.hostname || '127.0.0.1';
    list.push({ ip: fallbackIp, url: location.origin, iface: 'Local', kind: 'lan' });
  }
  return list;
}

function formatLanMeta(entry) {
  if (entry.kind === 'hotspot') {
    return { badge: '🔥 Hotspot', hint: 'Gamitin kung naka-Hotspot kayo' };
  }
  if (entry.kind === 'wifi') {
    return { badge: '📶 Wi-Fi', hint: 'Gamitin kung same Wi-Fi router' };
  }
  return { badge: '🌐 LAN', hint: entry.iface || 'Local Network' };
}

async function fetchLanInfo(forceRender = false) {
  try {
    const nativeCap = typeof window !== 'undefined' ? window.Capacitor?.Plugins?.LocalTransport : null;
    if (nativeCap?.getLanInfo) {
      const info = await nativeCap.getLanInfo({ port: 8088 });
      if (info?.lanUrls) {
        state.lanInfo = info;
        if (forceRender || !state.room) render();
        return;
      }
    }
    const res = await fetch('/api/info');
    if (res.ok) {
      state.lanInfo = await res.json();
      if (forceRender || !state.room) render();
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
      role: mode === 'wifi_lan' || mode === 'nearby' ? 'host' : state.p2pRole,
      nickname: name,
      deviceAddress: state.btAddress,
    });
    await t.send({
      type: MSG.CREATE_ROOM,
      playerName: name,
      avatarEmoji: state.profile.avatarEmoji || '👑',
      avatarDataUrl: state.profile.avatarDataUrl || '',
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
  const isNative = Boolean(window.Capacitor?.isNativePlatform?.());
  if (state.selectedTransport === 'wifi_lan' && isNative && !state.lanHostUrl.trim()) {
    showToast('Paste the Host Phone URL first (e.g. 192.168.43.1:8088)!', 'error');
    return;
  }
  if (state.selectedTransport === 'wifi_lan' && !isNative && code.length < 3) {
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
      avatarEmoji: state.profile.avatarEmoji || '😎',
      avatarDataUrl: state.profile.avatarDataUrl || '',
    });
  } catch (err) {
    showToast(err.message, 'error');
    setBadge('Idle', 'badge-muted');
  }
}

async function handleLeaveRoom() {
  stopTurnTimer();
  stopBlitzTimer();
  if (state.transport) {
    try { await state.transport.send({ type: MSG.LEAVE_ROOM }); } catch {}
  }
  state.room = null;
  state.chatLog = [];
  lastBlitzKey = '';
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
          <h2 style="margin:8px 0 2px;font-size:22px;">${t('welcome_title')}</h2>
          <div class="dev-credit" style="margin-top:4px;">Developer: R.D.L 👑</div>
          <p style="font-size:13px;color:var(--muted);margin:10px 0 0;">${t('welcome_sub')}</p>
        </div>

        <div>
          <div class="section-title" style="margin-bottom:6px;">🌍 ${t('st_language')}</div>
          <div class="bot-level-row">
            ${LANGUAGES.map((l) => `<button type="button" class="bot-pill ${getLang() === l.id ? 'active' : ''}" data-ob-lang="${l.id}">${l.flag} ${l.label}</button>`).join('')}
          </div>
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
          <button type="button" id="obSkip" class="btn btn-ghost">${t('skip')}</button>
          <button type="button" id="obSave" class="btn btn-primary" style="flex:1;">${t('save_enter')}</button>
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

  modalRoot.querySelectorAll('[data-ob-lang]').forEach((btn) => {
    btn.addEventListener('click', () => {
      setLang(btn.dataset.obLang);
      playClick();
      renderOnboardingModal();
      render();
    });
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
    updateHeaderUi();
    render();
    showToast(`Welcome, ${state.profile.name}!`, 'ok');
    if (!hasSeenTour()) {
      setTimeout(() => startAppTour(), 350);
    }
  };

  modalRoot.querySelector('#obSkip')?.addEventListener('click', () => finish(true));
  modalRoot.querySelector('#obSave')?.addEventListener('click', () => finish(false));
}

/* ==================== PER-GAME "? HOW TO PLAY" MODAL ==================== */
function openTutorialModal(gameId) {
  state.tutGameId = gameId;
  state.settingsOpen = false;
  renderTutorialModal();
}

function renderTutorialModal() {
  const gId = state.tutGameId;
  if (!gId) {
    if (!state.settingsOpen) modalRoot.innerHTML = '';
    return;
  }
  const game = getGame(gId);
  const tut = GAME_TUTORIALS[gId];
  if (!game || !tut) return;
  const curLang = getLang();
  const useEn = curLang === 'en';
  const steps = useEn ? tut.stepsEn : tut.stepsTag;
  const goal = useEn ? tut.goalEn : tut.goalTag;
  const tip = useEn ? tut.tipEn : tut.tipTag;
  const customVideo = localStorage.getItem(`cg_vid_${gId}`) || tut.videoUrl || '';
  const embed = getEmbedUrl(customVideo);

  modalRoot.innerHTML = `
    <div class="modal-backdrop" id="tutBackdrop">
      <div class="modal-card">
        <div class="settings-head">
          <div style="display:flex;align-items:center;gap:8px;">
            <span style="font-size:26px;">${game.icon}</span>
            <div>
              <h2 style="margin:0;font-size:18px;">${t('tut_title')}: ${game.name}</h2>
              <div style="font-size:11.5px;color:var(--muted);">${goal}</div>
            </div>
          </div>
          <button type="button" id="tutClose" class="btn btn-sm btn-ghost">✕</button>
        </div>

        <div class="bot-level-row">
          ${LANGUAGES.map((l) => `<button type="button" class="bot-pill ${curLang === l.id ? 'active' : ''}" data-tutlang="${l.id}">${l.flag} ${l.label}</button>`).join('')}
        </div>

        <div>
          <div class="section-title" style="margin-bottom:6px;">${t('tut_demo')}</div>
          ${renderMiniDemoHtml(tut.demoKind)}
        </div>

        <div style="display:flex;flex-direction:column;gap:6px;">
          <div class="section-title" style="margin-bottom:2px;">${t('tut_steps')}</div>
          ${steps.map((s, i) => `<div class="tut-step"><span class="tut-num">${i + 1}</span><span>${s}</span></div>`).join('')}
        </div>

        <div class="lan-banner" style="margin-top:0;">
          <div style="font-size:12.5px;"><strong>💡 ${t('tut_tip')}:</strong> ${tip}</div>
        </div>

        <div>
          <div class="section-title" style="margin-bottom:6px;">${t('tut_video')}</div>
          ${embed?.kind === 'iframe'
            ? `<iframe src="${embed.src}" style="width:100%;aspect-ratio:16/9;border:0;border-radius:12px;" allowfullscreen></iframe>`
            : embed?.kind === 'video'
            ? `<video src="${embed.src}" controls style="width:100%;border-radius:12px;"></video>`
            : embed?.kind === 'link'
            ? `<a href="${embed.src}" target="_blank" rel="noopener" class="btn btn-sky btn-sm" style="width:100%;">▶ Open Video Tutorial</a>`
            : `<div style="font-size:12px;color:var(--muted);background:var(--bg-soft);padding:10px;border-radius:10px;">${t('tut_no_video')}</div>`
          }
          <div class="form-row" style="margin-top:8px;">
            <input id="tutVidInput" class="input" placeholder="Paste YouTube / MP4 tutorial link…" value="${escapeAttr(customVideo)}" style="font-size:12.5px;padding:8px 10px;" />
            <button type="button" id="tutVidSave" class="btn btn-sm btn-primary">${t('save')}</button>
          </div>
        </div>

        <button type="button" id="tutGotIt" class="btn btn-primary" style="width:100%;">${t('tut_got_it')}</button>
      </div>
    </div>
  `;

  const close = () => {
    playClick();
    state.tutGameId = null;
    modalRoot.innerHTML = '';
  };
  modalRoot.querySelector('#tutClose')?.addEventListener('click', close);
  modalRoot.querySelector('#tutGotIt')?.addEventListener('click', close);
  modalRoot.querySelector('#tutBackdrop')?.addEventListener('click', (e) => {
    if (e.target.id === 'tutBackdrop') close();
  });
  modalRoot.querySelectorAll('[data-tutlang]').forEach((btn) => {
    btn.addEventListener('click', () => {
      setLang(btn.dataset.tutlang);
      playClick();
      renderTutorialModal();
      render();
    });
  });
  modalRoot.querySelector('#tutVidSave')?.addEventListener('click', () => {
    const val = modalRoot.querySelector('#tutVidInput').value.trim();
    if (val) localStorage.setItem(`cg_vid_${gId}`, val);
    else localStorage.removeItem(`cg_vid_${gId}`);
    playClick();
    renderTutorialModal();
    showToast('Tutorial video link saved!', 'ok');
  });
}

/* ==================== SETTINGS → ACCOUNT / AUDIO / APPEARANCE / GAMEPLAY / SHARE / ABOUT ==================== */
function renderSettingsModal() {
  if (!state.profile.onboarded) {
    renderOnboardingModal();
    return;
  }
  if (!state.settingsOpen) {
    modalRoot.innerHTML = '';
    return;
  }

  const p = state.profile;
  const st = p.stats;
  const winRate = st.played > 0 ? Math.round((st.wins / st.played) * 100) : 0;
  const cfg = getSettings();
  const curTheme = document.documentElement.getAttribute('data-theme') || 'gold';
  const curBg = p.bgImageDataUrl ? 'Custom Photo' : (BG_PRESETS.find((b) => b.id === p.bgPreset)?.label || 'Midnight Lounge');
  const page = state.settingsPage;

  const TITLES = {
    menu: `⚙ ${t('settings_title')}`,
    account: `👤 ${t('st_account')}`,
    shop: `🛍 Coins Shop (${p.coins || 0} 🪙)`,
    audio: `🔊 ${t('st_audio')}`,
    appearance: `🎨 ${t('st_appearance')}`,
    gameplay: `🎮 ${t('st_gameplay')}`,
    language: `🌍 ${t('st_language')}`,
    share: `📲 ${t('st_share')}`,
    about: `ℹ️ ${t('st_about')}`,
  };

  let bodyHtml = '';

  if (page === 'menu') {
    const langMeta = getLangMeta();
    bodyHtml = `
      <div class="settings-menu">
        <button type="button" class="settings-row" data-spage="account">
          <div class="settings-row-left">
            ${renderAvatarHtml(p, 38)}
            <div>
              <div class="settings-row-title">${t('st_account')}</div>
              <div class="settings-row-sub">${escapeHtml(p.name || 'Player 1')} · ${st.wins}W / ${st.played} Played</div>
            </div>
          </div>
          <span class="settings-chev">›</span>
        </button>

        <button type="button" class="settings-row" data-spage="shop">
          <div class="settings-row-left">
            <span class="settings-row-icon">🛍</span>
            <div>
              <div class="settings-row-title">Virtual Coins Shop (Free!)</div>
              <div class="settings-row-sub">🪙 ${p.coins || 0} coins · Frames, Titles &amp; Skins</div>
            </div>
          </div>
          <span class="settings-chev">›</span>
        </button>

        <button type="button" class="settings-row" data-spage="language">
          <div class="settings-row-left">
            <span class="settings-row-icon">🌍</span>
            <div>
              <div class="settings-row-title">${t('st_language')}</div>
              <div class="settings-row-sub">${langMeta.flag} ${langMeta.native}</div>
            </div>
          </div>
          <span class="settings-chev">›</span>
        </button>

        <button type="button" class="settings-row" data-spage="audio">
          <div class="settings-row-left">
            <span class="settings-row-icon">🔊</span>
            <div>
              <div class="settings-row-title">${t('st_audio')}</div>
              <div class="settings-row-sub">SFX ${cfg.sfxEnabled ? 'On' : 'Off'} · Music ${cfg.musicEnabled ? 'On' : 'Off'} · Vol ${Math.round(cfg.masterVolume * 100)}%</div>
            </div>
          </div>
          <span class="settings-chev">›</span>
        </button>

        <button type="button" class="settings-row" data-spage="appearance">
          <div class="settings-row-left">
            <span class="settings-row-icon">🎨</span>
            <div>
              <div class="settings-row-title">${t('st_appearance')}</div>
              <div class="settings-row-sub">${THEME_META[curTheme].label} · ${curBg}</div>
            </div>
          </div>
          <span class="settings-chev">›</span>
        </button>

        <button type="button" class="settings-row" data-spage="gameplay">
          <div class="settings-row-left">
            <span class="settings-row-icon">🎮</span>
            <div>
              <div class="settings-row-title">${t('st_gameplay')}</div>
              <div class="settings-row-sub">${t('bot_speed')} · ${t('turn_timer')}</div>
            </div>
          </div>
          <span class="settings-chev">›</span>
        </button>

        <button type="button" class="settings-row" data-spage="share">
          <div class="settings-row-left">
            <span class="settings-row-icon">📲</span>
            <div>
              <div class="settings-row-title">${t('st_share')}</div>
              <div class="settings-row-sub">QR code · APK link</div>
            </div>
          </div>
          <span class="settings-chev">›</span>
        </button>

        <button type="button" class="settings-row" data-spage="about">
          <div class="settings-row-left">
            <span class="settings-row-icon">👑</span>
            <div>
              <div class="settings-row-title">${t('st_about')}</div>
              <div class="settings-row-sub">${t('replay_tour')} · R.D.L</div>
            </div>
          </div>
          <span class="settings-chev">›</span>
        </button>
      </div>
    `;
  } else if (page === 'account') {
    bodyHtml = `
      <section class="card" style="padding:12px;">
        <div class="profile-hero">
          ${renderAvatarHtml(p, 60)}
          <div style="flex:1;min-width:150px;">
            <div style="font-weight:800;font-size:16px;">${escapeHtml(p.name || 'Player 1')}</div>
            <div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:6px;">
              <label class="btn btn-sm btn-primary upload-btn">
                📷 Upload Avatar
                <input id="pfAvatarFile" type="file" accept="image/*" />
              </label>
              ${p.avatarDataUrl ? '<button type="button" id="pfClearAvatar" class="btn btn-sm btn-ghost">Remove</button>' : ''}
            </div>
          </div>
        </div>
        <div class="form-row" style="margin-top:10px;">
          <input id="pfName" class="input" maxlength="18" placeholder="Your nickname" value="${escapeAttr(p.name)}" />
          <button type="button" id="pfSaveName" class="btn btn-primary btn-sm">Save</button>
        </div>
        <div class="emoji-grid" style="margin-top:10px;">
          ${AVATAR_EMOJIS.map((em) => `
            <button type="button" class="emoji-btn ${!p.avatarDataUrl && p.avatarEmoji === em ? 'active' : ''}" data-pf-emoji="${em}">${em}</button>
          `).join('')}
        </div>
      </section>

      <section>
        <div class="section-title" style="margin-bottom:6px;">Level &amp; Daily Missions</div>
        ${(() => {
          const lvl = getLevelInfo(st.xp || 0);
          const missions = getDailyMissionsList(p);
          return `
            <div class="card" style="padding:11px;margin-bottom:8px;">
              <div style="display:flex;justify-content:space-between;align-items:center;">
                <strong>${lvl.rank.icon} Lv.${lvl.level} ${lvl.rank.label}</strong>
                <span class="badge badge-sky">${lvl.xp} XP</span>
              </div>
              <div class="xp-bar-wrap">
                <div style="font-size:11px;color:var(--muted);">${lvl.intoLevel} / ${lvl.nextLevelXp} XP to next level</div>
                <div class="xp-bar-track"><div class="xp-bar-fill" style="width:${lvl.intoLevel}%;"></div></div>
              </div>
            </div>
            <div style="display:flex;flex-direction:column;gap:6px;">
              ${missions.map((m) => `
                <div class="mission-row ${m.progress >= m.target ? 'done' : ''}">
                  <span>${m.icon} ${m.title}</span>
                  <span class="badge ${m.progress >= m.target ? 'badge-live' : 'badge-muted'}">${m.progress}/${m.target} · ${m.reward}</span>
                </div>
              `).join('')}
            </div>
          `;
        })()}
      </section>

      <section>
        <div class="section-title" style="margin-bottom:6px;">Player Stats</div>
        <div class="stats-grid">
          <div class="stat-card"><div class="stat-val">${st.played}</div><div class="stat-lbl">Played</div></div>
          <div class="stat-card"><div class="stat-val">${st.wins}</div><div class="stat-lbl">Wins</div></div>
          <div class="stat-card"><div class="stat-val">${winRate}%</div><div class="stat-lbl">Win Rate</div></div>
          <div class="stat-card"><div class="stat-val">${st.bestStreak}</div><div class="stat-lbl">Best Streak</div></div>
        </div>
      </section>

      <section>
        <div class="section-title" style="margin-bottom:6px;">Badges &amp; Achievements</div>
        <div class="badges-grid">
          ${evaluateBadges(st).map((b) => `
            <div class="badge-tile ${b.unlocked ? 'unlocked' : ''}">
              <div class="badge-tile-icon">${b.icon}</div>
              <div class="badge-tile-title">${b.title}</div>
              <div class="badge-tile-desc">${b.desc}</div>
            </div>
          `).join('')}
        </div>
      </section>

      <section>
        <div class="section-title" style="margin-bottom:6px;">Game Leaderboard</div>
        ${(() => {
          const rows = getLeaderboardEntries(st, (id) => getGame(id)?.name || id);
          if (!rows.length) return '<div style="font-size:12px;color:var(--muted);">Play a match to populate your leaderboard!</div>';
          return `<div style="display:flex;flex-direction:column;gap:5px;">
            ${rows.map((r, i) => `<div class="lb-row"><span><strong>#${i + 1}</strong> ${r.name}</span><span class="badge badge-live">${r.wins}W / ${r.played}P (${r.rate}%)</span></div>`).join('')}
          </div>`;
        })()}
      </section>

      <section>
        <div class="section-title" style="margin-bottom:6px;">⚔ Head-to-Head Rivalry</div>
        ${(() => {
          const rv = Object.entries(p.rivalries || {});
          if (!rv.length) return '<div style="font-size:12px;color:var(--muted);">Play against friends or bots to track rivalries!</div>';
          return `<div style="display:flex;flex-direction:column;gap:5px;">
            ${rv.map(([opp, rec]) => `<div class="lb-row"><span><strong>You</strong> vs <strong>${escapeHtml(opp)}</strong></span><span class="badge ${rec.wins >= rec.losses ? 'badge-live' : 'badge-muted'}">${rec.wins} – ${rec.losses}</span></div>`).join('')}
          </div>`;
        })()}
      </section>

      <section>
        <div class="section-title" style="margin-bottom:6px;">Recent Matches</div>
        ${(() => {
          const hist = p.matchHistory || [];
          if (!hist.length) return '<div style="font-size:12px;color:var(--muted);">No matches recorded yet.</div>';
          return `<div style="display:flex;flex-direction:column;gap:5px;">
            ${hist.slice(0, 6).map((h) => {
              const g = getGame(h.gameId);
              return `<div class="lb-row"><span>${g?.icon || '🎮'} ${g?.name || h.gameId} <span style="color:var(--muted);font-size:11px;">(${h.at})</span></span><span class="badge ${h.didWin ? 'badge-live' : 'badge-muted'}">${h.didWin ? 'WIN' : 'PLAYED'}</span></div>`;
            }).join('')}
          </div>`;
        })()}
      </section>

      <div class="form-row">
        <button type="button" id="pfExportBtn" class="btn btn-sky btn-sm" style="flex:1;">💾 Backup Profile</button>
        <label class="btn btn-ghost btn-sm upload-btn" style="flex:1;">
          📥 Restore Profile
          <input id="pfImportFile" type="file" accept=".json,application/json" />
        </label>
      </div>
      <div class="form-row">
        <button type="button" id="pfReopenOb" class="btn btn-ghost btn-sm" style="flex:1;">Welcome Setup</button>
        <button type="button" id="pfResetStats" class="btn btn-danger btn-sm">Reset Stats</button>
      </div>
    `;
  } else if (page === 'shop') {
    bodyHtml = `
      <div class="lan-banner" style="margin-top:0;">
        <div><strong>Your Coins:</strong> <span style="color:var(--accent-bright);font-size:18px;font-weight:900;">🪙 ${p.coins || 0}</span></div>
        <div style="font-size:11.5px;color:var(--muted);">Win +30 · Play +10 (100% Free!)</div>
      </div>
      <div class="shop-grid">
        ${SHOP_ITEMS.map((item) => {
          const owned = isItemUnlocked(p, item.id);
          const equipped =
            (item.kind === 'frame' && p.equippedFrame === item.id) ||
            (item.kind === 'title' && p.equippedTitle === item.id) ||
            (item.kind === 'board_skin' && cfg.boardSkin === item.skinId) ||
            (item.kind === 'card_back' && cfg.cardBack === item.skinId);
          return `
            <div class="shop-item ${owned ? 'owned' : ''}">
              <div style="font-size:26px;">${item.icon}</div>
              <div style="font-weight:800;font-size:12.5px;">${item.label}</div>
              ${equipped
                ? '<span class="badge badge-live">Equipped ✓</span>'
                : owned
                ? `<button type="button" class="btn btn-sm btn-sky" data-equip-item="${item.id}" style="width:100%;">Equip</button>`
                : `<button type="button" class="btn btn-sm btn-primary" data-buy-item="${item.id}" style="width:100%;">🪙 ${item.price}</button>`}
            </div>
          `;
        }).join('')}
      </div>
    `;
  } else if (page === 'audio') {
    bodyHtml = `
      <div class="setting-control">
        <div class="setting-control-head">
          <span>Master Volume</span>
          <span class="badge badge-sky" id="masterVolLbl">${Math.round(cfg.masterVolume * 100)}%</span>
        </div>
        <input id="masterVol" class="range-slider" type="range" min="0" max="100" value="${Math.round(cfg.masterVolume * 100)}" />
      </div>

      <div class="setting-control">
        <div class="setting-control-head">
          <span>Sound Effects (SFX)</span>
          <label class="toggle-switch">
            <input id="sfxToggle" type="checkbox" ${cfg.sfxEnabled ? 'checked' : ''} />
            <span class="toggle-slider"></span>
          </label>
        </div>
        <input id="sfxVol" class="range-slider" type="range" min="0" max="100" value="${Math.round(cfg.sfxVolume * 100)}" />
      </div>

      <div class="setting-control">
        <div class="setting-control-head">
          <span>Background Music (Chill Loop)</span>
          <label class="toggle-switch">
            <input id="musicToggle" type="checkbox" ${cfg.musicEnabled ? 'checked' : ''} />
            <span class="toggle-slider"></span>
          </label>
        </div>
        <input id="musicVol" class="range-slider" type="range" min="0" max="100" value="${Math.round(cfg.musicVolume * 100)}" />
      </div>

      <div class="form-row">
        <button type="button" id="testSfxBtn" class="btn btn-sm btn-primary" style="flex:1;">🔔 Test SFX</button>
        <button type="button" id="testWinBtn" class="btn btn-sm btn-sky" style="flex:1;">🏆 Test Win</button>
      </div>
    `;
  } else if (page === 'appearance') {
    bodyHtml = `
      <div style="text-align:center;">
        <div class="dev-credit">Developer: R.D.L 👑</div>
      </div>
      <section>
        <div class="section-title" style="margin-bottom:6px;">Accent Theme (Live Glow)</div>
        <div class="bot-level-row">
          ${THEMES.map((t) => `<button type="button" class="bot-pill ${curTheme === t ? 'active' : ''}" data-pf-theme="${t}">${THEME_META[t].label}</button>`).join('')}
        </div>
      </section>
      <section>
        <div class="section-title" style="margin-bottom:6px;">Board Skin (Chess &amp; Dama)</div>
        <div class="bot-level-row">
          ${[['wood', '🪵 Wood'], ['cyber', '💠 Cyber'], ['obsidian', '🖤 Obsidian'], ['marble', '🤍 Marble']].map(([id, lbl]) => `
            <button type="button" class="bot-pill ${(cfg.boardSkin || 'wood') === id ? 'active' : ''}" data-board-skin="${id}">${lbl}</button>
          `).join('')}
        </div>
      </section>
      <section>
        <div class="section-title" style="margin-bottom:6px;">Card Back Skin (Crazy 8s &amp; Memory)</div>
        <div class="bot-level-row">
          ${[['royal', '👑 Royal'], ['neon', '⚡ Neon'], ['classic', '🔵 Blue'], ['crimson', '🔥 Crimson']].map(([id, lbl]) => `
            <button type="button" class="bot-pill ${(cfg.cardBack || 'royal') === id ? 'active' : ''}" data-card-back="${id}">${lbl}</button>
          `).join('')}
        </div>
      </section>
      <section>
        <div class="section-title" style="margin-bottom:6px;">
          <span>Background</span>
          <div style="display:flex;gap:6px;">
            <label class="btn btn-sm btn-sky upload-btn">
              🖼 Upload BG
              <input id="pfBgFile" type="file" accept="image/*" />
            </label>
            ${p.bgImageDataUrl ? '<button type="button" id="pfClearBg" class="btn btn-sm btn-ghost">Clear</button>' : ''}
          </div>
        </div>
        <div class="bg-grid">
          ${BG_PRESETS.map((bg) => `
            <button type="button" class="bg-swatch ${!p.bgImageDataUrl && p.bgPreset === bg.id ? 'active' : ''}" data-pf-bg="${bg.id}" style="background:${bg.css};">${bg.label}</button>
          `).join('')}
        </div>
      </section>
    `;
  } else if (page === 'gameplay') {
    bodyHtml = `
      <div class="setting-control">
        <div class="setting-control-head">
          <span>Vibration / Haptics</span>
          <label class="toggle-switch">
            <input id="hapticsToggle" type="checkbox" ${cfg.hapticsEnabled ? 'checked' : ''} />
            <span class="toggle-slider"></span>
          </label>
        </div>
      </div>
      <div class="setting-control">
        <div class="setting-control-head">
          <span>Confirm Before Resign</span>
          <label class="toggle-switch">
            <input id="resignToggle" type="checkbox" ${cfg.confirmResign ? 'checked' : ''} />
            <span class="toggle-slider"></span>
          </label>
        </div>
      </div>
      <div class="setting-control">
        <div class="setting-control-head"><span>AI Bot Turn Speed</span></div>
        <div class="bot-level-row">
          ${[[280, '⚡ Fast'], [560, 'Normal'], [950, 'Relaxed']].map(([ms, lbl]) => `
            <button type="button" class="bot-pill ${cfg.botSpeedMs === ms ? 'active' : ''}" data-bot-speed="${ms}">${lbl}</button>
          `).join('')}
        </div>
      </div>
      <div class="setting-control">
        <div class="setting-control-head"><span>Turn Timer (Local)</span></div>
        <div class="bot-level-row">
          ${[[0, 'Off'], [15, '15 sec'], [30, '30 sec']].map(([sec, lbl]) => `
            <button type="button" class="bot-pill ${cfg.turnTimerSec === sec ? 'active' : ''}" data-turn-timer="${sec}">${lbl}</button>
          `).join('')}
        </div>
      </div>
      <div class="setting-control">
        <div class="setting-control-head"><span>♟ Chess Blitz Clock</span></div>
        <div class="bot-level-row">
          ${[[0, 'Off'], [1, '1 min'], [3, '3 min'], [5, '5 min']].map(([m, lbl]) => `
            <button type="button" class="bot-pill ${(cfg.chessBlitzMin || 0) === m ? 'active' : ''}" data-blitz-min="${m}">${lbl}</button>
          `).join('')}
        </div>
      </div>
      <div class="setting-control">
        <div class="setting-control-head">
          <span>🐍 Snake &amp; Ladder: Exact-100 Bounce</span>
          <label class="toggle-switch">
            <input id="snlBounceToggle" type="checkbox" ${cfg.snlBounce !== false ? 'checked' : ''} />
            <span class="toggle-slider"></span>
          </label>
        </div>
      </div>
      <div class="setting-control">
        <div class="setting-control-head">
          <span>🎲 Snake &amp; Ladder: Bonus Turn on 6</span>
          <label class="toggle-switch">
            <input id="snlBonusSixToggle" type="checkbox" ${cfg.snlBonusSix !== false ? 'checked' : ''} />
            <span class="toggle-slider"></span>
          </label>
        </div>
      </div>
      <div class="setting-control">
        <div class="setting-control-head">
          <span>🌈 Crazy 8s: Stack +2 Cards</span>
          <label class="toggle-switch">
            <input id="c8StackToggle" type="checkbox" ${cfg.c8StackPlusTwo ? 'checked' : ''} />
            <span class="toggle-slider"></span>
          </label>
        </div>
      </div>
      <div class="setting-control">
        <div class="setting-control-head"><span>🎱 Pinoy Bingo Win Pattern</span></div>
        <div class="bot-level-row">
          ${[['line', 'Line'], ['four_corners', '4 Corners'], ['x_pattern', 'X-Pattern'], ['blackout', 'Blackout']].map(([id, lbl]) => `
            <button type="button" class="bot-pill ${(cfg.bingoPattern || 'line') === id ? 'active' : ''}" data-bingo-pat="${id}">${lbl}</button>
          `).join('')}
        </div>
      </div>
      <div class="setting-control">
        <div class="setting-control-head"><span>🔤 Word Guess Category</span></div>
        <div class="bot-level-row" style="flex-wrap:wrap;">
          ${['All', 'Pagkain', 'Lugar', 'Hayop', 'Laro', 'Kultura'].map((cat) => `
            <button type="button" class="bot-pill ${(cfg.hangmanCategory || 'All') === cat ? 'active' : ''}" data-hm-cat="${cat}">${cat}</button>
          `).join('')}
        </div>
      </div>
      <div class="setting-control">
        <div class="setting-control-head"><span>✏️ Word Guess Custom Secret Word (Optional)</span></div>
        <input id="hmCustomInput" class="input" maxlength="14" placeholder="Leave blank for random Pinoy word…" value="${escapeAttr(cfg.hangmanCustomWord || '')}" style="font-size:12.5px;padding:8px 10px;width:100%;" />
      </div>
      <div class="form-row">
        <button type="button" id="wakeLockBtn" class="btn btn-sm btn-sky" style="flex:1;">🔆 ${wakeLockSentinel ? 'Keep Screen ON: Active' : 'Keep Screen Awake'}</button>
        <button type="button" id="fullscreenBtn" class="btn btn-sm btn-ghost" style="flex:1;">⛶ Fullscreen</button>
      </div>
    `;
  } else if (page === 'language') {
    const curLang = getLang();
    bodyHtml = `
      <div style="font-size:13px;color:var(--muted);line-height:1.45;">${t('lang_desc')}</div>
      <div class="settings-menu">
        ${LANGUAGES.map((l) => `
          <button type="button" class="settings-row" data-set-lang="${l.id}" style="${curLang === l.id ? 'border-color:var(--accent);background:var(--accent-soft);' : ''}">
            <div class="settings-row-left">
              <span class="settings-row-icon">${l.flag}</span>
              <div>
                <div class="settings-row-title">${l.label}</div>
                <div class="settings-row-sub">${l.native}</div>
              </div>
            </div>
            <span class="badge ${curLang === l.id ? 'badge-live' : 'badge-muted'}">${curLang === l.id ? 'Active' : 'Select'}</span>
          </button>
        `).join('')}
      </div>
    `;
  } else if (page === 'share') {
    const shareUrl = state.apkDownloadUrl || state.lanInfo?.lanUrls?.[0]?.url || location.origin;
    const qrTarget = shareUrl.length <= 76 ? shareUrl : RELEASES_PAGE_URL;
    bodyHtml = `
      <div style="display:flex;flex-direction:column;align-items:center;gap:10px;text-align:center;">
        <div>${renderQrSvg(qrTarget, 164)}</div>
        <div style="font-size:12.5px;color:var(--muted);">Scan with any phone camera to open or download <strong>Crazy Games</strong>!</div>
        <div class="lan-url">${shareUrl}</div>
        <button type="button" id="shareCopyBtn" class="btn btn-primary btn-sm" style="width:100%;">📋 Copy Share Link</button>
      </div>
      <div class="setting-control">
        <div class="setting-control-head"><span>Custom APK Download URL</span></div>
        <div style="font-size:11.5px;color:var(--muted);">Paste your public GitHub Release APK link so this QR sends friends straight to the download!</div>
        <div class="form-row">
          <input id="apkUrlInput" class="input" placeholder="https://github.com/.../releases/latest" value="${escapeAttr(state.apkDownloadUrl)}" style="font-size:12.5px;padding:8px 10px;" />
          <button type="button" id="apkUrlSave" class="btn btn-sm btn-sky">Save</button>
        </div>
      </div>
      <section class="card" style="padding:12px;">
        <div class="section-title" style="margin-bottom:6px;">Required Companion Apps (Optional for Retro)</div>
        <div style="font-size:12px;color:var(--muted);margin-bottom:8px;line-height:1.45;">
          All 23 board, card &amp; party games run <strong>100% inside Crazy Games</strong> (no extra install!).<br/>
          Only install <strong>PPSSPP</strong> if you want to play PSP <code>.iso/.cso</code> games:
        </div>
        <div style="display:flex;flex-direction:column;gap:6px;">
          <div class="lb-row">
            <span><strong>PPSSPP</strong> — Android (Google Play)</span>
            <a href="https://play.google.com/store/apps/details?id=org.ppsspp.ppsspp" target="_blank" rel="noopener" class="btn btn-sm btn-primary">Download</a>
          </div>
          <div class="lb-row">
            <span><strong>PPSSPP</strong> — PC / iOS / All Platforms</span>
            <a href="https://www.ppsspp.org/download/" target="_blank" rel="noopener" class="btn btn-sm btn-sky">Download</a>
          </div>
          <div class="lb-row">
            <span><strong>RetroArch</strong> — Optional (NES/SNES/GBA/Arcade)</span>
            <a href="https://www.retroarch.com/?page=platforms" target="_blank" rel="noopener" class="btn btn-sm btn-ghost">Site</a>
          </div>
        </div>
      </section>
    `;
  } else if (page === 'about') {
    bodyHtml = `
      <div style="text-align:center;padding:8px 0;">
        <img src="/icons/crazy-games-icon.svg" alt="Crazy Games" style="width:68px;height:68px;border-radius:16px;box-shadow:0 0 22px var(--accent-glow);" />
        <h3 style="margin:10px 0 4px;">Crazy Games v${APP_VERSION}</h3>
        <div class="dev-credit" style="margin:6px 0 12px;">Developer: R.D.L 👑</div>
        <div style="font-size:13px;color:var(--muted);line-height:1.55;margin-bottom:12px;">
          23 Playable Games: Snake &amp; Ladder, Ludo, Chess, Dama, Sungka, Connect 4, Battleship, Pinoy Bingo, Word Guess, Memory Match, Pusoy Dos, Crazy 8s, Tic-Tac-Toe, Lucky 9, Pinoy Trivia, Emoji Quiz, Dots &amp; Boxes, SOS, Reversi, Pinoy Henyo, Color Game, Reaction Duel &amp; Tong-its!<br/>
          Features: Victory Share Cards · Profile Backup/Restore · In-Lobby Quick Rules · Wake Lock &amp; Fullscreen · Smooth Animations · Coins Shop · Tournament (LAN Sync!) · Party Gauntlet · Daily Chess Puzzles!
        </div>
        <div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:8px;">
          <button type="button" id="checkUpdateBtn" class="btn btn-sky btn-sm" style="flex:1;">🔄 Check for Updates</button>
          <a href="${PERMANENT_APK_URL}" target="_blank" rel="noopener" class="btn btn-primary btn-sm" style="flex:1;text-align:center;">⬇ Latest APK</a>
        </div>
        ${state.updateInfo ? `
          <div class="lan-banner" style="margin-top:0;margin-bottom:10px;border:1px solid ${state.updateInfo.updateAvailable ? '#10b981' : 'var(--border)'};text-align:left;">
            <div style="font-size:12px;">
              ${state.updateInfo.updateAvailable
                ? `🎉 <strong>New Version v${escapeHtml(state.updateInfo.latestVersion)} available!</strong><br/><a href="${escapeAttr(state.updateInfo.downloadUrl || PERMANENT_APK_URL)}" target="_blank" rel="noopener" style="color:var(--accent-bright);font-weight:800;">Download APK Update →</a>`
                : state.updateInfo.checked
                ? `✅ You're up to date! (v${APP_VERSION})`
                : `ℹ️ ${escapeHtml(state.updateInfo.error || 'Could not check updates offline.')}`}
            </div>
          </div>
        ` : ''}
        <button type="button" id="replayTourBtn" class="btn btn-ghost btn-sm" style="width:100%;">🧭 Replay Interactive App Tour</button>
      </div>
      <section class="card" style="padding:12px;">
        <div class="section-title" style="margin-bottom:6px;">Open-Source Credits</div>
        <div style="display:flex;flex-direction:column;gap:6px;font-size:12px;color:var(--muted);line-height:1.45;">
          <div class="lb-row"><span><strong>PPSSPP</strong> (Henrik Rydgård &amp; contributors)</span><a href="https://github.com/hrydgard/ppsspp" target="_blank" rel="noopener" style="color:var(--accent-bright);">GitHub</a></div>
          <div class="lb-row"><span><strong>EmulatorJS / libretro</strong> (Retro cores)</span><a href="https://emulatorjs.org/" target="_blank" rel="noopener" style="color:var(--accent-bright);">Site</a></div>
          <div class="lb-row"><span><strong>Capacitor</strong> (Ionic Native Bridge)</span><a href="https://capacitorjs.com/" target="_blank" rel="noopener" style="color:var(--accent-bright);">Site</a></div>
        </div>
        <div style="font-size:11px;color:var(--muted);margin-top:8px;">
          PPSSPP is launched externally as its own app (GPL-2.0+). Crazy Games does not bundle copyrighted ROMs or ISOs.
        </div>
      </section>
    `;
  }

  modalRoot.innerHTML = `
    <div class="modal-backdrop" id="settingsBackdrop">
      <div class="modal-card">
        <div class="settings-head">
          <div style="display:flex;align-items:center;gap:8px;">
            ${page !== 'menu' ? '<button type="button" id="stBack" class="btn btn-sm btn-ghost" aria-label="Back">←</button>' : ''}
            <h2 style="margin:0;font-size:19px;">${TITLES[page]}</h2>
          </div>
          <button type="button" id="stClose" class="btn btn-sm btn-ghost" aria-label="Close">✕</button>
        </div>
        ${bodyHtml}
      </div>
    </div>
  `;

  modalRoot.querySelector('#stBack')?.addEventListener('click', () => {
    playClick();
    state.settingsPage = 'menu';
    renderSettingsModal();
  });
  modalRoot.querySelector('#stClose')?.addEventListener('click', () => {
    playClick();
    state.settingsOpen = false;
    state.settingsPage = 'menu';
    renderSettingsModal();
  });
  modalRoot.querySelector('#settingsBackdrop')?.addEventListener('click', (e) => {
    if (e.target.id === 'settingsBackdrop') {
      state.settingsOpen = false;
      state.settingsPage = 'menu';
      renderSettingsModal();
    }
  });

  modalRoot.querySelectorAll('[data-spage]').forEach((btn) => {
    btn.addEventListener('click', () => {
      playClick();
      state.settingsPage = btn.dataset.spage;
      renderSettingsModal();
    });
  });

  // Account bindings
  modalRoot.querySelector('#pfSaveName')?.addEventListener('click', () => {
    state.profile.name = modalRoot.querySelector('#pfName').value.trim() || 'Player 1';
    saveProfile(state.profile);
    updateHeaderUi();
    playClick();
    renderSettingsModal();
    showToast('Profile name saved!', 'ok');
  });
  modalRoot.querySelector('#pfAvatarFile')?.addEventListener('change', async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      state.profile.avatarDataUrl = await compressImageFile(file, 200, 0.82);
      saveProfile(state.profile);
      updateHeaderUi();
      playClick();
      renderSettingsModal();
      showToast('Avatar updated!', 'ok');
    } catch (err) {
      showToast(err.message, 'error');
    }
  });
  modalRoot.querySelector('#pfClearAvatar')?.addEventListener('click', () => {
    state.profile.avatarDataUrl = '';
    saveProfile(state.profile);
    updateHeaderUi();
    playClick();
    renderSettingsModal();
  });
  modalRoot.querySelectorAll('[data-pf-emoji]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.profile.avatarDataUrl = '';
      state.profile.avatarEmoji = btn.dataset.pfEmoji;
      saveProfile(state.profile);
      updateHeaderUi();
      playClick();
      renderSettingsModal();
    });
  });
  modalRoot.querySelector('#pfExportBtn')?.addEventListener('click', () => {
    const blob = new Blob([JSON.stringify(state.profile, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `crazy-games-profile-${(state.profile.name || 'player').replace(/\W+/g, '_')}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
    showToast('Profile backup downloaded!', 'ok');
  });
  modalRoot.querySelector('#pfImportFile')?.addEventListener('change', async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const parsed = JSON.parse(await file.text());
      if (!parsed || typeof parsed !== 'object') throw new Error('Invalid backup file.');
      state.profile = { ...state.profile, ...parsed };
      saveProfile(state.profile);
      applyBackground(state.profile);
      updateHeaderUi();
      playWin();
      renderSettingsModal();
      showToast('Profile restored successfully!', 'ok');
    } catch (err) {
      playError();
      showToast(err.message || 'Could not import backup.', 'error');
    }
  });
  modalRoot.querySelector('#wakeLockBtn')?.addEventListener('click', async () => {
    if (wakeLockSentinel) {
      await toggleWakeLock(false);
      showToast('Wake Lock turned off.', 'ok');
    } else {
      const ok = await toggleWakeLock(true);
      showToast(ok ? 'Screen will stay awake! 🔆' : 'Wake Lock not supported on this browser.', ok ? 'ok' : 'error');
    }
    renderSettingsModal();
  });
  modalRoot.querySelector('#fullscreenBtn')?.addEventListener('click', () => {
    toggleFullscreen();
    playClick();
  });
  modalRoot.querySelector('#pfReopenOb')?.addEventListener('click', () => {
    state.settingsOpen = false;
    state.settingsPage = 'menu';
    state.profile.onboarded = false;
    renderOnboardingModal();
  });
  modalRoot.querySelector('#pfResetStats')?.addEventListener('click', () => {
    if (confirm('Reset your match stats?')) {
      state.profile.stats = { played: 0, wins: 0, streak: 0, bestStreak: 0, byGame: {} };
      saveProfile(state.profile);
      playClick();
      renderSettingsModal();
      showToast('Stats cleared.', 'ok');
    }
  });

  // Audio bindings
  modalRoot.querySelector('#masterVol')?.addEventListener('input', (e) => {
    const v = Number(e.target.value) / 100;
    updateSettings({ masterVolume: v });
    const lbl = modalRoot.querySelector('#masterVolLbl');
    if (lbl) lbl.textContent = `${e.target.value}%`;
  });
  modalRoot.querySelector('#sfxToggle')?.addEventListener('change', (e) => {
    updateSettings({ sfxEnabled: e.target.checked });
    if (e.target.checked) playClick();
  });
  modalRoot.querySelector('#sfxVol')?.addEventListener('input', (e) => {
    updateSettings({ sfxVolume: Number(e.target.value) / 100 });
  });
  modalRoot.querySelector('#musicToggle')?.addEventListener('change', (e) => {
    updateSettings({ musicEnabled: e.target.checked });
    playClick();
  });
  modalRoot.querySelector('#musicVol')?.addEventListener('input', (e) => {
    updateSettings({ musicVolume: Number(e.target.value) / 100 });
  });
  modalRoot.querySelector('#testSfxBtn')?.addEventListener('click', () => playDice());
  modalRoot.querySelector('#testWinBtn')?.addEventListener('click', () => playWin());

  // Appearance bindings
  modalRoot.querySelectorAll('[data-pf-theme]').forEach((btn) => {
    btn.addEventListener('click', () => {
      applyTheme(btn.dataset.pfTheme);
      playClick();
      renderSettingsModal();
      showToast(`Theme: ${THEME_META[btn.dataset.pfTheme].label}`, 'ok');
    });
  });
  modalRoot.querySelector('#pfBgFile')?.addEventListener('change', async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      state.profile.bgImageDataUrl = await compressImageFile(file, 960, 0.72);
      saveProfile(state.profile);
      applyBackground(state.profile);
      playClick();
      renderSettingsModal();
      showToast('Background photo saved!', 'ok');
    } catch (err) {
      showToast(err.message, 'error');
    }
  });
  modalRoot.querySelector('#pfClearBg')?.addEventListener('click', () => {
    state.profile.bgImageDataUrl = '';
    saveProfile(state.profile);
    applyBackground(state.profile);
    playClick();
    renderSettingsModal();
  });
  modalRoot.querySelectorAll('[data-pf-bg]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.profile.bgImageDataUrl = '';
      state.profile.bgPreset = btn.dataset.pfBg;
      saveProfile(state.profile);
      applyBackground(state.profile);
      playClick();
      renderSettingsModal();
    });
  });

  // Gameplay bindings
  modalRoot.querySelector('#hapticsToggle')?.addEventListener('change', (e) => {
    updateSettings({ hapticsEnabled: e.target.checked });
    if (e.target.checked) playClick();
  });
  modalRoot.querySelector('#resignToggle')?.addEventListener('change', (e) => {
    updateSettings({ confirmResign: e.target.checked });
    playClick();
  });
  modalRoot.querySelectorAll('[data-bot-speed]').forEach((btn) => {
    btn.addEventListener('click', () => {
      updateSettings({ botSpeedMs: Number(btn.dataset.botSpeed) });
      playClick();
      renderSettingsModal();
    });
  });
  modalRoot.querySelectorAll('[data-turn-timer]').forEach((btn) => {
    btn.addEventListener('click', () => {
      updateSettings({ turnTimerSec: Number(btn.dataset.turnTimer) });
      playClick();
      renderSettingsModal();
    });
  });
  modalRoot.querySelectorAll('[data-board-skin]').forEach((btn) => {
    btn.addEventListener('click', () => {
      updateSettings({ boardSkin: btn.dataset.boardSkin });
      applySkins();
      playClick();
      renderSettingsModal();
      showToast(`Board skin: ${btn.dataset.boardSkin}`, 'ok');
    });
  });
  modalRoot.querySelectorAll('[data-card-back]').forEach((btn) => {
    btn.addEventListener('click', () => {
      updateSettings({ cardBack: btn.dataset.cardBack });
      applySkins();
      playClick();
      renderSettingsModal();
      showToast(`Card back: ${btn.dataset.cardBack}`, 'ok');
    });
  });
  modalRoot.querySelectorAll('[data-blitz-min]').forEach((btn) => {
    btn.addEventListener('click', () => {
      updateSettings({ chessBlitzMin: Number(btn.dataset.blitzMin) });
      playClick();
      renderSettingsModal();
    });
  });
  modalRoot.querySelector('#snlBounceToggle')?.addEventListener('change', (e) => {
    updateSettings({ snlBounce: e.target.checked });
    playClick();
  });
  modalRoot.querySelector('#snlBonusSixToggle')?.addEventListener('change', (e) => {
    updateSettings({ snlBonusSix: e.target.checked });
    playClick();
  });
  modalRoot.querySelector('#c8StackToggle')?.addEventListener('change', (e) => {
    updateSettings({ c8StackPlusTwo: e.target.checked });
    playClick();
  });
  modalRoot.querySelectorAll('[data-bingo-pat]').forEach((btn) => {
    btn.addEventListener('click', () => {
      updateSettings({ bingoPattern: btn.dataset.bingoPat });
      playClick();
      renderSettingsModal();
    });
  });
  modalRoot.querySelectorAll('[data-hm-cat]').forEach((btn) => {
    btn.addEventListener('click', () => {
      updateSettings({ hangmanCategory: btn.dataset.hmCat });
      playClick();
      renderSettingsModal();
    });
  });
  modalRoot.querySelector('#hmCustomInput')?.addEventListener('input', (e) => {
    updateSettings({ hangmanCustomWord: e.target.value.toUpperCase().replace(/[^A-Z]/g, '') });
  });
  modalRoot.querySelectorAll('[data-buy-item]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const res = buyShopItem(state.profile, btn.dataset.buyItem);
      if (!res.ok) {
        playError();
        showToast(res.error, 'error');
        return;
      }
      state.profile = res.profile;
      saveProfile(state.profile);
      playWin();
      renderSettingsModal();
      updateHeaderUi();
      showToast(`🎉 Unlocked ${res.item.label}!`, 'ok');
    });
  });
  modalRoot.querySelectorAll('[data-equip-item]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const item = SHOP_ITEMS.find((i) => i.id === btn.dataset.equipItem);
      if (!item) return;
      if (item.kind === 'frame') state.profile.equippedFrame = item.id;
      else if (item.kind === 'title') state.profile.equippedTitle = item.id;
      else if (item.kind === 'board_skin') { updateSettings({ boardSkin: item.skinId }); applySkins(); }
      else if (item.kind === 'card_back') { updateSettings({ cardBack: item.skinId }); applySkins(); }
      saveProfile(state.profile);
      playClick();
      renderSettingsModal();
      updateHeaderUi();
      showToast(`Equipped ${item.label}!`, 'ok');
    });
  });
  modalRoot.querySelectorAll('[data-set-lang]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const picked = setLang(btn.dataset.setLang);
      playClick();
      render();
      renderSettingsModal();
      showToast(`${getLangMeta(picked).flag} ${getLangMeta(picked).label}`, 'ok');
    });
  });

  modalRoot.querySelector('#shareCopyBtn')?.addEventListener('click', () => {
    const shareUrl = state.apkDownloadUrl || state.lanInfo?.lanUrls?.[0]?.url || location.origin;
    copyText(shareUrl, 'Share link copied!');
  });
  modalRoot.querySelector('#apkUrlSave')?.addEventListener('click', () => {
    const val = modalRoot.querySelector('#apkUrlInput').value.trim();
    state.apkDownloadUrl = val;
    if (val) localStorage.setItem('cg_apk_url', val);
    else localStorage.removeItem('cg_apk_url');
    playClick();
    renderSettingsModal();
    showToast('APK link saved!', 'ok');
  });
  modalRoot.querySelector('#checkUpdateBtn')?.addEventListener('click', async () => {
    const btn = modalRoot.querySelector('#checkUpdateBtn');
    if (btn) { btn.disabled = true; btn.textContent = 'Checking…'; }
    const info = await checkForUpdates();
    state.updateInfo = info;
    playClick();
    renderSettingsModal();
    if (info.updateAvailable) showToast(`🚀 Update v${info.latestVersion} available!`, 'ok');
    else if (info.checked) showToast(`You're on the latest version (v${APP_VERSION})!`, 'ok');
  });
  modalRoot.querySelector('#replayTourBtn')?.addEventListener('click', () => {
    state.settingsOpen = false;
    state.settingsPage = 'menu';
    modalRoot.innerHTML = '';
    if (state.room) handleLeaveRoom();
    setTimeout(() => startAppTour(), 180);
  });
}

/* ==================== PLAY HUB ==================== */
function renderHome() {
  const q = state.searchQuery.trim().toLowerCase();
  const games = getGameList().filter((g) => {
    if (!q) return true;
    return (
      g.name.toLowerCase().includes(q) ||
      g.tagalogHint.toLowerCase().includes(q) ||
      g.description.toLowerCase().includes(q)
    );
  });
  const activeMode = TRANSPORT_MODES.find((m) => m.id === state.selectedTransport);
  const lanUrl = state.lanInfo?.lanUrls?.[0]?.url || location.origin;
  const isP2P = activeMode.id === 'nearby' || activeMode.id === 'bluetooth';

  const savedMatch = loadSavedOfflineMatch();
  const savedGame = savedMatch?.room ? getGame(savedMatch.room.gameId) : null;

  mainView.innerHTML = `
    ${savedGame ? `
      <section class="card resume-banner">
        <div>
          <div style="font-weight:800;font-size:15px;">▶ ${t('resume_title')}</div>
          <div style="font-size:12.5px;color:var(--muted);">${savedGame.icon} ${savedGame.name} · ${t('resume_sub')}</div>
        </div>
        <div style="display:flex;gap:8px;">
          <button type="button" id="discardSaveBtn" class="btn btn-sm btn-ghost">${t('discard')}</button>
          <button type="button" id="resumeSaveBtn" class="btn btn-sm btn-primary">▶ ${t('resume')}</button>
        </div>
      </section>
    ` : ''}
    <section class="card hero">
      <h1>${t('hero_title')}</h1>
      <p>${t('hero_desc')}</p>
      <div class="lan-banner">
        ${Boolean(window.Capacitor?.isNativePlatform?.()) ? `
          <div style="font-size:12.5px;line-height:1.45;">
            📱 <strong>Standalone Phone Mode:</strong> Turn on Hotspot or connect to the same Wi-Fi, then tap <strong>Wi-Fi / Hotspot → Create Multiplayer Room</strong> below — no PC needed!
          </div>
        ` : `
          <div>
            <span style="color:var(--muted);font-size:12px;">${t('open_other_phones')}</span><br />
            <span class="lan-url">${lanUrl}</span>
          </div>
          <button id="copyLanBtn" class="btn btn-sm btn-ghost">${t('copy_url')}</button>
        `}
      </div>
    </section>

    <section class="card">
      <div class="section-title">
        <span>${t('sec_pick_game')}</span>
        <span class="badge badge-sky">${t('sec_auto_engine')}</span>
      </div>
      <div class="games-grid">
        ${games.length === 0 ? `<div style="grid-column:1/-1;text-align:center;color:var(--muted);padding:18px;font-size:13.5px;">No games matched "<strong>${escapeHtml(state.searchQuery)}</strong>".</div>` : games.map((g) => {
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
                ${isPlayable ? `<span class="badge badge-muted" data-how="${g.id}" role="button" tabindex="0" title="${t('how_to_play')}">${t('guide_badge')}</span>` : ''}
              </div>
            </button>
          `;
        }).join('')}
      </div>
    </section>

    <section class="card">
      <div class="section-title">
        <span>${t('sec_vs_bot')}</span>
        <span class="badge badge-live">${t('all_9_games')}</span>
      </div>
      <div class="bot-level-row" style="margin-bottom:10px;">
        ${BOT_LEVELS.map((lvl) => `
          <button type="button" class="bot-pill ${state.botLevel === lvl.id ? 'active' : ''}" data-bot-lvl="${lvl.id}">
            ${lvl.icon} ${lvl.label}
            <div style="font-size:10.5px;font-weight:400;color:var(--muted);">${lvl.desc}</div>
          </button>
        `).join('')}
      </div>
      <div class="form-row">
        <button id="playVsBotBtn" class="btn btn-primary" style="flex:2;">
          🤖 ${t('play_vs_bot', { game: getGame(state.selectedGameId)?.name, lvl: state.botLevel.toUpperCase() })}
        </button>
        <button id="openPassPlayBtn" class="btn btn-ghost" style="flex:1;">📱 Pass &amp; Play</button>
      </div>
    </section>

    <section class="card" style="border-color:var(--accent-border);">
      <div class="section-title">
        <span>🕹 Retro Arcade (BYO Legal ROMs + PPSSPP)</span>
        <span class="badge badge-sky">Auto-Detect Folder</span>
      </div>
      <p style="margin:0 0 10px;font-size:12.5px;color:var(--muted);line-height:1.45;">
        Auto-detects legal/homebrew ROMs inside <code>Desktop\\retro games</code> (PC) or <code>Downloads/retro games</code> (Android APK). Launches PSP ISOs directly in <strong>PPSSPP</strong>!
      </p>
      <div class="form-row">
        <button id="openRetroBtn" class="btn btn-primary" style="flex:1;">🕹 Retro Arcade</button>
        <button id="openTournBtn" class="btn btn-sky" style="flex:1;">🏆 Tournament</button>
        <button id="openGauntletBtn" class="btn btn-ghost" style="flex:1;">🔥 Gauntlet</button>
        <button id="openRadarBtn" class="btn btn-sky" style="flex:1;">📡 Radar Scan</button>
        <button id="openPuzzleBtn" class="btn btn-ghost" style="flex:1;">🧩 Daily Puzzle</button>
      </div>
    </section>

    <section class="card">
      <div class="section-title">
        <span>3. Play with Friends</span>
        <span class="badge badge-live">Zero Internet</span>
      </div>
      <div class="transport-grid">
        ${TRANSPORT_MODES.filter((m) => m.id === 'wifi_lan' || m.id === 'nearby').map((m) => {
          const isNative = Boolean(window.Capacitor?.isNativePlatform?.());
          const modeLive = m.status === 'live' || isNative;
          return `
          <button class="transport-card ${state.selectedTransport === m.id ? 'active' : ''}" data-mode="${m.id}">
            <div class="transport-head">
              <div class="transport-name"><span>${m.icon}</span><span>${m.name}</span></div>
              <span class="badge ${modeLive ? 'badge-live' : 'badge-bridge'}">${modeLive ? 'Live' : 'APK'}</span>
            </div>
            <div class="transport-meta">
              <div><strong>Best:</strong> ${m.id === 'wifi_lan' ? 'Android + iPhone QR (all 23 games!)' : 'Android ↔ Android (zero Hotspot!)'}</div>
              <div><strong>Range:</strong> ${m.range}</div>
            </div>
          </button>
        `;
        }).join('')}
      </div>

      <div class="form-row" style="margin-top:12px;">
        <button id="createBtn" class="btn btn-primary" style="flex:1;">👑 Host Room (${activeMode?.id === 'nearby' ? 'Nearby P2P' : 'Wi-Fi / Hotspot'})</button>
        <button type="button" id="secRadarBtn" class="btn btn-sky" style="flex:1;">📡 Find Friends (Radar)</button>
      </div>

      <details style="margin-top:12px;background:var(--bg-soft);border:1px solid var(--border);border-radius:12px;padding:8px 12px;">
        <summary style="cursor:pointer;font-size:12.5px;font-weight:700;color:var(--muted);">Manual Join (IP / Code / Bluetooth)</summary>
        <div style="margin-top:10px;display:flex;flex-direction:column;gap:8px;">
          ${Boolean(window.Capacitor?.isNativePlatform?.()) ? `
            <input id="lanHostInput" class="input" style="width:100%;" placeholder="Host URL e.g. 192.168.43.1:8088" value="${escapeAttr(state.lanHostUrl)}" />
          ` : ''}
          <div class="form-row">
            <input id="codeInput" class="input input-code" type="text" maxlength="6" placeholder="CODE" value="${escapeAttr(state.joinCode)}" />
            <button id="joinBtn" class="btn btn-sky" style="flex:1;">→ ${t('join_room')}</button>
          </div>
          <div style="border-top:1px solid var(--border);padding-top:8px;">
            <div style="font-size:11.5px;color:var(--muted);margin-bottom:6px;">🔵 Direct Bluetooth Classic Fallback (2P Android):</div>
            <div class="bot-level-row" style="margin-bottom:6px;">
              <button type="button" class="bot-pill ${state.selectedTransport === 'bluetooth' && state.p2pRole === 'host' ? 'active' : ''}" data-bt-quick="host">Host BT</button>
              <button type="button" class="bot-pill ${state.selectedTransport === 'bluetooth' && state.p2pRole === 'client' ? 'active' : ''}" data-bt-quick="client">Join BT</button>
            </div>
            ${state.selectedTransport === 'bluetooth' && state.p2pRole === 'client' ? `
              <input id="btAddrInput" class="input" style="width:100%;margin-bottom:6px;" placeholder="Host Bluetooth MAC (e.g. AA:BB:CC:DD:EE:FF)" value="${escapeAttr(state.btAddress)}" />
            ` : ''}
          </div>
        </div>
      </details>
    </section>
  `;

  mainView.querySelector('#copyLanBtn')?.addEventListener('click', () => copyText(lanUrl, 'LAN URL copied!'));
  mainView.querySelector('#discardSaveBtn')?.addEventListener('click', () => {
    clearSavedOfflineMatch();
    playClick();
    render();
  });
  mainView.querySelector('#resumeSaveBtn')?.addEventListener('click', async () => {
    const saved = loadSavedOfflineMatch();
    if (!saved?.room) return;
    try {
      const t = await ensureTransport('local_passplay');
      await t.send({ type: 'LOCAL_RESTORE_ROOM', room: saved.room });
      playClick();
      showToast('Match resumed!', 'ok');
    } catch (err) {
      showToast(err.message, 'error');
    }
  });
  mainView.querySelector('#playVsBotBtn')?.addEventListener('click', () => startRoom({ vsBot: true }));
  mainView.querySelector('#openPassPlayBtn')?.addEventListener('click', async () => {
    const prev = state.selectedTransport;
    state.selectedTransport = 'local_passplay';
    await startRoom({ vsBot: false });
    state.selectedTransport = prev === 'local_passplay' ? 'wifi_lan' : prev;
  });
  mainView.querySelectorAll('[data-bt-quick]').forEach((b) => {
    b.addEventListener('click', () => {
      state.selectedTransport = 'bluetooth';
      state.p2pRole = b.dataset.btQuick;
      render();
    });
  });
  mainView.querySelector('#openRetroBtn')?.addEventListener('click', async () => {
    playClick();
    state.retroMode = 'arcade';
    state.retroScan = await fetchRetroRoms();
    render();
  });
  mainView.querySelector('#openTournBtn')?.addEventListener('click', () => {
    playClick();
    state.retroMode = 'tournament';
    render();
  });
  mainView.querySelector('#openGauntletBtn')?.addEventListener('click', () => {
    playClick();
    state.retroMode = 'gauntlet';
    render();
  });
  mainView.querySelector('#openRadarBtn')?.addEventListener('click', () => openRadarScreen(state.selectedTransport === 'nearby' ? 'nearby' : 'wifi_lan'));
  mainView.querySelector('#secRadarBtn')?.addEventListener('click', () => openRadarScreen(state.selectedTransport === 'nearby' ? 'nearby' : 'wifi_lan'));
  mainView.querySelector('#openPuzzleBtn')?.addEventListener('click', () => {
    playClick();
    state.puzzleSolved = false;
    state.retroMode = 'puzzle';
    render();
  });
  mainView.querySelector('#createBtn')?.addEventListener('click', () => startRoom({ vsBot: false }));
  mainView.querySelector('#joinBtn')?.addEventListener('click', handleJoinRoom);
  mainView.querySelector('#codeInput')?.addEventListener('input', (e) => { state.joinCode = e.target.value.toUpperCase(); });
  mainView.querySelector('#btAddrInput')?.addEventListener('input', (e) => { state.btAddress = e.target.value; });
  mainView.querySelector('#lanHostInput')?.addEventListener('input', (e) => {
    state.lanHostUrl = e.target.value.trim();
    if (state.lanHostUrl) localStorage.setItem('cg_lan_host_url', state.lanHostUrl);
    else localStorage.removeItem('cg_lan_host_url');
  });

  mainView.querySelectorAll('[data-how]').forEach((el) => {
    el.addEventListener('click', (e) => {
      e.stopPropagation();
      playClick();
      openTutorialModal(el.dataset.how);
    });
  });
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
  const isRetroLobby = room.gameId === 'retro_ppsspp';
  const game = isRetroLobby
    ? { id: 'retro_ppsspp', name: 'Retro / PPSSPP', icon: '🕹', minPlayers: 1, maxPlayers: 4 }
    : getGame(room.gameId);
  const eng = isRetroLobby
    ? { label: 'External PPSSPP / Ad-Hoc' }
    : detectEngineProfile(room.gameId);
  const isHost = room.hostId === state.myId;
  const isLocal = room.transport === 'local_passplay';
  const playableGames = getPlayableGames();
  const lanEntries = getLobbyLanEntries();
  const activeLan = lanEntries.find((e) => e.ip === state.selectedLanIp) || lanEntries[0];
  const baseUrl = activeLan?.url || location.origin;
  const hostIp = activeLan?.ip || location.hostname || '127.0.0.1';
  const shareUrl = `${baseUrl}/?room=${room.code}`;
  const canStart = !isRetroLobby && isHost && room.players.length >= game.minPlayers;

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
        <div class="qr-lobby-row">
          <div>${renderQrSvg(shareUrl, 132)}</div>
          <div style="flex:1;min-width:170px;">
            <div style="font-weight:800;margin-bottom:4px;">📷 Scan QR to Join Instantly!</div>
            <div style="color:var(--muted);font-size:12px;margin-bottom:6px;">Open Camera on another Android or iPhone on the same Wi-Fi/Hotspot:</div>
            <div class="lan-url" style="margin-bottom:8px;">${shareUrl}</div>
            ${lanEntries.length > 1 ? `
              <div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:8px;">
                ${lanEntries.map((entry) => {
                  const meta = formatLanMeta(entry);
                  const active = entry.ip === hostIp;
                  return `<button type="button" class="btn btn-sm ${active ? 'btn-primary' : 'btn-ghost'}" data-select-lan-ip="${escapeAttr(entry.ip)}">${meta.badge} · ${escapeHtml(entry.ip)}</button>`;
                }).join('')}
              </div>
            ` : ''}
            <button id="copyInviteBtn" class="btn btn-sm btn-primary">Copy Invite Link</button>
          </div>
        </div>
      ` : ''}
    </section>

    <section class="card">
      <div class="section-title">
        <span>Players (${room.players.length}/${game.maxPlayers})</span>
        <span class="badge badge-muted">Min ${game.minPlayers}</span>
      </div>
      ${room.players.length > game.maxPlayers ? `
        <div class="lan-banner" style="margin-top:0;margin-bottom:10px;border:1px solid var(--accent-border);">
          <div style="font-size:12px;">
            👀 <strong>${room.players.length - game.maxPlayers} extra player(s)</strong> will watch as <strong>Spectator</strong> for ${game.name} (max ${game.maxPlayers}P).
          </div>
        </div>
      ` : ''}
      <div class="players-list">
        ${room.players.map((p, idx) => {
          const isSpectator = !isLocal && idx >= game.maxPlayers;
          return `
          <div class="player-chip" style="${isSpectator ? 'opacity:0.72;' : ''}">
            <div class="player-info">
              ${p.avatarDataUrl || p.avatarEmoji ? renderAvatarHtml(p, 26) : `<span class="color-dot" style="background:${p.color};"></span>`}
              <span class="player-name">${escapeHtml(p.name)}${p.isBot ? ' 🤖' : p.id === state.myId ? ' (You)' : ''}</span>
            </div>
            <div style="display:flex;gap:5px;align-items:center;">
              ${isSpectator ? '<span class="badge badge-sky">👀 Spectator</span>' : p.isBot ? `
                <select class="btn btn-sm btn-ghost" data-bot-select="${p.id}" style="padding:4px 6px;">
                  ${BOT_LEVELS.map((l) => `<option value="${l.id}" ${p.botLevel === l.id ? 'selected' : ''}>${l.label}</option>`).join('')}
                </select>
              ` : p.isHost ? '<span class="badge badge-bridge">Host</span>' : '<span class="badge badge-live">Ready</span>'}
              ${isLocal && room.players.length > 2 ? `<button class="btn btn-sm btn-ghost" data-remove="${p.id}" title="Remove">✕</button>` : ''}
            </div>
          </div>
        `;
        }).join('')}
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
        <button class="btn btn-sm ${isRetroLobby ? 'btn-primary' : 'btn-ghost'}" data-switch="retro_ppsspp" ${isHost ? '' : 'disabled'}>
          🕹 Retro / PPSSPP
        </button>
      </div>
    </section>

    ${isRetroLobby ? `
      <section class="card" style="border-color:var(--accent-border);">
        <div class="section-title">
          <span>🕹 PPSSPP Ad-Hoc Multiplayer Matchmaker</span>
          <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
            <span class="badge badge-sky">WLAN Co-op</span>
            <button type="button" id="refreshAdHocIpsBtn" class="btn btn-sm btn-ghost">↻ Refresh IPs</button>
          </div>
        </div>

        <div style="font-size:12px;color:var(--muted);margin-bottom:8px;">
          Host PRO Ad-Hoc Server IP — piliin at i-copy ang tamang IP kung saan naka-connect ang pangalawang device:
        </div>
        <div style="display:flex;flex-direction:column;gap:8px;margin-bottom:10px;">
          ${lanEntries.map((entry) => {
            const meta = formatLanMeta(entry);
            return `
              <div class="lan-banner" style="margin:0;align-items:center;gap:10px;">
                <div style="min-width:0;flex:1;">
                  <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;margin-bottom:2px;">
                    <span class="badge ${entry.kind === 'hotspot' ? 'badge-live' : 'badge-sky'}">${meta.badge}</span>
                    <span style="color:var(--muted);font-size:11.5px;">${escapeHtml(meta.hint)} (${escapeHtml(entry.iface)})</span>
                  </div>
                  <span class="lan-url" style="font-size:17px;">${escapeHtml(entry.ip)}</span>
                </div>
                <div style="display:flex;gap:6px;flex-wrap:wrap;">
                  <button type="button" class="btn btn-sm btn-ghost" data-copy-adhoc-ip="${escapeAttr(entry.ip)}">📋 Copy IP</button>
                  <button type="button" class="btn btn-sm btn-primary" data-set-open-ppsspp="${escapeAttr(entry.ip)}">⚡ Set &amp; Open PPSSPP</button>
                </div>
              </div>
            `;
          }).join('')}
        </div>

        <div style="font-size:12.5px;color:#cbd5e1;line-height:1.55;margin-bottom:10px;background:var(--bg-soft);padding:10px 12px;border-radius:12px;">
          <strong>Paano magkita sa Metal Slug / PSP:</strong><br/>
          1. Parehong device → <strong>PPSSPP → Settings → Networking → Enable WLAN</strong>.<br/>
          2. Host lang → i-ON ang <strong>Enable built-in PRO Ad hoc server</strong>.<br/>
          3. Parehong device → i-paste ang <strong>Hotspot IP</strong> (kung naka-Hotspot) o <strong>Wi-Fi IP</strong> (kung same Wi-Fi) sa <strong>PRO Ad hoc server IP address</strong>.<br/>
          4. Siguraduhing magkaiba ang MAC address (<strong>Change MAC address</strong> sa isang device).<br/>
          5. I-launch ang parehong exact ISO/region sa ibaba → piliin ang <strong>Multiplayer / Ad-Hoc</strong> sa loob ng laro!
        </div>

        ${room.retroTitle ? `
          <div class="badge badge-live" style="margin-bottom:8px;">Host Selected: ${escapeHtml(room.retroTitle)}</div>
        ` : ''}

        <div id="lobbyPpssppStatus" style="margin-bottom:10px;"></div>
        <div id="lobbyRetroList" style="font-size:12.5px;color:var(--muted);">Loading detected ROMs/ISOs…</div>
      </section>
    ` : ''}

    ${!isRetroLobby && isHost && ['snake_ladder', 'crazy8s', 'bingo', 'chess', 'hangman'].includes(room.gameId) ? `
      <section class="card">
        <div class="section-title"><span>⚙ Quick House Rules (${game.name})</span></div>
        <div class="form-row" style="flex-wrap:wrap;">
          ${room.gameId === 'snake_ladder' ? `
            <button type="button" class="btn btn-sm ${getSettings().snlBounce !== false ? 'btn-primary' : 'btn-ghost'}" data-qr="snlBounce">Exact-100 Bounce: ${getSettings().snlBounce !== false ? 'ON' : 'OFF'}</button>
            <button type="button" class="btn btn-sm ${getSettings().snlBonusSix !== false ? 'btn-primary' : 'btn-ghost'}" data-qr="snlBonusSix">Bonus on 6: ${getSettings().snlBonusSix !== false ? 'ON' : 'OFF'}</button>
          ` : room.gameId === 'crazy8s' ? `
            <button type="button" class="btn btn-sm ${getSettings().c8StackPlusTwo ? 'btn-primary' : 'btn-ghost'}" data-qr="c8StackPlusTwo">Stack +2 Cards: ${getSettings().c8StackPlusTwo ? 'ON' : 'OFF'}</button>
          ` : room.gameId === 'bingo' ? `
            ${[['line', 'Line'], ['four_corners', '4 Corners'], ['x_pattern', 'X-Pattern'], ['blackout', 'Blackout']].map(([id, lbl]) => `
              <button type="button" class="btn btn-sm ${(getSettings().bingoPattern || 'line') === id ? 'btn-primary' : 'btn-ghost'}" data-qr-bpat="${id}">${lbl}</button>
            `).join('')}
          ` : room.gameId === 'chess' ? `
            ${[[0, 'Clock: Off'], [1, '1 min'], [3, '3 min'], [5, '5 min']].map(([m, lbl]) => `
              <button type="button" class="btn btn-sm ${(getSettings().chessBlitzMin || 0) === m ? 'btn-primary' : 'btn-ghost'}" data-qr-blitz="${m}">${lbl}</button>
            `).join('')}
          ` : room.gameId === 'hangman' ? `
            ${['All', 'Pagkain', 'Lugar', 'Hayop', 'Laro', 'Kultura'].map((cat) => `
              <button type="button" class="btn btn-sm ${(getSettings().hangmanCategory || 'All') === cat ? 'btn-primary' : 'btn-ghost'}" data-qr-hcat="${cat}">${cat}</button>
            `).join('')}
          ` : ''}
        </div>
      </section>
    ` : ''}

    ${renderChatDrawerHtml()}

    <div class="form-row" style="margin-top:10px;">
      <button id="leaveBtn" class="btn btn-ghost">← Leave Room</button>
      ${isRetroLobby ? '' : `
        <button id="startBtn" class="btn btn-primary" style="flex:1;" ${canStart ? '' : 'disabled'}>
          ${!isHost
            ? 'Waiting for Host to start…'
            : room.players.length < game.minPlayers
            ? `Waiting for ${game.minPlayers - room.players.length} more player(s)…`
            : `▶ Start ${game.name}`}
        </button>
      `}
    </div>
  `;

  bindChatDrawer();
  mainView.querySelector('#copyInviteBtn')?.addEventListener('click', () => copyText(shareUrl, 'Invite link copied!'));
  mainView.querySelector('#leaveBtn')?.addEventListener('click', handleLeaveRoom);
  mainView.querySelector('#startBtn')?.addEventListener('click', () => state.transport.send({ type: MSG.START_GAME, options: getHouseOptions() }));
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
  mainView.querySelectorAll('[data-select-lan-ip]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.selectedLanIp = btn.dataset.selectLanIp;
      playClick();
      renderLobby();
    });
  });
  mainView.querySelectorAll('[data-switch]').forEach((btn) => {
    btn.addEventListener('click', () => {
      if (btn.dataset.switch === 'retro_ppsspp') fetchLanInfo(true);
      state.transport.send({ type: MSG.SELECT_GAME, gameId: btn.dataset.switch });
    });
  });
  mainView.querySelectorAll('[data-qr]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const k = btn.dataset.qr;
      const cur = getSettings()[k];
      updateSettings({ [k]: k === 'c8StackPlusTwo' ? !cur : cur === false });
      playClick();
      renderLobby();
    });
  });
  mainView.querySelectorAll('[data-qr-bpat]').forEach((btn) => {
    btn.addEventListener('click', () => { updateSettings({ bingoPattern: btn.dataset.qrBpat }); playClick(); renderLobby(); });
  });
  mainView.querySelectorAll('[data-qr-blitz]').forEach((btn) => {
    btn.addEventListener('click', () => { updateSettings({ chessBlitzMin: Number(btn.dataset.qrBlitz) }); playClick(); renderLobby(); });
  });
  mainView.querySelectorAll('[data-qr-hcat]').forEach((btn) => {
    btn.addEventListener('click', () => { updateSettings({ hangmanCategory: btn.dataset.qrHcat }); playClick(); renderLobby(); });
  });

  if (isRetroLobby) {
    mainView.querySelector('#refreshAdHocIpsBtn')?.addEventListener('click', () => {
      playClick();
      fetchLanInfo(true).then(() => showToast('Network IPs refreshed!', 'ok'));
    });
    mainView.querySelectorAll('[data-copy-adhoc-ip]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const ip = btn.dataset.copyAdhocIp;
        copyText(ip, `Ad-Hoc IP copied: ${ip}`);
      });
    });
    mainView.querySelectorAll('[data-set-open-ppsspp]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const ip = btn.dataset.setOpenPpsspp;
        playClick();
        copyText(ip, `IP copied: ${ip}`);
        const native = typeof window !== 'undefined' ? window.Capacitor?.Plugins?.LocalTransport : null;
        if (native?.openPpsspp) {
          try {
            const res = await native.openPpsspp({ hostIp: ip, isHost, autoConfigure: true });
            if (res.ok && res.configured) {
              showToast(`✅ PPSSPP auto-configured (${ip}) & opening!`, 'ok');
            } else if (res.ok) {
              showToast(`📋 IP copied (${ip})! Paste in PPSSPP → Settings → Networking.`, 'ok');
            } else {
              showToast(res.message || 'Install PPSSPP first.', 'error');
            }
          } catch (err) {
            showToast(err.message || 'Could not open PPSSPP.', 'error');
          }
          return;
        }
        try {
          const res = await fetch('/api/retro/open-ppsspp', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ hostIp: ip, isHost, autoConfigure: true }),
          });
          const data = await res.json();
          if (data.ok && data.configured) {
            showToast(`✅ PPSSPP auto-configured (${ip}) & launched!`, 'ok');
          } else if (data.ok) {
            showToast(`📋 IP copied (${ip})! Paste in PPSSPP → Settings → Networking.`, 'ok');
          } else {
            showToast(data.message || 'PPSSPP not installed yet.', 'error');
          }
        } catch (err) {
          showToast(err.message || 'Could not open PPSSPP.', 'error');
        }
      });
    });
    const ppssppMount = mainView.querySelector('#lobbyPpssppStatus');
    const nativeCap = typeof window !== 'undefined' ? window.Capacitor?.Plugins?.LocalTransport : null;
    const statusPromise = nativeCap?.getPpssppStatus
      ? nativeCap.getPpssppStatus().catch(() => null)
      : fetch('/api/retro/ppsspp-status').then((r) => (r.ok ? r.json() : null)).catch(() => null);
    statusPromise
      .then((st) => {
        if (!ppssppMount || state.room?.gameId !== 'retro_ppsspp') return;
        const ok = Boolean(st?.installed);
        const iniOk = Boolean(st?.iniFound);
        ppssppMount.innerHTML = `
          <div class="lb-row" style="border:1px solid ${ok ? 'rgba(16,185,129,0.45)' : 'var(--accent-border)'};flex-wrap:wrap;gap:6px;">
            <span>
              <strong>Companion App:</strong> PPSSPP
              ${ok ? '<span class="badge badge-live">✅ Installed</span>' : '<span class="badge badge-bridge">Install Required</span>'}
              ${iniOk ? '<span class="badge badge-sky">⚡ Auto-Config Ready</span>' : '<span class="badge badge-muted">📋 1-Tap Copy Helper</span>'}
            </span>
            <div style="display:flex;gap:6px;flex-wrap:wrap;">
              <a href="https://play.google.com/store/apps/details?id=org.ppsspp.ppsspp" target="_blank" rel="noopener" class="btn btn-sm btn-primary">Android</a>
              <a href="https://www.ppsspp.org/download/" target="_blank" rel="noopener" class="btn btn-sm btn-sky">PC / iOS</a>
            </div>
          </div>
          ${ok && !iniOk ? `
            <div style="font-size:11.5px;color:var(--muted);margin-top:6px;">
              💡 Tip: Para automatic pati sa Android, ilagay ang PPSSPP Memory Stick sa <code>/sdcard/PSP/</code>. Kung default folder, gamitin lang ang <strong>⚡ Set &amp; Open PPSSPP</strong> (auto-copy IP, 1 paste na lang!).
            </div>
          ` : ''}
        `;
      })
      .catch(() => {
        if (!ppssppMount) return;
        ppssppMount.innerHTML = `
          <div class="lb-row">
            <span><strong>Companion App:</strong> PPSSPP</span>
            <div style="display:flex;gap:6px;">
              <a href="https://play.google.com/store/apps/details?id=org.ppsspp.ppsspp" target="_blank" rel="noopener" class="btn btn-sm btn-primary">Android</a>
              <a href="https://www.ppsspp.org/download/" target="_blank" rel="noopener" class="btn btn-sm btn-sky">PC / iOS</a>
            </div>
          </div>
        `;
      });
    const listMount = mainView.querySelector('#lobbyRetroList');
    fetchRetroRoms().then((scan) => {
      if (!listMount || state.room?.gameId !== 'retro_ppsspp') return;
      state.retroScan = scan;
      const roms = scan.roms || [];
      if (roms.length === 0) {
        listMount.innerHTML = 'No ROMs/ISOs detected yet in <code>Desktop\\retro games</code> (PC) or <code>Downloads/retro games</code> (Android).';
        return;
      }
      listMount.innerHTML = `
        <div class="games-grid">
          ${roms.map((r) => `
            <div class="game-card" style="cursor:default;padding:10px;">
              <div class="game-top">
                <div class="game-name" style="font-size:13.5px;">${escapeHtml(r.title)}</div>
                <span class="badge" style="background:${r.badgeColor};color:#fff;">${r.system}</span>
              </div>
              <div class="game-hint">${escapeHtml(r.fileName)} · ${r.sizeLabel}</div>
              <div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:4px;">
                ${isHost ? `<button type="button" class="btn btn-sm btn-ghost" data-lobby-select="${escapeAttr(r.fileName)}" data-lobby-title="${escapeAttr(r.title)}">Pin for Lobby</button>` : ''}
                ${r.unsupportedInBrowser ? `<button type="button" class="btn btn-sm btn-primary" data-lobby-ppsspp="${escapeAttr(r.fileName)}">▶ Launch in PPSSPP</button>` : ''}
              </div>
            </div>
          `).join('')}
        </div>
      `;
      listMount.querySelectorAll('[data-lobby-select]').forEach((b) => {
        b.addEventListener('click', () => {
          state.transport.send({ type: 'RETRO_SELECT_ROM', fileName: b.dataset.lobbySelect, title: b.dataset.lobbyTitle });
        });
      });
      listMount.querySelectorAll('[data-lobby-ppsspp]').forEach((b) => {
        b.addEventListener('click', async () => {
          const fn = b.dataset.lobbyPpsspp;
          const native = typeof window !== 'undefined' ? window.Capacitor?.Plugins?.LocalTransport : null;
          if (native?.launchInPPSSPP) {
            try {
              const res = await native.launchInPPSSPP({ fileName: fn, hostIp, isHost });
              const cfgNote = res.configured ? ' (auto-configured!)' : '';
              showToast(res.ok ? `Launched ${fn}${cfgNote}!` : res.message || 'Install PPSSPP first.', res.ok ? 'ok' : 'error');
            } catch (err) { showToast(err.message, 'error'); }
            return;
          }
          try {
            const res = await fetch('/api/retro/launch-ppsspp', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ fileName: fn, hostIp, isHost }),
            });
            const data = await res.json();
            const cfgNote = data.configured ? ' (auto-configured!)' : '';
            showToast(data.ok ? `✅ Launched ${fn} in PPSSPP${cfgNote}!` : data.message || data.error || 'Could not launch.', data.ok ? 'ok' : 'error');
          } catch (err) { showToast(err.message, 'error'); }
        });
      });
    });
  }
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
        <span id="turnTimerPill" class="badge badge-bridge hidden">⏱ 0s</span>
        ${room.gameId === 'chess' && (getSettings().chessBlitzMin || 0) > 0 ? `
          <div class="blitz-clocks">
            <span class="blitz-clock" id="blitzW">⚪ ${formatClock((getSettings().chessBlitzMin || 0) * 60)}</span>
            <span class="blitz-clock" id="blitzB">⚫ ${formatClock((getSettings().chessBlitzMin || 0) * 60)}</span>
          </div>
        ` : ''}
      </div>
      <div style="display:flex;gap:8px;flex-wrap:wrap;">
        <button id="gameHowBtn" class="btn btn-sm btn-sky">${t('how_to_play')}</button>
        ${room.gameState?.status === 'finished' ? `<button id="shareWinBtn" class="btn btn-sm btn-primary">📸 Share Win!</button>` : ''}
        ${isLocal && (room.gameId === 'chess' || room.gameId === 'dama') ? `<button id="undoMoveBtn" class="btn btn-sm btn-ghost">↩ Undo</button>` : ''}
        ${!isLocal && room.players.findIndex((p) => p.id === state.myId) >= game.maxPlayers ? `<button id="cheerBtn" class="btn btn-sm btn-primary">📣 Cheer!</button>` : ''}
        ${isHost ? `<button id="rematchBtn" class="btn btn-sm btn-primary">↻ ${t('rematch')}</button>` : ''}
        ${isHost ? `<button id="lobbyBtn" class="btn btn-sm btn-ghost">${t('lobby')}</button>` : ''}
        <button id="exitGameBtn" class="btn btn-sm btn-ghost">${t('leave')}</button>
      </div>
    </div>
    <div id="gameBoardMount"></div>
    <div class="reaction-bar">
      ${QUICK_REACTIONS.map((rx) => `<button type="button" class="reaction-btn" data-react="${escapeAttr(rx)}">${rx}</button>`).join('')}
    </div>
    ${renderChatDrawerHtml()}
  `;

  bindChatDrawer();

  mainView.querySelector('#gameHowBtn')?.addEventListener('click', () => {
    playClick();
    openTutorialModal(room.gameId);
  });
  mainView.querySelector('#shareWinBtn')?.addEventListener('click', async () => {
    const winP = room.gameState?.players?.find((pl) => pl.id === room.gameState?.winnerId);
    const oppP = room.gameState?.players?.find((pl) => pl.id !== room.gameState?.winnerId);
    await shareOrDownloadVictoryCard({
      playerName: winP?.name || state.profile.name || 'Champion',
      gameName: game.name,
      gameIcon: game.icon,
      opponentName: oppP?.name || '',
      themeColor: THEME_META[document.documentElement.getAttribute('data-theme') || 'gold']?.metaColor || '#f59e0b',
    });
    showToast('Victory card ready! 📸', 'ok');
  });
  mainView.querySelector('#undoMoveBtn')?.addEventListener('click', () => {
    playClick();
    state.transport.send({ type: 'LOCAL_UNDO' });
  });
  mainView.querySelector('#cheerBtn')?.addEventListener('click', () => {
    const active = room.gameState?.players?.[0]?.name || '';
    state.transport.send({ type: 'SPECTATOR_CHEER', targetName: active });
  });

  mainView.querySelectorAll('[data-react]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.transport.send({ type: MSG.REACTION, text: btn.dataset.react });
    });
  });

  mainView.querySelector('#rematchBtn')?.addEventListener('click', () => {
    resetAllGameUi();
    state.recordedMatchKey = null;
    lastTurnTimerKey = '';
    lastBlitzKey = '';
    stopBlitzTimer();
    state.transport.send({ type: MSG.REMATCH, options: getHouseOptions() });
  });
  mainView.querySelector('#lobbyBtn')?.addEventListener('click', () => {
    resetAllGameUi();
    stopTurnTimer();
    stopBlitzTimer();
    state.transport.send({ type: MSG.RETURN_LOBBY });
  });
  mainView.querySelector('#exitGameBtn')?.addEventListener('click', () => {
    stopTurnTimer();
    stopBlitzTimer();
    handleLeaveRoom();
  });

  const mount = mainView.querySelector('#gameBoardMount');
  const ctx = {
    gameState: room.gameState,
    myId: state.myId,
    isLocalMode: isLocal,
    onAction: (action) => {
      if (action?.type === 'ROLL_DICE') playDice();
      else if (action?.type === 'PLAY') playCard();
      else if (action?.type === 'MOVE' || action?.type === 'MOVE_TOKEN' || action?.type === 'PLACE' || action?.type === 'DROP' || action?.type === 'SOW' || action?.type === 'FLIP') playMove();
      else if (action?.type === 'PASS' || action?.type === 'DRAW') playClick();
      else playCapture();
      state.transport.send({ type: MSG.GAME_ACTION, action });
    },
  };

  if (room.gameId === 'snake_ladder') renderSnakeLadder(mount, ctx);
  else if (room.gameId === 'ludo') renderLudo(mount, ctx);
  else if (room.gameId === 'chess') renderChess(mount, ctx);
  else if (room.gameId === 'dama') renderDama(mount, ctx);
  else if (room.gameId === 'sungka') renderSungka(mount, ctx);
  else if (room.gameId === 'connect4') renderConnect4(mount, ctx);
  else if (room.gameId === 'pusoy_dos') renderPusoyDos(mount, ctx);
  else if (room.gameId === 'crazy8s') renderCrazy8s(mount, ctx);
  else if (room.gameId === 'tictactoe') renderTicTacToe(mount, ctx);
  else if (room.gameId === 'bingo') renderBingo(mount, ctx);
  else if (room.gameId === 'battleship') renderBattleship(mount, ctx);
  else if (room.gameId === 'hangman') renderHangman(mount, ctx);
  else if (room.gameId === 'memory') renderMemory(mount, ctx);
  else if (room.gameId === 'lucky9') renderLucky9(mount, ctx);
  else if (room.gameId === 'trivia') renderTrivia(mount, ctx);
  else if (room.gameId === 'emoji_quiz') renderEmojiQuiz(mount, ctx);
  else if (room.gameId === 'dots_boxes') renderDotsBoxes(mount, ctx);
  else if (room.gameId === 'sos') renderSos(mount, ctx);
  else if (room.gameId === 'reversi') renderReversi(mount, ctx);
  else if (room.gameId === 'pinoy_henyo') renderPinoyHenyo(mount, ctx);
  else if (room.gameId === 'color_game') renderColorGame(mount, ctx);
  else if (room.gameId === 'reaction_duel') renderReactionDuel(mount, ctx);
  else if (room.gameId === 'tongits') renderTongits(mount, ctx);

  // Chess Blitz Clocks (1m / 3m / 5m)
  const blitzMin = getSettings().chessBlitzMin || 0;
  if (room.gameId === 'chess' && blitzMin > 0 && room.gameState?.status === 'playing') {
    const matchKey = `${room.code}:${blitzMin}:${(room.gameState.moveCount === 0 && room.gameState.turn === 'w') ? 'new' : 'cur'}`;
    if (!lastBlitzKey || (room.gameState.moveCount === 0 && lastBlitzKey !== matchKey)) {
      lastBlitzKey = matchKey;
      blitzSecs = { w: blitzMin * 60, b: blitzMin * 60 };
    }
    const paintClocks = () => {
      const ew = document.getElementById('blitzW');
      const eb = document.getElementById('blitzB');
      const turn = state.room?.gameState?.turn;
      if (ew) {
        ew.textContent = `⚪ ${formatClock(blitzSecs.w)}`;
        ew.classList.toggle('active', turn === 'w');
      }
      if (eb) {
        eb.textContent = `⚫ ${formatClock(blitzSecs.b)}`;
        eb.classList.toggle('active', turn === 'b');
      }
    };
    paintClocks();
    stopBlitzTimer();
    blitzTimerHandle = setInterval(() => {
      if (state.room?.gameId !== 'chess' || state.room?.gameState?.status !== 'playing') {
        stopBlitzTimer();
        return;
      }
      const turn = state.room.gameState.turn === 'b' ? 'b' : 'w';
      blitzSecs[turn] = Math.max(0, blitzSecs[turn] - 1);
      paintClocks();
      if (blitzSecs[turn] === 0) {
        stopBlitzTimer();
        playError();
        showToast(`⏱ Flag fell! ${turn === 'w' ? 'White' : 'Black'} ran out of time!`, 'error');
      }
    }, 1000);
  } else {
    stopBlitzTimer();
  }

  // Optional Turn Timer countdown pill
  const timerSec = getSettings().turnTimerSec || 0;
  const pill = mainView.querySelector('#turnTimerPill');
  const gs = room.gameState;
  const turnKey = `${room.code}:${gs.moveSeq ?? ''}:${gs.rollSeq ?? ''}:${gs.moveCount ?? ''}:${gs.turnIndex ?? gs.currentTurnIndex ?? gs.turn ?? ''}`;
  if (timerSec > 0 && gs.status === 'playing' && pill) {
    pill.classList.remove('hidden');
    if (turnKey !== lastTurnTimerKey) {
      lastTurnTimerKey = turnKey;
      turnSecondsLeft = timerSec;
      stopTurnTimer();
      turnTimerHandle = setInterval(() => {
        turnSecondsLeft = Math.max(0, turnSecondsLeft - 1);
        const livePill = document.getElementById('turnTimerPill');
        if (livePill) livePill.textContent = `⏱ ${turnSecondsLeft}s`;
        if (turnSecondsLeft === 0) {
          stopTurnTimer();
          playError();
          showToast('⏱ Time\'s up! Make your move!', 'error');
        }
      }, 1000);
    }
    pill.textContent = `⏱ ${turnSecondsLeft}s`;
  } else {
    stopTurnTimer();
  }
}

/* ==================== BARKADA TOURNAMENT ==================== */
function renderTournamentView() {
  const tr = state.tournament;
  if (!tr) {
    const size = state.tournSetupSize === 8 ? 8 : 4;
    const defaults = [state.profile.name || 'Player 1', 'Player 2', 'Player 3', 'Player 4', 'Player 5', 'Player 6', 'Player 7', 'Player 8'];
    mainView.innerHTML = `
      <section class="card">
        <div class="section-title">
          <span>🏆 Barkada Cup — Tournament Bracket</span>
          <button type="button" id="tournBackHub" class="btn btn-sm btn-ghost">← Back to Hub</button>
        </div>
        <p style="margin:0 0 10px;font-size:12.5px;color:var(--muted);">
          Set up a 4- or 8-player knockout bracket for Chess, Dama, Sungka, Connect 4, or Tic-Tac-Toe! Tap winners each round to crown the Champion 🏆.
        </p>
        <div class="section-title" style="margin-bottom:6px;">Game</div>
        <div class="form-row" style="margin-bottom:10px;">
          ${TOURNAMENT_GAMES.map((id) => {
            const g = getGame(id);
            return `<button type="button" class="btn btn-sm ${state.tournSetupGame === id ? 'btn-primary' : 'btn-ghost'}" data-tgame="${id}">${g.icon} ${g.name}</button>`;
          }).join('')}
        </div>
        <div class="section-title" style="margin-bottom:6px;">Bracket Size</div>
        <div class="bot-level-row" style="margin-bottom:10px;">
          <button type="button" class="bot-pill ${size === 4 ? 'active' : ''}" data-tsize="4">4 Players (Semis → Finals)</button>
          <button type="button" class="bot-pill ${size === 8 ? 'active' : ''}" data-tsize="8">8 Players (Quarters → Finals)</button>
        </div>
        <div class="section-title" style="margin-bottom:6px;">Players</div>
        <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(160px,1fr));gap:8px;margin-bottom:12px;">
          ${Array.from({ length: size }, (_, i) => `
            <input class="input" data-tpname="${i}" maxlength="18" value="${escapeAttr(defaults[i])}" placeholder="Player ${i + 1}" style="padding:8px 10px;font-size:13px;" />
          `).join('')}
        </div>
        <button type="button" id="tournCreateBtn" class="btn btn-primary" style="width:100%;">🏆 Start ${size}-Player Barkada Cup</button>
      </section>
    `;
    mainView.querySelector('#tournBackHub')?.addEventListener('click', () => { state.retroMode = null; render(); });
    mainView.querySelectorAll('[data-tgame]').forEach((b) => b.addEventListener('click', () => { state.tournSetupGame = b.dataset.tgame; render(); }));
    mainView.querySelectorAll('[data-tsize]').forEach((b) => b.addEventListener('click', () => { state.tournSetupSize = Number(b.dataset.tsize); render(); }));
    mainView.querySelector('#tournCreateBtn')?.addEventListener('click', () => {
      const names = [...mainView.querySelectorAll('[data-tpname]')].map((el) => el.value.trim());
      state.tournament = createTournament(state.tournSetupGame, names, state.tournSetupSize);
      playClick();
      render();
    });
    return;
  }

  const g = getGame(tr.gameId);
  mainView.innerHTML = `
    <section class="card">
      <div class="section-title">
        <span>🏆 Barkada Cup: ${g?.icon || ''} ${g?.name || tr.gameId} (${tr.size}P)</span>
        <div style="display:flex;gap:6px;">
          <button type="button" id="tournResetBtn" class="btn btn-sm btn-ghost">New Bracket</button>
          <button type="button" id="tournBackHub" class="btn btn-sm btn-ghost">← Hub</button>
        </div>
      </div>
      ${tr.champion ? `
        <div class="turn-banner win" style="margin-bottom:12px;">
          <div style="font-size:17px;">👑 CHAMPION: <strong>${escapeHtml(tr.champion)}</strong> 🏆</div>
          <span class="badge badge-live">${g?.name || tr.gameId}</span>
        </div>
      ` : '<div style="font-size:12px;color:var(--muted);margin-bottom:10px;">Click the winner of each match to advance them to the next round!</div>'}
      <div class="tourn-rounds">
        ${tr.rounds.map((rd, rIdx) => `
          <div>
            <div class="tourn-round-title">${rd.name}</div>
            ${rd.matches.map((m, mIdx) => {
              const ready = Boolean(m.p1 && m.p2);
              return `
                <div class="tourn-match">
                  <button type="button" class="tourn-slot ${m.winner && m.winner === m.p1 ? 'winner' : ''}" data-tw="${rIdx}:${mIdx}:1" ${!ready ? 'disabled' : ''}>
                    <span>${escapeHtml(m.p1 || 'TBD')}</span>
                    ${m.winner && m.winner === m.p1 ? '<span>🏆</span>' : ''}
                  </button>
                  <button type="button" class="tourn-slot ${m.winner && m.winner === m.p2 ? 'winner' : ''}" data-tw="${rIdx}:${mIdx}:2" ${!ready ? 'disabled' : ''}>
                    <span>${escapeHtml(m.p2 || 'TBD')}</span>
                    ${m.winner && m.winner === m.p2 ? '<span>🏆</span>' : ''}
                  </button>
                </div>
              `;
            }).join('')}
          </div>
        `).join('')}
      </div>
    </section>
  `;

  mainView.querySelector('#tournBackHub')?.addEventListener('click', () => { state.retroMode = null; render(); });
  mainView.querySelector('#tournResetBtn')?.addEventListener('click', () => { state.tournament = null; render(); });
  mainView.querySelectorAll('[data-tw]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const [rIdx, mIdx, side] = btn.dataset.tw.split(':').map(Number);
      const match = state.tournament.rounds[rIdx]?.matches?.[mIdx];
      const winner = side === 1 ? match?.p1 : match?.p2;
      if (!winner) return;
      state.tournament = advanceWinner(state.tournament, rIdx, mIdx, winner);
      if (state.room && state.transport && state.room.transport === 'wifi_lan' && state.room.hostId === state.myId) {
        state.transport.send({ type: 'TOURN_SYNC', tournament: state.tournament });
      }
      if (state.tournament.champion) {
        playWin();
        launchConfetti();
        showToast(`🏆 ${state.tournament.champion} wins the Barkada Cup!`, 'ok');
      } else {
        playClick();
      }
      render();
    });
  });
}

/* ==================== BARKADA GAUNTLET (PARTY PLAYLIST) ==================== */
function renderGauntletView() {
  const gt = state.gauntlet;
  if (!gt) {
    mainView.innerHTML = `
      <section class="card">
        <div class="section-title">
          <span>🔥 Barkada Gauntlet (Party Playlist)</span>
          <button type="button" id="gtBackHub" class="btn btn-sm btn-ghost">← Hub</button>
        </div>
        <p style="margin:0 0 10px;font-size:12.5px;color:var(--muted);">
          Sunod-sunod na 3 o 5 random games! +10 pts bawat panalo — pinakamataas ang total points sa dulo ang Overall Champion!
        </p>
        <div class="bot-level-row" style="margin-bottom:10px;">
          <button type="button" class="bot-pill ${state.gauntletLen === 3 ? 'active' : ''}" data-glen="3">3-Game Blitz</button>
          <button type="button" class="bot-pill ${state.gauntletLen === 5 ? 'active' : ''}" data-glen="5">5-Game Marathon</button>
        </div>
        <input id="gtNames" class="input" style="width:100%;margin-bottom:12px;" value="${escapeAttr(`${state.profile.name || 'Player 1'}, Player 2, Player 3`)}" placeholder="Comma-separated names (e.g. RDL, Juan, Maria)" />
        <button type="button" id="gtStartBtn" class="btn btn-primary" style="width:100%;">🔥 Generate ${state.gauntletLen}-Game Playlist</button>
      </section>
    `;
    mainView.querySelector('#gtBackHub')?.addEventListener('click', () => { state.retroMode = null; render(); });
    mainView.querySelectorAll('[data-glen]').forEach((b) => b.addEventListener('click', () => { state.gauntletLen = Number(b.dataset.glen); render(); }));
    mainView.querySelector('#gtStartBtn')?.addEventListener('click', () => {
      const names = mainView.querySelector('#gtNames').value.split(',').map((s) => s.trim()).filter(Boolean);
      state.gauntlet = createGauntlet(state.gauntletLen, names);
      playClick();
      render();
    });
    return;
  }

  const curGameId = gt.playlist[gt.currentRound];
  const curGame = curGameId ? getGame(curGameId) : null;
  mainView.innerHTML = `
    <section class="card">
      <div class="section-title">
        <span>🔥 Gauntlet Scoreboard (${gt.currentRound}/${gt.length})</span>
        <div style="display:flex;gap:6px;">
          <button type="button" id="gtReset" class="btn btn-sm btn-ghost">New</button>
          <button type="button" id="gtBackHub" class="btn btn-sm btn-ghost">← Hub</button>
        </div>
      </div>
      ${gt.champion ? `
        <div class="turn-banner win" style="margin-bottom:12px;">
          <div>👑 GAUNTLET CHAMPION: <strong>${escapeHtml(gt.champion)}</strong> 🏆</div>
        </div>
      ` : ''}
      <div style="display:flex;flex-direction:column;gap:6px;margin-bottom:14px;">
        ${gt.players.slice().sort((a, b) => b.points - a.points).map((p, i) => `
          <div class="lb-row"><span><strong>#${i + 1}</strong> ${escapeHtml(p.name)}</span><span class="badge badge-live">${p.points} pts (${p.wins}W)</span></div>
        `).join('')}
      </div>
      <div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:12px;">
        ${gt.playlist.map((id, i) => {
          const g = getGame(id);
          return `<span class="badge ${i === gt.currentRound ? 'badge-bridge' : i < gt.currentRound ? 'badge-live' : 'badge-muted'}">${i + 1}. ${g?.icon || ''} ${g?.name || id}</span>`;
        }).join('')}
      </div>
      ${curGame ? `
        <div class="card" style="background:var(--bg-soft);">
          <div style="font-weight:800;margin-bottom:8px;">Round ${gt.currentRound + 1}: ${curGame.icon} ${curGame.name}</div>
          <div class="form-row" style="margin-bottom:8px;">
            <button type="button" id="gtLaunchGame" class="btn btn-sky btn-sm" style="flex:1;">▶ Launch ${curGame.name}</button>
          </div>
          <div style="font-size:12px;color:var(--muted);margin-bottom:6px;">Tap winner to advance to next round:</div>
          <div class="form-row" style="flex-wrap:wrap;">
            ${gt.players.map((p) => `<button type="button" class="btn btn-sm btn-primary" data-gt-win="${escapeAttr(p.name)}">🏆 ${escapeHtml(p.name)}</button>`).join('')}
          </div>
        </div>
      ` : ''}
    </section>
  `;
  mainView.querySelector('#gtBackHub')?.addEventListener('click', () => { state.retroMode = null; render(); });
  mainView.querySelector('#gtReset')?.addEventListener('click', () => { state.gauntlet = null; render(); });
  mainView.querySelector('#gtLaunchGame')?.addEventListener('click', () => {
    state.selectedGameId = curGameId;
    state.retroMode = null;
    startRoom({ vsBot: true });
  });
  mainView.querySelectorAll('[data-gt-win]').forEach((b) => {
    b.addEventListener('click', () => {
      state.gauntlet = recordGauntletWinner(state.gauntlet, b.dataset.gtWin);
      if (state.gauntlet.champion) { playWin(); launchConfetti(); }
      else playClick();
      render();
    });
  });
}

/* ==================== DAILY CHESS PUZZLE ==================== */
function renderPuzzleView() {
  const pz = getDailyPuzzle();
  const GLYPHS = { wk: '♔', wq: '♕', wr: '♖', wb: '♗', wn: '♘', wp: '♙', bk: '♚', bq: '♛', br: '♜', bb: '♝', bn: '♞', bp: '♟' };
  const files = 'abcdefgh';
  mainView.innerHTML = `
    <section class="card">
      <div class="section-title">
        <span>🧩 Daily Chess Puzzle — ${pz.title}</span>
        <button type="button" id="pzBackHub" class="btn btn-sm btn-ghost">← Hub</button>
      </div>
      <div style="font-size:13px;color:var(--muted);margin-bottom:10px;">White to move — find <strong>Mate in 1</strong>! Tap your piece, then the winning square.</div>
      ${state.puzzleSolved ? `<div class="turn-banner win" style="margin-bottom:10px;"><div>🎉 SOLVED! ${pz.solution.from} → ${pz.solution.to}# (+25 🪙!)</div></div>` : ''}
      <div style="max-width:340px;margin:0 auto 12px;display:grid;grid-template-columns:repeat(8,1fr);border:2px solid var(--accent-border);border-radius:8px;overflow:hidden;">
        ${Array.from({ length: 8 }, (_, r) =>
          Array.from({ length: 8 }, (_, c) => {
            const sq = `${files[c]}${8 - r}`;
            const piece = pz.board[r][c];
            const isLight = (r + c) % 2 === 0;
            return `<button type="button" class="chess-sq ${isLight ? 'light' : 'dark'} ${state.puzzlePick === sq ? 'selected' : ''}" data-pzsq="${sq}" style="aspect-ratio:1/1;border:none;font-size:24px;cursor:pointer;display:flex;align-items:center;justify-content:center;padding:0;">${piece ? `<span class="chess-piece ${piece[0] === 'w' ? 'white' : 'black'}">${GLYPHS[piece]}</span>` : ''}</button>`;
          }).join('')
        ).join('')}
      </div>
      <button type="button" id="pzHintBtn" class="btn btn-sm btn-sky" style="width:100%;">💡 Show Hint</button>
    </section>
  `;
  mainView.querySelector('#pzBackHub')?.addEventListener('click', () => { state.retroMode = null; render(); });
  mainView.querySelector('#pzHintBtn')?.addEventListener('click', () => showToast(pz.hint, 'ok'));
  mainView.querySelectorAll('[data-pzsq]').forEach((btn) => {
    btn.addEventListener('click', () => {
      if (state.puzzleSolved) return;
      const sq = btn.dataset.pzsq;
      if (!state.puzzlePick) {
        state.puzzlePick = sq;
        renderPuzzleView();
      } else {
        if (state.puzzlePick === pz.solution.from && sq === pz.solution.to) {
          state.puzzleSolved = true;
          state.profile.coins = (state.profile.coins || 0) + 25;
          saveProfile(state.profile);
          playWin();
          launchConfetti();
          showToast('🏆 Mate in 1! +25 Coins!', 'ok');
        } else {
          playError();
          showToast('Not mate — try again!', 'error');
        }
        state.puzzlePick = null;
        renderPuzzleView();
      }
    });
  });
}

/* ==================== SHAREit-STYLE RADAR SCANNER ==================== */
async function stopRadarScanning() {
  const native = window.Capacitor?.Plugins?.LocalTransport;
  if (!native) return;
  try { await native.stopUdpDiscovery?.(); } catch {}
}

async function startRadarScanning() {
  const native = window.Capacitor?.Plugins?.LocalTransport;
  state.radarPeers = [];
  if (!native) return;

  if (!state.radarListenerAttached && native.addListener) {
    state.radarListenerAttached = true;
    native.addListener('radar_peer', (peer) => {
      if (!peer || !peer.id) return;
      const idx = state.radarPeers.findIndex((p) => p.id === peer.id);
      if (idx >= 0) state.radarPeers[idx] = { ...state.radarPeers[idx], ...peer };
      else state.radarPeers.push(peer);
      if (state.retroMode === 'radar') render();
    });
  }

  try {
    state.radarRadioStatus = await native.getRadioStatus?.();
  } catch {}

  if (state.radarMode === 'wifi_lan') {
    try { await native.startUdpDiscovery?.(); } catch {}
  } else {
    try {
      await native.startNearby?.({
        serviceId: 'com.rdl.crazygames',
        role: 'client',
        nickname: state.profile.name || 'Player',
      });
    } catch (err) {
      showToast(err.message || 'Turn ON Bluetooth, Wi-Fi & GPS for Nearby Radar!', 'error');
    }
  }
  if (state.retroMode === 'radar') render();
}

function openRadarScreen(mode = 'wifi_lan') {
  playClick();
  state.radarMode = mode;
  state.retroMode = 'radar';
  state.radarPeers = [];
  render();
  startRadarScanning();
}

function render() {
  updateHeaderUi();
  if (state.retroMode === 'radar') {
    renderRadarView(mainView, {
      profile: state.profile,
      peers: state.radarPeers,
      radioStatus: state.radarRadioStatus,
      radarMode: state.radarMode,
      scanning: true,
      onModeChange: async (m) => {
        await stopRadarScanning();
        state.radarMode = m;
        await startRadarScanning();
        render();
      },
      onRescan: () => startRadarScanning(),
      onOpenSettings: (which) => {
        window.Capacitor?.Plugins?.LocalTransport?.openRadioSettings?.({ which }).catch(() => {});
      },
      onDemoScan: () => {
        state.radarPeers = [
          { id: 'demo1', name: 'bea', gameName: 'Snake & Ladder', avatarEmoji: '🦄', mode: 'demo' },
          { id: 'demo2', name: 'Juan', gameName: 'Tong-its', avatarEmoji: '🔥', mode: 'demo' },
          { id: 'demo3', name: 'Maria', gameName: 'Pinoy Bingo', avatarEmoji: '😎', mode: 'demo' },
        ];
        showToast('Demo peers appeared on Radar! Tap an avatar!', 'ok');
        render();
      },
      onJoinPeer: async (peer) => {
        if (peer.mode === 'demo') {
          showToast(`Demo join: ${peer.name} (${peer.gameName}) — works live on Android APK!`, 'ok');
          return;
        }
        await stopRadarScanning();
        state.retroMode = null;
        if (peer.mode === 'wifi_lan' && peer.url) {
          state.selectedTransport = 'wifi_lan';
          state.lanHostUrl = peer.url;
          localStorage.setItem('cg_lan_host_url', peer.url);
          state.joinCode = peer.roomCode || 'LAN1';
          await handleJoinRoom();
        } else if (peer.mode === 'nearby' && peer.id) {
          const native = window.Capacitor?.Plugins?.LocalTransport;
          try {
            state.selectedTransport = 'nearby';
            state.p2pRole = 'client';
            await ensureTransport('nearby', { role: 'client', nickname: state.profile.name || 'Guest' });
            await native?.connectNearbyEndpoint?.({ endpointId: peer.id, nickname: state.profile.name || 'Guest' });
            showToast(`Connecting to ${peer.name}…`, 'ok');
          } catch (err) {
            showToast(err.message || 'Could not connect.', 'error');
          }
        }
      },
      onBack: async () => {
        await stopRadarScanning();
        state.retroMode = null;
        render();
      },
    });
    return;
  }
  if (state.retroMode === 'tournament') {
    renderTournamentView();
    return;
  }
  if (state.retroMode === 'gauntlet') {
    renderGauntletView();
    return;
  }
  if (state.retroMode === 'puzzle') {
    renderPuzzleView();
    return;
  }
  if (state.retroMode === 'arcade') {
    renderRetroArcade(mainView, {
      scanData: state.retroScan,
      onRescan: async () => {
        state.retroScan = await fetchRetroRoms();
        render();
        showToast(`Scanned! ${state.retroScan.roms.length} ROM(s) found.`, 'ok');
      },
      onBack: () => {
        state.retroMode = null;
        render();
      },
    });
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
    playClick();
    showToast(`Theme: ${THEME_META[pick].label}`, 'ok');
  });
});

settingsBtn.addEventListener('click', () => {
  playClick();
  state.settingsPage = 'menu';
  state.settingsOpen = true;
  renderSettingsModal();
});

headerHud?.addEventListener('click', () => {
  playClick();
  state.settingsPage = 'account';
  state.settingsOpen = true;
  renderSettingsModal();
});

headerSearch?.addEventListener('input', (e) => {
  state.searchQuery = e.target.value;
  if (!state.room) renderHome();
});

brandHome.addEventListener('click', () => {
  if (state.room && confirm('Leave the current room and return to Hub?')) {
    handleLeaveRoom();
  }
});

// Boot
applyTheme(localStorage.getItem('cg_theme') || 'gold');
applySkins();
applyBackground(state.profile);
if (getSettings().musicEnabled) startMusic();
renderOnboardingModal();
render();
fetchLanInfo();
setTimeout(async () => {
  const info = await checkForUpdates();
  if (info?.updateAvailable) {
    state.updateInfo = info;
    showToast(`🚀 Crazy Games v${info.latestVersion} is out! Check Settings → About.`, 'ok');
  }
}, 3500);
