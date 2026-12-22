/**
 * Crazy Games — All-in-one Game Registry with engine auto-detection metadata.
 */

import * as snakeLadder from './games/snake_ladder.js';
import * as chess from './games/chess.js';
import * as dama from './games/dama.js';
import * as pusoyDos from './games/pusoy_dos.js';
import * as ludo from './games/ludo.js';
import * as tictactoe from './games/tictactoe.js';

export const ENGINE_PROFILES = {
  '2d-board': {
    id: '2d-board',
    label: '2D Board Engine',
    description: 'Lightweight Canvas/SVG board renderer (Snake & Ladder, Chess, Dama, Ludo, Tic-Tac-Toe).',
    recommendedStack: 'Flutter Canvas / Web SVG+Canvas',
    available: true,
  },
  'card-table': {
    id: 'card-table',
    label: 'Card Table Engine',
    description: 'Private per-player hands, host-side card filtering & poker-hand evaluator (Pusoy Dos).',
    recommendedStack: 'Host-Private State + Felt Table UI',
    available: true,
  },
  '3d-scene': {
    id: '3d-scene',
    label: '3D Scene Module',
    description: 'Optional embedded Unity/Godot module for heavy 3D physics/animations.',
    recommendedStack: 'Unity-as-a-Library / Godot Module',
    available: false,
  },
};

export const GAMES = {
  snake_ladder: {
    id: 'snake_ladder',
    name: 'Snake & Ladder',
    tagalogHint: 'Ahas at Hagdanan',
    icon: '🐍',
    accent: '#22c55e',
    engineType: '2d-board',
    minPlayers: 2,
    maxPlayers: 6,
    description: 'Roll the dice, climb ladders, dodge snakes! Exact 100 bounce rule + bonus turn on 6.',
    status: 'playable',
    engine: snakeLadder,
  },
  ludo: {
    id: 'ludo',
    name: 'Ludo',
    tagalogHint: 'Classic 4-Color Race',
    icon: '🎲',
    accent: '#f59e0b',
    engineType: '2d-board',
    minPlayers: 2,
    maxPlayers: 4,
    description: 'Race 4 tokens around the cross board! Roll 6 to launch, safe stars, capture & send home!',
    status: 'playable',
    engine: ludo,
  },
  chess: {
    id: 'chess',
    name: 'Chess',
    tagalogHint: 'Ahedres',
    icon: '♟️',
    accent: '#eab308',
    engineType: '2d-board',
    minPlayers: 2,
    maxPlayers: 2,
    description: 'Classic 2-player chess with full rule validation, castling, en passant, promotion & checkmate.',
    status: 'playable',
    engine: chess,
  },
  dama: {
    id: 'dama',
    name: 'Dama / Checkers',
    tagalogHint: 'Pinoy Dama',
    icon: '🔴',
    accent: '#f97316',
    engineType: '2d-board',
    minPlayers: 2,
    maxPlayers: 2,
    description: '8×8 Dama with mandatory capture, multi-jump chains, backward captures & flying Dama kings!',
    status: 'playable',
    engine: dama,
  },
  pusoy_dos: {
    id: 'pusoy_dos',
    name: 'Pusoy Dos',
    tagalogHint: 'Big Two PH',
    icon: '🃏',
    accent: '#a855f7',
    engineType: 'card-table',
    minPlayers: 2,
    maxPlayers: 4,
    description: 'Classic Filipino card game (3♣ low → 2♠ high). Singles, pairs, triples & 5-card poker hands with private hands!',
    status: 'playable',
    engine: pusoyDos,
  },
  tictactoe: {
    id: 'tictactoe',
    name: 'Tic-Tac-Toe',
    tagalogHint: 'Tres en Raya',
    icon: '⭕',
    accent: '#38bdf8',
    engineType: '2d-board',
    minPlayers: 2,
    maxPlayers: 2,
    description: 'Fast 2-player warm-up game with persistent scoreboard — great for testing connections.',
    status: 'playable',
    engine: tictactoe,
  },
  dice_3d: {
    id: 'dice_3d',
    name: '3D Dice Arena',
    tagalogHint: 'Optional 3D slot',
    icon: '🧊',
    accent: '#ec4899',
    engineType: '3d-scene',
    minPlayers: 2,
    maxPlayers: 6,
    description: 'Optional slot if you ever embed a Unity or Godot 3D physics mini-game later.',
    status: 'planned',
    engine: null,
  },
};

export function getGameList() {
  return Object.values(GAMES);
}

export function getPlayableGames() {
  return Object.values(GAMES).filter((g) => g.status === 'playable');
}

export function getGame(gameId) {
  return GAMES[gameId] || null;
}

export function detectEngineProfile(gameId) {
  const game = getGame(gameId);
  if (!game) return null;
  return ENGINE_PROFILES[game.engineType] || null;
}
