'use strict';
/* Kurdish Pool Tour — an original 8-ball pool tour game. */
(() => {
// ====================== CONFIG ======================
const TW = 1000, TH = 500;           // playfield (cushion nose to cushion nose)
const R = 15;                        // ball radius
const CM = 40, SM = 31, J = 22;      // corner/side pocket mouth sizes, cushion depth
const RAIL = 84;                     // rail thickness (cushion + wood)
const RACK_H = 56;                   // space under the table for the ball-return racks
const WORLD_W = TW + RAIL * 2, WORLD_H = TH + RAIL * 2 + RACK_H;
const MAX_SPEED = 2300;
const FRIC_C = 150, FRIC_K = 0.6;    // rolling resistance: dv/dt = -(C + K v)
const BALL_E = 0.95, CUSH_E = 0.78;
const SPIN_FOLLOW = 0.6, SPIN_SIDE = 0.45;   // strength of top/back spin and side spin
const KITCHEN_X = TW * 0.25;
const HEAD = { x: TW * 0.25, y: TH / 2 }, FOOT = { x: TW * 0.73, y: TH / 2 };

const POCKETS = [
  { x: -8, y: -8, h: 37 }, { x: TW / 2, y: -18, h: 31 }, { x: TW + 8, y: -8, h: 37 },
  { x: -8, y: TH + 8, h: 37 }, { x: TW / 2, y: TH + 18, h: 31 }, { x: TW + 8, y: TH + 8, h: 37 },
];
// A ball drops once its centre is this far inside the hole edge (more than about a third of it hangs over).
const DROP_IN = R * 0.35;
const LIP_PULL = 1400;                // slow balls hanging over the edge tip into the hole
const POCKET_AIM = [
  { x: 5, y: 5 }, { x: TW / 2, y: -5 }, { x: TW - 5, y: 5 },
  { x: 5, y: TH - 5 }, { x: TW / 2, y: TH + 5 }, { x: TW - 5, y: TH - 5 },
];

// Cushion segments [x1,y1,x2,y2] incl. angled pocket jaws
const SEGS = (() => {
  const s = [], cm = CM, sm = SM, j = J;
  const top = [[cm - j, -j, cm, 0], [cm, 0, TW / 2 - sm, 0], [TW / 2 - sm, 0, TW / 2 - sm + 6, -j],
    [TW / 2 + sm - 6, -j, TW / 2 + sm, 0], [TW / 2 + sm, 0, TW - cm, 0], [TW - cm, 0, TW - cm + j, -j]];
  for (const g of top) { s.push(g); s.push([g[0], TH - g[1], g[2], TH - g[3]]); }
  const left = [[-j, cm - j, 0, cm], [0, cm, 0, TH - cm], [0, TH - cm, -j, TH - cm + j]];
  for (const g of left) { s.push(g); s.push([TW - g[0], g[1], TW - g[2], g[3]]); }
  return s;
})();

// Classic pub style: 7 red balls (1-7), 7 yellow balls (9-15) and one black ball (8).
const RED = '#c0172f', YELLOW = '#f3c21b', BLACK = '#151515';
const colorOf = n => n === 0 ? '#fbfbf2' : n === 8 ? BLACK : n < 8 ? RED : YELLOW;
const groupName = g => g === 'solids' ? 'REDS' : g === 'stripes' ? 'YELLOWS' : '';
const groupOf = n => n === 8 ? 'eight' : n < 8 ? 'solids' : 'stripes';

const VENUES = [
  { name: 'چایخانەی عوسمان', art: 'venue-osman.jpg', tag: 'Rookie table',        fee: 10,   prize: 20,   level: 1,  err: 0.05,  icon: '🔧', bg: ['#6b4a2a', '#2b1b0e'] },
  { name: 'Harbor Tavern',   tag: 'Salty regulars',      fee: 50,   prize: 100,  level: 2,  err: 0.035, icon: '⚓', bg: ['#2d5a7a', '#0f2233'] },
  { name: 'Copper Lounge',   tag: 'Smooth jazz, sharp shots', fee: 150, prize: 300, level: 4, err: 0.024, icon: '🎷', bg: ['#8a5a2b', '#3a1f0c'] },
  { name: 'Neon Alley',      tag: 'Late-night hustlers', fee: 400,  prize: 800,  level: 6,  err: 0.016, icon: '🌃', bg: ['#6a2a8a', '#160a26'] },
  { name: 'Midnight Casino', tag: 'High rollers only',   fee: 1000, prize: 2000, level: 8,  err: 0.010, icon: '🎰', bg: ['#8a1f2b', '#22070b'] },
  { name: 'Crystal Palace',  tag: 'The grand final',     fee: 2500, prize: 5000, level: 10, err: 0.005, icon: '💎', bg: ['#2a8a86', '#071f22'] },
];
const AI_NAMES = ['Rex', 'Mara', 'Dusty Jo', 'Vinnie', 'Lola', 'Hank', 'Ivy', 'Sol', 'Bruno', 'Kat', 'Otto', 'Nina'];
const AV_COLORS = ['#c0392b', '#8e44ad', '#16a085', '#d35400', '#2c3e50', '#27ae60', '#b7950b', '#a93226'];

const CUES = [
  { id: 'oak',    name: 'Oak Classic',  price: 0,    c: ['#e3bb84', '#6d3f17'] },
  { id: 'ebony',  name: 'Ebony Strike', price: 300,  c: ['#d8d0c0', '#1a1a1a'] },
  { id: 'ruby',   name: 'Ruby Rush',    price: 800,  c: ['#f3d6c2', '#9e1027'] },
  { id: 'ocean',  name: 'Deep Ocean',   price: 1500, c: ['#d9ecf5', '#0c4f8a'] },
  { id: 'neon',   name: 'Neon Viper',   price: 2500, c: ['#e0ffe0', '#13b34a'] },
  { id: 'gold',   name: 'Golden Era',   price: 5000, c: ['#fff3c4', '#c79100'] },
];
// Table woods (rails). Prices are first guesses and can be changed any time.
const WOODS = [
  { id: 'oak',    name: 'Honey Oak',    price: 0,    base: ['#cf8248', '#c2733c'], dark: [105, 45, 14], light: [245, 180, 120], knots: 4 },
  { id: 'maple',  name: 'Light Maple',  price: 420,  base: ['#e8c48e', '#dbb077'], dark: [150, 100, 50], light: [255, 238, 205], knots: 2 },
  { id: 'walnut', name: 'Dark Walnut',  price: 650,  base: ['#6e4124', '#5b331b'], dark: [30, 12, 4], light: [160, 105, 62], knots: 3 },
  { id: 'cherry', name: 'Red Cherry',   price: 1150, base: ['#a8452b', '#913722'], dark: [60, 14, 5], light: [215, 120, 88], knots: 3 },
  { id: 'rose',   name: 'Rosewood',     price: 1900, base: ['#7c302b', '#672520'], dark: [34, 8, 6], light: [176, 96, 84], knots: 2 },
  { id: 'ebony',  name: 'Black Ebony',  price: 2750, base: ['#2e2724', '#211b19'], dark: [0, 0, 0], light: [120, 104, 92], knots: 1 },
  { id: 'olive',  name: 'Olive Burl',   price: 3400, base: ['#ab8d55', '#987946'], dark: [72, 50, 20], light: [232, 208, 152], knots: 12 },
  { id: 'zagros', name: 'Zagros Gold',  price: 5200, base: ['#ddb455', '#c79d40'], dark: [125, 82, 14], light: [255, 242, 176], knots: 2 },
];
// Table logos printed in the middle of the cloth (all original designs).
const LOGOS = [
  { id: 'none',    name: 'No Logo',       price: 0 },
  { id: 'eight',   name: 'Black Ball',    price: 380 },
  { id: 'star',    name: 'Lucky Star',    price: 560 },
  { id: 'cues',    name: 'Crossed Cues',  price: 720 },
  { id: 'sun',     name: 'Kurdish Sun',   price: 900 },
  { id: 'mount',   name: 'Mountains',     price: 1100 },
  { id: 'crown',   name: 'King Crown',    price: 1450 },
  { id: 'flame',   name: 'Fire',          price: 1700 },
  { id: 'diamond', name: 'Diamond',       price: 2300 },
];
const CLOTHS = [
  { id: 'green',  name: 'Classic Green', price: 0,    c: '#2f9b36' },
  { id: 'blue',   name: 'Tournament Blue', price: 200, c: '#1f5fa8' },
  { id: 'red',    name: 'Casino Red',    price: 500,  c: '#9b2230' },
  { id: 'purple', name: 'Royal Purple',  price: 900,  c: '#5b2a8f' },
  { id: 'teal',   name: 'Lagoon Teal',   price: 1400, c: '#167a74' },
  { id: 'black',  name: 'Midnight',      price: 2500, c: '#2a2d33' },
];

// ====================== SAVE DATA ======================
const SAVE_KEY = 'poolkurdTourSave';
const DEFAULT_SAVE = { photo: null, name: 'Player', coins: 500, xp: 0, level: 1, wins: 0, losses: 0, streak: 0, bestStreak: 0, earned: 0,
  cues: ['oak'], cloths: ['green'], cue: 'oak', cloth: 'green', woods: ['oak'], wood: 'oak', logos: ['none'], logo: 'none', muted: false, music: true, song: 'all', venue: 0 };
const fresh = () => JSON.parse(JSON.stringify(DEFAULT_SAVE));
let S = (() => { try { return Object.assign(fresh(), JSON.parse(localStorage.getItem(SAVE_KEY) || '{}')); } catch (e) { return fresh(); } })();
const save = () => { try { localStorage.setItem(SAVE_KEY, JSON.stringify(S)); } catch (e) {} };
const xpNeeded = lv => 100 + (lv - 1) * 75;
function addXp(n) { S.xp += n; while (S.xp >= xpNeeded(S.level)) { S.xp -= xpNeeded(S.level); S.level++; } }

// ====================== HELPERS ======================
const $ = id => document.getElementById(id);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const pick = a => a[Math.floor(Math.random() * a.length)];
const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const gauss = () => { let u = 0, v = 0; while (!u) u = Math.random(); while (!v) v = Math.random(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); };
const fmt = n => n.toLocaleString('en-US');
function distToSeg(px, py, x1, y1, x2, y2) {
  const dx = x2 - x1, dy = y2 - y1, l2 = dx * dx + dy * dy;
  const t = l2 ? clamp(((px - x1) * dx + (py - y1) * dy) / l2, 0, 1) : 0;
  return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy));
}

// ====================== AUDIO ======================
let actx = null, lastClick = 0;
function audio() {
  if (!actx) { try { actx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) {} }
  if (actx && actx.state === 'suspended') actx.resume();
  return actx;
}
// Realistic sounds are built from short bursts of filtered noise and tones (no sound files needed).
let sfxOut = null, noiseBuf = null;
function sfxBus() {
  const a = audio(); if (!a) return null;
  if (!sfxOut) {
    const comp = a.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 4;
    sfxOut = a.createGain(); sfxOut.gain.value = 0.9; sfxOut.connect(comp).connect(a.destination);
    noiseBuf = a.createBuffer(1, a.sampleRate, a.sampleRate);
    const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  return a;
}
function noise(t, dur, type, freq, q, vol, attack = 0.002) {
  const a = sfxBus(); if (!a) return;
  const src = a.createBufferSource(); src.buffer = noiseBuf; src.playbackRate.value = 0.8 + Math.random() * 0.4;
  const f = a.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q;
  const g = a.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + attack); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  src.connect(f).connect(g).connect(sfxOut); src.start(t, Math.random() * 0.5); src.stop(t + dur + 0.05);
}
function osc(t, type, f1, f2, dur, vol, attack = 0.002) {
  const a = sfxBus(); if (!a) return;
  const o = a.createOscillator(), g = a.createGain(); o.type = type;
  o.frequency.setValueAtTime(f1, t); o.frequency.exponentialRampToValueAtTime(f2, t + dur);
  g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + attack); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(sfxOut); o.start(t); o.stop(t + dur + 0.05);
}
function tone(type, f1, f2, dur, vol, delay = 0) { const a = sfxBus(); if (a) osc(a.currentTime + delay, type, f1, f2, dur, vol); }
function sfx(kind, v = 1) {
  if (S.muted) return;
  const a = sfxBus(); if (!a) return;
  v = clamp(v, 0.05, 1);
  const t = a.currentTime + 0.005;
  if (kind === 'click') {                       // ball hits ball: sharp resin "clack"
    const now = performance.now(); if (now - lastClick < 25) return; lastClick = now;
    noise(t, 0.045, 'bandpass', 3200 + Math.random() * 600, 1.4, 0.9 * v);
    osc(t, 'sine', 2300 + Math.random() * 300, 1600, 0.035, 0.25 * v);
  } else if (kind === 'clack') {                // ball rolls into the rack and stops
    noise(t, 0.05, 'bandpass', 2400, 2, 0.35 * v); osc(t, 'sine', 1500, 1100, 0.04, 0.12 * v);
  } else if (kind === 'cushion') {              // soft rubber thump
    noise(t, 0.09, 'lowpass', 520, 0.8, 0.7 * v); osc(t, 'sine', 140, 70, 0.1, 0.35 * v);
  } else if (kind === 'cue') {                  // leather tip strikes the ball
    noise(t, 0.04, 'bandpass', 1500, 1.2, 0.5 + 0.4 * v); osc(t, 'triangle', 700, 320, 0.05, 0.2 + 0.2 * v);
  } else if (kind === 'pocket') {               // drops into the pocket, then rolls away under the table
    noise(t, 0.05, 'bandpass', 1100, 1.5, 0.45 * v);                         // touches the leather lip
    osc(t + 0.06, 'sine', 120, 52, 0.32, 0.7 * v, 0.004);                   // deep "thock"
    noise(t + 0.06, 0.16, 'lowpass', 420, 1, 0.6 * v);
    osc(t + 0.07, 'triangle', 260, 200, 0.22, 0.12 * v);                     // hollow wooden body
    // rolling rumble through the return tube
    const src = a.createBufferSource(); src.buffer = noiseBuf; src.loop = true;
    const f = a.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 260; f.Q.value = 2.5;
    const g = a.createGain(), lfo = a.createOscillator(), lg = a.createGain();
    lfo.frequency.value = 16; lg.gain.value = 0.08 * v; lfo.connect(lg).connect(g.gain);
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.0001, t + 0.18);
    g.gain.linearRampToValueAtTime(0.16 * v, t + 0.35); g.gain.linearRampToValueAtTime(0.0001, t + 1.05);
    src.connect(f).connect(g).connect(sfxOut); src.start(t); src.stop(t + 1.1); lfo.start(t); lfo.stop(t + 1.1);
  } else if (kind === 'rattle') {               // knocks the back of the pocket
    noise(t, 0.06, 'bandpass', 700, 1.2, 0.4 * v); osc(t, 'sine', 180, 90, 0.08, 0.2 * v);
  }
  else if (kind === 'win') [523, 659, 784, 1047].forEach((f, i) => tone('triangle', f, f, 0.18, 0.2, i * 0.12));
  else if (kind === 'lose') [392, 330, 262].forEach((f, i) => tone('triangle', f, f * 0.98, 0.22, 0.2, i * 0.15));
  else if (kind === 'coin') tone('square', 1200, 1800, 0.08, 0.08);
}

// ====================== KURDISH MUSIC ======================
// Song files sit next to index.html. Add new songs to this list.
const SONGS = [
  { id: 'ha-gule', title: 'Ha Gule', artist: 'Zakaria', file: 'zakaria-ha-gule.mp3' },
];
// The music is played inside the game's own sound engine (Web Audio), not by a media
// player, so the phone does not show it as "Now Playing" with skip/forward buttons.
// The MP3 is cut into ~20 s pieces that are decoded one after another, so it uses little memory.
const MUSIC_VOL = 0.4, CHUNK_SEC = 20, XF = 0.03;
const songData = {};                       // id -> Promise<{ bytes, offs, sr, spf }>
const M = { song: null, gen: 0, playing: false, gain: null, t0: 0, next: 0, ahead: 0, busy: false, nodes: [], pos: {} };
let musicOn = false, previewing = false;

