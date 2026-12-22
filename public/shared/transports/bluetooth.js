/**
 * Native Bridge Transport: Bluetooth Classic RFCOMM (Android APK — zero PC/router needed!).
 * Supports both Host mode (EmbeddedP2PHost on this phone) and Client mode.
 */

import { BaseTransport } from './base.js';
import { EmbeddedP2PHost } from './p2p_host.js';
import { MSG } from '../protocol.js';

export const BLUETOOTH_SERVICE_UUID = '8d6b4f20-4f7e-4b3a-9c52-1a2b3c4d5e6f';

export class BluetoothTransport extends BaseTransport {
  constructor() {
    super('bluetooth');
    this.plugin = typeof window !== 'undefined' ? window.Capacitor?.Plugins?.LocalTransport : null;
    this.role = 'host';
    this.embeddedHost = null;
    this._listenersAttached = false;
  }

  isNativeAvailable() {
    return Boolean(this.plugin && typeof this.plugin.startBluetooth === 'function');
  }

  async connect(options = {}) {
    if (!this.isNativeAvailable()) {
      throw new Error(
        'Bluetooth phone-to-phone mode works inside the Crazy Games Android APK! In browser, use Wi-Fi / Hotspot or Solo Bot / Pass & Play.'
      );
    }

    this.role = options.role || 'host';
    if (!this._listenersAttached) {
      this._listenersAttached = true;
      this.plugin.addListener('packet', (payload) => {
        try {
          const msg = JSON.parse(payload.data);
          if (this.role === 'host' && this.embeddedHost) {
            this.embeddedHost.handleIncomingPacket(payload.peerId || 'bt_peer', msg);
          } else {
            this.emit(msg);
          }
        } catch (err) {
          console.error('[bluetooth parse error]', err);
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
          this.plugin.sendPayload({ mode: 'bluetooth', peerId, data: JSON.stringify(obj) });
        },
        (evt) => this.emit(evt)
      );
    } else {
      this.clientId = 'bt_' + Math.random().toString(36).slice(2, 8);
    }

    await this.plugin.startBluetooth({
      serviceUuid: BLUETOOTH_SERVICE_UUID,
      role: this.role,
      deviceAddress: options.deviceAddress || '',
    });

    this.connected = true;
    this.emit({ type: MSG.WELCOME, clientId: this.clientId, transport: 'bluetooth' });
    this.emit({ type: 'TRANSPORT_STATUS', status: 'connected', mode: 'bluetooth', role: this.role });
  }

  async send(msg) {
    if (this.role === 'host' && this.embeddedHost) {
      this.embeddedHost.handleLocalCommand({ ...msg, transport: 'bluetooth' });
      return;
    }
    if (!this.isNativeAvailable()) {
      throw new Error('Bluetooth native bridge is not attached in this runtime.');
    }
    await this.plugin.sendPayload({ mode: 'bluetooth', data: JSON.stringify(msg) });
  }

  async disconnect() {
    this.embeddedHost = null;
    if (this.isNativeAvailable()) {
      try { await this.plugin.stopBluetooth(); } catch {}
    }
    this.connected = false;
  }
}
