// STARFALL PROSPECT — deterministic screenshot states. ?shot= picks one
// fixed, reproducible moment of the game so the screenshots the entry
// ships are real renders of this code, not staged pictures:
//   start     — the title screen over the star map
//   play      — mid-flight, a scan running on a planet
//   discovery — the log full of finds, most sites surveyed
//   end       — the mission-complete panel
// &seed=N rebuilds the same sector every time.
import { CONFIG, RESOURCE_VALUES } from './config.js';

function placeNearSite(game, siteIndex, distance) {
  const site = game.world.sites[siteIndex % game.world.sites.length];
  const ship = game.ship;
  ship.x = site.x - distance;
  ship.y = site.y + distance * 0.45;
  ship.vx = 24;
  ship.vy = -12;
  const dx = site.x - ship.x;
  const dy = site.y - ship.y;
  ship.angle = Math.atan2(dy, dx);
  // Snap the camera so the first frame already frames the scene.
  game.camera.x = Math.max(0, Math.min(CONFIG.worldWidth - CONFIG.canvasWidth, ship.x - CONFIG.canvasWidth / 2));
  game.camera.y = Math.max(0, Math.min(CONFIG.worldHeight - CONFIG.canvasHeight, ship.y - CONFIG.canvasHeight / 2));
  return site;
}

function surveySite(game, site, helpers) {
  site.surveyed = true;
  game.surveyedCount++;
  const value = RESOURCE_VALUES[site.resource] ?? 80;
  game.credits += value;
  helpers.logFind(`◆ ${site.name}: ${site.resource} +${value} CR`);
}

function fillLogWithFinds(game, helpers, count) {
  const picks = game.world.sites.slice(0, count);
  for (const site of picks) surveySite(game, site, helpers);
}

export function applyShot(game, shot, helpers) {
  const ship = game.ship;
  if (shot === 'start') {
    game.phase = 'title';
    // Centre the ship; the spawn keeps the station up in the corner.
    game.camera.x = Math.max(0, Math.min(CONFIG.worldWidth - CONFIG.canvasWidth, ship.x - CONFIG.canvasWidth / 2));
    game.camera.y = Math.max(0, Math.min(CONFIG.worldHeight - CONFIG.canvasHeight, ship.y - CONFIG.canvasHeight / 2));
    return;
  }

  if (shot === 'play') {
    game.phase = 'playing';
    game.timeLeft = 214;
    ship.fuel = 62;
    ship.hull = 88;
    fillLogWithFinds(game, helpers, 2);
    const site = placeNearSite(game, 2, 120);
    game.scan = { site, progress: 0.9, seconds: CONFIG.scanSeconds };
    game.waypoint = { x: site.x, y: site.y, label: site.name };
    game.hint = `Scanning ${site.name}… hold position, keep speed low.`;
    return;
  }

  if (shot === 'discovery') {
    game.phase = 'playing';
    game.timeLeft = 148;
    ship.fuel = 41;
    ship.hull = 76;
    fillLogWithFinds(game, helpers, 7);
    const site = placeNearSite(game, 7, 110);
    game.scan = { site, progress: 0.9, seconds: CONFIG.scanSeconds };
    game.waypoint = { x: site.x, y: site.y, label: site.name };
    game.hint = `Scanning ${site.name}… hold position, keep speed low.`;
    return;
  }

  if (shot === 'end') {
    game.phase = 'complete';
    game.timeLeft = 87;
    ship.fuel = 18;
    ship.hull = 64;
    fillLogWithFinds(game, helpers, CONFIG.siteCount);
    placeNearSite(game, 8, 150);
    game.hint = 'Sector surveyed.';
    return;
  }

  // Unknown ?shot=: leave the title screen up.
  game.phase = 'title';
}