function parseMp3(buf) {
  const u = new Uint8Array(buf); let i = 0;
  if (u[0] === 0x49 && u[1] === 0x44 && u[2] === 0x33)               // skip ID3v2 tag
    i = 10 + ((u[6] & 127) << 21 | (u[7] & 127) << 14 | (u[8] & 127) << 7 | (u[9] & 127)) + (u[5] & 16 ? 10 : 0);
  const BR1 = [0, 32, 40, 48, 56, 64, 80, 96, 112, 128, 160, 192, 224, 256, 320], BR2 = [0, 8, 16, 24, 32, 40, 48, 56, 64, 80, 96, 112, 128, 144, 160];
  const SR = [[11025, 12000, 8000], null, [22050, 24000, 16000], [44100, 48000, 32000]];
  const offs = []; let sr = 0, spf = 0;
  while (i + 4 <= u.length) {
    if (u[i] !== 0xFF || (u[i + 1] & 0xE0) !== 0xE0) { i++; continue; }
    const ver = (u[i + 1] >> 3) & 3, layer = (u[i + 1] >> 1) & 3, bri = u[i + 2] >> 4, sri = (u[i + 2] >> 2) & 3, pad = (u[i + 2] >> 1) & 1;
    if (ver === 1 || layer !== 1 || !bri || bri === 15 || sri === 3) { i++; continue; }
    const rate = SR[ver][sri], v1 = ver === 3, len = Math.floor((v1 ? 144 : 72) * (v1 ? BR1 : BR2)[bri] * 1000 / rate) + pad;
    if (!sr) { sr = rate; spf = v1 ? 1152 : 576; }
    const tag = String.fromCharCode(...u.subarray(i + 4, i + 40));  // skip the Xing/Info header frame
    if (!(offs.length === 0 && /Xing|Info/.test(tag))) offs.push(i);
    i += len;
  }
  offs.push(Math.min(i, u.length));
  return { bytes: u, offs, sr, spf };
}
function getSong(s) {
  if (!songData[s.id]) songData[s.id] = fetch(encodeURIComponent(s.file)).then(r => { if (!r.ok) throw new Error(r.status); return r.arrayBuffer(); })
    .then(parseMp3).catch(e => { delete songData[s.id]; throw e; });
  return songData[s.id];
}
const decode = (a, ab) => new Promise((res, rej) => { const p = a.decodeAudioData(ab, res, rej); if (p && p.catch) p.catch(rej); });

function musicStopNow(fade) {
  const a = actx, g = M.gain, nodes = M.nodes;
  if (M.playing && g && M.song && a) M.pos[M.song.id] = Math.max(0, a.currentTime - M.t0);
  M.gen++; M.playing = false; M.nodes = []; M.gain = null;
  if (!g || !a) return renderSongs();
  const t = a.currentTime;
  g.gain.cancelScheduledValues(t); g.gain.setValueAtTime(g.gain.value, t); g.gain.linearRampToValueAtTime(0, t + fade);
  setTimeout(() => { nodes.forEach(n => { try { n.stop(); } catch (e) {} }); g.disconnect(); }, fade * 1000 + 100);
  renderSongs();
}
async function musicPlay(s, fromSec = 0) {
  const a = audio(); if (!a || !s) return;
  musicStopNow(0.25);
  const gen = M.gen; M.song = s; M.playing = true; renderSongs();
  let d; try { d = await getSong(s); } catch (e) { if (gen === M.gen) { M.playing = false; renderSongs(); showToast && G && showToast('Could not load the music'); } return; }
  if (gen !== M.gen) return;
  const fpc = Math.max(1, Math.round(CHUNK_SEC * d.sr / d.spf)), total = d.offs.length - 1, secPerF = d.spf / d.sr;
  if (fromSec >= total * secPerF - 1) fromSec = 0;
  const g = a.createGain(); g.connect(a.destination); M.gain = g;
  g.gain.setValueAtTime(0, a.currentTime); g.gain.linearRampToValueAtTime(MUSIC_VOL, a.currentTime + 0.8);
  const startK = Math.floor(fromSec / secPerF / fpc);
  M.t0 = a.currentTime + 0.15 - fromSec; M.next = startK; M.first = fromSec;
  const pump = async () => {
    if (gen !== M.gen || M.busy) return;
    while (gen === M.gen && M.next * fpc < total && M.t0 + M.next * fpc * secPerF - a.currentTime < 12) {
      M.busy = true;
      const k = M.next, s0 = k * fpc, s1 = Math.min(total, s0 + fpc), f0 = Math.max(0, s0 - 10), f1 = Math.min(total, s1 + 4);
      let buf; try { buf = await decode(a, d.bytes.slice(d.offs[f0], d.offs[f1]).buffer); } catch (e) { buf = null; }
      M.busy = false;
      if (gen !== M.gen) return;
      M.next++;
      if (!buf) continue;
      const B = M.t0 + s0 * secPerF, E = M.t0 + s1 * secPerF, skip = (s0 - f0) * secPerF;
      let st = B, off = skip;
      if (k === startK && M.first > s0 * secPerF) { st = M.t0 + M.first; off = skip + (M.first - s0 * secPerF); }
      const now = a.currentTime;
      if (st < now) { off += now - st; st = now; }
      if (off >= buf.duration) continue;
      const src = a.createBufferSource(), cg = a.createGain(); src.buffer = buf; src.connect(cg).connect(g);
      const last = s1 >= total, end = last ? E : E + XF;
      if (k !== startK) { cg.gain.setValueAtTime(0, st); cg.gain.linearRampToValueAtTime(1, st + XF); }
      if (!last) { cg.gain.setValueAtTime(1, E); cg.gain.linearRampToValueAtTime(0, E + XF); }
      src.start(st, off, Math.max(0.01, end - st));
      M.nodes.push(src); src.onended = () => { const i = M.nodes.indexOf(src); if (i >= 0) M.nodes.splice(i, 1); };
    }
    if (gen === M.gen && M.next * fpc >= total) {               // song finished: play the next one
      const endT = M.t0 + total * secPerF;
      setTimeout(() => { if (gen === M.gen) { M.pos[s.id] = 0; musicPlay(pickNextSong(s), 0); } }, Math.max(0, (endT - a.currentTime) * 1000 + 1200));
      M.next = Infinity;
    }
  };
  M.timer && clearInterval(M.timer);
  M.timer = setInterval(() => { if (gen !== M.gen) return; pump(); }, 1000);
  pump();
}
let songOrder = [], songPos = 0;
function pickNextSong(prev) {
  const fixed = songById(S.song); if (fixed) return fixed;
  if (songPos >= songOrder.length) { songOrder = shuffle(SONGS.map((_, i) => i)); songPos = 0; if (SONGS.length > 1 && prev && SONGS[songOrder[0]] === prev) songOrder.push(songOrder.shift()); }
  return SONGS[songOrder[songPos++]];
}
const songById = id => SONGS.find(s => s.id === id);
function wantedSong() { return songById(S.song) || (M.song && SONGS.includes(M.song) ? M.song : pickNextSong()); }

function musicStart() {               // called when a match begins
  previewing = false;
  musicOn = !!(S.music && SONGS.length);
  if (!musicOn) return musicStopNow(0.3);
  const s = wantedSong();
  if (!(M.playing && M.song === s)) musicPlay(s, M.pos[s.id] || 0);
}
function musicStop() { musicOn = false; previewing = false; musicStopNow(1.2); }
function previewSong(id) {            // ▶ button in Settings
  const s = songById(id) || SONGS[0];
  if (M.playing && M.song === s) { previewing = false; return musicStopNow(0.3); }
  previewing = true; musicPlay(s, M.pos[s.id] || 0);
}
document.addEventListener('visibilitychange', () => {
  if (!actx) return;
  if (document.hidden) actx.suspend(); else actx.resume();
});
function renderSongs() {
  const box = $('songList'); if (!box) return;
  const opts = (SONGS.length > 1 ? [{ id: 'all', title: 'All songs', artist: 'Shuffle' }] : []).concat(SONGS);
  const sel = songById(S.song) ? S.song : (SONGS.length > 1 ? 'all' : SONGS[0] && SONGS[0].id);
  box.classList.toggle('off', !S.music);
  box.innerHTML = opts.map(s => {
    const playing = M.playing && M.song && M.song.id === s.id;
    return `<div class="song${s.id === sel ? ' sel' : ''}" data-song="${s.id}">
      <span class="radio"></span><span class="st"><b>${s.title}</b><small>${s.artist}</small></span>
      ${s.id === 'all' ? '' : `<button class="play${playing ? ' on' : ''}" data-play="${s.id}" aria-label="Listen">${playing ? '❚❚' : '▶'}</button>`}
    </div>`;
  }).join('');
}
function chooseSong(id) {
  S.song = id; save();
  const s = songById(id);
  if ((musicOn || previewing) && s && M.song !== s) musicPlay(s, M.pos[s.id] || 0);
  renderSongs();
}

// ====================== GAME STATE ======================
class Ball { constructor(n, x, y) { this.n = n; this.x = x; this.y = y; this.vx = 0; this.vy = 0; this.potted = false; } }
let G = null;
const cur = () => G.players[G.turn];
const cueBall = () => G.balls[0];
const live = () => G.balls.filter(b => !b.potted);

function rack() {
  const balls = [new Ball(0, HEAD.x, HEAD.y)];
  const sol = shuffle([1, 2, 3, 4, 5, 6, 7]), str = shuffle([9, 10, 11, 12, 13, 14, 15]);
  const slots = new Array(15);
  slots[4] = 8;                                     // 8-ball in the middle
  const solidLeft = Math.random() < 0.5;            // back corners: one of each
  slots[10] = solidLeft ? sol.pop() : str.pop();
  slots[14] = solidLeft ? str.pop() : sol.pop();
  const rest = shuffle([...sol, ...str]);
  for (let i = 0; i < 15; i++) if (slots[i] == null) slots[i] = rest.pop();
  let k = 0; const dx = R * Math.sqrt(3) + 0.3, dy = 2 * R + 0.3;
  for (let row = 0; row < 5; row++)
    for (let j = 0; j <= row; j++) balls.push(new Ball(slots[k++], FOOT.x + row * dx, FOOT.y + (j - row / 2) * dy));
  return balls;
}

function newGame(mode, vi) {
  const v = VENUES[vi];
  G = {
    mode, vi, venue: v, balls: rack(),
    players: mode === 'ai'
      ? [{ name: S.name, group: null, ai: false, photo: S.photo, color: '#2f6fd8', level: S.level },
         { name: pick(AI_NAMES), group: null, ai: true, photo: null, color: pick(AV_COLORS), level: v.level + Math.floor(Math.random() * 4) }]
      : [{ name: S.name, group: null, ai: false, photo: S.photo, color: '#2f6fd8', level: S.level },
         { name: 'Player 2', group: null, ai: false, photo: null, color: '#c0392b', level: '' }],
    turn: Math.random() < 0.5 ? 0 : 1,
    ballInHand: true, breakShot: true, phase: 'aim', aim: 0, power: 0,
    shot: null, over: false, ai: null, drag: null, spin: { x: 0, y: 0 }, potCount: 0, falling: [],
  };
  racks = [new Map(), new Map()];
  updateHUD(); updateSpinUI();
  showToast(cur().ai ? `${cur().name} breaks` : 'Drag the table to aim · Slide your power knob and let go to shoot', cur().ai ? 2000 : 4500);
}

// ====================== PHYSICS ======================
function pot(b, p) {
  const speed = Math.hypot(b.vx, b.vy);
  G.falling.push({ n: b.n, x: b.x, y: b.y, vx: b.vx, vy: b.vy, p, t: 0, knocked: false });
  b.potted = true; b.vx = b.vy = 0;
  b.pottedBy = G.turn; b.potIdx = ++G.potCount;
  G.shot.potted.push(b.n);
  if (b.n === 0) G.shot.scratch = true;
  sfx('pocket', 0.45 + Math.min(1, speed / 900) * 0.55);
  if (b.n !== 0) updateHUD();
}

function physicsStep(dt) {
  const bs = G.balls;
  for (const b of bs) {
    if (b.potted) continue;
    const sp = Math.hypot(b.vx, b.vy);
    if (sp > 0) {
      let ns = sp - (FRIC_C + FRIC_K * sp) * dt;
      if (ns < 2) ns = 0;
      const f = ns / sp; b.vx *= f; b.vy *= f;
    }
    b.x += b.vx * dt; b.y += b.vy * dt;
  }
  // ball-ball
  for (let i = 0; i < bs.length; i++) {
    const a = bs[i]; if (a.potted) continue;
    for (let j = i + 1; j < bs.length; j++) {
      const b = bs[j]; if (b.potted) continue;
      const dx = b.x - a.x, dy = b.y - a.y, d2 = dx * dx + dy * dy;
      if (d2 >= 4 * R * R || d2 === 0) continue;
      const d = Math.sqrt(d2), nx = dx / d, ny = dy / d, ov = (2 * R - d) / 2;
      a.x -= nx * ov; a.y -= ny * ov; b.x += nx * ov; b.y += ny * ov;
      const vn = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
      if (vn >= 0) continue;
      const cb = a.n === 0 ? a : b.n === 0 ? b : null;
      const pre = cb && cb.spinY ? { vx: cb.vx, vy: cb.vy } : null;
      const imp = -(1 + BALL_E) * vn / 2;
      a.vx -= imp * nx; a.vy -= imp * ny; b.vx += imp * nx; b.vy += imp * ny;
      if (pre) { cb.vx += pre.vx * cb.spinY * SPIN_FOLLOW; cb.vy += pre.vy * cb.spinY * SPIN_FOLLOW; cb.spinY = 0; }
      if (G.shot.firstHit === null) {
        if (a.n === 0) G.shot.firstHit = b.n; else if (b.n === 0) G.shot.firstHit = a.n;
      }
      sfx('click', -vn / 900);
    }
  }
  // cushions
  for (const b of bs) {
    if (b.potted) continue;
    for (const s of SEGS) {
      const dx = s[2] - s[0], dy = s[3] - s[1], l2 = dx * dx + dy * dy;
      const t = clamp(((b.x - s[0]) * dx + (b.y - s[1]) * dy) / l2, 0, 1);
      const cx = s[0] + t * dx, cy = s[1] + t * dy;
      let nx = b.x - cx, ny = b.y - cy; const d = Math.hypot(nx, ny);
      if (d >= R || d === 0) continue;
      nx /= d; ny /= d;
      b.x = cx + nx * R; b.y = cy + ny * R;
      const vn = b.vx * nx + b.vy * ny;
      if (vn < 0) {
        const ivx = b.vx, ivy = b.vy;
        b.vx -= (1 + CUSH_E) * vn * nx; b.vy -= (1 + CUSH_E) * vn * ny; sfx('cushion', -vn / 900);
        if (b.n === 0 && b.spinX) {          // side spin: kicks off the rail toward the spin side
          const tx = -ny, ty = nx, sp = Math.hypot(ivx, ivy) || 1;
          const side = Math.sign((-ivy * tx + ivx * ty) / sp) || 1;
          b.vx += tx * side * b.spinX * -vn * SPIN_SIDE; b.vy += ty * side * b.spinX * -vn * SPIN_SIDE;
          b.spinX *= 0.5; if (Math.abs(b.spinX) < 0.05) b.spinX = 0;
        }
      }
    }
  }
  // pockets
  for (const b of bs) {
    if (b.potted) continue;
    let done = false;
    for (const p of POCKETS) {
      const dx = p.x - b.x, dy = p.y - b.y, d = Math.hypot(dx, dy);
      if (d < p.h - DROP_IN) { pot(b, p); done = true; break; }
      if (d < p.h) {                   // hanging over the lip: gravity pulls it toward the hole
        const pull = LIP_PULL * (1 - d / p.h) * dt;
        b.vx += dx / d * pull; b.vy += dy / d * pull;
      }
    }
    // safety net: a ball that somehow got past the rails goes into the nearest pocket
    if (!done && (b.x < -J - R || b.x > TW + J + R || b.y < -J - R || b.y > TH + J + R)) {
      let best = POCKETS[0]; for (const p of POCKETS) if (Math.hypot(p.x - b.x, p.y - b.y) < Math.hypot(best.x - b.x, best.y - b.y)) best = p;
      pot(b, best);
    }
  }
}

