import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import crypto from 'node:crypto';

import { createHubServer } from '../server/server.js';
import { encodeFrame } from '../server/ws.js';
import { MSG } from '../public/shared/protocol.js';
import { EmbeddedP2PHost } from '../public/shared/transports/p2p_host.js';

/** Tiny masked RFC 6455 test client using built-in Node.js modules */
function connectClient(port) {
  return new Promise((resolve, reject) => {
    const key = crypto.randomBytes(16).toString('base64');
    const req = http.request({
      hostname: '127.0.0.1',
      port,
      path: '/ws',
      headers: {
        Connection: 'Upgrade',
        Upgrade: 'websocket',
        'Sec-WebSocket-Key': key,
        'Sec-WebSocket-Version': '13',
      },
    });

    req.on('upgrade', (_res, socket, head) => {
      let buf = head && head.length ? Buffer.from(head) : Buffer.alloc(0);
      const queue = [];
      const waiters = [];

      const pushMsg = (msg) => {
        if (waiters.length > 0) waiters.shift()(msg);
        else queue.push(msg);
      };

      const parse = () => {
        while (buf.length >= 2) {
          let len = buf[1] & 0x7f;
          let off = 2;
          if (len === 126) {
            if (buf.length < 4) return;
            len = buf.readUInt16BE(2);
            off = 4;
          } else if (len === 127) {
            if (buf.length < 10) return;
            len = Number(buf.readBigUInt64BE(2));
            off = 10;
          }
          if (buf.length < off + len) return;
          const op = buf[0] & 0x0f;
          const payload = buf.subarray(off, off + len);
          buf = buf.subarray(off + len);
          if (op === 0x1) pushMsg(JSON.parse(payload.toString('utf8')));
        }
      };

      socket.on('error', () => {});
      socket.on('data', (chunk) => {
        buf = Buffer.concat([buf, chunk]);
        parse();
      });
      parse();

      const send = (obj) => {
        const data = Buffer.from(JSON.stringify(obj), 'utf8');
        const mask = crypto.randomBytes(4);
        const masked = Buffer.alloc(data.length);
        for (let i = 0; i < data.length; i++) masked[i] = data[i] ^ mask[i & 3];
        let header;
        if (data.length < 126) {
          header = Buffer.from([0x81, 0x80 | data.length]);
        } else {
          header = Buffer.alloc(4);
          header[0] = 0x81;
          header[1] = 0x80 | 126;
          header.writeUInt16BE(data.length, 2);
        }
        socket.write(Buffer.concat([header, mask, masked]));
      };

      const nextMessage = (predicate, timeoutMs = 2000) => {
        const matchIdx = queue.findIndex((m) => !predicate || predicate(m));
        if (matchIdx !== -1) {
          return Promise.resolve(queue.splice(matchIdx, 1)[0]);
        }
        return new Promise((res, rej) => {
          const timer = setTimeout(() => rej(new Error('Timed out waiting for WS message')), timeoutMs);
          const check = (m) => {
            if (!predicate || predicate(m)) {
              clearTimeout(timer);
              res(m);
            } else {
              waiters.push(check);
            }
          };
          waiters.push(check);
        });
      };

      const close = () => {
        try {
          if (!socket.destroyed) socket.write(encodeFrame(Buffer.alloc(0), 0x8));
        } catch {}
        socket.destroy();
      };

      resolve({ send, nextMessage, close });
    });

    req.on('error', reject);
    req.end();
  });
}

