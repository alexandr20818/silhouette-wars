/**
 * server.js — Minimal zero-dependency authoritative Node.js WebSocket + static HTTP server.
 * Clients NEVER see opponent moves until both players lock in or turn timer expires.
 * Supports: CREATE_ROOM, JOIN_ROOM (by 4-char code), QUICK_MATCH, REMATCH.
 *
 * Run: `node server.js`  (default: http://localhost:8080)
 */

import http from 'node:http';
import { startTrio, inspect, resolveTrio, suggest, sides } from './trio.js';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Duel } from './match.js';

const PORT = Number(process.env.PORT) || 8080;

const ROOT_DIR = path.dirname(fileURLToPath(import.meta.url));
const WS_GUID = '258EAFA5-E914-47DA-95CA-C5AB0DC85B11';

const MIME_TYPES = {
  '.woff2': 'font/woff2',
  '.txt': 'text/plain; charset=utf-8',
  '.mp3': 'audio/mpeg',
  '.jpg': 'image/jpeg',
  '.png': 'image/png',
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
};

// --- Minimal RFC 6455 WebSocket wrapper over raw TCP socket ---
function encodeWsFrame(text, opcode = 0x1) {
  const payload = Buffer.from(text, 'utf8');
  const len = payload.length;
  let header;
  if (len < 126) {
    header = Buffer.from([0x80 | opcode, len]);
  } else if (len < 65536) {
    header = Buffer.alloc(4);
    header[0] = 0x80 | opcode;
    header[1] = 126;
    header.writeUInt16BE(len, 2);
  } else {
    header = Buffer.alloc(10);
    header[0] = 0x80 | opcode;
    header[1] = 127;
    header.writeBigUInt64BE(BigInt(len), 2);
  }
  return Buffer.concat([header, payload]);
}

function attachWsClient(socket, onMessage, onClose) {
  let buf = Buffer.alloc(0);
  const client = {
    roomCode: null,
    player: null,
    send(obj) {
      if (!socket.destroyed) socket.write(encodeWsFrame(JSON.stringify(obj)));
    },
    close() {
      if (!socket.destroyed) socket.end(encodeWsFrame('', 0x8));
    },
  };

  socket.on('data', (chunk) => {
    buf = Buffer.concat([buf, chunk]);
    while (buf.length >= 2) {
      const opcode = buf[0] & 0x0f;
      const masked = (buf[1] & 0x80) !== 0;
      let payloadLen = buf[1] & 0x7f;
      let offset = 2;
      if (payloadLen === 126) {
        if (buf.length < 4) return;
        payloadLen = buf.readUInt16BE(2);
        offset = 4;
      } else if (payloadLen === 127) {
        if (buf.length < 10) return;
        payloadLen = Number(buf.readBigUInt64BE(2));
        offset = 10;
      }
      if (!masked || payloadLen > 4096) return socket.destroy();
      const maskLen = masked ? 4 : 0;
      if (buf.length < offset + maskLen + payloadLen) return;

      const mask = masked ? buf.subarray(offset, offset + 4) : null;
      const data = Buffer.from(buf.subarray(offset + maskLen, offset + maskLen + payloadLen));
      buf = buf.subarray(offset + maskLen + payloadLen);

      if (mask) {
        for (let i = 0; i < data.length; i++) data[i] ^= mask[i & 3];
      }
      if (opcode === 0x8) {
        socket.end();
        return;
      }
      if (opcode === 0x9) {
        socket.write(encodeWsFrame(data.toString('utf8'), 0xa)); // pong
        continue;
      }
      if (opcode === 0x1) {
        try {
          onMessage(client, JSON.parse(data.toString('utf8')));
        } catch (_) {
          // ignore malformed JSON
        }
      }
    }
  });

  socket.on('close', () => onClose(client));
  socket.on('error', () => onClose(client));
  return client;
}

// --- Authoritative Room & Matchmaking State ---
const rooms = new Map();
const queues = new Map();

function makeCode() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  do {
    code = '';
    for (let i = 0; i < 4; i++) code += chars[crypto.randomInt(chars.length)];
  } while (rooms.has(code) || triples.has(code));
  return code;
}

const triples = new Map();
function sendTrio(room) {
  for (const [i, c] of room.clients.entries())
    c.send({
      type: 'TRIO',
      code: room.code,
      player: sides[i],
      count: room.clients.length,
      state: room.state,
      locked: Object.keys(room.moves),
      deadline: room.deadline,
    });
}
function nextTrio(room, state) {
  clearTimeout(room.timer);
  room.state = state;
  room.moves = {};
  room.deadline = state.winners.length ? null : Date.now() + 30000;
  if (room.deadline)
    room.timer = setTimeout(() => {
      for (const p of sides) room.moves[p] ??= suggest(state, p);
      nextTrio(room, resolveTrio(state, room.moves));
    }, 30000);
  sendTrio(room);
}
function handleTrio(client, msg) {
  if (!client.triple) {
    if (client.roomCode || msg.type !== 'TRIO_JOIN') return;
    let code = String(msg.code || '')
      .trim()
      .toUpperCase();
    if (!code) {
      do {
        code = makeCode();
      } while (triples.has(code));
      triples.set(code, { code, clients: [], moves: {}, state: null });
    }
    const room = triples.get(code);
    if (!room || room.clients.length === 3) return client.send({ error: 'Комната не найдена или уже заполнена.' });
    client.triple = room;
    room.clients.push(client);
    if (room.clients.length === 3) nextTrio(room, startTrio());
    else sendTrio(room);
    return;
  }
  const room = client.triple,
    s = room.state;
  if (!s || triples.get(room.code) !== room) return;
  const p = sides[room.clients.indexOf(client)];
  if (s.winners.length) {
    if (msg.type === 'TRIO_AGAIN' && p === 'A') nextTrio(room, startTrio());
    return;
  }
  if (msg.type !== 'TRIO_MOVE' || s.turn !== msg.turn || room.moves[p] || inspect(s, p, msg.move).error) return;
  room.moves[p] = msg.move.slice();
  if (sides.every((side) => room.moves[side])) nextTrio(room, resolveTrio(s, room.moves));
  else sendTrio(room);
}

