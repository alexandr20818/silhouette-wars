export function read(k, d) {
  try {
    return JSON.parse(localStorage.getItem('sw2-' + k)) ?? d;
  } catch {
    return d;
  }
}
export function save(k, v) {
  try {
    localStorage.setItem('sw2-' + k, JSON.stringify(v));
  } catch {}
}
const language = new URLSearchParams(location.search).get('lang');
if (['ru', 'en'].includes(language)) {
  save('language', language);
  const url = new URL(location.href);
  url.searchParams.delete('lang');
  try { history.replaceState(null, '', url); } catch {}
}
export const ru = (['ru', 'en'].includes(language) ? language : read('language', location.protocol === 'file:' ? 'ru' : 'en')) === 'ru',
  t = (en, ruText) => (ru ? ruText : en);
document.documentElement.lang = ru ? 'ru' : 'en';
let enabled = read('sound', true),
  volume = Math.max(0, Math.min(100, Number(read('musicVolume', 55)) || 0)),
  ctx,
  track = 'menu',
  unlocked = false;

// Two bars at 80 and 96 BPM. Keep the intro on first play, then skip the
// portion already heard in the crossfade. The audio clock handles every wrap.
const overlaps = { menu: 6, battle: 5 };
function blendLoop(buffer, seconds) {
  const frames = Math.min(Math.round(seconds * buffer.sampleRate), Math.floor(buffer.length / 2));
  const tail = buffer.length - frames;
  for (let channel = 0; channel < buffer.numberOfChannels; channel++) {
    const samples = buffer.getChannelData(channel);
    for (let i = 0; i < frames; i++) {
      const angle = (Math.PI / 2) * i / (frames - 1);
      samples[tail + i] = samples[tail + i] * Math.cos(angle) + samples[i] * Math.sin(angle);
    }
  }
  return frames / buffer.sampleRate;
}

function loopPlayer(url, gain, seconds) {
  let source, fallback, started, offset = 0;
  const ready = fetch(url)
    .then(response => {
      if (!response.ok) throw Error('Music unavailable');
      return response.arrayBuffer();
    })
    .then(data => ctx.decodeAudioData(data))
    .then(buffer => ({ buffer, loopStart: blendLoop(buffer, seconds) }))
    .catch(() => {
      // Some local file origins allow media playback but disallow fetch.
      fallback = new Audio(url);
      fallback.loop = true;
      ctx.createMediaElementSource(fallback).connect(gain);
    });
  return {
    loop: true,
    paused: true,
    async play() {
      this.paused = false;
      const decoded = await ready;
      if (this.paused || source) return;
      if (fallback) {
        try { await fallback.play(); } catch { this.paused = true; }
        return;
      }
      source = ctx.createBufferSource();
      source.buffer = decoded.buffer;
      source.loop = true;
      source.loopStart = decoded.loopStart;
      source.loopEnd = decoded.buffer.duration;
      source.connect(gain);
      started = ctx.currentTime;
      source.start(started, offset);
    },
    pause() {
      this.paused = true;
      fallback?.pause();
      if (!source) return;
      const { loopStart, loopEnd } = source;
      offset += ctx.currentTime - started;
      if (offset >= loopEnd) offset = loopStart + (offset - loopStart) % (loopEnd - loopStart);
      source.stop();
      source.disconnect();
      source = null;
    },
  };
}

const songs = new Map();
function song(name) {
  if (songs.has(name)) return songs.get(name);
  const url = globalThis.offlineAssets?.[name + '.mp3'] || './assets/' + name + '.mp3';
  let gain, player;
  if (window.AudioContext) {
    ctx ??= new AudioContext();
    gain = ctx.createGain();
    gain.gain.value = 0;
    gain.connect(ctx.destination);
  }
  if (gain && overlaps[name]) player = loopPlayer(url, gain, overlaps[name]);
  else {
    player = new Audio(url);
    player.loop = Boolean(overlaps[name]);
    if (gain) ctx.createMediaElementSource(player).connect(gain);
    else player.volume = 0;
  }
  const entry = { player, level: gain?.gain };
  songs.set(name, entry);
  return entry;
}
function fade(entry, target, seconds) {
  clearTimeout(entry.stop);
  const { player, level } = entry;
  if (level) {
    level.cancelScheduledValues(ctx.currentTime);
    level.setTargetAtTime(target, ctx.currentTime, seconds / 5);
  } else player.volume = target;
  if (!target) entry.stop = setTimeout(() => player.pause(), seconds * 1000);
}
function silence() {
  for (const entry of songs.values()) {
    clearTimeout(entry.stop);
    entry.player.pause();
    if (entry.level) {
      entry.level.cancelScheduledValues(ctx.currentTime);
      entry.level.value = 0;
    } else entry.player.volume = 0;
  }
}
export function music(name) {
  const changed = name !== track;
  track = name;
  if (!unlocked || !enabled || document.hidden || !volume) return;
  const entry = song(name);
  const { player } = entry;
  if (ctx?.state === 'suspended') ctx.resume().catch(() => {});
  if (!player.loop && changed) player.currentTime = 0;
  if (player.ended && !changed) return;
  if (!changed && !player.paused && entry.volume === volume) return;
  entry.volume = volume;
  for (const other of songs.values()) {
    if (other !== entry && !other.player.paused) fade(other, 0, player.loop ? 0.85 : 0.35);
  }
  // Short result cues keep their attack. The normal setting matches the old mix.
  fade(entry, (volume / 100) ** 2, changed && player.loop ? 0.85 : 0.08);
  if (player.paused) player.play().catch(() => {});
}