// ====================== RULES ======================
function remaining(group) { return G.balls.filter(b => !b.potted && b.n !== 0 && groupOf(b.n) === group).length; }

function validCuePos(x, y, kitchen) {
  if (x < R || y < R || y > TH - R || x > (kitchen ? KITCHEN_X : TW - R)) return false;
  return G.balls.every(b => b.n === 0 || b.potted || Math.hypot(b.x - x, b.y - y) >= 2 * R + 0.5);
}
function findFree(x, y, kitchen) {
  if (validCuePos(x, y, kitchen)) return { x, y };
  for (let r = 4; r < 600; r += 4)
    for (let a = 0; a < Math.PI * 2; a += 0.3) {
      const px = x + Math.cos(a) * r, py = y + Math.sin(a) * r;
      if (validCuePos(px, py, kitchen)) return { x: px, y: py };
    }
  return { x, y };
}
function respawnCue() {
  const c = cueBall(), p = findFree(HEAD.x, HEAD.y, false);
  c.potted = false; c.vx = c.vy = 0; c.x = p.x; c.y = p.y;
}
function respot8() {
  const b = G.balls.find(b => b.n === 8);
  b.potted = false; b.vx = b.vy = 0;
  let x = FOOT.x;
  while (!G.balls.every(o => o === b || o.potted || Math.hypot(o.x - x, o.y - FOOT.y) >= 2 * R + 0.5) && x < TW - R) x += 2;
  b.x = x; b.y = FOOT.y;
}

function shoot(power) {
  if (!G || G.phase !== 'aim' || G.over) return;
  power = clamp(power, 0.02, 1);
  const p = cur(), c = cueBall();
  G.shot = { firstHit: null, potted: [], scratch: false, open: !p.group, cleared: !!p.group && remaining(p.group) === 0 };
  const sp = power * MAX_SPEED;
  c.vx = Math.cos(G.aim) * sp; c.vy = Math.sin(G.aim) * sp;
  c.spinY = G.spin.y; c.spinX = G.spin.x;
  G.spin = { x: 0, y: 0 }; updateSpinUI();
  G.phase = 'moving'; G.ballInHand = false; G.power = 0; G.drag = null;
  setPowerUI(0); sfx('cue', power);
}

function endShot() {
  const p = cur(), o = G.players[1 - G.turn], s = G.shot;
  let foul = false, reason = '';
  let potted = s.potted.filter(n => n !== 0);
  const wasBreak = G.breakShot; G.breakShot = false;

  if (s.scratch) { foul = true; reason = 'Scratch'; }
  else if (s.firstHit === null) { foul = true; reason = 'No ball hit'; }
  else if (!wasBreak) {
    if (s.open) { if (s.firstHit === 8) { foul = true; reason = 'Hit the 8-ball first'; } }
    else if (s.cleared) { if (s.firstHit !== 8) { foul = true; reason = 'Must hit the 8-ball first'; } }
    else if (groupOf(s.firstHit) !== p.group) { foul = true; reason = 'Wrong ball hit first'; }
  }

  if (potted.includes(8)) {
    if (wasBreak) { respot8(); potted = potted.filter(n => n !== 8); }
    else if (s.cleared && !foul) return finish(G.turn, `${p.name} sank the 8-ball!`);
    else return finish(1 - G.turn, foul ? `${p.name} fouled on the 8-ball.` : `${p.name} sank the 8-ball too early.`);
  }
  if (s.scratch) respawnCue();

  let assigned = false;
  if (!p.group && !foul && !wasBreak && potted.length) {
    const g = groupOf(potted[0]);
    p.group = g; o.group = g === 'solids' ? 'stripes' : 'solids'; assigned = true;
  }
  let keep = false;
  if (!foul) keep = p.group ? potted.some(n => groupOf(n) === p.group) : potted.length > 0;

  G.ballInHand = foul;
  if (!keep) G.turn = 1 - G.turn;
  const np = cur();
  let msg = '';
  if (foul) msg = `Foul: ${reason}! ${np.name} has ball in hand`;
  else if (assigned) msg = `${p.name} is ${groupName(p.group)}`;
  else if (!keep) msg = `${np.name}'s turn`;
  if (msg) showToast(msg);
  G.phase = 'aim'; G.ai = null; G.shot = null;
  updateHUD();
}

function finish(winner, reason) {
  G.over = true; G.phase = 'over'; updateHUD(); musicStop();
  let title, body = `<p>${reason}</p>`, won = true;
  if (G.mode === 'ai') {
    won = winner === 0;
    const lv = S.level, xp = won ? 40 + G.vi * 20 : 10;
    if (won) { S.coins += G.venue.prize; S.earned += G.venue.prize; S.wins++; S.streak++; S.bestStreak = Math.max(S.bestStreak, S.streak); }
    else { S.losses++; S.streak = 0; }
    addXp(xp); save();
    title = won ? 'You Win! 🏆' : 'You Lose';
    if (won) body += `<p><b>+¢${fmt(G.venue.prize)}</b></p>`;
    body += `<p>+${xp} XP</p>`;
    if (S.level > lv) body += `<p><b>⭐ Level up! You are now level ${S.level}</b></p>`;
  } else {
    title = `${G.players[winner].name} Wins! 🏆`;
  }
  sfx(won ? 'win' : 'lose');
  const mode = G.mode, vi = G.vi;
  setTimeout(() => showModal(title, body, [
    { label: mode === 'ai' ? `Rematch (¢${fmt(VENUES[vi].fee)})` : 'Rematch', cls: 'green', fn: () => startMatch(mode, vi) },
    { label: 'Back to Tables', cls: 'blue', fn: () => showScreen('venues') },
  ]), 700);
}

// ====================== AI ======================
function legalTargets(p) {
  const balls = live().filter(b => b.n !== 0);
  if (!p.group) return balls.filter(b => b.n !== 8);
  const mine = balls.filter(b => groupOf(b.n) === p.group);
  return mine.length ? mine : balls.filter(b => b.n === 8);
}
function pathClear(x1, y1, x2, y2, excl) {
  for (const b of G.balls) {
    if (b.potted || excl.includes(b.n)) continue;
    if (distToSeg(b.x, b.y, x1, y1, x2, y2) < 2 * R - 0.5) return false;
  }
  return true;
}
const travelDist = v => v / FRIC_K - FRIC_C / (FRIC_K * FRIC_K) * Math.log(1 + FRIC_K * v / FRIC_C);
function speedFor(d) {
  let lo = 0, hi = MAX_SPEED * 2;
  for (let i = 0; i < 30; i++) { const m = (lo + hi) / 2; if (travelDist(m) < d) lo = m; else hi = m; }
  return hi;
}
function bestShotFrom(cx, cy, targets) {
  let best = null;
  for (const t of targets) {
    POCKET_AIM.forEach((pk, i) => {
      const tx = pk.x - t.x, ty = pk.y - t.y, d2 = Math.hypot(tx, ty), ux = tx / d2, uy = ty / d2;
      if ((i === 1 || i === 4) && Math.abs(uy) < 0.45) return;   // side pockets need a steep angle
      const gx = t.x - ux * 2 * R, gy = t.y - uy * 2 * R;
      if (gx < R - 2 || gx > TW - R + 2 || gy < R - 2 || gy > TH - R + 2) return;
      const ax = gx - cx, ay = gy - cy, d1 = Math.hypot(ax, ay);
      if (d1 < 1) return;
      const cos = (ax * ux + ay * uy) / d1;
      if (cos < 0.25) return;
      if (!pathClear(cx, cy, gx, gy, [0, t.n]) || !pathClear(t.x, t.y, pk.x, pk.y, [0, t.n])) return;
      const score = cos * cos / (1 + d1 / 700) / (1 + d2 / 500);
      const vo = speedFor(d2 + 50), vc = vo / (cos * (1 + BALL_E) / 2);
      const power = clamp(speedFor(d1 + travelDist(vc)) * 1.08 / MAX_SPEED, 0.12, 1);
      if (!best || score > best.score) best = { score, angle: Math.atan2(ay, ax), power };
    });
  }
  return best;
}
function aiPlan() {
  const p = cur(), c = cueBall(), err = G.venue.err;
  if (G.breakShot) {
    if (G.ballInHand) { const pos = findFree(HEAD.x - 20, HEAD.y + (Math.random() - 0.5) * 120, true); c.x = pos.x; c.y = pos.y; }
    const apex = G.balls.reduce((a, b) => (!b.potted && b.n && b.x < a.x ? b : a), { x: Infinity });
    return { angle: Math.atan2(apex.y - c.y, apex.x - c.x) + gauss() * 0.01, power: 0.95 + Math.random() * 0.05 };
  }
  const targets = legalTargets(p);
  if (G.ballInHand) {
    let bestPos = null;
    for (let i = 0; i < 90; i++) {
      const x = R + Math.random() * (TW - 2 * R), y = R + Math.random() * (TH - 2 * R);
      if (!validCuePos(x, y, false)) continue;
      const s = bestShotFrom(x, y, targets);
      if (s && (!bestPos || s.score > bestPos.score)) bestPos = { x, y, score: s.score };
    }
    if (bestPos) { c.x = bestPos.x; c.y = bestPos.y; }
  }
  let plan = bestShotFrom(c.x, c.y, targets);
  if (!plan) {   // no clean pot: just make a legal contact
    const clear = targets.filter(t => pathClear(c.x, c.y, t.x, t.y, [0, t.n]));
    const t = (clear.length ? clear : targets).sort((a, b) => Math.hypot(a.x - c.x, a.y - c.y) - Math.hypot(b.x - c.x, b.y - c.y))[0];
    plan = { angle: Math.atan2(t.y - c.y, t.x - c.x), power: 0.4 + Math.random() * 0.2 };
  }
  plan.angle += gauss() * err;
  plan.power = clamp(plan.power * (1 + gauss() * 0.05), 0.05, 1);
  return plan;
}
function aiUpdate(dt) {
  if (!G.ai) G.ai = { stage: 'think', t: 0.7 + Math.random() * 0.6 };
  const A = G.ai;
  A.t -= dt;
  if (A.stage === 'think' && A.t <= 0) {
    A.plan = aiPlan(); A.from = G.aim; A.stage = 'aim'; A.t = A.dur = 0.9;
    let d = A.plan.angle - A.from; d = Math.atan2(Math.sin(d), Math.cos(d)); A.delta = d;
  } else if (A.stage === 'aim') {
    const k = 1 - Math.max(0, A.t) / A.dur, e = k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
    G.aim = A.from + A.delta * Math.min(1, e * 1.4);
    G.power = A.plan.power * clamp((k - 0.55) / 0.45, 0, 1);
    if (A.t <= 0) { G.aim = A.from + A.delta; shoot(A.plan.power); }
  }
}

// ====================== RENDERING ======================
const canvas = $('table'), ctx = canvas.getContext('2d');
let scale = 1, dpr = 1, rotated = false;
const isPortrait = () => window.innerHeight > window.innerWidth;
// screen-space offset -> world-space offset (keeps light & shadows consistent when the table is upright)
const sv = (sx, sy) => rotated ? [-sy, sx] : [sx, sy];
function resize() {
  rotated = isPortrait();
  const wrap = $('canvasWrap'), w = wrap.clientWidth, h = wrap.clientHeight;
  if (!w || !h) return;
  const VW = rotated ? WORLD_H : WORLD_W, VH = rotated ? WORLD_W : WORLD_H;
  scale = Math.min(w / VW, h / VH);
  dpr = Math.min(window.devicePixelRatio || 1, 2.5);
  canvas.style.width = VW * scale + 'px'; canvas.style.height = VH * scale + 'px';
  canvas.width = Math.round(VW * scale * dpr); canvas.height = Math.round(VH * scale * dpr);
  // spin ball sits in the gap between the two racks, under the middle of the table
  const wx = TW / 2, wy = TH + RAIL + RACK_H / 2 - 1;
  const cx = rotated ? (wy + RAIL) * scale : (wx + RAIL) * scale, cy = rotated ? (WORLD_W - RAIL - wx) * scale : (wy + RAIL) * scale;
  const size = clamp(RACK_H * scale * 1.15, 32, 48), btn = $('spinBtn');
  btn.style.width = btn.style.height = size + 'px';
  btn.style.left = (canvas.offsetLeft + cx - size / 2) + 'px'; btn.style.top = (canvas.offsetTop + cy - size / 2) + 'px';
}
function shade(hex, f) {
  const n = parseInt(hex.slice(1), 16), r = n >> 16, g = (n >> 8) & 255, b = n & 255;
  const m = v => clamp(Math.round(f < 0 ? v * (1 + f) : v + (255 - v) * f), 0, 255);
  return `rgb(${m(r)},${m(g)},${m(b)})`;
}
function rrect(x, y, w, h, r) { ctx.beginPath(); ctx.roundRect ? ctx.roundRect(x, y, w, h, r) : ctx.rect(x, y, w, h); }

// ----- table: thick orange wood rails, big white pocket rings, bright green cloth -----
const RAIL_R = 72;                    // roundness of the outer table corners
const woodCanvases = {}, woodPatterns = {};
const curWood = () => WOODS.find(w => w.id === S.wood) || WOODS[0];
function woodCanvas(w) {
  // Each wood is painted once into an off-screen picture, then reused.
  if (woodCanvases[w.id]) return woodCanvases[w.id];
  const W = 600, H = 120, c = document.createElement('canvas'); c.width = W; c.height = H;
  const g = c.getContext('2d');
  const base = g.createLinearGradient(0, 0, 0, H);
  base.addColorStop(0, w.base[0]); base.addColorStop(0.5, w.base[1]); base.addColorStop(1, w.base[0]);
  g.fillStyle = base; g.fillRect(0, 0, W, H);
  let seed = 11; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const [dr, dg, db] = w.dark, [lr, lg, lb] = w.light;
  for (let i = 0; i < 46; i++) {               // long wavy grain lines
    const y0 = rnd() * H, amp = 1 + rnd() * 5, f = (1 + Math.floor(rnd() * 3)) * Math.PI * 2 / W, ph = rnd() * 6;
    g.strokeStyle = rnd() < 0.65 ? `rgba(${dr},${dg},${db},${0.45 + rnd() * 0.35})` : `rgba(${lr},${lg},${lb},${0.3 + rnd() * 0.3})`;
    g.lineWidth = 0.6 + rnd() * 1.4; g.beginPath();
    for (let x = 0; x <= W; x += 6) { const y = y0 + Math.sin(x * f + ph) * amp; x ? g.lineTo(x, y) : g.moveTo(x, y); }
    g.stroke();
  }
  for (let k = 0; k < w.knots; k++) {          // knots with rings
    const kx = 30 + rnd() * (W - 60), ky = 15 + rnd() * (H - 30), sz = 0.6 + rnd() * 0.8;
    for (let r = 2; r < 16; r += 3) {
      g.strokeStyle = `rgba(${dr},${dg},${db},${0.55 - r / 36})`; g.lineWidth = 1;
      g.beginPath(); g.ellipse(kx, ky, r * 2.4 * sz, r * 0.8 * sz, 0, 0, Math.PI * 2); g.stroke();
    }
  }
  return (woodCanvases[w.id] = c);
}
function woodPattern() {
  const w = curWood();
  return woodPatterns[w.id] || (woodPatterns[w.id] = ctx.createPattern(woodCanvas(w), 'repeat'));
}

