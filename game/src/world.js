// world.js — all game state and rules for Moonhook Harbor. No drawing and no
// DOM here: main.js feeds it input each frame, render.js reads the state.
// That split is what lets the same rules run headless in a Node logic test
// and lets shots.js stage screenshot scenes by setting real state.
//
// The loop: aim -> charge a cast -> bobber lands -> fish approach -> a bite
// opens a timing window -> hook it -> reel minigame (keep the tension
// needle in the green while the fish tires) -> catch card -> log + coins ->
// shop between casts -> day ends when the casts run out.

import { SPECIES, SHOP, VIEW } from './data.js';
import { makeRng } from './rng.js';

export const PHASES = ['title', 'aim', 'cast', 'wait', 'bite', 'reel', 'catch', 'summary'];

const ROD_TIP = { x: 336, y: 196 };
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const lerp = (a, b, t) => a + (b - a) * t;

export function createWorld(seed = 1) {
  const rng = makeRng(seed);
  const w = {
    seed, rng, time: 0, phase: 'title', panel: null, paused: false,
    // Day economy: coins are spendable, dayValue is what the log is worth.
    coins: 30, dayValue: 0, caught: 0, log: [],
    castsLeft: 12, castsTotal: 12, upgrades: { bait: 0, rod: 0, creel: 0, lantern: 0 },
    // Casting / bobber.
    aimX: 880, charge: 0, charging: false,
    bobber: { x: 880, y: VIEW.waterY, state: 'ready', vx: 0, vy: 0, ripples: [] },
    // Fish population and the one on the line.
    fish: [], hooked: null, biteTimer: 0, biteWindow: 0, waitTimer: 0,
    // Reel minigame.
    tension: 0.5, stamina: 1, strain: 0, slack: 0, reelDist: 1, fightPulse: 0,
    lastCatch: null, message: '', messageT: 0, events: [],
    particles: [], bubbles: [], gulls: [],
  };
  spawnFish(w, 7);
  for (let i = 0; i < 5; i++) w.gulls.push({ x: rng.range(200, 1400), y: rng.range(60, 170), s: rng.range(0.7, 1.3), ph: rng.range(0, 6) });
  return w;
}

export function dayProgress(w) {
  return clamp(1 - w.castsLeft / Math.max(1, w.castsTotal), 0, 1);
}

// Bait shifts the species lottery toward the rare end of the catalogue.
function rollSpecies(w) {
  const bait = w.upgrades.bait;
  const weights = SPECIES.map((s, i) => s.weight * (1 + bait * 0.55 * (i / (SPECIES.length - 1)) * 2));
  let total = weights.reduce((a, b) => a + b, 0);
  let roll = w.rng.next() * total;
  for (let i = 0; i < SPECIES.length; i++) { roll -= weights[i]; if (roll <= 0) return SPECIES[i]; }
  return SPECIES[0];
}

export function makeFish(w, species = rollSpecies(w)) {
  const kg = Math.round(w.rng.range(species.minKg, species.maxKg) * 10) / 10;
  return {
    species, kg, coins: Math.max(3, Math.round(kg * species.coinsPerKg)),
    x: w.rng.range(520, 1360), y: VIEW.waterY + 70 + species.depth * 300 + w.rng.range(-24, 24),
    dir: w.rng.chance(0.5) ? 1 : -1, speed: w.rng.range(14, 34),
    ph: w.rng.range(0, 6.28), interest: 0, state: 'swim', leap: 0,
  };
}

function spawnFish(w, n) { for (let i = 0; i < n; i++) w.fish.push(makeFish(w)); }

export function startDay(w) {
  const fresh = createWorld(w.seed + Math.floor(w.time) + w.caught);
  Object.assign(w, fresh, { phase: 'aim', message: 'Aim with mouse or ← →, hold SPACE to charge your cast!', messageT: 4 });
  w.events.push('start');
}

function say(w, text, secs = 3) { w.message = text; w.messageT = secs; }

// --- Casting ---------------------------------------------------------------
export function beginCharge(w) {
  if (w.phase !== 'aim' || w.panel) return;
  w.charging = true; w.charge = 0;
}

export function releaseCast(w) {
  if (!w.charging) return;
  w.charging = false;
  const power = 0.25 + w.charge * 0.75;
  const targetX = clamp(430 + power * 920 + (w.aimX - 880) * 0.35, 460, 1360);
  const b = w.bobber;
  b.state = 'flying'; b.x = ROD_TIP.x; b.y = ROD_TIP.y;
  const flight = 0.85;
  b.vx = (targetX - b.x) / flight;
  b.vy = (VIEW.waterY - b.y) / flight - 0.5 * 900 * flight;
  w.phase = 'cast'; w.charge = 0;
  w.events.push('cast');
}

// --- Bite and hook ---------------------------------------------------------
function startBite(w, fish) {
  w.phase = 'bite'; w.hooked = fish; fish.state = 'biting';
  w.biteWindow = 1.15; w.events.push('bite');
}

