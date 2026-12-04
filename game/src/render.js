// STARFALL PROSPECT — rendering. Every pixel the player sees is drawn
// here with plain canvas calls: the starfield, planets, stations, the
// ship, the HUD, the discovery log and the minimap. No images, no fonts
// loaded from anywhere — just the canvas and the system font stack.
import { CONFIG } from './config.js';

const FONT = "'Segoe UI', system-ui, -apple-system, sans-serif";
const MONO = "'Cascadia Code', Consolas, monospace";

function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}

function fmtTime(seconds) {
  const s = Math.max(0, Math.ceil(seconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

function bar(ctx, x, y, w, h, frac, fill, label) {
  ctx.fillStyle = 'rgba(8, 14, 26, 0.72)';
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = fill;
  ctx.fillRect(x + 1, y + 1, Math.max(0, (w - 2) * clamp(frac, 0, 1)), h - 2);
  ctx.strokeStyle = 'rgba(160, 200, 255, 0.45)';
  ctx.lineWidth = 1;
  ctx.strokeRect(x + 0.5, y + 0.5, w, h);
  ctx.fillStyle = '#dfe9ff';
  ctx.font = `600 11px ${FONT}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, x + 6, y + h / 2 + 0.5);
}

export function drawBackground(ctx, world, cam, time) {
  // Deep space.
  const g = ctx.createLinearGradient(0, 0, 0, CONFIG.canvasHeight);
  g.addColorStop(0, '#05070f');
  g.addColorStop(0.6, '#0a1024');
  g.addColorStop(1, '#0d0a1e');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, CONFIG.canvasWidth, CONFIG.canvasHeight);

  // Nebulae, drawn in world space so they stay put as the camera moves.
  for (const n of world.nebulae) {
    const sx = n.x - cam.x;
    const sy = n.y - cam.y;
    if (sx < -n.radius || sx > CONFIG.canvasWidth + n.radius ||
        sy < -n.radius || sy > CONFIG.canvasHeight + n.radius) continue;
    const rg = ctx.createRadialGradient(sx, sy, 0, sx, sy, n.radius);
    rg.addColorStop(0, `hsla(${n.hue}, 65%, 32%, 0.26)`);
    rg.addColorStop(0.6, `hsla(${n.hue}, 65%, 26%, 0.08)`);
    rg.addColorStop(1, 'hsla(0, 0%, 0%, 0)');
    ctx.fillStyle = rg;
    ctx.beginPath();
    ctx.arc(sx, sy, n.radius, 0, Math.PI * 2);
    ctx.fill();
  }

  // Stars with a slow twinkle.
  for (const s of world.stars) {
    const sx = s.x - cam.x;
    const sy = s.y - cam.y;
    if (sx < -4 || sx > CONFIG.canvasWidth + 4 || sy < -4 || sy > CONFIG.canvasHeight + 4) continue;
    const a = 0.55 + 0.4 * Math.sin(time * 1.6 + s.twinkle);
    ctx.fillStyle = s.warm ? `rgba(255, 214, 160, ${a})` : `rgba(200, 220, 255, ${a})`;
    ctx.beginPath();
    ctx.arc(sx, sy, s.r, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawSite(ctx, site, cam, time, beingScanned) {
  const sx = site.x - cam.x;
  const sy = site.y - cam.y;
  const r = site.radius;
  if (sx < -r - 40 || sx > CONFIG.canvasWidth + r + 40 ||
      sy < -r - 40 || sy > CONFIG.canvasHeight + r + 40) return;

  // Halo for unsurveyed sites: a place worth reaching should glow.
  if (!site.surveyed) {
    const pulse = 0.10 + 0.05 * Math.sin(time * 2 + site.id);
    const hg = ctx.createRadialGradient(sx, sy, r * 0.7, sx, sy, r * 2.1);
    hg.addColorStop(0, `rgba(255, 210, 110, ${pulse})`);
    hg.addColorStop(1, 'rgba(255, 210, 110, 0)');
    ctx.fillStyle = hg;
    ctx.beginPath();
    ctx.arc(sx, sy, r * 2.1, 0, Math.PI * 2);
    ctx.fill();
  }

  // Planet body: base disc, terminator shadow, bands and craters.
  const body = ctx.createRadialGradient(sx - r * 0.35, sy - r * 0.4, r * 0.1, sx, sy, r);
  body.addColorStop(0, site.palette[2]);
  body.addColorStop(0.55, site.palette[0]);
  body.addColorStop(1, site.palette[1]);
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.arc(sx, sy, r, 0, Math.PI * 2);
  ctx.fill();

  ctx.save();
  ctx.beginPath();
  ctx.arc(sx, sy, r, 0, Math.PI * 2);
  ctx.clip();
  // Spin slowly: bands drift so the planet reads as a place.
  const drift = time * site.spin;
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.14)';
  ctx.lineWidth = 5;
  for (let i = -1; i <= 1; i++) {
    ctx.beginPath();
    ctx.arc(sx + Math.sin(drift) * 8, sy + i * r * 0.45, r * 1.15, Math.PI * 0.15, Math.PI * 0.85);
    ctx.stroke();
  }
  ctx.fillStyle = 'rgba(0, 0, 0, 0.20)';
  for (const c of site.craters) {
    const cx = sx + Math.cos(c.a + drift * 0.2) * c.d * r;
    const cy = sy + Math.sin(c.a + drift * 0.2) * c.d * r;
    ctx.beginPath();
    ctx.arc(cx, cy, c.r * r, 0, Math.PI * 2);
    ctx.fill();
  }
  // Night side.
  const shade = ctx.createLinearGradient(sx - r, sy - r, sx + r, sy + r);
  shade.addColorStop(0, 'rgba(0, 0, 20, 0)');
  shade.addColorStop(1, 'rgba(0, 0, 20, 0.42)');
  ctx.fillStyle = shade;
  ctx.fillRect(sx - r, sy - r, r * 2, r * 2);
  ctx.restore();

  ctx.strokeStyle = site.surveyed ? 'rgba(120, 220, 150, 0.85)' : 'rgba(255, 214, 120, 0.9)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(sx, sy, r + 4, 0, Math.PI * 2);
  ctx.stroke();

  // Name tag.
  ctx.fillStyle = site.surveyed ? '#9fe8b4' : '#ffe1a0';
  ctx.font = `600 12px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  ctx.fillText(site.surveyed ? `✓ ${site.name}` : site.name, sx, sy + r + 10);
  if (!site.surveyed && !beingScanned) {
    ctx.fillStyle = 'rgba(255, 225, 160, 0.75)';
    ctx.font = `11px ${FONT}`;
    ctx.fillText('unsurveyed — fly close, press E', sx, sy + r + 26);
  }
}

function drawStation(ctx, station, cam, time, showLabels) {
  const sx = station.x - cam.x;
  const sy = station.y - cam.y;
  const r = station.radius;
  if (sx < -r - 60 || sx > CONFIG.canvasWidth + r + 60 ||
      sy < -r - 60 || sy > CONFIG.canvasHeight + r + 60) return;

  ctx.strokeStyle = 'rgba(140, 220, 255, 0.8)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(sx, sy, r, 0, Math.PI * 2);
  ctx.stroke();
  // Rotating docking arms.
  ctx.save();
  ctx.translate(sx, sy);
  ctx.rotate(time * station.spin);
  ctx.strokeStyle = 'rgba(180, 230, 255, 0.9)';
  ctx.lineWidth = 4;
  for (let i = 0; i < 3; i++) {
    ctx.rotate((Math.PI * 2) / 3);
    ctx.beginPath();
    ctx.moveTo(r * 0.55, 0);
    ctx.lineTo(r, 0);
    ctx.stroke();
    ctx.fillStyle = '#ffd678';
    ctx.beginPath();
    ctx.arc(r, 0, 4, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
  ctx.fillStyle = '#bfe6ff';
  ctx.beginPath();
  ctx.arc(sx, sy, r * 0.45, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#12324a';
  ctx.font = `700 11px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('FUEL', sx, sy - 4);
  ctx.font = `700 9px ${FONT}`;
  ctx.fillText('REPAIR', sx, sy + 8);

  if (!showLabels) return;
  ctx.fillStyle = '#9fdcff';
  ctx.font = `600 12px ${FONT}`;
  ctx.textBaseline = 'top';
  ctx.fillText(station.name, sx, sy + r + 10);
  ctx.fillStyle = 'rgba(159, 220, 255, 0.75)';
  ctx.font = `11px ${FONT}`;
  ctx.fillText('dock slow to refuel + repair', sx, sy + r + 26);
}

function drawAsteroid(ctx, a, cam) {
  const sx = a.x - cam.x;
  const sy = a.y - cam.y;
  if (sx < -40 || sx > CONFIG.canvasWidth + 40 || sy < -40 || sy > CONFIG.canvasHeight + 40) return;
  ctx.save();
  ctx.translate(sx, sy);
  ctx.rotate(a.angle);
  ctx.fillStyle = `rgb(${Math.round(110 * a.shade + 60)}, ${Math.round(100 * a.shade + 55)}, ${Math.round(95 * a.shade + 55)})`;
  ctx.beginPath();
  const points = 8;
  for (let i = 0; i < points; i++) {
    const ang = (i / points) * Math.PI * 2;
    const rr = a.radius * (0.78 + 0.22 * Math.sin(i * 2.7 + a.radius));
    const px = Math.cos(ang) * rr;
    const py = Math.sin(ang) * rr;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.35)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.restore();
}

function drawShip(ctx, ship, cam, time, thrusting) {
  const sx = ship.x - cam.x;
  const sy = ship.y - cam.y;
  ctx.save();
  ctx.translate(sx, sy);
  ctx.rotate(ship.angle);
  if (thrusting) {
    const flick = 14 + Math.sin(time * 40) * 5 + Math.random() * 4;
    const flame = ctx.createLinearGradient(-14, 0, -14 - flick, 0);
    flame.addColorStop(0, 'rgba(255, 220, 120, 0.95)');
    flame.addColorStop(0.5, 'rgba(255, 140, 60, 0.8)');
    flame.addColorStop(1, 'rgba(255, 80, 30, 0)');
    ctx.fillStyle = flame;
    ctx.beginPath();
    ctx.moveTo(-13, -6);
    ctx.lineTo(-14 - flick, 0);
    ctx.lineTo(-13, 6);
    ctx.closePath();
    ctx.fill();
  }
  // Hull: a survey cutter silhouette — long nose, swept wings, tail fins.
  ctx.fillStyle = '#dfe8f5';
  ctx.strokeStyle = '#5a7aa8';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(20, 0);
  ctx.lineTo(-8, -11);
  ctx.lineTo(-14, -5);
  ctx.lineTo(-10, 0);
  ctx.lineTo(-14, 5);
  ctx.lineTo(-8, 11);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#2c4a6e';
  ctx.beginPath();
  ctx.arc(6, 0, 3.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#7fe3ff';
  ctx.beginPath();
  ctx.arc(6, 0, 2, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Soft engine glow on the hull while thrusting.
  if (thrusting) {
    ctx.fillStyle = 'rgba(255, 180, 80, 0.10)';
    ctx.beginPath();
    ctx.arc(sx, sy, 30, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawWaypoint(ctx, waypoint, cam, time) {
  if (!waypoint) return;
  const sx = waypoint.x - cam.x;
  const sy = waypoint.y - cam.y;
  const pulse = 6 + Math.sin(time * 4) * 2;
  ctx.strokeStyle = 'rgba(127, 227, 255, 0.85)';
  ctx.lineWidth = 1.5;
  ctx.setLineDash([6, 6]);
  ctx.beginPath();
  ctx.arc(sx, sy, 12 + pulse * 0.4, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle = '#7fe3ff';
  ctx.font = `600 11px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'bottom';
  ctx.fillText(waypoint.label, sx, sy - 16);
}

function drawScanRing(ctx, ship, scan, cam, time) {
  if (!scan) return;
  const sx = ship.x - cam.x;
  const sy = ship.y - cam.y;
  const frac = scan.progress / scan.seconds;
  ctx.strokeStyle = 'rgba(127, 227, 255, 0.25)';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(sx, sy, 46, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = '#7fe3ff';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(sx, sy, 46, -Math.PI / 2, -Math.PI / 2 + frac * Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#dff6ff';
  ctx.font = `700 12px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(`SCANNING ${Math.round(frac * 100)}%`, sx, sy - 62);
  // Sweeping arc on the target itself.
  const tx = scan.site.x - cam.x;
  const ty = scan.site.y - cam.y;
  ctx.strokeStyle = `rgba(127, 227, 255, ${0.5 + 0.4 * Math.sin(time * 6)})`;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(tx, ty, scan.site.radius + 10, time * 2, time * 2 + Math.PI * 0.9);
  ctx.stroke();
}

function drawMinimap(ctx, world, ship) {
  const w = 190;
  const h = 145;
  const x = 14;
  const y = CONFIG.canvasHeight - h - 14;
  const sx = w / CONFIG.worldWidth;
  const sy = h / CONFIG.worldHeight;
  ctx.fillStyle = 'rgba(6, 12, 24, 0.78)';
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = 'rgba(140, 190, 255, 0.5)';
  ctx.lineWidth = 1;
  ctx.strokeRect(x + 0.5, y + 0.5, w, h);
  for (const site of world.sites) {
    ctx.fillStyle = site.surveyed ? '#7ddc96' : '#ffd678';
    ctx.beginPath();
    ctx.arc(x + site.x * sx, y + site.y * sy, site.surveyed ? 2.5 : 3.5, 0, Math.PI * 2);
    ctx.fill();
  }
  for (const st of world.stations) {
    ctx.fillStyle = '#7fe3ff';
    ctx.fillRect(x + st.x * sx - 3, y + st.y * sy - 3, 6, 6);
  }
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(x + ship.x * sx, y + ship.y * sy, 3, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.7)';
  ctx.beginPath();
  ctx.arc(x + ship.x * sx, y + ship.y * sy, 6, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = 'rgba(223, 233, 255, 0.8)';
  ctx.font = `600 10px ${FONT}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'bottom';
  ctx.fillText('SECTOR MAP', x + 4, y + h - 5);
}

function drawHud(ctx, game) {
  // Top bar.
  ctx.fillStyle = 'rgba(5, 10, 20, 0.72)';
  ctx.fillRect(0, 0, CONFIG.canvasWidth, 46);
  ctx.strokeStyle = 'rgba(140, 190, 255, 0.35)';
  ctx.beginPath();
  ctx.moveTo(0, 46.5);
  ctx.lineTo(CONFIG.canvasWidth, 46.5);
  ctx.stroke();

  ctx.fillStyle = '#ffe9b0';
  ctx.font = `800 17px ${FONT}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText('STARFALL PROSPECT', 14, 24);

  bar(ctx, 250, 14, 170, 18, game.ship.fuel / CONFIG.fuelMax,
    game.ship.fuel < 25 ? '#ff7a5c' : '#ffb648', `FUEL ${Math.round(game.ship.fuel)}`);
  bar(ctx, 436, 14, 150, 18, game.ship.hull / CONFIG.hullMax,
    game.ship.hull < 30 ? '#ff7a5c' : '#7ddc96', `HULL ${Math.round(game.ship.hull)}`);

  ctx.fillStyle = '#dfe9ff';
  ctx.font = `700 14px ${FONT}`;
  ctx.textAlign = 'left';
  ctx.fillText(`◈ ${game.credits} CR`, 606, 24);
  ctx.fillStyle = '#9fe8b4';
  ctx.fillText(`SITES ${game.surveyedCount}/${CONFIG.siteCount}`, 730, 24);
  ctx.fillStyle = game.timeLeft < 60 ? '#ff9a7a' : '#dfe9ff';
  ctx.font = `800 16px ${MONO}`;
  ctx.textAlign = 'right';
  ctx.fillText(`⏱ ${fmtTime(game.timeLeft)}`, CONFIG.canvasWidth - 14, 24);

  // Discovery log, right edge.
  const lx = CONFIG.canvasWidth - 324;
  const ly = 58;
  const lh = 26 + game.log.length * 20;
  ctx.fillStyle = 'rgba(5, 10, 20, 0.66)';
  ctx.fillRect(lx, ly, 310, Math.max(52, lh));
  ctx.strokeStyle = 'rgba(140, 190, 255, 0.35)';
  ctx.strokeRect(lx + 0.5, ly + 0.5, 310, Math.max(52, lh));
  ctx.fillStyle = '#ffe9b0';
  ctx.font = `700 12px ${FONT}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillText('DISCOVERY LOG', lx + 10, ly + 8);
  ctx.font = `11px ${FONT}`;
  if (game.log.length === 0) {
    ctx.fillStyle = 'rgba(223, 233, 255, 0.65)';
    ctx.fillText('No finds yet — fly to a glowing', lx + 10, ly + 28);
    ctx.fillText('planet and press E to scan it.', lx + 10, ly + 46);
  } else {
    game.log.slice(-7).forEach((entry, i) => {
      ctx.fillStyle = entry.kind === 'find' ? '#b8f0c8' : 'rgba(223, 233, 255, 0.8)';
      ctx.fillText(entry.text, lx + 10, ly + 28 + i * 20);
    });
  }

  // Context hint, bottom centre.
  ctx.fillStyle = 'rgba(223, 233, 255, 0.85)';
  ctx.font = `12px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'bottom';
  ctx.fillText(game.hint, CONFIG.canvasWidth / 2, CONFIG.canvasHeight - 12);

  drawMinimap(ctx, game.world, game.ship);
}

function drawTitle(ctx, world, cam, time) {
  ctx.fillStyle = 'rgba(3, 6, 14, 0.42)';
  ctx.fillRect(0, 0, CONFIG.canvasWidth, CONFIG.canvasHeight);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffe9b0';
  ctx.font = `800 54px ${FONT}`;
  ctx.fillText('STARFALL PROSPECT', CONFIG.canvasWidth / 2, 150);
  ctx.fillStyle = '#9fd8ff';
  ctx.font = `600 19px ${FONT}`;
  ctx.fillText('A survey run across a procedurally mapped sector', CONFIG.canvasWidth / 2, 198);
  ctx.fillStyle = '#dfe9ff';
  ctx.font = `15px ${FONT}`;
  ctx.fillText('Survey all 9 sites before the clock runs out. Thrust burns fuel —', CONFIG.canvasWidth / 2, 252);
  ctx.fillText('dock at a waystation to refuel and repair. Asteroids bite.', CONFIG.canvasWidth / 2, 276);

  const pulse = 0.65 + 0.35 * Math.sin(time * 3);
  ctx.fillStyle = `rgba(255, 233, 176, ${pulse})`;
  ctx.font = `700 20px ${FONT}`;
  ctx.fillText('PRESS ENTER OR CLICK TO LAUNCH', CONFIG.canvasWidth / 2, 330);

  ctx.fillStyle = 'rgba(223, 233, 255, 0.85)';
  ctx.font = `14px ${FONT}`;
  ctx.fillText('W / ↑ thrust      A D / ← → steer      S brake      E scan      Click: set waypoint', CONFIG.canvasWidth / 2, 384);
  ctx.fillText('P pause      R restart      M mute', CONFIG.canvasWidth / 2, 408);
  ctx.fillStyle = 'rgba(159, 216, 255, 0.7)';
  ctx.font = `12px ${FONT}`;
  ctx.fillText('An original game — no libraries, no network, just canvas and drift.', CONFIG.canvasWidth / 2, 458);
}

function drawEndPanel(ctx, title, lines, accent) {
  ctx.fillStyle = 'rgba(3, 6, 14, 0.62)';
  ctx.fillRect(0, 0, CONFIG.canvasWidth, CONFIG.canvasHeight);
  const w = 560;
  const h = 320;
  const x = (CONFIG.canvasWidth - w) / 2;
  const y = (CONFIG.canvasHeight - h) / 2;
  ctx.fillStyle = 'rgba(8, 14, 28, 0.92)';
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = accent;
  ctx.lineWidth = 2;
  ctx.strokeRect(x + 1, y + 1, w - 2, h - 2);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = accent;
  ctx.font = `800 34px ${FONT}`;
  ctx.fillText(title, CONFIG.canvasWidth / 2, y + 52);
  ctx.fillStyle = '#dfe9ff';
  ctx.font = `16px ${FONT}`;
  lines.forEach((line, i) => {
    ctx.fillText(line, CONFIG.canvasWidth / 2, y + 108 + i * 30);
  });
  ctx.fillStyle = '#ffe9b0';
  ctx.font = `700 17px ${FONT}`;
  ctx.fillText('Press R to fly again', CONFIG.canvasWidth / 2, y + h - 44);
}

export function drawGame(ctx, game, time) {
  const cam = game.camera;
  drawBackground(ctx, game.world, cam, time);
  for (const site of game.world.sites) drawSite(ctx, site, cam, time, game.scan && game.scan.site === site);
  for (const st of game.world.stations) drawStation(ctx, st, cam, time, game.phase !== 'title');
  for (const a of game.world.asteroids) drawAsteroid(ctx, a, cam);
  drawWaypoint(ctx, game.waypoint, cam, time);
  drawScanRing(ctx, game.ship, game.scan, cam, time);
  drawShip(ctx, game.ship, cam, time, game.thrusting);

  if (game.phase === 'title') {
    drawTitle(ctx, game.world, cam, time);
  } else if (game.phase === 'paused') {
    drawHud(ctx, game);
    ctx.fillStyle = 'rgba(3, 6, 14, 0.55)';
    ctx.fillRect(0, 0, CONFIG.canvasWidth, CONFIG.canvasHeight);
    ctx.fillStyle = '#ffe9b0';
    ctx.font = `800 40px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('PAUSED', CONFIG.canvasWidth / 2, CONFIG.canvasHeight / 2 - 10);
    ctx.fillStyle = '#dfe9ff';
    ctx.font = `16px ${FONT}`;
    ctx.fillText('Press P to resume — the clock is waiting.', CONFIG.canvasWidth / 2, CONFIG.canvasHeight / 2 + 32);
  } else if (game.phase === 'over') {
    drawHud(ctx, game);
    const reason = game.endReason === 'hull'
      ? 'The cutter came apart on the rocks.'
      : game.endReason === 'fuel'
        ? 'Adrift, tanks dry, far from any station.'
        : 'The survey window closed with sites still unmapped.';
    drawEndPanel(ctx, 'MISSION LOST', [
      reason,
      `Sites surveyed: ${game.surveyedCount} / ${CONFIG.siteCount}`,
      `Credits banked: ${game.credits} CR`,
      `Finds logged: ${game.log.filter((e) => e.kind === 'find').length}`,
    ], '#ff8a70');
  } else if (game.phase === 'complete') {
    drawHud(ctx, game);
    const bonus = Math.round(game.timeLeft) * CONFIG.timeBonusPerSecondLeft;
    drawEndPanel(ctx, 'SECTOR SURVEYED', [
      `Every site mapped. The sector is yours, Surveyor.`,
      `Sites surveyed: ${game.surveyedCount} / ${CONFIG.siteCount}`,
      `Credits banked: ${game.credits} CR  (+${bonus} CR time bonus)`,
      `Final score: ${game.credits + bonus} CR`,
    ], '#9fe8b4');
  } else {
    drawHud(ctx, game);
  }
}
