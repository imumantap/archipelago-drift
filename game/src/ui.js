// The interface that fits the fiction: a surveyor's chart table. Resource
// gauges top-left, the discovery log down the right side, context prompts
// along the bottom, the station shop, the full chart (M), and the title,
// victory and loss screens.

import { COLORS, ECONOMY, WORLD } from './config.js';
import { mappedCount, currentTarget, SITE_STATION } from './world.js';
import { shipSpeed } from './ship.js';

function panel(ctx, x, y, w, h) {
  ctx.fillStyle = COLORS.panel;
  ctx.strokeStyle = COLORS.panelEdge;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 10);
  ctx.fill();
  ctx.stroke();
}

function gauge(ctx, x, y, w, label, value, max, color) {
  ctx.fillStyle = COLORS.dim;
  ctx.font = '600 11px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(label, x, y - 4);
  ctx.fillStyle = 'rgba(255,255,255,0.12)';
  ctx.fillRect(x, y, w, 10);
  ctx.fillStyle = color;
  ctx.fillRect(x, y, w * Math.max(0, Math.min(1, value / max)), 10);
  ctx.fillStyle = COLORS.ink;
  ctx.font = '700 12px system-ui, sans-serif';
  ctx.fillText(Math.round(value) + ' / ' + max, x + w + 8, y + 10);
}

function wrapText(ctx, text, x, y, maxWidth, lineHeight) {
  const words = text.split(' ');
  let line = '';
  let cy = y;
  for (const word of words) {
    const test = line ? line + ' ' + word : word;
    if (ctx.measureText(test).width > maxWidth && line) {
      ctx.fillText(line, x, cy);
      cy += lineHeight;
      line = word;
    } else {
      line = test;
    }
  }
  if (line) ctx.fillText(line, x, cy);
  return cy + lineHeight;
}

/** Resource gauges, credits, cargo, relics, chart progress and the clock. */
export function drawHud(ctx, view, state) {
  const ship = state.ship;
  panel(ctx, 14, 14, 300, 164);
  ctx.fillStyle = COLORS.accent;
  ctx.font = '700 15px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('ARCHIPELAGO DRIFT', 28, 40);
  gauge(ctx, 28, 62, 170, 'FUEL', ship.fuel, ship.fuelMax, COLORS.fuel);
  gauge(ctx, 28, 92, 170, 'HULL', ship.hull, ship.hullMax, COLORS.hull);
  ctx.fillStyle = COLORS.ink;
  ctx.font = '600 13px system-ui, sans-serif';
  const day = Math.floor(state.clock / 150) + 1;
  ctx.fillText('Credits: ' + state.credits + ' cr', 28, 128);
  ctx.fillText('Cargo: ' + ship.cargo + '/' + ship.cargoMax + '   Data: ' + ship.data, 28, 148);
  ctx.fillText('Relics: ' + state.relics + '/' + WORLD.relicCount + '   Systems: ' + mappedCount(state) + '/' + state.systems.length + '   Day ' + day, 28, 168);

  ctx.fillStyle = COLORS.dim;
  ctx.font = '12px system-ui, sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText('Speed ' + Math.round(shipSpeed(ship)) + ' u/s', view.width - 24, 34);
  ctx.fillText('W thrust · A/D turn · S brake · E scan/dock · M chart', view.width - 24, 54);
}

/** The running log of discoveries, newest at the bottom. */
export function drawDiscoveryLog(ctx, view, state) {
  const w = 330;
  const x = view.width - w - 14;
  const y = 70;
  const entries = state.log.slice(-9);
  const h = 34 + entries.length * 30;
  panel(ctx, x, y, w, h);
  ctx.fillStyle = COLORS.accent;
  ctx.font = '700 13px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('DISCOVERY LOG', x + 14, y + 22);
  ctx.font = '12px system-ui, sans-serif';
  let cy = y + 44;
  for (const entry of entries) {
    ctx.fillStyle = COLORS.dim;
    ctx.fillText('Day ' + entry.day, x + 14, cy);
    ctx.fillStyle = COLORS.ink;
    cy = wrapText(ctx, entry.text, x + 62, cy, w - 76, 14) + 2;
  }
}