// ----- logos: drawn in one colour, centred, radius 1 -----
function logoPath(g, id) {
  const star = (cx, cy, ro, ri, n, rot) => { g.beginPath(); for (let i = 0; i < n * 2; i++) { const r = i % 2 ? ri : ro, a = rot + i * Math.PI / n; g.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r); } g.closePath(); };
  const cut = fn => { g.save(); g.globalCompositeOperation = 'destination-out'; fn(); g.restore(); };
  // badge ring around every logo
  g.lineWidth = 0.055; g.beginPath(); g.arc(0, 0, 0.95, 0, Math.PI * 2); g.stroke();
  g.lineWidth = 0.02; g.beginPath(); g.arc(0, 0, 0.86, 0, Math.PI * 2); g.stroke();
  if (id === 'sun') {
    g.beginPath(); g.arc(0, 0, 0.38, 0, Math.PI * 2); g.fill();
    for (let i = 0; i < 21; i++) {
      const a = -Math.PI / 2 + i * Math.PI * 2 / 21, w = Math.PI / 21 * 0.9;
      g.beginPath(); g.moveTo(Math.cos(a - w) * 0.35, Math.sin(a - w) * 0.35); g.lineTo(Math.cos(a) * 0.76, Math.sin(a) * 0.76); g.lineTo(Math.cos(a + w) * 0.35, Math.sin(a + w) * 0.35); g.closePath(); g.fill();
    }
  } else if (id === 'eight') {
    g.beginPath(); g.arc(0, 0, 0.66, 0, Math.PI * 2); g.fill();
    cut(() => { g.beginPath(); g.arc(0, 0, 0.3, 0, Math.PI * 2); g.fill(); });
    g.font = 'bold 0.42px Arial'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('8', 0, 0.02);
  } else if (id === 'star') {
    star(0, 0.03, 0.72, 0.3, 5, -Math.PI / 2); g.fill();
    cut(() => { star(0, 0.03, 0.36, 0.15, 5, -Math.PI / 2); g.fill(); });
    for (const [x, y] of [[-0.55, -0.45], [0.55, -0.45]]) { star(x, y, 0.1, 0.04, 4, 0); g.fill(); }
  } else if (id === 'cues') {
    for (const s of [-1, 1]) { g.save(); g.rotate(s * Math.PI / 4); g.beginPath(); g.moveTo(-0.025, -0.78); g.lineTo(0.025, -0.78); g.lineTo(0.06, 0.78); g.lineTo(-0.06, 0.78); g.closePath(); g.fill(); g.restore(); }
    g.beginPath(); g.arc(0, -0.42, 0.17, 0, Math.PI * 2); g.fill();
    g.beginPath(); g.arc(0, 0.45, 0.17, 0, Math.PI * 2); g.fill();
  } else if (id === 'mount') {
    g.beginPath(); g.arc(0.28, -0.32, 0.17, 0, Math.PI * 2); g.fill();
    g.beginPath(); g.moveTo(-0.78, 0.5); g.lineTo(-0.3, -0.2); g.lineTo(-0.05, 0.12); g.lineTo(0.22, -0.05); g.lineTo(0.78, 0.5); g.closePath(); g.fill();
    cut(() => { g.beginPath(); g.moveTo(-0.3, -0.2); g.lineTo(-0.42, -0.03); g.lineTo(-0.33, -0.07); g.lineTo(-0.27, 0.0); g.lineTo(-0.18, -0.03); g.closePath(); g.fill(); });
    g.fillRect(-0.7, 0.58, 1.4, 0.06);
  } else if (id === 'crown') {
    g.beginPath(); g.moveTo(-0.62, 0.35); g.lineTo(-0.7, -0.3); g.lineTo(-0.32, 0.02); g.lineTo(0, -0.48); g.lineTo(0.32, 0.02); g.lineTo(0.7, -0.3); g.lineTo(0.62, 0.35); g.closePath(); g.fill();
    g.fillRect(-0.64, 0.42, 1.28, 0.14);
    for (const [x, y] of [[-0.7, -0.36], [0, -0.55], [0.7, -0.36]]) { g.beginPath(); g.arc(x, y, 0.09, 0, Math.PI * 2); g.fill(); }
    cut(() => { for (const x of [-0.3, 0, 0.3]) { g.beginPath(); g.arc(x, 0.18, 0.07, 0, Math.PI * 2); g.fill(); } });
  } else if (id === 'flame') {
    g.beginPath(); g.moveTo(0, -0.78);
    g.bezierCurveTo(0.2, -0.45, 0.62, -0.2, 0.5, 0.28); g.bezierCurveTo(0.42, 0.6, 0.18, 0.72, 0, 0.72);
    g.bezierCurveTo(-0.18, 0.72, -0.48, 0.6, -0.52, 0.25); g.bezierCurveTo(-0.55, -0.05, -0.3, -0.2, -0.22, -0.45);
    g.bezierCurveTo(-0.12, -0.25, -0.05, -0.2, 0, -0.78); g.closePath(); g.fill();
    cut(() => { g.beginPath(); g.moveTo(0, -0.12); g.bezierCurveTo(0.12, 0.05, 0.28, 0.2, 0.22, 0.42); g.bezierCurveTo(0.17, 0.58, -0.17, 0.58, -0.22, 0.42); g.bezierCurveTo(-0.26, 0.24, -0.08, 0.1, 0, -0.12); g.fill(); });
  } else if (id === 'diamond') {
    g.beginPath(); g.moveTo(-0.62, -0.2); g.lineTo(-0.36, -0.55); g.lineTo(0.36, -0.55); g.lineTo(0.62, -0.2); g.lineTo(0, 0.68); g.closePath(); g.fill();
    cut(() => {
      g.lineWidth = 0.035; g.beginPath();
      g.moveTo(-0.62, -0.2); g.lineTo(0.62, -0.2);
      g.moveTo(-0.36, -0.55); g.lineTo(-0.18, -0.2); g.lineTo(0, -0.55); g.lineTo(0.18, -0.2); g.lineTo(0.36, -0.55);
      g.moveTo(-0.18, -0.2); g.lineTo(0, 0.68); g.lineTo(0.18, -0.2); g.stroke();
    });
  }
}
const logoCanvases = {};
function logoCanvas(id, color, px = 256) {
  const key = id + color + px;
  if (logoCanvases[key]) return logoCanvases[key];
  const c = document.createElement('canvas'); c.width = c.height = px;
  const g = c.getContext('2d'); g.translate(px / 2, px / 2); g.scale(px / 2, px / 2);
  g.fillStyle = g.strokeStyle = color;
  if (id !== 'none') logoPath(g, id);
  return (logoCanvases[key] = c);
}
function drawTableLogo(cloth) {
  if (!S.logo || S.logo === 'none') return;
  const size = 92;
  ctx.save(); ctx.translate(TW / 2, TH / 2); if (rotated) ctx.rotate(Math.PI / 2);
  ctx.globalAlpha = 0.7;
  ctx.drawImage(logoCanvas(S.logo, shade(cloth, 0.45)), -size, -size, size * 2, size * 2);
  ctx.restore();
}

function cushionPolys() {
  const cm = CM, sm = SM, j = J;
  const tl = [[cm - j, -j], [cm, 0], [TW / 2 - sm, 0], [TW / 2 - sm + 6, -j]];
  const tr = [[TW / 2 + sm - 6, -j], [TW / 2 + sm, 0], [TW - cm, 0], [TW - cm + j, -j]];
  const lf = [[-j, cm - j], [0, cm], [0, TH - cm], [-j, TH - cm + j]];
  const flipY = p => p.map(([x, y]) => [x, TH - y]), flipX = p => p.map(([x, y]) => [TW - x, y]);
  return [tl, tr, flipY(tl), flipY(tr), lf, flipX(lf)];
}
let feltCache = null;
function feltPattern() {
  // fine cloth texture (tiny light/dark specks), made once
  if (feltCache) return feltCache;
  const c = document.createElement('canvas'); c.width = c.height = 96; const g = c.getContext('2d');
  let seed = 5; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 1400; i++) { g.fillStyle = rnd() < 0.5 ? 'rgba(0,0,0,0.07)' : 'rgba(255,255,255,0.05)'; g.fillRect(rnd() * 96, rnd() * 96, 1, 1); }
  return (feltCache = ctx.createPattern(c, 'repeat'));
}
function railClip(side) {           // 0 top, 1 bottom, 2 left, 3 right: trapezoid of each rail
  ctx.beginPath();
  if (side === 0) { ctx.moveTo(-RAIL, -RAIL); ctx.lineTo(TW + RAIL, -RAIL); ctx.lineTo(TW + J, -J); ctx.lineTo(-J, -J); }
  if (side === 1) { ctx.moveTo(-RAIL, TH + RAIL); ctx.lineTo(TW + RAIL, TH + RAIL); ctx.lineTo(TW + J, TH + J); ctx.lineTo(-J, TH + J); }
  if (side === 2) { ctx.moveTo(-RAIL, -RAIL); ctx.lineTo(-J, -J); ctx.lineTo(-J, TH + J); ctx.lineTo(-RAIL, TH + RAIL); }
  if (side === 3) { ctx.moveTo(TW + RAIL, -RAIL); ctx.lineTo(TW + J, -J); ctx.lineTo(TW + J, TH + J); ctx.lineTo(TW + RAIL, TH + RAIL); }
  ctx.closePath();
}
function drawTable() {
  const cloth = (CLOTHS.find(c => c.id === S.cloth) || CLOTHS[0]).c;
  // table shadow on the floor
  ctx.save(); ctx.shadowColor = 'rgba(0,0,0,0.7)'; ctx.shadowBlur = 34 * scale * dpr; ctx.shadowOffsetY = 12 * scale * dpr;
  ctx.fillStyle = curWood().base[1]; rrect(-RAIL, -RAIL, TW + 2 * RAIL, TH + 2 * RAIL, RAIL_R); ctx.fill(); ctx.restore();
  // wood rails, grain running along each rail, with a rounded (bevelled) look
  const wood = woodPattern();
  ctx.save(); rrect(-RAIL, -RAIL, TW + 2 * RAIL, TH + 2 * RAIL, RAIL_R); ctx.clip();
  for (let side = 0; side < 4; side++) {
    ctx.save(); railClip(side); ctx.clip();
    ctx.fillStyle = wood;
    if (side < 2) { ctx.translate(side ? 140 : 0, side ? TH + J : -RAIL); ctx.fillRect(-RAIL - 200, -10, TW + 2 * RAIL + 400, RAIL + 10); }
    else { ctx.translate(side === 2 ? -J : TW + RAIL, side === 2 ? 60 : -40); ctx.rotate(Math.PI / 2); ctx.fillRect(-RAIL - 200, -10, TH + 2 * RAIL + 400, RAIL + 10); }
    ctx.restore();
    // bevel: dark outer lip, bright ridge, soft shade toward the cushion
    ctx.save(); railClip(side); ctx.clip();
    const w = RAIL - J;
    const pts = [[0, -RAIL, 0, -J], [0, TH + RAIL, 0, TH + J], [-RAIL, 0, -J, 0], [TW + RAIL, 0, TW + J, 0]][side];
    const bg = ctx.createLinearGradient(...pts);
    bg.addColorStop(0, 'rgba(60,20,0,0.55)'); bg.addColorStop(0.1, 'rgba(255,220,170,0.28)'); bg.addColorStop(0.22, 'rgba(255,220,170,0.08)');
    bg.addColorStop(0.75, 'rgba(0,0,0,0)'); bg.addColorStop(1, 'rgba(50,15,0,0.45)');
    ctx.fillStyle = bg; ctx.fillRect(-RAIL, -RAIL, TW + 2 * RAIL, TH + 2 * RAIL);
    ctx.restore();
  }
  ctx.restore();
  ctx.strokeStyle = 'rgba(55,20,3,0.85)'; ctx.lineWidth = 3; rrect(-RAIL + 1.5, -RAIL + 1.5, TW + 2 * RAIL - 3, TH + 2 * RAIL - 3, RAIL_R - 1.5); ctx.stroke();
  ctx.fillStyle = 'rgba(45,15,2,0.85)'; ctx.fillRect(-J - 3, -J - 3, TW + 2 * J + 6, TH + 2 * J + 6);     // seam between wood and cushions
  // green cloth with a soft light in the middle and fine texture
  const fg = ctx.createRadialGradient(TW / 2, TH / 2, 40, TW / 2, TH / 2, TW * 0.6);
  fg.addColorStop(0, shade(cloth, 0.14)); fg.addColorStop(1, shade(cloth, -0.12));
  ctx.fillStyle = fg; ctx.fillRect(-J, -J, TW + 2 * J, TH + 2 * J);
  ctx.fillStyle = feltPattern(); ctx.fillRect(-J, -J, TW + 2 * J, TH + 2 * J);
  drawTableLogo(cloth);
  // cushions
  for (const poly of cushionPolys()) {
    ctx.beginPath(); poly.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)); ctx.closePath();
    ctx.fillStyle = shade(cloth, 0.04); ctx.fill();
  }
  ctx.strokeStyle = 'rgba(255,255,255,0.16)'; ctx.lineWidth = 3; ctx.strokeRect(-J + 2, -J + 2, TW + 2 * J - 4, TH + 2 * J - 4);
  ctx.lineCap = 'round';
  ctx.strokeStyle = shade(cloth, -0.4); ctx.lineWidth = 3;
  for (const s of SEGS) { ctx.beginPath(); ctx.moveTo(s[0], s[1]); ctx.lineTo(s[2], s[3]); ctx.stroke(); }
  ctx.save(); ctx.beginPath(); ctx.rect(0, 0, TW, TH); ctx.clip();
  ctx.strokeStyle = 'rgba(0,0,0,0.16)'; ctx.lineWidth = 14; ctx.strokeRect(-4, -4, TW + 8, TH + 8); ctx.restore();
  // pockets: big white rings with deep black holes
  POCKETS.forEach((p, i) => {
    const side = i === 1 || i === 4;
    const ring = side ? 46 : 56, hole = p.h;
    const [sx, sy] = sv(3, 5);
    ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.beginPath(); ctx.arc(p.x + sx, p.y + sy, ring, 0, Math.PI * 2); ctx.fill();
    const [lx, ly] = sv(-14, -18);
    const cg = ctx.createRadialGradient(p.x + lx, p.y + ly, 6, p.x, p.y, ring);
    cg.addColorStop(0, '#ffffff'); cg.addColorStop(0.72, '#f3f3f0'); cg.addColorStop(1, '#c4c4bf');
    ctx.fillStyle = cg; ctx.beginPath(); ctx.arc(p.x, p.y, ring, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.3)'; ctx.lineWidth = 1.5; ctx.stroke();
    // inner grey lip
    ctx.fillStyle = '#9c9c98'; ctx.beginPath(); ctx.arc(p.x, p.y, hole + 3, 0, Math.PI * 2); ctx.fill();
    const pg = ctx.createRadialGradient(p.x, p.y, 2, p.x, p.y, hole);
    pg.addColorStop(0, '#000'); pg.addColorStop(0.7, '#050505'); pg.addColorStop(1, '#262626');
    ctx.fillStyle = pg; ctx.beginPath(); ctx.arc(p.x, p.y, hole, 0, Math.PI * 2); ctx.fill();
    const [ix, iy] = sv(2, 5);
    ctx.fillStyle = 'rgba(0,0,0,0.7)'; ctx.beginPath(); ctx.arc(p.x + ix, p.y + iy, hole * 0.85, 0, Math.PI * 2); ctx.fill();
  });
  // head string & foot spot
  ctx.fillStyle = '#ffffff40'; ctx.beginPath(); ctx.arc(FOOT.x, FOOT.y, 3, 0, Math.PI * 2); ctx.fill();
  if (G.breakShot && G.ballInHand) {
    ctx.strokeStyle = '#ffffffcc'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(KITCHEN_X, 0); ctx.lineTo(KITCHEN_X, TH); ctx.stroke();
  }
}

