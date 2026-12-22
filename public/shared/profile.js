/**
 * Crazy Games — Player Profile, Stats, Avatar & Custom Background Manager.
 * Persists cleanly in localStorage with automatic canvas compression for uploaded images.
 */

const STORAGE_KEY = 'cg_profile_v1';
const SAVED_MATCH_KEY = 'cg_saved_match_v1';

export const RANK_TITLES = [
  { minXp: 0, label: 'Rookie', icon: '🌱' },
  { minXp: 100, label: 'Challenger', icon: '⚡' },
  { minXp: 250, label: 'Strategist', icon: '🧠' },
  { minXp: 500, label: 'Master', icon: '🔥' },
  { minXp: 900, label: 'Legend', icon: '💎' },
  { minXp: 1500, label: 'Crazy King', icon: '👑' },
];

export function getLevelInfo(xp = 0) {
  const level = Math.floor(xp / 100) + 1;
  const intoLevel = xp % 100;
  let rank = RANK_TITLES[0];
  for (const r of RANK_TITLES) if (xp >= r.minXp) rank = r;
  return { level, xp, intoLevel, nextLevelXp: 100, rank };
}

function todayKey() {
  return new Date().toISOString().slice(0, 10);
}

export function ensureDailyMissions(profile) {
  const today = todayKey();
  if (profile.daily?.date === today) return profile.daily;
  profile.daily = {
    date: today,
    played: 0,
    wins: 0,
    gamesSet: [],
  };
  return profile.daily;
}

export function getDailyMissionsList(profile) {
  const d = ensureDailyMissions(structuredClone(profile));
  return [
    { id: 'play_1', icon: '🎮', title: 'Play 1 match today', progress: Math.min(1, d.played), target: 1, reward: '+20 XP' },
    { id: 'win_1', icon: '🏆', title: 'Win 1 match today', progress: Math.min(1, d.wins), target: 1, reward: '+40 XP' },
    { id: 'mix_2', icon: '🧭', title: 'Play 2 different games', progress: Math.min(2, (d.gamesSet || []).length), target: 2, reward: '+30 XP' },
  ];
}

export function saveOfflineMatch(room) {
  try {
    if (!room || room.transport !== 'local_passplay' || room.phase !== 'playing' || room.gameState?.status !== 'playing') {
      return;
    }
    localStorage.setItem(SAVED_MATCH_KEY, JSON.stringify({ room, savedAt: Date.now() }));
  } catch {}
}

export function loadSavedOfflineMatch() {
  try {
    const raw = localStorage.getItem(SAVED_MATCH_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function clearSavedOfflineMatch() {
  try {
    localStorage.removeItem(SAVED_MATCH_KEY);
  } catch {}
}

export const AVATAR_EMOJIS = ['👑', '😎', '🔥', '🎮', '🦁', '🐉', '🐼', '⚡', '🎯', '🚀', '🦄', '🃏'];

export const BG_PRESETS = [
  { id: 'default', label: 'Midnight Lounge', css: 'radial-gradient(circle at top, #172542 0%, #0b1220 55%)' },
  { id: 'royal_gold', label: 'Royal Gold', css: 'radial-gradient(circle at top left, #451a03 0%, #0b1220 60%, #1c1917 100%)' },
  { id: 'cyber_neon', label: 'Cyber Neon', css: 'radial-gradient(circle at top right, #083344 0%, #0f172a 55%, #3b0764 100%)' },
  { id: 'velvet_emerald', label: 'Velvet Felt', css: 'radial-gradient(circle at center, #064e3b 0%, #022c22 70%, #041410 100%)' },
  { id: 'crimson_noir', label: 'Crimson Noir', css: 'radial-gradient(circle at top, #450a0a 0%, #0b1220 62%, #1e1b4b 100%)' },
  { id: 'aurora', label: 'Aurora Dusk', css: 'linear-gradient(145deg, #0f172a 0%, #1e3a8a 50%, #581c87 100%)' },
];

export function defaultProfile() {
  return {
    onboarded: false,
    name: '',
    avatarEmoji: '👑',
    avatarDataUrl: '',
    bgPreset: 'default',
    bgImageDataUrl: '',
    coins: 100, // Starter welcome coins!
    unlockedItems: [],
    equippedFrame: 'frame_gold',
    equippedTitle: 'title_none',
    rivalries: {}, // { opponentName: { wins, losses } }
    stats: {
      played: 0,
      wins: 0,
      streak: 0,
      bestStreak: 0,
      xp: 0,
      byGame: {},
    },
    matchHistory: [],
    daily: null,
  };
}

export function loadProfile() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return defaultProfile();
    const parsed = JSON.parse(raw);
    return {
      ...defaultProfile(),
      ...parsed,
      stats: {
        ...defaultProfile().stats,
        ...(parsed.stats || {}),
      },
    };
  } catch {
    return defaultProfile();
  }
}

export function saveProfile(profile) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(profile));
    return true;
  } catch {
    return false;
  }
}

