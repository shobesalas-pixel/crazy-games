/**
 * Crazy Games — All-in-one Game Registry (23 Playable Games!) with engine auto-detection metadata.
 */

import * as snakeLadder from './games/snake_ladder.js';
import * as ludo from './games/ludo.js';
import * as chess from './games/chess.js';
import * as dama from './games/dama.js';
import * as sungka from './games/sungka.js';
import * as connect4 from './games/connect4.js';
import * as battleship from './games/battleship.js';
import * as bingo from './games/bingo.js';
import * as hangman from './games/hangman.js';
import * as memory from './games/memory.js';
import * as lucky9 from './games/lucky9.js';
import * as trivia from './games/trivia.js';
import * as emojiQuiz from './games/emoji_quiz.js';
import * as dotsBoxes from './games/dots_boxes.js';
import * as sos from './games/sos.js';
import * as reversi from './games/reversi.js';
import * as pinoyHenyo from './games/pinoy_henyo.js';
import * as colorGame from './games/color_game.js';
import * as reactionDuel from './games/reaction_duel.js';
import * as tongits from './games/tongits.js';
import * as pusoyDos from './games/pusoy_dos.js';
import * as crazy8s from './games/crazy8s.js';
import * as tictactoe from './games/tictactoe.js';

export const ENGINE_PROFILES = {
  '2d-board': { id: '2d-board', label: '2D Board Engine', available: true },
  'card-table': { id: 'card-table', label: 'Card Table Engine', available: true },
  'party-game': { id: 'party-game', label: 'Party Engine', available: true },
  '3d-scene': { id: '3d-scene', label: '3D Scene Module', available: false },
};

