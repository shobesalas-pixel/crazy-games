/**
 * Native Bridge Transport: Google Nearby Connections API (Android APK — zero PC/router needed!).
 * Supports both Host mode (running EmbeddedP2PHost on this phone) and Client mode.
 */

import { BaseTransport } from './base.js';
import { EmbeddedP2PHost } from './p2p_host.js';
import { MSG } from '../protocol.js';

export class NearbyConnectionsTransport extends BaseTransport {
  constructor() {
    super('nearby');
    this.plugin = typeof window !== 'undefined' ? window.Capacitor?.Plugins?.LocalTransport : null;
    this.role = 'host';
    this.embeddedHost = null;
    this._listenersAttached = false;
  }

  isNativeAvailable() {
    return Boolean(this.plugin && typeof this.plugin.startNearby === 'function');
  }

  async connect(options = {}) {
    if (!this.isNativeAvailable()) {
      throw new Error(
        'Nearby Connections phone-to-phone mode works inside the Crazy Games Android APK! In browser, use Wi-Fi / Hotspot or Solo Bot / Pass & Play.'
      );
    }

    this.role = options.role || 'host';
    if (!this._listenersAttached) {
      this._listenersAttached = true;
      this.plugin.addListener('packet', (payload) => {
        try {
          const msg = JSON.parse(payload.data);
          if (this.role === 'host' && this.embeddedHost) {
            this.embeddedHost.handleIncomingPacket(payload.peerId || 'peer', msg);
          } else {
            this.emit(msg);
          }
        } catch (err) {
          console.error('[nearby parse error]', err);
        }
      });
      this.plugin.addListener('status', (ev) => {
        if (ev.status === 'peer_disconnected' && this.embeddedHost) {
          this.embeddedHost.handlePeerDisconnected(ev.info);
        }
        this.emit({ type: 'TRANSPORT_STATUS', ...ev });
      });
    }

    if (this.role === 'host') {
      this.clientId = 'host_phone';
      this.embeddedHost = new EmbeddedP2PHost(
        (peerId, obj) => {
          this.plugin.sendPayload({ mode: 'nearby', peerId, data: JSON.stringify(obj) });
        },
        (evt) => this.emit(evt)
      );
    } else {
      this.clientId = 'nearby_' + Math.random().toString(36).slice(2, 8);
    }

    await this.plugin.startNearby({
      serviceId: 'com.rdl.crazygames',
      role: this.role,
      nickname: options.nickname || 'CrazyGames',
    });

    this.connected = true;
    this.emit({ type: MSG.WELCOME, clientId: this.clientId, transport: 'nearby' });
    this.emit({ type: 'TRANSPORT_STATUS', status: 'connected', mode: 'nearby', role: this.role });
  }

  async send(msg) {
    if (this.role === 'host' && this.embeddedHost) {
      this.embeddedHost.handleLocalCommand({ ...msg, transport: 'nearby' });
      return;
    }
    if (!this.isNativeAvailable()) {
      throw new Error('Nearby native bridge is not attached in this runtime.');
    }
    await this.plugin.sendPayload({ mode: 'nearby', data: JSON.stringify(msg) });
  }

  async disconnect() {
    this.embeddedHost = null;
    if (this.isNativeAvailable()) {
      try { await this.plugin.stopNearby(); } catch {}
    }
    this.connected = false;
  }
}