function handleClientMessage(c, m) {
  if (!m || typeof m.type !== 'string') return;
  if (m.type.startsWith('TRIO_')) return handleTrio(c, m);
  if (c.triple) return;
  if (c.roomCode) {
    const room = rooms.get(c.roomCode);
    if (!room || room.players[c.player] !== c) return;
    if (m.type === 'REMATCH' && room.duel?.phase === 'end') {
      room.again.add(c.player);
      if (room.again.size === 2) launch(room);
      else room.players[c.player === 'A' ? 'B' : 'A'].send({ type: 'INVITE' });
    } else room.duel?.receive(c.player, m);
    return;
  }
  if (!['QUICK_MATCH', 'CREATE_ROOM', 'JOIN_ROOM'].includes(m.type)) return;
  const quick = m.type === 'QUICK_MATCH';
  const blitz = m.blitz === true,
    quickQueue = queues.get(blitz);
  const join = m.type === 'JOIN_ROOM' || (quick && quickQueue);
  const code = join ? (quick ? quickQueue.roomCode : String(m.code).trim().toUpperCase()) : makeCode();
  const general = ['akira', 'tomoe', 'ren'].includes(m.general) ? m.general : 'akira';
  if (!join) {
    const map = ['pass', 'valley', 'river'].includes(m.map) ? m.map : 'valley';
    rooms.set(code, {
      players: { A: c },
      config: { blitz, generalA: general, map, fog: m.fog === true },
      again: new Set(),
    });
    c.roomCode = code;
    c.player = 'A';
    if (quick) queues.set(blitz, c);
    c.send({ type: 'WAIT', code });
    return;
  }
  const room = rooms.get(code);
  if (!room || room.players.B) return c.send({ type: 'MISSING' });
  if (room.players.A === queues.get(room.config.blitz)) queues.delete(room.config.blitz);
  c.player = 'B';
  c.roomCode = code;
  room.players.B = c;
  room.config.generalB = general;
  launch(room);
}
function launch(room) {
  room.again.clear();
  room.duel = new Duel({ ...room.config, seed: crypto.randomInt(256) }, (p, m) => room.players[p].send(m));
  room.duel.start();
}
function handleClientClose(client) {
  const trio = client.triple;
  if (trio && triples.get(trio.code) === trio) {
    if (!trio.state && trio.clients.length > 1) {
      trio.clients = trio.clients.filter((c) => c !== client);
      client.triple = null;
      sendTrio(trio);
    } else {
      clearTimeout(trio.timer);
      triples.delete(trio.code);
      for (const c of trio.clients) if (c !== client) c.send({ error: 'Игрок вышел. Комната закрыта.' });
    }
    return;
  }
  for (const [k, v] of queues) if (v === client) queues.delete(k);
  if (!client.roomCode) return;
  const room = rooms.get(client.roomCode);
  if (!room || room.players[client.player] !== client) return;
  room.duel?.stop();
  const other = client.player === 'A' ? room.players.B : room.players.A;
  other?.send({ type: 'OPPONENT_LEFT' });
  rooms.delete(client.roomCode);
}

// --- Static HTTP + WebSocket Upgrade Server ---
const server = http.createServer((req, res) => {
  const cleanPath = (req.url || '/').split('?')[0];
  const relPath = cleanPath === '/' ? 'index.html' : cleanPath.replace(/^\/+/, '');
  const fullPath = path.resolve(ROOT_DIR, relPath);
  if (cleanPath === '/health') return res.end('ok');
  if (
    !/^(?:(?:index|trio)\.html|(?:styles|trio|jam|legends)\.css|(?:app|engine|bot|arts|classifier|match|missions|campaign|chronicle|atlas|network|trio-ui|trio|sound|board|words|legends|puzzles)\.js|assets\/[a-zA-Z0-9-]+\.(?:png|jpg|mp3|txt|woff2))$/.test(
      relPath,
    )
  ) {
    res.writeHead(403);
    return res.end('Forbidden');
  }
  fs.readFile(fullPath, (err, data) => {
    if (err) {
      res.writeHead(404);
      return res.end('Not found');
    }
    const ext = path.extname(fullPath);
    res.writeHead(200, { 'Content-Type': MIME_TYPES[ext] || 'application/octet-stream' });
    res.end(data);
  });
});

server.on('upgrade', (req, socket) => {
  const key = req.headers['sec-websocket-key'];
  if (req.url != '/ws' || !key) return socket.destroy();
  const accept = crypto
    .createHash('sha1')
    .update(key + WS_GUID)
    .digest('base64');
  socket.write(
    `HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: ${accept}\r\n\r\n`,
  );
  attachWsClient(socket, handleClientMessage, handleClientClose);
});

server.listen(PORT, process.env.GAME_BIND || undefined, () => {
  console.log(`Silhouette Wars server listening on http://localhost:${PORT} (WS at /ws)`);
});
