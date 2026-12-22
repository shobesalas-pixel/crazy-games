/**
 * LIVE Transport: Wi-Fi / Hotspot / Local LAN via WebSocket.
 * Works identically on Android, iOS, and Desktop browsers with zero internet needed.
 */

import { BaseTransport } from './base.js';

export class WifiLanTransport extends BaseTransport {
  constructor(serverUrl = null) {
    super('wifi_lan');
    this.serverUrl = serverUrl;
    this.ws = null;
    this._pingTimer = null;
  }

  resolveUrl() {
    if (this.serverUrl) return this.serverUrl;
    const proto = location.protocol === 'https:' ? 'wss:' : 'ws:';
    return `${proto}//${location.host}/ws`;
  }

  async connect(timeoutMs = 6000) {
    const url = this.resolveUrl();
    if (this.ws && (this.ws.readyState === WebSocket.OPEN || this.ws.readyState === WebSocket.CONNECTING)) {
      return;
    }

    await new Promise((resolve, reject) => {
      let settled = false;
      const ws = new WebSocket(url);
      this.ws = ws;

      const timer = setTimeout(() => {
        if (!settled) {
          settled = true;
          try { ws.close(); } catch {}
          reject(new Error(`Could not connect to LAN host at ${url}.`));
        }
      }, timeoutMs);

      ws.addEventListener('open', () => {
        if (!settled) {
          settled = true;
          clearTimeout(timer);
          this.connected = true;
          this._startHeartbeat();
          this.emit({ type: 'TRANSPORT_STATUS', status: 'connected', url });
          resolve();
        }
      });

      ws.addEventListener('message', (ev) => {
        try {
          const msg = JSON.parse(ev.data);
          if (msg.type === 'WELCOME' && msg.clientId) {
            this.clientId = msg.clientId;
          }
          this.emit(msg);
        } catch (err) {
          console.error('[wifi_lan parse error]', err);
        }
      });

      ws.addEventListener('close', () => {
        this.connected = false;
        this._stopHeartbeat();
        this.emit({ type: 'TRANSPORT_STATUS', status: 'disconnected' });
      });

      ws.addEventListener('error', () => {
        if (!settled) {
          settled = true;
          clearTimeout(timer);
          reject(new Error(`Unable to reach LAN host (${url}). Make sure the server is running and devices share the same Wi-Fi/Hotspot.`));
        }
      });
    });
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
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) {
      throw new Error('Not connected to Wi-Fi / LAN host.');
    }
    this.ws.send(JSON.stringify(msg));
  }

  async disconnect() {
    this._stopHeartbeat();
    this.connected = false;
    if (this.ws) {
      try { this.ws.close(1000, 'user disconnect'); } catch {}
      this.ws = null;
    }
  }
}
