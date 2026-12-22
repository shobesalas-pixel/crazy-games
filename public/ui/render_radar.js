/**
 * Crazy Games — SHAREit-Style Radar Scanner UI.
 * Shows your avatar in the center, rotating theme-colored radar beam, live Wi-Fi / BT / GPS chips,
 * and floating friend room bubbles you can tap to JOIN instantly!
 */

import { renderAvatarHtml } from '../shared/profile.js';
import { playClick } from '../shared/audio.js';

const SPOT_COORDS = [
  [24, 24],
  [76, 28],
  [78, 72],
  [22, 74],
  [50, 16],
  [52, 82],
];

export function renderRadarView(container, {
  profile,
  peers = [],
  radioStatus = null,
  radarMode = 'wifi_lan',
  scanning = true,
  onModeChange,
  onJoinPeer,
  onRescan,
  onOpenSettings,
  onDemoScan,
  onBack,
}) {
  const isNative = typeof window !== 'undefined' && Boolean(window.Capacitor?.isNativePlatform?.());
  const chip = (label, icon, ok, key) => `
    <button type="button" class="radar-chip ${ok ? 'on' : 'off'}" data-radio="${key}" title="Tap to open ${label} Settings">
      ${icon} ${label}: <strong>${ok ? 'ON' : 'OFF'}</strong>
    </button>
  `;

  container.innerHTML = `
    <section class="card">
      <div class="section-title">
        <span>📡 Radar Scanner (Tap a Friend to Join!)</span>
        <button type="button" id="radarBackBtn" class="btn btn-sm btn-ghost">← Hub</button>
      </div>

      <div class="bot-level-row" style="margin-bottom:10px;">
        <button type="button" class="bot-pill ${radarMode === 'wifi_lan' ? 'active' : ''}" data-rmode="wifi_lan">📶 Wi-Fi / Hotspot</button>
        <button type="button" class="bot-pill ${radarMode === 'nearby' ? 'active' : ''}" data-rmode="nearby">📡 Nearby P2P</button>
      </div>

      ${radioStatus ? `
        <div class="radar-chips">
          ${chip('Wi-Fi', '📶', radioStatus.wifi, 'wifi')}
          ${radarMode === 'nearby' ? chip('BT', '🔵', radioStatus.bluetooth, 'bluetooth') : ''}
          ${radarMode === 'nearby' ? chip('GPS', '📍', radioStatus.location, 'location') : ''}
        </div>
      ` : ''}

      <div class="radar-stage">
        <div class="radar-ring r1"></div>
        <div class="radar-ring r2"></div>
        <div class="radar-ring r3"></div>
        <div class="radar-sweep ${scanning ? 'spinning' : ''}"></div>

        <div class="radar-center">
          ${renderAvatarHtml(profile, 54)}
          <div class="radar-center-lbl">${profile?.name || 'You'}</div>
        </div>

        ${peers.slice(0, 6).map((peer, idx) => {
          const [lx, ty] = SPOT_COORDS[idx % SPOT_COORDS.length];
          return `
            <button type="button" class="radar-peer anim-bounce-in" data-rpeer="${idx}" style="left:${lx}%;top:${ty}%;">
              <span class="radar-peer-av">${peer.avatarEmoji || '👑'}</span>
              <span class="radar-peer-name">${peer.name || 'Host'}</span>
              <span class="radar-peer-game">${peer.gameName || (peer.mode === 'nearby' ? 'Nearby Host' : 'Room')}</span>
            </button>
          `;
        }).join('')}
      </div>

      <div style="text-align:center;font-size:12.5px;color:var(--muted);margin:10px 0;">
        ${peers.length > 0
          ? `Found <strong>${peers.length}</strong> host(s) nearby — tap an avatar to join instantly!`
          : radarMode === 'wifi_lan'
          ? 'Scanning same Wi-Fi / Hotspot for Crazy Games Host rooms…'
          : 'Scanning Nearby P2P hosts (turn ON Bluetooth + Wi-Fi + GPS)…'}
      </div>

      <div class="form-row">
        <button type="button" id="radarRescanBtn" class="btn btn-primary" style="flex:1;">↻ Rescan Radar</button>
        ${!isNative ? `<button type="button" id="radarDemoBtn" class="btn btn-sky">👀 Preview Demo</button>` : ''}
      </div>
    </section>
  `;

  container.querySelector('#radarBackBtn')?.addEventListener('click', () => { playClick(); onBack?.(); });
  container.querySelector('#radarRescanBtn')?.addEventListener('click', () => { playClick(); onRescan?.(); });
  container.querySelector('#radarDemoBtn')?.addEventListener('click', () => { playClick(); onDemoScan?.(); });
  container.querySelectorAll('[data-rmode]').forEach((b) => {
    b.addEventListener('click', () => { playClick(); onModeChange?.(b.dataset.rmode); });
  });
  container.querySelectorAll('[data-radio]').forEach((b) => {
    b.addEventListener('click', () => { playClick(); onOpenSettings?.(b.dataset.radio); });
  });
  container.querySelectorAll('[data-rpeer]').forEach((b) => {
    b.addEventListener('click', () => {
      playClick();
      const peer = peers[Number(b.dataset.rpeer)];
      if (peer) onJoinPeer?.(peer);
    });
  });
}
