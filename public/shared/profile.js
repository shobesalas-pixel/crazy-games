/**
 * Crazy Games — Player Profile, Stats, Avatar & Custom Background Manager.
 * Persists cleanly in localStorage with automatic canvas compression for uploaded images.
 */

const STORAGE_KEY = 'cg_profile_v1';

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
    stats: {
      played: 0,
      wins: 0,
      streak: 0,
      bestStreak: 0,
      byGame: {},
    },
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

export function recordMatchResult(profile, gameId, didWin) {
  const next = structuredClone(profile);
  next.stats.played += 1;
  if (didWin) {
    next.stats.wins += 1;
    next.stats.streak += 1;
    if (next.stats.streak > next.stats.bestStreak) {
      next.stats.bestStreak = next.stats.streak;
    }
  } else {
    next.stats.streak = 0;
  }
  const g = next.stats.byGame[gameId] || { played: 0, wins: 0 };
  g.played += 1;
  if (didWin) g.wins += 1;
  next.stats.byGame[gameId] = g;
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
