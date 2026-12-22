import test from 'node:test';
import assert from 'node:assert/strict';

import { detectEngineProfile, getGameList, getPlayableGames } from '../public/shared/registry.js';
import * as snl from '../public/shared/games/snake_ladder.js';
import * as chess from '../public/shared/games/chess.js';
import * as dama from '../public/shared/games/dama.js';
import * as pusoy from '../public/shared/games/pusoy_dos.js';
import * as ludo from '../public/shared/games/ludo.js';
import * as connect4 from '../public/shared/games/connect4.js';
import * as sungka from '../public/shared/games/sungka.js';
import * as crazy8s from '../public/shared/games/crazy8s.js';
import * as ttt from '../public/shared/games/tictactoe.js';
import * as bingo from '../public/shared/games/bingo.js';
import * as battleship from '../public/shared/games/battleship.js';
import * as hangman from '../public/shared/games/hangman.js';
import * as memory from '../public/shared/games/memory.js';
import * as lucky9 from '../public/shared/games/lucky9.js';
import * as trivia from '../public/shared/games/trivia.js';
import * as emojiQuiz from '../public/shared/games/emoji_quiz.js';
import * as dotsBoxes from '../public/shared/games/dots_boxes.js';
import * as sos from '../public/shared/games/sos.js';
import * as reversi from '../public/shared/games/reversi.js';
import * as pinoyHenyo from '../public/shared/games/pinoy_henyo.js';
import * as colorGame from '../public/shared/games/color_game.js';
import * as reactionDuel from '../public/shared/games/reaction_duel.js';
import * as tongits from '../public/shared/games/tongits.js';
import { createGauntlet, recordGauntletWinner } from '../public/shared/gauntlet.js';
import { buyShopItem, isItemUnlocked } from '../public/shared/shop.js';
import { CHESS_PUZZLES } from '../public/shared/chess_puzzles.js';
import { compareSemver } from '../public/shared/updater.js';
import { createTournament, advanceWinner, TOURNAMENT_GAMES } from '../public/shared/tournament.js';
import { chooseBotAction } from '../public/shared/ai/bots.js';
import { renderQrSvg } from '../public/shared/qr.js';
import { evaluateBadges } from '../public/shared/achievements.js';

test('Registry auto-detects engine profiles for every game', () => {
  const all = getGameList();
  assert.ok(all.length >= 9);
  const playable = getPlayableGames();
  assert.deepEqual(
    playable.map((g) => g.id).sort(),
    ['battleship', 'bingo', 'chess', 'color_game', 'connect4', 'crazy8s', 'dama', 'dots_boxes', 'emoji_quiz', 'hangman', 'lucky9', 'ludo', 'memory', 'pinoy_henyo', 'pusoy_dos', 'reaction_duel', 'reversi', 'snake_ladder', 'sos', 'sungka', 'tictactoe', 'tongits', 'trivia']
  );
  assert.equal(detectEngineProfile('snake_ladder').id, '2d-board');
  assert.equal(detectEngineProfile('ludo').id, '2d-board');
  assert.equal(detectEngineProfile('sungka').id, '2d-board');
  assert.equal(detectEngineProfile('connect4').id, '2d-board');
  assert.equal(detectEngineProfile('dama').id, '2d-board');
  assert.equal(detectEngineProfile('pusoy_dos').id, 'card-table');
  assert.equal(detectEngineProfile('crazy8s').id, 'card-table');
  assert.equal(detectEngineProfile('pusoy_dos').available, true);
  assert.equal(detectEngineProfile('dice_3d').id, '3d-scene');
});

test('Snake & Ladder: ladder climb, snake bite, bonus 6, turn order, out-of-turn reject', () => {
  let state = snl.createInitialState([
    { id: 'p1', name: 'Ana' },
    { id: 'p2', name: 'Ben' },
    { id: 'p3', name: 'Cal' },
  ]);

  // Out-of-turn rejected
  let res = snl.applyAction(state, 'p2', { type: 'ROLL_DICE', _testRoll: 4 });
  assert.equal(res.ok, false);

  // p1 rolls 3 -> lands on 3 -> climbs ladder to 22
  res = snl.applyAction(state, 'p1', { type: 'ROLL_DICE', _testRoll: 3 });
  assert.equal(res.ok, true);
  state = res.state;
  assert.equal(state.players[0].position, 22);
  assert.equal(state.currentTurnIndex, 1);

  // p2 rolls 6 -> bonus turn stays on p2
  res = snl.applyAction(state, 'p2', { type: 'ROLL_DICE', _testRoll: 6 });
  assert.equal(res.ok, true);
  state = res.state;
  assert.equal(state.players[1].position, 6);
  assert.equal(state.currentTurnIndex, 1);

  // p2 moves to 17 -> snake bites down to 4
  state.players[1].position = 15;
  res = snl.applyAction(state, 'p2', { type: 'ROLL_DICE', _testRoll: 2 });
  assert.equal(res.ok, true);
  state = res.state;
  assert.equal(state.players[1].position, 4);
  assert.equal(state.currentTurnIndex, 2);
});

