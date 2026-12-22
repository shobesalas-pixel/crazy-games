/**
 * Shared client/server wire protocol for all transports
 * (Wi-Fi/LAN WebSocket, Nearby Connections, Bluetooth, Solo Bot / Pass & Play).
 */

export const MSG = {
  CREATE_ROOM: 'CREATE_ROOM',
  JOIN_ROOM: 'JOIN_ROOM',
  LEAVE_ROOM: 'LEAVE_ROOM',
  SET_READY: 'SET_READY',
  SELECT_GAME: 'SELECT_GAME',
  START_GAME: 'START_GAME',
  GAME_ACTION: 'GAME_ACTION',
  REACTION: 'REACTION',
  CHAT: 'CHAT',
  REMATCH: 'REMATCH',
  RETURN_LOBBY: 'RETURN_LOBBY',
  PING: 'PING',

  WELCOME: 'WELCOME',
  ROOM_STATE: 'ROOM_STATE',
  GAME_EVENT: 'GAME_EVENT',
  REACTION_EVENT: 'REACTION_EVENT',
  CHAT_EVENT: 'CHAT_EVENT',
  ERROR: 'ERROR',
  PONG: 'PONG',
};

export const QUICK_REACTIONS = ['😂', '🔥', 'GG!', 'Nice!', 'Bilisan!', 'Rematch!'];

export const TRANSPORT_MODES = [
  {
    id: 'wifi_lan',
    name: 'Wi-Fi / Hotspot',
    shortName: 'Wi-Fi / LAN',
    icon: '📶',
    bestFor: '2–6 players (all 23 games + QR instant join)',
    range: 'Router / Hotspot (~30–50m)',
    platforms: ['Android', 'iOS', 'Web'],
    status: 'live',
    statusLabel: 'Live Now',
    description:
      'Connect all phones to the same Wi-Fi or Hotspot. Scan the QR code in the lobby or enter the 4-letter code — zero internet needed.',
  },
  {
    id: 'local_passplay',
    name: 'Solo Bot / Pass & Play',
    shortName: 'Bot / Local',
    icon: '🤖',
    bestFor: 'Play vs Easy/Normal/Hard AI Bot or 1 phone offline',
    range: 'Single device (100% offline)',
    platforms: ['Android', 'iOS', 'Web'],
    status: 'live',
    statusLabel: 'Live Now',
    description:
      'Play solo against Easy, Normal, or Hard AI bots — or pass the phone around with friends — even with no Wi-Fi or second device!',
  },
  {
    id: 'nearby',
    name: 'Nearby Connections',
    shortName: 'Nearby P2P',
    icon: '📡',
    bestFor: 'Phone-to-phone host inside APK (no PC/router)',
    range: 'Wi-Fi Direct + BT (~30m)',
    platforms: ['Android APK (P2P Host)', 'iOS (Multipeer)'],
    status: 'native_bridge',
    statusLabel: 'Wired in APK',
    description:
      'Phone-to-phone Host/Client mode using Google Nearby Connections API (no PC or router needed in the Crazy Games Android APK).',
  },
  {
    id: 'bluetooth',
    name: 'Bluetooth',
    shortName: 'Bluetooth',
    icon: '🔵',
    bestFor: '2 players phone-to-phone (Chess, Dama, Sungka)',
    range: 'Direct BT (~10m)',
    platforms: ['Android APK (RFCOMM Host)', 'iOS (CoreBluetooth)'],
    status: 'native_bridge',
    statusLabel: 'Wired in APK',
    description:
      'Direct phone-to-phone Bluetooth RFCOMM Host/Client mode wired inside the Crazy Games Android APK.',
  },
];

export function generateRoomCode(length = 4) {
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