// ----- balls: each colour is painted once (with shading, shine and shadow) and reused -----
const BALL_HALF = R * 1.95;            // sprite covers ball + its shadow
const ballSprites = new Map();
function paintBall(g, n, svf, part) {
  const base = colorOf(n), cue = n === 0, black = n === 8;
  if (part === 'shadow') {
  // soft shadow on the cloth
  const [shx, shy] = svf(3.5, 5.5);
  const sg = g.createRadialGradient(shx, shy, R * 0.1, shx, shy, R * 1.35);
  sg.addColorStop(0, 'rgba(0,0,0,0.6)'); sg.addColorStop(0.55, 'rgba(0,0,0,0.33)'); sg.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = sg; g.beginPath(); g.arc(shx, shy, R * 1.35, 0, Math.PI * 2); g.fill();
  const [cx, cy] = svf(1, 1.6);
  g.fillStyle = 'rgba(0,0,0,0.4)'; g.beginPath(); g.arc(cx, cy, R * 0.97, 0, Math.PI * 2); g.fill();
  return; }
  g.save(); g.beginPath(); g.arc(0, 0, R, 0, Math.PI * 2); g.clip();
  // body: lit from the top-left, deep colour toward the edge
  const [lx, ly] = svf(-R * 0.38, -R * 0.42);
  const body = g.createRadialGradient(lx, ly, R * 0.05, lx * 0.4, ly * 0.4, R * 1.35);
  if (black) { body.addColorStop(0, '#5a5a5a'); body.addColorStop(0.35, '#262626'); body.addColorStop(0.8, '#0b0b0b'); body.addColorStop(1, '#000'); }
  else if (cue) { body.addColorStop(0, '#ffffff'); body.addColorStop(0.45, '#f4f3ec'); body.addColorStop(0.8, '#cfcdc2'); body.addColorStop(1, '#9d9b90'); }
  else { body.addColorStop(0, shade(base, 0.45)); body.addColorStop(0.35, shade(base, 0.08)); body.addColorStop(0.72, shade(base, -0.3)); body.addColorStop(1, shade(base, -0.62)); }
  g.fillStyle = body; g.fillRect(-R, -R, 2 * R, 2 * R);
  // light bouncing up from the green cloth on the lower-right edge
  const [bx, by] = svf(R * 0.55, R * 0.62);
  const bounce = g.createRadialGradient(bx, by, 0, bx, by, R * 0.75);
  bounce.addColorStop(0, black ? 'rgba(120,200,120,0.22)' : cue ? 'rgba(170,230,170,0.35)' : 'rgba(255,255,255,0.22)'); bounce.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = bounce; g.fillRect(-R, -R, 2 * R, 2 * R);
  // soft glossy glow
  const gl = g.createRadialGradient(lx, ly, 0, lx, ly, R * 0.62);
  gl.addColorStop(0, black ? 'rgba(255,255,255,0.45)' : 'rgba(255,255,255,0.6)'); gl.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gl; g.fillRect(-R, -R, 2 * R, 2 * R);
  // sharp shine spot (window reflection) + tiny second sparkle
  const [hx, hy] = svf(-R * 0.36, -R * 0.4);
  g.save(); g.translate(hx, hy); g.rotate(Math.atan2(hy, hx) + Math.PI / 2);
  g.fillStyle = 'rgba(255,255,255,0.95)'; g.beginPath(); g.ellipse(0, 0, R * 0.22, R * 0.15, 0, 0, Math.PI * 2); g.fill();
  g.restore();
  const [sx2, sy2] = svf(R * 0.35, R * 0.45);
  g.fillStyle = 'rgba(255,255,255,0.35)'; g.beginPath(); g.arc(sx2, sy2, R * 0.08, 0, Math.PI * 2); g.fill();
  g.restore();
  // thin dark outline so balls stay crisp against each other
  g.strokeStyle = 'rgba(0,0,0,0.45)'; g.lineWidth = Math.max(0.6, R * 0.06);
  g.beginPath(); g.arc(0, 0, R - g.lineWidth / 2, 0, Math.PI * 2); g.stroke();
}
function ballSprite(n, part) {
  const key = part === 'shadow' ? 's' : (n === 0 ? 'c' : n === 8 ? 'k' : n < 8 ? 'r' : 'y');
  const px = Math.max(8, Math.ceil(BALL_HALF * 2 * scale * dpr));
  const id = key + (rotated ? 'R' : 'L') + px;
  let s = ballSprites.get(id);
  if (!s) {
    s = document.createElement('canvas'); s.width = s.height = px;
    const g = s.getContext('2d'); g.scale(px / (2 * BALL_HALF), px / (2 * BALL_HALF)); g.translate(BALL_HALF, BALL_HALF);
    paintBall(g, n, sv, part);
    if (ballSprites.size > 40) ballSprites.clear();
    ballSprites.set(id, s);
  }
  return s;
}
function drawBallShadow(b) { ctx.drawImage(ballSprite(b.n, 'shadow'), b.x - BALL_HALF, b.y - BALL_HALF, BALL_HALF * 2, BALL_HALF * 2); }
function drawBallBody(b) { ctx.drawImage(ballSprite(b.n, 'body'), b.x - BALL_HALF, b.y - BALL_HALF, BALL_HALF * 2, BALL_HALF * 2); }
function drawBall(b) { drawBallShadow(b); drawBallBody(b); }

