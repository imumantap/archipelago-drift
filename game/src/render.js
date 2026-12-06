// Drawing the archipelago: layered starfield and nebula, glowing star
// systems, planets with lit rims, stations, ruins, hazard fields, and the
// survey ship with its engine flame and drift wake. Pure canvas, no images.

import { WORLD, COLORS, SCAN } from './config.js';
import { createRandom } from './random.js';
import { SITE_PLANET, SITE_STATION, SITE_ANCIENT, SITE_ASTEROID } from './world.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_OVER = 'over';

/** Three parallax star layers plus soft nebula clouds, seeded once. */
export function createStarfield(seed) {
  const random = createRandom(seed * 31 + 7);
  const layers = [];
  for (let layer = 0; layer < 3; layer += 1) {
    const stars = [];
    for (let i = 0; i < 220; i += 1) {
      stars.push({
        x: random.range(0, WORLD.size),
        y: random.range(0, WORLD.size),
        r: random.range(0.6, 1.8 + layer * 0.5),
        tw: random.range(0, Math.PI * 2),
      });
    }
    layers.push({ depth: 0.25 + layer * 0.3, stars });
  }
  const nebulae = [];
  for (let i = 0; i < 9; i += 1) {
    nebulae.push({
      x: random.range(0, WORLD.size),
      y: random.range(0, WORLD.size),
      r: random.range(500, 1100),
      hue: random.pick([215, 260, 190, 320]),
    });
  }
  return { layers, nebulae };
}

function worldToScreen(view, x, y) {
  return { x: x - view.camX + view.width / 2, y: y - view.camY + view.height / 2 };
}

