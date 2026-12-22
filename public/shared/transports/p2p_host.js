/**
 * Phone-to-Phone Authoritative Host Engine for Native Android/iOS P2P Transports
 * (Google Nearby Connections & Bluetooth RFCOMM).
 *
 * Allows one phone inside the APK to act as the full Room Host with ZERO PC or router needed!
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
        const game = getGame(this.room.gameId);
        if (this.room.players.length >= game.maxPlayers) {
          this._send(peerId, { type: MSG.ERROR, message: 'Room is full.' });
          return;
        }
        if (!this.room.players.some((p) => p.id === peerId)) {
          const used = new Set(this.room.players.map((p) => p.color));
          const color = PLAYER_COLORS.find((c) => !used.has(c)) || PLAYER_COLORS[this.room.players.length % PLAYER_COLORS.length];
          this.room.players.push({
            id: peerId,
            name: sanitizeName(msg.playerName, `Player ${this.room.players.length + 1}`),
            color,
            ready: true,
            isHost: false,
          });
          this.room.lastEvent = { type: 'joined', text: `${sanitizeName(msg.playerName, 'Guest')} joined via P2P!` };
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
          players: [{
            id: this.hostId,
            name: sanitizeName(msg.playerName, 'Host'),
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
        const game = getGame(msg.gameId);
        if (!game || game.status !== 'playable') return;
        this.room.gameId = game.id;
        this.room.maxPlayers = game.maxPlayers;
        this.room.phase = 'lobby';
        this.room.gameState = null;
        this._broadcast();
        break;
      }
      case MSG.START_GAME: {
        if (!this.room) return;
        const game = getGame(this.room.gameId);
        if (this.room.players.length < game.minPlayers) {
          this.onLocalEvent({ type: MSG.ERROR, message: `Need at least ${game.minPlayers} players.` });
          return;
        }
        this.room.gameState = game.engine.createInitialState(this.room.players.slice(0, game.maxPlayers));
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
      case MSG.REMATCH: {
        if (!this.room) return;
        const game = getGame(this.room.gameId);
        const opts = this.room.gameId === 'tictactoe' && this.room.gameState
          ? { scores: this.room.gameState.scores, swapStarter: true }
          : {};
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