// ----- balls dropping into a pocket -----
const FALL_TIME = 0.5;
let fallT = 0;
function drawFalling() {
  const now = performance.now(), dt = Math.min(0.05, (now - fallT) / 1000 || 0); fallT = now;
  G.falling = G.falling.filter(f => f.t < FALL_TIME);
  for (const f of G.falling) {
    const p = f.p; f.t += dt;
    // keeps rolling a little, pulled down toward the centre, bouncing off the back of the hole
    f.vx *= Math.pow(0.02, dt); f.vy *= Math.pow(0.02, dt);
    f.vx += (p.x - f.x) * 30 * dt; f.vy += (p.y - f.y) * 30 * dt;
    f.x += f.vx * dt; f.y += f.vy * dt;
    const k = Math.min(1, f.t / FALL_TIME), s = 1 - 0.5 * k * k;          // shrinks as it falls (gravity eases in)
    const lim = p.h - R * s, dx = f.x - p.x, dy = f.y - p.y, d = Math.hypot(dx, dy);
    if (d > lim && d > 0) {
      f.x = p.x + dx / d * lim; f.y = p.y + dy / d * lim;
      const vn = (f.vx * dx + f.vy * dy) / d;
      if (vn > 0) { f.vx -= 1.5 * vn * dx / d; f.vy -= 1.5 * vn * dy / d; if (!f.knocked && vn > 120) { f.knocked = true; sfx('rattle', Math.min(1, vn / 600)); } }
    }
    ctx.save();
    ctx.beginPath(); ctx.arc(p.x, p.y, p.h, 0, Math.PI * 2); ctx.clip();
    ctx.translate(f.x, f.y); ctx.scale(s, s);
    const spr = ballSprite(f.n, 'body');
    ctx.drawImage(spr, -BALL_HALF, -BALL_HALF, BALL_HALF * 2, BALL_HALF * 2);
    ctx.fillStyle = `rgba(0,0,0,${0.85 * k})`; ctx.beginPath(); ctx.arc(0, 0, R + 0.5, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }
}

// ----- ball-return racks under the two bottom corners -----
// Path (left rack): a curve out of the corner, then a straight golden tube; the right rack is mirrored.
const RK = { mx: -RAIL + 24, y0: TH + RAIL - 4, rc: 32, ls: 254, w: R + 2.5 };
RK.x0 = RK.mx + RK.rc; RK.ty = RK.y0 + RK.rc; RK.arc = Math.PI / 2 * RK.rc; RK.len = RK.arc + RK.ls; RK.end = RK.x0 + RK.ls;
let racks = [new Map(), new Map()], rackT = 0;
function rackPoint(i, s) {
  let x, y;
  if (s < RK.arc) { const th = Math.PI - s / RK.rc; x = RK.x0 + RK.rc * Math.cos(th); y = RK.y0 + RK.rc * Math.sin(th); }
  else { x = RK.x0 + (s - RK.arc); y = RK.ty; }
  return i ? [TW - x, y] : [x, y];
}
function updateRacks() {
  const now = performance.now(), dt = Math.min(0.05, (now - rackT) / 1000 || 0); rackT = now;
  [0, 1].forEach(i => {
    const list = trayBalls(i), m = racks[i];
    for (const n of [...m.keys()]) if (!list.some(b => b.n === n)) m.delete(n);
    list.forEach((b, j) => {
      let st = m.get(b.n);
      if (!st) { st = { s: -70, v: 140 }; m.set(b.n, st); }          // starts hidden inside the corner, then rolls out
      const target = RK.len - j * (2 * R + 0.6);
      if (st.s < target) {
        st.v += 650 * dt; st.s += st.v * dt;
        if (st.s >= target) { st.s = target; if (st.v > 120) sfx('clack', 0.5); st.v = 0; }
      } else st.s = target;
    });
  });
}
function rackGold(path, w) {
  const [hx, hy] = sv(-0.6, -0.9);
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  ctx.strokeStyle = '#6e4f17'; ctx.lineWidth = w + 2; path(); ctx.stroke();
  ctx.strokeStyle = '#d6ab4a'; ctx.lineWidth = w; path(); ctx.stroke();
  ctx.save(); ctx.translate(hx, hy); ctx.strokeStyle = 'rgba(255,244,196,0.9)'; ctx.lineWidth = w * 0.35; path(); ctx.stroke(); ctx.restore();
}
function drawRacks() {
  const w = RK.w;
  const tube = () => {
    ctx.beginPath(); ctx.moveTo(RK.x0 - (RK.rc - w), RK.y0);
    ctx.arc(RK.x0, RK.y0, RK.rc - w, Math.PI, Math.PI / 2, true);
    ctx.lineTo(RK.end, RK.ty - w);
    ctx.arc(RK.end, RK.ty, w, -Math.PI / 2, Math.PI / 2, false);
    ctx.lineTo(RK.x0, RK.ty + w);
    ctx.arc(RK.x0, RK.y0, RK.rc + w, Math.PI / 2, Math.PI, false);
  };
  const brackets = () => {
    ctx.beginPath();
    for (const bx of [RK.x0 + 70, RK.x0 + 190]) { ctx.moveTo(bx, TH + RAIL - 3); ctx.lineTo(bx, RK.ty + w); }
  };
  for (const i of [0, 1]) {
    ctx.save();
    if (i) { ctx.translate(TW, 0); ctx.scale(-1, 1); }
    const [shx, shy] = sv(3, 6);
    ctx.save(); ctx.translate(i ? -shx : shx, shy); ctx.strokeStyle = 'rgba(0,0,0,0.35)'; ctx.lineWidth = 7; tube(); ctx.stroke(); brackets(); ctx.stroke(); ctx.restore();
    ctx.fillStyle = 'rgba(0,0,0,0.25)'; tube(); ctx.closePath(); ctx.fill();        // dark inside of the tray
    // opening in the rail corner
    ctx.fillStyle = '#0c0805'; ctx.beginPath(); ctx.ellipse(RK.mx, RK.y0 - 1, w, 6, 0, 0, Math.PI * 2); ctx.fill();
    rackGold(brackets, 3.2);
    ctx.restore();
    // balls in this rack
    for (const [n, st] of racks[i]) {
      if (st.s < 0) continue;
      const [x, y] = rackPoint(i, st.s);
      ctx.save(); ctx.globalAlpha = clamp(st.s / 14, 0, 1); drawBall({ x, y, n }); ctx.restore();
    }
    ctx.save();
    if (i) { ctx.translate(TW, 0); ctx.scale(-1, 1); }
    rackGold(tube, 3.4);
    ctx.restore();
  }
}

function guide() {
  const c = cueBall(), dx = Math.cos(G.aim), dy = Math.sin(G.aim);
  let tMin = Infinity, hit = null;
  for (const b of G.balls) {
    if (b.potted || b.n === 0) continue;
    const fx = c.x - b.x, fy = c.y - b.y, bq = fx * dx + fy * dy, cq = fx * fx + fy * fy - 4 * R * R, disc = bq * bq - cq;
    if (disc < 0) continue;
    const t = -bq - Math.sqrt(disc);
    if (t > 0 && t < tMin) { tMin = t; hit = b; }
  }
  let tw = Infinity;
  if (dx > 0) tw = Math.min(tw, (TW - R - c.x) / dx); if (dx < 0) tw = Math.min(tw, (R - c.x) / dx);
  if (dy > 0) tw = Math.min(tw, (TH - R - c.y) / dy); if (dy < 0) tw = Math.min(tw, (R - c.y) / dy);
  if (tw < tMin) { tMin = tw; hit = null; }
  return { x: c.x + dx * tMin, y: c.y + dy * tMin, hit, dx, dy };
}

function drawGuide() {
  const c = cueBall(), g = guide(), p = cur();
  const spin = cur().ai ? { x: 0, y: 0 } : G.spin;
  let illegal = false;
  if (g.hit && !G.breakShot) {
    const n = g.hit.n;
    if (!p.group) illegal = n === 8;
    else illegal = remaining(p.group) ? groupOf(n) !== p.group : n !== 8;
  }
  ctx.lineCap = 'round';
  ctx.strokeStyle = 'rgba(255,255,255,0.8)'; ctx.lineWidth = 1.6;
  ctx.beginPath(); ctx.moveTo(c.x, c.y); ctx.lineTo(g.x, g.y); ctx.stroke();
  ctx.strokeStyle = illegal ? '#ff5252' : 'rgba(255,255,255,0.95)';
  ctx.beginPath(); ctx.arc(g.x, g.y, R, 0, Math.PI * 2); ctx.stroke();
  const arrow = (x, y, dx, dy, len, color, width) => {
    const ex = x + dx * len, ey = y + dy * len;
    ctx.setLineDash([10, 6]);
    ctx.strokeStyle = 'rgba(0,0,0,0.45)'; ctx.lineWidth = width + 2.5;
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(ex, ey); ctx.stroke();
    ctx.strokeStyle = color; ctx.lineWidth = width;
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(ex, ey); ctx.stroke(); ctx.setLineDash([]);
    const a = Math.atan2(dy, dx), h = 9;
    ctx.fillStyle = color; ctx.beginPath(); ctx.moveTo(ex + Math.cos(a) * 2, ey + Math.sin(a) * 2);
    ctx.lineTo(ex - Math.cos(a - 0.45) * h, ey - Math.sin(a - 0.45) * h); ctx.lineTo(ex - Math.cos(a + 0.45) * h, ey - Math.sin(a + 0.45) * h); ctx.fill();
  };
  if (g.hit) {
    if (illegal) {
      ctx.beginPath(); ctx.moveTo(g.x - 6, g.y - 6); ctx.lineTo(g.x + 6, g.y + 6); ctx.moveTo(g.x + 6, g.y - 6); ctx.lineTo(g.x - 6, g.y + 6); ctx.stroke();
      return;
    }
    let nx = g.hit.x - g.x, ny = g.hit.y - g.y; const l = Math.hypot(nx, ny); nx /= l; ny /= l;
    const dot = g.dx * nx + g.dy * ny;
    // object ball direction
    ctx.strokeStyle = 'rgba(255,255,255,0.95)'; ctx.lineWidth = 1.8;
    ctx.beginPath(); ctx.moveTo(g.hit.x, g.hit.y); ctx.lineTo(g.hit.x + nx * 130 * dot, g.hit.y + ny * 130 * dot); ctx.stroke();
    // cue ball after contact: tangent line + follow/draw from spin
    const k = (1 + BALL_E) / 2;
    let vx = g.dx - nx * dot * k + g.dx * spin.y * SPIN_FOLLOW, vy = g.dy - ny * dot * k + g.dy * spin.y * SPIN_FOLLOW;
    const m = Math.hypot(vx, vy);
    if (m > 0.04) arrow(g.x, g.y, vx / m, vy / m, 40 + 110 * Math.min(1, m), '#ff3b3b', 3.2);
  } else {
    // bounce off the cushion (side spin bends it)
    let nx = 0, ny = 0;
    if (g.x <= R + 0.5) nx = 1; else if (g.x >= TW - R - 0.5) nx = -1;
    if (g.y <= R + 0.5) ny = 1; else if (g.y >= TH - R - 0.5) ny = -1;
    const nl = Math.hypot(nx, ny) || 1; nx /= nl; ny /= nl;
    const vn = g.dx * nx + g.dy * ny;
    let rx = g.dx - (1 + CUSH_E) * vn * nx, ry = g.dy - (1 + CUSH_E) * vn * ny;
    if (spin.x) {
      const tx = -ny, ty = nx, side = Math.sign(-g.dy * tx + g.dx * ty) || 1;
      rx += tx * side * spin.x * -vn * SPIN_SIDE; ry += ty * side * spin.x * -vn * SPIN_SIDE;
    }
    const m = Math.hypot(rx, ry);
    if (m > 0.04) arrow(g.x, g.y, rx / m, ry / m, 90, '#ff3b3b', 3.2);
  }
}

function drawCue() {
  const c = cueBall(), cue = CUES.find(q => q.id === S.cue) || CUES[0];
  const pull = 8 + G.power * 110, L = 440, x0 = R + pull;
  ctx.save(); ctx.translate(c.x, c.y); ctx.rotate(G.aim + Math.PI);
  if (!cur().ai) ctx.translate(0, -G.spin.x * R * 0.7);
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.beginPath(); ctx.moveTo(x0 + 6, 5); ctx.lineTo(x0 + L + 6, 11); ctx.lineTo(x0 + L + 6, 19); ctx.lineTo(x0 + 6, 11); ctx.fill();
  const sg = ctx.createLinearGradient(x0, 0, x0 + L, 0);
  sg.addColorStop(0, cue.c[0]); sg.addColorStop(0.55, cue.c[0]); sg.addColorStop(0.6, cue.c[1]); sg.addColorStop(1, shade(cue.c[1], -0.3));
  ctx.fillStyle = sg;
  ctx.beginPath(); ctx.moveTo(x0, -3); ctx.lineTo(x0 + L, -7); ctx.lineTo(x0 + L, 7); ctx.lineTo(x0, 3); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#111'; ctx.fillRect(x0 + L * 0.7, -6.2, L * 0.15, 12.4);
  ctx.fillStyle = '#f5f5f5'; ctx.fillRect(x0 + 4, -3, 8, 6);
  ctx.fillStyle = '#3d8bff'; ctx.fillRect(x0, -3, 4, 6);
  ctx.fillStyle = 'rgba(255,255,255,0.25)';
  ctx.beginPath(); ctx.moveTo(x0, -2.5); ctx.lineTo(x0 + L, -5.5); ctx.lineTo(x0 + L, -3); ctx.lineTo(x0, -1); ctx.fill();
  ctx.restore();
}

function drawPowerMeter() {
  const c = cueBall(), v = G.power;
  const [ox, oy] = sv(0, -R - 30);
  ctx.save(); ctx.translate(c.x + ox, c.y + oy); if (rotated) ctx.rotate(Math.PI / 2);
  const W = 90, H = 10;
  ctx.fillStyle = 'rgba(0,0,0,0.6)'; rrect(-W / 2 - 3, -H / 2 - 3, W + 6, H + 6, 8); ctx.fill();
  const g = ctx.createLinearGradient(-W / 2, 0, W / 2, 0);
  g.addColorStop(0, '#2fd15a'); g.addColorStop(0.55, '#f2d21a'); g.addColorStop(1, '#e53935');
  ctx.fillStyle = g; rrect(-W / 2, -H / 2, W * v, H, 5); ctx.fill();
  ctx.fillStyle = '#fff'; ctx.font = 'bold 12px Arial'; ctx.textAlign = 'center'; ctx.textBaseline = 'bottom';
  ctx.fillText(Math.round(v * 100) + '%', 0, -H / 2 - 5);
  ctx.restore();
}
function draw() {
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  const k = scale * dpr;
  if (rotated) ctx.setTransform(0, -k, k, 0, RAIL * k, (WORLD_W - RAIL) * k);   // head of table at the bottom
  else ctx.setTransform(k, 0, 0, k, RAIL * k, RAIL * k);
  drawTable();
  updateRacks(); drawRacks(); drawFalling();
  const aiming = G.phase === 'aim' && !G.over && !cueBall().potted;
  const human = !cur().ai;
  if (aiming && (human || (G.ai && G.ai.stage === 'aim'))) drawGuide();
  for (const b of G.balls) if (!b.potted) drawBallShadow(b);
  for (const b of G.balls) if (!b.potted) drawBallBody(b);
  if (aiming && G.ballInHand && human && G.drag !== 'pull') {
    const c = cueBall();
    ctx.strokeStyle = '#ffd23f'; ctx.lineWidth = 2; ctx.setLineDash([5, 5]);
    ctx.beginPath(); ctx.arc(c.x, c.y, R + 7, 0, Math.PI * 2); ctx.stroke(); ctx.setLineDash([]);
    ctx.fillStyle = '#ffd23f'; ctx.font = 'bold 13px Arial'; ctx.textAlign = 'center';
    const [lx, ly] = sv(0, -R - 14);
    ctx.save(); ctx.translate(c.x + lx, c.y + ly); if (rotated) ctx.rotate(Math.PI / 2);
    ctx.fillText('✋ drag', 0, 0); ctx.restore();
  }
  if (aiming && (human || (G.ai && G.ai.stage === 'aim')) && G.drag !== 'cue') drawCue();
  if (aiming && human && G.drag === 'pull') drawPowerMeter();
}

// ====================== LOOP ======================
let last = 0, screen = 'home';
function frame(t) {
  const dt = Math.min(0.033, (t - last) / 1000 || 0); last = t;
  if (G && screen === 'game') {
    if (G.phase === 'moving') {
      const n = 12;
      for (let i = 0; i < n; i++) physicsStep(dt / n);
      if (G.balls.every(b => b.potted || (b.vx === 0 && b.vy === 0))) endShot();
    } else if (G.phase === 'aim' && !G.over && cur().ai) aiUpdate(dt);
    draw();
    setPowerUI(G.phase === 'aim' ? G.power : 0);
  }
  requestAnimationFrame(frame);
}

// ====================== INPUT ======================
function toWorld(e) {
  const r = canvas.getBoundingClientRect();
  if (rotated) {
    const X = (e.clientX - r.left) / r.width * WORLD_H, Y = (e.clientY - r.top) / r.height * WORLD_W;
    return { x: WORLD_W - RAIL - Y, y: X - RAIL };
  }
  return { x: (e.clientX - r.left) / r.width * WORLD_W - RAIL, y: (e.clientY - r.top) / r.height * WORLD_H - RAIL };
}
const canAct = () => G && G.phase === 'aim' && !G.over && !cur().ai;
function setAim(p) { const c = cueBall(); if (Math.hypot(p.x - c.x, p.y - c.y) > 4) G.aim = Math.atan2(p.y - c.y, p.x - c.x); }

const PULL_RANGE = 230;   // how far (table units) you pull the cue back for full power
let pullStart = 0;
function alongAim(p) { const c = cueBall(); return (p.x - c.x) * Math.cos(G.aim) + (p.y - c.y) * Math.sin(G.aim); }
function onCueStick(p) {
  const c = cueBall(), dx = p.x - c.x, dy = p.y - c.y;
  const along = dx * Math.cos(G.aim) + dy * Math.sin(G.aim), perp = -dx * Math.sin(G.aim) + dy * Math.cos(G.aim);
  return along < -R * 1.6 && along > -R - 470 && Math.abs(perp) < 34;
}
canvas.addEventListener('pointerdown', e => {
  audio();
  if (!canAct()) return;
  const p = toWorld(e), c = cueBall();
  canvas.setPointerCapture(e.pointerId);
  if (G.ballInHand && Math.hypot(p.x - c.x, p.y - c.y) < R * 2.6) G.drag = 'cue';
  else if (onCueStick(p)) { G.drag = 'pull'; pullStart = alongAim(p); G.power = 0; }
  else { G.drag = 'aim'; setAim(p); }
});
canvas.addEventListener('pointermove', e => {
  if (!G || !G.drag || !canAct()) return;
  const p = toWorld(e);
  if (G.drag === 'cue') {
    const kitchen = G.breakShot, c = cueBall();
    const x = clamp(p.x, R, kitchen ? KITCHEN_X : TW - R), y = clamp(p.y, R, TH - R);
    if (validCuePos(x, y, kitchen)) { c.x = x; c.y = y; }
  } else if (G.drag === 'pull') G.power = clamp((pullStart - alongAim(p)) / PULL_RANGE, 0, 1);
  else if (G.drag === 'aim') setAim(p);
});
const endDrag = () => {
  if (!G) return;
  if (G.drag === 'pull') {
    G.drag = null;
    if (canAct() && G.power > 0.03) shoot(G.power); else G.power = 0;
  } else if (G.drag === 'aim' || G.drag === 'cue') G.drag = null;
};
canvas.addEventListener('pointerup', endDrag);
canvas.addEventListener('pointercancel', () => { if (G) { if (G.drag === 'pull') G.power = 0; G.drag = null; } });
canvas.addEventListener('wheel', e => { if (!canAct()) return; e.preventDefault(); G.aim += Math.sign(e.deltaY) * (e.shiftKey ? 0.02 : 0.003); }, { passive: false });

// power bar
// ----- power cues: left = player 1, right = player 2 -----
const cues = [$('power'), $('power2')].map((el, i) => ({ el, i, knob: el.querySelector('.pc-knob'), fill: el.querySelector('.pc-fill'), shown: -1 }));
function showPower(pc, v) {
  v = clamp(v || 0, 0, 1);
  if (Math.abs(v - pc.shown) < 0.002) return; pc.shown = v;
  if (rotated) {
    const travel = Math.max(0, pc.el.clientWidth - pc.knob.offsetWidth - 16);
    pc.knob.style.transform = `translateX(${v * travel}px)`; pc.fill.style.width = (v * 100) + '%'; pc.fill.style.height = '100%';
  } else {
    const travel = Math.max(0, pc.el.clientHeight - pc.knob.offsetHeight - 12);
    pc.knob.style.transform = `translateY(${v * travel}px)`; pc.fill.style.height = (v * 100) + '%'; pc.fill.style.width = '';
  }
}
function setPowerUI(v) {
  for (const pc of cues) {
    const mine = G && pc.i === G.turn && !G.over;
    pc.el.classList.toggle('inactive', !mine);
    showPower(pc, mine ? v : 0);
  }
}
let powerStart = null, powerCue = null;
for (const pc of cues) {
  const pos = e => {
    const r = pc.el.getBoundingClientRect();
    return rotated ? (e.clientX - r.left) / Math.max(1, r.width - pc.knob.offsetWidth) : (e.clientY - r.top) / Math.max(1, r.height - pc.knob.offsetHeight);
  };
  pc.el.addEventListener('pointerdown', e => {
    audio(); if (!canAct() || G.turn !== pc.i) return;
    powerCue = pc; powerStart = pos(e); pc.el.setPointerCapture(e.pointerId);
    G.power = 0; G.drag = 'power';
  });
  pc.el.addEventListener('pointermove', e => {
    if (powerCue !== pc || !canAct()) return;
    G.power = clamp(pos(e) - powerStart, 0, 1);
  });
  pc.el.addEventListener('pointerup', () => {
    if (powerCue !== pc) return; powerCue = null;
    if (!canAct()) return;
    if (G.power > 0.03) shoot(G.power); else { G.power = 0; G.drag = null; }
  });
  pc.el.addEventListener('pointercancel', () => { powerCue = null; if (G) { G.power = 0; G.drag = null; } });
}

// ----- spin control (white ball under the table) -----
function updateSpinUI() {
  const s = G ? G.spin : { x: 0, y: 0 };
  for (const id of ['spinDot', 'spinBigDot']) {
    const d = $(id); d.style.left = (50 + s.x * 42) + '%'; d.style.top = (50 - s.y * 42) + '%';
  }
}
$('spinBtn').onclick = () => { if (!canAct()) return; updateSpinUI(); $('spinPop').classList.add('show'); };
const spinBig = $('spinBig');
let spinDrag = false;
function setSpinFrom(e) {
  const r = spinBig.getBoundingClientRect();
  let x = (e.clientX - r.left) / r.width * 2 - 1, y = -((e.clientY - r.top) / r.height * 2 - 1);
  const m = Math.hypot(x, y), lim = 0.9;
  if (m > lim) { x *= lim / m; y *= lim / m; }
  G.spin = { x: x / lim, y: y / lim }; updateSpinUI();
}
spinBig.addEventListener('pointerdown', e => { if (!canAct()) return; spinDrag = true; spinBig.setPointerCapture(e.pointerId); setSpinFrom(e); });
spinBig.addEventListener('pointermove', e => { if (spinDrag && canAct()) setSpinFrom(e); });
spinBig.addEventListener('pointerup', () => spinDrag = false);
spinBig.addEventListener('pointercancel', () => spinDrag = false);
$('spinReset').onclick = () => { if (G) { G.spin = { x: 0, y: 0 }; updateSpinUI(); } };
$('spinDone').onclick = () => $('spinPop').classList.remove('show');
$('spinPop').addEventListener('pointerdown', e => { if (e.target.id === 'spinPop') $('spinPop').classList.remove('show'); });

// keyboard (desktop)
let keyPower = null;
window.addEventListener('keydown', e => {
  if (screen !== 'game' || !canAct()) return;
  if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') { G.aim -= e.shiftKey ? 0.02 : 0.003; e.preventDefault(); }
  if (e.key === 'ArrowRight' || e.key === 'ArrowDown') { G.aim += e.shiftKey ? 0.02 : 0.003; e.preventDefault(); }
  if (e.code === 'Space' && !e.repeat) { keyPower = performance.now(); e.preventDefault(); }
});
window.addEventListener('keyup', e => {
  if (e.code === 'Space' && keyPower !== null) { keyPower = null; if (canAct() && G.power > 0.03) shoot(G.power); }
});
setInterval(() => { if (keyPower !== null && canAct()) { G.power = clamp((performance.now() - keyPower) / 1500, 0, 1); setPowerUI(G.power); } }, 30);

// ====================== UI ======================
let toastTimer = null;
function showToast(msg, ms = 2000) {
  const t = $('toast'); t.textContent = msg; t.classList.add('show');
  clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove('show'), ms);
}
function showModal(title, body, buttons) {
  $('modalTitle').textContent = title; $('modalBody').innerHTML = body;
  const box = $('modalBtns'); box.innerHTML = '';
  buttons.forEach(b => {
    const el = document.createElement('button'); el.className = `btn small ${b.cls || 'gray'}`; el.textContent = b.label;
    el.onclick = () => { hideModal(); b.fn && b.fn(); }; box.appendChild(el);
  });
  $('modal').classList.add('show');
}
const hideModal = () => $('modal').classList.remove('show');

function showScreen(name) {
  screen = name;
  document.querySelectorAll('.screen').forEach(s => s.classList.toggle('active', s.id === name));
  if (name === 'menu' || name === 'home' || name === 'venues') { renderMenu(); }
  else requestAnimationFrame(resize);
  if (name !== 'menu' && previewing) { previewing = false; musicStopNow(0.4); }
}

function miniBall(n, done) {
  const c = colorOf(n);
  return `<span class="mb${done ? ' done' : ''}" style="background:radial-gradient(circle at 35% 30%, #ffffffaa, ${c} 45%)"></span>`;
}
function setAvatar(el, p) {
  el.innerHTML = ''; el.style.background = '';
  if (p.photo) { const img = new Image(); img.alt = ''; img.src = p.photo; el.appendChild(img); }
  else { el.textContent = ((p.name || '?').trim()[0] || '?').toUpperCase(); el.style.background = p.color || '#556'; }
}
function trayBalls(i) {
  const p = G.players[i];
  return G.balls.filter(b => b.potted && b.n !== 0 &&
      (b.n === 8 ? b.pottedBy === i : p.group ? groupOf(b.n) === p.group : b.pottedBy === i))
    .sort((a, b) => a.potIdx - b.potIdx);
}
function updateHUD() {
  if (!G) return;
  G.players.forEach((p, i) => {
    const el = $('hudP' + i);
    el.classList.toggle('active', G.turn === i && !G.over);
    setAvatar(el.querySelector('.avatar'), p);
    el.querySelector('.lvl').textContent = p.level;
    el.querySelector('.name').textContent = p.name;
    const box = el.querySelector('.balls');
    if (p.group) {
      const nums = p.group === 'solids' ? [1, 2, 3, 4, 5, 6, 7] : [9, 10, 11, 12, 13, 14, 15];
      box.innerHTML = nums.map(n => miniBall(n, G.balls.find(b => b.n === n).potted)).join('') + (remaining(p.group) === 0 ? miniBall(8, false) : '');
    } else box.textContent = G.breakShot ? '' : 'open table';
  });
}

