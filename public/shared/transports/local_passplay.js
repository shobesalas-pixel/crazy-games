/**
 * LIVE Transport: Offline Solo vs AI Bot (Easy / Normal / Hard) & Pass-and-Play.
 * Runs the exact same host-authoritative protocol & game engines locally inside the device.
 */

import { BaseTransport } from './base.js';
import { MSG, generateRoomCode, sanitizeName } from '../protocol.js';
import { getGame } from '../registry.js';
import { PLAYER_COLORS } from '../games/snake_ladder.js';
import { chooseBotAction, BOT_NAMES } from '../ai/bots.js';
import { getSettings } from '../audio.js';

export class LocalPassPlayTransport extends BaseTransport {
  constructor() {
    super('local_passplay');
    this.clientId = 'local-device';
    this.room = null;
    this.playerSeq = 1;
    this._botTimer = null;
    this._undoStack = [];
  }

  async connect() {
    this.connected = true;
    this.emit({ type: MSG.WELCOME, clientId: this.clientId, transport: 'local_passplay' });
    this.emit({ type: 'TRANSPORT_STATUS', status: 'connected', mode: 'local_passplay' });
  }

  async disconnect() {
    this._clearBotTimer();
    this.connected = false;
  }

  _clearBotTimer() {
    if (this._botTimer) {
      clearTimeout(this._botTimer);
      this._botTimer = null;
    }
  }

  async send(msg) {
    queueMicrotask(() => this._handle(msg));
  }

