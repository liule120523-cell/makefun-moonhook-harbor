// render.js — every pixel of Moonhook Harbor is drawn here on one canvas:
// the dawn-to-dusk harbour, pier and fisher, species-true fish, the line,
// and a persistent HUD (caught count, coins, day value, mini log) so any
// single frame shows water, line, fish, a counted catch and the day's worth.
// It only reads world state; it never changes the rules.

import { VIEW, SHOP, DAY_PHASES, RARITY_COLORS } from './data.js';
import { ROD_TIP, greenZone, dayProgress, bestCatch, clamp, lerp } from './world.js';

const W = VIEW.w, H = VIEW.h, WY = VIEW.waterY;
const FONT = '"Segoe UI", system-ui, -apple-system, sans-serif';

function hexRgb(hex) {
  const n = parseInt(hex.slice(1), 16);
  return [n >> 16 & 255, n >> 8 & 255, n & 255];
}
function mix(a, b, t) {
  const A = hexRgb(a), B = hexRgb(b);
  return `rgb(${A.map((v, i) => Math.round(lerp(v, B[i], t))).join(',')})`;
}
function palette(progress) {
  const seg = clamp(progress, 0, 1) * (DAY_PHASES.length - 1);
  const i = Math.min(DAY_PHASES.length - 2, Math.floor(seg));
  const t = seg - i, A = DAY_PHASES[i], B = DAY_PHASES[i + 1];
  const out = { name: progress < 0.33 ? 'Dawn' : progress < 0.72 ? 'Noon' : 'Dusk' };
  for (const k of ['skyTop', 'skyMid', 'skyLow', 'waterTop', 'waterDeep', 'sun']) out[k] = mix(A[k], B[k], t);
  return out;
}

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}
function panel(ctx, x, y, w, h, fill = 'rgba(10,28,48,0.82)') {
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.35)'; ctx.shadowBlur = 18; ctx.shadowOffsetY = 6;
  rr(ctx, x, y, w, h, 18); ctx.fillStyle = fill; ctx.fill();
  ctx.restore();
  rr(ctx, x, y, w, h, 18); ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.lineWidth = 2; ctx.stroke();
}
function text(ctx, str, x, y, size, color = '#fff', align = 'left', weight = 700) {
  ctx.font = `${weight} ${size}px ${FONT}`;
  ctx.textAlign = align; ctx.textBaseline = 'middle';
  ctx.fillStyle = color;
  ctx.fillText(str, x, y);
}
function coin(ctx, x, y, r = 13) {
  ctx.beginPath(); ctx.arc(x, y, r, 0, 6.29);
  ctx.fillStyle = '#ffd94a'; ctx.fill();
  ctx.lineWidth = 3; ctx.strokeStyle = '#c99612'; ctx.stroke();
  text(ctx, '¢', x, y + 1, r * 1.15, '#8a6508', 'center', 900);
}
function fishGlyph(ctx, x, y, s, color) {
  ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
  ctx.beginPath();
  ctx.moveTo(-16, 0); ctx.quadraticCurveTo(-4, -11, 10, -7); ctx.quadraticCurveTo(20, 0, 10, 7);
  ctx.quadraticCurveTo(-4, 11, -16, 0);
  ctx.moveTo(-14, 0); ctx.lineTo(-24, -10); ctx.lineTo(-24, 10); ctx.closePath();
  ctx.fillStyle = color; ctx.fill();
  ctx.beginPath(); ctx.arc(9, -2, 2.4, 0, 6.29); ctx.fillStyle = '#10283e'; ctx.fill();
  ctx.restore();
}

