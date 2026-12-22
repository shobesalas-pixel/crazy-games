/**
 * LIVE Transport: Offline Pass-and-Play (single device host-authoritative loopback).
 * Runs the EXACT same protocol & game engines locally so players can play on one phone
 * or test every game rule immediately without a second device.
 */

import { BaseTransport } from './base.js';
import { MSG, generateRoomCode, sanitizeName } from '../protocol.js';
import { getGame } from '../registry.js';
import { PLAYER_COLORS } from '../games/snake_ladder.js';

export class LocalPassPlayTransport extends BaseTransport {
  constructor() {
    super('local_passplay');
    this.clientId = 'local-device';
    this.room = null;
    this.playerSeq = 1;
  }

  async connect() {
    this.connected = true;
    this.emit({ type: MSG.WELCOME, clientId: this.clientId, transport: 'local_passplay' });
    this.emit({ type: 'TRANSPORT_STATUS', status: 'connected', mode: 'local_passplay' });
  }

  async send(msg) {
    // Handle asynchronously to mimic real transport delivery order
    queueMicrotask(() => this._handle(msg));
  }

  _handle(msg) {
    switch (msg.type) {
      case MSG.CREATE_ROOM: {
        const gameId = getGame(msg.gameId)?.status === 'playable' ? msg.gameId : 'snake_ladder';
        const game = getGame(gameId);
        const hostName = sanitizeName(msg.playerName, 'Player 1');
        const p2Name = 'Player 2';
        this.room = {
          code: generateRoomCode(),
          transport: 'local_passplay',
          hostId: this.clientId,
          gameId,
          phase: 'lobby',
          players: [
            { id: 'p1', ownerId: this.clientId, name: hostName, color: PLAYER_COLORS[0], ready: true, isHost: true },
            { id: 'p2', ownerId: this.clientId, name: p2Name, color: PLAYER_COLORS[1], ready: true, isHost: false },
          ],
          maxPlayers: game.maxPlayers,
          gameState: null,
          lastEvent: null,
        };
        this.playerSeq = 2;
        this._broadcastState();
        break;
      }

      case 'LOCAL_ADD_PLAYER': {
        if (!this.room || this.room.phase !== 'lobby') return;
        const game = getGame(this.room.gameId);
        if (this.room.players.length >= game.maxPlayers) {
          this._error(`Max ${game.maxPlayers} players for ${game.name}.`);
          return;
        }
        this.playerSeq += 1;
        const idx = this.room.players.length;
        this.room.players.push({
          id: `p${this.playerSeq}`,
          ownerId: this.clientId,
          name: sanitizeName(msg.name, `Player ${idx + 1}`),
          color: PLAYER_COLORS[idx % PLAYER_COLORS.length],
          ready: true,
          isHost: false,
        });
        this._broadcastState();
        break;
      }

      case 'LOCAL_REMOVE_PLAYER': {
        if (!this.room || this.room.phase !== 'lobby') return;
        if (this.room.players.length <= 2) {
          this._error('Need at least 2 players.');
          return;
        }
        this.room.players = this.room.players.filter((p) => p.id !== msg.playerId);
        this.room.players[0].isHost = true;
        this._broadcastState();
        break;
      }

      case 'LOCAL_RENAME_PLAYER': {
        if (!this.room) return;
        const p = this.room.players.find((pl) => pl.id === msg.playerId);
        if (p) p.name = sanitizeName(msg.name, p.name);
        this._broadcastState();
        break;
      }

      case MSG.SELECT_GAME: {
        if (!this.room) return;
        const game = getGame(msg.gameId);
        if (!game || game.status !== 'playable') {
          this._error('That game is not playable yet.');
          return;
        }
        this.room.gameId = game.id;
        this.room.maxPlayers = game.maxPlayers;
        if (this.room.players.length > game.maxPlayers) {
          this.room.players = this.room.players.slice(0, game.maxPlayers);
        }
        this.room.phase = 'lobby';
        this.room.gameState = null;
        this._broadcastState();
        break;
      }

      case MSG.START_GAME: {
        if (!this.room) return;
        const game = getGame(this.room.gameId);
        if (!game || game.status !== 'playable') return;
        const players = this.room.players.slice(0, game.maxPlayers);
        this.room.gameState = game.engine.createInitialState(players);
        this.room.phase = 'playing';
        this.room.lastEvent = { type: 'start', text: `${game.name} started!` };
        this._broadcastState();
        break;
      }

      case MSG.GAME_ACTION: {
        if (!this.room || this.room.phase !== 'playing' || !this.room.gameState) return;
        const game = getGame(this.room.gameId);
        const actorId = this._resolveActivePlayerId(msg);
        const res = game.engine.applyAction(this.room.gameState, actorId, msg.action);
        if (!res.ok) {
          this._error(res.error);
          return;
        }
        this.room.gameState = res.state;
        this.room.lastEvent = res.event || null;
        this._broadcastState();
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
        this.room.lastEvent = { type: 'rematch', text: 'Rematch started!' };
        this._broadcastState();
        break;
      }

      case MSG.RETURN_LOBBY: {
        if (!this.room) return;
        this.room.phase = 'lobby';
        this.room.gameState = null;
        this._broadcastState();
        break;
      }

      case MSG.LEAVE_ROOM: {
        this.room = null;
        this.emit({ type: MSG.ROOM_STATE, room: null });
        break;
      }

      default:
        break;
    }
  }

  _resolveActivePlayerId(msg) {
    if (msg.asPlayerId) return msg.asPlayerId;
    const gs = this.room.gameState;
    if (this.room.gameId === 'snake_ladder' || this.room.gameId === 'pusoy_dos') {
      return gs.players[gs.currentTurnIndex]?.id;
    }
    if (this.room.gameId === 'chess' || this.room.gameId === 'dama') {
      return gs.players.find((p) => p.color === gs.turn)?.id;
    }
    if (this.room.gameId === 'tictactoe') {
      return gs.players[gs.turnIndex]?.id;
    }
    return this.room.players[0]?.id;
  }

  _broadcastState() {
    this.emit({
      type: MSG.ROOM_STATE,
      room: structuredClone(this.room),
    });
  }

  _error(message) {
    this.emit({ type: MSG.ERROR, message });
  }
}