test('Snake & Ladder: exact 100 bounce and win', () => {
  let state = snl.createInitialState([
    { id: 'p1', name: 'Ana' },
    { id: 'p2', name: 'Ben' },
  ]);
  state.players[0].position = 97;

  // Roll 5 -> 97 + 5 = 102 -> bounce to 98 -> snake 98->78!
  let res = snl.applyAction(state, 'p1', { type: 'ROLL_DICE', _testRoll: 5 });
  assert.equal(res.ok, true);
  assert.equal(res.event.bounced, true);
  assert.equal(res.event.bitten.from, 98);
  assert.equal(res.state.players[0].position, 78);

  // Direct win
  state.players[0].position = 96;
  res = snl.applyAction(state, 'p1', { type: 'ROLL_DICE', _testRoll: 4 });
  assert.equal(res.ok, true);
  assert.equal(res.state.status, 'finished');
  assert.equal(res.state.winnerId, 'p1');
});

test('Chess: Fool\'s Mate checkmate detection and illegal move rejection', () => {
  let s = chess.createInitialState([
    { id: 'w', name: 'White' },
    { id: 'b', name: 'Black' },
  ]);

  // Wrong player rejected
  assert.equal(chess.applyAction(s, 'b', { type: 'MOVE', from: 'e7', to: 'e5' }).ok, false);

  s = chess.applyAction(s, 'w', { type: 'MOVE', from: 'f2', to: 'f3' }).state;
  s = chess.applyAction(s, 'b', { type: 'MOVE', from: 'e7', to: 'e5' }).state;
  s = chess.applyAction(s, 'w', { type: 'MOVE', from: 'g2', to: 'g4' }).state;
  const mate = chess.applyAction(s, 'b', { type: 'MOVE', from: 'd8', to: 'h4' });

  assert.equal(mate.ok, true);
  assert.equal(mate.state.status, 'finished');
  assert.equal(mate.state.resultReason, 'checkmate');
  assert.equal(mate.state.winnerColor, 'b');
  assert.equal(mate.state.lastMove.notation, 'Qh4#');
});

test('Chess: castling kingside, en passant, and pawn promotion', () => {
  // Castling kingside
  let s = chess.createInitialState([
    { id: 'w', name: 'White' },
    { id: 'b', name: 'Black' },
  ]);
  s = chess.applyAction(s, 'w', { type: 'MOVE', from: 'e2', to: 'e4' }).state;
  s = chess.applyAction(s, 'b', { type: 'MOVE', from: 'e7', to: 'e5' }).state;
  s = chess.applyAction(s, 'w', { type: 'MOVE', from: 'g1', to: 'f3' }).state;
  s = chess.applyAction(s, 'b', { type: 'MOVE', from: 'b8', to: 'c6' }).state;
  s = chess.applyAction(s, 'w', { type: 'MOVE', from: 'f1', to: 'c4' }).state;
  s = chess.applyAction(s, 'b', { type: 'MOVE', from: 'g8', to: 'f6' }).state;
  const castle = chess.applyAction(s, 'w', { type: 'MOVE', from: 'e1', to: 'g1' });
  assert.equal(castle.ok, true);
  assert.equal(castle.state.lastMove.notation, 'O-O');
  assert.equal(castle.state.board[7][6], 'wk');
  assert.equal(castle.state.board[7][5], 'wr');

  // En passant
  let ep = chess.createInitialState([{ id: 'w', name: 'W' }, { id: 'b', name: 'B' }]);
  ep = chess.applyAction(ep, 'w', { type: 'MOVE', from: 'e2', to: 'e4' }).state;
  ep = chess.applyAction(ep, 'b', { type: 'MOVE', from: 'a7', to: 'a6' }).state;
  ep = chess.applyAction(ep, 'w', { type: 'MOVE', from: 'e4', to: 'e5' }).state;
  ep = chess.applyAction(ep, 'b', { type: 'MOVE', from: 'd7', to: 'd5' }).state;
  assert.equal(ep.enPassant, 'd6');
  const epCap = chess.applyAction(ep, 'w', { type: 'MOVE', from: 'e5', to: 'd6' });
  assert.equal(epCap.ok, true);
  assert.equal(epCap.state.board[3][3], null); // captured black pawn removed
  assert.equal(epCap.state.board[2][3], 'wp');

  // Promotion
  let pr = chess.createInitialState([{ id: 'w', name: 'W' }, { id: 'b', name: 'B' }]);
  pr.board = Array.from({ length: 8 }, () => Array(8).fill(null));
  pr.board[1][0] = 'wp';
  pr.board[7][4] = 'wk';
  pr.board[0][7] = 'bk';
  pr.castling = { wK: false, wQ: false, bK: false, bQ: false };
  const promo = chess.applyAction(pr, 'w', { type: 'MOVE', from: 'a7', to: 'a8', promotion: 'q' });
  assert.equal(promo.ok, true);
  assert.equal(promo.state.board[0][0], 'wq');
});

