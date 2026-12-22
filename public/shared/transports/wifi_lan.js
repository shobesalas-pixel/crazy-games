/**
 * LIVE Transport: Wi-Fi / Hotspot / Local LAN.
 * Connects via WebSocket first (`ws://.../ws`); if a webview/proxy blocks WebSockets
 * (e.g. embedded preview panes), seamlessly falls back to HTTP send/poll so the
 * Room Lobby, QR Code, Reactions & Multiplayer ALWAYS work!
 */

import { BaseTransport } from './base.js';

export class WifiLanTransport extends BaseTransport {
  constructor(serverUrl = null) {
    super('wifi_lan');
    this.serverUrl = serverUrl ? String(serverUrl).trim().replace(/\/+$/, '') : null;
    this.ws = null;
    this.mode = null; // 'ws' | 'http'
    this._pingTimer = null;
    this._pollTimer = null;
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

  async connect(timeoutMs = 1800) {
    try {
      await this._connectWs(timeoutMs);
      this.mode = 'ws';
      return;
    } catch {
      // Fall back cleanly to HTTP JSON transport (works everywhere, including restricted webviews!)
      await this._connectHttp();
      this.mode = 'http';
    }
  }

  _connectWs(timeoutMs) {
    const url = this.resolveUrl();
    return new Promise((resolve, reject) => {
      let settled = false;
      const ws = new WebSocket(url);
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
    const res = await fetch(`${this._httpBase()}/api/lan/connect`, { method: 'POST' });
    if (!res.ok) throw new Error('Could not reach LAN host.');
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
        if (res.ok) {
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
    this._pollTimer = setInterval(poll, 450);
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
      // Immediate poll so UI reacts instantly!
      setTimeout(async () => {
        try {
          const p = await fetch(`${this._httpBase()}/api/lan/poll?clientId=${encodeURIComponent(this.clientId)}`);
          if (p.ok) {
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
