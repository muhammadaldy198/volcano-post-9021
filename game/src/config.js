// Volcano Post GP tuning: deliver the mail before it blows: every number the race feel depends on, in one place.
export const VIEW_W = 1280;
export const VIEW_H = 800;
export const SEG_LEN = 200;
export const RUMBLE = 3;
export const ROAD_W = 2100;
export const CAM_H = 1150;
export const CAM_DEPTH = 0.84;
export const DRAW_DIST = 110;
export const TOTAL_LAPS = 3;
export const MAX_SPEED = SEG_LEN * 62;
export const OFFROAD_MAX = MAX_SPEED * 0.42;
export const BOOST_MAX = MAX_SPEED * 1.34;
export const ACCEL = MAX_SPEED / 4.6;
export const BRAKE = -MAX_SPEED * 0.9;
export const DECEL = -MAX_SPEED / 6;
export const CENTRIFUGAL = 0.31;
export const DRIFT_TIERS = [
  { at: 0.65, name: 'BLUE DRIFT', color: '#39c6ff', boost: 0.75 },
  { at: 1.45, name: 'ORANGE DRIFT', color: '#ff9a2e', boost: 1.3 },
  { at: 2.45, name: 'VIOLET DRIFT', color: '#c86bff', boost: 1.95 },
];
export const RACERS = [
  { name: 'YOU', color: '#ffcf3f', suit: '#173f8a', skill: 1.0 },
  { name: 'MIRA', color: '#ff4d6d', suit: '#fff3f6', skill: 0.985 },
  { name: 'BOJANG', color: '#22c55e', suit: '#10331d', skill: 0.972 },
  { name: 'SARI', color: '#38bdf8', suit: '#082f49', skill: 0.966 },
  { name: 'TEJO', color: '#a78bfa', suit: '#2e1065', skill: 0.958 },
  { name: 'LALA', color: '#fb923c', suit: '#431407', skill: 0.951 },
  { name: 'RUDI', color: '#f8fafc', suit: '#be123c', skill: 0.944 },
  { name: 'NINA', color: '#2dd4bf', suit: '#042f2e', skill: 0.938 },
];
export const ITEM_INFO = {
  rocket: { label: 'MAILBAG', icon: '📦', hint: 'homes to the kart ahead' },
  jelly: { label: 'LAVA SLICK', icon: '🌋', hint: 'drop it behind you' },
  gust: { label: 'STEAM CAN', icon: '💨', hint: 'instant boost' },
  comet: { label: 'ERUPTION', icon: '💥', hint: 'strikes the leader' },
  shield: { label: 'ASH SHIELD', icon: '🛡️', hint: 'blocks one hit' },
  triple: { label: 'TRIPLE STEAM', icon: '🌪️', hint: 'three boosts' },
};
export function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }
export function lerp(a, b, t) { return a + (b - a) * t; }
export function overlap(x1, w1, x2, w2, pct = 1) {
  const half = pct / 2;
  return !(x1 + w1 * half < x2 - w2 * half || x1 - w1 * half > x2 + w2 * half);
}
export function formatTime(sec) {
  if (!isFinite(sec)) return '--:--.-';
  const m = Math.floor(sec / 60);
  const s = sec - m * 60;
  return `${m}:${s.toFixed(1).padStart(4, '0')}`;
}