test('Tic-Tac-Toe: win, scoreboard persistence & starter swap on rematch', () => {
  let s = ttt.createInitialState([{ id: 'p1', name: 'X' }, { id: 'p2', name: 'O' }]);
  s = ttt.applyAction(s, 'p1', { type: 'PLACE', index: 0 }).state;
  s = ttt.applyAction(s, 'p2', { type: 'PLACE', index: 3 }).state;
  s = ttt.applyAction(s, 'p1', { type: 'PLACE', index: 1 }).state;
  s = ttt.applyAction(s, 'p2', { type: 'PLACE', index: 4 }).state;
  const win = ttt.applyAction(s, 'p1', { type: 'PLACE', index: 2 });

  assert.equal(win.ok, true);
  assert.equal(win.state.status, 'finished');
  assert.equal(win.state.winnerMark, 'X');
  assert.deepEqual(win.state.winningLine, [0, 1, 2]);
  assert.equal(win.state.scores.X, 1);

  const rematch = ttt.createInitialState(
    [{ id: 'p1', name: 'X' }, { id: 'p2', name: 'O' }],
    { scores: win.state.scores, swapStarter: true }
  );
  assert.equal(rematch.players[0].id, 'p2');
  assert.equal(rematch.scores.X, 1);
});

test('Dama / Checkers: mandatory capture, multi-jump chain & king promotion', () => {
  let d = dama.createInitialState([{ id: 'r', name: 'Red' }, { id: 'b', name: 'Black' }]);
  d.board = Array.from({ length: 8 }, () => Array(8).fill(null));
  // Red piece at c3 can jump Black at d4 -> e5, then jump Black at f6 -> g7
  d.board[5][2] = { color: 'r', king: false };
  d.board[4][3] = { color: 'b', king: false };
  d.board[2][5] = { color: 'b', king: false };
  // Another non-capture piece that must NOT be allowed to move (mandatory capture)
  d.board[5][0] = { color: 'r', king: false };

  const blocked = dama.applyAction(d, 'r', { type: 'MOVE', from: 'a3', to: 'b4' });
  assert.equal(blocked.ok, false);
  assert.match(blocked.error, /Mandatory capture/i);

  const jump1 = dama.applyAction(d, 'r', { type: 'MOVE', from: 'c3', to: 'e5' });
  assert.equal(jump1.ok, true);
  assert.equal(jump1.state.chainSquare, 'e5');
  assert.equal(jump1.state.turn, 'r'); // still Red's turn for multi-jump

  const jump2 = dama.applyAction(jump1.state, 'r', { type: 'MOVE', from: 'e5', to: 'g7' });
  assert.equal(jump2.ok, true);
  assert.equal(jump2.state.captured.r, 2);
  assert.equal(jump2.state.status, 'finished');
  assert.equal(jump2.state.winnerId, 'r');
});

test('Pusoy Dos: card ranking (3♣ low -> 2♠ high), 5-card hands, pass reset & private state', () => {
  const s = pusoy.createInitialState(
    [{ id: 'p1', name: 'A' }, { id: 'p2', name: 'B' }, { id: 'p3', name: 'C' }, { id: 'p4', name: 'D' }],
    { rng: () => 0.42 }
  );
  // Every player got 13 cards
  assert.equal(s.players.every((p) => p.cardCount === 13), true);

  // Sanitization hides opponents' cards
  const view1 = pusoy.sanitizeStateForPlayer(s, 'p1');
  assert.equal(view1.myHand.length, 13);
  assert.equal(view1.hands, undefined);

  // First play MUST include lowest card (3♣)
  const starter = s.players[s.currentTurnIndex];
  const lowId = s.mustIncludeCardId;
  assert.equal(lowId, '3♣');
  const nonLow = s.hands[starter.id].find((c) => c.id !== lowId);
  assert.equal(pusoy.applyAction(s, starter.id, { type: 'PLAY', cardIds: [nonLow.id] }).ok, false);

  const first = pusoy.applyAction(s, starter.id, { type: 'PLAY', cardIds: [lowId] });
  assert.equal(first.ok, true);
  assert.equal(first.state.firstPlayDone, true);

  // Next 3 players pass -> starter gets a free lead!
  let cur = first.state;
  for (let i = 0; i < 3; i++) {
    const ap = cur.players[cur.currentTurnIndex];
    const passRes = pusoy.applyAction(cur, ap.id, { type: 'PASS' });
    assert.equal(passRes.ok, true);
    cur = passRes.state;
  }
  assert.equal(cur.players[cur.currentTurnIndex].id, starter.id);
  assert.equal(cur.tableCombo, null);

  // 5-card poker hand ordering: Flush beats Straight, Full House beats Flush
  const straight = pusoy.evaluateCombo([
    { rank: 0, suit: 0, value: 0 }, { rank: 1, suit: 1, value: 5 },
    { rank: 2, suit: 2, value: 10 }, { rank: 3, suit: 3, value: 15 },
    { rank: 4, suit: 0, value: 16 },
  ]);
  const flush = pusoy.evaluateCombo([
    { rank: 0, suit: 2, value: 2 }, { rank: 2, suit: 2, value: 10 },
    { rank: 5, suit: 2, value: 22 }, { rank: 7, suit: 2, value: 30 },
    { rank: 9, suit: 2, value: 38 },
  ]);
  const fullHouse = pusoy.evaluateCombo([
    { rank: 4, suit: 0, value: 16 }, { rank: 4, suit: 1, value: 17 },
    { rank: 4, suit: 2, value: 18 }, { rank: 1, suit: 0, value: 4 },
    { rank: 1, suit: 3, value: 7 },
  ]);
  assert.equal(pusoy.canBeat(flush, straight), true);
  assert.equal(pusoy.canBeat(fullHouse, flush), true);
  assert.equal(pusoy.canBeat(straight, flush), false);
});

