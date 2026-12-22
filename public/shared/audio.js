/**
 * Crazy Games — Zero-dependency Web Audio SFX, Haptics & Chill Ambient Music Engine.
 * Works 100% offline on Android, iOS, and Desktop browsers.
 */

const SETTINGS_KEY = 'cg_settings_v1';

export const DEFAULT_SETTINGS = {
  masterVolume: 0.8,
  sfxEnabled: true,
  sfxVolume: 0.85,
  musicEnabled: false,
  musicVolume: 0.35,
  hapticsEnabled: true,
  botSpeedMs: 560, // 280=fast, 560=normal, 950=relaxed
  confirmResign: true,
  turnTimerSec: 0, // 0=Off, 15, 30
  boardSkin: 'wood', // 'wood' | 'cyber' | 'obsidian' | 'marble'
  cardBack: 'royal', // 'royal' | 'neon' | 'classic' | 'crimson'
  snlBounce: true,
  snlBonusSix: true,
  c8StackPlusTwo: false,
  chessBlitzMin: 0, // 0=Off, 1, 3, 5
  bingoPattern: 'line', // 'line' | 'four_corners' | 'x_pattern' | 'blackout'
  hangmanCategory: 'All',
  hangmanCustomWord: '',
};

let currentSettings = loadSettings();
let audioCtx = null;
let musicTimer = null;
let musicStep = 0;

export function loadSettings() {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (!raw) return { ...DEFAULT_SETTINGS };
    return { ...DEFAULT_SETTINGS, ...JSON.parse(raw) };
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

export function getSettings() {
  return currentSettings;
}

export function updateSettings(patch) {
  currentSettings = { ...currentSettings, ...patch };
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(currentSettings));
  } catch {}
  if (patch.musicEnabled !== undefined) {
    if (currentSettings.musicEnabled) startMusic();
    else stopMusic();
  }
  return currentSettings;
}

function ensureCtx() {
  if (typeof window === 'undefined') return null;
  if (!audioCtx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    audioCtx = new AC();
  }
  if (audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

function sfxGain() {
  if (!currentSettings.sfxEnabled) return 0;
  return Math.max(0, Math.min(1, currentSettings.masterVolume * currentSettings.sfxVolume));
}

function musicGain() {
  if (!currentSettings.musicEnabled) return 0;
  return Math.max(0, Math.min(1, currentSettings.masterVolume * currentSettings.musicVolume));
}

function tone(freq, duration, type = 'sine', gainScale = 0.25, delay = 0, freqEnd = null) {
  const vol = sfxGain() * gainScale;
  if (vol <= 0.002) return;
  const ctx = ensureCtx();
  if (!ctx) return;

  const now = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, now);
  if (freqEnd) osc.frequency.exponentialRampToValueAtTime(freqEnd, now + duration);

  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.exponentialRampToValueAtTime(vol, now + 0.012);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + duration + 0.02);
}

export function vibrate(ms = 18) {
  if (!currentSettings.hapticsEnabled) return;
  try {
    navigator.vibrate?.(ms);
  } catch {}
}

export function playClick() {
  tone(640, 0.055, 'triangle', 0.14, 0, 420);
  vibrate(10);
}

export function playDice() {
  for (let i = 0; i < 4; i++) {
    tone(260 + i * 95, 0.045, 'square', 0.08, i * 0.045, 180);
  }
  vibrate(22);
}

export function playMove() {
  tone(220, 0.09, 'triangle', 0.24, 0, 140);
  vibrate(16);
}

export function playCapture() {
  tone(340, 0.09, 'sawtooth', 0.16, 0, 520);
  tone(520, 0.12, 'triangle', 0.2, 0.06, 260);
  vibrate(32);
}

export function playCard() {
  tone(900, 0.05, 'triangle', 0.12, 0, 320);
  vibrate(12);
}

export function playWin() {
  const notes = [523.25, 659.25, 783.99, 1046.5];
  notes.forEach((f, i) => tone(f, 0.26, 'triangle', 0.22, i * 0.09));
  vibrate(60);
}

export function playError() {
  tone(175, 0.14, 'sawtooth', 0.12, 0, 130);
  vibrate(40);
}

/* Distinct Per-Game SFX */
export function playHop() {
  tone(420, 0.055, 'sine', 0.15, 0, 620);
  vibrate(8);
}

export function playLadder() {
  [392, 493.88, 587.33, 783.99].forEach((f, i) => tone(f, 0.12, 'triangle', 0.2, i * 0.065));
  vibrate(25);
}

export function playSnake() {
  [520, 410, 300, 190].forEach((f, i) => tone(f, 0.13, 'sawtooth', 0.13, i * 0.075, f * 0.78));
  vibrate(48);
}

export function playBoom() {
  tone(140, 0.24, 'sawtooth', 0.26, 0, 42);
  tone(90, 0.28, 'square', 0.14, 0.04, 34);
  vibrate(55);
}

export function playSplash() {
  tone(480, 0.12, 'sine', 0.14, 0, 180);
  tone(260, 0.16, 'triangle', 0.1, 0.06, 120);
  vibrate(14);
}

export function playCheck() {
  tone(880, 0.1, 'square', 0.12, 0);
  tone(660, 0.14, 'square', 0.12, 0.11);
  vibrate(36);
}

export function playBingoCall() {
  tone(587.33, 0.14, 'sine', 0.2, 0);
  tone(880, 0.2, 'triangle', 0.2, 0.08);
  vibrate(18);
}

export function playFlip() {
  tone(360, 0.07, 'triangle', 0.14, 0, 680);
  vibrate(10);
}

/* Gentle chill lo-fi pentatonic ambient loop */
const MELODY_HZ = [261.63, 329.63, 392.0, 440.0, 523.25, 392.0, 329.63, 293.66];
const BASS_HZ = [130.81, 130.81, 146.83, 146.83, 164.81, 164.81, 110.0, 110.0];

export function startMusic() {
  stopMusic();
  if (!currentSettings.musicEnabled) return;
  const tick = () => {
    const vol = musicGain();
    if (vol <= 0.002) return;
    const ctx = ensureCtx();
    if (!ctx) return;

    const now = ctx.currentTime;
    const mFreq = MELODY_HZ[musicStep % MELODY_HZ.length];
    const bFreq = BASS_HZ[musicStep % BASS_HZ.length];
    musicStep += 1;

    // Soft pluck melody
    const osc = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(mFreq, now);
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(1100, now);
    g.gain.setValueAtTime(0.0001, now);
    g.gain.exponentialRampToValueAtTime(vol * 0.16, now + 0.04);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.72);
    osc.connect(filter);
    filter.connect(g);
    g.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.78);

    // Warm subtle bass on even beats
    if (musicStep % 2 === 1) {
      const b = ctx.createOscillator();
      const bg = ctx.createGain();
      b.type = 'triangle';
      b.frequency.setValueAtTime(bFreq, now);
      bg.gain.setValueAtTime(0.0001, now);
      bg.gain.exponentialRampToValueAtTime(vol * 0.11, now + 0.08);
      bg.gain.exponentialRampToValueAtTime(0.0001, now + 1.4);
      b.connect(bg);
      bg.connect(ctx.destination);
      b.start(now);
      b.stop(now + 1.45);
    }
  };
  tick();
  musicTimer = setInterval(tick, 750);
}

export function stopMusic() {
  if (musicTimer) {
    clearInterval(musicTimer);
    musicTimer = null;
  }
}
