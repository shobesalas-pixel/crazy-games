/**
 * LIVE Transport: Wi-Fi / Hotspot / Local LAN.
 * - Browser / PC Host: connects via WebSocket first, falls back to HTTP send/poll.
 * - Android APK Host (blank Host URL): automatically boots the phone's EmbeddedHttpHostServer
 *   + EmbeddedP2PHost so OTHER Android APKs & iPhones in Safari can join with ZERO PC!
 * - Android APK Client (with Host URL like 192.168.43.1:8088): connects via CORS HTTP JSON!
 */

import { BaseTransport } from './base.js';
import { EmbeddedP2PHost } from './p2p_host.js';
import { MSG } from '../protocol.js';

function normalizeHostUrl(raw) {
  if (!raw) return null;
  let u = String(raw).trim().replace(/\/+$/, '');
  if (!u) return null;
  if (!/^https?:\/\//i.test(u) && !/^wss?:\/\//i.test(u)) {
    u = `http://${u}`;
  }
  return u;
}

export class WifiLanTransport extends BaseTransport {
  constructor(serverUrl = null) {
    super('wifi_lan');
    this.serverUrl = normalizeHostUrl(serverUrl);
    this.ws = null;
    this.mode = null; // 'ws' | 'http' | 'native_host'
    this.embeddedHost = null;
    this.hostInfo = null;
    this._pingTimer = null;
    this._pollTimer = null;
    this._listenersAttached = false;
  }