/** Bottom-centre prompt: what E does here, plus scan progress and results. */
export function drawContextPrompt(ctx, view, state) {
  const cx = view.width / 2;
  let text = '';
  if (state.dockedAt !== null) {
    text = 'Docked — 1 fuel · 2 repair · 3-6 upgrades · E undock';
  } else if (state.scan) {
    const site = state.sites[state.scan.siteId];
    text = (state.scan.mining ? 'Mining ' : 'Scanning ') + site.name + '… hold E, stay close';
  } else {
    const target = currentTarget(state);
    if (target) {
      if (target.kind === SITE_STATION) text = 'E — Dock at ' + target.name;
      else if (!target.scanned) text = 'E — Scan ' + target.name;
      else if (target.discovery === 'ore' && !target.mined) text = 'E — Mine ore at ' + target.name;
      else text = target.name + ' — surveyed ✓';
    } else {
      text = 'Fly to a planet or site. Click sets a waypoint.';
    }
  }
  ctx.font = '600 14px system-ui, sans-serif';
  const w = ctx.measureText(text).width + 36;
  panel(ctx, cx - w / 2, view.height - 56, w, 36);
  ctx.fillStyle = COLORS.ink;
  ctx.textAlign = 'center';
  ctx.fillText(text, cx, view.height - 33);

  if (state.scan) {
    const frac = state.scan.progress / state.scan.seconds;
    ctx.fillStyle = 'rgba(255,255,255,0.15)';
    ctx.fillRect(cx - 140, view.height - 76, 280, 8);
    ctx.fillStyle = COLORS.good;
    ctx.fillRect(cx - 140, view.height - 76, 280 * frac, 8);
  }

  if (state.scanResult && state.clock - state.scanResult.at < 9) {
    const w2 = 430;
    const x = cx - w2 / 2;
    const y = view.height - 190;
    panel(ctx, x, y, w2, 92);
    ctx.textAlign = 'left';
    ctx.fillStyle = COLORS.dim;
    ctx.font = '600 11px system-ui, sans-serif';
    ctx.fillText('SCAN RESULT — ' + state.scanResult.siteName.toUpperCase(), x + 16, y + 22);
    ctx.fillStyle = COLORS.good;
    ctx.font = '700 17px system-ui, sans-serif';
    ctx.fillText(state.scanResult.headline, x + 16, y + 46);
    ctx.fillStyle = COLORS.ink;
    ctx.font = '13px system-ui, sans-serif';
    wrapText(ctx, state.scanResult.detail, x + 16, y + 68, w2 - 32, 16);
  }
}

/** The station shop: fuel, repairs and four upgrades, keys 1-6. */
export function drawStationShop(ctx, view, state) {
  if (state.dockedAt === null) return;
  const site = state.sites[state.dockedAt];
  const w = 470;
  const h = 300;
  const x = view.width / 2 - w / 2;
  const y = view.height / 2 - h / 2;
  panel(ctx, x, y, w, h);
  ctx.textAlign = 'left';
  ctx.fillStyle = COLORS.accent;
  ctx.font = '700 18px system-ui, sans-serif';
  ctx.fillText(site.name + ' — Station Services', x + 20, y + 34);
  ctx.fillStyle = COLORS.ink;
  ctx.font = '600 14px system-ui, sans-serif';
  ctx.fillText('Credits: ' + state.credits + ' cr', x + 20, y + 60);
  const rows = [
    ['1', 'Refuel', ECONOMY.fuelPrice + ' cr per unit'],
    ['2', 'Repair hull', ECONOMY.repairPrice + ' cr per point'],
    ['3', ECONOMY.upgrades.tank.label, ECONOMY.upgrades.tank.blurb + ' — ' + ECONOMY.upgrades.tank.price + ' cr'],
    ['4', ECONOMY.upgrades.hull.label, ECONOMY.upgrades.hull.blurb + ' — ' + ECONOMY.upgrades.hull.price + ' cr'],
    ['5', ECONOMY.upgrades.scanner.label, ECONOMY.upgrades.scanner.blurb + ' — ' + ECONOMY.upgrades.scanner.price + ' cr'],
    ['6', ECONOMY.upgrades.cargo.label, ECONOMY.upgrades.cargo.blurb + ' — ' + ECONOMY.upgrades.cargo.price + ' cr'],
  ];
  ctx.font = '13px system-ui, sans-serif';
  rows.forEach((row, i) => {
    const ry = y + 92 + i * 28;
    const fitted = ['tank', 'hull', 'scanner', 'cargo'][i - 2] && state.upgrades[['tank', 'hull', 'scanner', 'cargo'][i - 2]];
    ctx.fillStyle = fitted ? COLORS.good : COLORS.ink;
    ctx.fillText('[' + row[0] + '] ' + row[1] + (fitted ? ' ✓ fitted' : ''), x + 20, ry);
    ctx.fillStyle = COLORS.dim;
    ctx.fillText(row[2], x + 210, ry);
  });
  if (state.shopMessage) {
    ctx.fillStyle = COLORS.accent;
    ctx.font = '600 13px system-ui, sans-serif';
    ctx.fillText(state.shopMessage, x + 20, y + h - 18);
  }
}

