// data.js — the static catalogue of Moonhook Harbor: fish species, shop
// upgrades and the day's light phases. Pure data, no behaviour; world.js
// rolls catches from it and render.js draws each species in its own colours.

// Logical canvas size. The page scales this to fit the window, so all game
// coordinates are written against 1440x800.
export const VIEW = { w: 1440, h: 800, waterY: 368 };

// Eight original harbour species. `depth` is where they cruise (0 = just
// under the surface, 1 = near the bottom); deep species only show their
// labels once the lantern is bought. `fight` scales the reel minigame.
export const SPECIES = [
  { id: 'sprat',   name: 'Harbor Sprat',   rarity: 'Common',    color: '#b8c9d4', fin: '#7e97a6', minKg: 0.2, maxKg: 0.9,  coinsPerKg: 9,  depth: 0.15, size: 0.75, fight: 0.6, weight: 30 },
  { id: 'perch',   name: 'Sunscale Perch', rarity: 'Common',    color: '#f2b04a', fin: '#c97e22', minKg: 0.4, maxKg: 1.6,  coinsPerKg: 12, depth: 0.3,  size: 0.95, fight: 0.8, weight: 24 },
  { id: 'mullet',  name: 'Copper Mullet',  rarity: 'Uncommon',  color: '#d97b4f', fin: '#9e4f2a', minKg: 0.8, maxKg: 2.6,  coinsPerKg: 15, depth: 0.42, size: 1.1,  fight: 1.0, weight: 17 },
  { id: 'bream',   name: 'Lantern Bream',  rarity: 'Uncommon',  color: '#e8d27a', fin: '#b89a34', minKg: 0.7, maxKg: 2.4,  coinsPerKg: 18, depth: 0.55, size: 1.05, fight: 1.05, weight: 13 },
  { id: 'eel',     name: 'Moonlit Eel',    rarity: 'Rare',      color: '#8fd0c2', fin: '#4d8f80', minKg: 1.0, maxKg: 3.4,  coinsPerKg: 26, depth: 0.72, size: 1.35, fight: 1.3, weight: 8 },
  { id: 'tuna',    name: 'Breakwater Tuna', rarity: 'Rare',     color: '#4a7fb5', fin: '#2c5480', minKg: 2.2, maxKg: 6.5,  coinsPerKg: 24, depth: 0.5,  size: 1.5,  fight: 1.45, weight: 6 },
  { id: 'koi',     name: 'Ember Koi',      rarity: 'Epic',      color: '#e85d4a', fin: '#ffd9a0', minKg: 1.4, maxKg: 4.2,  coinsPerKg: 44, depth: 0.62, size: 1.25, fight: 1.35, weight: 3.2 },
  { id: 'king',    name: 'Tide King',      rarity: 'Legendary', color: '#b18fe8', fin: '#ffd700', minKg: 4.0, maxKg: 11.0, coinsPerKg: 52, depth: 0.82, size: 1.9,  fight: 1.8, weight: 1.4 },
];

export const RARITY_COLORS = {
  Common: '#cfd8dc', Uncommon: '#7fd08a', Rare: '#5db9e8', Epic: '#e88fd0', Legendary: '#ffd700',
};

// The harbour shop. Each upgrade has three levels; prices rise per level.
// Effects are applied in world.js (baitWeight, greenZone, casts, lantern).
export const SHOP = [
  { id: 'bait',    icon: '🪱', name: 'Gilded Bait',   desc: 'Rarer fish notice your bobber',      prices: [40, 90, 180] },
  { id: 'rod',     icon: '🎣', name: 'Willow Rod',    desc: 'Wider green tension zone',           prices: [50, 110, 220] },
  { id: 'creel',   icon: '🧺', name: 'Bigger Creel',  desc: '+4 casts before the day ends',       prices: [45, 100, 200] },
  { id: 'lantern', icon: '🏮', name: 'Harbor Lantern', desc: 'Reveal deep fish + their labels',   prices: [60, 130, 260] },
];

// Sky/water palettes the day lerps through: dawn -> noon -> dusk.
export const DAY_PHASES = [
  { name: 'Dawn', skyTop: '#2e4a7a', skyMid: '#e8906a', skyLow: '#ffd9a0', waterTop: '#2a7a9e', waterDeep: '#123a5e', sun: '#ffb347' },
  { name: 'Noon', skyTop: '#3a9ad9', skyMid: '#8fd0f0', skyLow: '#e8f6ff', waterTop: '#2a9ec4', waterDeep: '#155a82', sun: '#fff3b0' },
  { name: 'Dusk', skyTop: '#33255e', skyMid: '#c65d7a', skyLow: '#ffb37a', waterTop: '#2a5a8e', waterDeep: '#101f42', sun: '#ff8c5a' },
];