  _httpBase() {
    if (!this.serverUrl) return '';
    return this.serverUrl.replace(/^ws(s?):\/\//i, 'http$1://');
  }

  resolveUrl() {
    if (this.serverUrl) {
      if (/^wss?:\/\//i.test(this.serverUrl)) return `${this.serverUrl}/ws`;
      const wsBase = this.serverUrl.replace(/^http(s?):\/\//i, 'ws$1://');
      return `${wsBase}/ws`;
    }
    const proto = location.protocol === 'https:' ? 'wss:' : 'ws:';
    return `${proto}//${location.host}/ws`;
  }

  async connect(optionsOrTimeout = 1800) {
    const isObj = optionsOrTimeout && typeof optionsOrTimeout === 'object';
    const timeoutMs = isObj ? 1800 : Number(optionsOrTimeout) || 1800;
    const role = isObj ? optionsOrTimeout.role : 'host';
    const isNative = typeof window !== 'undefined' && Boolean(window.Capacitor?.isNativePlatform?.());
    const nativePlugin = isNative ? window.Capacitor?.Plugins?.LocalTransport : null;

    // 1. Inside Android APK: ALWAYS boot this phone's embedded host when role === 'host' (or no URL)!
    if (isNative && nativePlugin?.startEmbeddedHost && (role === 'host' || !this.serverUrl)) {
      if (role === 'client') {
        throw new Error('Enter the Host Phone URL first (e.g. 192.168.43.1:8088) shown in the Host Lobby!');
      }
      this.serverUrl = null;
      await this._connectNativeHost(nativePlugin);
      this.mode = 'native_host';
      return;
    }

    // 2. If pointing to an external phone embedded host (port 8088) inside APK, go straight to HTTP JSON
    if (this.serverUrl && /:8088\b/.test(this.serverUrl)) {
      await this._connectHttp();
      this.mode = 'http';
      return;
    }

    // 3. Standard WebSocket first, graceful HTTP fallback
    try {
      await this._connectWs(timeoutMs);
      this.mode = 'ws';
      return;
    } catch {
      await this._connectHttp();
      this.mode = 'http';
    }
  }

  async _connectNativeHost(plugin) {
    const res = await plugin.startEmbeddedHost({ port: 8088 });
    const lanUrls = Array.isArray(res.lanUrls) && res.lanUrls.length > 0
      ? res.lanUrls
      : [{ ip: res.ip, url: res.url, iface: 'Hotspot / Wi-Fi', kind: 'wifi' }];
    this.hostInfo = { lanUrls };
    this.clientId = 'host_phone';

    if (!this._listenersAttached) {
      this._listenersAttached = true;
      plugin.addListener('packet', (payload) => {
        if (payload?.mode !== 'wifi_lan_host' || !this.embeddedHost) return;
        try {
          const msg = JSON.parse(payload.data);
          this.embeddedHost.handleIncomingPacket(payload.peerId || 'lan_peer', msg);
        } catch (err) {
          console.error('[native wifi host parse error]', err);
        }
      });
      plugin.addListener('status', (ev) => {
        if (ev?.mode === 'wifi_lan_host' && ev.status === 'peer_disconnected' && this.embeddedHost) {
          this.embeddedHost.handlePeerDisconnected(ev.info);
        }
      });
    }

    this.embeddedHost = new EmbeddedP2PHost(
      (peerId, obj) => {
        plugin.sendPayload({ mode: 'wifi_lan_host', peerId, data: JSON.stringify(obj) });
      },
      (evt) => this.emit(evt)
    );

    this.connected = true;
    this.emit({ type: MSG.WELCOME, clientId: this.clientId, transport: 'wifi_lan' });
    this.emit({ type: 'TRANSPORT_STATUS', status: 'connected', mode: 'native_host', url: res.url });
  }

  _connectWs(timeoutMs) {
    const url = this.resolveUrl();
    return new Promise((resolve, reject) => {
      let settled = false;
      let ws;
      try {
        ws = new WebSocket(url);
      } catch (e) {
        reject(e);
        return;
      }
      this.ws = ws;

      const timer = setTimeout(() => {
        if (!settled) {
          settled = true;
          try { ws.close(); } catch {}
          reject(new Error(`WS timeout at ${url}`));
        }
      }, timeoutMs);

      ws.addEventListener('open', () => {
        if (!settled) {
          settled = true;
          clearTimeout(timer);
          this.connected = true;
          this._startHeartbeat();
          this.emit({ type: 'TRANSPORT_STATUS', status: 'connected', url, mode: 'ws' });
          resolve();
        }
      });

      ws.addEventListener('message', (ev) => {
        try {
          const msg = JSON.parse(ev.data);
          if (msg.type === 'WELCOME' && msg.clientId) this.clientId = msg.clientId;
          this.emit(msg);
        } catch (err) {
          console.error('[wifi_lan parse error]', err);
        }
      });

      ws.addEventListener('close', () => {
        if (this.mode === 'ws') {
          this.connected = false;
          this._stopHeartbeat();
          this.emit({ type: 'TRANSPORT_STATUS', status: 'disconnected' });
        }
      });

      ws.addEventListener('error', () => {
        if (!settled) {
          settled = true;
          clearTimeout(timer);
          try { ws.close(); } catch {}
          reject(new Error(`WS error at ${url}`));
        }
      });
    });
  }

  async _connectHttp() {
    const base = this._httpBase();
    let res;
    try {
      res = await fetch(`${base}/api/lan/connect`, { method: 'POST' });
    } catch {
      throw new Error(
        base
          ? `Cannot reach Host at ${base}. Make sure both phones are on the same Wi-Fi / Hotspot and Host Room is open!`
          : 'No LAN server running here. Tap Host Room inside APK to host on this phone, or use Nearby P2P!'
      );
    }
    const ct = res.headers.get('content-type') || '';
    if (!res.ok || !ct.includes('application/json')) {
      throw new Error(
        base
          ? `Cannot reach Host at ${base}. Make sure both phones are on the same Wi-Fi / Hotspot!`
          : 'No LAN server running here. Leave Host URL blank inside APK to host on this phone, or use Nearby P2P / Bluetooth!'
      );
    }
    const data = await res.json();
    if (!data.clientId) throw new Error('Missing clientId from LAN host.');
    this.clientId = data.clientId;
    this.connected = true;
    this.emit({ type: 'WELCOME', clientId: data.clientId, transport: 'wifi_lan' });
    this.emit({ type: 'TRANSPORT_STATUS', status: 'connected', mode: 'http' });
    this._startPolling();
  }

  _startPolling() {
    this._stopPolling();
    const poll = async () => {
      if (!this.connected || this.mode !== 'http' || !this.clientId) return;
      try {
        const res = await fetch(`${this._httpBase()}/api/lan/poll?clientId=${encodeURIComponent(this.clientId)}`);
        if (res.ok && (res.headers.get('content-type') || '').includes('application/json')) {
          const data = await res.json();
          for (const raw of data.messages || []) {
            try {
              const msg = JSON.parse(raw);
              if (msg.type === 'WELCOME' && msg.clientId) this.clientId = msg.clientId;
              this.emit(msg);
            } catch {}
          }
        }
      } catch {}
    };
    this._pollTimer = setInterval(poll, 420);
    setTimeout(poll, 40);
  }

  _stopPolling() {
    if (this._pollTimer) {
      clearInterval(this._pollTimer);
      this._pollTimer = null;
    }
  }

  _startHeartbeat() {
    this._stopHeartbeat();
    this._pingTimer = setInterval(() => {
      if (this.ws?.readyState === WebSocket.OPEN) {
        this.ws.send(JSON.stringify({ type: 'PING', ts: Date.now() }));
      }
    }, 20000);
  }

  _stopHeartbeat() {
    if (this._pingTimer) {
      clearInterval(this._pingTimer);
      this._pingTimer = null;
    }
  }

  async send(msg) {
    if (this.mode === 'native_host' && this.embeddedHost) {
      this.embeddedHost.handleLocalCommand({ ...msg, transport: 'wifi_lan' });
      return;
    }
    if (this.mode === 'ws') {
      if (!this.ws || this.ws.readyState !== WebSocket.OPEN) {
        throw new Error('Not connected to Wi-Fi / LAN host.');
      }
      this.ws.send(JSON.stringify(msg));
      return;
    }
    if (this.mode === 'http' && this.clientId) {
      const res = await fetch(`${this._httpBase()}/api/lan/send`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ clientId: this.clientId, msg }),
      });
      if (!res.ok) throw new Error('Failed to send message to LAN host.');
      setTimeout(async () => {
        try {
          const p = await fetch(`${this._httpBase()}/api/lan/poll?clientId=${encodeURIComponent(this.clientId)}`);
          if (p.ok && (p.headers.get('content-type') || '').includes('application/json')) {
            const data = await p.json();
            for (const raw of data.messages || []) {
              try { this.emit(JSON.parse(raw)); } catch {}
            }
          }
        } catch {}
      }, 20);
      return;
    }
    throw new Error('Not connected to Wi-Fi / LAN host.');
  }

  async disconnect() {
    this._stopHeartbeat();
    this._stopPolling();
    const oldId = this.clientId;
    const oldMode = this.mode;
    this.connected = false;
    this.mode = null;
    this.embeddedHost = null;
    if (oldMode === 'native_host') {
      try { await window.Capacitor?.Plugins?.LocalTransport?.stopEmbeddedHost?.(); } catch {}
    }
    if (this.ws) {
      try { this.ws.close(1000, 'user disconnect'); } catch {}
      this.ws = null;
    }
    if (oldMode === 'http' && oldId) {
      try {
        await fetch(`${this._httpBase()}/api/lan/disconnect`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ clientId: oldId }),
        });
      } catch {}
    }
  }
}
