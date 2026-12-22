/**
 * BoardGame Hub — Zero-dependency LAN Multiplayer Host Server (HTTP + WebSocket).
 * Run: `node server/server.js` (or `npm start`)
 * Other Android / iOS / PC devices on the same Wi-Fi or Hotspot simply open the printed LAN URL!
 */

import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

import { acceptWebSocket } from './ws.js';
import { MSG, generateRoomCode, sanitizeName } from '../public/shared/protocol.js';
import { getGame, getGameList } from '../public/shared/registry.js';
import { PLAYER_COLORS } from '../public/shared/games/snake_ladder.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PUBLIC_DIR = path.resolve(__dirname, '../public');

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
};

export function getLanAddresses() {
  const nets = os.networkInterfaces();
  const ips = [];
  for (const name of Object.keys(nets)) {
    for (const net of nets[name] || []) {
      const familyV4 = net.family === 'IPv4' || net.family === 4;
      if (familyV4 && !net.internal) {
        ips.push({ iface: name, address: net.address });
      }
    }
  }
  return ips;
}

export function createHubServer() {
  /** @type {Map<string, { id: string, conn: any, roomCode: string | null }>} */
  const clients = new Map();
  /** @type {Map<string, any>} */
  const rooms = new Map();

  function sendJson(client, obj) {
    if (!client?.conn) return;
    client.conn.send(JSON.stringify(obj));
  }

  function sendError(client, message) {
    sendJson(client, { type: MSG.ERROR, message });
  }

  function broadcastRoom(room) {
    const game = getGame(room.gameId);
    const hasSanitizer = Boolean(game?.engine?.sanitizeStateForPlayer);

    for (const p of room.players) {
      const c = clients.get(p.id);
      if (!c?.conn) continue;
      const viewerGameState =
        room.gameState && hasSanitizer
          ? game.engine.sanitizeStateForPlayer(room.gameState, p.id)
          : room.gameState;

      c.conn.send(
        JSON.stringify({
          type: MSG.ROOM_STATE,
          room: {
            code: room.code,
            transport: 'wifi_lan',
            hostId: room.hostId,
            gameId: room.gameId,
            phase: room.phase,
            maxPlayers: room.maxPlayers,
            players: room.players,
            gameState: viewerGameState,
            lastEvent: room.lastEvent,
          },
        })
      );
    }
  }

  function removeClientFromRoom(client) {
    const code = client.roomCode;
    if (!code) return;
    client.roomCode = null;
    const room = rooms.get(code);
    if (!room) return;

    const leavingPlayer = room.players.find((p) => p.id === client.id);
    room.players = room.players.filter((p) => p.id !== client.id);

    if (room.players.length === 0) {
      rooms.delete(code);
      return;
    }

    if (room.hostId === client.id) {
      room.hostId = room.players[0].id;
      room.players.forEach((p, idx) => {
        p.isHost = idx === 0;
      });
    }

    if (room.phase === 'playing' && leavingPlayer) {
      const game = getGame(room.gameId);
      if (room.players.length < (game?.minPlayers ?? 2)) {
        room.phase = 'lobby';
        room.gameState = null;
        room.lastEvent = {
          type: 'player_left',
          text: `${leavingPlayer.name} left. Returned to lobby.`,
        };
      } else {
        room.lastEvent = {
          type: 'player_left',
          text: `${leavingPlayer.name} left the room.`,
        };
      }
    } else if (leavingPlayer) {
      room.lastEvent = { type: 'player_left', text: `${leavingPlayer.name} left.` };
    }

    broadcastRoom(room);
  }

  function createUniqueCode() {
    for (let i = 0; i < 100; i++) {
      const code = generateRoomCode(4);
      if (!rooms.has(code)) return code;
    }
    return generateRoomCode(6);
  }

  function handleMessage(client, msg) {
    if (!msg || typeof msg.type !== 'string') return;

    switch (msg.type) {
      case MSG.PING:
        sendJson(client, { type: MSG.PONG, ts: msg.ts ?? Date.now() });
        break;

      case MSG.CREATE_ROOM: {
        removeClientFromRoom(client);
        const requestedGame = getGame(msg.gameId);
        const game = requestedGame?.status === 'playable' ? requestedGame : getGame('snake_ladder');
        const code = createUniqueCode();
        const playerName = sanitizeName(msg.playerName, 'Host');

        const room = {
          code,
          hostId: client.id,
          gameId: game.id,
          phase: 'lobby',
          maxPlayers: game.maxPlayers,
          players: [
            {
              id: client.id,
              name: playerName,
              color: PLAYER_COLORS[0],
              ready: true,
              isHost: true,
            },
          ],
          gameState: null,
          lastEvent: { type: 'created', text: `${playerName} created room ${code}.` },
        };

        rooms.set(code, room);
        client.roomCode = code;
        broadcastRoom(room);
        break;
      }

      case MSG.JOIN_ROOM: {
        const code = String(msg.roomCode || '').trim().toUpperCase();
        const room = rooms.get(code);
        if (!room) {
          sendError(client, `Room "${code}" not found. Check the 4-letter code.`);
          return;
        }
        if (room.phase !== 'lobby') {
          sendError(client, `Room "${code}" is already playing a match.`);
          return;
        }
        if (room.players.length >= room.maxPlayers) {
          sendError(client, `Room "${code}" is full (${room.maxPlayers}/${room.maxPlayers}).`);
          return;
        }

        removeClientFromRoom(client);
        const playerName = sanitizeName(msg.playerName, `Player ${room.players.length + 1}`);
        const usedColors = new Set(room.players.map((p) => p.color));
        const freeColor = PLAYER_COLORS.find((c) => !usedColors.has(c)) || PLAYER_COLORS[room.players.length % PLAYER_COLORS.length];

        room.players.push({
          id: client.id,
          name: playerName,
          color: freeColor,
          ready: true,
          isHost: false,
        });
        client.roomCode = code;
        room.lastEvent = { type: 'joined', text: `${playerName} joined the room!` };
        broadcastRoom(room);
        break;
      }

      case MSG.LEAVE_ROOM: {
        removeClientFromRoom(client);
        sendJson(client, { type: MSG.ROOM_STATE, room: null });
        break;
      }

      case MSG.SET_READY: {
        const room = rooms.get(client.roomCode);
        if (!room || room.phase !== 'lobby') return;
        const p = room.players.find((pl) => pl.id === client.id);
        if (!p) return;
        p.ready = Boolean(msg.ready);
        broadcastRoom(room);
        break;
      }

      case MSG.SELECT_GAME: {
        const room = rooms.get(client.roomCode);
        if (!room) return;
        if (room.hostId !== client.id) {
          sendError(client, 'Only the host can change the game.');
          return;
        }
        const game = getGame(msg.gameId);
        if (!game || game.status !== 'playable') {
          sendError(client, 'Selected game is not playable yet.');
          return;
        }
        room.gameId = game.id;
        room.maxPlayers = game.maxPlayers;
        room.phase = 'lobby';
        room.gameState = null;
        room.lastEvent = { type: 'game_selected', text: `Host selected ${game.name}.` };
        broadcastRoom(room);
        break;
      }

      case MSG.START_GAME: {
        const room = rooms.get(client.roomCode);
        if (!room) return;
        if (room.hostId !== client.id) {
          sendError(client, 'Only the host can start the game.');
          return;
        }
        const game = getGame(room.gameId);
        if (!game || game.status !== 'playable') {
          sendError(client, 'Game is not playable yet.');
          return;
        }
        if (room.players.length < game.minPlayers) {
          sendError(client, `Need at least ${game.minPlayers} players to start ${game.name}.`);
          return;
        }
        const activePlayers = room.players.slice(0, game.maxPlayers);
        room.gameState = game.engine.createInitialState(activePlayers);
        room.phase = 'playing';
        room.lastEvent = { type: 'start', text: `${game.name} started!` };
        broadcastRoom(room);
        break;
      }

      case MSG.GAME_ACTION: {
        const room = rooms.get(client.roomCode);
        if (!room || room.phase !== 'playing' || !room.gameState) {
          sendError(client, 'No active game in this room.');
          return;
        }
        const game = getGame(room.gameId);
        if (!game) return;
        const result = game.engine.applyAction(room.gameState, client.id, msg.action);
        if (!result.ok) {
          sendError(client, result.error);
          return;
        }
        room.gameState = result.state;
        room.lastEvent = result.event || null;
        broadcastRoom(room);
        break;
      }

      case MSG.REMATCH: {
        const room = rooms.get(client.roomCode);
        if (!room) return;
        if (room.hostId !== client.id) {
          sendError(client, 'Only the host can start a rematch.');
          return;
        }
        const game = getGame(room.gameId);
        if (!game) return;
        const opts =
          room.gameId === 'tictactoe' && room.gameState
            ? { scores: room.gameState.scores, swapStarter: true }
            : {};
        room.gameState = game.engine.createInitialState(room.players.slice(0, game.maxPlayers), opts);
        room.phase = 'playing';
        room.lastEvent = { type: 'rematch', text: 'Rematch started!' };
        broadcastRoom(room);
        break;
      }

      case MSG.RETURN_LOBBY: {
        const room = rooms.get(client.roomCode);
        if (!room) return;
        if (room.hostId !== client.id) {
          sendError(client, 'Only the host can return everyone to the lobby.');
          return;
        }
        room.phase = 'lobby';
        room.gameState = null;
        room.lastEvent = { type: 'lobby', text: 'Returned to room lobby.' };
        broadcastRoom(room);
        break;
      }

      default:
        sendError(client, `Unknown message type: ${msg.type}`);
    }
  }

  const server = http.createServer((req, res) => {
    const reqUrl = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`);
    const pathname = decodeURIComponent(reqUrl.pathname);

    if (pathname === '/api/info') {
      const addr = server.address();
      const port = typeof addr === 'object' && addr ? addr.port : Number(process.env.PORT || 3000);
      const lanIps = getLanAddresses();
      res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(
        JSON.stringify({
          name: 'Crazy Games',
          developer: 'R.D.L',
          port,
          activeRooms: rooms.size,
          connectedClients: clients.size,
          lanUrls: lanIps.map((i) => ({
            iface: i.iface,
            ip: i.address,
            url: `http://${i.address}:${port}`,
          })),
          games: getGameList().map((g) => ({
            id: g.id,
            name: g.name,
            engineType: g.engineType,
            status: g.status,
          })),
        })
      );
      return;
    }

    let filePath = pathname === '/' ? '/index.html' : pathname;
    const resolved = path.normalize(path.join(PUBLIC_DIR, filePath));
    if (!resolved.startsWith(PUBLIC_DIR)) {
      res.writeHead(403);
      res.end('Forbidden');
      return;
    }

    fs.readFile(resolved, (err, data) => {
      if (err) {
        res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
        res.end('Not found');
        return;
      }
      const ext = path.extname(resolved).toLowerCase();
      res.writeHead(200, {
        'Content-Type': MIME_TYPES[ext] || 'application/octet-stream',
        'Cache-Control': 'no-cache',
      });
      res.end(data);
    });
  });

  server.on('upgrade', (req, socket, head) => {
    const reqUrl = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`);
    if (reqUrl.pathname !== '/ws') {
      socket.write('HTTP/1.1 404 Not Found\r\n\r\n');
      socket.destroy();
      return;
    }

    const conn = acceptWebSocket(req, socket, head);
    if (!conn) return;

    const clientId = 'c_' + crypto.randomBytes(6).toString('hex');
    const client = { id: clientId, conn, roomCode: null };
    clients.set(clientId, client);

    sendJson(client, {
      type: MSG.WELCOME,
      clientId,
      transport: 'wifi_lan',
    });

    conn.on('message', (raw) => {
      try {
        const msg = JSON.parse(raw);
        handleMessage(client, msg);
      } catch {
        sendError(client, 'Invalid JSON message.');
      }
    });

    conn.on('error', () => {
      removeClientFromRoom(client);
      clients.delete(clientId);
    });

    conn.on('close', () => {
      removeClientFromRoom(client);
      clients.delete(clientId);
    });
  });

  return { server, rooms, clients };
}

// Start immediately when executed directly
const isMain = process.argv[1] && path.resolve(process.argv[1]) === __filename;
if (isMain) {
  const PORT = Number(process.env.PORT || 3000);
  const { server } = createHubServer();
  server.listen(PORT, '0.0.0.0', () => {
    const ips = getLanAddresses();
    console.log('\n👑 Crazy Games LAN Host (Developer: R.D.L) is running!');
    console.log(`   Local PC : http://localhost:${PORT}`);
    if (ips.length > 0) {
      for (const i of ips) {
        console.log(`   Wi-Fi/LAN: http://${i.address}:${PORT}  (${i.iface})`);
      }
      console.log('\n📱 Open the Wi-Fi/LAN URL on 2+ Android/iOS phones on the same Wi-Fi or Hotspot!');
    } else {
      console.log('   (No external LAN IP detected — connect to Wi-Fi or turn on Hotspot.)');
    }
    console.log('');
  });
}