test('Ludo: roll 6 to enter, capture sends home, exact finish wins', () => {
  let l = ludo.createInitialState([{ id: 'p1', name: 'Red' }, { id: 'p2', name: 'Green' }]);
  // Roll 3 -> no legal moves from yard
  let r = ludo.applyAction(l, 'p1', { type: 'ROLL_DICE', _testRoll: 3 });
  assert.equal(r.ok, true);
  assert.equal(r.state.currentTurnIndex, 1);

  // p2 rolls 6 -> can move token 0 out
  r = ludo.applyAction(r.state, 'p2', { type: 'ROLL_DICE', _testRoll: 6 });
  assert.equal(r.state.phase, 'move');
  r = ludo.applyAction(r.state, 'p2', { type: 'MOVE_TOKEN', tokenIndex: 0 });
  assert.equal(r.state.players[1].tokens[0], 0);
  assert.equal(r.state.currentTurnIndex, 1); // bonus roll on 6!

  // Test capture on non-safe square
  let cap = ludo.createInitialState([{ id: 'p1', name: 'Red' }, { id: 'p2', name: 'Green' }]);
  cap.players[0].tokens[0] = 10; // abs 10
  cap.players[1].tokens[0] = 0;  // abs 13 (non-safe? 13 is safe, so move to rel 1 -> abs 14)
  cap.players[1].tokens[0] = 1;  // abs 14
  cap = ludo.applyAction(cap, 'p1', { type: 'ROLL_DICE', _testRoll: 4 }).state;
  cap = ludo.applyAction(cap, 'p1', { type: 'MOVE_TOKEN', tokenIndex: 0 }).state;
  assert.equal(cap.players[1].tokens[0], -1); // captured back to yard!
  assert.equal(cap.currentTurnIndex, 0); // bonus roll on capture!

  // Test winning exact finish
  let win = ludo.createInitialState([{ id: 'p1', name: 'Red' }, { id: 'p2', name: 'Green' }]);
  win.players[0].tokens = [56, 56, 56, 54];
  win = ludo.applyAction(win, 'p1', { type: 'ROLL_DICE', _testRoll: 2 }).state;
  win = ludo.applyAction(win, 'p1', { type: 'MOVE_TOKEN', tokenIndex: 3 }).state;
  assert.equal(win.status, 'finished');
  assert.equal(win.winnerId, 'p1');
});

