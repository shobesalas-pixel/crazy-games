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
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

import { acceptWebSocket } from './ws.js';
import { MSG, generateRoomCode, sanitizeName } from '../public/shared/protocol.js';
import { getGame, getGameList } from '../public/shared/registry.js';
import { PLAYER_COLORS } from '../public/shared/games/snake_ladder.js';
import { scanRetroFolder, ensureRetroDir, getDesktopRetroDir, detectConsole, findDesktopPPSSPP, findDesktopPpssppIni, configureDesktopPpsspp } from './retro_scanner.js';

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

function classifyLanInterface(iface, address) {
  const n = String(iface || '').toLowerCase();
  const ip = String(address || '');
  if (
    n.includes('hotspot') || n.includes('local area connection*') || n.includes('softap')
    || n.startsWith('ap') || n.includes('swlan') || n.includes('wlan1') || n.includes('tether')
    || ip.startsWith('192.168.43.') || ip.startsWith('192.168.137.') || ip.startsWith('192.168.49.')
  ) {
    return 'hotspot';
  }
  if (n.includes('wi-fi') || n.includes('wifi') || n.includes('wlan')) {
    return 'wifi';
  }
  return 'lan';
}

export function getLanAddresses() {
  const nets = os.networkInterfaces();
  const ips = [];
  for (const name of Object.keys(nets)) {
    for (const net of nets[name] || []) {
      const familyV4 = net.family === 'IPv4' || net.family === 4;
      if (familyV4 && !net.internal) {
        ips.push({ iface: name, address: net.address, kind: classifyLanInterface(name, net.address) });
      }
    }
  }
  const rank = { hotspot: 0, wifi: 1, lan: 2 };
  ips.sort((a, b) => (rank[a.kind] ?? 2) - (rank[b.kind] ?? 2));
  return ips;
}

