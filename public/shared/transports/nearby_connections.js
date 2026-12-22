/**
 * Native Bridge Adapter: Google Nearby Connections (Android) / MultipeerConnectivity (iOS).
 *
 * When packaged inside Capacitor/Flutter with the provided native plugin
 * (`native-bridges/android/LocalTransportPlugin.kt` & `native-bridges/ios/LocalTransportPlugin.swift`),
 * `window.Capacitor?.Plugins?.LocalTransport` handles advertising, discovery, and JSON payloads
 * offline with zero router or internet required.
 */

import { BaseTransport } from './base.js';

export class NearbyConnectionsTransport extends BaseTransport {
  constructor() {
    super('nearby');
    this.plugin = typeof window !== 'undefined' ? window.Capacitor?.Plugins?.LocalTransport : null;
  }

  isNativeAvailable() {
    return Boolean(this.plugin && typeof this.plugin.startNearby === 'function');
  }

  async connect() {
    if (!this.isNativeAvailable()) {
      throw new Error(
        'Nearby Connections / MultipeerConnectivity requires the native Android/iOS build (see native-bridges/README.md). Use Wi-Fi / Hotspot or Pass & Play right now in the browser.'
      );
    }
    await this.plugin.startNearby({ serviceId: 'com.rdl.crazygames' });
    this.plugin.addListener('packet', (payload) => {
      try {
        this.emit(JSON.parse(payload.data));
      } catch (err) {
        console.error('[nearby parse error]', err);
      }
    });
    this.connected = true;
    this.emit({ type: 'TRANSPORT_STATUS', status: 'connected', mode: 'nearby' });
  }

  async send(msg) {
    if (!this.isNativeAvailable()) {
      throw new Error('Nearby native bridge is not attached in this runtime.');
    }
    await this.plugin.sendPayload({ mode: 'nearby', data: JSON.stringify(msg) });
  }

  async disconnect() {
    if (this.isNativeAvailable()) {
      await this.plugin.stopNearby();
    }
    this.connected = false;
  }
}
