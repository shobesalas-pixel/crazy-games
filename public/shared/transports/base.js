/**
 * Abstract Transport interface shared by Wi-Fi/LAN, Pass & Play,
 * Google Nearby Connections (Android) / MultipeerConnectivity (iOS),
 * and Bluetooth Classic / BLE.
 */

export class BaseTransport {
  constructor(modeId) {
    this.modeId = modeId;
    this.listeners = new Set();
    this.clientId = null;
    this.connected = false;
  }

  onEvent(cb) {
    this.listeners.add(cb);
    return () => this.listeners.delete(cb);
  }

  emit(event) {
    for (const cb of this.listeners) {
      try {
        cb(event);
      } catch (err) {
        console.error('[transport listener error]', err);
      }
    }
  }

  async connect() {
    throw new Error(`${this.modeId}: connect() not implemented`);
  }

  async send(_msg) {
    throw new Error(`${this.modeId}: send() not implemented`);
  }

  async disconnect() {
    this.connected = false;
  }
}
