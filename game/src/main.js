// Volcano Post GP entry: fixed-step race loop, pause/restart, screenshot mode.
import { VIEW_W, VIEW_H, MAX_SPEED } from './config.js';
import { buildSaltlineCircuit } from './track.js';
import { createRace, startCountdown, stepRace, rankRacers } from './race.js';
import { drawScene } from './render.js';
import { createInput, consumeItemPress } from './input.js';
import { KartAudio } from './audio.js';
import { poseShot } from './shots.js';

const canvas = document.getElementById('game');
canvas.width = VIEW_W;
canvas.height = VIEW_H;
const ctx = canvas.getContext('2d');
buildSaltlineCircuit();

const params = new URLSearchParams(location.search);
const shot = params.get('shot');
const seed = Number(params.get('seed') || 4815);
let state = createRace(seed);
const audio = new KartAudio();
let paused = false;
let lastCount = 4;

const input = createInput(canvas, {
  phase: () => state.phase,
  onConfirm: () => {
    audio.ensure();
    if (state.phase === 'title') startCountdown(state);
  },
  onRestart: () => {
    state = createRace(seed + Math.floor(Math.random() * 100000));
    rankRacers(state);
    startCountdown(state);
    paused = false;
  },
  onPause: () => {
    if (state.phase === 'racing') paused = !paused;
  },
  onMute: () => audio.toggleMute(),
});
rankRacers(state);
if (shot) poseShot(state, shot);

let last = performance.now();
let acc = 0;
function frame(now) {
  requestAnimationFrame(frame);
  const dtMs = Math.min(100, now - last);
  last = now;
  if (shot) {
    drawScene(ctx, state, 4200);
    return;
  }
  if (!paused) {
    acc += dtMs / 1000;
    const step = 1 / 60;
    let guard = 0;
    while (acc >= step && guard < 6) {
      const wasPhase = state.phase;
      const wasItem = state.player.item;
      const wasBoost = state.player.boostTime;
      const wasSpin = state.player.spin;
      input.itemPressed = consumeItemPress(input) || input.itemPressed;
      stepRace(state, input, step);
      input.itemPressed = false;
      if (wasPhase === 'countdown' && state.phase === 'racing') audio.count(true);
      if (state.phase === 'countdown') {
        const n = Math.ceil(state.countdown - 0.6);
        if (n !== lastCount && n >= 1 && n <= 3) { audio.count(false); lastCount = n; }
      }
      if (!wasItem && state.player.item) audio.pickup();
      if (wasBoost <= 0 && state.player.boostTime > 0) audio.boost();
      if (wasSpin <= 0 && state.player.spin > 0) { audio.hit(); state.hitsTaken += 1; }
      if (wasPhase !== 'finished' && state.phase === 'finished') audio.fanfare();
      acc -= step;
      guard += 1;
    }
    if (guard >= 6) acc = 0;
  }
  audio.setEngine(
    state.phase === 'racing' ? state.player.speed / MAX_SPEED : 0,
    state.player.drifting !== 0,
    state.player.boostTime > 0,
  );
  drawScene(ctx, state, now);
  if (paused) {
    ctx.fillStyle = 'rgba(8,20,40,0.55)';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    ctx.fillStyle = '#ffffff';
    ctx.font = '900 72px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('PAUSED', VIEW_W / 2, VIEW_H / 2);
    ctx.font = '800 28px system-ui, sans-serif';
    ctx.fillText('P resume · R restart · M mute', VIEW_W / 2, VIEW_H / 2 + 56);
  }
}
requestAnimationFrame(frame);
// exposed for play-testing: the real state, not a mock
window.__volcano = { get state() { return state; }, input };