export function tryHook(w) {
  if (w.phase === 'bite' && w.hooked) {
    w.phase = 'reel';
    w.tension = 0.5; w.stamina = 1; w.strain = 0; w.slack = 0;
    w.reelDist = clamp((w.bobber.x - 380) / 900, 0.35, 1);
    w.hooked.state = 'hooked';
    say(w, `Hooked a ${w.hooked.species.name}! Hold to reel — keep tension in the GREEN!`, 3.5);
    w.events.push('hook');
    return true;
  }
  if (w.phase === 'wait') { // struck too early: the fish scatter
    say(w, 'Too early! You scared the fish off.', 2.2);
    w.fish.forEach((f) => { f.interest = 0; f.state = 'swim'; });
    w.waitTimer = Math.max(w.waitTimer, 2.5);
    w.events.push('miss');
  }
  return false;
}

// Green zone widens with the Willow Rod upgrade.
export function greenZone(w) {
  const half = 0.14 + w.upgrades.rod * 0.045;
  return { lo: 0.5 - half, hi: 0.5 + half };
}

function landCatch(w) {
  const f = w.hooked;
  const entry = { name: f.species.name, rarity: f.species.rarity, kg: f.kg, coins: f.coins, color: f.species.color };
  w.log.push(entry); w.caught += 1; w.coins += f.coins; w.dayValue += f.coins;
  w.lastCatch = entry; w.phase = 'catch'; w.hooked = null;
  w.fish = w.fish.filter((x) => x !== f);
  spawnFish(w, 1);
  burst(w, 420, VIEW.waterY - 30, f.species.color, 26);
  w.events.push('catch');
}

function loseFish(w, why) {
  if (w.hooked) { w.hooked.state = 'swim'; w.hooked.interest = 0; }
  w.hooked = null;
  say(w, why === 'snap' ? 'SNAP! The line broke — too much tension.' : 'It slipped the hook — too much slack!', 3);
  w.events.push(why);
  endCast(w);
}

export function endCast(w) {
  w.castsLeft -= 1;
  w.bobber.state = 'ready'; w.bobber.ripples = [];
  if (w.castsLeft <= 0) { w.phase = 'summary'; w.events.push('summary'); }
  else w.phase = 'aim';
}

export function continueAfterCatch(w) {
  if (w.phase !== 'catch') return;
  endCast(w);
  if (w.phase === 'aim') say(w, 'Cast again — or press B for the shop, L for your log.', 3);
}

// --- Shop ------------------------------------------------------------------
export function buy(w, index) {
  const item = SHOP[index];
  if (!item) return false;
  const level = w.upgrades[item.id];
  if (level >= item.prices.length) { say(w, `${item.name} is already max level.`); return false; }
  const price = item.prices[level];
  if (w.coins < price) { say(w, `Not enough coins — ${item.name} costs ${price}.`); w.events.push('deny'); return false; }
  w.coins -= price; w.upgrades[item.id] += 1;
  if (item.id === 'creel') { w.castsLeft += 4; w.castsTotal += 4; }
  say(w, `Bought ${item.name} Lv${level + 1}!`, 2.5);
  w.events.push('buy');
  return true;
}

export function bestCatch(w) {
  return w.log.reduce((best, e) => (!best || e.coins > best.coins ? e : best), null);
}

function burst(w, x, y, color, n) {
  for (let i = 0; i < n; i++) {
    w.particles.push({ x, y, vx: w.rng.range(-130, 130), vy: w.rng.range(-260, -40), life: w.rng.range(0.5, 1.1), color, r: w.rng.range(2, 5) });
  }
}