  _handle(msg) {
    switch (msg.type) {
      case MSG.CREATE_ROOM: {
        this._clearBotTimer();
        const gameId = getGame(msg.gameId)?.status === 'playable' ? msg.gameId : 'snake_ladder';
        const game = getGame(gameId);
        const hostName = sanitizeName(msg.playerName, 'Player 1');
        const vsBot = Boolean(msg.vsBot);
        const botLevel = msg.botLevel || 'normal';

        this.room = {
          code: generateRoomCode(),
          transport: 'local_passplay',
          hostId: this.clientId,
          gameId,
          phase: 'lobby',
          players: [
            {
              id: 'p1',
              ownerId: this.clientId,
              name: hostName,
              color: PLAYER_COLORS[0],
              ready: true,
              isHost: true,
              isBot: false,
              botLevel: null,
            },
            vsBot
              ? {
                  id: 'bot_1',
                  ownerId: 'ai',
                  name: BOT_NAMES[0],
                  color: PLAYER_COLORS[1],
                  ready: true,
                  isHost: false,
                  isBot: true,
                  botLevel,
                }
              : {
                  id: 'p2',
                  ownerId: this.clientId,
                  name: 'Player 2',
                  color: PLAYER_COLORS[1],
                  ready: true,
                  isHost: false,
                  isBot: false,
                  botLevel: null,
                },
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
        const isBot = Boolean(msg.isBot);
        const botLevel = isBot ? (msg.botLevel || 'normal') : null;
        const usedBotNames = new Set(this.room.players.filter((p) => p.isBot).map((p) => p.name));
        const freeBotName = BOT_NAMES.find((n) => !usedBotNames.has(n)) || `Bot ${this.playerSeq}`;

        this.room.players.push({
          id: isBot ? `bot_${this.playerSeq}` : `p${this.playerSeq}`,
          ownerId: isBot ? 'ai' : this.clientId,
          name: isBot ? freeBotName : sanitizeName(msg.name, `Player ${idx + 1}`),
          color: PLAYER_COLORS[idx % PLAYER_COLORS.length],
          ready: true,
          isHost: false,
          isBot,
          botLevel,
        });
        this._broadcastState();
        break;
      }

      case 'LOCAL_SET_BOT_LEVEL': {
        if (!this.room) return;
        const p = this.room.players.find((pl) => pl.id === msg.playerId && pl.isBot);
        if (p) {
          p.botLevel = msg.botLevel || 'normal';
          this._broadcastState();
        }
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

      case MSG.SELECT_GAME: {
        if (!this.room) return;
        this._clearBotTimer();
        if (msg.gameId === 'retro_ppsspp') {
          this.room.gameId = 'retro_ppsspp';
          this.room.maxPlayers = 4;
          this.room.phase = 'lobby';
          this.room.gameState = null;
          this._broadcastState();
          break;
        }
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

      case 'RETRO_SELECT_ROM': {
        if (!this.room) return;
        this.room.retroFileName = String(msg.fileName || '').slice(0, 120);
        this.room.retroTitle = String(msg.title || msg.fileName || '').slice(0, 80);
        this._broadcastState();
        break;
      }

      case MSG.START_GAME: {
        if (!this.room) return;
        this._clearBotTimer();
        const game = getGame(this.room.gameId);
        if (!game || game.status !== 'playable') return;
        const players = this.room.players.slice(0, game.maxPlayers);
        const opts = msg.options && typeof msg.options === 'object' ? msg.options : {};
        this.room.houseOpts = opts;
        this._undoStack = [];
        this.room.gameState = game.engine.createInitialState(players, opts);
        this._attachBotFlags(this.room.gameState, players);
        this.room.phase = 'playing';
        this.room.lastEvent = { type: 'start', text: `${game.name} started!` };
        this._broadcastState();
        this._maybeScheduleBotTurn();
        break;
      }

      case MSG.GAME_ACTION: {
        if (!this.room || this.room.phase !== 'playing' || !this.room.gameState) return;
        const activeMeta = this._resolveActivePlayerMeta();
        if (activeMeta?.isBot && !msg._fromBot) {
          this._error('Wait for the AI Bot to finish its move.');
          return;
        }
        const game = getGame(this.room.gameId);
        const actorId = msg.asPlayerId || activeMeta?.id;
        const res = game.engine.applyAction(this.room.gameState, actorId, msg.action);
        if (!res.ok) {
          this._error(res.error);
          return;
        }
        if (this.room.gameId === 'chess' || this.room.gameId === 'dama') {
          this._undoStack.push(structuredClone(this.room.gameState));
          if (this._undoStack.length > 20) this._undoStack.shift();
        }
        this.room.gameState = res.state;
        this._attachBotFlags(this.room.gameState, this.room.players);
        this.room.lastEvent = res.event || null;
        this._broadcastState();
        this._maybeScheduleBotTurn();
        break;
      }

      case 'LOCAL_UNDO': {
        if (!this.room || !this._undoStack.length) {
          this._error('Nothing to undo yet.');
          return;
        }
        this._clearBotTimer();
        // Pop back to player's turn (undo bot move + player move if playing vs bot)
        let prev = this._undoStack.pop();
        if (this._undoStack.length > 0 && this.room.players.some((p) => p.isBot)) {
          const maybeMeta = this.room.players.find((p) => p.color === prev.turn || p.id === prev.players?.find((x) => x.color === prev.turn)?.id);
          if (maybeMeta?.isBot) prev = this._undoStack.pop();
        }
        this.room.gameState = prev;
        this._attachBotFlags(this.room.gameState, this.room.players);
        this.room.lastEvent = { type: 'undo', text: 'Move undone!' };
        this._broadcastState();
        break;
      }

      case MSG.REMATCH: {
        if (!this.room) return;
        this._clearBotTimer();
        const game = getGame(this.room.gameId);
        const opts =
          this.room.gameId === 'tictactoe' && this.room.gameState
            ? { scores: this.room.gameState.scores, swapStarter: true }
            : (this.room.houseOpts || {});
        const players = this.room.players.slice(0, game.maxPlayers);
        this._undoStack = [];
        this.room.gameState = game.engine.createInitialState(players, opts);
        this._attachBotFlags(this.room.gameState, players);
        this.room.phase = 'playing';
        this.room.lastEvent = { type: 'rematch', text: 'Rematch started!' };
        this._broadcastState();
        this._maybeScheduleBotTurn();
        break;
      }

      case MSG.CHAT: {
        if (!this.room) return;
        const sender = this.room.players[0];
        this.emit({
          type: MSG.CHAT_EVENT,
          fromId: sender?.id || 'p1',
          fromName: sender?.name || 'Player 1',
          avatarEmoji: sender?.avatarEmoji || '👑',
          text: String(msg.text || '').trim().slice(0, 120),
          ts: Date.now(),
        });
        break;
      }

      case MSG.REACTION: {
        if (!this.room) return;
        const sender = this.room.players[0];
        this.emit({
          type: MSG.REACTION_EVENT,
          fromId: sender?.id || 'p1',
          fromName: sender?.name || 'Player 1',
          avatarEmoji: sender?.avatarEmoji || '👑',
          text: String(msg.text || '').slice(0, 14),
          ts: Date.now(),
        });
        break;
      }

      case MSG.RETURN_LOBBY: {
        if (!this.room) return;
        this._clearBotTimer();
        this.room.phase = 'lobby';
        this.room.gameState = null;
        this._broadcastState();
        break;
      }

      case MSG.LEAVE_ROOM: {
        this._clearBotTimer();
        this.room = null;
        this.emit({ type: MSG.ROOM_STATE, room: null });
        break;
      }

      case 'LOCAL_RESTORE_ROOM': {
        this._clearBotTimer();
        if (!msg.room) return;
        this.room = structuredClone(msg.room);
        this._broadcastState();
        this._maybeScheduleBotTurn();
        break;
      }

      default:
        break;
    }
  }

  _attachBotFlags(gs, roomPlayers) {
    if (!gs?.players) return;
    const map = new Map(roomPlayers.map((p) => [p.id, p]));
    gs.players.forEach((p) => {
      const m = map.get(p.id);
      if (m) {
        p.isBot = Boolean(m.isBot);
        p.botLevel = m.botLevel || null;
      }
    });
  }

  _resolveActivePlayerMeta() {
    const gs = this.room?.gameState;
    if (!gs) return null;
    let activeId = null;
    if (this.room.gameId === 'snake_ladder' || this.room.gameId === 'pusoy_dos' || this.room.gameId === 'ludo' || this.room.gameId === 'crazy8s' || this.room.gameId === 'bingo' || this.room.gameId === 'lucky9') {
      activeId = gs.players[gs.currentTurnIndex]?.id;
    } else if (this.room.gameId === 'chess' || this.room.gameId === 'dama') {
      activeId = gs.players.find((p) => p.color === gs.turn)?.id;
    } else if (
      this.room.gameId === 'tictactoe' ||
      this.room.gameId === 'connect4' ||
      this.room.gameId === 'sungka' ||
      this.room.gameId === 'battleship' ||
      this.room.gameId === 'hangman' ||
      this.room.gameId === 'memory' ||
      this.room.gameId === 'trivia' ||
      this.room.gameId === 'emoji_quiz' ||
      this.room.gameId === 'dots_boxes' ||
      this.room.gameId === 'sos' ||
      this.room.gameId === 'reversi' ||
      this.room.gameId === 'pinoy_henyo' ||
      this.room.gameId === 'color_game' ||
      this.room.gameId === 'reaction_duel'
    ) {
      activeId = gs.players[gs.turnIndex]?.id;
    } else if (this.room.gameId === 'tongits') {
      activeId = gs.players[gs.currentTurnIndex]?.id;
    }
    return this.room.players.find((p) => p.id === activeId) || null;
  }

  _maybeScheduleBotTurn() {
    this._clearBotTimer();
    if (!this.room || this.room.phase !== 'playing' || !this.room.gameState) return;
    if (this.room.gameState.status !== 'playing') return;

    const active = this._resolveActivePlayerMeta();
    if (!active || !active.isBot) return;

    const baseDelay = getSettings().botSpeedMs || 560;
    const delay = this.room.gameId === 'chess' || this.room.gameId === 'dama' ? baseDelay + 80 : baseDelay;
    this._botTimer = setTimeout(() => {
      if (!this.room || this.room.phase !== 'playing' || this.room.gameState?.status !== 'playing') return;
      const cur = this._resolveActivePlayerMeta();
      if (!cur || !cur.isBot) return;
      const action = chooseBotAction(this.room.gameId, this.room.gameState, cur.id, cur.botLevel || 'normal');
      if (action) {
        this._handle({ type: MSG.GAME_ACTION, action, asPlayerId: cur.id, _fromBot: true });
      }
    }, delay);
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