// One fish, drawn to look like its species: body colour, fin colour, size,
// plus a signature marking per species (stripes, spots, glow, crown fin).
export function drawFish(ctx, f, opts = {}) {
  const s = f.species;
  const len = 92 * s.size * (opts.scale || 1);
  const hgt = len * (s.id === 'eel' ? 0.24 : 0.42);
  const wig = Math.sin(f.ph) * 0.16;
  ctx.save();
  ctx.translate(f.x, f.y);
  ctx.scale(f.dir, 1);
  ctx.rotate((opts.angle || 0) * f.dir + wig * 0.35);
  if (opts.dim) ctx.globalAlpha = 0.45;
  // Tail fin, wagging with the swim phase.
  ctx.beginPath();
  ctx.moveTo(-len * 0.42, 0);
  ctx.quadraticCurveTo(-len * 0.72, -hgt * (0.9 + wig), -len * 0.78, -hgt * 0.95);
  ctx.quadraticCurveTo(-len * 0.62, 0, -len * 0.78, hgt * 0.95);
  ctx.quadraticCurveTo(-len * 0.72, hgt * (0.9 - wig), -len * 0.42, 0);
  ctx.fillStyle = s.fin; ctx.fill();
  // Body.
  const grad = ctx.createLinearGradient(0, -hgt / 2, 0, hgt / 2);
  grad.addColorStop(0, s.color); grad.addColorStop(1, s.fin);
  ctx.beginPath();
  ctx.moveTo(-len * 0.48, 0);
  ctx.quadraticCurveTo(-len * 0.1, -hgt * 0.62, len * 0.3, -hgt * 0.4);
  ctx.quadraticCurveTo(len * 0.52, -hgt * 0.12, len * 0.52, 0);
  ctx.quadraticCurveTo(len * 0.52, hgt * 0.12, len * 0.3, hgt * 0.4);
  ctx.quadraticCurveTo(-len * 0.1, hgt * 0.62, -len * 0.48, 0);
  ctx.fillStyle = grad; ctx.fill();
  ctx.strokeStyle = 'rgba(8,30,50,0.45)'; ctx.lineWidth = 2.5; ctx.stroke();
  // Dorsal fin (the Tide King wears a golden crown fin).
  ctx.beginPath();
  ctx.moveTo(-len * 0.12, -hgt * 0.44);
  ctx.quadraticCurveTo(len * 0.05, -hgt * (s.id === 'king' ? 1.15 : 0.85), len * 0.24, -hgt * 0.38);
  ctx.quadraticCurveTo(len * 0.02, -hgt * 0.3, -len * 0.12, -hgt * 0.44);
  ctx.fillStyle = s.fin; ctx.fill();
  // Species markings.
  ctx.save();
  ctx.clip();
  if (s.id === 'perch' || s.id === 'tuna') {
    ctx.fillStyle = 'rgba(20,50,80,0.4)';
    for (let i = 0; i < 4; i++) ctx.fillRect(-len * 0.25 + i * len * 0.16, -hgt / 2, len * 0.07, hgt);
  } else if (s.id === 'koi' || s.id === 'bream') {
    ctx.fillStyle = 'rgba(255,255,255,0.55)';
    for (const [px, py, pr] of [[-0.2, -0.12, 0.13], [0.05, 0.14, 0.16], [0.28, -0.1, 0.11]]) {
      ctx.beginPath(); ctx.arc(len * px, hgt * py, len * pr * 0.5, 0, 6.29); ctx.fill();
    }
  } else if (s.id === 'eel' || s.id === 'king') {
    ctx.strokeStyle = 'rgba(255,255,255,0.75)'; ctx.lineWidth = 4;
    ctx.beginPath();
    for (let i = 0; i <= 20; i++) {
      const px = -len * 0.42 + (i / 20) * len * 0.85;
      const py = Math.sin(i * 0.9 + f.ph) * hgt * 0.18;
      i === 0 ? ctx.moveTo(px, py) : ctx.lineTo(px, py);
    }
    ctx.stroke();
  }
  ctx.restore();
  // Gill, pectoral fin, eye, mouth.
  ctx.beginPath(); ctx.arc(len * 0.3, 0, hgt * 0.34, -1.1, 1.1);
  ctx.strokeStyle = 'rgba(8,30,50,0.5)'; ctx.lineWidth = 3; ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(len * 0.08, hgt * 0.18);
  ctx.quadraticCurveTo(-len * 0.08, hgt * 0.55, len * 0.2, hgt * 0.42);
  ctx.fillStyle = s.fin; ctx.fill();
  ctx.beginPath(); ctx.arc(len * 0.38, -hgt * 0.14, Math.max(3.5, len * 0.045), 0, 6.29);
  ctx.fillStyle = '#fff'; ctx.fill();
  ctx.beginPath(); ctx.arc(len * 0.4, -hgt * 0.14, Math.max(2, len * 0.026), 0, 6.29);
  ctx.fillStyle = '#0c2236'; ctx.fill();
  ctx.beginPath(); ctx.arc(len * 0.5, hgt * 0.08, len * 0.045, 0, 6.29);
  ctx.strokeStyle = 'rgba(8,30,50,0.7)'; ctx.lineWidth = 3; ctx.stroke();
  ctx.restore();
  return len;
}

function fishLabel(ctx, f, lantern) {
  const deep = f.species.depth > 0.6;
  if (deep && !lantern && f.state === 'swim') {
    text(ctx, '? ? ?', f.x, f.y - 52 * f.species.size, 20, 'rgba(255,255,255,0.75)', 'center', 800);
    return;
  }
  const label = `${f.species.name} · ${f.kg.toFixed(1)} kg · ${f.coins}¢`;
  ctx.font = `800 19px ${FONT}`;
  const tw = ctx.measureText(label).width + 26;
  const y = f.y - 58 * f.species.size;
  rr(ctx, f.x - tw / 2, y - 17, tw, 34, 17);
  ctx.fillStyle = 'rgba(8,26,44,0.78)'; ctx.fill();
  ctx.strokeStyle = RARITY_COLORS[f.species.rarity]; ctx.lineWidth = 2.5; ctx.stroke();
  text(ctx, label, f.x, y + 1, 19, '#fff', 'center', 800);
}