export const GAMES = {
  snake_ladder: {
    id: 'snake_ladder', name: 'Snake & Ladder', tagalogHint: 'Ahas at Hagdanan', icon: '🐍', accent: '#22c55e',
    engineType: '2d-board', minPlayers: 2, maxPlayers: 6, status: 'playable', engine: snakeLadder,
    description: 'Roll the dice, climb ladders, dodge snakes! Configurable exact-100 bounce & bonus 6.',
  },
  ludo: {
    id: 'ludo', name: 'Ludo', tagalogHint: 'Classic 4-Color Race', icon: '🎲', accent: '#f59e0b',
    engineType: '2d-board', minPlayers: 2, maxPlayers: 4, status: 'playable', engine: ludo,
    description: 'Race 4 tokens around the cross board! Roll 6 to launch, safe stars, capture & send home!',
  },
  chess: {
    id: 'chess', name: 'Chess', tagalogHint: 'Ahedres', icon: '♟️', accent: '#eab308',
    engineType: '2d-board', minPlayers: 2, maxPlayers: 2, status: 'playable', engine: chess,
    description: 'Full legal moves, castling, en passant, promotion, checkmate & optional Blitz clocks!',
  },
  dama: {
    id: 'dama', name: 'Dama / Checkers', tagalogHint: 'Pinoy Dama', icon: '🔴', accent: '#f97316',
    engineType: '2d-board', minPlayers: 2, maxPlayers: 2, status: 'playable', engine: dama,
    description: 'Mandatory capture, multi-jump chains, backward capture & flying Dama kings!',
  },
  sungka: {
    id: 'sungka', name: 'Sungka', tagalogHint: 'Filipino Mancala', icon: '🐚', accent: '#d97706',
    engineType: '2d-board', minPlayers: 2, maxPlayers: 2, status: 'playable', engine: sungka,
    description: 'Iconic Pinoy shell-sowing board game! Land in your Ulo for extra turn & capture opposite (Sunog)!',
  },
  connect4: {
    id: 'connect4', name: 'Connect 4', tagalogHint: 'Four in a Row', icon: '🟡', accent: '#3b82f6',
    engineType: '2d-board', minPlayers: 2, maxPlayers: 2, status: 'playable', engine: connect4,
    description: 'Fast gravity-drop strategy — connect 4 discs horizontally, vertically, or diagonally!',
  },
  battleship: {
    id: 'battleship', name: 'Battleship', tagalogHint: 'Naval War', icon: '🚢', accent: '#0ea5e9',
    engineType: '2d-board', minPlayers: 2, maxPlayers: 2, status: 'playable', engine: battleship,
    description: 'Hide your 4-ship fleet & sink the enemy! Secret layouts protected server-side.',
  },
  bingo: {
    id: 'bingo', name: 'Pinoy Bingo', tagalogHint: 'Fiesta B-I-N-G-O', icon: '🎱', accent: '#f43f5e',
    engineType: 'party-game', minPlayers: 2, maxPlayers: 6, status: 'playable', engine: bingo,
    description: 'Family fiesta classic! Call balls 1–75, auto-daub unique 5×5 cards & shout BINGO!',
  },
  hangman: {
    id: 'hangman', name: 'Word Guess', tagalogHint: 'Pinoy Hangman', icon: '🔤', accent: '#14b8a6',
    engineType: 'party-game', minPlayers: 1, maxPlayers: 4, status: 'playable', engine: hangman,
    description: 'Guess Pinoy words (Pagkain, Lugar, Hayop, Laro, Kultura) before running out of 6 lives!',
  },
  memory: {
    id: 'memory', name: 'Memory Match', tagalogHint: 'Pairs Challenge', icon: '🧠', accent: '#8b5cf6',
    engineType: 'party-game', minPlayers: 2, maxPlayers: 4, status: 'playable', engine: memory,
    description: 'Flip & match emoji pairs on a 4×4 board — keep your turn on every match!',
  },
  pusoy_dos: {
    id: 'pusoy_dos', name: 'Pusoy Dos', tagalogHint: 'Big Two PH', icon: '🃏', accent: '#a855f7',
    engineType: 'card-table', minPlayers: 2, maxPlayers: 4, status: 'playable', engine: pusoyDos,
    description: 'Classic Filipino card game (3♣ low → 2♠ high). Private hands & 5-card poker combos!',
  },
  crazy8s: {
    id: 'crazy8s', name: 'Crazy 8s', tagalogHint: 'Uno-style Cards', icon: '🌈', accent: '#ec4899',
    engineType: 'card-table', minPlayers: 2, maxPlayers: 4, status: 'playable', engine: crazy8s,
    description: 'Uno-style action cards! Skip, Reverse, +2 (stackable!), & Wild 8 color picker!',
  },
  tictactoe: {
    id: 'tictactoe', name: 'Tic-Tac-Toe', tagalogHint: 'Tres en Raya', icon: '⭕', accent: '#38bdf8',
    engineType: '2d-board', minPlayers: 2, maxPlayers: 2, status: 'playable', engine: tictactoe,
    description: 'Fast 2-player warm-up game with persistent scoreboard — unbeatable Hard AI bot!',
  },
  lucky9: {
    id: 'lucky9', name: 'Lucky 9', tagalogHint: 'Reunion Card Game', icon: '9️⃣', accent: '#f59e0b',
    engineType: 'card-table', minPlayers: 2, maxPlayers: 6, status: 'playable', engine: lucky9,
    description: 'Closest to 9 wins! Natural 9 beats all, draw max 1 extra card — private hands!',
  },
  trivia: {
    id: 'trivia', name: 'Pinoy Trivia', tagalogHint: 'PH Quiz Show', icon: '❓', accent: '#22d3ee',
    engineType: 'party-game', minPlayers: 1, maxPlayers: 6, status: 'playable', engine: trivia,
    description: '8-round PH History, Pagkain, Lugar, Sports & Pop Culture quiz with streak bonuses!',
  },
  emoji_quiz: {
    id: 'emoji_quiz', name: 'Emoji Quiz', tagalogHint: 'Pinoy Clue Game', icon: '😎', accent: '#fb7185',
    engineType: 'party-game', minPlayers: 1, maxPlayers: 6, status: 'playable', engine: emojiQuiz,
    description: 'Decode funny emoji clues for Pinoy foods, places, street games & animals!',
  },
  dots_boxes: {
    id: 'dots_boxes', name: 'Dots & Boxes', tagalogHint: 'Notebook Classic', icon: '⬜', accent: '#10b981',
    engineType: '2d-board', minPlayers: 2, maxPlayers: 4, status: 'playable', engine: dotsBoxes,
    description: 'Connect dots to close boxes — each completed box scores +1 & grants another turn!',
  },
  sos: {
    id: 'sos', name: 'SOS', tagalogHint: 'S-O-S Grid Battle', icon: '🆘', accent: '#6366f1',
    engineType: '2d-board', minPlayers: 2, maxPlayers: 4, status: 'playable', engine: sos,
    description: 'Pick S or O on a 5×5 grid! Spell S-O-S in any line to score & go again!',
  },
  reversi: {
    id: 'reversi', name: 'Reversi', tagalogHint: 'Othello Flip', icon: '⚫', accent: '#14b8a6',
    engineType: '2d-board', minPlayers: 2, maxPlayers: 2, status: 'playable', engine: reversi,
    description: 'Flank your opponent discs to flip them your color! Animated flips & corner strategy!',
  },
  pinoy_henyo: {
    id: 'pinoy_henyo', name: 'Pinoy Henyo', tagalogHint: 'Charades / Oo-Hindi', icon: '🤔', accent: '#f97316',
    engineType: 'party-game', minPlayers: 2, maxPlayers: 6, status: 'playable', engine: pinoyHenyo,
    description: 'Classic Pinoy guessing party game! 90s timer with OO / HINDI / PWEDE clue buttons!',
  },
  color_game: {
    id: 'color_game', name: 'Color Game', tagalogHint: 'Perya Fiesta Dice', icon: '🎨', accent: '#e11d48',
    engineType: 'party-game', minPlayers: 2, maxPlayers: 6, status: 'playable', engine: colorGame,
    description: 'Iconic Pinoy perya 3-dice color betting game with free virtual chips & spin animations!',
  },
  reaction_duel: {
    id: 'reaction_duel', name: 'Reaction Duel', tagalogHint: 'Tap Race Reflex', icon: '⚡', accent: '#eab308',
    engineType: 'party-game', minPlayers: 2, maxPlayers: 2, status: 'playable', engine: reactionDuel,
    description: 'Real-time reflex duel! Wait for GREEN and tap first — Best of 3 wins!',
  },
  tongits: {
    id: 'tongits', name: 'Tong-its', tagalogHint: 'Pinoy Rummy', icon: '🂡', accent: '#a855f7',
    engineType: 'card-table', minPlayers: 2, maxPlayers: 3, status: 'playable', engine: tongits,
    description: 'Classic Pinoy rummy! Draw, meld 3+ sets/runs, discard lowest deadwood & shout TONG-ITS!',
  },
  dice_3d: {
    id: 'dice_3d', name: '3D Dice Arena', tagalogHint: 'Optional 3D slot', icon: '🧊', accent: '#ec4899',
    engineType: '3d-scene', minPlayers: 2, maxPlayers: 6, status: 'planned', engine: null,
    description: 'Optional slot if you ever embed a Unity or Godot 3D physics mini-game later.',
  },
};

export function getGameList() { return Object.values(GAMES); }
export function getPlayableGames() { return Object.values(GAMES).filter((g) => g.status === 'playable'); }
export function getGame(gameId) { return GAMES[gameId] || null; }
export function detectEngineProfile(gameId) {
  const game = getGame(gameId);
  return game ? ENGINE_PROFILES[game.engineType] || null : null;
}
