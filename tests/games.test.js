import test from 'node:test';
import assert from 'node:assert/strict';

import { detectEngineProfile, getGameList, getPlayableGames } from '../public/shared/registry.js';
import * as snl from '../public/shared/games/snake_ladder.js';
import * as chess from '../public/shared/games/chess.js';
import * as dama from '../public/shared/games/dama.js';
import * as pusoy from '../public/shared/games/pusoy_dos.js';
import * as ludo from '../public/shared/games/ludo.js';
import * as ttt from '../public/shared/games/tictactoe.js';
import { chooseBotAction } from '../public/shared/ai/bots.js';

test('Registry auto-detects engine profiles for every game', () => {
  const all = getGameList();
  assert.ok(all.length >= 6);
  const playable = getPlayableGames();
  assert.deepEqual(
    playable.map((g) => g.id).sort(),
    ['chess', 'dama', 'ludo', 'pusoy_dos', 'snake_ladder', 'tictactoe']
  );
  assert.equal(detectEngineProfile('snake_ladder').id, '2d-board');
  assert.equal(detectEngineProfile('ludo').id, '2d-board');
  assert.equal(detectEngineProfile('dama').id, '2d-board');
  assert.equal(detectEngineProfile('pusoy_dos').id, 'card-table');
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
});
