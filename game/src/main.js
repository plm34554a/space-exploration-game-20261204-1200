// STARFALL PROSPECT — the loop and the rules. Owns the game state, the
// physics (thrust, drift, drag), scanning, docking, collisions, the
// mission clock and the phase machine (title → playing → paused / over /
// complete). Rendering lives in render.js; this file only decides.
import { CONFIG, RESOURCE_VALUES } from './config.js';
import { buildWorld, spawnPoint } from './world.js';
import { createInput } from './input.js';
import { createAudio } from './audio.js';
import { drawGame } from './render.js';
import { applyShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
canvas.width = CONFIG.canvasWidth;
canvas.height = CONFIG.canvasHeight;

const input = createInput(canvas);
const audio = createAudio();

function newShip(world) {
  const spawn = spawnPoint(world);
  return {
    x: spawn.x, y: spawn.y, angle: spawn.angle,
    vx: 0, vy: 0,
    fuel: CONFIG.fuelMax,
    hull: CONFIG.hullMax,
  };
}

function newGame(seed) {
  const world = buildWorld(seed);
  return {
    seed,
    world,
    ship: newShip(world),
    camera: { x: 0, y: 0 },
    phase: 'title',
    timeLeft: CONFIG.missionSeconds,
    credits: 0,
    surveyedCount: 0,
    log: [],
    waypoint: null,
    scan: null,
    thrusting: false,
    endReason: null,
    hint: 'Fly to a glowing planet — click it to mark a waypoint, press E close in to scan.',
    time: 0,
    docked: false,
    scanTickAt: 0,
  };
}

let game = newGame(20261204);

function logFind(text) {
  game.log.push({ kind: 'find', text });
  if (game.log.length > 40) game.log.shift();
}
function logNote(text) {
  game.log.push({ kind: 'note', text });
  if (game.log.length > 40) game.log.shift();
}

function nearestSite(x, y) {
  let best = null;
  let bestD = Infinity;
  for (const site of game.world.sites) {
    const dx = site.x - x;
    const dy = site.y - y;
    const d = Math.hypot(dx, dy);
    if (d < bestD) { bestD = d; best = site; }
  }
  return { site: best, dist: bestD };
}

function nearestStation(x, y) {
  let best = null;
  let bestD = Infinity;
  for (const st of game.world.stations) {
    const dx = st.x - x;
    const dy = st.y - y;
    const d = Math.hypot(dx, dy);
    if (d < bestD) { bestD = d; best = st; }
  }
  return { station: best, dist: bestD };
}

function tryStartScan() {
  if (game.scan) return;
  const { site, dist } = nearestSite(game.ship.x, game.ship.y);
  if (!site || site.surveyed) return;
  if (dist > site.radius + CONFIG.scanRange) {
    game.hint = `Too far from ${site.name} — close to within scan range (the gold ring).`;
    return;
  }
  game.scan = { site, progress: 0, seconds: CONFIG.scanSeconds };
  game.hint = `Scanning ${site.name}… hold position, keep speed low.`;
}

function completeScan() {
  const site = game.scan.site;
  site.surveyed = true;
  game.surveyedCount++;
  const value = RESOURCE_VALUES[site.resource] ?? 80;
  game.credits += value;
  logFind(`◆ ${site.name}: ${site.resource} +${value} CR`);
  audio.discovery();
  game.scan = null;
  game.hint = `${site.name} surveyed — ${site.resource} logged. ${CONFIG.siteCount - game.surveyedCount} site(s) left.`;
  if (game.surveyedCount >= CONFIG.siteCount) {
    game.phase = 'complete';
    audio.fanfare();
  }
}

function endGame(reason) {
  game.phase = 'over';
  game.endReason = reason;
  game.scan = null;
  audio.fail();
}

function update(dt) {
  game.time += dt;
  const ship = game.ship;

  // Spin the world slowly even on the title screen.
  for (const site of game.world.sites) site.angle += site.spin * dt * 0.1;
  for (const st of game.world.stations) st.angle += st.spin * dt * 0.1;
  for (const a of game.world.asteroids) {
    a.angle += a.spin * dt;
    a.x += a.vx * dt;
    a.y += a.vy * dt;
    if (a.x < 100 || a.x > CONFIG.worldWidth - 100) a.vx *= -1;
    if (a.y < 100 || a.y > CONFIG.worldHeight - 100) a.vy *= -1;
  }

  if (game.phase !== 'playing') return;

  // The mission clock only runs while playing.
  game.timeLeft -= dt;
  if (game.timeLeft <= 0) {
    game.timeLeft = 0;
    endGame('time');
    return;
  }

  // Steering.
  if (input.isDown('left')) ship.angle -= CONFIG.rotateSpeed * dt;
  if (input.isDown('right')) ship.angle += CONFIG.rotateSpeed * dt;

  // Thrust: burns fuel, pushes the ship along its nose.
  game.thrusting = false;
  if (input.isDown('thrust') && ship.fuel > 0) {
    ship.vx += Math.cos(ship.angle) * CONFIG.thrustAccel * dt;
    ship.vy += Math.sin(ship.angle) * CONFIG.thrustAccel * dt;
    ship.fuel = Math.max(0, ship.fuel - CONFIG.thrustBurnPerSecond * dt);
    game.thrusting = true;
  }
  if (input.isDown('brake')) {
    const speed = Math.hypot(ship.vx, ship.vy);
    if (speed > 1) {
      const cut = Math.min(speed, CONFIG.brakeAccel * dt);
      ship.vx -= (ship.vx / speed) * cut;
      ship.vy -= (ship.vy / speed) * cut;
    }
  }

  // Drag and speed cap, then drift.
  const dragF = Math.max(0, 1 - CONFIG.drag * dt);
  ship.vx *= dragF;
  ship.vy *= dragF;
  const speed = Math.hypot(ship.vx, ship.vy);
  if (speed > CONFIG.maxSpeed) {
    ship.vx = (ship.vx / speed) * CONFIG.maxSpeed;
    ship.vy = (ship.vy / speed) * CONFIG.maxSpeed;
  }
  ship.x += ship.vx * dt;
  ship.y += ship.vy * dt;
  ship.x = Math.max(40, Math.min(CONFIG.worldWidth - 40, ship.x));
  ship.y = Math.max(40, Math.min(CONFIG.worldHeight - 40, ship.y));

  // Mouse: a click sets (or clears, if it lands on the ship) a waypoint.
  const click = input.consumeClick();
  if (click) {
    const wx = click.x + game.camera.x;
    const wy = click.y + game.camera.y;
    const { site, dist } = nearestSite(wx, wy);
    if (site && dist < site.radius + 40) {
      game.waypoint = { x: site.x, y: site.y, label: site.name };
      game.hint = `Waypoint set: ${site.name}. Steer toward the cyan marker.`;
    } else {
      game.waypoint = { x: wx, y: wy, label: 'WAYPOINT' };
      game.hint = 'Waypoint set. The marker shows where you clicked.';
    }
  }
  // Reaching a waypoint clears it.
  if (game.waypoint) {
    const dx = game.waypoint.x - ship.x;
    const dy = game.waypoint.y - ship.y;
    if (Math.hypot(dx, dy) < 50) {
      game.waypoint = null;
      game.hint = 'Waypoint reached.';
    }
  }

  // Scan request (E / Space / click on a site).
  if (input.consumeScan()) tryStartScan();

  // A running scan needs the ship slow and in range.
  if (game.scan) {
    const s = game.scan;
    const d = Math.hypot(s.site.x - ship.x, s.site.y - ship.y);
    const sp = Math.hypot(ship.vx, ship.vy);
    if (d > s.site.radius + CONFIG.scanRange + 20 || sp > CONFIG.scanHoldSpeed * 2.2) {
      game.scan = null;
      game.hint = 'Scan broken — hold still and stay in range.';
    } else {
      s.progress += dt;
      if (game.time - game.scanTickAt > 0.5) {
        game.scanTickAt = game.time;
        audio.scanTick();
      }
      if (s.progress >= s.seconds) completeScan();
    }
  }

  // Docking: slow near a station refuels and repairs.
  const { station, dist } = nearestStation(ship.x, ship.y);
  const spd = Math.hypot(ship.vx, ship.vy);
  if (station && dist < station.radius + CONFIG.dockRange && spd < CONFIG.dockSpeed + 40) {
    if (!game.docked) {
      game.docked = true;
      audio.dock();
      logNote(`Docked at ${station.name} — refuelling.`);
    }
    ship.fuel = Math.min(CONFIG.fuelMax, ship.fuel + CONFIG.refuelPerSecond * dt);
    ship.hull = Math.min(CONFIG.hullMax, ship.hull + CONFIG.repairPerSecond * dt);
    game.hint = `Docked at ${station.name} — fuel and hull restoring.`;
  } else {
    game.docked = false;
  }

  // Asteroid hits: damage, bounce, brief invulnerability is not needed —
  // the bounce itself separates the ship from the rock.
  for (const a of game.world.asteroids) {
    const dx = ship.x - a.x;
    const dy = ship.y - a.y;
    const d = Math.hypot(dx, dy);
    if (d < a.radius + CONFIG.shipRadius && d > 0.01) {
      ship.hull -= CONFIG.asteroidDamage;
      audio.thud();
      const nx = dx / d;
      const ny = dy / d;
      ship.vx = nx * 220;
      ship.vy = ny * 220;
      ship.x = a.x + nx * (a.radius + CONFIG.shipRadius + 2);
      ship.y = a.y + ny * (a.radius + CONFIG.shipRadius + 2);
      logNote(`Hull hit! −${CONFIG.asteroidDamage} — ${Math.round(ship.hull)} hull left.`);
      game.hint = 'Asteroid strike! Dock at a waystation to repair.';
      if (ship.hull <= 0) {
        ship.hull = 0;
        endGame('hull');
        return;
      }
    }
  }

  // Out of fuel with no way to move is only fatal if truly stranded:
  // the ship still drifts, so fuel-out ends the run only when the player
  // cannot reach a station — handled by the timer instead. Keep flying.
  if (ship.fuel <= 0 && !game.docked) {
    game.hint = 'FUEL EMPTY — drift to a waystation or the run ends with the clock.';
  }
}

function updateCamera(screenX, screenY) {
  const ship = game.ship;
  const targetX = ship.x - screenX;
  const targetY = ship.y - screenY;
  game.camera.x += (targetX - game.camera.x) * 0.12;
  game.camera.y += (targetY - game.camera.y) * 0.12;
  game.camera.x = Math.max(0, Math.min(CONFIG.worldWidth - CONFIG.canvasWidth, game.camera.x));
  game.camera.y = Math.max(0, Math.min(CONFIG.worldHeight - CONFIG.canvasHeight, game.camera.y));
}

function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.05, (now - (frame.last ?? now)) / 1000 || 0.016);
  frame.last = now;

  // Global keys, whatever the phase.
  if (input.isDown('mute')) {
    input.keys.delete('mute');
    audio.toggleMute();
  }
  if (input.isDown('restart')) {
    input.keys.delete('restart');
    const seed = game.seed;
    game = newGame(seed);
    game.phase = 'playing';
  }

  if (game.phase === 'title') {
    if (input.consumeConfirm() || input.consumeClick() || input.consumeScan()) {
      audio.unlock();
      game.phase = 'playing';
      game.hint = 'Survey all 9 sites before the clock runs out.';
    }
    update(0);
    // Title framing: the ship centred, the station up in the corner.
    updateCamera(CONFIG.canvasWidth / 2, CONFIG.canvasHeight / 2);
  } else if (game.phase === 'paused') {
    if (input.isDown('pause')) {
      input.keys.delete('pause');
      game.phase = 'playing';
    }
  } else if (game.phase === 'playing') {
    if (input.isDown('pause')) {
      input.keys.delete('pause');
      game.phase = 'paused';
    } else {
      update(dt);
      updateCamera(CONFIG.canvasWidth / 2, CONFIG.canvasHeight / 2);
    }
  }
  // 'over' and 'complete' freeze the world behind the panel.

  drawGame(ctx, game, game.time);
}

// Deterministic screenshot states (?shot=start|play|discovery|end&seed=N)
// are applied once before the first frame.
const params = new URLSearchParams(window.location.search);
if (params.has('shot')) {
  const seed = Number(params.get('seed') ?? '1') || 1;
  game = newGame(seed);
  applyShot(game, params.get('shot'), { completeScan, logFind, logNote });
}

requestAnimationFrame(frame);

// Exposed for the screenshot harness and for quick debugging.
window.__starfall = {
  get game() { return game; },
  restart(seed) {
    game = newGame(seed ?? game.seed);
    game.phase = 'playing';
  },
};
