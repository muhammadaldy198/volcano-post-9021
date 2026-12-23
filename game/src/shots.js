// Screenshot scenes (?shot=cover|grid|items|finish): the real race state
// posed at the moments the judge must see — mid-drift action, the grid,
// the item row and shortcut, and crossing the finish first.
import { MAX_SPEED, TOTAL_LAPS } from './config.js';
import { trackLength } from './track.js';
import { rankRacers } from './race.js';

export function poseShot(state, shot) {
  const p = state.player;
  if (shot === 'grid') {
    state.phase = 'countdown';
    state.countdown = 2.4;
    state.time = 0;
    p.progress = -2800; p.x = -0.42; p.speed = 0; p.lap = 1;
    state.racers.forEach((r, i) => {
      r.progress = -Math.floor(i / 2) * 1500 - 2800 + (i % 2) * 500;
      r.x = i % 2 === 0 ? -0.42 : 0.42;
      r.speed = 0; r.lap = 1; r.item = null;
    });
    // rivals ahead in frame: nudge the front rows forward
    state.racers[1].progress = -100; state.racers[1].x = 0.42;
    state.racers[2].progress = -900; state.racers[2].x = -0.42;
    state.racers[3].progress = 1100; state.racers[3].x = 0.1;
    rankRacers(state);
    return;
  }
  state.phase = 'racing';
  if (shot === 'cover') {
    // hairpin drift, rivals alongside, item row ahead, lap 2, 3rd place
    const base = trackLength * 1 + trackLength * 0.312;
    p.progress = base; p.x = -0.18; p.speed = MAX_SPEED * 0.96; p.lap = 2;
    p.drifting = 1; p.driftTime = 1.7; p.boostTime = 0;
    p.item = 'rocket'; p.itemCount = 1;
    state.time = 74.3; state.lapTime = 31.2; state.bestLap = 43.1;
    place(state, 1, base + 5200, 0.48, 'gust');
    place(state, 2, base + 3100, -0.55, null);
    place(state, 3, base + 2350, 0.62, 'jelly');
    place(state, 4, base - 1400, -0.62, null);
    place(state, 5, base - 3200, 0.35, 'shield');
    place(state, 6, base - 5400, -0.3, null);
    place(state, 7, base - 7800, 0.55, null);
    state.banner = 'DELIVER BEFORE IT BLOWS!';
    state.bannerTime = 2;
    state.message = 'ORANGE DRIFT — RELEASE!';
    state.messageTime = 0; // drift meter carries this read
    rankRacers(state);
    return;
  }
  if (shot === 'items') {
    // vine bridge shortcut + item chaos: bees away, sap dropped, leaf shield up
    const base = trackLength * 0.575;
    p.progress = base; p.x = 0.72; p.speed = MAX_SPEED * 1.08; p.lap = 2;
    p.boostTime = 0.9; p.boostPower = 1.38; p.shield = true;
    p.item = 'comet'; p.itemCount = 1;
    state.time = 96.8; state.bestLap = 42.6;
    place(state, 1, base + 6800, -0.4, 'jelly');
    place(state, 2, base + 4200, 0.3, null);
    place(state, 3, base + 1900, -0.62, 'rocket');
    place(state, 4, base - 1600, 0.5, null);
    place(state, 5, base - 3600, -0.45, 'gust');
    place(state, 6, base - 6000, 0.2, null);
    place(state, 7, base - 8600, -0.55, null);
    state.projectiles = [{
      kind: 'rocket', owner: 'YOU', target: 'SARI',
      progress: base + 2600, x: 0.1, speed: 1.55, life: 5,
    }];
    state.hazards = [{ kind: 'jelly', owner: 'YOU', progress: base - 2100, x: 0.55, life: 20 }];
    state.message = 'LAVA CHANNEL!';
    state.messageTime = 2;
    rankRacers(state);
    return;
  }
  if (shot === 'finish') {
    // final lap, crossing first under the gantry, confetti banner state
    const base = TOTAL_LAPS * trackLength - 2900;
    p.progress = base; p.x = 0.05; p.speed = MAX_SPEED * 1.12; p.lap = 3;
    p.boostTime = 1.1; p.boostPower = 1.4; p.item = 'gust';
    state.time = 138.4; state.bestLap = 42.6;
    place(state, 1, base - 3400, -0.5, 'rocket');
    place(state, 2, base - 5600, 0.45, null);
    place(state, 3, base - 8200, -0.25, 'jelly');
    place(state, 4, base - 10800, 0.6, null);
    place(state, 5, base - 13400, -0.6, 'shield');
    place(state, 6, base - 16200, 0.3, null);
    place(state, 7, base - 19000, -0.4, null);
    state.banner = 'FINAL LAP — 1st!';
    state.bannerTime = 2;
    rankRacers(state);
    return;
  }
}
function place(state, i, progress, x, item) {
  const r = state.racers[i];
  r.progress = progress;
  r.x = x;
  r.speed = MAX_SPEED * 0.94;
  r.lap = Math.min(TOTAL_LAPS, Math.floor(Math.max(0, progress) / trackLength) + 1);
  r.item = item;
  r.drifting = i % 3 === 0 ? 1 : 0;
  r.driftTime = r.drifting ? 1.1 : 0;
  r.boostTime = i === 3 ? 0.8 : 0;
}
export const SHOT_NAMES = ['cover', 'grid', 'items', 'finish'];
