// Position-weighted items: the leader defends, the back of the pack
// gets the tools to climb. That one rule keeps every lap live.
import { ITEM_INFO } from './config.js';

export function rollItem(position, fieldSize, rng = Math.random) {
  const back = (position - 1) / Math.max(1, fieldSize - 1); // 0 leader, 1 last
  const table = [
    ['jelly', 26 - back * 14],
    ['shield', 20 - back * 8],
    ['gust', 18 + back * 16],
    ['rocket', 14 + back * 20],
    ['triple', 2 + back * 14],
    ['comet', back > 0.55 ? (back - 0.55) * 26 : 0],
  ];
  let total = 0;
  for (const [, w] of table) total += Math.max(0, w);
  let roll = rng() * total;
  for (const [name, w] of table) {
    roll -= Math.max(0, w);
    if (roll <= 0) return name;
  }
  return 'gust';
}
export function itemLabel(name) {
  return name ? ITEM_INFO[name].label : 'NO ITEM';
}
export function itemIcon(name) {
  return name ? ITEM_INFO[name].icon : '·';
}
// A hit spins a kart exactly once: spin timer, brief invulnerability,
// then control returns. No chain-stuns, ever.
export function applyHit(racer, cause) {
  if (racer.spin > 0 || racer.invuln > 0 || racer.finished) return false;
  if (racer.shield) {
    racer.shield = false;
    racer.invuln = 1.2;
    racer.lastEvent = 'SHIELD BLOCKED IT!';
    return false;
  }
  racer.spin = 1.05;
  racer.invuln = 2.2;
  racer.speed *= 0.22;
  racer.boostTime = 0;
  racer.lastEvent = cause;
  return true;
}
export function fireItem(state, racer) {
  const item = racer.item;
  if (!item || racer.spin > 0) return null;
  if (item === 'gust' || item === 'triple') {
    racer.boostTime = Math.max(racer.boostTime, item === 'triple' ? 1.5 : 1.25);
    racer.boostPower = 1.42;
    if (item === 'triple' && racer.itemCount > 1) {
      racer.itemCount -= 1;
      return 'TRIPLE GUST!';
    }
    racer.item = null;
    return 'GUST BOOST!';
  }
  if (item === 'shield') {
    racer.shield = true;
    racer.item = null;
    return 'SHELL SHIELD UP!';
  }
  if (item === 'jelly') {
    state.hazards.push({
      kind: 'jelly', owner: racer.name,
      progress: racer.progress - 900, x: racer.x, life: 26,
    });
    racer.item = null;
    return 'SALT JELLY DROPPED!';
  }
  if (item === 'rocket') {
    const ahead = state.racers
      .filter(r => r !== racer && r.progress > racer.progress && !r.finished)
      .sort((a, b) => a.progress - b.progress)[0];
    state.projectiles.push({
      kind: 'rocket', owner: racer.name, target: ahead ? ahead.name : null,
      progress: racer.progress + 700, x: racer.x, speed: 1.55, life: 7,
    });
    racer.item = null;
    return ahead ? `BEE SWARM → ${ahead.name}!` : 'BEE SWARM AWAY!';
  }
  if (item === 'comet') {
    const leader = [...state.racers].sort((a, b) => b.progress - a.progress)[0];
    state.projectiles.push({
      kind: 'comet', owner: racer.name, target: leader.name,
      progress: leader.progress - 2600, x: leader.x, speed: 2.1, life: 6,
    });
    racer.item = null;
    return `TOP COMET → ${leader.name}!`;
  }
  return null;
}
export function stepProjectiles(state, dt, maxSpeed) {
  for (const p of state.projectiles) {
    p.life -= dt;
    p.progress += maxSpeed * p.speed * dt;
    const target = state.racers.find(r => r.name === p.target);
    if (target) {
      p.x += (target.x - p.x) * Math.min(1, dt * 3.2);
      if (Math.abs(target.progress - p.progress) < 650 && Math.abs(target.x - p.x) < 0.55) {
        if (applyHit(target, p.kind === 'comet' ? 'COMET HIT!' : 'ROCKET HIT!')) {
          state.banner = `${target.name} SPINS OUT!`;
          state.bannerTime = 1.6;
        }
        p.life = 0;
      }
    }
  }
  state.projectiles = state.projectiles.filter(p => p.life > 0);
  for (const h of state.hazards) {
    h.life -= dt;
    for (const r of state.racers) {
      if (r.name === h.owner) continue;
      if (Math.abs(r.progress - h.progress) < 520 && Math.abs(r.x - h.x) < 0.42) {
        if (applyHit(r, 'JELLY SPIN!')) {
          state.banner = `${r.name} HIT THE JELLY!`;
          state.bannerTime = 1.6;
        }
        h.life = 0;
      }
    }
  }
  state.hazards = state.hazards.filter(h => h.life > 0);
}