/** Full-chart overlay (M): every system, stations, hazards, the ship. */
export function drawChart(ctx, view, state) {
  const size = Math.min(view.width, view.height) - 90;
  const x = view.width / 2 - size / 2;
  const y = view.height / 2 - size / 2;
  panel(ctx, x - 12, y - 12, size + 24, size + 24);
  const scale = size / WORLD.size;
  for (const hazard of state.hazards) {
    ctx.fillStyle = hazard.kind === 'solar-storm' ? 'rgba(255,130,50,0.35)' : 'rgba(150,128,96,0.4)';
    ctx.beginPath();
    ctx.arc(x + hazard.x * scale, y + hazard.y * scale, hazard.radius * scale, 0, Math.PI * 2);
    ctx.fill();
  }
  for (const system of state.systems) {
    const sx = x + system.x * scale;
    const sy = y + system.y * scale;
    ctx.fillStyle = system.mapped ? '#fff6d8' : COLORS.accent;
    ctx.beginPath();
    ctx.arc(sx, sy, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = COLORS.dim;
    ctx.font = '10px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(system.name, sx, sy - 8);
  }
  for (const site of state.sites) {
    const sx = x + site.x * scale;
    const sy = y + site.y * scale;
    if (site.kind === SITE_STATION) {
      ctx.fillStyle = COLORS.accent;
      ctx.fillRect(sx - 3, sy - 3, 6, 6);
    } else if (!site.scanned) {
      ctx.fillStyle = site.kind === 'ancient' ? '#c9a7ff' : COLORS.good;
      ctx.beginPath();
      ctx.arc(sx, sy, 2.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  if (state.hintSystemId !== null && state.hintSystemId !== undefined) {
    const system = state.systems[state.hintSystemId];
    ctx.strokeStyle = '#c9a7ff';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(x + system.x * scale, y + system.y * scale, 16 + Math.sin(state.clock * 3) * 3, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(x + state.ship.x * scale, y + state.ship.y * scale, 4, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = COLORS.ink;
  ctx.font = '600 13px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('THE ARCHIPELAGO — M to close', view.width / 2, y - 22);
}

function bigScreen(ctx, view, title, lines, accent) {
  ctx.fillStyle = 'rgba(4, 8, 20, 0.72)';
  ctx.fillRect(0, 0, view.width, view.height);
  ctx.textAlign = 'center';
  ctx.fillStyle = accent;
  ctx.font = '800 54px system-ui, sans-serif';
  ctx.fillText(title, view.width / 2, view.height / 2 - 110);
  ctx.fillStyle = COLORS.ink;
  ctx.font = '16px system-ui, sans-serif';
  lines.forEach((line, i) => ctx.fillText(line, view.width / 2, view.height / 2 - 58 + i * 26));
}

export function drawTitleScreen(ctx, view) {
  bigScreen(ctx, view, 'ARCHIPELAGO DRIFT', [
    'Fly the survey ship across a scattered archipelago of stars.',
    'Scan planets and ancient sites. Mind your fuel and hull.',
    'Chart all ' + WORLD.systemCount + ' systems and recover the ' + WORLD.relicCount + ' lost relics.',
    '',
    'W thrust · A/D turn · S brake · E scan / dock · M chart · click waypoint',
    '',
    'Press Enter to begin the survey',
  ], COLORS.accent);
}

export function drawEndScreen(ctx, view, state) {
  const won = state.status === 'won';
  const day = Math.floor(state.clock / 150) + 1;
  bigScreen(ctx, view, won ? 'SURVEY COMPLETE' : 'SHIP LOST', [
    won ? 'Every island charted, every relic brought home.' : state.loseReason,
    'Systems charted: ' + mappedCount(state) + '/' + state.systems.length + '   Relics: ' + state.relics + '/' + WORLD.relicCount,
    'Credits banked: ' + state.credits + ' cr   Voyage length: ' + day + (day === 1 ? ' day' : ' days'),
    '',
    'Press Enter to survey a new archipelago',
  ], won ? COLORS.good : COLORS.bad);
}