function drawSkyAndHarbor(ctx, w, pal) {
  const sky = ctx.createLinearGradient(0, 0, 0, WY);
  sky.addColorStop(0, pal.skyTop); sky.addColorStop(0.62, pal.skyMid); sky.addColorStop(1, pal.skyLow);
  ctx.fillStyle = sky; ctx.fillRect(0, 0, W, WY);
  // Sun arcs across the day; a pale moon rises at dusk.
  const p = dayProgress(w);
  const sunX = lerp(300, 1180, p), sunY = WY - 60 - Math.sin(p * Math.PI) * 190;
  const glow = ctx.createRadialGradient(sunX, sunY, 8, sunX, sunY, 150);
  glow.addColorStop(0, pal.sun); glow.addColorStop(1, 'rgba(255,200,120,0)');
  ctx.globalAlpha = 0.75; ctx.fillStyle = glow;
  ctx.fillRect(sunX - 150, sunY - 150, 300, 300); ctx.globalAlpha = 1;
  ctx.beginPath(); ctx.arc(sunX, sunY, 38, 0, 6.29); ctx.fillStyle = pal.sun; ctx.fill();
  if (p > 0.62) {
    ctx.beginPath(); ctx.arc(1290, 118, 30, 0, 6.29); ctx.fillStyle = '#f4ecd8'; ctx.fill();
    ctx.beginPath(); ctx.arc(1304, 108, 26, 0, 6.29); ctx.fillStyle = pal.skyTop; ctx.fill();
  }
  // Clouds drift slowly.
  ctx.fillStyle = 'rgba(255,255,255,0.38)';
  for (let i = 0; i < 6; i++) {
    const cx = ((i * 280 + w.time * (6 + i * 2)) % 1650) - 120;
    const cy = 74 + (i % 3) * 46;
    for (const [ox, oy, r] of [[0, 0, 34], [38, 6, 26], [-38, 8, 24], [12, -14, 24]]) {
      ctx.beginPath(); ctx.arc(cx + ox, cy + oy, r, 0, 6.29); ctx.fill();
    }
  }
  // Gulls.
  ctx.strokeStyle = 'rgba(20,40,60,0.8)'; ctx.lineWidth = 3.5; ctx.lineCap = 'round';
  for (const g of w.gulls) {
    const flap = Math.sin(g.ph) * 8;
    ctx.beginPath();
    ctx.moveTo(g.x - 16 * g.s, g.y + flap);
    ctx.quadraticCurveTo(g.x - 5 * g.s, g.y - 6, g.x, g.y);
    ctx.quadraticCurveTo(g.x + 5 * g.s, g.y - 6, g.x + 16 * g.s, g.y + flap);
    ctx.stroke();
  }
  // Distant headland, lighthouse and moored boats (harbour silhouettes).
  ctx.fillStyle = 'rgba(38,58,96,0.5)';
  ctx.beginPath();
  ctx.moveTo(420, WY); ctx.quadraticCurveTo(760, WY - 92, 1080, WY - 58);
  ctx.quadraticCurveTo(1280, WY - 34, W, WY - 52); ctx.lineTo(W, WY); ctx.closePath(); ctx.fill();
  // Lighthouse on the point.
  const lx = 472, ly = WY - 12;
  ctx.fillStyle = '#e8e2d4'; ctx.fillRect(lx - 13, ly - 108, 26, 108);
  ctx.fillStyle = '#c6453c';
  ctx.fillRect(lx - 13, ly - 88, 26, 20); ctx.fillRect(lx - 13, ly - 48, 26, 20);
  ctx.fillRect(lx - 17, ly - 126, 34, 20);
  ctx.beginPath(); ctx.arc(lx, ly - 116, 7, 0, 6.29); ctx.fillStyle = '#ffe9a0'; ctx.fill();
  if (p > 0.72) { // lamp beam at dusk
    ctx.save(); ctx.globalAlpha = 0.16 + 0.08 * Math.sin(w.time * 1.4);
    ctx.beginPath(); ctx.moveTo(lx, ly - 116);
    ctx.lineTo(lx - 430, ly - 60); ctx.lineTo(lx - 430, ly + 30); ctx.closePath();
    ctx.fillStyle = '#ffe9a0'; ctx.fill(); ctx.restore();
  }
  for (const [bx, bs] of [[600, 1], [845, 0.8]]) {
    const bob = Math.sin(w.time * 1.3 + bx) * 3;
    ctx.fillStyle = 'rgba(24,44,72,0.85)';
    ctx.beginPath();
    ctx.moveTo(bx - 52 * bs, WY - 8 + bob); ctx.lineTo(bx + 52 * bs, WY - 8 + bob);
    ctx.lineTo(bx + 36 * bs, WY + 10 + bob); ctx.lineTo(bx - 36 * bs, WY + 10 + bob);
    ctx.closePath(); ctx.fill();
    ctx.fillRect(bx - 2, WY - 74 * bs + bob, 4, 68 * bs);
    ctx.beginPath();
    ctx.moveTo(bx + 4, WY - 72 * bs + bob); ctx.lineTo(bx + 4, WY - 14 + bob);
    ctx.lineTo(bx + 40 * bs, WY - 14 + bob); ctx.closePath();
    ctx.fillStyle = 'rgba(245,240,226,0.92)'; ctx.fill();
  }
}

function drawWater(ctx, w, pal) {
  const grad = ctx.createLinearGradient(0, WY, 0, H);
  grad.addColorStop(0, pal.waterTop); grad.addColorStop(1, pal.waterDeep);
  ctx.fillStyle = grad; ctx.fillRect(0, WY, W, H - WY);
  // Sun glitter path on the surface.
  ctx.save(); ctx.globalAlpha = 0.28; ctx.fillStyle = pal.sun;
  for (let i = 0; i < 26; i++) {
    const gx = 620 + ((i * 173 + Math.floor(w.time * 2) * 37) % 640);
    const gy = WY + 12 + (i % 7) * 20;
    ctx.fillRect(gx, gy, 34 + (i % 4) * 16, 4);
  }
  ctx.restore();
  // Rolling surface waves.
  ctx.strokeStyle = 'rgba(255,255,255,0.55)'; ctx.lineWidth = 3;
  ctx.beginPath();
  for (let x = 0; x <= W; x += 18) {
    const y = WY + Math.sin(x * 0.02 + w.time * 2.2) * 4;
    x === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
  }
  ctx.stroke();
  // Light rays slanting into the deep.
  ctx.save(); ctx.globalAlpha = 0.07; ctx.fillStyle = '#ffffff';
  for (let i = 0; i < 5; i++) {
    const rx = 520 + i * 190 + Math.sin(w.time * 0.4 + i) * 22;
    ctx.beginPath();
    ctx.moveTo(rx, WY); ctx.lineTo(rx + 66, WY); ctx.lineTo(rx + 190, H); ctx.lineTo(rx + 60, H);
    ctx.closePath(); ctx.fill();
  }
  ctx.restore();
  // Seabed, rocks and swaying weed.
  ctx.fillStyle = 'rgba(16,42,64,0.9)';
  ctx.beginPath(); ctx.moveTo(0, H);
  for (let x = 0; x <= W; x += 90) ctx.lineTo(x, H - 34 - Math.sin(x * 0.011) * 18);
  ctx.lineTo(W, H); ctx.closePath(); ctx.fill();
  for (let i = 0; i < 12; i++) {
    const wx = 430 + i * 84, sway = Math.sin(w.time * 1.6 + i * 1.7) * 13;
    ctx.strokeStyle = i % 2 ? '#2e8f6e' : '#37a87c'; ctx.lineWidth = 7; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(wx, H - 26);
    ctx.quadraticCurveTo(wx + sway, H - 92, wx + sway * 1.7, H - 140 - (i % 3) * 26);
    ctx.stroke();
  }
  // Bubbles.
  ctx.strokeStyle = 'rgba(220,245,255,0.75)'; ctx.lineWidth = 2;
  for (const b of w.bubbles) { ctx.beginPath(); ctx.arc(b.x, b.y, b.r, 0, 6.29); ctx.stroke(); }
}

