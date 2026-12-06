// The survey ship: thrust, drift and fuel. The ship keeps its velocity in
// space, so cutting the engine leaves it gliding — routes are flown, not
// teleported, and every burn is a decision against the fuel gauge.

import { SHIP } from './config.js';

export function createShip(x, y) {
  return {
    x, y,
    vx: 0, vy: 0,
    angle: -Math.PI / 2,
    fuel: SHIP.fuelTank,
    fuelMax: SHIP.fuelTank,
    hull: SHIP.hullMax,
    hullMax: SHIP.hullMax,
    cargo: 0,
    cargoMax: SHIP.cargoMax,
    data: 0,
    thrusting: false,
    braking: false,
    trail: [], // recent positions, drawn as a fading drift wake
  };
}

export function shipSpeed(ship) {
  return Math.hypot(ship.vx, ship.vy);
}

/**
 * Advance the ship one step. `controls` is {thrust, rotate, brake} where
 * rotate is -1, 0 or 1. Returns true while the engine actually burns
 * (thrust held and fuel left), which the renderer and audio both read.
 */
export function stepShip(ship, controls, dt) {
  ship.angle += controls.rotate * SHIP.rotateSpeed * dt;

  const burning = controls.thrust && ship.fuel > 0;
  ship.thrusting = burning;
  ship.braking = controls.brake;
  if (burning) {
    const fade = Math.max(0, 1 - shipSpeed(ship) / (SHIP.maxSpeed * 1.35));
    ship.vx += Math.cos(ship.angle) * SHIP.thrustAccel * fade * dt;
    ship.vy += Math.sin(ship.angle) * SHIP.thrustAccel * fade * dt;
    ship.fuel = Math.max(0, ship.fuel - SHIP.fuelPerThrustSecond * dt);
  }

  const damping = SHIP.driftDamping + (controls.brake ? SHIP.brakeDamping : 0);
  const keep = Math.max(0, 1 - damping * dt);
  ship.vx *= keep;
  ship.vy *= keep;

  ship.x += ship.vx * dt;
  ship.y += ship.vy * dt;

  ship.trail.push({ x: ship.x, y: ship.y });
  if (ship.trail.length > 90) ship.trail.shift();
  return burning;
}

/** Turn the ship's nose toward a world point; returns the signed angle left. */
export function angleToward(ship, x, y) {
  const wanted = Math.atan2(y - ship.y, x - ship.x);
  let diff = wanted - ship.angle;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  return diff;
}
