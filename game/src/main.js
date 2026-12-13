// main.js — boot and glue for Moonhook Harbor. It owns the canvas, the
// frame loop, and the translation of raw input into world actions
// (press = charge / hook / confirm, depending on phase). Rules live in
// world.js, drawing in render.js, sound in audio.js.

import { VIEW } from './data.js';
import { createWorld, update, startDay, beginCharge, releaseCast, tryHook, continueAfterCatch, buy } from './world.js';
import { render } from './render.js';
import { createInput } from './input.js';
import { createAudio } from './audio.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
canvas.width = VIEW.w;
canvas.height = VIEW.h;

const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed')) || 20261213;
const world = createWorld(seed);
const audio = createAudio();
const shot = params.get('shot');
const staged = shot ? stageShot(world, shot) : false;

function press(x, y) {
  audio.unlock();
  if (world.panel === 'shop') {
    // Shop rows are laid out in render.js drawShop: x 300..1060, rows from y 256.
    const row = Math.floor((y - 256) / 98);
    if (x >= 332 && x <= 1028 && row >= 0 && row < 4) buy(world, row);
    return;
  }
  if (world.panel) { world.panel = null; return; }
  switch (world.phase) {
    case 'title': startDay(world); break;
    case 'summary': startDay(world); break;
    case 'aim': beginCharge(world); break;
    case 'wait': case 'bite': tryHook(world); break;
    case 'catch': continueAfterCatch(world); break;
    default: break; // cast / reel: holding is read from input.hold
  }
}

function release() {
  if (world.phase === 'aim' && world.charging) releaseCast(world);
}

function key(k) {
  audio.unlock();
  if (k === 'm') { world.message = audio.toggleMute() ? 'Sound off' : 'Sound on'; world.messageT = 1.6; return; }
  if (k === 'p') { world.paused = !world.paused; return; }
  if (world.paused) return;
  if (k === 'b') { world.panel = world.panel === 'shop' ? null : 'shop'; return; }
  if (k === 'l') { world.panel = world.panel === 'log' ? null : 'log'; return; }
  if (k === 'escape') { world.panel = null; return; }
  if (world.panel === 'shop' && ['1', '2', '3', '4'].includes(k)) { buy(world, Number(k) - 1); return; }
  if (k === 'enter') {
    if (world.phase === 'title' || world.phase === 'summary') startDay(world);
    else if (world.phase === 'catch') continueAfterCatch(world);
  }
  if (k === 'r' && world.phase === 'summary') startDay(world);
}

const input = createInput(canvas, VIEW, {
  onAim: (x) => { if (world.phase === 'aim') world.aimX = x; },
  onPress: press,
  onRelease: release,
  onKey: key,
});

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (!staged) {
    // Arrow keys nudge the aim marker.
    if (input.keys.has('arrowleft')) world.aimX -= 520 * dt;
    if (input.keys.has('arrowright')) world.aimX += 520 * dt;
    update(world, dt, { hold: input.hold });
    for (const event of world.events.splice(0)) audio.play(event);
  }
  render(ctx, world);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
