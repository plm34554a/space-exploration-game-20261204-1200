// STARFALL PROSPECT — tuning constants. One place for every number the
// rest of the game reads, so balancing never means hunting through files.
export const CONFIG = {
  canvasWidth: 1280,
  canvasHeight: 720,
  worldWidth: 4200,
  worldHeight: 3200,

  // Mission: survey every site before the clock runs out.
  missionSeconds: 360,
  siteCount: 9,
  stationCount: 2,
  asteroidCount: 26,

  // The ship.
  shipRadius: 14,
  thrustAccel: 260,
  rotateSpeed: 3.4,
  brakeAccel: 180,
  maxSpeed: 340,
  drag: 0.12,

  // Fuel: thrust is the only thing that burns it.
  fuelMax: 100,
  thrustBurnPerSecond: 4.5,
  refuelPerSecond: 30,

  // Hull: asteroid hits hurt; stations patch you up.
  hullMax: 100,
  asteroidDamage: 12,
  repairPerSecond: 10,

  // Scanning: hold position near a site and let the sweep run.
  scanRange: 150,
  scanSeconds: 3,
  scanHoldSpeed: 90,

  // Stations.
  dockRange: 110,
  dockSpeed: 60,

  // Scoring.
  timeBonusPerSecondLeft: 2,
};

// Credits paid per resource kind. Rarer finds pay more.
export const RESOURCE_VALUES = {
  'Helium-3': 120,
  'Titanium Ore': 90,
  'Water Ice': 60,
  'Xenocrystals': 180,
  'Ancient Artifact': 300,
  'Plasma Vents': 150,
  'Ferro-Cobalt': 110,
  'Bio-Lumens': 200,
  'Dark Matter Traces': 260,
};

export const RESOURCE_NAMES = Object.keys(RESOURCE_VALUES);
