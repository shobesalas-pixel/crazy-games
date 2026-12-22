/**
 * Phone-to-Phone Authoritative Host Engine for Native Android/iOS P2P Transports
 * (Google Nearby Connections & Bluetooth RFCOMM).
 *
 * Full parity with LAN server: private state sanitization per peerId,
 * House Rules options, Chat, Emoji Reactions, Tournament Sync, Spectator Cheer & Retro Lobby!
 */

import { MSG, generateRoomCode, sanitizeName } from '../protocol.js';
import { getGame } from '../registry.js';
import { PLAYER_COLORS } from '../games/snake_ladder.js';

export class EmbeddedP2PHost {
  constructor(sendToPeer, onLocalEvent) {
    this.hostId = 'host_phone';
    this.sendToPeer = sendToPeer;
    this.onLocalEvent = onLocalEvent;
    this.room = null;
  }

  handleIncomingPacket(peerId, msg) {
    if (!msg || typeof msg.type !== 'string') return;
    if (!this.room) {
      this._send(peerId, { type: MSG.ERROR, message: 'Host has not created a room yet.' });
      return;
    }

    switch (msg.type) {
      case MSG.JOIN_ROOM: {
        if (this.room.phase !== 'lobby') {
          this._send(peerId, { type: MSG.ERROR, message: 'Match already in progress.' });
          return;
        }
        if (!this.room.players.some((p) => p.id === peerId)) {
          const used = new Set(this.room.players.map((p) => p.color));
          const color = PLAYER_COLORS.find((c) => !used.has(c)) || PLAYER_COLORS[this.room.players.length % PLAYER_COLORS.length];
          const pName = sanitizeName(msg.playerName, `Player ${this.room.players.length + 1}`);
          this.room.players.push({
            id: peerId,
            name: pName,
            avatarEmoji: typeof msg.avatarEmoji === 'string' ? msg.avatarEmoji.slice(0, 4) : '😎',
            avatarDataUrl: typeof msg.avatarDataUrl === 'string' && msg.avatarDataUrl.length <= 45000 ? msg.avatarDataUrl : '',
            color,
            ready: true,
            isHost: false,
          });
          this.room.lastEvent = { type: 'joined', text: `${pName} joined via P2P!` };
        }
        this._broadcast();
        break;
      }

      case MSG.GAME_ACTION: {
        if (this.room.phase !== 'playing' || !this.room.gameState) return;
        const game = getGame(this.room.gameId);
        const res = game.engine.applyAction(this.room.gameState, peerId, msg.action);
        if (!res.ok) {
          this._send(peerId, { type: MSG.ERROR, message: res.error });
          return;
        }
        this.room.gameState = res.state;
        this.room.lastEvent = res.event || null;
        this._broadcast();
        break;
      }

      case MSG.CHAT: {
        const sender = this.room.players.find((p) => p.id === peerId);
        if (!sender) return;
        const text = String(msg.text || '').trim().slice(0, 120);
        if (!text) return;
        this._broadcastEvent({
          type: MSG.CHAT_EVENT,
          fromId: sender.id,
          fromName: sender.name,
          avatarEmoji: sender.avatarEmoji || '😎',
          text,
          ts: Date.now(),
        });
        break;
      }

      case MSG.REACTION: {
        const sender = this.room.players.find((p) => p.id === peerId);
        if (!sender) return;
        const text = String(msg.text || '').trim().slice(0, 14);
        if (!text) return;
        this._broadcastEvent({
          type: MSG.REACTION_EVENT,
          fromId: sender.id,
          fromName: sender.name,
          avatarEmoji: sender.avatarEmoji || '😎',
          text,
          ts: Date.now(),
        });
        break;
      }

      case 'SPECTATOR_CHEER': {
        const sender = this.room.players.find((p) => p.id === peerId);
        if (!sender) return;
        const pickName = String(msg.targetName || '').slice(0, 20);
        this._broadcastEvent({
          type: MSG.REACTION_EVENT,
          fromId: sender.id,
          fromName: sender.name,
          avatarEmoji: '📣',
          text: pickName ? `Cheering ${pickName}!` : 'Let\'s go!!',
          ts: Date.now(),
        });
        break;
      }

      case MSG.LEAVE_ROOM:
        this.handlePeerDisconnected(peerId);
        break;

      default:
        break;
    }
  }

