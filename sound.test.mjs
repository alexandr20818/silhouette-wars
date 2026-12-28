import assert from 'node:assert/strict';
import { mock } from 'node:test';

mock.timers.enable({ apis: ['setTimeout'] });
const players = [], prefs = new Map(), listeners = {};
globalThis.location = new URL('http://localhost/');
globalThis.localStorage = { getItem: k => prefs.get(k), setItem: (k, v) => prefs.set(k, v) };
globalThis.window = globalThis.document = {
  documentElement: {}, querySelectorAll: () => [],
  addEventListener(type, f) { listeners[type] = f; },
};
globalThis.Audio = class {
  paused = true;
  currentTime = 0;
  constructor(src) { this.src = src; players.push(this); }
  async play() { this.paused = false; }
  pause() { this.paused = true; }
};
const { music, toggle, musicControl } = await import('./sound.js');
music('menu');
assert.equal(players.length, 0);
listeners.pointerdown();
const [menu] = players;
assert(menu.loop && !menu.paused);
menu.currentTime = 34;
music('battle');
const battle = players[1];
assert(battle.loop && !battle.paused);
battle.currentTime = 42;
music('battle');
mock.timers.tick(900);
assert(menu.paused);
music('win');
const win = players[2];
assert(!win.loop);
mock.timers.tick(400);
assert(battle.paused);
win.currentTime = 3;
music('battle');
assert.equal(battle.currentTime, 42);
music('win');
assert.equal(win.currentTime, 0);
music('menu');
mock.timers.tick(900);
assert(!menu.paused && menu.currentTime === 34);
assert(win.paused && battle.paused);
music('battle');
document.hidden = true;
listeners.visibilitychange();
assert(players.every(p => p.paused));
music('menu');
document.hidden = false;
listeners.visibilitychange();
assert(!menu.paused && battle.paused);
const change = valueAsNumber => listeners.input({target:{matches:()=>true, valueAsNumber, nextElementSibling:{}}});
change(0);
assert(players.every(p => p.paused));
assert.equal(prefs.get('sw2-musicVolume'), '0');
assert.match(musicControl(), /0%/);
change(50);
assert.equal(menu.volume, 0.25);
toggle();
music('battle');
assert(players.every(p => p.paused));
toggle();
mock.timers.tick(1000);
assert(!battle.paused && menu.paused && win.paused);
assert.equal(players.length, 3);
mock.timers.reset();
console.log('Music transitions, rematches, visibility and volume OK');

// Exercise the sample-accurate Web Audio path, including a pause mid-decode.
const sources = [], audioData = new Map();
const flush = () => new Promise(resolve => setImmediate(resolve));
let context, finishBattle;
globalThis.fetch = async url => ({ok: true, arrayBuffer: async () => url});
globalThis.AudioContext = window.AudioContext = class {
  currentTime = 0;
  constructor() { context = this; }
  createGain() { return { gain: { cancelScheduledValues() {}, setTargetAtTime() {} }, connect() {} }; }
  createBufferSource() {
    const node = {
      connect() {}, disconnect() {}, stop() { this.stopped = true; },
      start(time, offset) { this.offset = offset; },
    };
    sources.push(node);
    return node;
  }
  async decodeAudioData(url) {
    const menu = url.endsWith('menu.mp3');
    const length = (menu ? 96 : 160) * 100;
    const channels = [new Float32Array(length), new Float32Array(length)];
    // Separate channels isolate the incoming and outgoing gain curves.
    channels[0].fill(1, 0, length / 2);
    channels[1].fill(1, length / 2);
    audioData.set(url, channels);
    if (!menu) await new Promise(resolve => { finishBattle = resolve; });
    return { sampleRate: 100, duration: length / 100, length, numberOfChannels: 2, getChannelData: i => channels[i] };
  }
};
const mixed = await import('./sound.js?web-audio');
listeners.pointerdown();
await flush();
function verifyLoop(node, name, overlap, end) {
  assert(node.loop);
  assert.equal(node.loopStart, overlap);
  assert.equal(node.loopEnd, end);
  const [head, tail] = audioData.get('./assets/' + name + '.mp3');
  const from = (end - overlap) * 100;
  assert.equal(head[from], 0);
  assert.equal(tail[from], 1);
  assert.equal(head.at(-1), head[overlap * 100]);
  assert(Math.abs(tail.at(-1)) < 1e-6);
  for (let i = from; i < head.length; i++) {
    assert(Math.abs(head[i] ** 2 + tail[i] ** 2 - 1) < 1e-6);
    if (i > from) assert(head[i] >= head[i - 1] && tail[i] <= tail[i - 1]);
  }
}
verifyLoop(sources[0], 'menu', 6, 96);
assert.equal(sources[0].offset, 0);
context.currentTime = 96 + 90 * 2 + 2.25;
document.hidden = true;
listeners.visibilitychange();
assert(sources[0].stopped);
document.hidden = false;
listeners.visibilitychange();
await flush();
assert.equal(sources[1].offset, 8.25);
mixed.music('battle');
await flush();
document.hidden = true;
listeners.visibilitychange();
finishBattle();
await flush();
assert.equal(sources.length, 2);
document.hidden = false;
listeners.visibilitychange();
await flush();
verifyLoop(sources[2], 'battle', 5, 160);
console.log('Web Audio crossfades, loop offsets and background loading OK');