export function recordMatchResult(profile, gameId, didWin, opponentName = '') {
  const next = structuredClone(profile);
  next.stats.played += 1;
  next.stats.xp = (next.stats.xp || 0) + (didWin ? 40 : 15);
  next.coins = (next.coins || 0) + (didWin ? 30 : 10);
  if (didWin) {
    next.stats.wins += 1;
    next.stats.streak += 1;
    if (next.stats.streak > next.stats.bestStreak) {
      next.stats.bestStreak = next.stats.streak;
    }
  } else {
    next.stats.streak = 0;
  }
  const opp = String(opponentName || '').trim();
  if (opp) {
    next.rivalries = next.rivalries && typeof next.rivalries === 'object' ? next.rivalries : {};
    const rv = next.rivalries[opp] || { wins: 0, losses: 0 };
    if (didWin) rv.wins += 1;
    else rv.losses += 1;
    next.rivalries[opp] = rv;
  }
  const g = next.stats.byGame[gameId] || { played: 0, wins: 0 };
  g.played += 1;
  if (didWin) g.wins += 1;
  next.stats.byGame[gameId] = g;

  // Match history (latest 10)
  next.matchHistory = Array.isArray(next.matchHistory) ? next.matchHistory : [];
  next.matchHistory.unshift({
    gameId,
    didWin,
    at: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
  });
  if (next.matchHistory.length > 10) next.matchHistory.length = 10;

  // Daily missions progress
  const d = ensureDailyMissions(next);
  d.played += 1;
  if (didWin) d.wins += 1;
  if (!d.gamesSet.includes(gameId)) d.gamesSet.push(gameId);

  saveProfile(next);
  return next;
}

export function applyBackground(profile) {
  if (profile?.bgImageDataUrl) {
    document.body.style.backgroundImage = `linear-gradient(rgba(11,18,32,0.72), rgba(11,18,32,0.82)), url("${profile.bgImageDataUrl}")`;
    document.body.style.backgroundSize = 'cover';
    document.body.style.backgroundPosition = 'center';
    document.body.style.backgroundAttachment = 'fixed';
  } else {
    const preset = BG_PRESETS.find((p) => p.id === profile?.bgPreset) || BG_PRESETS[0];
    document.body.style.backgroundImage = preset.css;
    document.body.style.backgroundSize = '';
    document.body.style.backgroundPosition = '';
    document.body.style.backgroundAttachment = 'fixed';
  }
}

/**
 * Resizes and compresses an uploaded image file to a compact DataURL for offline storage.
 */
export function compressImageFile(file, maxDim = 256, quality = 0.78) {
  return new Promise((resolve, reject) => {
    if (!file || !file.type.startsWith('image/')) {
      reject(new Error('Please choose a valid image file.'));
      return;
    }
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Failed to read image file.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Invalid image format.'));
      img.onload = () => {
        const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
        const w = Math.max(1, Math.round(img.width * scale));
        const h = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, w, h);
        resolve(canvas.toDataURL('image/jpeg', quality));
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  });
}

export function renderAvatarHtml(profile, size = 36) {
  if (profile?.avatarDataUrl) {
    return `<img src="${profile.avatarDataUrl}" alt="Avatar" class="avatar-img" style="width:${size}px;height:${size}px;" />`;
  }
  return `<span class="avatar-emoji" style="width:${size}px;height:${size}px;font-size:${Math.round(size * 0.56)}px;">${profile?.avatarEmoji || '👑'}</span>`;
}