function drawPierAndFisher(ctx, w) {
  // Pier deck and posts.
  ctx.fillStyle = '#6e4a2f'; ctx.fillRect(0, WY - 14, 372, 22);
  ctx.fillStyle = '#8a5f3a';
  for (let x = 6; x < 372; x += 46) ctx.fillRect(x, WY - 14, 38, 7);
  ctx.fillStyle = '#54371f';
  for (const px of [36, 150, 264, 348]) ctx.fillRect(px, WY, 20, 190);
  // Crates, bucket and the lantern post.
  ctx.fillStyle = '#9a6b40'; ctx.fillRect(38, WY - 62, 52, 48);
  ctx.strokeStyle = '#6e4a2f'; ctx.lineWidth = 4; ctx.strokeRect(38, WY - 62, 52, 48);
  ctx.fillStyle = '#b8452f';
  ctx.beginPath(); ctx.moveTo(112, WY - 14); ctx.lineTo(120, WY - 52); ctx.lineTo(156, WY - 52); ctx.lineTo(164, WY - 14); ctx.closePath(); ctx.fill();
  fishGlyph(ctx, 138, WY - 58, 0.85, '#b8c9d4');
  ctx.fillStyle = '#3c2c1c'; ctx.fillRect(182, WY - 148, 9, 134);
  const lit = w.upgrades.lantern > 0 || dayProgress(w) > 0.6;
  if (lit) {
    const glow = ctx.createRadialGradient(186, WY - 160, 4, 186, WY - 160, 92);
    glow.addColorStop(0, 'rgba(255,214,120,0.85)'); glow.addColorStop(1, 'rgba(255,214,120,0)');
    ctx.fillStyle = glow; ctx.fillRect(94, WY - 252, 184, 184);
  }
  rr(ctx, 172, WY - 178, 28, 36, 6); ctx.fillStyle = lit ? '#ffd678' : '#7a6a4a'; ctx.fill();
  ctx.strokeStyle = '#3c2c1c'; ctx.lineWidth = 3.5; ctx.stroke();

  // The fisher: a warm silhouette with hat, scarf and boots.
  const fx = 238, fy = WY - 14;
  const lean = w.phase === 'reel' ? -10 - w.tension * 12 : w.charging ? -w.charge * 10 : 0;
  ctx.strokeStyle = '#24344e'; ctx.lineWidth = 17; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(fx, fy - 88); ctx.lineTo(fx - 20, fy - 4); ctx.stroke(); // back leg
  ctx.beginPath(); ctx.moveTo(fx, fy - 88); ctx.lineTo(fx + 26, fy - 4); ctx.stroke(); // front leg
  ctx.fillStyle = '#1c2a40';
  ctx.fillRect(fx - 38, fy - 12, 34, 12); ctx.fillRect(fx + 14, fy - 12, 36, 12); // boots
  ctx.strokeStyle = '#d96f3c'; ctx.lineWidth = 30; // coat torso
  ctx.beginPath(); ctx.moveTo(fx, fy - 86); ctx.lineTo(fx + 12 + lean, fy - 152); ctx.stroke();
  ctx.beginPath(); ctx.arc(fx + 18 + lean, fy - 176, 21, 0, 6.29); ctx.fillStyle = '#f0c297'; ctx.fill(); // head
  ctx.fillStyle = '#2e6e6a'; // hat
  ctx.beginPath(); ctx.ellipse(fx + 18 + lean, fy - 190, 34, 9, -0.08, 0, 6.29); ctx.fill();
  rr(ctx, fx - 2 + lean, fy - 216, 40, 28, 9); ctx.fill();
  ctx.strokeStyle = '#f2c14e'; ctx.lineWidth = 11; // scarf
  ctx.beginPath(); ctx.moveTo(fx + 6 + lean, fy - 156); ctx.quadraticCurveTo(fx - 26, fy - 140, fx - 34, fy - 108 + Math.sin(w.time * 3) * 5); ctx.stroke();
  ctx.strokeStyle = '#d96f3c'; ctx.lineWidth = 15; // arms to the rod grip
  ctx.beginPath(); ctx.moveTo(fx + 10 + lean, fy - 146); ctx.lineTo(fx + 62, fy - 118); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(fx + 8 + lean, fy - 138); ctx.lineTo(fx + 46, fy - 104); ctx.stroke();
  ctx.beginPath(); ctx.arc(fx + 62, fy - 118, 9, 0, 6.29); ctx.fillStyle = '#f0c297'; ctx.fill();

  // Rod, bending under charge or a fighting fish.
  const bend = w.phase === 'reel' ? w.tension * 46 : w.charging ? w.charge * 34 : 8;
  const grip = { x: fx + 44, y: fy - 106 };
  const tip = { x: ROD_TIP.x, y: ROD_TIP.y + bend * 0.55 };
  ctx.strokeStyle = '#4a3220'; ctx.lineWidth = 8; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(grip.x - 26, grip.y + 22);
  ctx.quadraticCurveTo(lerp(grip.x, tip.x, 0.55), lerp(grip.y, tip.y, 0.55) - 26 + bend * 0.3, tip.x, tip.y);
  ctx.stroke();
  ctx.beginPath(); ctx.arc(grip.x + 8, grip.y + 16, 13, 0, 6.29); // reel
  ctx.fillStyle = '#c9a13c'; ctx.fill(); ctx.strokeStyle = '#6e5510'; ctx.lineWidth = 3; ctx.stroke();
  return tip;
}