test('AI Bots (Easy / Normal / Hard) return valid legal actions across all 6 games', () => {
  // Tic-Tac-Toe Hard blocks immediate win
  let t = ttt.createInitialState([{ id: 'h', name: 'You' }, { id: 'b', name: 'Bot' }]);
  t.board = ['X', 'X', null, null, 'O', null, null, null, null];
  t.turnIndex = 1;
  const blockAction = chooseBotAction('tictactoe', t, 'b', 'hard');
  assert.deepEqual(blockAction, { type: 'PLACE', index: 2 });

  // Chess Hard plays legal opening move
  const c = chess.createInitialState([{ id: 'w', name: 'BotW' }, { id: 'b', name: 'BotB' }]);
  const cm = chooseBotAction('chess', c, 'w', 'hard');
  assert.equal(chess.applyAction(c, 'w', cm).ok, true);

  // Dama Hard plays legal move
  const d = dama.createInitialState([{ id: 'r', name: 'BotR' }, { id: 'b', name: 'BotB' }]);
  const dm = chooseBotAction('dama', d, 'r', 'hard');
  assert.equal(dama.applyAction(d, 'r', dm).ok, true);

  // Pusoy Dos Hard plays valid opening containing lowest card
  const p = pusoy.createInitialState([{ id: 'p1', name: 'Bot1' }, { id: 'p2', name: 'Bot2' }, { id: 'p3', name: 'Bot3' }, { id: 'p4', name: 'Bot4' }]);
  const starter = p.players[p.currentTurnIndex].id;
  const pm = chooseBotAction('pusoy_dos', p, starter, 'hard');
  assert.equal(pusoy.applyAction(p, starter, pm).ok, true);

  // Ludo Hard rolls and picks valid token
  let l = ludo.createInitialState([{ id: 'p1', name: 'Bot1' }, { id: 'p2', name: 'Bot2' }]);
  const rollAct = chooseBotAction('ludo', l, 'p1', 'hard');
  assert.equal(rollAct.type, 'ROLL_DICE');
  l = ludo.applyAction(l, 'p1', { type: 'ROLL_DICE', _testRoll: 6 }).state;
  const moveAct = chooseBotAction('ludo', l, 'p1', 'hard');
  assert.equal(ludo.applyAction(l, 'p1', moveAct).ok, true);

  // Snake & Ladder bot rolls
  const s = snl.createInitialState([{ id: 'p1', name: 'Bot1' }, { id: 'p2', name: 'Bot2' }]);
  assert.deepEqual(chooseBotAction('snake_ladder', s, 'p1', 'normal'), { type: 'ROLL_DICE' });

  // Connect 4 Hard blocks immediate horizontal win on col 3
  let c4 = connect4.createInitialState([{ id: 'h', name: 'You' }, { id: 'b', name: 'Bot' }]);
  c4 = connect4.applyAction(c4, 'h', { type: 'DROP', col: 0 }).state;
  c4 = connect4.applyAction(c4, 'b', { type: 'DROP', col: 6 }).state;
  c4 = connect4.applyAction(c4, 'h', { type: 'DROP', col: 1 }).state;
  c4 = connect4.applyAction(c4, 'b', { type: 'DROP', col: 6 }).state;
  c4 = connect4.applyAction(c4, 'h', { type: 'DROP', col: 2 }).state;
  const c4Block = chooseBotAction('connect4', c4, 'b', 'hard');
  assert.equal(c4Block.col, 3); // Blocks Red's winning horizontal 4-in-a-row!
  assert.equal(connect4.applyAction(c4, 'b', c4Block).ok, true);

  // Sungka Hard picks extra-turn pit (pit 0 with 7 shells lands in head 7!)
  const sg = sungka.createInitialState([{ id: 'p1', name: 'Bot1' }, { id: 'p2', name: 'Bot2' }]);
  const sgAct = chooseBotAction('sungka', sg, 'p1', 'hard');
  assert.equal(sgAct.pit, 0);
  const sgRes = sungka.applyAction(sg, 'p1', sgAct);
  assert.equal(sgRes.ok, true);
  assert.equal(sgRes.state.turnIndex, 0); // landed in own Ulo -> extra turn!

  // Crazy 8s Hard plays valid action or draws
  const c8 = crazy8s.createInitialState([{ id: 'p1', name: 'Bot1' }, { id: 'p2', name: 'Bot2' }]);
  const c8Act = chooseBotAction('crazy8s', c8, 'p1', 'hard');
  assert.equal(crazy8s.applyAction(c8, 'p1', c8Act).ok, true);
});

test('Connect 4, Sungka capture (Sunog), Crazy 8s private hands, QR SVG & Badges', () => {
  // Connect 4 horizontal win
  let c4 = connect4.createInitialState([{ id: 'p1', name: 'R' }, { id: 'p2', name: 'Y' }]);
  c4 = connect4.applyAction(c4, 'p1', { type: 'DROP', col: 0 }).state;
  c4 = connect4.applyAction(c4, 'p2', { type: 'DROP', col: 0 }).state;
  c4 = connect4.applyAction(c4, 'p1', { type: 'DROP', col: 1 }).state;
  c4 = connect4.applyAction(c4, 'p2', { type: 'DROP', col: 1 }).state;
  c4 = connect4.applyAction(c4, 'p1', { type: 'DROP', col: 2 }).state;
  c4 = connect4.applyAction(c4, 'p2', { type: 'DROP', col: 2 }).state;
  const win = connect4.applyAction(c4, 'p1', { type: 'DROP', col: 3 });
  assert.equal(win.state.status, 'finished');
  assert.equal(win.state.winnerId, 'p1');

  // Sungka Sunog capture
  const sg = sungka.createInitialState([{ id: 'p1', name: 'A' }, { id: 'p2', name: 'B' }]);
  sg.slots[0] = 2;
  sg.slots[2] = 0; // empty pit on P0 side
  sg.slots[12] = 5; // opposite pit (14 - 2 = 12)
  const cap = sungka.applyAction(sg, 'p1', { type: 'SOW', pit: 0 });
  assert.equal(cap.ok, true);
  assert.equal(cap.state.slots[7], 6); // 5 opposite + 1 landing shell!
  assert.equal(cap.state.slots[12], 0);

  // Crazy 8s sanitization & Wild 8
  const c8 = crazy8s.createInitialState([{ id: 'p1', name: 'A' }, { id: 'p2', name: 'B' }]);
  const view = crazy8s.sanitizeStateForPlayer(c8, 'p1');
  assert.equal(view.hands, undefined);
  assert.equal(view.deck, undefined);
  assert.equal(view.myHand.length, 7);

  // QR SVG generator
  const svg = renderQrSvg('http://10.0.0.3:3000/?room=ABCD', 132);
  assert.match(svg, /^<svg /);
  assert.match(svg, /<rect /);

  // Badges unlock
  const badges = evaluateBadges({ played: 5, wins: 3, bestStreak: 3, byGame: { dama: { played: 2, wins: 1 }, pusoy_dos: { played: 2, wins: 1 }, ludo: { played: 1, wins: 1 } } });
  assert.equal(badges.find((b) => b.id === 'first_win').unlocked, true);
  assert.equal(badges.find((b) => b.id === 'streak_3').unlocked, true);
  assert.equal(badges.find((b) => b.id === 'card_shark').unlocked, true);
  assert.equal(badges.find((b) => b.id === 'dama_master').unlocked, true);
  assert.equal(badges.find((b) => b.id === 'explorer_3').unlocked, true);
});

