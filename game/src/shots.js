// shots.js — deterministic screenshot scenes for the entry's four images.
// Each scene stages REAL world state (a real log, real coins, a real hooked
// fish mid-reel) and then lets the normal renderer paint one frame, so the
// screenshots are honest renders of the game itself: ?shot=cover|play|log|shop
// No scene invents UI the player would not see in play.

import { SPECIES, VIEW } from './data.js';
import { makeFish } from './world.js';

const byId = (id) => SPECIES.find((s) => s.id === id);

// A believable morning's log: seven fish, values from the real price table.
const MORNING_LOG = [
  ['perch', 1.4], ['sprat', 0.7], ['mullet', 2.1], ['bream', 1.8],
  ['perch', 1.1], ['eel', 2.6], ['tuna', 4.8],
];

function stockLog(w, count) {
  w.log = MORNING_LOG.slice(0, count).map(([id, kg]) => {
    const s = byId(id);
    return { name: s.name, rarity: s.rarity, kg, coins: Math.round(kg * s.coinsPerKg), color: s.color };
  });
  w.caught = w.log.length;
  w.dayValue = w.log.reduce((sum, e) => sum + e.coins, 0);
}

function placeFish(w, specs) {
  w.fish = specs.map(([id, x, y, dir, kg]) => {
    const f = makeFish(w, byId(id));
    f.x = x; f.y = y; f.dir = dir; f.ph = x * 0.01;
    if (kg) { f.kg = kg; f.coins = Math.round(kg * f.species.coinsPerKg); }
    return f;
  });
  return w.fish;
}

function baseScene(w) {
  w.time = 42; w.message = ''; w.messageT = 0; w.paused = false; w.panel = null;
  w.upgrades = { bait: 1, rod: 1, creel: 0, lantern: 1 };
  w.bubbles = Array.from({ length: 16 }, (_, i) => ({
    x: 480 + (i * 61) % 920, y: 470 + (i * 47) % 280, r: 3 + (i % 4), vy: 30,
  }));
  w.gulls = [
    { x: 560, y: 120, s: 1.1, ph: 1 }, { x: 760, y: 88, s: 0.85, ph: 3 },
    { x: 980, y: 140, s: 1.25, ph: 5 },
  ];
}

// Cover: the money frame — a Tide King leaping on a taut line, tension
// needle in the green, HUD showing 7 caught and the day's value, mini log.
function coverScene(w) {
  baseScene(w);
  stockLog(w, 7);
  w.coins = 186; w.castsLeft = 5; w.castsTotal = 12;
  const fish = placeFish(w, [
    ['perch', 600, 512, 1, 1.2], ['bream', 1245, 648, -1, 1.9],
    ['mullet', 1280, 492, -1, 2.2],
  ]);
  const king = makeFish(w, byId('king'));
  king.x = 905; king.y = VIEW.waterY - 118; king.dir = -1; king.ph = 2.2;
  king.kg = 7.8; king.coins = Math.round(7.8 * king.species.coinsPerKg);
  king.state = 'hooked'; king.leap = 0.9;
  w.fish = [...fish, king];
  w.hooked = king;
  w.phase = 'reel';
  w.tension = 0.54; w.stamina = 0.38; w.reelDist = 0.62;
  w.bobber = { x: 1040, y: VIEW.waterY, state: 'floating', vx: 0, vy: 0, ripples: [{ x: 905, r: 58, a: 0.8 }, { x: 905, r: 96, a: 0.5 }] };
  w.particles = Array.from({ length: 30 }, (_, i) => ({
    x: 820 + (i * 37) % 190, y: VIEW.waterY - 10 - (i * 53) % 130,
    vx: 0, vy: 0, life: 0.9, color: '#eaf7ff', r: 2.5 + (i % 3),
  }));
}

// Play: bobber down, labelled species circling it, the BITE prompt firing.
function playScene(w) {
  baseScene(w);
  stockLog(w, 3);
  w.coins = 74; w.castsLeft = 9; w.castsTotal = 12;
  const fish = placeFish(w, [
    ['perch', 700, VIEW.waterY + 72, 1, 1.3],
    ['mullet', 660, 560, 1, 2.0],
    ['bream', 1120, 590, -1, 1.7],
    ['koi', 1240, 690, -1, 3.1],
    ['sprat', 520, 480, 1, 0.6],
  ]);
  fish[0].state = 'biting';
  w.hooked = fish[0];
  w.phase = 'bite'; w.biteWindow = 0.9;
  w.bobber = { x: 920, y: VIEW.waterY + 5, state: 'floating', vx: 0, vy: 0,
    ripples: [{ x: 920, r: 34, a: 0.9 }, { x: 920, r: 66, a: 0.6 }, { x: 920, r: 104, a: 0.4 }] };
}

// Log: the journal open over the water, line still out, day total in gold.
function logScene(w) {
  baseScene(w);
  stockLog(w, 7);
  w.coins = 186; w.castsLeft = 5; w.castsTotal = 12;
  placeFish(w, [
    ['tuna', 1210, 560, -1, 4.4], ['perch', 620, 700, 1, 1.0], ['eel', 1240, 700, -1, 2.8],
  ]);
  w.phase = 'wait'; w.panel = 'log';
  w.bobber = { x: 1190, y: VIEW.waterY, state: 'floating', vx: 0, vy: 0, ripples: [{ x: 1190, r: 42, a: 0.7 }] };
}

// Shop: four upgrades with prices and owned levels, harbour behind.
function shopScene(w) {
  baseScene(w);
  stockLog(w, 7);
  w.coins = 186; w.castsLeft = 5; w.castsTotal = 12;
  w.upgrades = { bait: 2, rod: 1, creel: 1, lantern: 1 };
  placeFish(w, [
    ['koi', 1220, 580, -1, 2.9], ['mullet', 600, 690, 1, 1.8], ['bream', 1250, 700, -1, 2.0],
  ]);
  w.phase = 'wait'; w.panel = 'shop';
  w.bobber = { x: 1190, y: VIEW.waterY, state: 'floating', vx: 0, vy: 0, ripples: [{ x: 1190, r: 42, a: 0.7 }] };
}

export function stageShot(w, name) {
  const scenes = { cover: coverScene, play: playScene, log: logScene, shop: shopScene };
  if (!scenes[name]) return false;
  scenes[name](w);
  return true;
}
