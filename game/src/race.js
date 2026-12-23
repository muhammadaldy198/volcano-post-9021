// The race itself: grid, countdown, drift-boost physics, rival AI with
// gentle rubber-banding, laps, positions and the finish.
import {
  RACERS, TOTAL_LAPS, MAX_SPEED, OFFROAD_MAX, BOOST_MAX, ACCEL, BRAKE,
  DECEL, CENTRIFUGAL, SEG_LEN, DRIFT_TIERS, clamp,
} from './config.js';
import { segments, trackLength, findSegment, segmentAtProgress } from './track.js';
import { rollItem, fireItem, stepProjectiles, applyHit } from './items.js';

export function createRace(seed = 4815) {
  let s = seed >>> 0;
  const rng = () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
  const racers = RACERS.map((r, i) => ({
    ...r,
    isPlayer: i === 0,
    // staggered grid: two columns behind the line
    progress: -Math.floor(i / 2) * 1500 - 600,
    x: i % 2 === 0 ? -0.42 : 0.42,
    speed: 0,
    lap: 1,
    position: i + 1,
    item: null,
    itemCount: 0,
    shield: false,
    spin: 0,
    invuln: 0,
    boostTime: 0,
    boostPower: 1.3,
    driftTime: 0,
    drifting: 0,
    finished: false,
    finishTime: 0,
    lanePhase: rng() * Math.PI * 2,
    aggression: 0.92 + rng() * 0.16,
    lastEvent: '',
    itemCooldown: 0,
  }));
  return {
    phase: 'title', // title | countdown | racing | finished
    countdown: 3.6,
    time: 0,
    lapTime: 0,
    bestLap: Infinity,
    lastLap: 0,
    racers,
    player: racers[0],
    projectiles: [],
    hazards: [],
    banner: '',
    bannerTime: 0,
    message: '',
    messageTime: 0,
    rng,
    seed,
    slipstream: 0,
    shortcutUsed: false,
    driftBest: 0,
    itemsUsed: 0,
    hitsTaken: 0,
  };
}
export function startCountdown(state) {
  state.phase = 'countdown';
  state.countdown = 3.6;
}
export function rankRacers(state) {
  const sorted = [...state.racers].sort((a, b) => b.progress - a.progress);
  sorted.forEach((r, i) => { r.position = i + 1; });
  return sorted;
}
function playerSegment(state) {
  return segmentAtProgress(state.player.progress + 900);
}
export function stepRace(state, input, dt) {
  if (state.bannerTime > 0) state.bannerTime -= dt;
  if (state.messageTime > 0) state.messageTime -= dt;
  if (state.phase === 'countdown') {
    state.countdown -= dt;
    // rocket start window: hold gas during the final second
    if (state.countdown <= 0) {
      state.phase = 'racing';
      if (input.up) {
        state.player.boostTime = 0.85;
        state.player.boostPower = 1.3;
        state.banner = 'ROCKET START!';
        state.bannerTime = 1.4;
      } else {
        state.banner = 'GO!';
        state.bannerTime = 1.0;
      }
    }
    return;
  }
  if (state.phase !== 'racing') return;
  state.time += dt;
  state.lapTime += dt;
  stepPlayer(state, input, dt);
  for (const r of state.racers) if (!r.isPlayer) stepRival(state, r, dt);
  stepProjectiles(state, dt, MAX_SPEED);
  rankRacers(state);
  checkPickups(state);
  checkFinish(state);
}
function stepPlayer(state, input, dt) {
  const p = state.player;
  const seg = playerSegment(state);
  const speedPct = p.speed / MAX_SPEED;
  const steerPower = 2.35 * Math.min(1, speedPct * 1.6 + 0.12);
  if (p.spin > 0) {
    p.spin -= dt;
    p.speed = Math.max(0, p.speed + BRAKE * 0.55 * dt);
  } else {
    let steer = 0;
    if (input.left) steer -= 1;
    if (input.right) steer += 1;
    const wantDrift = input.drift && Math.abs(seg.curve) > 0.7 && speedPct > 0.42 && steer !== 0;
    if (wantDrift) {
      if (p.drifting === 0) p.drifting = steer;
      p.driftTime += dt * (steer === p.drifting ? 1.35 : 0.62);
      state.driftBest = Math.max(state.driftBest, p.driftTime);
    } else if (p.drifting !== 0) {
      const tier = [...DRIFT_TIERS].reverse().find(t => p.driftTime >= t.at);
      if (tier) {
        p.boostTime = Math.max(p.boostTime, tier.boost);
        p.boostPower = 1.34;
        state.message = `${tier.name} BOOST!`;
        state.messageTime = 1.2;
      }
      p.drifting = 0;
      p.driftTime = 0;
    }
    const driftGrip = p.drifting !== 0 ? 1.55 : 1;
    p.x += steer * steerPower * driftGrip * dt;
    p.x -= seg.curve * speedPct * CENTRIFUGAL * dt * (p.drifting !== 0 ? 0.45 : 1);
  }
  if (p.invuln > 0) p.invuln -= dt;
  if (p.boostTime > 0) p.boostTime -= dt;
  if (p.itemCooldown > 0) p.itemCooldown -= dt;
  if (p.drifting !== 0 || p.boostTime > 0) state.vineGrowth = Math.min(1, (state.vineGrowth || 0) + dt * 0.45);
  const onShortcut = seg.shortcut && p.x > 0.78;
  if (onShortcut && !state.shortcutUsed) {
    state.shortcutUsed = true;
    state.message = 'LAVA CHANNEL!';
    state.messageTime = 1.6;
  }
  const offroad = Math.abs(p.x) > 1 && !onShortcut;
  let cap = MAX_SPEED;
  if (p.boostTime > 0) cap = MAX_SPEED * p.boostPower;
  else if (onShortcut) cap = MAX_SPEED * (1.08 + 0.14 * (state.vineGrowth || 0));
  else if (offroad) cap = OFFROAD_MAX;
  if (input.up && p.spin <= 0) p.speed += ACCEL * dt * (p.boostTime > 0 ? 1.7 : 1);
  else if (input.down) p.speed += BRAKE * dt;
  else p.speed += DECEL * dt;
  if (offroad && p.speed > cap) p.speed += BRAKE * 0.7 * dt;
  p.speed = clamp(p.speed, 0, BOOST_MAX);
  if (p.speed > cap && p.boostTime <= 0) p.speed = Math.max(cap, p.speed - MAX_SPEED * 0.55 * dt);
  // slipstream: sit behind a rival, get pulled past them
  state.slipstream = Math.max(0, state.slipstream - dt * 0.7);
  for (const r of state.racers) {
    if (r.isPlayer) continue;
    const gap = r.progress - p.progress;
    if (gap > 700 && gap < 2600 && Math.abs(r.x - p.x) < 0.34 && speedPct > 0.55) {
      state.slipstream = Math.min(1.6, state.slipstream + dt);
      if (state.slipstream > 1.35 && p.boostTime <= 0) {
        p.boostTime = 1.15;
        p.boostPower = 1.26;
        state.message = 'SLIPSTREAM BOOST!';
        state.messageTime = 1.2;
        state.slipstream = 0;
      }
    }
    // kart-to-kart contact: a nudge, never a chain spin
    if (Math.abs(gap) < 560 && Math.abs(r.x - p.x) < 0.36 && p.invuln <= 0) {
      p.x += (p.x < r.x ? -1 : 1) * dt * 1.6;
      p.speed *= 1 - dt * 0.55;
    }
  }
  p.x = clamp(p.x, -2.35, 2.35);
  advanceRacer(state, p, dt);
  if (input.itemPressed) usePlayerItem(state);
}
export function usePlayerItem(state) {
  const msg = fireItem(state, state.player);
  if (msg) {
    state.itemsUsed += 1;
    state.message = msg;
    state.messageTime = 1.5;
  }
}
function stepRival(state, r, dt) {
  const seg = segmentAtProgress(r.progress + 1400);
  if (r.spin > 0) r.spin -= dt;
  if (r.invuln > 0) r.invuln -= dt;
  if (r.boostTime > 0) r.boostTime -= dt;
  if (r.itemCooldown > 0) r.itemCooldown -= dt;
  const playerGap = r.progress - state.player.progress;
  // gentle rubber-banding bands the field, never the outcome
  const band = clamp(-playerGap / 90000, -0.045, 0.055);
  let target = MAX_SPEED * r.skill * r.aggression * (1 + band);
  target *= 1 - Math.min(0.34, Math.abs(seg.curve) * 0.045);
  if (r.boostTime > 0) target = MAX_SPEED * r.boostPower;
  if (r.spin > 0) target = MAX_SPEED * 0.08;
  const rate = r.speed < target ? ACCEL * 0.92 : BRAKE * 0.8;
  r.speed = clamp(r.speed + rate * dt, 0, BOOST_MAX);
  const lane = Math.sin(state.time * 0.35 + r.lanePhase) * 0.58
    - seg.curve * 0.055;
  r.x += (clamp(lane, -0.82, 0.82) - r.x) * Math.min(1, dt * 1.5);
  r.drifting = Math.abs(seg.curve) > 2.4 && r.speed > MAX_SPEED * 0.55
    ? Math.sign(seg.curve) : 0;
  r.driftTime = r.drifting !== 0 ? Math.min(2.6, r.driftTime + dt) : 0;
  if (r.item && r.itemCooldown <= 0 && state.rng() < dt * 0.22) {
    fireItem(state, r);
    r.itemCooldown = 4;
  }
  advanceRacer(state, r, dt);
}
function advanceRacer(state, r, dt) {
  const beforeLap = Math.floor(Math.max(0, r.progress) / trackLength);
  r.progress += r.speed * dt;
  const afterLap = Math.floor(Math.max(0, r.progress) / trackLength);
  r.lap = Math.min(TOTAL_LAPS, afterLap + 1);
  if (r.isPlayer && afterLap > beforeLap && r.progress > 0) {
    state.lastLap = state.lapTime;
    state.bestLap = Math.min(state.bestLap, state.lapTime);
    state.lapTime = 0;
    if (afterLap < TOTAL_LAPS) {
      state.banner = afterLap === TOTAL_LAPS - 1 ? 'FINAL LAP!' : `LAP ${afterLap + 1}!`;
      state.bannerTime = 1.8;
    }
  }
  if (!r.finished && r.progress >= TOTAL_LAPS * trackLength) {
    r.finished = true;
    r.finishTime = state.time;
  }
}
function checkPickups(state) {
  for (const r of state.racers) {
    const seg = segmentAtProgress(r.progress + 500);
    if (seg.itemRow && !r.item && r.itemCooldown <= 0) {
      const boxX = [-0.8, -0.4, 0, 0.4, 0.8].find(bx => Math.abs(bx - r.x) < 0.34);
      if (boxX !== undefined) {
        r.item = rollItem(r.position, state.racers.length, state.rng);
        r.itemCount = r.item === 'triple' ? 3 : 1;
        r.itemCooldown = 2.5;
        if (r.isPlayer) {
          state.message = `GOT ${r.item.toUpperCase()}! [E]`;
          state.messageTime = 1.4;
        }
      }
    }
    if (seg.boostPad !== 0 && Math.abs(seg.boostPad - r.x) < 0.42 && r.boostTime <= 0) {
      r.boostTime = 1.0;
      r.boostPower = 1.38;
      if (r.isPlayer) {
        state.message = 'BOOST PAD!';
        state.messageTime = 0.9;
      }
    }
  }
}
function checkFinish(state) {
  if (state.player.finished && state.phase === 'racing') {
    state.phase = 'finished';
    rankRacers(state);
    state.banner = state.player.position === 1 ? '🏆 YOU WIN THE VOLCANO POST GP!' : `FINISHED ${state.player.position}${ordinal(state.player.position)}`;
    state.bannerTime = 999;
  }
}
export function ordinal(n) {
  return ['th', 'st', 'nd', 'rd'][n] || 'th';
}
export function playerSegmentIndex(state) {
  return findSegment(((state.player.progress % trackLength) + trackLength) % trackLength).index;
}
export { SEG_LEN };
