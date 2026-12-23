// Pseudo-3D chase camera: emerald glasshouse, fern beds, coral track edges,
// the orchid tower landmark, and karts big enough to read at thumbnail size.
import {
  VIEW_W, VIEW_H, SEG_LEN, ROAD_W, CAM_H, CAM_DEPTH, DRAW_DIST,
  TOTAL_LAPS, MAX_SPEED, DRIFT_TIERS, clamp, formatTime,
} from './config.js';
import { segments, trackLength, minimapPoints } from './track.js';
import { itemIcon, itemLabel } from './items.js';
import { ordinal } from './race.js';

const SKY = ['#ffd9a0', '#ffb37e', '#ff8e7a', '#7ec8e3'];
function poly(ctx, x1, y1, x2, y2, x3, y3, x4, y4, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.lineTo(x3, y3); ctx.lineTo(x4, y4);
  ctx.closePath(); ctx.fill();
}
function project(p, cameraX, cameraY, cameraZ, width, height) {
  p.camera.x = (p.world.x || 0) - cameraX;
  p.camera.y = (p.world.y || 0) - cameraY;
  p.camera.z = (p.world.z || 0) - cameraZ;
  p.screen.scale = CAM_DEPTH / Math.max(1, p.camera.z);
  p.screen.x = Math.round(width / 2 + p.screen.scale * p.camera.x * width / 2);
  p.screen.y = Math.round(height / 2 - p.screen.scale * p.camera.y * height / 2);
  p.screen.w = Math.round(p.screen.scale * ROAD_W * width / 2);
}
export function drawScene(ctx, state, timeMs) {
  drawSkyAndSea(ctx, state, timeMs);
  const player = state.player;
  const base = segments[Math.floor((((player.progress % trackLength) + trackLength) % trackLength) / SEG_LEN) % segments.length];
  const basePct = ((((player.progress % SEG_LEN) + SEG_LEN) % SEG_LEN) / SEG_LEN);
  const playerSeg = segments[(base.index + 2) % segments.length];
  const playerPct = basePct;
  const playerY = playerSeg.p1.world.y + (playerSeg.p2.world.y - playerSeg.p1.world.y) * playerPct;
  let maxY = VIEW_H;
  let x = 0;
  let dx = -(base.curve * basePct);
  const drawn = [];
  for (let n = 0; n < DRAW_DIST; n++) {
    const seg = segments[(base.index + n) % segments.length];
    const looped = seg.index < base.index;
    const fog = Math.pow(n / DRAW_DIST, 2) * 0.55;
    seg.looped = looped;
    seg.fogAmount = fog;
    seg.clip = maxY;
    const camZ = ((player.progress % trackLength) + trackLength) % trackLength - 950;
    project(seg.p1, player.x * ROAD_W - x, playerY + CAM_H, camZ - (looped ? trackLength : 0), VIEW_W, VIEW_H);
    project(seg.p2, player.x * ROAD_W - x - dx, playerY + CAM_H, camZ - (looped ? trackLength : 0), VIEW_W, VIEW_H);
    x += dx;
    dx += seg.curve;
    if (seg.p1.camera.z <= CAM_DEPTH || seg.p2.screen.y >= seg.p1.screen.y || seg.p2.screen.y >= maxY) {
      continue;
    }
    drawSegment(ctx, seg);
    drawn.push(seg);
    maxY = seg.p1.screen.y;
  }
  // sprites, items, hazards, rivals: far to near
  for (let n = drawn.length - 1; n >= 0; n--) {
    const seg = drawn[n];
    for (const spr of seg.sprites) drawRoadside(ctx, seg, spr, timeMs);
    if (seg.itemRow) drawItemRow(ctx, seg, timeMs);
    if (seg.boostPad !== 0) drawBoostPad(ctx, seg);
  }
  drawHazardsAndProjectiles(ctx, state, base);
  const rivals = state.racers.filter(r => !r.isPlayer)
    .map(r => ({ r, gap: r.progress - player.progress }))
    .filter(o => o.gap > -700 && o.gap < DRAW_DIST * SEG_LEN * 0.92)
    .sort((a, b) => b.gap - a.gap);
  for (const { r, gap } of rivals) {
    const seg = segments[(base.index + Math.max(0, Math.floor(gap / SEG_LEN))) % segments.length];
    const scale = seg.p1.screen.scale || 0.001;
    const sx = seg.p1.screen.x + scale * (r.x - player.x) * ROAD_W * VIEW_W / 2;
    const sy = seg.p1.screen.y;
    if (sy > seg.clip + 90) continue;
    const size = clamp(seg.p1.screen.w * 0.47, 10, 305);
    drawKart(ctx, sx, sy, size, r, timeMs, false);
  }
  drawPlayerKart(ctx, state, timeMs);
  drawSpeedLines(ctx, state);
  drawHud(ctx, state);
  if (state.phase === 'title') drawTitle(ctx, state, timeMs);
  if (state.phase === 'countdown') drawCountdown(ctx, state);
  if (state.phase === 'finished') drawFinish(ctx, state);
}
function drawSkyAndSea(ctx, state, timeMs) {
  const grad = ctx.createLinearGradient(0, 0, 0, VIEW_H * 0.62);
  grad.addColorStop(0, '#312e81');
  grad.addColorStop(0.45, '#7f1d1d');
  grad.addColorStop(0.8, '#dc2626');
  grad.addColorStop(1, '#991b1b');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H * 0.62);
  // low sun with halo
  const sunX = VIEW_W * 0.78, sunY = VIEW_H * 0.30;
  const halo = ctx.createRadialGradient(sunX, sunY, 10, sunX, sunY, 190);
  halo.addColorStop(0, 'rgba(255,244,190,0.95)');
  halo.addColorStop(0.35, 'rgba(255,205,120,0.55)');
  halo.addColorStop(1, 'rgba(255,180,110,0)');
  ctx.fillStyle = halo;
  ctx.fillRect(sunX - 200, sunY - 200, 400, 400);
  ctx.fillStyle = '#fff3c4';
  ctx.beginPath(); ctx.arc(sunX, sunY, 54, 0, Math.PI * 2); ctx.fill();
  // clouds
  ctx.fillStyle = 'rgba(255,255,255,0.82)';
  for (let i = 0; i < 7; i++) {
    const cx = ((i * 230 + timeMs * 0.004 * (i % 3 + 1)) % (VIEW_W + 240)) - 120;
    const cy = 52 + (i % 4) * 44;
    cloud(ctx, cx, cy, 0.8 + (i % 3) * 0.35);
  }
  // distant headland + lighthouse silhouette left, ferry right
  ctx.fillStyle = '#1c1917';
  ctx.beginPath();
  ctx.moveTo(0, VIEW_H * 0.52);
  ctx.lineTo(210, VIEW_H * 0.40); ctx.lineTo(430, VIEW_H * 0.50);
  ctx.lineTo(640, VIEW_H * 0.54); ctx.lineTo(0, VIEW_H * 0.60);
  ctx.closePath(); ctx.fill();
  drawLighthouseSilhouette(ctx, 352, VIEW_H * 0.52, 1.15);
  ctx.fillStyle = '#292524';
  ctx.beginPath();
  ctx.moveTo(VIEW_W, VIEW_H * 0.50);
  ctx.lineTo(1020, VIEW_H * 0.44); ctx.lineTo(860, VIEW_H * 0.55);
  ctx.lineTo(VIEW_W, VIEW_H * 0.60);
  ctx.closePath(); ctx.fill();
  // sea band then salt flat base
  ctx.fillStyle = '#f97316';
  ctx.fillRect(0, VIEW_H * 0.545, VIEW_W, VIEW_H * 0.075);
  ctx.fillStyle = 'rgba(255,255,255,0.5)';
  for (let i = 0; i < 26; i++) {
    const wx = (i * 97 + Math.sin(timeMs / 700 + i) * 12) % VIEW_W;
    ctx.fillRect(wx, VIEW_H * 0.56 + (i % 5) * 9, 42, 3);
  }
  const salt = ctx.createLinearGradient(0, VIEW_H * 0.60, 0, VIEW_H);
  salt.addColorStop(0, '#44403c');
  salt.addColorStop(1, '#292524');
  ctx.fillStyle = salt;
  ctx.fillRect(0, VIEW_H * 0.615, VIEW_W, VIEW_H * 0.385);
}
function cloud(ctx, x, y, s) {
  ctx.beginPath();
  ctx.ellipse(x, y, 58 * s, 20 * s, 0, 0, Math.PI * 2);
  ctx.ellipse(x + 42 * s, y + 4 * s, 44 * s, 16 * s, 0, 0, Math.PI * 2);
  ctx.ellipse(x - 44 * s, y + 6 * s, 40 * s, 14 * s, 0, 0, Math.PI * 2);
  ctx.fill();
}
function drawLighthouseSilhouette(ctx, x, baseY, s) {
  ctx.save(); ctx.translate(x, baseY); ctx.scale(s, s);
  ctx.fillStyle = '#292524';
  ctx.beginPath(); ctx.moveTo(-95, 0); ctx.lineTo(-28, -150); ctx.lineTo(28, -150); ctx.lineTo(95, 0); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#f97316'; ctx.beginPath(); ctx.ellipse(0, -150, 30, 10, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#ef4444'; ctx.lineWidth = 9; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(-8, -146); ctx.lineTo(-26, -82); ctx.lineTo(-16, -30); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(14, -146); ctx.lineTo(34, -70); ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.beginPath(); ctx.ellipse(-6, -182, 34, 16, 0, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.ellipse(28, -196, 26, 13, 0, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}
function drawSegment(ctx, seg) {
  const p1 = seg.p1.screen, p2 = seg.p2.screen;
  const alt = seg.color === 0;
  // salt shoulder bands
  ctx.fillStyle = alt ? '#57534e' : '#44403c';
  ctx.fillRect(0, p2.y, VIEW_W, p1.y - p2.y);
  // teal water strips far out on alternating bands
  if (alt) {
    ctx.fillStyle = 'rgba(27,154,170,0.10)';
    ctx.fillRect(0, p2.y, VIEW_W, Math.max(1, (p1.y - p2.y) * 0.4));
  }
  const r1 = p1.w / 7.5, r2 = p2.w / 7.5;
  const l1 = p1.w / 42, l2 = p2.w / 42;
  // coral rumble edges: clear track boundary at a glance
  poly(ctx, p1.x - p1.w - r1, p1.y, p1.x - p1.w, p1.y, p2.x - p2.w, p2.y, p2.x - p2.w - r2, p2.y, alt ? '#ff5964' : '#fff6ec');
  poly(ctx, p1.x + p1.w + r1, p1.y, p1.x + p1.w, p1.y, p2.x + p2.w, p2.y, p2.x + p2.w + r2, p2.y, alt ? '#fff6ec' : '#ff5964');
  // asphalt with warm tint
  poly(ctx, p1.x - p1.w, p1.y, p1.x + p1.w, p1.y, p2.x + p2.w, p2.y, p2.x - p2.w, p2.y, alt ? '#4b5568' : '#465064');
  // shortcut causeway: pale salt strip on the right, signed by gates
  if (seg.shortcut) {
    poly(ctx, p1.x + p1.w * 0.62, p1.y, p1.x + p1.w * 1.28, p1.y,
      p2.x + p2.w * 1.28, p2.y, p2.x + p2.w * 0.62, p2.y, alt ? '#f97316' : '#f97316');
  }
  // lane dashes
  if (alt) {
    for (const laneX of [-0.34, 0.34]) {
      poly(ctx, p1.x + p1.w * laneX - l1, p1.y, p1.x + p1.w * laneX + l1, p1.y,
        p2.x + p2.w * laneX + l2, p2.y, p2.x + p2.w * laneX - l2, p2.y, 'rgba(255,246,220,0.92)');
    }
  }
  if (seg.startLine) {
    const cells = 10;
    for (let i = 0; i < cells; i++) {
      const t0 = -1 + (2 * i) / cells, t1 = -1 + (2 * (i + 1)) / cells;
      poly(ctx, p1.x + p1.w * t0, p1.y, p1.x + p1.w * t1, p1.y,
        p2.x + p2.w * t1, p2.y, p2.x + p2.w * t0, p2.y,
        (i + seg.index) % 2 ? '#111827' : '#f8fafc');
    }
  }
  if (seg.fogAmount > 0.03) {
    ctx.fillStyle = `rgba(255,205,160,${seg.fogAmount.toFixed(3)})`;
    ctx.fillRect(0, p2.y, VIEW_W, p1.y - p2.y);
  }
}
function spriteScreen(seg, offset) {
  const scale = seg.p1.screen.scale;
  return {
    scale,
    x: seg.p1.screen.x + scale * offset * ROAD_W * VIEW_W / 2,
    y: seg.p1.screen.y,
  };
}
function drawRoadside(ctx, seg, spr, timeMs) {
  const { scale, x, y } = spriteScreen(seg, spr.offset);
  const s = clamp(seg.p1.screen.w * 0.42 * spr.scale, 2, 640);
  if (y > seg.clip + s) return;
  ctx.save();
  ctx.translate(x, y);
  if (spr.kind === 'buoy') {
    ctx.fillStyle = '#ff5964';
    ctx.beginPath(); ctx.moveTo(0, -s * 0.55); ctx.lineTo(s * 0.16, 0); ctx.lineTo(-s * 0.16, 0); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#fff6ec'; ctx.fillRect(-s * 0.10, -s * 0.34, s * 0.20, s * 0.11);
  } else if (spr.kind === 'flag') {
    ctx.strokeStyle = '#334155'; ctx.lineWidth = Math.max(1, s * 0.03);
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -s * 0.9); ctx.stroke();
    const wave = Math.sin(timeMs / 220 + seg.index) * s * 0.05;
    ctx.fillStyle = seg.index % 34 < 17 ? '#ffb703' : '#06d6a0';
    ctx.beginPath();
    ctx.moveTo(0, -s * 0.9); ctx.lineTo(s * 0.52, -s * 0.78 + wave); ctx.lineTo(0, -s * 0.62);
    ctx.closePath(); ctx.fill();
  } else if (spr.kind === 'palm') {
    ctx.strokeStyle = '#8a5a33'; ctx.lineWidth = Math.max(2, s * 0.07); ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(s * 0.12, -s * 0.55, s * 0.28, -s * 0.92); ctx.stroke();
    ctx.strokeStyle = '#1f9d63'; ctx.lineWidth = Math.max(2, s * 0.055);
    for (let i = 0; i < 6; i++) {
      const a = -0.3 - i * 0.5;
      ctx.beginPath();
      ctx.moveTo(s * 0.28, -s * 0.92);
      ctx.quadraticCurveTo(s * 0.28 + Math.cos(a) * s * 0.42, -s * 0.92 + Math.sin(a) * s * 0.30 - s * 0.12,
        s * 0.28 + Math.cos(a) * s * 0.62, -s * 0.92 + Math.sin(a) * s * 0.42 + s * 0.10);
      ctx.stroke();
    }
  } else if (spr.kind === 'rock') {
    ctx.fillStyle = '#7c8aa0';
    ctx.beginPath();
    ctx.moveTo(-s * 0.42, 0); ctx.lineTo(-s * 0.22, -s * 0.38); ctx.lineTo(s * 0.08, -s * 0.52);
    ctx.lineTo(s * 0.40, -s * 0.24); ctx.lineTo(s * 0.46, 0); ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    ctx.beginPath(); ctx.moveTo(-s * 0.22, -s * 0.38); ctx.lineTo(s * 0.08, -s * 0.52); ctx.lineTo(s * 0.12, -s * 0.18); ctx.lineTo(-s * 0.10, -s * 0.14); ctx.closePath(); ctx.fill();
  } else if (spr.kind === 'sign') {
    ctx.fillStyle = '#334155'; ctx.fillRect(-s * 0.03, -s * 0.62, s * 0.06, s * 0.62);
    ctx.fillStyle = '#ffb703';
    roundRect(ctx, -s * 0.34, -s * 0.98, s * 0.68, s * 0.40, s * 0.07); ctx.fill();
    ctx.fillStyle = '#1f2937';
    ctx.font = `900 ${Math.max(6, s * 0.30)}px system-ui, sans-serif`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(seg.curve > 0.5 ? '▶' : seg.curve < -0.5 ? '◀' : '▲', 0, -s * 0.77);
  } else if (spr.kind === 'shortcutSign') {
    ctx.fillStyle = '#334155'; ctx.fillRect(-s * 0.04, -s * 0.8, s * 0.08, s * 0.8);
    ctx.fillStyle = '#06d6a0';
    roundRect(ctx, -s * 0.62, -s * 1.28, s * 1.24, s * 0.52, s * 0.09); ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = `900 ${Math.max(7, s * 0.26)}px system-ui, sans-serif`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('SHORTCUT →', 0, -s * 1.01);
  } else if (spr.kind === 'gate') {
    ctx.strokeStyle = '#0e7490'; ctx.lineWidth = Math.max(2, s * 0.07);
    ctx.beginPath();
    ctx.moveTo(-s * 0.55, 0); ctx.lineTo(-s * 0.55, -s * 0.95);
    ctx.quadraticCurveTo(0, -s * 1.22, s * 0.55, -s * 0.95);
    ctx.lineTo(s * 0.55, 0); ctx.stroke();
    ctx.fillStyle = '#22d3ee';
    ctx.beginPath(); ctx.arc(0, -s * 1.10, s * 0.10, 0, Math.PI * 2); ctx.fill();
  } else if (spr.kind === 'lighthouse') {
    drawLighthouseSilhouette(ctx, 0, 0, s / 150);
  } else if (spr.kind === 'ferry') {
    ctx.fillStyle = '#31597f';
    ctx.beginPath();
    ctx.moveTo(-s * 0.85, 0); ctx.lineTo(-s * 0.62, -s * 0.34); ctx.lineTo(s * 0.62, -s * 0.34);
    ctx.lineTo(s * 0.92, 0); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#f8fafc'; ctx.fillRect(-s * 0.48, -s * 0.66, s * 0.92, s * 0.32);
    ctx.fillStyle = '#059669'; ctx.fillRect(-s * 0.48, -s * 0.72, s * 0.92, s * 0.09);
    ctx.fillStyle = '#173f8a';
    for (let i = 0; i < 5; i++) ctx.fillRect(-s * 0.38 + i * s * 0.18, -s * 0.58, s * 0.10, s * 0.13);
    ctx.strokeStyle = '#334155'; ctx.lineWidth = Math.max(1, s * 0.025);
    ctx.beginPath(); ctx.moveTo(s * 0.30, -s * 0.66); ctx.lineTo(s * 0.30, -s * 1.05); ctx.stroke();
  } else if (spr.kind === 'gantry') {
    const w = seg.p1.screen.w * 1.22;
    const h = clamp(w * 0.62, 36, 310);
    const bannerH = clamp(w * 0.17, 16, 88);
    const postW = clamp(w * 0.035, 3, 22);
    ctx.fillStyle = '#173f8a';
    ctx.fillRect(-w, -h, postW, h);
    ctx.fillRect(w - postW, -h, postW, h);
    ctx.fillStyle = '#0f2c63';
    roundRect(ctx, -w, -h - bannerH, w * 2, bannerH, bannerH * 0.22); ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = `900 ${clamp(bannerH * 0.52, 8, 46)}px system-ui, sans-serif`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('🏁 VOLCANO POST GP', 0, -h - bannerH / 2);
    for (let i = 0; i < 12; i++) {
      ctx.fillStyle = i % 2 ? '#111827' : '#f8fafc';
      ctx.fillRect(-w + (w * 2 * i) / 12, -h + bannerH * 0.12, (w * 2) / 12, bannerH * 0.24);
    }
  } else if (spr.kind === 'crowd') {
    for (let row = 0; row < 3; row++) {
      for (let i = 0; i < 7; i++) {
        const cx = (i - 3) * s * 0.17;
        const cy = -row * s * 0.20 - Math.abs(Math.sin(timeMs / 180 + i + row)) * s * 0.045;
        ctx.fillStyle = ['#ff5964', '#ffb703', '#06d6a0', '#4cc9f0', '#f72585'][(i + row * 2) % 5];
        ctx.beginPath(); ctx.arc(cx, cy - s * 0.16, s * 0.075, 0, Math.PI * 2); ctx.fill();
        ctx.fillRect(cx - s * 0.07, cy - s * 0.10, s * 0.14, s * 0.16);
      }
    }
  }
  ctx.restore();
}
function drawItemRow(ctx, seg, timeMs) {
  for (const bx of [-0.8, -0.4, 0, 0.4, 0.8]) {
    const { scale, x, y } = spriteScreen(seg, bx);
    const s = clamp(seg.p1.screen.w * 0.30, 4, 200);
    const bob = Math.sin(timeMs / 260 + bx * 4) * s * 0.10;
    ctx.save();
    ctx.translate(x, y - s * 0.72 + bob);
    ctx.rotate(Math.sin(timeMs / 420 + bx) * 0.16);
    const g = ctx.createLinearGradient(-s / 2, -s / 2, s / 2, s / 2);
    g.addColorStop(0, '#ffe66d'); g.addColorStop(0.5, '#ff9f1c'); g.addColorStop(1, '#ff5964');
    ctx.fillStyle = g;
    roundRect(ctx, -s / 2, -s / 2, s, s, s * 0.20); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.95)'; ctx.lineWidth = Math.max(1, s * 0.07);
    roundRect(ctx, -s / 2, -s / 2, s, s, s * 0.20); ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.font = `900 ${s * 0.62}px system-ui, sans-serif`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('?', 0, s * 0.03);
    ctx.restore();
    // glow pool on the road so boxes read before you reach them
    ctx.fillStyle = 'rgba(255,190,60,0.30)';
    ctx.beginPath(); ctx.ellipse(x, y, s * 0.55, s * 0.16, 0, 0, Math.PI * 2); ctx.fill();
  }
}
function drawBoostPad(ctx, seg) {
  const { scale, x, y } = spriteScreen(seg, seg.boostPad);
  const s = clamp(seg.p1.screen.w * 0.52, 4, 280);
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = 'rgba(255,150,30,0.92)';
  ctx.beginPath();
  ctx.moveTo(-s * 0.42, 0); ctx.lineTo(0, -s * 0.30); ctx.lineTo(s * 0.42, 0);
  ctx.lineTo(s * 0.42, s * 0.10); ctx.lineTo(0, -s * 0.16); ctx.lineTo(-s * 0.42, s * 0.10);
  ctx.closePath(); ctx.fill();
  ctx.restore();
}
function drawHazardsAndProjectiles(ctx, state, base) {
  const player = state.player;
  const place = (progress, xOff) => {
    const gap = progress - player.progress;
    if (gap < -400 || gap > DRAW_DIST * SEG_LEN * 0.9) return null;
    const seg = segments[(base.index + Math.max(0, Math.floor(gap / SEG_LEN))) % segments.length];
    const scale = seg.p1.screen.scale || 0.001;
    return {
      x: seg.p1.screen.x + scale * (xOff - player.x) * ROAD_W * VIEW_W / 2,
      y: seg.p1.screen.y,
      s: clamp(seg.p1.screen.w * 0.55, 3, 320),
    };
  };
  for (const h of state.hazards) {
    const at = place(h.progress, h.x);
    if (!at) continue;
    ctx.save(); ctx.translate(at.x, at.y);
    ctx.fillStyle = 'rgba(45,212,191,0.92)';
    ctx.beginPath(); ctx.ellipse(0, -at.s * 0.10, at.s * 0.30, at.s * 0.20, 0, Math.PI, 0); ctx.fill();
    ctx.fillStyle = '#0f766e';
    ctx.font = `${clamp(at.s * 0.34, 6, 54)}px system-ui, sans-serif`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('🪼', 0, -at.s * 0.16);
    ctx.restore();
  }
  for (const p of state.projectiles) {
    const at = place(p.progress, p.x);
    if (!at) continue;
    ctx.save(); ctx.translate(at.x, at.y - at.s * 0.42);
    ctx.font = `${clamp(at.s * 0.52, 8, 84)}px system-ui, sans-serif`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(p.kind === 'comet' ? '☄️' : '🚀', 0, 0);
    ctx.fillStyle = 'rgba(255,170,60,0.75)';
    ctx.beginPath(); ctx.ellipse(-at.s * 0.34, at.s * 0.10, at.s * 0.30, at.s * 0.11, 0.4, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }
}
export function drawKart(ctx, x, y, size, racer, timeMs, isPlayer) {
  const s = size;
  const spinAngle = racer.spin > 0 ? (1.05 - racer.spin) * Math.PI * 2 : 0;
  const driftLean = (racer.drifting || 0) * 0.20;
  ctx.save();
  ctx.translate(x, y);
  // shadow
  ctx.fillStyle = 'rgba(20,30,50,0.34)';
  ctx.beginPath(); ctx.ellipse(0, s * 0.03, s * 0.52, s * 0.13, 0, 0, Math.PI * 2); ctx.fill();
  ctx.rotate(spinAngle + driftLean * 0.35);
  const bounce = Math.sin(timeMs / 90 + x) * s * 0.012;
  ctx.translate(0, bounce);
  // drift sparks + boost flame, the feel read
  if (racer.drifting !== 0 && racer.driftTime > 0.25) {
    const tier = [...DRIFT_TIERS].reverse().find(t => racer.driftTime >= t.at) || DRIFT_TIERS[0];
    ctx.strokeStyle = tier.color;
    ctx.lineWidth = Math.max(2, s * 0.045); ctx.lineCap = 'round';
    for (let i = 0; i < 5; i++) {
      const side = i % 2 ? 1 : -1;
      ctx.beginPath();
      ctx.moveTo(side * s * 0.34, -s * 0.05);
      ctx.lineTo(side * s * (0.52 + i * 0.07), s * (0.05 + i * 0.035));
      ctx.stroke();
    }
    ctx.fillStyle = 'rgba(255,255,255,0.55)';
    ctx.beginPath(); ctx.ellipse(-s * 0.40, s * 0.02, s * 0.20, s * 0.08, 0, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(s * 0.40, s * 0.02, s * 0.20, s * 0.08, 0, 0, Math.PI * 2); ctx.fill();
  }
  if (racer.boostTime > 0) {
    for (const side of [-1, 1]) {
      const flame = s * (0.42 + Math.sin(timeMs / 45 + side) * 0.10);
      const g = ctx.createLinearGradient(0, 0, 0, flame);
      g.addColorStop(0, '#fff3b0'); g.addColorStop(0.45, '#ff9f1c'); g.addColorStop(1, 'rgba(255,70,60,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(side * s * 0.20 - s * 0.09, -s * 0.02);
      ctx.lineTo(side * s * 0.20, flame);
      ctx.lineTo(side * s * 0.20 + s * 0.09, -s * 0.02);
      ctx.closePath(); ctx.fill();
    }
  }
  // wheels
  ctx.fillStyle = '#141a26';
  for (const [wx, wy, wr] of [[-0.44, -0.10, 0.17], [0.44, -0.10, 0.17], [-0.40, -0.42, 0.13], [0.40, -0.42, 0.13]]) {
    ctx.beginPath(); ctx.ellipse(wx * s, wy * s, wr * s * 0.72, wr * s, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#e5e7eb';
    ctx.beginPath(); ctx.arc(wx * s, wy * s, wr * s * 0.34, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#141a26';
  }
  // body: bright shell, white nose stripe, spoiler
  ctx.fillStyle = racer.color;
  ctx.beginPath();
  ctx.moveTo(-s * 0.46, -s * 0.08);
  ctx.quadraticCurveTo(-s * 0.48, -s * 0.40, -s * 0.24, -s * 0.46);
  ctx.lineTo(s * 0.24, -s * 0.46);
  ctx.quadraticCurveTo(s * 0.48, -s * 0.40, s * 0.46, -s * 0.08);
  ctx.quadraticCurveTo(0, s * 0.05, -s * 0.46, -s * 0.08);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.88)';
  ctx.beginPath();
  ctx.moveTo(-s * 0.10, -s * 0.46); ctx.lineTo(s * 0.10, -s * 0.46);
  ctx.lineTo(s * 0.16, -s * 0.10); ctx.lineTo(-s * 0.16, -s * 0.10);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = shade(racer.color, -38);
  roundRect(ctx, -s * 0.50, -s * 0.66, s * 1.0, s * 0.13, s * 0.05); ctx.fill();
  ctx.fillRect(-s * 0.30, -s * 0.56, s * 0.09, s * 0.16);
  ctx.fillRect(s * 0.21, -s * 0.56, s * 0.09, s * 0.16);
  // seat back and number plate behind the driver
  ctx.fillStyle = '#1f2937';
  roundRect(ctx, -s * 0.24, -s * 0.72, s * 0.48, s * 0.42, s * 0.10); ctx.fill();
  ctx.fillStyle = '#ffffff';
  roundRect(ctx, -s * 0.13, -s * 0.34, s * 0.26, s * 0.20, s * 0.04); ctx.fill();
  ctx.fillStyle = '#173f8a';
  ctx.font = `900 ${Math.max(8, s * 0.16)}px system-ui, sans-serif`;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(String(racer.position || ''), 0, -s * 0.235);
  // driver: suit, arms to the wheel, helmet with visor, scarf flying
  ctx.strokeStyle = racer.suit;
  ctx.lineWidth = Math.max(3, s * 0.11); ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(-s * 0.16, -s * 0.52); ctx.lineTo(-s * 0.30, -s * 0.34); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(s * 0.16, -s * 0.52); ctx.lineTo(s * 0.30, -s * 0.34); ctx.stroke();
  ctx.fillStyle = racer.suit;
  ctx.beginPath(); ctx.ellipse(0, -s * 0.52, s * 0.20, s * 0.20, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = racer.color;
  ctx.beginPath(); ctx.arc(0, -s * 0.78, s * 0.21, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath(); ctx.arc(0, -s * 0.82, s * 0.21, Math.PI * 1.08, Math.PI * 1.92); ctx.fill();
  ctx.fillStyle = '#173f8a';
  roundRect(ctx, -s * 0.16, -s * 0.80, s * 0.32, s * 0.11, s * 0.05); ctx.fill();
  ctx.strokeStyle = '#ff5964'; ctx.lineWidth = Math.max(2, s * 0.045); ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(s * 0.17, -s * 0.60);
  ctx.quadraticCurveTo(s * 0.38, -s * 0.56 + Math.sin(timeMs / 130) * s * 0.04, s * 0.52, -s * 0.42);
  ctx.stroke();
  if (racer.shield) {
    ctx.strokeStyle = 'rgba(56,189,248,0.9)'; ctx.lineWidth = Math.max(2, s * 0.04);
    ctx.beginPath(); ctx.ellipse(0, -s * 0.42, s * 0.62, s * 0.55, 0, 0, Math.PI * 2); ctx.stroke();
  }
  if (racer.spin > 0) {
    ctx.fillStyle = '#fff3b0';
    ctx.font = `${Math.max(10, s * 0.30)}px system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.fillText('💫', 0, -s * 1.12);
  }
  ctx.restore();
  if (!isPlayer && s > 46) {
    ctx.fillStyle = 'rgba(10,25,47,0.78)';
    const label = `${racer.position} ${racer.name}`;
    ctx.font = `800 ${clamp(s * 0.17, 11, 26)}px system-ui, sans-serif`;
    const w = ctx.measureText(label).width + 18;
    roundRect(ctx, x - w / 2, y - s * 1.28, w, clamp(s * 0.26, 18, 36), 9); ctx.fill();
    ctx.fillStyle = '#ffffff'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(label, x, y - s * 1.28 + clamp(s * 0.13, 9, 18));
  }
}
function shade(hex, amt) {
  const n = parseInt(hex.slice(1), 16);
  const r = clamp((n >> 16) + amt, 0, 255);
  const g = clamp(((n >> 8) & 255) + amt, 0, 255);
  const b = clamp((n & 255) + amt, 0, 255);
  return `rgb(${r},${g},${b})`;
}
function drawPlayerKart(ctx, state, timeMs) {
  const p = state.player;
  const steerTilt = (p.drifting || 0) * 46;
  const x = VIEW_W / 2 + steerTilt;
  const y = VIEW_H - 58;
  drawKart(ctx, x, y, 262, p, timeMs, true);
  if (p.drifting !== 0) {
    const tier = [...DRIFT_TIERS].reverse().find(t => p.driftTime >= t.at);
    ctx.fillStyle = 'rgba(10,25,47,0.82)';
    roundRect(ctx, VIEW_W / 2 - 196, 292, 392, 44, 14); ctx.fill();
    ctx.fillStyle = tier ? tier.color : '#e2e8f0';
    ctx.font = '900 26px system-ui, sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(tier ? `${tier.name} — RELEASE!` : 'DRIFTING…', VIEW_W / 2, 315);
    ctx.fillStyle = 'rgba(255,255,255,0.25)';
    roundRect(ctx, VIEW_W / 2 - 132, 340, 264, 10, 5); ctx.fill();
    ctx.fillStyle = tier ? tier.color : '#39c6ff';
    roundRect(ctx, VIEW_W / 2 - 132, 340, 264 * clamp(p.driftTime / 2.45, 0, 1), 10, 5); ctx.fill();
  }
}
function drawSpeedLines(ctx, state) {
  const pct = state.player.speed / MAX_SPEED;
  if (pct < 0.92 && state.player.boostTime <= 0) return;
  ctx.strokeStyle = 'rgba(255,255,255,0.42)';
  ctx.lineWidth = 4; ctx.lineCap = 'round';
  for (let i = 0; i < 14; i++) {
    const side = i % 2 ? 1 : -1;
    const y = 120 + (i * 53) % 560;
    const x = side < 0 ? 26 + (i * 37) % 150 : VIEW_W - 26 - (i * 41) % 150;
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - side * 74, y + 16); ctx.stroke();
  }
}
function panel(ctx, x, y, w, h, alpha = 0.78) {
  ctx.fillStyle = `rgba(10,25,47,${alpha})`;
  roundRect(ctx, x, y, w, h, 18); ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.28)'; ctx.lineWidth = 2;
  roundRect(ctx, x, y, w, h, 18); ctx.stroke();
}
export function drawHud(ctx, state) {
  const p = state.player;
  // position + lap, huge: readable shrunk to a thumbnail
  panel(ctx, 26, 24, 300, 132);
  ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = '#ffd166';
  ctx.font = '900 76px system-ui, sans-serif';
  ctx.fillText(`${p.position}${ordinal(p.position)}`, 46, 100);
  ctx.fillStyle = '#ffffff';
  ctx.font = '800 30px system-ui, sans-serif';
  ctx.fillText(`/ ${state.racers.length}`, 196, 100);
  ctx.font = '900 36px system-ui, sans-serif';
  ctx.fillStyle = '#7dd3fc';
  ctx.fillText(`LAP ${Math.min(TOTAL_LAPS, p.lap)}/${TOTAL_LAPS}`, 46, 142);
  // item slot
  panel(ctx, VIEW_W - 326, 24, 300, 132);
  ctx.textAlign = 'center';
  ctx.font = '54px system-ui, sans-serif';
  ctx.fillText(itemIcon(p.item), VIEW_W - 266, 94);
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 27px system-ui, sans-serif';
  ctx.fillText(p.item ? `${itemLabel(p.item)}${p.itemCount > 1 ? ` ×${p.itemCount}` : ''}` : 'ITEM ?', VIEW_W - 132, 84);
  ctx.fillStyle = '#bae6fd';
  ctx.font = '700 21px system-ui, sans-serif';
  ctx.fillText(p.item ? 'press E / click' : 'drive through a ? box', VIEW_W - 132, 118);
  if (p.shield) {
    ctx.fillStyle = '#38bdf8'; ctx.font = '900 22px system-ui, sans-serif';
    ctx.fillText('🛡️ SHIELD UP', VIEW_W - 176, 146);
  }
  // speed + time bottom corners
  panel(ctx, 26, VIEW_H - 118, 252, 92);
  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffffff'; ctx.font = '900 52px system-ui, sans-serif';
  ctx.fillText(`${Math.round(p.speed / MAX_SPEED * 118)}`, 46, VIEW_H - 58);
  ctx.font = '800 24px system-ui, sans-serif'; ctx.fillStyle = '#ffd166';
  ctx.fillText('km/h', 168, VIEW_H - 58);
  panel(ctx, VIEW_W - 278, VIEW_H - 118, 252, 92);
  ctx.fillStyle = '#ffffff'; ctx.font = '900 30px system-ui, sans-serif';
  ctx.fillText(formatTime(state.time), VIEW_W - 252, VIEW_H - 66);
  ctx.fillStyle = '#bae6fd'; ctx.font = '700 20px system-ui, sans-serif';
  ctx.fillText(`best lap ${formatTime(state.bestLap)}`, VIEW_W - 252, VIEW_H - 38);
  drawMinimap(ctx, state);
  drawStandings(ctx, state);
  if (state.bannerTime > 0 && state.phase === 'racing') {
    ctx.textAlign = 'center';
    ctx.font = '900 64px system-ui, sans-serif';
    ctx.lineWidth = 10; ctx.strokeStyle = 'rgba(10,25,47,0.85)';
    ctx.strokeText(state.banner, VIEW_W / 2, 196);
    ctx.fillStyle = '#ffd166';
    ctx.fillText(state.banner, VIEW_W / 2, 196);
    panel(ctx, VIEW_W / 2 - 340, 212, 680, 46, 0.78);
    ctx.fillStyle = '#ffffff';
    ctx.font = '900 27px system-ui, sans-serif';
    ctx.fillText('8 KARTS · 3 LAPS · 12 MAIL ROWS · 3 DRIFT TIERS', VIEW_W / 2, 244);
  }
  if (state.messageTime > 0) {
    panel(ctx, VIEW_W / 2 - 240, 216, 480, 52, 0.72);
    ctx.textAlign = 'center'; ctx.fillStyle = '#ffffff';
    ctx.font = '900 28px system-ui, sans-serif';
    ctx.fillText(state.message, VIEW_W / 2, 252);
  }
  if (state.slipstream > 0.25 && p.boostTime <= 0) {
    ctx.textAlign = 'center'; ctx.fillStyle = '#a5f3fc';
    ctx.font = '900 24px system-ui, sans-serif';
    ctx.fillText('SLIPSTREAM…', VIEW_W / 2, VIEW_H - 356);
  }
}
function drawMinimap(ctx, state) {
  const x0 = VIEW_W / 2 - 104, y0 = 22, w = 208, h = 132;
  panel(ctx, x0 - 12, y0 - 8, w + 24, h + 40, 0.62);
  ctx.strokeStyle = 'rgba(255,255,255,0.92)';
  ctx.lineWidth = 7; ctx.lineJoin = 'round';
  ctx.beginPath();
  minimapPoints.forEach((pt, i) => {
    const x = x0 + pt.x * w, y = y0 + pt.y * h;
    if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
  });
  ctx.closePath(); ctx.stroke();
  ctx.strokeStyle = '#ff5964'; ctx.lineWidth = 3;
  ctx.stroke();
  for (const r of [...state.racers].reverse()) {
    const idx = Math.floor((((r.progress % trackLength) + trackLength) % trackLength) / SEG_LEN) % minimapPoints.length;
    const pt = minimapPoints[idx];
    ctx.fillStyle = r.color;
    ctx.strokeStyle = r.isPlayer ? '#ffffff' : 'rgba(10,25,47,0.7)';
    ctx.lineWidth = r.isPlayer ? 3 : 1.5;
    ctx.beginPath();
    ctx.arc(x0 + pt.x * w, y0 + pt.y * h, r.isPlayer ? 8 : 6, 0, Math.PI * 2);
    ctx.fill(); ctx.stroke();
  }
  ctx.fillStyle = '#ffffff'; ctx.textAlign = 'center';
  ctx.font = '800 17px system-ui, sans-serif';
  ctx.fillText('VOLCANO CIRCUIT', VIEW_W / 2, y0 + h + 22);
}
function drawStandings(ctx, state) {
  const sorted = [...state.racers].sort((a, b) => a.position - b.position);
  panel(ctx, 26, 172, 218, 8 + sorted.length * 30, 0.58);
  ctx.textAlign = 'left';
  sorted.forEach((r, i) => {
    const y = 202 + i * 30;
    ctx.fillStyle = r.color;
    ctx.beginPath(); ctx.arc(52, y - 8, 9, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = r.isPlayer ? '#ffd166' : '#ffffff';
    ctx.font = `${r.isPlayer ? '900' : '700'} 21px system-ui, sans-serif`;
    ctx.fillText(`${r.position}. ${r.name}`, 70, y);
  });
}
function drawTitle(ctx, state, timeMs) {
  ctx.fillStyle = 'rgba(8,20,40,0.30)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.textAlign = 'center';
  ctx.font = '900 92px system-ui, sans-serif';
  ctx.lineWidth = 16; ctx.strokeStyle = 'rgba(10,25,47,0.92)';
  ctx.strokeText('VOLCANO POST GP', VIEW_W / 2, 252);
  const g = ctx.createLinearGradient(0, 170, 0, 260);
  g.addColorStop(0, '#fff3b0'); g.addColorStop(0.55, '#ffb703'); g.addColorStop(1, '#ff5964');
  ctx.fillStyle = g;
  ctx.fillText('VOLCANO POST GP', VIEW_W / 2, 252);
  ctx.font = '900 30px system-ui, sans-serif';
  ctx.lineWidth = 8;
  ctx.strokeText('DELIVER THE MAIL BEFORE IT BLOWS', VIEW_W / 2, 306);
  ctx.fillStyle = '#ffffff';
  ctx.fillText('DELIVER THE MAIL BEFORE IT BLOWS', VIEW_W / 2, 306);
  ctx.font = '900 30px system-ui, sans-serif';
  ctx.strokeText('8 KARTS · 3 LAPS · 12 MAIL ROWS · 3 DRIFT TIERS', VIEW_W / 2, 352);
  ctx.fillStyle = '#bae6fd';
  ctx.fillText('8 KARTS · 3 LAPS · 12 MAIL ROWS · 3 DRIFT TIERS', VIEW_W / 2, 352);
  panel(ctx, VIEW_W / 2 - 430, 548, 860, 150, 0.86);
  ctx.fillStyle = '#ffffff'; ctx.font = '800 27px system-ui, sans-serif';
  ctx.fillText('↑ drive   ← → steer   SPACE drift   E item   ↓ brake', VIEW_W / 2, 596);
  ctx.fillStyle = '#bae6fd'; ctx.font = '700 23px system-ui, sans-serif';
  ctx.fillText('mouse: hold left / right side to steer, click the item box', VIEW_W / 2, 634);
  ctx.fillStyle = Math.sin(timeMs / 320) > 0 ? '#ffd166' : '#ffffff';
  ctx.font = '900 31px system-ui, sans-serif';
  ctx.fillText('▶  CLICK OR PRESS ENTER TO RACE', VIEW_W / 2, 676);
}
function drawCountdown(ctx, state) {
  const n = Math.ceil(state.countdown - 0.6);
  ctx.textAlign = 'center';
  ctx.font = '900 190px system-ui, sans-serif';
  ctx.lineWidth = 22; ctx.strokeStyle = 'rgba(10,25,47,0.92)';
  const label = n >= 1 ? String(n) : 'GO!';
  ctx.strokeText(label, VIEW_W / 2, 360);
  ctx.fillStyle = n === 1 ? '#06d6a0' : '#ffd166';
  ctx.fillText(label, VIEW_W / 2, 360);
  ctx.font = '900 30px system-ui, sans-serif';
  ctx.lineWidth = 7;
  ctx.strokeText('hold ↑ on the last light for a ROCKET START', VIEW_W / 2, 420);
  ctx.fillStyle = '#ffffff';
  ctx.fillText('hold ↑ on the last light for a ROCKET START', VIEW_W / 2, 420);
  // start lights
  for (let i = 0; i < 3; i++) {
    ctx.fillStyle = state.countdown < 3.6 - i ? '#ff5964' : 'rgba(255,255,255,0.35)';
    ctx.beginPath(); ctx.arc(VIEW_W / 2 + (i - 1) * 74, 212, 28, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#0a192f'; ctx.lineWidth = 5; ctx.stroke();
  }
}
function drawFinish(ctx, state) {
  ctx.fillStyle = 'rgba(8,20,40,0.42)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  panel(ctx, VIEW_W / 2 - 360, 128, 720, 520, 0.92);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd166'; ctx.font = '900 58px system-ui, sans-serif';
  ctx.fillText(state.banner, VIEW_W / 2, 206);
  const sorted = [...state.racers].sort((a, b) => a.position - b.position);
  sorted.forEach((r, i) => {
    const y = 268 + i * 42;
    ctx.fillStyle = r.color;
    ctx.beginPath(); ctx.arc(VIEW_W / 2 - 250, y - 10, 13, 0, Math.PI * 2); ctx.fill();
    ctx.textAlign = 'left';
    ctx.fillStyle = r.isPlayer ? '#ffd166' : '#ffffff';
    ctx.font = `${r.isPlayer ? '900' : '700'} 30px system-ui, sans-serif`;
    ctx.fillText(`${r.position}. ${r.name}`, VIEW_W / 2 - 218, y);
    ctx.textAlign = 'right';
    ctx.fillText(r.finished ? formatTime(r.finishTime) : `lap ${r.lap}`, VIEW_W / 2 + 260, y);
  });
  ctx.textAlign = 'center';
  ctx.fillStyle = '#bae6fd'; ctx.font = '800 25px system-ui, sans-serif';
  ctx.fillText(`best lap ${formatTime(state.bestLap)} · drift best ${state.driftBest.toFixed(1)}s · items ${state.itemsUsed}`, VIEW_W / 2, 596);
  ctx.fillStyle = '#ffffff'; ctx.font = '900 29px system-ui, sans-serif';
  ctx.fillText('press R to race again', VIEW_W / 2, 634);
}
export function roundRect(ctx, x, y, w, h, r) {
  const rr = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.arcTo(x + w, y, x + w, y + h, rr);
  ctx.arcTo(x + w, y + h, x, y + h, rr);
  ctx.arcTo(x, y + h, x, y, rr);
  ctx.arcTo(x, y, x + w, y, rr);
  ctx.closePath();
}