function drawLineAndBobber(ctx, w, tip) {
  const b = w.bobber;
  let end = null, taut = false;
  if (w.phase === 'cast' || w.phase === 'wait' || w.phase === 'bite') end = { x: b.x, y: b.y };
  if (w.phase === 'reel' && w.hooked) {
    end = { x: w.hooked.x - 46 * w.hooked.species.size, y: w.hooked.y };
    taut = true;
  }
  if (w.phase === 'aim') end = { x: tip.x + 6, y: tip.y + 64 + Math.sin(w.time * 2.4) * 5 };
  if (!end) return;
  ctx.strokeStyle = taut ? 'rgba(255,255,255,0.95)' : 'rgba(255,255,255,0.75)';
  ctx.lineWidth = taut ? 3.5 : 2.5;
  ctx.beginPath(); ctx.moveTo(tip.x, tip.y);
  if (taut) {
    const vib = Math.sin(w.time * 40) * w.tension * 3;
    ctx.quadraticCurveTo((tip.x + end.x) / 2, (tip.y + end.y) / 2 + vib, end.x, end.y);
  } else {
    ctx.quadraticCurveTo((tip.x + end.x) / 2, Math.max(tip.y, end.y) + 42, end.x, end.y);
  }
  ctx.stroke();
  // Ripples where the bobber sits.
  for (const r of b.ripples) {
    ctx.beginPath(); ctx.ellipse(r.x, WY + 3, r.r, r.r * 0.24, 0, 0, 6.29);
    ctx.strokeStyle = `rgba(255,255,255,${clamp(r.a, 0, 1)})`; ctx.lineWidth = 3; ctx.stroke();
  }
  if (w.phase !== 'reel') {
    // Red-and-white bobber.
    ctx.beginPath(); ctx.arc(end.x, end.y, 13, Math.PI, 0); ctx.fillStyle = '#e8452f'; ctx.fill();
    ctx.beginPath(); ctx.arc(end.x, end.y, 13, 0, Math.PI); ctx.fillStyle = '#fff'; ctx.fill();
    ctx.strokeStyle = 'rgba(10,30,50,0.6)'; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.arc(end.x, end.y, 13, 0, 6.29); ctx.stroke();
    ctx.fillRect(end.x - 2, end.y - 26, 4, 15); ctx.fillStyle = '#e8452f'; ctx.fillRect(end.x - 2, end.y - 26, 4, 15);
  }
  // Aim marker: where a full-power cast would land.
  if (w.phase === 'aim' && !w.panel) {
    const mx = clamp(w.aimX, 460, 1360);
    ctx.save();
    ctx.strokeStyle = 'rgba(255,235,160,0.95)'; ctx.lineWidth = 3.5; ctx.setLineDash([9, 8]);
    ctx.beginPath(); ctx.ellipse(mx, WY + 4, 44, 12, 0, 0, 6.29); ctx.stroke();
    ctx.setLineDash([]);
    text(ctx, 'CAST HERE', mx, WY - 30, 19, '#ffeba0', 'center', 900);
    ctx.restore();
  }
}

function drawHud(ctx, w, pal) {
  // Top bar: title, caught count, coins, day value, casts, time of day.
  panel(ctx, 16, 14, 1048, 66, 'rgba(8,26,44,0.85)');
  text(ctx, 'MOONHOOK HARBOR', 36, 48, 26, '#ffd98a', 'left', 900);
  text(ctx, `Caught ${w.caught}`, 348, 48, 28, '#fff', 'left', 900);
  coin(ctx, 522, 48, 15);
  text(ctx, `${w.coins}`, 546, 48, 28, '#ffd94a', 'left', 900);
  text(ctx, `Day value ${w.dayValue}¢`, 616, 48, 25, '#a8e6b0', 'left', 900);
  text(ctx, `Casts ${w.castsLeft}`, 816, 48, 25, '#fff', 'left', 900);
  // Day progress: dawn -> noon -> dusk.
  const px = 942, pw = 98;
  rr(ctx, px, 36, pw, 24, 12); ctx.fillStyle = 'rgba(255,255,255,0.82)'; ctx.fill();
  rr(ctx, px, 36, pw * clamp(dayProgress(w), 0.04, 1), 24, 12); ctx.fillStyle = pal.sun; ctx.fill();
  text(ctx, pal.name, px + pw / 2, 49, 17, '#10283e', 'center', 900);

  // Persistent mini log, top right: the day's worth at a glance.
  panel(ctx, 1080, 14, 344, 238, 'rgba(8,26,44,0.82)');
  text(ctx, "TODAY'S LOG", 1104, 44, 25, '#ffd98a', 'left', 900);
  fishGlyph(ctx, 1378, 44, 0.95, '#ffd98a');
  const rows = w.log.slice(-4);
  if (!rows.length) text(ctx, 'No catches yet — cast!', 1104, 92, 21, 'rgba(255,255,255,0.8)');
  rows.forEach((e, i) => {
    const y = 86 + i * 36;
    ctx.beginPath(); ctx.arc(1118, y, 9, 0, 6.29); ctx.fillStyle = e.color; ctx.fill();
    text(ctx, e.name, 1138, y, 20, '#fff', 'left', 800);
    text(ctx, `${e.coins}¢`, 1400, y, 21, '#ffd94a', 'right', 900);
  });
  ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(1104, 216); ctx.lineTo(1400, 216); ctx.stroke();
  text(ctx, `TOTAL ${w.dayValue}¢`, 1104, 236, 24, '#a8e6b0', 'left', 900);
  text(ctx, `${w.caught} fish`, 1400, 236, 22, '#fff', 'right', 800);
}

