/**
 * Legal Bring-Your-Own-ROM folder auto-scanner for Crazy Games Retro Arcade.
 * Scans Desktop\retro games on Windows/PC (and creates the folder + instructions if missing).
 * NEVER downloads or bundles copyrighted ROMs.
 */

import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';

const EXT_MAP = {
  '.nes': { system: 'NES', core: 'nes', badge: '#ef4444' },
  '.sfc': { system: 'SNES', core: 'snes', badge: '#a855f7' },
  '.smc': { system: 'SNES', core: 'snes', badge: '#a855f7' },
  '.gb': { system: 'Game Boy', core: 'gb', badge: '#22c55e' },
  '.gbc': { system: 'Game Boy Color', core: 'gbc', badge: '#10b981' },
  '.gba': { system: 'GBA', core: 'gba', badge: '#6366f1' },
  '.md': { system: 'Genesis', core: 'segaMD', badge: '#3b82f6' },
  '.gen': { system: 'Genesis', core: 'segaMD', badge: '#3b82f6' },
  '.sms': { system: 'Master System', core: 'segaMS', badge: '#06b6d4' },
  '.gg': { system: 'Game Gear', core: 'segaGG', badge: '#0ea5e9' },
  '.iso': { system: 'Disc Image (PSP/PS1/PS2)', core: 'disc', badge: '#64748b' },
  '.cso': { system: 'PSP Disc (CSO)', core: 'disc', badge: '#64748b' },
  '.pbp': { system: 'PS1/PSP Image', core: 'disc', badge: '#64748b' },
  '.zip': { system: 'Arcade / NeoGeo', core: 'fbneo', badge: '#f59e0b' },
};

export function getDesktopRetroDir() {
  return path.join(os.homedir(), 'Desktop', 'retro games');
}

export function detectConsole(fileName) {
  const lower = fileName.toLowerCase();
  if (lower === 'readme.md' || lower === 'changelog.md' || lower === 'license.md' || lower === 'contributing.md') {
    return null;
  }
  const ext = path.extname(lower);
  return EXT_MAP[ext] || null;
}

function prettyTitle(fileName) {
  return path
    .basename(fileName, path.extname(fileName))
    .replace(/[_\-]+/g, ' ')
    .replace(/\s*\([^)]*\)\s*/g, ' ')
    .replace(/\s*\[[^\]]*\]\s*/g, ' ')
    .trim();
}

export function ensureRetroDir(dir = getDesktopRetroDir()) {
  try {
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
      fs.writeFileSync(
        path.join(dir, 'PUT_YOUR_ROMS_HERE.txt'),
        [
          'Crazy Games — Retro Arcade Folder (Bring Your Own Legal ROMs)',
          '=============================================================',
          'Drop your legally owned / homebrew / public-domain ROM files here!',
          '',
          'Supported extensions (auto-detected):',
          '  .iso/.cso/.pbp  -> PSP / Console Disc (launches in PPSSPP)',
          '  .nes            -> NES',
          '  .sfc / .smc     -> SNES',
          '  .gb / .gbc/.gba -> Game Boy / GBA',
          '  .md / .gen      -> Sega Genesis',
          '  .sms / .gg      -> Master System / Game Gear',
          '  .zip            -> Arcade / Neo Geo (FBNeo)',
          '',
          'On Android APK, place your files inside: Downloads/retro games',
          '',
        ].join('\r\n'),
        'utf8'
      );
    }
    return true;
  } catch {
    return false;
  }
}

export function findDesktopPPSSPP() {
  const retroDir = getDesktopRetroDir();
  const candidates = [
    path.join(retroDir, 'PPSSPPWindows64.exe'),
    path.join(retroDir, 'PPSSPPWindows.exe'),
    path.join(retroDir, 'ppsspp', 'PPSSPPWindows64.exe'),
    path.join(retroDir, 'ppsspp', 'PPSSPPWindows.exe'),
    path.join('C:', 'Program Files', 'PPSSPP', 'PPSSPPWindows64.exe'),
    path.join('C:', 'Program Files (x86)', 'PPSSPP', 'PPSSPPWindows.exe'),
    path.join(os.homedir(), 'Desktop', 'PPSSPPWindows64.exe'),
    path.join(os.homedir(), 'AppData', 'Local', 'PPSSPP', 'PPSSPPWindows64.exe'),
  ];
  for (const p of candidates) {
    try {
      if (fs.existsSync(p)) return p;
    } catch {}
  }
  // Also check any subfolder directly inside Desktop\retro games (e.g. ppsspp_win)
  try {
    for (const entry of fs.readdirSync(retroDir, { withFileTypes: true })) {
      if (!entry.isDirectory()) continue;
      for (const exeName of ['PPSSPPWindows64.exe', 'PPSSPPWindows.exe']) {
        const sub = path.join(retroDir, entry.name, exeName);
        if (fs.existsSync(sub)) return sub;
      }
    }
  } catch {}
  return null;
}

export function findDesktopPpssppIni() {
  const exe = findDesktopPPSSPP();
  const retroDir = getDesktopRetroDir();
  const candidates = [];
  if (exe) {
    const exeDir = path.dirname(exe);
    candidates.push(path.join(exeDir, 'memstick', 'PSP', 'SYSTEM', 'ppsspp.ini'));
    candidates.push(path.join(exeDir, 'PSP', 'SYSTEM', 'ppsspp.ini'));
  }
  candidates.push(path.join(os.homedir(), 'Documents', 'PPSSPP', 'PSP', 'SYSTEM', 'ppsspp.ini'));
  if (process.env.APPDATA) {
    candidates.push(path.join(process.env.APPDATA, 'PPSSPP', 'PSP', 'SYSTEM', 'ppsspp.ini'));
  }
  candidates.push(path.join(retroDir, 'PSP', 'SYSTEM', 'ppsspp.ini'));
  for (const p of candidates) {
    try {
      if (fs.existsSync(p)) return p;
    } catch {}
  }
  return null;
}

