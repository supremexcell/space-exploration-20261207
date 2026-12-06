// STARFALL PROSPECTOR — config.js
// Mission tuning, world constants, names and palettes. One clear job:
// every number the rest of the game balances on lives here.

export const WORLD_SEED = 20261207;
export const WORLD_SIZE = { x: 280, y: 180 }; // half-extents of the star map
export const CAMERA_SCALE = 26;               // world units visible: 1280/26 x 720/26
export const CANVAS_SIZE = { x: 1280, y: 720 };

export const SHIP = {
  radius: 0.9,
  thrustAccel: 16,        // world units per second squared
  rotateSpeed: 3.4,       // radians per second
  drag: 0.35,             // velocity retained per second (exponential)
  brakeAccel: 22,
  maxSpeed: [13, 16, 20], // per engine level 0..2
  fuelBurn: 0.9,          // fuel per second at full thrust
  fuelTank: 100,
  hullMax: 100,
  cargoBase: 60,
  cargoBonus: 40,         // per cargo level
};

export const SCANNER = {
  range: [14, 22, 32],    // scan range per scanner level
  surveyPayout: 15,       // credits for a first scan of a body
  chartBonus: 60,         // credits for charting a whole system
};

export const DRILL = {
  rate: [9, 14, 20],      // ore per second per drill level
  range: 4.5,              // mining range beyond a body's radius
};

export const ECONOMY = {
  fuelPrice: 2,           // credits per unit of fuel at Port Meridian
  orePrice: 6,            // credits per unit of ore sold
  winCredits: 10000,      // alternate win: bank 10,000 credits
};

export const UPGRADES = [
  { key: 'engine',  name: 'ENGINE',  desc: 'Thrust + top speed',   costs: [150, 320] },
  { key: 'scanner', name: 'SCANNER', desc: 'Scan range + reveal',  costs: [120, 280] },
  { key: 'cargo',   name: 'CARGO',   desc: '+40 ore capacity',     costs: [100, 240] },
  { key: 'drill',   name: 'DRILL',   desc: 'Mining rate up',       costs: [130, 300] },
];

// Star systems: hand-placed for a readable map. Each holds bodies generated
// from the world seed (see world.js). The Lost Colony derelict hides in
// Veil's End, the farthest system from home.
export const SYSTEMS = [
  { name: 'HARBOR',      pos: [-95, 10],  star: 'G-type', color: 0xffd27a, station: true },
  { name: 'EMBER REACH', pos: [-38, -52], star: 'K-type', color: 0xff7a4d },
  { name: 'VERDANT BELT', pos: [12, 48],  star: 'G-type', color: 0x9dff7a },
  { name: 'FROSTLINE',   pos: [62, -38],  star: 'A-type', color: 0x9ad8ff },
  { name: 'THE SHALLOWS', pos: [98, 42],  star: 'M-type', color: 0xff8a8a },
  { name: "VEIL'S END",  pos: [118, -58], star: 'B-type', color: 0xc9a6ff },
];

export const BODY_TYPES = {
  rocky:   { ore: 'Iron Ore',    value: 1.0, color: 0xb98a5a },
  ocean:   { ore: 'Water Ice',   value: 1.2, color: 0x4da6ff },
  lava:    { ore: 'Helium-3',    value: 1.8, color: 0xff5a2a },
  jungle:  { ore: 'Bio Samples', value: 1.5, color: 0x5fd35f },
  ice:     { ore: 'Xenocrystals', value: 2.0, color: 0xbfefff },
  derelict:{ ore: 'Alien Alloy', value: 2.5, color: 0xd8c9ff },
  anomaly: { ore: 'Dark Matter', value: 3.0, color: 0xff7ad9 },
};

export const PALETTE = {
  space: 0x050914,
  hudPanel: 'rgba(6,14,28,0.78)',
  hudEdge: 'rgba(110,180,255,0.45)',
  text: 0xdfeaff,
  dim: 0x8fa8c8,
  gold: 0xffd27a,
  fuel: 0x5fd35f,
  hull: 0x4da6ff,
  ore: 0xffb84d,
  warn: 0xff5a4d,
  log: 0x9fe8c9,
};

export const WIN_CONDITION = {
  systemsToChart: 6,
  colonyName: 'SS WAYFARER',
};