function promptFor(w) {
  if (w.panel === 'shop') return 'SHOP — press 1–4 or click to buy · B / Esc to close';
  if (w.panel === 'log') return 'CATCH LOG — L / Esc to close · B shop';
  switch (w.phase) {
    case 'title': return 'ENTER or click — start fishing';
    case 'aim': return w.charging ? 'Release SPACE / mouse to cast!' : 'Mouse / ← → aim · HOLD SPACE or mouse to charge cast · B shop · L log';
    case 'cast': return 'Cast away…';
    case 'wait': return 'Wait for a bite… watch the bobber';
    case 'bite': return 'BITE! Press SPACE / click NOW to hook it!';
    case 'reel': return 'HOLD to reel, RELEASE to ease off — keep tension in the GREEN zone!';
    case 'catch': return 'ENTER / click — keep fishing';
    case 'summary': return 'Day over — ENTER / R to fish a new day';
    default: return '';
  }
}

function drawBottomBar(ctx, w) {
  ctx.fillStyle = 'rgba(8,26,44,0.88)'; ctx.fillRect(0, H - 54, W, 54);
  const urgent = w.phase === 'bite';
  text(ctx, promptFor(w), W / 2, H - 27, urgent ? 32 : 25, urgent ? '#ffe14a' : '#eaf6ff', 'center', 900);
  if (w.messageT > 0 && w.message && w.phase !== 'bite') {
    ctx.font = `800 24px ${FONT}`;
    const tw = ctx.measureText(w.message).width + 44;
    panel(ctx, W / 2 - tw / 2, 92, tw, 52, 'rgba(8,26,44,0.88)');
    text(ctx, w.message, W / 2, 119, 24, '#fff', 'center', 800);
  }
}

function drawChargeAndTension(ctx, w) {
  if (w.charging) {
    const x = 420, y = 648, bw = 600;
    panel(ctx, x - 24, y - 52, bw + 48, 96);
    text(ctx, 'CAST POWER', x + bw / 2, y - 26, 24, '#ffd98a', 'center', 900);
    rr(ctx, x, y, bw, 30, 15); ctx.fillStyle = 'rgba(255,255,255,0.2)'; ctx.fill();
    const grad = ctx.createLinearGradient(x, 0, x + bw, 0);
    grad.addColorStop(0, '#57c785'); grad.addColorStop(0.65, '#ffd94a'); grad.addColorStop(1, '#e8452f');
    rr(ctx, x, y, bw * w.charge, 30, 15); ctx.fillStyle = grad; ctx.fill();
  }
  if (w.phase === 'reel' && w.hooked) {
    const x = 360, y = 636, bw = 720, zone = greenZone(w);
    panel(ctx, x - 26, y - 86, bw + 52, 150);
    text(ctx, `${w.hooked.species.name} · ${w.hooked.kg.toFixed(1)} kg · ${w.hooked.coins}¢`,
      x + bw / 2, y - 58, 28, '#fff', 'center', 900);
    // Fish stamina.
    text(ctx, 'FISH STAMINA', x, y - 24, 19, 'rgba(255,255,255,0.85)', 'left', 800);
    rr(ctx, x + 168, y - 36, bw - 168, 22, 11); ctx.fillStyle = 'rgba(255,255,255,0.2)'; ctx.fill();
    rr(ctx, x + 168, y - 36, (bw - 168) * clamp(w.stamina, 0, 1), 22, 11);
    ctx.fillStyle = '#57c785'; ctx.fill();
    // Tension gauge with slack / green / snap zones.
    const gy = y + 18, gh = 40;
    rr(ctx, x, gy, bw, gh, 12); ctx.fillStyle = '#5db9e8'; ctx.fill(); // slack blue
    ctx.fillStyle = '#e8452f';
    ctx.fillRect(x + bw * 0.9, gy, bw * 0.1, gh); // snap red
    ctx.fillStyle = '#3fae5a';
    ctx.fillRect(x + bw * zone.lo, gy, bw * (zone.hi - zone.lo), gh); // green
    const nx = x + bw * clamp(w.tension, 0, 1);
    ctx.fillStyle = '#fff'; ctx.fillRect(nx - 3, gy, 6, gh);
    ctx.beginPath();
    ctx.moveTo(nx, gy - 4); ctx.lineTo(nx - 13, gy - 24); ctx.lineTo(nx + 13, gy - 24); ctx.closePath();
    ctx.fillStyle = '#fff'; ctx.fill();
    ctx.strokeStyle = '#10283e'; ctx.lineWidth = 3; ctx.stroke();
    text(ctx, 'SLACK', x + 52, gy + gh / 2, 19, '#0c2c44', 'center', 900);
    ctx.fillStyle = '#3fae5a'; ctx.fillRect(x + bw / 2 - 128, gy + 3, 256, gh - 6);
    text(ctx, 'GREEN = REELING IN', x + bw / 2, gy + gh / 2, 21, '#fff', 'center', 900);
    text(ctx, 'SNAP!', x + bw - 44, gy + gh / 2, 19, '#fff', 'center', 900);
  }
  if (w.phase === 'bite') {
    const pulse = 1 + Math.sin(w.time * 14) * 0.07;
    ctx.save(); ctx.translate(w.bobber.x, WY - 92); ctx.scale(pulse, pulse);
    panel(ctx, -118, -42, 236, 84, 'rgba(196,60,30,0.94)');
    text(ctx, '! BITE !', 0, -12, 40, '#fff', 'center', 900);
    text(ctx, 'SPACE / CLICK!', 0, 22, 23, '#ffe9a0', 'center', 900);
    ctx.restore();
  }
}

