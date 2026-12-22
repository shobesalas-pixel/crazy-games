/**
 * Crazy Games — Retro Arcade (BYO Legal ROMs + PPSSPP Native Launcher + EmulatorJS).
 *
 * Scans:
 * - Windows / PC : Desktop\retro games   (via /api/retro/roms)
 * - Android APK  : Download/retro games  (via LocalTransport.listRetroRoms)
 */

import { playClick } from '../shared/audio.js';

export async function fetchRetroRoms() {
  const native = typeof window !== 'undefined' ? window.Capacitor?.Plugins?.LocalTransport : null;
  if (native?.listRetroRoms) {
    try { return await native.listRetroRoms(); } catch {}
  }
  try {
    const res = await fetch('/api/retro/roms');
    if (res.ok) return await res.json();
  } catch {}
  return { dir: 'Desktop\\retro games', androidDir: 'Download/retro games', roms: [] };
}

export function renderRetroArcade(container, { scanData, onRescan, onBack }) {
  const roms = scanData?.roms || [];
  const dirLabel = scanData?.dir || 'Desktop\\retro games';

  container.innerHTML = `
    <div class="card game-toolbar">
      <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
        <strong style="font-size:17px;">🕹 Retro Arcade (BYO Legal ROMs + PPSSPP)</strong>
        <span class="badge badge-sky">${roms.length} file(s)</span>
      </div>
      <div style="display:flex;gap:8px;flex-wrap:wrap;">
        <button id="retroRescanBtn" class="btn btn-sm btn-primary">↻ Rescan Folder</button>
        <button id="retroBackBtn" class="btn btn-sm btn-ghost">← Back to Hub</button>
      </div>
    </div>

    <div class="card" style="margin-top:12px;">
      <div class="section-title">
        <span>Auto-Detected ROM Folder</span>
        <span class="badge badge-muted">Legal ROMs Only</span>
      </div>
      <div class="lan-banner" style="margin-top:0;margin-bottom:10px;">
        <div style="font-size:12px;">
          <strong>PC Folder:</strong> <code class="lan-url">${dirLabel}</code><br/>
          <strong>Android APK Folder:</strong> <code class="lan-url">Downloads/retro games</code>
        </div>
      </div>

      ${scanData?.needsStoragePermission ? `
        <div class="lan-banner" style="margin-top:0;margin-bottom:10px;border:1px solid var(--accent-border);">
          <div style="font-size:12.5px;">
            <strong>Storage Access Needed (Android 11+):</strong> Grant All Files Access so Crazy Games can scan <code>Downloads/retro games</code> for your ROMs/ISOs.
          </div>
          <button type="button" id="grantStorageBtn" class="btn btn-sm btn-primary">Grant Access</button>
        </div>
      ` : ''}

      ${roms.length === 0 ? `
        <div style="padding:18px;text-align:center;color:var(--muted);font-size:13px;background:var(--bg-soft);border-radius:12px;">
          No ROM files found yet.<br/>
          Drop legally owned / homebrew <code>.nes</code>, <code>.sfc</code>, <code>.gba</code>, <code>.md</code>, <code>.zip</code>, or PSP <code>.iso</code>/<code>.cso</code> files into <strong>Desktop\\retro games</strong>, then click <strong>Rescan Folder</strong>!
        </div>
      ` : `
        <div class="games-grid">
          ${roms.map((r) => `
            <div class="game-card" style="cursor:default;">
              <div class="game-top">
                <div class="game-name">${r.title}</div>
                <span class="badge" style="background:${r.badgeColor};color:#fff;">${r.system}</span>
              </div>
              <div class="game-hint">${r.fileName} · ${r.sizeLabel}</div>
              <button type="button" class="btn btn-sm btn-primary" data-launch-rom="${r.id}">▶ Launch (${r.core})</button>
            </div>
          `).join('')}
        </div>
      `}
      <div id="emuMount" style="margin-top:12px;"></div>
    </div>

    <div class="card" style="margin-top:12px;">
      <div class="section-title">
        <span>Required Companion Apps (For Retro / PSP)</span>
        <span class="badge badge-muted">One-Time Install</span>
      </div>
      <div style="display:flex;flex-direction:column;gap:6px;font-size:12.5px;">
        <div class="lb-row">
          <span><strong>PPSSPP</strong> — Android (Google Play Store)</span>
          <a href="https://play.google.com/store/apps/details?id=org.ppsspp.ppsspp" target="_blank" rel="noopener" class="btn btn-sm btn-primary">Get on Android</a>
        </div>
        <div class="lb-row">
          <span><strong>PPSSPP</strong> — Windows PC / iOS / All Platforms</span>
          <a href="https://www.ppsspp.org/download/" target="_blank" rel="noopener" class="btn btn-sm btn-sky">Download</a>
        </div>
        <div class="lb-row">
          <span><strong>RetroArch</strong> — Optional (Multi-Console Cores)</span>
          <a href="https://www.retroarch.com/?page=platforms" target="_blank" rel="noopener" class="btn btn-sm btn-ghost">Download</a>
        </div>
      </div>
      <div style="font-size:11.5px;color:var(--muted);margin-top:8px;">
        All 19 built-in board, card &amp; party games run directly inside Crazy Games — no companion app required!
      </div>
    </div>
  `;

  container.querySelector('#retroRescanBtn')?.addEventListener('click', () => { playClick(); onRescan(); });
  container.querySelector('#retroBackBtn')?.addEventListener('click', () => { playClick(); onBack(); });
  container.querySelector('#grantStorageBtn')?.addEventListener('click', async () => {
    const native = typeof window !== 'undefined' ? window.Capacitor?.Plugins?.LocalTransport : null;
    if (native?.requestStoragePermission) {
      await native.requestStoragePermission();
    }
  });

  container.querySelectorAll('[data-launch-rom]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const rom = roms.find((r) => r.id === btn.dataset.launchRom);
      if (!rom) return;
      const mount = container.querySelector('#emuMount');
      mount.innerHTML = rom.unsupportedInBrowser
        ? `
          <div class="lan-banner" style="margin-top:0;border:1px solid var(--accent-border);">
            <div style="font-size:12.5px;line-height:1.5;flex:1;">
              <strong>${rom.title}</strong> (${rom.sizeLabel}) looks like a <strong>PSP / Console Disc Image</strong>.<br/>
              <span style="color:var(--muted);">Launch it natively in <strong>PPSSPP</strong> for full 60 FPS Vulkan speed &amp; built-in multiplayer!</span>
            </div>
            <div style="display:flex;gap:8px;flex-wrap:wrap;">
              <button type="button" id="launchPpssppBtn" class="btn btn-sm btn-primary">▶ Launch in PPSSPP</button>
              <a href="https://www.ppsspp.org/download/" target="_blank" rel="noopener" class="btn btn-sm btn-ghost">Get PPSSPP</a>
            </div>
          </div>
          <div id="ppssppStatusMsg" style="font-size:12px;color:var(--muted);margin-top:6px;"></div>
        `
        : `
          <div class="lan-banner" style="margin-top:0;">
            <div style="font-size:12.5px;">
              <strong>${rom.title}</strong> (${rom.system} · core: <code>${rom.core}</code>) is ready to launch!<br/>
              ROM URL: <code class="lan-url">${rom.romUrl}</code><br/>
              <span style="color:var(--muted);">EmulatorJS WebAssembly launcher runs directly when connected to CDN (keeps APK tiny!).</span>
            </div>
            <button type="button" id="loadEmuJsBtn" class="btn btn-sm btn-primary">Load EmulatorJS</button>
          </div>
          <div id="game" style="width:100%;height:400px;margin-top:8px;"></div>
        `;
      mount.querySelector('#launchPpssppBtn')?.addEventListener('click', async () => {
        const msgEl = mount.querySelector('#ppssppStatusMsg');
        const native = typeof window !== 'undefined' ? window.Capacitor?.Plugins?.LocalTransport : null;
        if (native?.launchInPPSSPP) {
          try {
            const res = await native.launchInPPSSPP({ fileName: rom.fileName });
            msgEl.textContent = res.ok ? `Launched ${rom.title} in PPSSPP!` : res.message || 'PPSSPP not installed.';
          } catch (err) { msgEl.textContent = err.message; }
          return;
        }
        try {
          const res = await fetch('/api/retro/launch-ppsspp', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ fileName: rom.fileName }),
          });
          const data = await res.json();
          if (data.ok) msgEl.textContent = `✅ Launched ${rom.title} in PPSSPP!`;
          else if (data.installed === false) {
            msgEl.innerHTML = `PPSSPP is not installed yet. Download from <a href="https://www.ppsspp.org/download/" target="_blank" rel="noopener" style="color:var(--accent-bright);">ppsspp.org/download</a>.`;
          } else msgEl.textContent = data.error || 'Could not launch PPSSPP.';
        } catch (err) { msgEl.textContent = err.message; }
      });
      mount.querySelector('#loadEmuJsBtn')?.addEventListener('click', () => {
        window.EJS_player = '#game';
        window.EJS_core = rom.core;
        window.EJS_gameUrl = rom.romUrl;
        window.EJS_pathtodata = 'https://cdn.emulatorjs.org/stable/data/';
        const script = document.createElement('script');
        script.src = 'https://cdn.emulatorjs.org/stable/data/loader.js';
        document.body.appendChild(script);
      });
    });
  });
}