function startMatch(mode, vi) {
  const v = VENUES[vi];
  if (mode === 'ai') {
    if (S.level < v.level) return showModal('Locked', `<p>Reach level ${v.level} to play at ${v.name}.</p>`, [{ label: 'OK' }]);
    if (S.coins < v.fee) return showModal('Not enough coins', `<p>You need ¢${fmt(v.fee)} to enter ${v.name}.</p>`, [{ label: 'OK', fn: () => showScreen('venues') }]);
    S.coins -= v.fee; save(); sfx('coin');
  }
  showScreen('game');
  newGame(mode, vi);
  setPowerUI(0);
  musicStart();
}

function leaveMatch() {
  const ai = G.mode === 'ai';
  showModal('Leave match?', ai ? '<p>Leaving counts as a loss and you lose your entry fee.</p>' : '<p>The match will end.</p>', [
    { label: 'Stay', cls: 'green' },
    { label: 'Leave', cls: 'red', fn: () => { if (ai) { S.losses++; S.streak = 0; save(); } G.over = true; musicStop(); showScreen('venues'); } },
  ]);
}
$('quitBtn').onclick = () => {
  if (!G || G.over) { musicStop(); return showScreen('venues'); }
  const body = G.mode === 'ai' ? `<p>Prize <b>¢${fmt(G.venue.prize)}</b></p>` : '<p>Friendly match</p>';
  showModal(G.mode === 'ai' ? G.venue.name : 'Menu', body, [
    { label: 'Resume', cls: 'green' },
    { label: S.muted ? '🔇 Sound effects: off' : '🔊 Sound effects: on', cls: 'blue', fn: () => { S.muted = !S.muted; save(); renderSettings(); } },
    { label: S.music ? '🎵 Kurdish music: on' : '🎵 Kurdish music: off', cls: S.music ? 'blue' : 'gray', fn: () => { S.music = !S.music; save(); renderSettings(); musicStart(); } },
    ...(SONGS.length > 1 ? [{ label: '⏭ Next song', cls: 'gray', fn: () => { if (S.music) { S.song = 'all'; save(); musicOn = true; const s = pickNextSong(M.song); M.pos[s.id] = 0; musicPlay(s, 0); } } }] : []),
    { label: 'Leave match', cls: 'red', fn: leaveMatch },
  ]);
};
$('cueBtn').onclick = () => {
  const owned = CUES.filter(c => S.cues.includes(c.id));
  showModal('Your cues', owned.length > 1 ? '<p>Tap a cue to use it.</p>' : '<p>Buy more cues in the Shop.</p>',
    owned.map(c => ({ label: (S.cue === c.id ? '✓ ' : '') + c.name, cls: S.cue === c.id ? 'green' : 'gray', fn: () => { S.cue = c.id; save(); } })));
};