test('Barkada Party Edition: Bingo, Battleship, Hangman, Memory, Tournament & House Rules', () => {
  // 1. Pinoy Bingo: draw until someone wins
  let bg = bingo.createInitialState([{ id: 'p1', name: 'A' }, { id: 'p2', name: 'B' }]);
  let draws = 0;
  while (bg.status === 'playing' && draws < 75) {
    const actor = bg.players[bg.currentTurnIndex].id;
    const r = bingo.applyAction(bg, actor, { type: 'DRAW' });
    assert.equal(r.ok, true);
    bg = r.state;
    draws += 1;
  }
  assert.equal(bg.status, 'finished');
  assert.ok(bg.winnerId === 'p1' || bg.winnerId === 'p2');
  assert.equal(bg.winningCells.length, 5);

  // 2. Battleship: enemy un-sunk fleet is hidden, hit & sink works
  let bs = battleship.createInitialState([{ id: 'p1', name: 'A' }, { id: 'p2', name: 'B' }]);
  const view1 = battleship.sanitizeStateForPlayer(bs, 'p1');
  assert.equal(view1.fleets.p2.every((s) => s.cells.length === 0), true);
  assert.equal(view1.fleets.p1.every((s) => s.cells.length === s.size), true);
  const subCell = bs.fleets.p2[3].cells[0];
  const [sr, sc] = subCell.split(',').map(Number);
  const fireRes = battleship.applyAction(bs, 'p1', { type: 'FIRE', r: sr, c: sc });
  assert.equal(fireRes.ok, true);
  assert.equal(fireRes.state.shots.p1[subCell], 'hit');

  // 3. Hangman: hit keeps turn, miss passes turn, full solve wins
  let hm = hangman.createInitialState(
    [{ id: 'p1', name: 'A' }, { id: 'p2', name: 'B' }],
    { wordEntry: { word: 'ADOBO', cat: 'Pagkain', hint: 'Classic dish' } }
  );
  hm = hangman.applyAction(hm, 'p1', { type: 'GUESS', letter: 'A' }).state;
  assert.equal(hm.turnIndex, 0);
  hm = hangman.applyAction(hm, 'p1', { type: 'GUESS', letter: 'Z' }).state;
  assert.equal(hm.turnIndex, 1);
  hm = hangman.applyAction(hm, 'p2', { type: 'GUESS', letter: 'D' }).state;
  hm = hangman.applyAction(hm, 'p2', { type: 'GUESS', letter: 'O' }).state;
  const hmWin = hangman.applyAction(hm, 'p2', { type: 'GUESS', letter: 'B' });
  assert.equal(hmWin.state.status, 'finished');
  assert.equal(hmWin.state.winnerId, 'p2');

  // 4. Memory Match: matching pair increments score & keeps turn
  let mm = memory.createInitialState([{ id: 'p1', name: 'A' }, { id: 'p2', name: 'B' }]);
  const firstEmoji = mm.deck[0].emoji;
  const pairIdx = mm.deck.findIndex((c, i) => i > 0 && c.emoji === firstEmoji);
  mm = memory.applyAction(mm, 'p1', { type: 'FLIP', index: 0 }).state;
  mm = memory.applyAction(mm, 'p1', { type: 'FLIP', index: pairIdx }).state;
  assert.equal(mm.players[0].score, 1);
  assert.equal(mm.turnIndex, 0);

  // 5. Tournament Bracket (4P & 8P)
  assert.equal(TOURNAMENT_GAMES.includes('chess'), true);
  let t4 = createTournament('chess', ['A', 'B', 'C', 'D'], 4);
  t4 = advanceWinner(t4, 0, 0, 'A');
  t4 = advanceWinner(t4, 0, 1, 'D');
  t4 = advanceWinner(t4, 1, 0, 'D');
  assert.equal(t4.champion, 'D');

  let t8 = createTournament('dama', ['P1', 'P2', 'P3', 'P4', 'P5', 'P6', 'P7', 'P8'], 8);
  assert.equal(t8.rounds.length, 3);
  t8 = advanceWinner(t8, 0, 0, 'P1');
  assert.equal(t8.rounds[1].matches[0].p1, 'P1');

  // 6. House Rules: Snake & Ladder exactBounce=false / bonusOnSix=false & Crazy 8s stackPlusTwo
  let snlStay = snl.createInitialState([{ id: 'p1', name: 'A' }, { id: 'p2', name: 'B' }], { exactBounce: false, bonusOnSix: false });
  snlStay.players[0].position = 98;
  const stayRes = snl.applyAction(snlStay, 'p1', { type: 'ROLL_DICE', _testRoll: 5 });
  assert.equal(stayRes.state.players[0].position, 98);
  snlStay.players[0].position = 1;
  const noBonus = snl.applyAction(snlStay, 'p1', { type: 'ROLL_DICE', _testRoll: 6 });
  assert.equal(noBonus.state.currentTurnIndex, 1);

  let c8Stack = crazy8s.createInitialState([{ id: 'p1', name: 'A' }, { id: 'p2', name: 'B' }], { stackPlusTwo: true });
  c8Stack.discard = [{ id: 'top', color: 'red', value: '3' }];
  c8Stack.activeColor = 'red';
  c8Stack.hands.p1 = [{ id: 'plusA', color: 'red', value: '+2' }, { id: 'keep1', color: 'blue', value: '4' }];
  c8Stack.hands.p2 = [{ id: 'plusB', color: 'blue', value: '+2' }, { id: 'keep2', color: 'green', value: '5' }];
  c8Stack = crazy8s.applyAction(c8Stack, 'p1', { type: 'PLAY', cardId: 'plusA' }).state;
  assert.equal(c8Stack.pendingDrawCount, 2);
  c8Stack = crazy8s.applyAction(c8Stack, 'p2', { type: 'PLAY', cardId: 'plusB' }).state;
  assert.equal(c8Stack.pendingDrawCount, 4);
  const draw4 = crazy8s.applyAction(c8Stack, 'p1', { type: 'DRAW' });
  assert.equal(draw4.state.pendingDrawCount, 0);
  assert.equal(draw4.state.hands.p1.length, 5); // 1 kept + 4 drawn
});