function drawCatchCard(ctx, w) {
  if (w.phase !== 'catch' || !w.lastCatch) return;
  const e = w.lastCatch, x = 470, y = 238, pw = 500, ph = 300;
  panel(ctx, x, y, pw, ph, 'rgba(10,34,56,0.94)');
  text(ctx, 'CAUGHT!', x + pw / 2, y + 46, 44, '#ffd98a', 'center', 900);
  const fake = { species: { id: '', color: e.color, fin: e.color, size: 1.5 }, x: x + pw / 2, y: y + 128, dir: 1, ph: w.time * 4 };
  drawFish(ctx, fake, { scale: 1.15 });
  text(ctx, e.name, x + pw / 2, y + 196, 36, '#fff', 'center', 900);
  text(ctx, `${e.rarity} · ${e.kg.toFixed(1)} kg`, x + pw / 2, y + 234, 26, RARITY_COLORS[e.rarity], 'center', 800);
  coin(ctx, x + pw / 2 - 52, y + 270, 15);
  text(ctx, `+${e.coins} coins   ·   Caught: ${w.caught}`, x + pw / 2 + 16, y + 270, 27, '#ffd94a', 'center', 900);
}

function drawShop(ctx, w) {
  if (w.panel !== 'shop') return;
  const x = 300, y = 122, pw = 760, ph = 556;
  panel(ctx, x, y, pw, ph, 'rgba(10,34,56,0.95)');
  text(ctx, 'HARBOR SHOP', x + 40, y + 52, 42, '#ffd98a', 'left', 900);
  coin(ctx, x + pw - 218, y + 52, 17);
  text(ctx, `${w.coins} coins`, x + pw - 188, y + 52, 32, '#ffd94a', 'left', 900);
  text(ctx, `Day value so far: ${w.dayValue}¢ from ${w.caught} fish`, x + 40, y + 96, 24, '#a8e6b0', 'left', 800);
  SHOP.forEach((item, i) => {
    const ry = y + 128 + i * 98, level = w.upgrades[item.id];
    const maxed = level >= item.prices.length;
    const price = maxed ? null : item.prices[level];
    rr(ctx, x + 32, ry, pw - 64, 84, 14);
    ctx.fillStyle = 'rgba(255,255,255,0.09)'; ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.25)'; ctx.lineWidth = 2; ctx.stroke();
    ctx.beginPath(); ctx.arc(x + 82, ry + 42, 30, 0, 6.29);
    ctx.fillStyle = ['#c98a4a', '#57a773', '#b8793f', '#e8a33c'][i]; ctx.fill();
    text(ctx, String(i + 1), x + 82, ry + 43, 30, '#fff', 'center', 900);
    text(ctx, item.name, x + 132, ry + 30, 29, '#fff', 'left', 900);
    text(ctx, item.desc, x + 132, ry + 60, 22, 'rgba(255,255,255,0.82)', 'left', 600);
    for (let lv = 0; lv < 3; lv++) {
      ctx.beginPath(); ctx.arc(x + 470 + lv * 34, ry + 42, 12, 0, 6.29);
      ctx.fillStyle = lv < level ? '#ffd94a' : 'rgba(255,255,255,0.22)'; ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.5)'; ctx.lineWidth = 2; ctx.stroke();
    }
    if (maxed) text(ctx, 'MAX', x + pw - 70, ry + 42, 28, '#a8e6b0', 'center', 900);
    else {
      const afford = w.coins >= price;
      rr(ctx, x + pw - 168, ry + 16, 128, 52, 12);
      ctx.fillStyle = afford ? '#3fae5a' : 'rgba(255,255,255,0.16)'; ctx.fill();
      text(ctx, `${price}¢ BUY`, x + pw - 104, ry + 43, 26, afford ? '#fff' : 'rgba(255,255,255,0.55)', 'center', 900);
    }
  });
  text(ctx, 'Press 1–4 or click a row · B / Esc closes', x + pw / 2, y + ph - 26, 22, 'rgba(255,255,255,0.8)', 'center', 700);
}

function drawLogPanel(ctx, w) {
  if (w.panel !== 'log') return;
  const x = 280, y = 118, pw = 780, ph = 512;
  panel(ctx, x, y, pw, ph, 'rgba(10,34,56,0.95)');
  text(ctx, 'CATCH LOG', x + 40, y + 52, 42, '#ffd98a', 'left', 900);
  text(ctx, `${w.caught} fish caught`, x + pw - 40, y + 52, 28, '#fff', 'right', 900);
  const rows = w.log.slice(-9);
  if (!rows.length) text(ctx, 'Nothing in the creel yet.', x + pw / 2, y + 180, 28, 'rgba(255,255,255,0.85)', 'center', 700);
  rows.forEach((e, i) => {
    const ry = y + 104 + i * 44;
    if (i % 2 === 0) { rr(ctx, x + 28, ry - 20, pw - 56, 40, 10); ctx.fillStyle = 'rgba(255,255,255,0.07)'; ctx.fill(); }
    text(ctx, `#${w.log.length - rows.length + i + 1}`, x + 52, ry, 22, 'rgba(255,255,255,0.7)', 'left', 800);
    ctx.beginPath(); ctx.arc(x + 118, ry, 11, 0, 6.29); ctx.fillStyle = e.color; ctx.fill();
    text(ctx, e.name, x + 142, ry, 26, '#fff', 'left', 900);
    text(ctx, e.rarity, x + 448, ry, 22, RARITY_COLORS[e.rarity], 'left', 800);
    text(ctx, `${e.kg.toFixed(1)} kg`, x + 660, ry, 24, 'rgba(255,255,255,0.9)', 'right', 700);
    text(ctx, `${e.coins}¢`, x + pw - 52, ry, 26, '#ffd94a', 'right', 900);
  });
  ctx.strokeStyle = 'rgba(255,255,255,0.4)'; ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.moveTo(x + 40, y + ph - 84); ctx.lineTo(x + pw - 40, y + ph - 84); ctx.stroke();
  const best = bestCatch(w);
  text(ctx, best ? `Best: ${best.name} ${best.kg.toFixed(1)}kg (${best.coins}¢)` : '', x + 40, y + ph - 48, 24, '#a8e6b0', 'left', 800);
  text(ctx, `DAY TOTAL ${w.dayValue}¢`, x + pw - 40, y + ph - 48, 32, '#ffd94a', 'right', 900);
}