  handleLocalCommand(msg) {
    switch (msg.type) {
      case MSG.CREATE_ROOM: {
        const game = getGame(msg.gameId)?.status === 'playable' ? getGame(msg.gameId) : getGame('snake_ladder');
        this.room = {
          code: generateRoomCode(4),
          transport: msg.transport || 'nearby',
          hostId: this.hostId,
          gameId: game.id,
          phase: 'lobby',
          maxPlayers: game.maxPlayers,
          houseOpts: {},
          players: [{
            id: this.hostId,
            name: sanitizeName(msg.playerName, 'Host'),
            avatarEmoji: typeof msg.avatarEmoji === 'string' ? msg.avatarEmoji.slice(0, 4) : '👑',
            avatarDataUrl: typeof msg.avatarDataUrl === 'string' && msg.avatarDataUrl.length <= 45000 ? msg.avatarDataUrl : '',
            color: PLAYER_COLORS[0],
            ready: true,
            isHost: true,
          }],
          gameState: null,
          lastEvent: { type: 'created', text: 'P2P Room hosted on this phone!' },
        };
        this._broadcast();
        break;
      }
      case MSG.SELECT_GAME: {
        if (!this.room) return;
        if (msg.gameId === 'retro_ppsspp') {
          this.room.gameId = 'retro_ppsspp';
          this.room.maxPlayers = 4;
          this.room.phase = 'lobby';
          this.room.gameState = null;
          this._broadcast();
          break;
        }
        const game = getGame(msg.gameId);
        if (!game || game.status !== 'playable') return;
        this.room.gameId = game.id;
        this.room.maxPlayers = game.maxPlayers;
        this.room.phase = 'lobby';
        this.room.gameState = null;
        this._broadcast();
        break;
      }
      case 'RETRO_SELECT_ROM': {
        if (!this.room) return;
        this.room.retroFileName = String(msg.fileName || '').slice(0, 120);
        this.room.retroTitle = String(msg.title || msg.fileName || '').slice(0, 80);
        this._broadcast();
        break;
      }
      case 'TOURN_SYNC': {
        if (!this.room) return;
        this.room.tournament = msg.tournament || null;
        this._broadcast();
        break;
      }
      case MSG.START_GAME: {
        if (!this.room) return;
        const game = getGame(this.room.gameId);
        if (!game || game.status !== 'playable') return;
        if (this.room.players.length < game.minPlayers) {
          this.onLocalEvent({ type: MSG.ERROR, message: `Need at least ${game.minPlayers} players.` });
          return;
        }
        const opts = msg.options && typeof msg.options === 'object' ? msg.options : {};
        this.room.houseOpts = opts;
        this.room.gameState = game.engine.createInitialState(this.room.players.slice(0, game.maxPlayers), opts);
        this.room.phase = 'playing';
        this._broadcast();
        break;
      }
      case MSG.GAME_ACTION: {
        if (!this.room || this.room.phase !== 'playing') return;
        const game = getGame(this.room.gameId);
        const res = game.engine.applyAction(this.room.gameState, this.hostId, msg.action);
        if (!res.ok) {
          this.onLocalEvent({ type: MSG.ERROR, message: res.error });
          return;
        }
        this.room.gameState = res.state;
        this.room.lastEvent = res.event || null;
        this._broadcast();
        break;
      }
      case MSG.CHAT: {
        if (!this.room) return;
        const host = this.room.players[0];
        const text = String(msg.text || '').trim().slice(0, 120);
        if (!text) return;
        this._broadcastEvent({
          type: MSG.CHAT_EVENT,
          fromId: this.hostId,
          fromName: host?.name || 'Host',
          avatarEmoji: host?.avatarEmoji || '👑',
          text,
          ts: Date.now(),
        });
        break;
      }
      case MSG.REACTION: {
        if (!this.room) return;
        const host = this.room.players[0];
        const text = String(msg.text || '').trim().slice(0, 14);
        if (!text) return;
        this._broadcastEvent({
          type: MSG.REACTION_EVENT,
          fromId: this.hostId,
          fromName: host?.name || 'Host',
          avatarEmoji: host?.avatarEmoji || '👑',
          text,
          ts: Date.now(),
        });
        break;
      }
      case MSG.REMATCH: {
        if (!this.room) return;
        const game = getGame(this.room.gameId);
        const opts = this.room.gameId === 'tictactoe' && this.room.gameState
          ? { scores: this.room.gameState.scores, swapStarter: true }
          : (this.room.houseOpts || {});
        this.room.gameState = game.engine.createInitialState(this.room.players.slice(0, game.maxPlayers), opts);
        this.room.phase = 'playing';
        this._broadcast();
        break;
      }
      case MSG.RETURN_LOBBY: {
        if (!this.room) return;
        this.room.phase = 'lobby';
        this.room.gameState = null;
        this._broadcast();
        break;
      }
      case MSG.LEAVE_ROOM: {
        this.room = null;
        this.onLocalEvent({ type: MSG.ROOM_STATE, room: null });
        break;
      }
      default:
        break;
    }
  }

  handlePeerDisconnected(peerId) {
    if (!this.room) return;
    const before = this.room.players.length;
    this.room.players = this.room.players.filter((p) => p.id !== peerId);
    if (this.room.players.length !== before) {
      if (this.room.phase === 'playing' && this.room.players.length < 2) {
        this.room.phase = 'lobby';
        this.room.gameState = null;
      }
      this.room.lastEvent = { type: 'player_left', text: 'A nearby player disconnected.' };
      this._broadcast();
    }
  }

  _send(peerId, obj) {
    if (peerId === this.hostId) this.onLocalEvent(obj);
    else this.sendToPeer(peerId, obj);
  }

  _broadcastEvent(obj) {
    if (!this.room) return;
    for (const p of this.room.players) {
      this._send(p.id, obj);
    }
  }

  _broadcast() {
    if (!this.room) return;
    const game = getGame(this.room.gameId);
    const hasSanitizer = Boolean(game?.engine?.sanitizeStateForPlayer);
    for (const p of this.room.players) {
      const gs =
        this.room.gameState && hasSanitizer
          ? game.engine.sanitizeStateForPlayer(this.room.gameState, p.id)
          : this.room.gameState;
      this._send(p.id, {
        type: MSG.ROOM_STATE,
        room: { ...this.room, gameState: gs },
      });
    }
  }
}