export function musicControl() {
  return '<label class="music-volume">' + t('Music', 'Музыка') +
    '<input type="range" min="0" max="100" value="' + volume + '">' +
    '<output>' + volume + '%</output></label>';
}
document.addEventListener('input', (e) => {
  if (!e.target.matches('.music-volume input')) return;
  volume = e.target.valueAsNumber;
  e.target.nextElementSibling.textContent = volume + '%';
  save('musicVolume', volume);
  if (volume) music(track);
  else silence();
});
function label() {
  for (const b of document.querySelectorAll('.audio')) {
    b.textContent = (enabled ? '♫  ' : '×  ') + t('Sound', 'Звук');
    b.setAttribute('aria-pressed', String(enabled));
  }
}
export function toggle() {
  enabled = !enabled;
  save('sound', enabled);
  if (enabled) {
    music(track);
    fx('stamp');
  } else silence();
  label();
}
document.addEventListener('click', (e) => {
  if (e.target.closest('.audio')) toggle();
  else if (e.target.closest('button')) fx('tap');
});
function unlock() {
  if (unlocked && !songs.get(track)?.player.paused && ctx?.state !== 'suspended') return;
  unlocked = true;
  music(track);
}
window.addEventListener('pointerdown', unlock, { once: true });
window.addEventListener('keydown', unlock);
window.addEventListener('click', unlock);
document.addEventListener('visibilitychange', () => {
  if (document.hidden) silence();
  else if (['menu', 'battle'].includes(track)) music(track);
});
label();
export function fx(kind) {
  if (!enabled || document.hidden || !window.AudioContext || !unlocked) return;
  ctx ??= new AudioContext();
  const t0 = ctx.currentTime;
  const gain = (v, d) => {
    let g = ctx.createGain();
    g.gain.setValueAtTime(v, t0);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + d);
    g.connect(ctx.destination);
    return g;
  };
  const tone = (freq, d, v, end = freq) => {
    const o = ctx.createOscillator();
    o.frequency.value = freq;
    o.frequency.exponentialRampToValueAtTime(end, t0 + d);
    o.connect(gain(v, d));
    o.start();
    o.stop(t0 + d);
  };
  if (kind === 'SHIELD') {
    tone(236, 0.42, 0.13, 78);
    tone(460, 0.26, 0.055, 181);
    return;
  }
  if (kind === 'SPEAR') {
    tone(102, 0.42, 0.12, 39);
    tone(280, 0.23, 0.05, 87);
  }
  if (kind === 'PINCER') {
    tone(780, 0.15, 0.035, 211);
    tone(436, 0.32, 0.05, 99);
  }
  if (kind === 'clang') {
    tone(82, 0.48, 0.21, 30);
    tone(340, 0.17, 0.046, 73);
  }
  if (kind === 'tick') return tone(930, 0.12, 0.064, 580);
  if (kind === 'tap') return tone(510, 0.075, 0.05, 160);
  const d = kind === 'brush' ? 0.12 : kind === 'stamp' ? 0.21 : 0.58;
  const sample = ctx.createBuffer(1, Math.floor(ctx.sampleRate * d), ctx.sampleRate);
  const a = sample.getChannelData(0);
  for (let i = 0; i < a.length; i++) a[i] = Math.random() * 2 - 1;
  const src = ctx.createBufferSource(),
    bp = ctx.createBiquadFilter();
  bp.type = 'bandpass';
  bp.frequency.value = kind === 'stamp' ? 470 : 2100;
  bp.frequency.exponentialRampToValueAtTime(190, t0 + d);
  src.buffer = sample;
  src.connect(bp);
  bp.connect(gain(kind === 'brush' ? 0.105 : 0.29, d));
  src.start();
  if (kind === 'stamp' || kind === 'clang') tone(155, 0.32, 0.28, 44);
  if (kind === 'clang') for (const f of [1327, 2142, 3851]) tone(f, d, 0.047);
}
