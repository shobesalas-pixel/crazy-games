/**
 * Shared client/server wire protocol for all transports
 * (Wi-Fi/LAN WebSocket, Nearby Connections, Bluetooth, Pass-and-Play).
 *
 * Every transport carries identical JSON envelopes so game logic never cares
 * whether packets travel over Wi-Fi, Bluetooth, or Nearby Connections.
 */

export const MSG = {
  // Client -> Host
  CREATE_ROOM: 'CREATE_ROOM',
  JOIN_ROOM: 'JOIN_ROOM',
  LEAVE_ROOM: 'LEAVE_ROOM',
  SET_READY: 'SET_READY',
  SELECT_GAME: 'SELECT_GAME',
  START_GAME: 'START_GAME',
  GAME_ACTION: 'GAME_ACTION',
  REMATCH: 'REMATCH',
  RETURN_LOBBY: 'RETURN_LOBBY',
  PING: 'PING',

  // Host -> Client
  WELCOME: 'WELCOME',
  ROOM_STATE: 'ROOM_STATE',
  GAME_EVENT: 'GAME_EVENT',
  ERROR: 'ERROR',
  PONG: 'PONG',
};

export const TRANSPORT_MODES = [
  {
    id: 'wifi_lan',
    name: 'Wi-Fi / Hotspot',
    shortName: 'Wi-Fi / LAN',
    icon: '📶',
    bestFor: '2–6+ players (Snake & Ladder, Ludo, Chess)',
    range: 'Router / Hotspot (~30–50m)',
    platforms: ['Android', 'iOS', 'Web'],
    status: 'live',
    statusLabel: 'Live Now',
    description:
      'Connect all phones to the same Wi-Fi or one phone\'s Hotspot. Host creates a room code; others join with zero internet needed.',
  },
  {
    id: 'local_passplay',
    name: 'Pass & Play',
    shortName: 'Same Device',
    icon: '📱',
    bestFor: '1 phone offline / Quick testing',
    range: 'Single device',
    platforms: ['Android', 'iOS', 'Web'],
    status: 'live',
    statusLabel: 'Live Now',
    description:
      'Play all games offline on a single device by taking turns. Great for testing game rules even without a second phone.',
  },
  {
    id: 'nearby',
    name: 'Nearby Connections',
    shortName: 'Nearby',
    icon: '📡',
    bestFor: 'No router/hotspot, auto-discovery',
    range: 'Wi-Fi Direct + BT (~30m)',
    platforms: ['Android (Nearby)', 'iOS (Multipeer)'],
    status: 'native_bridge',
    statusLabel: 'Native Bridge Ready',
    description:
      'Uses Google Nearby Connections on Android and MultipeerConnectivity on iOS. Activate by wrapping with Capacitor/Flutter native plugin.',
  },
  {
    id: 'bluetooth',
    name: 'Bluetooth',
    shortName: 'Bluetooth',
    icon: '🔵',
    bestFor: '2 players (Chess, Dama, Tic-Tac-Toe)',
    range: 'Direct BT (~10m)',
    platforms: ['Android (Classic/BLE)', 'iOS (CoreBluetooth)'],
    status: 'native_bridge',
    statusLabel: 'Native Bridge Ready',
    description:
      'Direct phone-to-phone Bluetooth transport. Note: cross-OS (Android ↔ iOS) works best via BLE GATT; adapter stub is already wired.',
  },
];

export function generateRoomCode(length = 4) {
  // Easy-to-read uppercase characters (excludes O/0, I/1)
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let out = '';
  for (let i = 0; i < length; i++) {
    out += chars[Math.floor(Math.random() * chars.length)];
  }
  return out;
}

export function sanitizeName(raw, fallback = 'Player') {
  const cleaned = String(raw ?? '').trim().replace(/\s+/g, ' ').slice(0, 18);
  return cleaned || fallback;
}