function drawTitleAndSummary(ctx, w) {
  if (w.phase === 'title') {
    const x = 330, y = 150, pw = 720, ph = 452;
    panel(ctx, x, y, pw, ph, 'rgba(8,28,48,0.88)');
    text(ctx, 'MOONHOOK', x + pw / 2, y + 72, 76, '#ffd98a', 'center', 900);
    text(ctx, 'H A R B O R', x + pw / 2, y + 136, 44, '#7fd0e8', 'center', 900);
    fishGlyph(ctx, x + pw / 2, y + 188, 1.7, '#ffd98a');
    const lines = [
      'Aim with the mouse, HOLD SPACE to charge, release to cast.',
      'When the bobber dances — BITE! — strike fast to hook it.',
      'Reel by holding and easing off: keep tension in the GREEN.',
      'Sell your catch, buy bait, rods and lanterns, beat the dusk.',
    ];
    lines.forEach((line, i) => text(ctx, line, x + pw / 2, y + 246 + i * 40, 24, '#eaf6ff', 'center', 700));
    const pulse = 0.75 + Math.sin(w.time * 4) * 0.25;
    ctx.globalAlpha = pulse;
    text(ctx, '▶  ENTER or CLICK to start fishing', x + pw / 2, y + ph - 42, 30, '#ffe14a', 'center', 900);
    ctx.globalAlpha = 1;
  }
  if (w.phase === 'summary') {
    const x = 380, y = 148, pw = 680, ph = 470;
    panel(ctx, x, y, pw, ph, 'rgba(8,28,48,0.94)');
    text(ctx, 'DAY COMPLETE', x + pw / 2, y + 58, 50, '#ffd98a', 'center', 900);
    const species = new Set(w.log.map((e) => e.name)).size;
    const best = bestCatch(w);
    const rows = [
      ['Fish caught', `${w.caught}`],
      ['Day value', `${w.dayValue}¢`],
      ['Coins in pocket', `${w.coins}¢`],
      ['Species collected', `${species} of 8`],
      ['Best catch', best ? `${best.name} ${best.kg.toFixed(1)}kg · ${best.coins}¢` : '—'],
    ];
    rows.forEach(([k, v], i) => {
      const ry = y + 140 + i * 52;
      text(ctx, k, x + 70, ry, 27, 'rgba(255,255,255,0.85)', 'left', 700);
      text(ctx, v, x + pw - 70, ry, 29, '#fff', 'right', 900);
    });
    text(ctx, w.dayValue >= 400 ? 'A legendary day on the pier!' : w.dayValue >= 200 ? 'The harbour provides. Fine fishing!' : 'Tomorrow the tide turns your way.',
      x + pw / 2, y + ph - 86, 26, '#a8e6b0', 'center', 800);
    text(ctx, 'ENTER / R — fish a new day', x + pw / 2, y + ph - 40, 28, '#ffe14a', 'center', 900);
  }
  if (w.paused) {
    ctx.fillStyle = 'rgba(6,18,34,0.55)'; ctx.fillRect(0, 0, W, H);
    text(ctx, 'PAUSED', W / 2, H / 2 - 24, 64, '#fff', 'center', 900);
    text(ctx, 'P to resume · M sound on/off', W / 2, H / 2 + 34, 27, '#eaf6ff', 'center', 700);
  }
}

// Main entry: paint one whole frame from world state.
export function render(ctx, w) {
  const pal = palette(dayProgress(w));
  drawSkyAndHarbor(ctx, w, pal);
  drawWater(ctx, w, pal);
  // Underwater fish first (the hooked one is drawn again, leaping, on top).
  for (const f of w.fish) {
    if (f === w.hooked && w.phase === 'reel') continue;
    drawFish(ctx, f, { dim: f.species.depth > 0.6 && !w.upgrades.lantern && f.state === 'swim' });
    if (w.phase !== 'title') fishLabel(ctx, f, w.upgrades.lantern > 0);
  }
  const tip = drawPierAndFisher(ctx, w);
  drawLineAndBobber(ctx, w, tip);
  if (w.phase === 'reel' && w.hooked) {
    const f = w.hooked;
    const angle = f.leap > 0.25 ? 0.55 : -0.12;
    drawFish(ctx, f, { angle, scale: 1.12 });
    fishLabel(ctx, { ...f, y: Math.min(f.y, WY - 30) }, true);
    // Splash ring where it breaks the surface.
    ctx.beginPath(); ctx.ellipse(f.x, WY + 4, 66, 15, 0, 0, 6.29);
    ctx.strokeStyle = 'rgba(255,255,255,0.85)'; ctx.lineWidth = 4; ctx.stroke();
  }
  // Particles (splashes, catch sparkles).
  for (const p of w.particles) {
    ctx.globalAlpha = clamp(p.life, 0, 1);
    ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, 6.29); ctx.fillStyle = p.color; ctx.fill();
  }
  ctx.globalAlpha = 1;
  drawChargeAndTension(ctx, w);
  drawCatchCard(ctx, w);
  drawShop(ctx, w);
  drawLogPanel(ctx, w);
  drawTitleAndSummary(ctx, w);
  drawHud(ctx, w, pal);
  drawBottomBar(ctx, w);
}
