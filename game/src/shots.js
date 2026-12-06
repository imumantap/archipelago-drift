// Screenshot staging behind ?shot=cover|play|scan|end&seed=N. Each scene
// plays the real rules forward from a fresh world, flown by a deterministic
// autopilot (nearest unscanned site, stations when thirsty or hurt, hazards
// steered around), so every frame is what a real voyage looks like and the
// same seed always gives the same frame.

import { STEP, SCAN } from './config.js';
import { stepWorld, nearestSite, mappedCount, SITE_STATION } from './world.js';
import { angleToward, shipSpeed } from './ship.js';
import { SCREEN_OVER, SCREEN_PLAY } from './render.js';

const COVER_LIMIT = 6000;
const PLAY_STEPS = 2600;
const SCAN_LIMIT = 8000;
const END_LIMIT = 42000;

function idleControls() {
  return { thrust: false, rotate: 0, brake: false, scanHeld: false, dockPressed: false, buyKey: null };
}

/** One autopilot decision: steer toward the target, scan or dock in range. */
function autopilotControls(state) {
  const controls = idleControls();
  const ship = state.ship;

  if (state.dockedAt !== null) {
    state._dockPhase = (state._dockPhase || 0) + 1;
    if (state._dockPhase === 1) controls.buyKey = 'fuel';
    else if (state._dockPhase === 2) controls.buyKey = 'repair';
    else if (state._dockPhase === 3 && state.credits >= 200 && !state.upgrades.scanner) controls.buyKey = 'scanner';
    else if (state._dockPhase === 4 && state.credits >= 160 && !state.upgrades.tank) controls.buyKey = 'tank';
    else { controls.dockPressed = true; state._dockPhase = 0; }
    return controls;
  }

  const thirsty = ship.fuel < ship.fuelMax * 0.45 || ship.hull < ship.hullMax * 0.45;
  let target = null;
  if (thirsty) {
    const found = nearestSite(state, [SITE_STATION]);
    if (found) target = found.site;
  }
  if (!target) {
    let bestDist = Infinity;
    for (const site of state.sites) {
      if (site.kind === SITE_STATION) continue;
      const wantsWork = !site.scanned || (site.discovery === 'ore' && !site.mined && ship.cargo < ship.cargoMax);
      if (!wantsWork) continue;
      const d = Math.hypot(site.x - ship.x, site.y - ship.y);
      if (d < bestDist) { bestDist = d; target = site; }
    }
  }
  if (!target) return controls;

  // Steer around hazards that sit on the way.
  let aimX = target.x;
  let aimY = target.y;
  for (const hazard of state.hazards) {
    const d = Math.hypot(hazard.x - ship.x, hazard.y - ship.y);
    if (d < hazard.radius * 1.25) {
      aimX += (ship.x - hazard.x) * 1.4;
      aimY += (ship.y - hazard.y) * 1.4;
    }
  }

  const dist = Math.hypot(target.x - ship.x, target.y - ship.y);
  const inRange = dist <= SCAN.range + target.radius;
  const diff = angleToward(ship, aimX, aimY);
  if (Math.abs(diff) > 0.07) controls.rotate = diff > 0 ? 1 : -1;

  if (inRange) {
    controls.brake = shipSpeed(ship) > 25;
    if (target.kind === SITE_STATION) controls.dockPressed = true;
    else controls.scanHeld = true;
  } else {
    controls.thrust = Math.abs(diff) < 0.7;
    controls.brake = dist < 320 && shipSpeed(ship) > 170;
  }
  return controls;
}

function runAutopilot(state, maxSteps, stopWhen) {
  for (let i = 0; i < maxSteps; i += 1) {
    stepWorld(state, autopilotControls(state), STEP);
    if (state.status !== 'playing') break;
    if (stopWhen && stopWhen(state)) break;
  }
}

/** Leave the ship mid-burn so the cover frame shows thrust and drift. */
function finishWithBurn(state) {
  const controls = idleControls();
  controls.thrust = true;
  stepWorld(state, controls, STEP);
}

/**
 * Set `state` to the named scene and return the screen to draw over it:
 * cover (mid-voyage beside a planet, fresh discovery in the log), play
 * (under way between islands), scan (scan ring mid-sweep), end (the whole
 * voyage flown to its conclusion).
 */
export function stageShot(name, state) {
  if (name === 'scan') {
    runAutopilot(state, SCAN_LIMIT, (s) => s.scan && s.scan.progress > s.scan.seconds * 0.45 && s.log.length >= 10 && mappedCount(s) >= 3);
    return { screen: SCREEN_PLAY };
  }
  if (name === 'end') {
    runAutopilot(state, END_LIMIT, null);
    return { screen: state.status === 'playing' ? SCREEN_PLAY : SCREEN_OVER };
  }
  if (name === 'cover') {
    runAutopilot(state, COVER_LIMIT, (s) => {
      if (!s.scanResult || s.clock - s.scanResult.at > 2.5 || s.log.length < 11 || mappedCount(s) < 3) return false;
      const near = nearestSite(s, ['planet']);
      return near && near.dist < 620 && s.ship.fuel > s.ship.fuelMax * 0.4;
    });
    finishWithBurn(state);
    return { screen: SCREEN_PLAY };
  }
  runAutopilot(state, PLAY_STEPS, null);
  finishWithBurn(state);
  return { screen: SCREEN_PLAY };
}