export function createHubServer() {
  /** @type {Map<string, { id: string, conn: any, roomCode: string | null, httpQueue?: string[] }>} */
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
            retroFileName: room.retroFileName || '',
            retroTitle: room.retroTitle || '',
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
              avatarEmoji: typeof msg.avatarEmoji === 'string' ? msg.avatarEmoji.slice(0, 4) : '👑',
              avatarDataUrl: typeof msg.avatarDataUrl === 'string' && msg.avatarDataUrl.length <= 45000 ? msg.avatarDataUrl : '',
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
          avatarEmoji: typeof msg.avatarEmoji === 'string' ? msg.avatarEmoji.slice(0, 4) : '😎',
          avatarDataUrl: typeof msg.avatarDataUrl === 'string' && msg.avatarDataUrl.length <= 45000 ? msg.avatarDataUrl : '',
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
        if (msg.gameId === 'retro_ppsspp') {
          room.gameId = 'retro_ppsspp';
          room.maxPlayers = 4;
          room.phase = 'lobby';
          room.gameState = null;
          room.retroTitle = room.retroTitle || '';
          room.lastEvent = { type: 'game_selected', text: 'Host opened Retro / PPSSPP Ad-Hoc Lobby.' };
          broadcastRoom(room);
          break;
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

      case 'RETRO_SELECT_ROM': {
        const room = rooms.get(client.roomCode);
        if (!room || room.hostId !== client.id) return;
        room.retroFileName = String(msg.fileName || '').slice(0, 120);
        room.retroTitle = String(msg.title || msg.fileName || '').slice(0, 80);
        room.lastEvent = { type: 'retro_selected', text: `Host selected ${room.retroTitle} for PPSSPP Ad-Hoc!` };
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
        const houseOpts = msg.options && typeof msg.options === 'object' ? msg.options : {};
        room.houseOpts = houseOpts;
        room.gameState = game.engine.createInitialState(activePlayers, houseOpts);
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
            : (room.houseOpts || {});
        room.gameState = game.engine.createInitialState(room.players.slice(0, game.maxPlayers), opts);
        room.phase = 'playing';
        room.lastEvent = { type: 'rematch', text: 'Rematch started!' };
        broadcastRoom(room);
        break;
      }

      case MSG.CHAT: {
        const room = rooms.get(client.roomCode);
        if (!room) return;
        const sender = room.players.find((p) => p.id === client.id);
        if (!sender) return;
        const text = String(msg.text || '').trim().slice(0, 120);
        if (!text) return;
        const payload = JSON.stringify({
          type: MSG.CHAT_EVENT,
          fromId: sender.id,
          fromName: sender.name,
          avatarEmoji: sender.avatarEmoji || '👑',
          text,
          ts: Date.now(),
        });
        for (const p of room.players) {
          const c = clients.get(p.id);
          if (c?.conn) c.conn.send(payload);
        }
        break;
      }

      case MSG.REACTION: {
        const room = rooms.get(client.roomCode);
        if (!room) return;
        const sender = room.players.find((p) => p.id === client.id);
        if (!sender) return;
        const text = String(msg.text || '').trim().slice(0, 14);
        if (!text) return;
        const payload = JSON.stringify({
          type: MSG.REACTION_EVENT,
          fromId: sender.id,
          fromName: sender.name,
          avatarEmoji: sender.avatarEmoji || '👑',
          text,
          ts: Date.now(),
        });
        for (const p of room.players) {
          const c = clients.get(p.id);
          if (c?.conn) c.conn.send(payload);
        }
        break;
      }

      case 'TOURN_SYNC': {
        const room = rooms.get(client.roomCode);
        if (!room || room.hostId !== client.id) return;
        room.tournament = msg.tournament || null;
        broadcastRoom(room);
        break;
      }

      case 'SPECTATOR_CHEER': {
        const room = rooms.get(client.roomCode);
        if (!room) return;
        const sender = room.players.find((p) => p.id === client.id);
        if (!sender) return;
        const pickName = String(msg.targetName || '').slice(0, 20);
        const payload = JSON.stringify({
          type: MSG.REACTION_EVENT,
          fromId: sender.id,
          fromName: sender.name,
          avatarEmoji: '📣',
          text: pickName ? `Cheering ${pickName}!` : 'Let\'s go!!',
          ts: Date.now(),
        });
        for (const p of room.players) {
          const c = clients.get(p.id);
          if (c?.conn) c.conn.send(payload);
        }
        break;
      }

      case 'ARCADE_INPUT': {
        const room = rooms.get(client.roomCode);
        if (!room) return;
        const pIdx = room.players.findIndex((p) => p.id === client.id);
        if (pIdx === -1) return;
        const relay = JSON.stringify({
          type: 'ARCADE_INPUT',
          fromId: client.id,
          playerSlot: pIdx === 0 ? 1 : 2,
          button: String(msg.button || '').slice(0, 16),
          pressed: Boolean(msg.pressed),
          ts: Date.now(),
        });
        // Relay input directly to the room host (and keep P1 echo low)
        const hostClient = clients.get(room.hostId);
        if (hostClient?.conn) hostClient.conn.send(relay);
        break;
      }

      case 'ARCADE_START': {
        const room = rooms.get(client.roomCode);
        if (!room || room.hostId !== client.id) return;
        const payload = JSON.stringify({
          type: 'ARCADE_STATE',
          romId: String(msg.romId || 'homebrew_demo').slice(0, 80),
          romName: String(msg.romName || 'Retro Squad Demo').slice(0, 80),
          console: String(msg.console || 'DEMO').slice(0, 20),
          active: Boolean(msg.active),
        });
        for (const p of room.players) {
          const c = clients.get(p.id);
          if (c?.conn) c.conn.send(payload);
        }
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

    if (pathname === '/api/lan/connect' && req.method === 'POST') {
      const clientId = 'c_' + crypto.randomBytes(6).toString('hex');
      const httpQueue = [];
      const conn = {
        send: (text) => {
          httpQueue.push(text);
          if (httpQueue.length > 60) httpQueue.shift();
          return true;
        },
        close: () => {},
      };
      const client = { id: clientId, conn, roomCode: null, httpQueue };
      clients.set(clientId, client);
      sendJson(client, { type: MSG.WELCOME, clientId, transport: 'wifi_lan' });
      res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-cache' });
      res.end(JSON.stringify({ ok: true, clientId }));
      return;
    }

    if (pathname === '/api/lan/send' && req.method === 'POST') {
      let body = '';
      req.on('data', (chunk) => {
        body += chunk;
        if (body.length > 100000) req.destroy();
      });
      req.on('end', () => {
        try {
          const parsed = JSON.parse(body || '{}');
          const client = clients.get(parsed.clientId);
          if (!client) {
            res.writeHead(404, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify({ ok: false, error: 'Session expired.' }));
            return;
          }
          handleMessage(client, parsed.msg);
          res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
          res.end(JSON.stringify({ ok: true }));
        } catch {
          res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
          res.end(JSON.stringify({ ok: false, error: 'Invalid JSON.' }));
        }
      });
      return;
    }

    if (pathname === '/api/lan/poll') {
      const clientId = reqUrl.searchParams.get('clientId');
      const client = clients.get(clientId);
      if (!client || !client.httpQueue) {
        res.writeHead(404, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(JSON.stringify({ ok: false, messages: [] }));
        return;
      }
      const messages = client.httpQueue.splice(0, client.httpQueue.length);
      res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-cache' });
      res.end(JSON.stringify({ ok: true, messages }));
      return;
    }

    if (pathname === '/api/lan/disconnect' && req.method === 'POST') {
      let body = '';
      req.on('data', (chunk) => { body += chunk; if (body.length > 2048) req.destroy(); });
      req.on('end', () => {
        try {
          const { clientId } = JSON.parse(body || '{}');
          const client = clients.get(clientId);
          if (client) {
            removeClientFromRoom(client);
            clients.delete(clientId);
          }
        } catch {}
        res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(JSON.stringify({ ok: true }));
      });
      return;
    }

    if (pathname === '/api/retro/ppsspp-status') {
      const exe = findDesktopPPSSPP();
      const iniPath = findDesktopPpssppIni();
      res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(
        JSON.stringify({
          installed: Boolean(exe),
          path: exe || null,
          iniFound: Boolean(iniPath),
          iniPath: iniPath || null,
          downloadUrl: 'https://www.ppsspp.org/download/',
        })
      );
      return;
    }

    if (pathname === '/api/retro/configure-ppsspp' && req.method === 'POST') {
      let body = '';
      req.on('data', (chunk) => { body += chunk; if (body.length > 4096) req.destroy(); });
      req.on('end', () => {
        try {
          const parsed = JSON.parse(body || '{}');
          const result = configureDesktopPpsspp({ hostIp: parsed.hostIp, isHost: Boolean(parsed.isHost) });
          res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
          res.end(JSON.stringify(result));
        } catch {
          res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
          res.end(JSON.stringify({ ok: false, error: 'Invalid configure request.' }));
        }
      });
      return;
    }

    if (pathname === '/api/retro/open-ppsspp' && req.method === 'POST') {
      let body = '';
      req.on('data', (chunk) => { body += chunk; if (body.length > 4096) req.destroy(); });
      req.on('end', () => {
        try {
          const parsed = JSON.parse(body || '{}');
          let cfg = { configured: false };
          if (parsed.autoConfigure !== false && parsed.hostIp) {
            cfg = configureDesktopPpsspp({ hostIp: parsed.hostIp, isHost: Boolean(parsed.isHost) });
          }
          const exe = findDesktopPPSSPP();
          if (!exe) {
            res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify({ ok: false, installed: false, configured: Boolean(cfg.configured), configPath: cfg.path || null, message: 'PPSSPP is not installed on this PC yet.' }));
            return;
          }
          const child = spawn(exe, [], { detached: true, stdio: 'ignore' });
          child.unref();
          res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
          res.end(JSON.stringify({ ok: true, installed: true, configured: Boolean(cfg.configured), configPath: cfg.path || null }));
        } catch {
          res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
          res.end(JSON.stringify({ ok: false, error: 'Invalid open request.' }));
        }
      });
      return;
    }

    if (pathname === '/api/retro/launch-ppsspp' && req.method === 'POST') {
      let body = '';
      req.on('data', (chunk) => {
        body += chunk;
        if (body.length > 4096) req.destroy();
      });
      req.on('end', () => {
        try {
          const parsed = JSON.parse(body || '{}');
          const fileName = path.basename(String(parsed.fileName || ''));
          const dir = getDesktopRetroDir();
          const target = path.normalize(path.join(dir, fileName));
          if (!fileName || !target.startsWith(dir) || !detectConsole(fileName) || !fs.existsSync(target)) {
            res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify({ ok: false, error: 'File not found in Desktop\\retro games.' }));
            return;
          }
          const exe = findDesktopPPSSPP();
          if (!exe) {
            res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(
              JSON.stringify({
                ok: false,
                installed: false,
                downloadUrl: 'https://www.ppsspp.org/download/',
                message: 'PPSSPP is not installed on this PC yet.',
              })
            );
            return;
          }
          let cfg = { configured: false };
          if (parsed.hostIp) {
            cfg = configureDesktopPpsspp({ hostIp: parsed.hostIp, isHost: Boolean(parsed.isHost) });
          }
          const child = spawn(exe, [target], { detached: true, stdio: 'ignore' });
          child.unref();
          res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
          res.end(JSON.stringify({ ok: true, installed: true, fileName, configured: Boolean(cfg.configured), configPath: cfg.path || null }));
        } catch {
          res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
          res.end(JSON.stringify({ ok: false, error: 'Invalid launch request.' }));
        }
      });
      return;
    }

    if (pathname === '/api/retro/roms') {
      const scan = scanRetroFolder();
      res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-cache' });
      res.end(JSON.stringify(scan));
      return;
    }

    if (pathname.startsWith('/api/retro/rom/')) {
      const fileName = path.basename(decodeURIComponent(pathname.slice('/api/retro/rom/'.length)));
      const dir = getDesktopRetroDir();
      const target = path.normalize(path.join(dir, fileName));
      if (!target.startsWith(dir) || !detectConsole(fileName)) {
        res.writeHead(403);
        res.end('Forbidden');
        return;
      }
      fs.stat(target, (err, stat) => {
        if (err || !stat.isFile()) {
          res.writeHead(404);
          res.end('ROM not found');
          return;
        }
        res.writeHead(200, {
          'Content-Type': 'application/octet-stream',
          'Content-Length': stat.size,
        });
        const stream = fs.createReadStream(target);
        stream.on('error', () => res.destroy());
        stream.pipe(res);
      });
      return;
    }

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
            kind: i.kind,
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
  ensureRetroDir();
  server.listen(PORT, () => {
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