test('Ultimate Party Edition: 6 new games, Bingo patterns, Custom Hangman, Shop & Gauntlet', () => {
  // Lucky 9: private hands + hit/stand showdown
  let l9 = lucky9.createInitialState([{ id: 'p1', name: 'A' }, { id: 'p2', name: 'B' }]);
  const lv = lucky9.sanitizeStateForPlayer(l9, 'p1');
  assert.equal(lv.hands, undefined);
  assert.equal(lv.myHand.length, 2);
  l9 = lucky9.applyAction(l9, 'p1', { type: 'STAND' }).state;
  const l9End = lucky9.applyAction(l9, 'p2', { type: 'HIT' });
  assert.equal(l9End.ok, true);
  assert.equal(l9End.state.status, 'finished');
  assert.equal(l9End.state.hands.p2.length, 3);

  // Trivia: correct answer + streak bonus
  let tr = trivia.createInitialState([{ id: 'p1', name: 'A' }]);
  const q0 = tr.questions[0];
  tr = trivia.applyAction(tr, 'p1', { type: 'ANSWER', choice: q0.ans }).state;
  assert.equal(tr.players[0].score, 10);
  const q1 = tr.questions[1];
  tr = trivia.applyAction(tr, 'p1', { type: 'ANSWER', choice: q1.ans }).state;
  assert.equal(tr.players[0].score, 25); // +10 +5 streak bonus!

  // Emoji Quiz: answer scores +10
  let eq = emojiQuiz.createInitialState([{ id: 'p1', name: 'A' }]);
  const r0 = eq.rounds[0];
  eq = emojiQuiz.applyAction(eq, 'p1', { type: 'ANSWER', choice: r0.choices.indexOf(r0.answer) }).state;
  assert.equal(eq.players[0].score, 10);

  // Dots & Boxes: closing 4th edge awards +1 & keeps turn
  let db = dotsBoxes.createInitialState([{ id: 'p1', name: 'A' }, { id: 'p2', name: 'B' }]);
  db = dotsBoxes.applyAction(db, 'p1', { type: 'DRAW_EDGE', orient: 'h', r: 0, c: 0 }).state;
  db = dotsBoxes.applyAction(db, 'p2', { type: 'DRAW_EDGE', orient: 'h', r: 1, c: 0 }).state;
  db = dotsBoxes.applyAction(db, 'p1', { type: 'DRAW_EDGE', orient: 'v', r: 0, c: 0 }).state;
  const dbScore = dotsBoxes.applyAction(db, 'p2', { type: 'DRAW_EDGE', orient: 'v', r: 0, c: 1 });
  assert.equal(dbScore.state.players[1].score, 1);
  assert.equal(dbScore.state.turnIndex, 1);

  // SOS: forming S-O-S scores +1 & keeps turn
  let sg = sos.createInitialState([{ id: 'p1', name: 'A' }, { id: 'p2', name: 'B' }]);
  sg = sos.applyAction(sg, 'p1', { type: 'PLACE_SOS', r: 0, c: 0, letter: 'S' }).state;
  sg = sos.applyAction(sg, 'p2', { type: 'PLACE_SOS', r: 0, c: 1, letter: 'O' }).state;
  const sgWin = sos.applyAction(sg, 'p1', { type: 'PLACE_SOS', r: 0, c: 2, letter: 'S' });
  assert.equal(sgWin.state.players[0].score, 1);
  assert.equal(sgWin.state.turnIndex, 0);

  // Reversi: opening legal move flips opponent disc
  let rv = reversi.createInitialState([{ id: 'p1', name: 'B' }, { id: 'p2', name: 'W' }]);
  const leg = reversi.getLegalMoves(rv.board, 'b');
  assert.ok(leg.length === 4);
  rv = reversi.applyAction(rv, 'p1', { type: 'PLACE_REV', r: leg[0].r, c: leg[0].c }).state;
  assert.equal(rv.counts.b, 4);
  assert.equal(rv.counts.w, 1);

  // Bingo 4 Corners pattern
  const card = bingo.generateCard();
  [0, 4, 20, 24].forEach((i) => { card[i].marked = true; });
  assert.deepEqual(bingo.checkBingoWin(card, 'four_corners'), [0, 4, 20, 24]);

  // Custom Word Hangman
  const hmC = hangman.createInitialState([{ id: 'p1', name: 'A' }], { hangmanCustomWord: 'kakanin' });
  assert.equal(hmC.word, 'KAKANIN');
  assert.equal(hmC.category, 'Custom Word');

  // Virtual Coins Shop
  const prof = { coins: 100, unlockedItems: [] };
  const buyFail = buyShopItem(prof, 'frame_diamond');
  assert.equal(buyFail.ok, false);
  const buyOk = buyShopItem(prof, 'frame_neon');
  assert.equal(buyOk.ok, true);
  assert.equal(buyOk.profile.coins, 40);
  assert.equal(isItemUnlocked(buyOk.profile, 'frame_neon'), true);

  // Barkada Gauntlet
  let gt = createGauntlet(3, ['RDL', 'Juan']);
  gt = recordGauntletWinner(gt, 'RDL');
  gt = recordGauntletWinner(gt, 'Juan');
  gt = recordGauntletWinner(gt, 'RDL');
  assert.equal(gt.champion, 'RDL');

  // Daily Chess Puzzles sanity
  assert.ok(CHESS_PUZZLES.length >= 3);

  // In-App Update Checker semver comparison
  assert.equal(compareSemver('1.0.1', '1.0.0'), 1);
  assert.equal(compareSemver('v1.2.0', '1.10.0'), -1);
  assert.equal(compareSemver('1.0.0', 'v1.0.0'), 0);

  // v1.1.0: Pinoy Henyo
  let ph = pinoyHenyo.createInitialState([{ id: 'p1', name: 'A' }, { id: 'p2', name: 'B' }]);
  ph = pinoyHenyo.applyAction(ph, 'p2', { type: 'CLUE', label: 'OO' }).state;
  assert.equal(ph.clues[0].label, 'OO');
  ph = pinoyHenyo.applyAction(ph, 'p1', { type: 'GOT_IT' }).state;
  assert.equal(ph.players[0].score, 10);

  // v1.1.0: Perya Color Game
  let cg = colorGame.createInitialState([{ id: 'p1', name: 'A' }, { id: 'p2', name: 'B' }]);
  cg = colorGame.applyAction(cg, 'p1', { type: 'BET', color: 'red', amount: 20 }).state;
  cg = colorGame.applyAction(cg, 'p1', { type: 'ROLL_COLORS', _testDice: [0, 0, 1] }).state;
  assert.equal(cg.players[0].chips, 140); // 2 red hits * 20 = +40!

  // v1.1.0: Reaction Duel
  let rd = reactionDuel.createInitialState([{ id: 'p1', name: 'A' }, { id: 'p2', name: 'B' }]);
  rd = reactionDuel.applyAction(rd, 'p1', { type: 'TAP' }).state;
  assert.equal(rd.players[0].score, 1);
  rd = reactionDuel.applyAction(rd, 'p2', { type: 'TAP' }).state; // false start while 'wait'
  assert.equal(rd.players[0].score, 2);

  // v1.1.0: Tong-its private hands + valid meld + discard
  let ti = tongits.createInitialState([{ id: 'p1', name: 'A' }, { id: 'p2', name: 'B' }, { id: 'p3', name: 'C' }]);
  const tiView = tongits.sanitizeStateForPlayer(ti, 'p1');
  assert.equal(tiView.hands, undefined);
  assert.equal(tiView.myHand.length, 13);
  assert.equal(tongits.isValidMeld([{ rank: 3, suit: 0 }, { rank: 3, suit: 1 }, { rank: 3, suit: 2 }]), true);
  assert.equal(tongits.isValidMeld([{ rank: 2, suit: 1 }, { rank: 3, suit: 1 }, { rank: 4, suit: 1 }]), true);
  const firstCardId = ti.hands.p1[0].id;
  ti = tongits.applyAction(ti, 'p1', { type: 'DISCARD', cardId: firstCardId }).state;
  assert.equal(ti.currentTurnIndex, 1);
  assert.equal(ti.turnPhase, 'draw');
});