test('LAN Multiplayer E2E: 3 phones join room, play Snake & Ladder, switch to Chess, sync moves', async () => {
  const { server } = createHubServer();
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const port = server.address().port;

  const p1 = await connectClient(port);
  const p2 = await connectClient(port);
  const p3 = await connectClient(port);

  try {
    const w1 = await p1.nextMessage((m) => m.type === MSG.WELCOME);
    const w2 = await p2.nextMessage((m) => m.type === MSG.WELCOME);
    await p3.nextMessage((m) => m.type === MSG.WELCOME);

    // Host creates Snake & Ladder room
    p1.send({ type: MSG.CREATE_ROOM, playerName: 'Juan', gameId: 'snake_ladder' });
    const s1 = await p1.nextMessage((m) => m.type === MSG.ROOM_STATE);
    const code = s1.room.code;
    assert.equal(code.length, 4);

    // 2 more phones join
    p2.send({ type: MSG.JOIN_ROOM, roomCode: code, playerName: 'Maria' });
    await p2.nextMessage((m) => m.type === MSG.ROOM_STATE && m.room.players.length === 2);
    p3.send({ type: MSG.JOIN_ROOM, roomCode: code, playerName: 'Pedro' });
    const lobby = await p3.nextMessage((m) => m.type === MSG.ROOM_STATE && m.room.players.length === 3);
    assert.equal(lobby.room.players.length, 3);

    // Host starts game
    p1.send({ type: MSG.START_GAME });
    const started = await p2.nextMessage((m) => m.type === MSG.ROOM_STATE && m.room.phase === 'playing');
    assert.equal(started.room.gameId, 'snake_ladder');
    assert.equal(started.room.gameState.players.length, 3);

    // Invalid out-of-turn action by p2 is rejected
    p2.send({ type: MSG.GAME_ACTION, action: { type: 'ROLL_DICE' } });
    const err = await p2.nextMessage((m) => m.type === MSG.ERROR);
    assert.match(err.message, /not your turn/i);

    // Host rolls dice -> p3 sees the synced state
    p1.send({ type: MSG.GAME_ACTION, action: { type: 'ROLL_DICE' } });
    const afterRoll = await p3.nextMessage((m) => m.type === MSG.ROOM_STATE && m.room.gameState?.rollSeq === 1);
    assert.ok(afterRoll.room.gameState.lastRoll >= 1 && afterRoll.room.gameState.lastRoll <= 6);

    // Host switches to Chess and starts a 2-player match
    p1.send({ type: MSG.SELECT_GAME, gameId: 'chess' });
    await p1.nextMessage((m) => m.type === MSG.ROOM_STATE && m.room.gameId === 'chess' && m.room.phase === 'lobby');
    p1.send({ type: MSG.START_GAME });
    const chessStart = await p2.nextMessage((m) => m.type === MSG.ROOM_STATE && m.room.phase === 'playing' && m.room.gameId === 'chess');
    assert.equal(chessStart.room.gameState.players[0].id, w1.clientId);
    assert.equal(chessStart.room.gameState.players[1].id, w2.clientId);

    // White plays e2 -> e4, Black sees e4 and replies e7 -> e5
    p1.send({ type: MSG.GAME_ACTION, action: { type: 'MOVE', from: 'e2', to: 'e4' } });
    const afterE4 = await p2.nextMessage((m) => m.type === MSG.ROOM_STATE && m.room.gameState?.moveCount === 1);
    assert.equal(afterE4.room.gameState.lastMove.notation, 'e4');

    p2.send({ type: MSG.GAME_ACTION, action: { type: 'MOVE', from: 'e7', to: 'e5' } });
    const afterE5 = await p1.nextMessage((m) => m.type === MSG.ROOM_STATE && m.room.gameState?.moveCount === 2);
    assert.equal(afterE5.room.gameState.lastMove.notation, 'e5');

    // Host switches to Pusoy Dos -> verify private hands are NEVER leaked!
    p1.send({ type: MSG.SELECT_GAME, gameId: 'pusoy_dos' });
    await p1.nextMessage((m) => m.type === MSG.ROOM_STATE && m.room.gameId === 'pusoy_dos' && m.room.phase === 'lobby');
    p1.send({ type: MSG.START_GAME });
    const pd1 = await p1.nextMessage((m) => m.type === MSG.ROOM_STATE && m.room.phase === 'playing' && m.room.gameId === 'pusoy_dos');
    const pd2 = await p2.nextMessage((m) => m.type === MSG.ROOM_STATE && m.room.phase === 'playing' && m.room.gameId === 'pusoy_dos');
    assert.equal(pd1.room.gameState.hands, undefined);
    assert.equal(pd2.room.gameState.hands, undefined);
    assert.ok(pd1.room.gameState.myHand.length >= 13);
    assert.ok(pd2.room.gameState.myHand.length >= 13);
    // Disjoint private hands
    const set1 = new Set(pd1.room.gameState.myHand.map((c) => c.id));
    for (const c of pd2.room.gameState.myHand) assert.equal(set1.has(c.id), false);

    // Quick Emoji Reaction broadcast reaches all peers in the room
    p1.send({ type: MSG.REACTION, text: 'GG!' });
    const rx = await p2.nextMessage((m) => m.type === MSG.REACTION_EVENT);
    assert.equal(rx.text, 'GG!');
    assert.equal(rx.fromName, 'Juan');

    // Mini Text Chat broadcast reaches all peers in the room
    p2.send({ type: MSG.CHAT, text: 'Tara rematch mga lodi!' });
    const chat = await p1.nextMessage((m) => m.type === MSG.CHAT_EVENT);
    assert.equal(chat.text, 'Tara rematch mga lodi!');
    assert.equal(chat.fromName, 'Maria');
  } finally {
    p1.close();
    p2.close();
    p3.close();
    await new Promise((r) => server.close(r));
  }
});

test('EmbeddedP2PHost (APK Nearby/BT): targeted private hands, chat relay & house rules', () => {
  const sentToPeers = [];
  const hostEvents = [];
  const host = new EmbeddedP2PHost(
    (peerId, obj) => sentToPeers.push({ peerId, obj }),
    (obj) => hostEvents.push(obj)
  );

  host.handleLocalCommand({ type: MSG.CREATE_ROOM, playerName: 'Host', gameId: 'crazy8s', transport: 'nearby' });
  host.handleIncomingPacket('peer_a', { type: MSG.JOIN_ROOM, playerName: 'Ana' });
  host.handleLocalCommand({ type: MSG.START_GAME, options: { stackPlusTwo: true } });

  const hostRoom = hostEvents.filter((e) => e.type === MSG.ROOM_STATE).at(-1).room;
  const peerMsg = sentToPeers.filter((x) => x.peerId === 'peer_a' && x.obj.type === MSG.ROOM_STATE).at(-1).obj.room;
  assert.equal(hostRoom.gameState.hands, undefined);
  assert.equal(peerMsg.gameState.hands, undefined);
  assert.equal(hostRoom.gameState.stackPlusTwo, true);
  assert.equal(peerMsg.gameState.stackPlusTwo, true);
  assert.equal(hostRoom.gameState.myHand.length, 7);
  assert.equal(peerMsg.gameState.myHand.length, 7);

  // Disjoint hands sent to separate peerIds
  const hIds = new Set(hostRoom.gameState.myHand.map((c) => c.id));
  for (const c of peerMsg.gameState.myHand) assert.equal(hIds.has(c.id), false);

  // Chat relay works in P2P
  host.handleIncomingPacket('peer_a', { type: MSG.CHAT, text: 'GG host!' });
  assert.equal(hostEvents.some((e) => e.type === MSG.CHAT_EVENT && e.text === 'GG host!'), true);
});