function randomLocalMac() {
  const b = (n) => n.toString(16).padStart(2, '0');
  const bytes = [0x02];
  for (let i = 0; i < 5; i++) bytes.push(Math.floor(Math.random() * 256));
  return bytes.map(b).join(':');
}

export function patchPpssppIniText(rawText, { hostIp, isHost = false }) {
  const eol = rawText.includes('\r\n') ? '\r\n' : '\n';
  const lines = rawText.split(/\r?\n/);
  const wanted = {
    enablewlan: ['EnableWlan', 'True'],
    enableadhocserver: ['EnableAdhocServer', isHost ? 'True' : 'False'],
    proadhocserver: ['proAdhocServer', String(hostIp || '').trim()],
  };
  const seen = new Set();
  const defaultMacs = new Set(['', '00:00:00:00:00:00', '01:02:03:04:05:06', '9a:b2:c3:d4:e5:f6']);
  let inNetwork = false;
  let networkFound = false;
  let macUpdated = false;
  let insertIdx = -1;

  for (let i = 0; i < lines.length; i++) {
    const trimmed = lines[i].trim();
    if (/^\[.+\]$/.test(trimmed)) {
      if (inNetwork) insertIdx = i;
      inNetwork = trimmed.toLowerCase() === '[network]';
      if (inNetwork) networkFound = true;
      continue;
    }
    if (!inNetwork) continue;
    const eq = lines[i].indexOf('=');
    if (eq < 0) continue;
    const key = lines[i].slice(0, eq).trim().toLowerCase();
    const val = lines[i].slice(eq + 1).trim();
    if (wanted[key]) {
      lines[i] = `${wanted[key][0]} = ${wanted[key][1]}`;
      seen.add(key);
    } else if (key === 'macaddress') {
      macUpdated = true;
      if (defaultMacs.has(val.toLowerCase())) {
        lines[i] = `MacAddress = ${randomLocalMac()}`;
      }
    }
  }

  const missingLines = [];
  for (const [lower, [canon, value]] of Object.entries(wanted)) {
    if (!seen.has(lower)) missingLines.push(`${canon} = ${value}`);
  }
  if (!macUpdated) missingLines.push(`MacAddress = ${randomLocalMac()}`);

  if (!networkFound) {
    if (lines.length > 0 && lines[lines.length - 1].trim() !== '') lines.push('');
    lines.push('[Network]', ...missingLines);
  } else if (missingLines.length > 0) {
    if (insertIdx >= 0) lines.splice(insertIdx, 0, ...missingLines);
    else lines.push(...missingLines);
  }

  return lines.join(eol);
}

export function configureDesktopPpsspp({ hostIp, isHost = false }) {
  const cleanIp = String(hostIp || '').trim();
  if (!cleanIp) return { ok: false, configured: false, reason: 'missing_ip' };
  const iniPath = findDesktopPpssppIni();
  if (!iniPath) return { ok: true, configured: false, reason: 'ini_not_found' };
  try {
    const raw = fs.readFileSync(iniPath, 'utf8');
    const updated = patchPpssppIniText(raw, { hostIp: cleanIp, isHost: Boolean(isHost) });
    fs.writeFileSync(iniPath, updated, 'utf8');
    return { ok: true, configured: true, path: iniPath, hostIp: cleanIp, isHost: Boolean(isHost) };
  } catch (err) {
    return { ok: false, configured: false, error: err.message };
  }
}

export function scanRetroFolder(customDir = null) {
  const dir = customDir || getDesktopRetroDir();
  ensureRetroDir(dir);

  const roms = [];
  try {
    const entries = fs.readdirSync(dir, { withFileTypes: true });
    for (const entry of entries) {
      if (!entry.isFile()) continue;
      const meta = detectConsole(entry.name);
      if (!meta) continue;
      const fullPath = path.join(dir, entry.name);
      let sizeBytes = 0;
      try {
        sizeBytes = fs.statSync(fullPath).size;
      } catch {}
      const isTooLargeForFbneo = path.extname(entry.name).toLowerCase() === '.zip' && sizeBytes > 150 * 1024 * 1024;
      const effectiveSystem = isTooLargeForFbneo ? 'Large Disc Archive (not FBNeo)' : meta.system;
      const effectiveCore = isTooLargeForFbneo ? 'disc' : meta.core;
      const effectiveBadge = isTooLargeForFbneo ? '#64748b' : meta.badge;

      roms.push({
        id: encodeURIComponent(entry.name),
        fileName: entry.name,
        title: prettyTitle(entry.name) || entry.name,
        system: effectiveSystem,
        core: effectiveCore,
        badgeColor: effectiveBadge,
        unsupportedInBrowser: effectiveCore === 'disc',
        sizeBytes,
        sizeLabel:
          sizeBytes >= 1024 * 1024
            ? `${(sizeBytes / (1024 * 1024)).toFixed(1)} MB`
            : `${Math.max(1, Math.round(sizeBytes / 1024))} KB`,
        romUrl: `/api/retro/rom/${encodeURIComponent(entry.name)}`,
      });
    }
  } catch (err) {
    return { dir, androidDir: 'Download/retro games', roms: [], error: err.message };
  }

  roms.sort((a, b) => a.title.localeCompare(b.title));
  return {
    dir,
    androidDir: 'Download/retro games',
    roms,
    supportedExtensions: Object.keys(EXT_MAP),
  };
}
