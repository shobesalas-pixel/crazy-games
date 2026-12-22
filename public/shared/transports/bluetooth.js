/**
 * Native Bridge Adapter: Bluetooth Classic (Android RFCOMM) / BLE GATT (Android ↔ iOS).
 *
 * Cross-platform note:
 * - Android ↔ Android: Bluetooth Classic RFCOMM or BLE GATT
 * - Android ↔ iOS: BLE GATT (L2CAP/Characteristics) — no Classic SPP on iOS
 *
 * Connected to `window.Capacitor?.Plugins?.LocalTransport` in native mobile builds.
 */

import { BaseTransport } from './base.js';

export const BLUETOOTH_SERVICE_UUID = '8d6b4f20-4f7e-4b3a-9c52-1a2b3c4d5e6f';

export class BluetoothTransport extends BaseTransport {
  constructor() {
    super('bluetooth');
    this.plugin = typeof window !== 'undefined' ? window.Capacitor?.Plugins?.LocalTransport : null;
  }

  isNativeAvailable() {
    return Boolean(this.plugin && typeof this.plugin.startBluetooth === 'function');
  }

  async connect() {
    if (!this.isNativeAvailable()) {
      throw new Error(
        'Bluetooth Classic / BLE requires the native Android/iOS build (see native-bridges/README.md). Use Wi-Fi / Hotspot or Pass & Play right now in the browser.'
      );
    }
    await this.plugin.startBluetooth({ serviceUuid: BLUETOOTH_SERVICE_UUID });
    this.plugin.addListener('packet', (payload) => {
      try {
        this.emit(JSON.parse(payload.data));
      } catch (err) {
        console.error('[bluetooth parse error]', err);
      }
    });
    this.connected = true;
    this.emit({ type: 'TRANSPORT_STATUS', status: 'connected', mode: 'bluetooth' });
  }

  async send(msg) {
    if (!this.isNativeAvailable()) {
      throw new Error('Bluetooth native bridge is not attached in this runtime.');
    }
    await this.plugin.sendPayload({ mode: 'bluetooth', data: JSON.stringify(msg) });
  }

  async disconnect() {
    if (this.isNativeAvailable()) {
      await this.plugin.stopBluetooth();
    }
    this.connected = false;
  }
}
