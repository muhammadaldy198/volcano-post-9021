// Glasshouse Circuit: a loop under glass arches past the orchid tower,
// the fern vault and the seed rows. Segments carry curve, height, roadside art,
// item rows, boost pads and the narrow shortcut causeway.
import { SEG_LEN, RUMBLE } from './config.js';

export const segments = [];
export let trackLength = 0;
export const minimapPoints = [];

const LENGTH = { none: 0, short: 28, medium: 52, long: 86 };
const CURVE = { none: 0, easy: 2, medium: 4, hard: 6 };

function lastY() {
  return segments.length === 0 ? 0 : segments[segments.length - 1].p2.world.y;
}
function addSegment(curve, y) {
  const n = segments.length;
  segments.push({
    index: n,
    curve,
    sprites: [],
    karts: [],
    itemRow: false,
    boostPad: 0,
    shortcut: false,
    startLine: false,
    fog: 0,
    p1: { world: { y: lastY(), z: n * SEG_LEN }, camera: {}, screen: {} },
    p2: { world: { y, z: (n + 1) * SEG_LEN }, camera: {}, screen: {} },
    color: Math.floor(n / RUMBLE) % 2,
  });
}
function addRoad(enter, hold, leave, curve, y = 0) {
  const startY = lastY();
  const endY = startY + y * SEG_LEN;
  const total = enter + hold + leave;
  for (let n = 0; n < enter; n++) {
    addSegment(curve * (n / enter), startY + (endY - startY) * (n / total));
  }
  for (let n = 0; n < hold; n++) {
    addSegment(curve, startY + (endY - startY) * ((enter + n) / total));
  }
  for (let n = 0; n < leave; n++) {
    addSegment(curve * (1 - n / leave), startY + (endY - startY) * ((enter + hold + n) / total));
  }
}
function addStraight(n = LENGTH.medium) { addRoad(n, n, n, CURVE.none); }
function addCurve(n, curve, y = 0) { addRoad(n, n, n, curve, y); }
function addHill(n, y) { addRoad(n, n, n, CURVE.none, y); }
function addSCurves() {
  addRoad(LENGTH.medium, LENGTH.medium, LENGTH.medium, -CURVE.easy, 12);
  addRoad(LENGTH.medium, LENGTH.medium, LENGTH.medium, CURVE.medium, -8);
  addRoad(LENGTH.medium, LENGTH.medium, LENGTH.medium, CURVE.easy, 6);
  addRoad(LENGTH.medium, LENGTH.medium, LENGTH.medium, -CURVE.medium, -10);
  addRoad(LENGTH.medium, LENGTH.medium, LENGTH.medium, -CURVE.easy, 4);
}
function sprite(segIndex, kind, offset, scale = 1) {
  const seg = segments[((segIndex % segments.length) + segments.length) % segments.length];
  seg.sprites.push({ kind, offset, scale });
}
export function findSegment(z) {
  return segments[Math.floor(z / SEG_LEN) % segments.length];
}
export function buildSaltlineCircuit() {
  segments.length = 0;
  addStraight(18);                       // start grid straight
  addCurve(LENGTH.medium, CURVE.easy, 10);   // orchid tower sweep
  addSCurves();                          // fern vault esses
  addCurve(LENGTH.long, CURVE.hard, 18);     // cliff hairpin, drift country
  addStraight(LENGTH.short);
  addHill(LENGTH.medium, -22);           // drop to the potting benches
  addCurve(LENGTH.medium, -CURVE.medium, 6);
  addStraight(LENGTH.short);             // tide-gate shortcut zone
  addCurve(LENGTH.long, -CURVE.easy, 14);
  addSCurves();
  addCurve(LENGTH.medium, CURVE.medium, -12);
  addStraight(18);                       // finish straight
  // close the loop heights smoothly
  const drift = lastY();
  for (let i = 0; i < segments.length; i++) {
    const t = i / segments.length;
    segments[i].p1.world.y -= drift * t;
    segments[i].p2.world.y -= drift * ((i + 1) / segments.length);
  }
  trackLength = segments.length * SEG_LEN;
  decorateCircuit();
  buildMinimap();
  return segments;
}
function decorateCircuit() {
  const N = segments.length;
  for (let i = 0; i < N; i++) {
    const seg = segments[i];
    if (i % 9 === 0) sprite(i, 'buoy', -1.55);
    if (i % 9 === 4) sprite(i, 'buoy', 1.55);
    if (i % 17 === 3) sprite(i, 'flag', -2.1, 1.1);
    if (i % 17 === 11) sprite(i, 'flag', 2.1, 1.1);
    if (i % 23 === 7) sprite(i, 'palm', -2.8, 1.25);
    if (i % 29 === 13) sprite(i, 'palm', 2.9, 1.15);
    if (i % 31 === 19) sprite(i, 'rock', i % 62 < 31 ? -3.2 : 3.2, 1.3);
    if (i % 37 === 5) sprite(i, 'sign', 2.0, 1);
    seg.fog = 0;
  }
  // landmarks that name the place
  sprite(Math.floor(N * 0.06), 'lighthouse', -3.4, 2.6);
  sprite(Math.floor(N * 0.24), 'ferry', 4.2, 2.4);
  sprite(Math.floor(N * 0.62), 'lighthouse', 3.8, 2.0);
  sprite(Math.floor(N * 0.84), 'ferry', -4.0, 2.0);
  // item rows: five boxes across the road, again and again
  for (const frac of [0.04, 0.12, 0.20, 0.28, 0.36, 0.44, 0.52, 0.60, 0.68, 0.76, 0.84, 0.92]) {
    segments[Math.floor(N * frac)].itemRow = true;
  }
  // boost pads on corner exits
  for (const frac of [0.12, 0.27, 0.41, 0.58, 0.70, 0.82, 0.94]) {
    const at = Math.floor(N * frac);
    segments[at].boostPad = (at % 2 === 0 ? -0.45 : 0.45);
  }
  // vine bridge shortcut: right leaf strip, narrow, grows as you water it
  const gateStart = Math.floor(N * 0.52);
  for (let i = gateStart; i < gateStart + Math.floor(N * 0.09) && i < N; i++) {
    segments[i].shortcut = true;
    if (i % 8 === 0) sprite(i, 'gate', 1.15, 1.2);
  }
  if (gateStart > 2) sprite(gateStart - 2, 'shortcutSign', 1.7, 1.2);
  // start / finish
  for (let i = 0; i < 4; i++) segments[i].startLine = true;
  sprite(2, 'gantry', 0, 1.6);
  sprite(6, 'crowd', -2.6, 1.4);
  sprite(6, 'crowd', 2.6, 1.4);
}
function buildMinimap() {
  // Stylised circuit outline: a wobbled loop so position dots read at
  // thumbnail size, one point per segment in race order.
  minimapPoints.length = 0;
  for (let i = 0; i < segments.length; i++) {
    const t = i / segments.length;
    const a = t * Math.PI * 2 - Math.PI / 2;
    const wobble = 1 + 0.16 * Math.sin(a * 3 + 0.7) + 0.09 * Math.sin(a * 5);
    minimapPoints.push({
      x: 0.5 + Math.cos(a) * 0.46 * wobble,
      y: 0.5 + Math.sin(a) * 0.44 * wobble,
    });
  }
}
export function segmentAtProgress(progress) {
  const z = ((progress % trackLength) + trackLength) % trackLength;
  return findSegment(z);
}