// ----- menu -----
function renderStats() {
  $('lvlNum').textContent = S.level;
  $('xpFill').style.width = (S.xp / xpNeeded(S.level) * 100) + '%';
  $('winsNum').textContent = fmt(S.wins);
  $('coinsNum').textContent = fmt(S.coins);
  document.querySelectorAll('.cLvl').forEach(e => e.textContent = S.level);
  document.querySelectorAll('.cCoins').forEach(e => e.textContent = fmt(S.coins));
}
// ----- art helpers for menus -----
const flat = (x, y) => [x, y];
function artBall(g, n, x, y, r, number) {
  g.save(); g.translate(x, y); g.scale(r / R, r / R);
  paintBall(g, n, flat, 'shadow'); paintBall(g, n, flat, 'body');
  if (number) {
    g.fillStyle = '#fbfbf2'; g.beginPath(); g.ellipse(-R * 0.12, -R * 0.15, R * 0.45, R * 0.42, -0.3, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#111'; g.font = `bold ${R * 0.6}px Arial`; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.save(); g.translate(-R * 0.12, -R * 0.13); g.rotate(-0.3); g.fillText(number, 0, R * 0.03); g.restore();
  }
  g.restore();
}
function artCoins(g, x, y, r, n) {
  // blue playing chips with white edge stripes and a golden Kurdish sun in the middle
  const k = 0.42, th = r * 0.2;
  for (let i = 0; i < n; i++) {
    const cy = y - i * th;
    // side of the chip
    g.fillStyle = '#123b9c'; g.beginPath(); g.ellipse(x, cy + th, r, r * k, 0, 0, Math.PI); g.lineTo(x - r, cy); g.ellipse(x, cy, r, r * k, 0, Math.PI, 0, true); g.closePath(); g.fill();
    g.fillStyle = '#f2f4fa';
    for (let j = 0; j < 5; j++) {
      const a0 = (j + 0.25) * Math.PI / 5, a1 = a0 + Math.PI / 12;
      const x0 = x + Math.cos(a0) * r, x1 = x + Math.cos(a1) * r;
      g.beginPath(); g.moveTo(x0, cy + Math.sin(a0) * r * k); g.lineTo(x1, cy + Math.sin(a1) * r * k);
      g.lineTo(x1, cy + th + Math.sin(a1) * r * k); g.lineTo(x0, cy + th + Math.sin(a0) * r * k); g.fill();
    }
    g.strokeStyle = 'rgba(0,0,30,0.35)'; g.lineWidth = Math.max(0.5, r * 0.03);
    g.beginPath(); g.ellipse(x, cy + th, r, r * k, 0, 0, Math.PI); g.stroke();
    // top face
    const tg = g.createLinearGradient(x - r, cy - r * k, x + r, cy + r * k);
    tg.addColorStop(0, '#4a86ff'); tg.addColorStop(0.5, '#2a62e0'); tg.addColorStop(1, '#173fa8');
    g.fillStyle = tg; g.beginPath(); g.ellipse(x, cy, r, r * k, 0, 0, Math.PI * 2); g.fill();
    // white edge marks on top
    g.fillStyle = '#f7f9ff';
    for (let j = 0; j < 8; j++) {
      const a0 = j * Math.PI / 4 + 0.2, a1 = a0 + 0.28;
      g.beginPath(); g.moveTo(x + Math.cos(a0) * r, cy + Math.sin(a0) * r * k); g.lineTo(x + Math.cos(a1) * r, cy + Math.sin(a1) * r * k);
      g.lineTo(x + Math.cos(a1) * r * 0.8, cy + Math.sin(a1) * r * k * 0.8); g.lineTo(x + Math.cos(a0) * r * 0.8, cy + Math.sin(a0) * r * k * 0.8); g.fill();
    }
    g.strokeStyle = '#ffffff'; g.lineWidth = r * 0.07; g.beginPath(); g.ellipse(x, cy, r * 0.62, r * k * 0.62, 0, 0, Math.PI * 2); g.stroke();
    if (i === n - 1) {
      g.save(); g.translate(x, cy); g.scale(1, k); g.strokeStyle = '#ffffff'; g.lineWidth = r * 0.13; g.lineCap = 'butt';
      g.beginPath(); g.arc(0, 0, r * 0.34, 0.75, Math.PI * 2 - 0.75); g.stroke(); g.restore();
      g.fillStyle = 'rgba(255,255,255,0.18)'; g.beginPath(); g.ellipse(x - r * 0.3, cy - r * k * 0.35, r * 0.45, r * k * 0.3, -0.2, 0, Math.PI * 2); g.fill();
    }
  }
}
function artCue(g, x1, y1, x2, y2, w) {
  const a = Math.atan2(y2 - y1, x2 - x1), L = Math.hypot(x2 - x1, y2 - y1);
  g.save(); g.translate(x1, y1); g.rotate(a);
  g.fillStyle = 'rgba(0,0,0,0.3)'; g.beginPath(); g.moveTo(6, w * 0.6 + 6); g.lineTo(L + 6, w * 0.25 + 6); g.lineTo(L + 6, -w * 0.25 + 6); g.lineTo(6, -w * 0.6 + 6); g.fill();
  const cg = g.createLinearGradient(0, 0, L, 0);
  cg.addColorStop(0, '#2a140a'); cg.addColorStop(0.28, '#5a2c12'); cg.addColorStop(0.3, '#e3c27a'); cg.addColorStop(0.31, '#5a2c12');
  cg.addColorStop(0.42, '#e8c88f'); cg.addColorStop(0.93, '#f3dfb5'); cg.addColorStop(0.94, '#ffffff'); cg.addColorStop(0.975, '#ffffff'); cg.addColorStop(0.976, '#3d7fe0'); cg.addColorStop(1, '#3d7fe0');
  g.fillStyle = cg; g.beginPath(); g.moveTo(0, w * 0.6); g.lineTo(L, w * 0.25); g.lineTo(L, -w * 0.25); g.lineTo(0, -w * 0.6); g.closePath(); g.fill();
  g.fillStyle = 'rgba(255,255,255,0.35)'; g.fillRect(0, -w * 0.35, L, w * 0.12);
  g.restore();
}
function drawLogoSun() {
  const c = $('logoSun'); if (!c || c.dataset.done) return; c.dataset.done = 1;
  const g = c.getContext('2d'), s = c.width / 2; g.translate(s, s);
  const glow = g.createRadialGradient(0, 0, s * 0.2, 0, 0, s); glow.addColorStop(0, 'rgba(255,220,80,0.55)'); glow.addColorStop(1, 'rgba(255,220,80,0)');
  g.fillStyle = glow; g.fillRect(-s, -s, 2 * s, 2 * s);
  g.fillStyle = '#ffd23f';
  for (let i = 0; i < 21; i++) {
    const a = -Math.PI / 2 + i * Math.PI * 2 / 21, w = Math.PI / 21 * 0.6;
    g.beginPath(); g.moveTo(Math.cos(a - w) * s * 0.42, Math.sin(a - w) * s * 0.42); g.lineTo(Math.cos(a) * s * 0.95, Math.sin(a) * s * 0.95); g.lineTo(Math.cos(a + w) * s * 0.42, Math.sin(a + w) * s * 0.42); g.fill();
  }
  g.beginPath(); g.arc(0, 0, s * 0.38, 0, Math.PI * 2); g.fill();
}
const venueArt = {};
function drawVenueArt(v, i) {
  if (venueArt[i]) return venueArt[i];
  const W = 720, H = 600, c = document.createElement('canvas'); c.width = W; c.height = H;
  const g = c.getContext('2d');
  const bg = g.createRadialGradient(W * 0.5, H * 0.2, 20, W * 0.5, H * 0.4, W * 0.8);
  bg.addColorStop(0, v.bg[0]); bg.addColorStop(1, v.bg[1]); g.fillStyle = bg; g.fillRect(0, 0, W, H);
  // wall panels
  g.strokeStyle = 'rgba(0,0,0,0.18)'; g.lineWidth = 3;
  for (let x = 40; x < W; x += 90) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, H * 0.55); g.stroke(); }
  // shelf with bottles
  g.fillStyle = 'rgba(30,15,5,0.75)'; g.fillRect(W * 0.55, H * 0.33, W * 0.42, 12);
  let seed = 3 + i * 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let k = 0; k < 7; k++) {
    const bx = W * 0.58 + k * W * 0.055, bh = 40 + rnd() * 30, col = ['#2e6b3a', '#7a4a1a', '#b8862b', '#5a2a2a', '#3a5a7a'][Math.floor(rnd() * 5)];
    g.fillStyle = col; g.globalAlpha = 0.85;
    g.beginPath(); g.roundRect ? g.roundRect(bx, H * 0.33 - bh, 22, bh, 5) : g.rect(bx, H * 0.33 - bh, 22, bh); g.fill();
    g.fillRect(bx + 7, H * 0.33 - bh - 16, 8, 18); g.globalAlpha = 1;
    g.fillStyle = 'rgba(255,255,255,0.25)'; g.fillRect(bx + 4, H * 0.33 - bh + 6, 4, bh - 12);
  }
  // hanging lamp + warm light on the table
  g.strokeStyle = '#111'; g.lineWidth = 3; g.beginPath(); g.moveTo(W * 0.5, 0); g.lineTo(W * 0.5, H * 0.36); g.stroke();
  const glow = g.createRadialGradient(W * 0.5, H * 0.7, 10, W * 0.5, H * 0.7, W * 0.55);
  glow.addColorStop(0, 'rgba(255,230,160,0.35)'); glow.addColorStop(1, 'rgba(255,230,160,0)'); g.fillStyle = glow; g.fillRect(0, H * 0.3, W, H * 0.7);
  g.fillStyle = '#1d4d2a'; g.beginPath(); g.moveTo(W * 0.42, H * 0.43); g.lineTo(W * 0.58, H * 0.43); g.lineTo(W * 0.53, H * 0.36); g.lineTo(W * 0.47, H * 0.36); g.fill();
  g.fillStyle = '#ffe9a8'; g.beginPath(); g.ellipse(W * 0.5, H * 0.43, W * 0.08, 6, 0, 0, Math.PI * 2); g.fill();
  // venue icon
  g.font = `${H * 0.17}px serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(v.icon, W * 0.8, H * 0.16);
  // pool table in perspective
  const wood = WOODS[i % WOODS.length], ty = H * 0.6;
  g.fillStyle = wood.base[1]; g.beginPath(); g.moveTo(W * 0.14, ty); g.lineTo(W * 0.86, ty); g.lineTo(W * 1.08, H * 1.05); g.lineTo(-W * 0.08, H * 1.05); g.closePath(); g.fill();
  g.fillStyle = wood.base[0]; g.fillRect(W * 0.14, ty - 8, W * 0.72, 10);
  g.fillStyle = '#2f9b36'; g.beginPath(); g.moveTo(W * 0.19, ty + 12); g.lineTo(W * 0.81, ty + 12); g.lineTo(W * 0.99, H * 1.05); g.lineTo(W * 0.01, H * 1.05); g.closePath(); g.fill();
  const cl = g.createLinearGradient(0, ty, 0, H); cl.addColorStop(0, 'rgba(0,0,0,0.25)'); cl.addColorStop(0.4, 'rgba(0,0,0,0)'); g.fillStyle = cl; g.fill();
  g.fillStyle = '#050505';
  for (const [px, py, rx] of [[0.2, ty + 14, 18], [0.5, ty + 10, 16], [0.8, ty + 14, 18]]) { g.beginPath(); g.ellipse(W * px, py, rx, rx * 0.45, 0, 0, Math.PI * 2); g.fill(); }
  artBall(g, 1, W * 0.36, H * 0.8, 24); artBall(g, 9, W * 0.47, H * 0.74, 21); artBall(g, 8, W * 0.62, H * 0.84, 26); artBall(g, 0, W * 0.25, H * 0.9, 27);
  // hanging wooden sign with the venue name
  const sx = W * 0.05, sy = H * 0.07, sw = W * 0.5, sh = H * 0.22;
  g.strokeStyle = '#222'; g.lineWidth = 3; g.beginPath(); g.moveTo(sx + sw * 0.2, 0); g.lineTo(sx + sw * 0.2, sy); g.moveTo(sx + sw * 0.8, 0); g.lineTo(sx + sw * 0.8, sy); g.stroke();
  g.save(); g.translate(sx + sw / 2, sy + sh / 2); g.rotate(-0.03);
  g.shadowColor = 'rgba(0,0,0,0.5)'; g.shadowBlur = 14; g.shadowOffsetY = 6;
  g.fillStyle = '#2f5a2a'; g.beginPath(); g.roundRect ? g.roundRect(-sw / 2, -sh / 2, sw, sh, 18) : g.rect(-sw / 2, -sh / 2, sw, sh); g.fill();
  g.shadowColor = 'transparent';
  g.strokeStyle = '#d9b04f'; g.lineWidth = 6; g.stroke();
  g.strokeStyle = '#7a5a1a'; g.lineWidth = 2; g.beginPath(); g.roundRect ? g.roundRect(-sw / 2 + 10, -sh / 2 + 10, sw - 20, sh - 20, 12) : g.rect(-sw / 2 + 10, -sh / 2 + 10, sw - 20, sh - 20); g.stroke();
  let fs = 58; g.font = `900 ${fs}px "Arial Black", Impact, sans-serif`;
  while (g.measureText(v.name).width > sw - 40 && fs > 26) { fs -= 2; g.font = `900 ${fs}px "Arial Black", Impact, sans-serif`; }
  g.fillStyle = '#ffe9a8'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.lineWidth = 6; g.strokeStyle = '#1a2a12'; g.strokeText(v.name, 0, 2); g.fillText(v.name, 0, 2);
  g.restore();
  // tag ribbon
  g.font = 'bold 26px "Trebuchet MS", sans-serif'; const tw = g.measureText(v.tag.toUpperCase()).width + 30;
  g.fillStyle = '#1f3a1b'; g.fillRect(sx + sw / 2 - tw / 2, sy + sh + 10, tw, 38); g.strokeStyle = '#d9b04f'; g.lineWidth = 2; g.strokeRect(sx + sw / 2 - tw / 2, sy + sh + 10, tw, 38);
  g.fillStyle = '#ffe9a8'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(v.tag.toUpperCase(), sx + sw / 2, sy + sh + 30);
  return (venueArt[i] = c.toDataURL('image/jpeg', 0.85));
}
function renderVenues() {
  const st = $('vStage');
  if (!st.dataset.built) {
    st.dataset.built = 1;
    st.innerHTML = VENUES.map((v, i) => `<div class="vcard" data-i="${i}"><img alt="" src="${v.art || drawVenueArt(v, i)}" style="width:100%;height:100%;display:block;object-fit:cover">
      <div class="vinfo"><span>Entry <i class="coin2">C</i>${fmt(v.fee)}</span><span class="prize">Win <i class="coin2">C</i>${fmt(v.prize)}</span></div><div class="vlock" hidden></div></div>`).join('')
      + '<button class="varrow l" id="vPrev" aria-label="Previous table">‹</button><button class="varrow r" id="vNext" aria-label="Next table">›</button>';
    $('vPrev').onclick = e => { e.stopPropagation(); pickVenue(S.venue - 1); };
    $('vNext').onclick = e => { e.stopPropagation(); pickVenue(S.venue + 1); };
    st.addEventListener('click', e => { const c = e.target.closest('.vcard'); if (c) pickVenue(+c.dataset.i); });
    let sx = null;
    st.addEventListener('pointerdown', e => { sx = e.clientX; });
    st.addEventListener('pointerup', e => { if (sx === null) return; const dx = e.clientX - sx; sx = null; if (Math.abs(dx) > 40) { pickVenue(S.venue + (dx < 0 ? 1 : -1)); swallowClick = true; } });
  }
  st.querySelectorAll('.vcard').forEach(c => {
    const i = +c.dataset.i, o = i - S.venue, v = VENUES[i];
    const pos = o < 0 ? ['-70%', 0.9, 0] : o === 0 ? ['0%', 1, 1] : o === 1 ? ['52%', 0.78, 0.8] : o === 2 ? ['92%', 0.6, 0.5] : ['120%', 0.5, 0];
    c.style.transform = `translate(${pos[0]}, -50%) scale(${pos[1]})`;
    c.style.opacity = pos[2]; c.style.zIndex = 20 - Math.abs(o);
    c.style.filter = o === 0 ? 'none' : 'brightness(.6)';
    c.style.pointerEvents = pos[2] ? '' : 'none';
    const lock = c.querySelector('.vlock'), locked = S.level < v.level;
    lock.hidden = !locked; if (locked) lock.innerHTML = `<div><b>🔒</b>Reach level ${v.level}</div>`;
  });
  const v = VENUES[S.venue], locked = S.level < v.level, poor = S.coins < v.fee;
  $('vSingleSub').textContent = locked ? `Locked — reach level ${v.level}` : poor ? `You need ¢${fmt(v.fee)} to enter` : 'vs computer';
  $('vSingle').disabled = locked || poor;
  $('venueDots').innerHTML = VENUES.map((_, i) => `<span class="${i === S.venue ? 'on' : ''}"></span>`).join('');
  $('vPrev').disabled = S.venue === 0; $('vNext').disabled = S.venue === VENUES.length - 1;
}
let swallowClick = false;
function pickVenue(i) {
  if (swallowClick) { swallowClick = false; if (i !== S.venue + 1 && i !== S.venue - 1) return; }
  i = clamp(i, 0, VENUES.length - 1); if (i === S.venue) return;
  S.venue = i; save(); renderVenues(); sfx('clack', 0.6);
}
function renderShop() {
  const item = (it, owned, equipped, preview, kind) => `
    <div class="item${equipped ? ' equipped' : ''}">
      ${preview}<div>${it.name}</div>
      ${equipped ? '<button class="btn small gray" disabled>Equipped</button>'
        : owned ? `<button class="btn small green" data-equip="${kind}:${it.id}">Equip</button>`
        : `<button class="btn small blue" data-buy="${kind}:${it.id}" ${S.coins < it.price ? 'disabled' : ''}>¢${fmt(it.price)}</button>`}
    </div>`;
  $('shopCues').innerHTML = CUES.map(c => item(c, S.cues.includes(c.id), S.cue === c.id,
    `<div class="cue-prev" style="background:linear-gradient(90deg,#3d8bff 0 3%,#fff 3% 6%,${c.c[0]} 6% 55%,${c.c[1]} 60%)"></div>`, 'cue')).join('');
  $('shopCloths').innerHTML = CLOTHS.map(c => item(c, S.cloths.includes(c.id), S.cloth === c.id,
    `<div class="cloth-prev" style="background:${c.c}"></div>`, 'cloth')).join('');
  $('shopWoods').innerHTML = WOODS.map(w => item(w, S.woods.includes(w.id), S.wood === w.id,
    `<img class="wood-prev" alt="" src="${woodThumb(w)}">`, 'wood')).join('');
  $('shopLogos').innerHTML = LOGOS.map(l => item(l, S.logos.includes(l.id), S.logo === l.id,
    `<img class="logo-prev" alt="" src="${logoThumb(l)}">`, 'logo')).join('');
}
const thumbs = {};
function woodThumb(w) {
  if (thumbs['w' + w.id]) return thumbs['w' + w.id];
  const c = document.createElement('canvas'); c.width = 240; c.height = 80; const g = c.getContext('2d');
  g.drawImage(woodCanvas(w), 0, 10, 240, 80, 0, 0, 240, 80);
  const sh = g.createLinearGradient(0, 0, 0, 80);
  sh.addColorStop(0, 'rgba(255,230,190,0.35)'); sh.addColorStop(0.2, 'rgba(255,230,190,0)'); sh.addColorStop(0.8, 'rgba(0,0,0,0)'); sh.addColorStop(1, 'rgba(0,0,0,0.4)');
  g.fillStyle = sh; g.fillRect(0, 0, 240, 80);
  return (thumbs['w' + w.id] = c.toDataURL());
}
function logoThumb(l) {
  if (thumbs['l' + l.id]) return thumbs['l' + l.id];
  const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d');
  const cl = (CLOTHS.find(x => x.id === S.cloth) || CLOTHS[0]).c;
  const bg = g.createRadialGradient(64, 64, 10, 64, 64, 64); bg.addColorStop(0, shade(cl, 0.12)); bg.addColorStop(1, shade(cl, -0.15));
  g.fillStyle = bg; g.beginPath(); g.arc(64, 64, 64, 0, Math.PI * 2); g.fill();
  if (l.id === 'none') { g.strokeStyle = 'rgba(255,255,255,0.4)'; g.lineWidth = 6; g.beginPath(); g.arc(64, 64, 30, 0, Math.PI * 2); g.moveTo(43, 85); g.lineTo(85, 43); g.stroke(); }
  else g.drawImage(logoCanvas(l.id, '#f3e6b0', 200), 14, 14, 100, 100);
  return (thumbs['l' + l.id] = c.toDataURL());
}
function renderProfile() {
  $('nameInput').value = S.name;
  setAvatar($('profileAvatar'), { name: S.name, photo: S.photo, color: '#2f6fd8' });
  $('photoRemove').style.display = S.photo ? '' : 'none';
  const games = S.wins + S.losses;
  const stats = [['Level', S.level], ['Coins', '¢' + fmt(S.coins)], ['Wins', S.wins], ['Losses', S.losses],
    ['Win rate', games ? Math.round(S.wins / games * 100) + '%' : '—'], ['Best streak', S.bestStreak],
    ['Current streak', S.streak], ['Total won', '¢' + fmt(S.earned)]];
  $('statsGrid').innerHTML = stats.map(([k, v]) => `<div>${k}<b>${v}</b></div>`).join('');
}
function renderMenu() {
  if (S.coins < VENUES[0].fee) {
    S.coins += 100; save();
    setTimeout(() => showModal('Free coins!', '<p>You ran low, so here is <b>¢100</b> to get back on the tour.</p>', [{ label: 'Thanks!', cls: 'green' }]), 300);
  }
  renderStats(); renderVenues(); renderShop(); renderProfile(); renderSettings();
}

document.querySelectorAll('.tab[data-tab]').forEach(t => t.onclick = () => {
  document.querySelectorAll('.tab[data-tab]').forEach(o => o.classList.toggle('active', o === t));
  document.querySelectorAll('.tabpane').forEach(p => p.classList.toggle('active', p.id === 'pane-' + t.dataset.tab));
  if (previewing && t.dataset.tab !== 'settings') { previewing = false; musicStopNow(0.4); }
});
function renderSettings() {
  $('setSound').classList.toggle('on', !S.muted);
  $('setMusic').classList.toggle('on', !!S.music);
  renderSongs();
}
$('setSound').onclick = () => { S.muted = !S.muted; save(); renderSettings(); sfx('click'); };
$('setMusic').onclick = () => { S.music = !S.music; save(); if (!S.music && previewing) { previewing = false; musicStopNow(0.3); } renderSettings(); renderHomeMusic(); };
$('songList').addEventListener('click', e => {
  const play = e.target.closest('[data-play]'); if (play) { audio(); return previewSong(play.dataset.play); }
  const row = e.target.closest('[data-song]'); if (row && S.music) chooseSong(row.dataset.song);
});
// ----- start menu & table choice -----
function openMenu(tab) { showScreen('menu'); document.querySelector(`.tab[data-tab="${tab}"]`).click(); }
const RULES = `<div style="text-align:left;line-height:1.5">
  <p>🎱 <b>Break:</b> place the white ball behind the line and hit the triangle.</p>
  <p>🔴🟡 The first ball you pot makes you <b>REDS</b> or <b>YELLOWS</b>.</p>
  <p>➡️ Pot one of yours and you shoot again. Miss and it's the other player's turn.</p>
  <p>⚠️ <b>Foul</b> (white ball in a pocket, hitting the wrong ball first, or hitting nothing): your rival gets the white ball in hand.</p>
  <p>⚫ Pot all of your balls, then the <b>black</b> to win. Pot the black too early and you lose!</p></div>`;
const showRules = () => showModal('How to play', RULES, [{ label: 'Got it', cls: 'green' }]);
$('homePlay').onclick = () => { audio(); showScreen('venues'); };
$('homeShop').onclick = () => openMenu('shop');
$('homeProfile').onclick = () => openMenu('profile');
$('homeSettings').onclick = () => openMenu('settings');
$('homeRules').onclick = showRules;
function renderHomeMusic() { $('homeMusic').classList.toggle('off', !S.music); $('homeMusicTxt').textContent = S.music ? 'Music on' : 'Music off'; }
$('homeMusic').onclick = () => { audio(); S.music = !S.music; save(); if (!S.music && previewing) { previewing = false; musicStopNow(0.3); } renderSettings(); renderHomeMusic(); };
renderHomeMusic();
// Phones: go full screen and stay sideways after the first tap (Android/Chrome).
// iPhone Safari does not allow this; there "Add to Home Screen" opens it full screen.
document.addEventListener('pointerdown', () => {
  const el = document.documentElement;
  if (!matchMedia('(pointer: coarse)').matches || document.fullscreenElement || !el.requestFullscreen) return;
  el.requestFullscreen({ navigationUI: 'hide' }).then(() => window.screen.orientation && window.screen.orientation.lock && window.screen.orientation.lock('landscape').catch(() => {})).catch(() => {});
}, { capture: true });
$('vRules').onclick = showRules;
$('vBack').onclick = () => showScreen('home');
$('menuBack').onclick = () => showScreen('home');
$('vSingle').onclick = () => { audio(); startMatch('ai', S.venue); };
$('vTwo').onclick = () => { audio(); startMatch('friend', S.venue); };
const SHOP = {
  cue: { list: CUES, owned: 'cues' }, cloth: { list: CLOTHS, owned: 'cloths' },
  wood: { list: WOODS, owned: 'woods' }, logo: { list: LOGOS, owned: 'logos' },
};
$('pane-shop').addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  if (b.dataset.buy) {
    const [kind, id] = b.dataset.buy.split(':'), it = SHOP[kind].list.find(x => x.id === id);
    if (S.coins < it.price) return;
    S.coins -= it.price; S[SHOP[kind].owned].push(id); S[kind] = id; sfx('coin');
  } else if (b.dataset.equip) {
    const [kind, id] = b.dataset.equip.split(':'); S[kind] = id;
  } else return;
  save(); renderMenu();
  if (b.dataset.equip && b.dataset.equip.startsWith('cloth') || b.dataset.buy && b.dataset.buy.startsWith('cloth')) { for (const k in thumbs) if (k[0] === 'l') delete thumbs[k]; renderShop(); }
});
$('photoInput').addEventListener('change', e => {
  const f = e.target.files && e.target.files[0]; if (!f) return;
  const url = URL.createObjectURL(f), img = new Image();
  img.onload = () => {
    const c = document.createElement('canvas'), N = 160; c.width = c.height = N;
    const s = Math.min(img.width, img.height);
    c.getContext('2d').drawImage(img, (img.width - s) / 2, (img.height - s) / 2, s, s, 0, 0, N, N);
    S.photo = c.toDataURL('image/jpeg', 0.85); save(); renderProfile(); URL.revokeObjectURL(url);
  };
  img.onerror = () => { URL.revokeObjectURL(url); showModal('Photo', '<p>That picture could not be opened.</p>', [{ label: 'OK' }]); };
  img.src = url; e.target.value = '';
});
$('photoRemove').onclick = () => { S.photo = null; save(); renderProfile(); };
$('nameInput').addEventListener('change', e => { S.name = e.target.value.trim().slice(0, 14) || 'Player'; save(); renderProfile(); });
$('resetBtn').onclick = () => showModal('Reset progress?', '<p>All coins, levels, stats and items will be lost.</p>', [
  { label: 'Cancel', cls: 'green' },
  { label: 'Reset', cls: 'red', fn: () => { S = fresh(); save(); renderMenu(); } },
]);

window.addEventListener('resize', () => { if (screen === 'game') { resize(); cues.forEach(pc => pc.shown = -1); } });
if (window.ResizeObserver) new ResizeObserver(() => { if (screen === 'game') resize(); }).observe($('canvasWrap'));
renderMenu();
requestAnimationFrame(frame);

// ----- splash / loading screen -----
(() => {
  const sp = $('splash'), fill = $('loadFill'), txt = $('loadText');
  if (!sp) return;
  const tips = ['Racking the balls…', 'Chalking the cue…', 'Polishing the table…', 'Ready!'];
  const DUR = 3200, t0 = performance.now();
  let done = false;
  const close = () => { if (done) return; done = true; sp.classList.add('hide'); setTimeout(() => sp.remove(), 700); };
  const tick = () => {
    if (done) return;
    const k = Math.min(1, (performance.now() - t0) / DUR);
    fill.style.width = (k * 100) + '%';
    txt.textContent = tips[Math.min(tips.length - 1, Math.floor(k * tips.length))];
    if (k < 1) requestAnimationFrame(tick); else setTimeout(close, 350);
  };
  requestAnimationFrame(tick);
  sp.addEventListener('click', () => { if ((performance.now() - t0) > 800) close(); });   // tap to skip
})();
})();