function drawBackground(ctx, view, stars, time) {
  ctx.fillStyle = COLORS.deepSpace;
  ctx.fillRect(0, 0, view.width, view.height);
  for (const nebula of stars.nebulae) {
    const p = worldToScreen(view, nebula.x, nebula.y);
    if (p.x < -nebula.r || p.y < -nebula.r || p.x > view.width + nebula.r || p.y > view.height + nebula.r) continue;
    const grad = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, nebula.r);
    grad.addColorStop(0, 'hsla(' + nebula.hue + ', 70%, 32%, 0.20)');
    grad.addColorStop(1, 'hsla(' + nebula.hue + ', 70%, 20%, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(p.x, p.y, nebula.r, 0, Math.PI * 2);
    ctx.fill();
  }
  for (const layer of stars.layers) {
    ctx.fillStyle = 'rgba(220, 233, 255, 0.85)';
    for (const star of layer.stars) {
      const px = ((star.x - view.camX * layer.depth) % view.width + view.width) % view.width;
      const py = ((star.y - view.camY * layer.depth) % view.height + view.height) % view.height;
      const twinkle = 0.65 + 0.35 * Math.sin(time * 1.7 + star.tw);
      ctx.globalAlpha = twinkle;
      ctx.beginPath();
      ctx.arc(px, py, star.r, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.globalAlpha = 1;
}

function drawStarSystem(ctx, view, system) {
  const p = worldToScreen(view, system.x, system.y);
  if (p.x < -300 || p.y < -300 || p.x > view.width + 300 || p.y > view.height + 300) return;
  const glow = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, 150);
  glow.addColorStop(0, 'hsla(' + system.hue + ', 90%, 72%, 0.5)');
  glow.addColorStop(0.25, 'hsla(' + system.hue + ', 85%, 55%, 0.18)');
  glow.addColorStop(1, 'hsla(' + system.hue + ', 85%, 50%, 0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(p.x, p.y, 150, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#fff6d8';
  ctx.beginPath();
  ctx.arc(p.x, p.y, 9, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = system.mapped ? COLORS.dim : COLORS.accent;
  ctx.font = '600 13px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(system.name + (system.mapped ? ' ✓' : ''), p.x, p.y - 20);
}

function drawPlanet(ctx, p, site, time) {
  const r = site.radius;
  const grad = ctx.createRadialGradient(p.x - r * 0.4, p.y - r * 0.4, r * 0.1, p.x, p.y, r);
  grad.addColorStop(0, 'hsl(' + site.hue + ', 65%, 62%)');
  grad.addColorStop(0.7, 'hsl(' + site.hue + ', 60%, 38%)');
  grad.addColorStop(1, 'hsl(' + site.hue + ', 55%, 18%)');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
  ctx.fill();
  // Surface bands so the planet reads as a place, not a ball.
  ctx.save();
  ctx.beginPath();
  ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
  ctx.clip();
  ctx.fillStyle = 'hsla(' + site.hue + ', 70%, 72%, 0.35)';
  for (let i = -2; i <= 2; i += 1) {
    ctx.beginPath();
    ctx.ellipse(p.x, p.y + i * r * 0.32, r, r * 0.10, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
  if (site.id % 3 === 0) { // a ringed world now and then
    ctx.strokeStyle = 'hsla(' + site.hue + ', 60%, 75%, 0.55)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.ellipse(p.x, p.y, r * 1.55, r * 0.42, -0.35, 0, Math.PI * 2);
    ctx.stroke();
  }
}

function drawStation(ctx, p, site, time) {
  const r = site.radius;
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.rotate(time * 0.15);
  ctx.fillStyle = '#9db8dd';
  ctx.beginPath();
  for (let i = 0; i < 6; i += 1) {
    const a = (i / 6) * Math.PI * 2;
    if (i === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
    else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#33507e';
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.45, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  ctx.fillStyle = COLORS.accent;
  ctx.font = '700 12px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('STATION', p.x, p.y - r - 8);
}

function drawAncientSite(ctx, p, site, time) {
  const r = site.radius;
  ctx.fillStyle = '#5a4a72';
  ctx.beginPath();
  ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#c9a7ff';
  ctx.lineWidth = 2;
  for (let i = 0; i < 3; i += 1) {
    const a = time * 0.4 + (i / 3) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(p.x, p.y);
    ctx.lineTo(p.x + Math.cos(a) * r, p.y + Math.sin(a) * r);
    ctx.stroke();
  }
  ctx.fillStyle = '#e6d5ff';
  ctx.beginPath();
  ctx.arc(p.x, p.y, 5 + Math.sin(time * 2.4) * 1.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.font = '700 12px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('ANCIENT SITE', p.x, p.y - r - 8);
}

function drawAsteroidSite(ctx, p, site) {
  const random = createRandom(site.id * 977 + 13);
  ctx.fillStyle = '#8a7a5f';
  for (let i = 0; i < 9; i += 1) {
    const a = random.range(0, Math.PI * 2);
    const d = random.range(0, site.radius);
    ctx.beginPath();
    ctx.arc(p.x + Math.cos(a) * d, p.y + Math.sin(a) * d, random.range(4, 11), 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawSite(ctx, view, site, time) {
  const p = worldToScreen(view, site.x, site.y);
  const margin = site.radius + 80;
  if (p.x < -margin || p.y < -margin || p.x > view.width + margin || p.y > view.height + margin) return;
  if (site.kind === SITE_PLANET) drawPlanet(ctx, p, site, time);
  else if (site.kind === SITE_STATION) drawStation(ctx, p, site, time);
  else if (site.kind === SITE_ANCIENT) drawAncientSite(ctx, p, site, time);
  else if (site.kind === SITE_ASTEROID) drawAsteroidSite(ctx, p, site);
  ctx.fillStyle = site.scanned ? COLORS.dim : COLORS.ink;
  ctx.font = '12px system-ui, sans-serif';
  ctx.textAlign = 'center';
  const label = site.name + (site.scanned ? ' ✓' : '');
  ctx.fillText(label, p.x, p.y + site.radius + 18);
}

function drawHazard(ctx, view, hazard, time) {
  const p = worldToScreen(view, hazard.x, hazard.y);
  if (p.x < -hazard.radius || p.y < -hazard.radius || p.x > view.width + hazard.radius || p.y > view.height + hazard.radius) return;
  if (hazard.kind === 'solar-storm') {
    const grad = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, hazard.radius);
    grad.addColorStop(0, 'rgba(255, 140, 60, 0.30)');
    grad.addColorStop(0.7, 'rgba(255, 90, 40, 0.14)');
    grad.addColorStop(1, 'rgba(255, 90, 40, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(p.x, p.y, hazard.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 180, 90, 0.5)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 3; i += 1) {
      ctx.beginPath();
      ctx.arc(p.x, p.y, hazard.radius * (0.35 + i * 0.22), time * 0.8 + i, time * 0.8 + i + 3.6);
      ctx.stroke();
    }
    ctx.fillStyle = '#ffb454';
    ctx.font = '700 12px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('SOLAR STORM', p.x, p.y - hazard.radius - 6);
  } else {
    const random = createRandom(hazard.seed);
    ctx.fillStyle = 'rgba(150, 128, 96, 0.8)';
    for (let i = 0; i < 46; i += 1) {
      const a = random.range(0, Math.PI * 2);
      const d = Math.sqrt(random.nextFloat()) * hazard.radius;
      ctx.beginPath();
      ctx.arc(p.x + Math.cos(a) * d, p.y + Math.sin(a) * d, random.range(2.5, 7), 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function drawShip(ctx, view, ship, time) {
  // Drift wake: where the ship has been, fading out.
  ctx.strokeStyle = 'rgba(120, 190, 255, 0.35)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ship.trail.forEach((point, index) => {
    const p = worldToScreen(view, point.x, point.y);
    if (index === 0) ctx.moveTo(p.x, p.y);
    else ctx.lineTo(p.x, p.y);
  });
  ctx.stroke();

  const p = worldToScreen(view, ship.x, ship.y);
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.rotate(ship.angle);
  ctx.scale(1.45, 1.45);
  if (ship.thrusting) {
    const flicker = 20 + Math.sin(time * 40) * 6 + Math.random() * 5;
    const flame = ctx.createLinearGradient(-14, 0, -14 - flicker, 0);
    flame.addColorStop(0, 'rgba(255, 220, 120, 0.95)');
    flame.addColorStop(1, 'rgba(255, 110, 40, 0)');
    ctx.fillStyle = flame;
    ctx.beginPath();
    ctx.moveTo(-13, -5);
    ctx.lineTo(-14 - flicker, 0);
    ctx.lineTo(-13, 5);
    ctx.closePath();
    ctx.fill();
  }
  // Hull: a long survey prow with side pods — a silhouette you can spot.
  ctx.fillStyle = '#d7e6f7';
  ctx.beginPath();
  ctx.moveTo(22, 0);
  ctx.lineTo(6, -7);
  ctx.lineTo(-12, -9);
  ctx.lineTo(-16, -4);
  ctx.lineTo(-16, 4);
  ctx.lineTo(-12, 9);
  ctx.lineTo(6, 7);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#7fa6d9';
  ctx.fillRect(-14, -13, 14, 5);
  ctx.fillRect(-14, 8, 14, 5);
  ctx.fillStyle = '#ffd166';
  ctx.beginPath();
  ctx.arc(8, 0, 4, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawScanRing(ctx, view, state, time) {
  if (!state.scan) return;
  const site = state.sites[state.scan.siteId];
  const p = worldToScreen(view, site.x, site.y);
  const frac = state.scan.progress / state.scan.seconds;
  ctx.strokeStyle = 'rgba(123, 224, 163, 0.9)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(p.x, p.y, site.radius + 16, -Math.PI / 2, -Math.PI / 2 + frac * Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(123, 224, 163, 0.25)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(p.x, p.y, SCAN.range * 0.4 + Math.sin(time * 3) * 6, 0, Math.PI * 2);
  ctx.stroke();
}

function drawEdgeArrow(ctx, view, fromX, fromY, toX, toY, color, label) {
  const angle = Math.atan2(toY - fromY, toX - fromX);
  const cx = view.width / 2;
  const cy = view.height / 2;
  const ex = cx + Math.cos(angle) * (Math.min(view.width, view.height) / 2 - 46);
  const ey = cy + Math.sin(angle) * (Math.min(view.width, view.height) / 2 - 46);
  ctx.save();
  ctx.translate(ex, ey);
  ctx.rotate(angle);
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(12, 0);
  ctx.lineTo(-8, -7);
  ctx.lineTo(-8, 7);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  ctx.fillStyle = color;
  ctx.font = '600 11px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(label, ex, ey - 14);
}

/** Draw the whole space scene (not the HUD — that is ui.js). */
export function drawScene(ctx, view, state, stars, time) {
  drawBackground(ctx, view, stars, time);
  for (const hazard of state.hazards) drawHazard(ctx, view, hazard, time);
  for (const system of state.systems) drawStarSystem(ctx, view, system);
  for (const site of state.sites) drawSite(ctx, view, site, time);
  if (state.waypoint) {
    const p = worldToScreen(view, state.waypoint.x, state.waypoint.y);
    ctx.strokeStyle = COLORS.accent;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(p.x, p.y, 12 + Math.sin(time * 4) * 3, 0, Math.PI * 2);
    ctx.stroke();
  }
  drawShip(ctx, view, state.ship, time);
  drawScanRing(ctx, view, state, time);

  // Off-screen guidance: nearest unscanned site, and a station when thirsty.
  const ship = state.ship;
  let nearest = null;
  let nearestDist = Infinity;
  for (const site of state.sites) {
    if (site.scanned || site.kind === SITE_STATION) continue;
    const d = Math.hypot(site.x - ship.x, site.y - ship.y);
    if (d < nearestDist) { nearestDist = d; nearest = site; }
  }
  if (nearest && nearestDist > Math.min(view.width, view.height) / 2) {
    drawEdgeArrow(ctx, view, ship.x, ship.y, nearest.x, nearest.y, COLORS.good, nearest.name);
  }
  if (ship.fuel < ship.fuelMax * 0.35) {
    let station = null;
    let stationDist = Infinity;
    for (const site of state.sites) {
      if (site.kind !== SITE_STATION) continue;
      const d = Math.hypot(site.x - ship.x, site.y - ship.y);
      if (d < stationDist) { stationDist = d; station = site; }
    }
    if (station) drawEdgeArrow(ctx, view, ship.x, ship.y, station.x, station.y, COLORS.fuel, 'FUEL: ' + station.name);
  }
}
