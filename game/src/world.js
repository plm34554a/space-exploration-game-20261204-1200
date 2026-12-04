// STARFALL PROSPECT — the sector. One seeded pass builds the star map:
// survey sites (planets and anomalies worth reaching), refuel stations,
// drifting asteroids, background stars and nebulae. Nothing here touches
// the DOM or the game loop; it only returns plain data.
import { CONFIG, RESOURCE_NAMES } from './config.js';
import { makeRng } from './random.js';

const SITE_NAMES = [
  'Kepler’s Rest', 'Vermilion Deep', 'The Glass Reef', 'Hollow Ember',
  'Silent Choir', 'Amber Drift', 'The Pale Maw', 'Cinder Halo',
  'Last Lantern', 'The Blue Hour', 'Widow’s Veil', 'Echo Garden',
];

const SITE_PALETTES = [
  ['#c96f3a', '#8a4526', '#e8a06a'], // rust world
  ['#4f8fbf', '#2c5d84', '#8fc4e8'], // ocean world
  ['#7ec850', '#3f7a2e', '#b5e89a'], // jungle world
  ['#b8b0c8', '#6f6680', '#e2dcf0'], // pale moon
  ['#d8b13a', '#8a6d1e', '#f0d878'], // desert world
  ['#a05a9e', '#5f3460', '#d098d0'], // violet world
  ['#5ac8c0', '#2a7a74', '#9ae8e0'], // teal world
  ['#c05050', '#7a2828', '#e89090'], // crimson world
  ['#8a90a8', '#4a5068', '#c8ccd8'], // grey world
];

function farEnough(x, y, placed, minDist) {
  return placed.every((p) => {
    const dx = p.x - x;
    const dy = p.y - y;
    return dx * dx + dy * dy >= minDist * minDist;
  });
}

export function buildWorld(seed) {
  const rng = makeRng(seed);
  const margin = 320;
  const placed = [];

  // Survey sites: spread out so no two sit on top of each other.
  const names = rng.shuffled(SITE_NAMES);
  const resources = rng.shuffled(RESOURCE_NAMES);
  const palettes = rng.shuffled(SITE_PALETTES);
  const sites = [];
  for (let i = 0; i < CONFIG.siteCount; i++) {
    let x = 0;
    let y = 0;
    let tries = 0;
    do {
      x = rng.range(margin, CONFIG.worldWidth - margin);
      y = rng.range(margin, CONFIG.worldHeight - margin);
      tries++;
    } while (!farEnough(x, y, placed, 620) && tries < 200);
    placed.push({ x, y });
    sites.push({
      id: i,
      name: names[i],
      resource: resources[i % resources.length],
      x,
      y,
      radius: rng.range(34, 58),
      palette: palettes[i % palettes.length],
      surveyed: false,
      // A slow spin so each planet reads as a place, not a dot.
      spin: rng.range(0.05, 0.25),
      angle: rng.range(0, Math.PI * 2),
      craters: Array.from({ length: 5 }, () => ({
        a: rng.range(0, Math.PI * 2),
        d: rng.range(0.15, 0.7),
        r: rng.range(0.08, 0.22),
      })),
    });
  }

  // Refuel stations: one near the spawn, one out in the deep field.
  const stations = [];
  for (let i = 0; i < CONFIG.stationCount; i++) {
    let x = 0;
    let y = 0;
    let tries = 0;
    do {
      x = rng.range(margin, CONFIG.worldWidth - margin);
      y = rng.range(margin, CONFIG.worldHeight - margin);
      tries++;
    } while (!farEnough(x, y, placed, 500) && tries < 200);
    placed.push({ x, y });
    stations.push({
      id: i,
      name: i === 0 ? 'Waystation Kestrel' : 'Waystation Halcyon',
      x,
      y,
      radius: 46,
      spin: rng.range(0.2, 0.5),
      angle: rng.range(0, Math.PI * 2),
    });
  }

  // Asteroids: drifting hazards, denser away from the spawn corner.
  const asteroids = [];
  for (let i = 0; i < CONFIG.asteroidCount; i++) {
    asteroids.push({
      x: rng.range(200, CONFIG.worldWidth - 200),
      y: rng.range(200, CONFIG.worldHeight - 200),
      radius: rng.range(12, 30),
      vx: rng.range(-14, 14),
      vy: rng.range(-14, 14),
      spin: rng.range(-0.6, 0.6),
      angle: rng.range(0, Math.PI * 2),
      shade: rng.range(0.35, 0.6),
    });
  }

  // Background stars and nebulae, fixed to the world so the camera moves
  // through them instead of them sliding with the screen.
  const stars = [];
  for (let i = 0; i < 800; i++) {
    stars.push({
      x: rng.range(0, CONFIG.worldWidth),
      y: rng.range(0, CONFIG.worldHeight),
      r: rng.range(0.6, 2.1),
      twinkle: rng.range(0, Math.PI * 2),
      warm: rng.range(0, 1) < 0.25,
    });
  }
  const nebulae = [];
  for (let i = 0; i < 7; i++) {
    nebulae.push({
      x: rng.range(300, CONFIG.worldWidth - 300),
      y: rng.range(300, CONFIG.worldHeight - 300),
      radius: rng.range(260, 520),
      hue: rng.pick([265, 200, 20, 330, 150]),
    });
  }

  return { sites, stations, asteroids, stars, nebulae, seed };
}

// Where a fresh run starts: near the first station, facing open space —
// far enough that the station sits clear of the title text on screen.
export function spawnPoint(world) {
  const s = world.stations[0];
  return { x: s.x + 420, y: s.y + 300, angle: -Math.PI / 4 };
}