// --- Per-frame update --------------------------------------------------------
// input: { hold:boolean } — whether SPACE / mouse is currently held down.
export function update(w, dt, input = {}) {
  if (w.paused) return;
  w.time += dt;
  if (w.messageT > 0) w.messageT -= dt;

  // Ambient life always moves, even on the title screen.
  for (const g of w.gulls) { g.x += dt * 22 * g.s; g.ph += dt * 6; if (g.x > 1500) g.x = -60; }
  if (w.rng.chance(dt * 6)) w.bubbles.push({ x: w.rng.range(420, 1400), y: 760, r: w.rng.range(2, 6), vy: w.rng.range(24, 55) });
  w.bubbles = w.bubbles.filter((b) => (b.y -= b.vy * dt) > VIEW.waterY + 14);
  w.particles = w.particles.filter((p) => { p.life -= dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 620 * dt; return p.life > 0; });
  for (const r of w.bobber.ripples) { r.r += dt * 46; r.a -= dt * 0.55; }
  w.bobber.ripples = w.bobber.ripples.filter((r) => r.a > 0);

  // Free-swimming fish cruise and turn at the harbour edges.
  for (const f of w.fish) {
    f.ph += dt * 5;
    if (f.state === 'swim') {
      f.x += f.dir * f.speed * dt;
      f.y += Math.sin(f.ph * 0.7) * 7 * dt;
      if (f.x < 470) f.dir = 1;
      if (f.x > 1380) f.dir = -1;
    }
  }
  if (w.panel || w.phase === 'title' || w.phase === 'summary' || w.phase === 'catch') return;

  if (w.phase === 'aim' && w.charging) {
    w.charge = clamp(w.charge + dt * 0.85, 0, 1);
    if (w.charge >= 1) releaseCast(w); // full power lets go on its own
  }

  if (w.phase === 'cast') {
    const b = w.bobber;
    b.x += b.vx * dt; b.y += b.vy * dt; b.vy += 900 * dt;
    if (b.y >= VIEW.waterY && b.vy > 0) {
      b.y = VIEW.waterY; b.state = 'floating';
      b.ripples.push({ x: b.x, r: 8, a: 0.9 }, { x: b.x, r: 2, a: 0.7 });
      burst(w, b.x, VIEW.waterY - 4, '#cfeeff', 12);
      w.phase = 'wait'; w.waitTimer = w.rng.range(2.2, 4.5);
      w.events.push('splash');
    }
  }

  if (w.phase === 'wait') {
    const b = w.bobber;
    if (w.rng.chance(dt * 1.6)) b.ripples.push({ x: b.x, r: 4, a: 0.55 });
    // The nearest curious fish drifts up to inspect the bobber.
    let best = null, bestD = 1e9;
    for (const f of w.fish) {
      const d = Math.abs(f.x - b.x);
      if (d < bestD) { bestD = d; best = f; }
    }
    if (best) {
      best.state = 'approach';
      best.x = lerp(best.x, b.x + Math.sin(w.time * 2) * 26, dt * 0.9);
      best.y = lerp(best.y, VIEW.waterY + 58, dt * 0.9);
      best.dir = best.x < b.x ? 1 : -1;
      best.interest += dt;
    }
    w.waitTimer -= dt;
    if (w.waitTimer <= 0 && best) startBite(w, best);
    else if (w.waitTimer <= -6) { say(w, 'Nothing biting here — reel in and cast again.', 2.5); endCast(w); }
  }

  if (w.phase === 'bite') {
    w.biteWindow -= dt;
    w.bobber.y = VIEW.waterY + Math.sin(w.time * 26) * 7; // bobber dances
    if (w.rng.chance(dt * 9)) w.bobber.ripples.push({ x: w.bobber.x, r: 5, a: 0.8 });
    if (w.biteWindow <= 0) {
      say(w, 'It stole the bait and left!', 2.5);
      if (w.hooked) { w.hooked.state = 'swim'; w.hooked.interest = 0; }
      w.hooked = null; w.events.push('miss');
      endCast(w);
    }
  }

  if (w.phase === 'reel' && w.hooked) {
    const f = w.hooked;
    // The fish surges in pulses; holding reels in but spikes tension,
    // releasing lets tension fall while the fish takes line back.
    w.fightPulse = Math.max(0, Math.sin(w.time * 1.7 + f.ph)) * f.species.fight;
    const target = input.hold ? 0.88 + w.fightPulse * 0.2 : 0.14 + w.fightPulse * 0.12;
    w.tension = clamp(lerp(w.tension, target, dt * 4.0), 0, 1.08);
    const zone = greenZone(w);
    const inGreen = w.tension >= zone.lo && w.tension <= zone.hi;
    if (w.tension > 0.97) w.strain += dt; else w.strain = Math.max(0, w.strain - dt * 1.6);
    if (w.tension < 0.07) w.slack += dt; else w.slack = Math.max(0, w.slack - dt * 1.6);
    if (inGreen) {
      w.stamina -= dt * (0.145 / f.species.fight);
      w.reelDist -= dt * 0.055;
    } else if (input.hold) {
      w.reelDist -= dt * 0.02;
    } else {
      w.reelDist = clamp(w.reelDist + dt * 0.03, 0, 1.05);
    }
    // Fish position: dragged toward the pier, leaping when it surges.
    const fx = lerp(430, w.bobber.x, clamp(w.reelDist, 0, 1));
    f.leap = Math.max(0, Math.sin(w.time * 2.3 + f.ph)) ** 3;
    f.x = fx;
    f.y = VIEW.waterY + 46 - f.leap * 150 * clamp(w.stamina + 0.3, 0, 1);
    f.dir = -1;
    if (w.rng.chance(dt * 8)) burst(w, f.x, VIEW.waterY - 2, '#dff4ff', 4);
    if (w.strain > 0.85) loseFish(w, 'snap');
    else if (w.slack > 1.1) loseFish(w, 'slack');
    else if (w.stamina <= 0 || w.reelDist <= 0.02) landCatch(w);
  }
}

export { ROD_TIP, clamp, lerp };
