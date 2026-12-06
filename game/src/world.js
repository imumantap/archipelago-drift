// The archipelago itself: seeded generation of star systems, planets,
// stations, ancient sites and hazards, plus the rules that step the whole
// voyage forward — scanning, discoveries, docking, damage, winning, losing.

import { WORLD, SHIP, SCAN, ECONOMY, HAZARD } from './config.js';
import { createRandom, inventSystemName, inventSiteName } from './random.js';
import { createShip, stepShip, shipSpeed } from './ship.js';

export const SITE_PLANET = 'planet';
export const SITE_STATION = 'station';
export const SITE_ANCIENT = 'ancient';
export const SITE_ASTEROID = 'asteroid';

const PLANET_HUES = [18, 38, 95, 150, 190, 215, 260, 305, 335];
const DISCOVERY_TEXT = {
  data: 'Survey data recorded',
  ore: 'Rich ore seams charted',
  relic: 'ANCIENT RELIC recovered',
  hint: 'Star-chart fragment decoded',
  cache: 'Abandoned fuel cache found',
  life: 'Microbial life in the shallows',
  ruins: 'Ruins of the First Surveyors',
  storm: 'Storm pattern logged',
};

function distance(a, b) {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

/** Build a fresh archipelago from a seed. Same seed, same chart, always. */
export function createWorld(seed) {
  const random = createRandom(seed);
  const systems = [];
  let guard = 0;
  while (systems.length < WORLD.systemCount && guard < 4000) {
    guard += 1;
    const candidate = {
      id: systems.length,
      name: inventSystemName(random),
      x: random.range(500, WORLD.size - 500),
      y: random.range(500, WORLD.size - 500),
      hue: random.pick(PLANET_HUES),
      mapped: false,
    };
    if (systems.every((s) => distance(s, candidate) >= WORLD.systemMinGap)) systems.push(candidate);
  }

  const sites = [];
  const addSite = (system, kind, extra) => {
    const angle = random.range(0, Math.PI * 2);
    const orbit = random.range(WORLD.siteOrbitMin, WORLD.siteOrbitMax);
    const site = Object.assign({
      id: sites.length,
      systemId: system.id,
      kind,
      name: inventSiteName(random, system.name),
      x: system.x + Math.cos(angle) * orbit,
      y: system.y + Math.sin(angle) * orbit,
      radius: kind === SITE_PLANET ? random.range(46, 78) : random.range(26, 40),
      hue: random.pick(PLANET_HUES),
      scanned: false,
      mined: false,
      discovery: null,
    }, extra || {});
    sites.push(site);
    return site;
  };

  for (const system of systems) {
    const planets = random.int(2, 3);
    for (let i = 0; i < planets; i += 1) addSite(system, SITE_PLANET);
    if (random.chance(0.55)) addSite(system, SITE_ASTEROID);
  }
  // Stations: roughly one per three systems, spread by picking distant systems.
  const byFar = [...systems].sort((a, b) => (a.x + a.y) - (b.x + b.y));
  for (let i = 0; i < byFar.length; i += 3) addSite(byFar[i], SITE_STATION);
  // Ancient sites hold the five relics; put them in far-flung systems.
  const farSystems = [...systems].sort((a, b) => distance(b, systems[0]) - distance(a, systems[0]));
  for (let i = 0; i < WORLD.relicCount; i += 1) {
    addSite(farSystems[i % farSystems.length], SITE_ANCIENT, { holdsRelic: true });
  }
  // A few extra ancient sites hold only lore, so not every ruin pays off.
  addSite(farSystems[farSystems.length - 1], SITE_ANCIENT, { holdsRelic: false });
  addSite(farSystems[farSystems.length - 2], SITE_ANCIENT, { holdsRelic: false });

  const hazards = [];
  for (let i = 0; i < WORLD.hazardFieldCount; i += 1) {
    hazards.push({
      kind: 'asteroid-field',
      x: random.range(300, WORLD.size - 300),
      y: random.range(300, WORLD.size - 300),
      radius: random.range(190, 320),
      seed: random.int(1, 99999),
    });
  }
  for (let i = 0; i < WORLD.stormCount; i += 1) {
    hazards.push({
      kind: 'solar-storm',
      x: random.range(400, WORLD.size - 400),
      y: random.range(400, WORLD.size - 400),
      radius: random.range(240, 360),
      vx: random.range(-1, 1) * HAZARD.stormDriftSpeed,
      vy: random.range(-1, 1) * HAZARD.stormDriftSpeed,
      seed: random.int(1, 99999),
    });
  }

  const home = systems[0];
  const state = {
    seed,
    random,
    systems,
    sites,
    hazards,
    ship: createShip(home.x + 140, home.y + 120),
    credits: ECONOMY.startCredits,
    relics: 0,
    clock: 0,
    status: 'playing', // 'playing' | 'won' | 'lost'
    loseReason: '',
    log: [],
    scan: null,        // {siteId, progress, seconds} while scanning or mining
    scanResult: null,  // last completed scan, shown in the scan panel
    dockedAt: null,    // station site id while docked
    upgrades: { tank: false, hull: false, scanner: false, cargo: false },
    waypoint: null,
    hintSystemId: null,
    strandedTimer: 0,
    events: [],        // one-step signals for audio: 'discovery', 'damage', ...
  };
  logDiscovery(state, 'Survey begun at ' + home.name + '. Map every system, recover 5 relics.');
  return state;
}

export function logDiscovery(state, text) {
  const day = Math.floor(state.clock / 150) + 1;
  state.log.push({ day, text });
  if (state.log.length > 60) state.log.shift();
}

export function nearestSite(state, kinds) {
  let best = null;
  let bestDist = Infinity;
  for (const site of state.sites) {
    if (kinds && !kinds.includes(site.kind)) continue;
    const d = distance(state.ship, site);
    if (d < bestDist) { bestDist = d; best = site; }
  }
  return best ? { site: best, dist: bestDist } : null;
}

/** The nearest site of the given kinds inside scan/dock range, or null. */
export function nearestWithinRange(state, kinds) {
  let best = null;
  let bestDist = Infinity;
  for (const site of state.sites) {
    if (kinds && !kinds.includes(site.kind)) continue;
    const d = distance(state.ship, site);
    if (d <= SCAN.range + site.radius && d < bestDist) { bestDist = d; best = site; }
  }
  return best;
}

/** The nearest site in range that still has something to scan or mine. */
export function nearestScannable(state) {
  let best = null;
  let bestDist = Infinity;
  for (const site of state.sites) {
    if (site.kind === SITE_STATION) continue;
    const mineable = site.scanned && site.discovery === 'ore' && !site.mined;
    if (site.scanned && !mineable) continue;
    const d = distance(state.ship, site);
    if (d <= SCAN.range + site.radius && d < bestDist) { bestDist = d; best = site; }
  }
  return best;
}

export function mappedCount(state) {
  return state.systems.filter((s) => s.mapped).length;
}

function scanSecondsFor(state) {
  return state.upgrades.scanner ? SCAN.upgradedSeconds : SCAN.baseSeconds;
}

/** What a finished scan of this site turns up. Deterministic per site. */
function discoveryFor(state, site) {
  if (site.kind === SITE_ANCIENT && site.holdsRelic) return 'relic';
  if (site.kind === SITE_ASTEROID) return 'ore';
  const roll = (site.id * 37 + state.seed * 11) % 100;
  if (roll < 34) return 'data';
  if (roll < 52) return 'ore';
  if (roll < 66) return 'hint';
  if (roll < 78) return 'cache';
  if (roll < 90) return 'life';
  return 'ruins';
}

function completeScan(state, site) {
  site.scanned = true;
  const system = state.systems[site.systemId];
  if (system && !system.mapped) {
    system.mapped = true;
    logDiscovery(state, 'System charted: ' + system.name + ' (' + mappedCount(state) + '/' + state.systems.length + ')');
  }
  const kind = discoveryFor(state, site);
  site.discovery = kind;
  const ship = state.ship;
  let detail = '';
  if (kind === 'relic') {
    state.relics += 1;
    detail = 'Relic ' + state.relics + ' of ' + WORLD.relicCount + ' secured. Stations pay ' + ECONOMY.relicBonus + ' cr to log it.';
    state.events.push('relic');
  } else if (kind === 'data') {
    const amount = 2 + (site.id % 3);
    ship.data += amount;
    detail = '+' + amount + ' survey data (sell at a station).';
  } else if (kind === 'ore') {
    detail = 'Hold E again to mine ore into cargo.';
  } else if (kind === 'hint') {
    const target = state.sites.find((s) => s.kind === SITE_ANCIENT && s.holdsRelic && !s.scanned);
    if (target) {
      state.hintSystemId = target.systemId;
      detail = 'A relic sleeps in the ' + state.systems[target.systemId].name + ' system.';
    } else {
      detail = 'The chart is already complete.';
    }
  } else if (kind === 'cache') {
    const fuel = Math.min(30, ship.fuelMax - ship.fuel);
    ship.fuel += fuel;
    detail = '+' + Math.round(fuel) + ' fuel siphoned from the cache.';
  } else if (kind === 'life') {
    ship.data += 3;
    detail = '+3 survey data. The shallows glow at night.';
  } else {
    ship.data += 1;
    detail = '+1 survey data. Someone mapped this shore long ago.';
  }
  state.scanResult = { siteName: site.name, headline: DISCOVERY_TEXT[kind], detail, at: state.clock };
  logDiscovery(state, site.name + ': ' + DISCOVERY_TEXT[kind] + '.');
  state.events.push('discovery');
}

function completeMining(state, site) {
  site.mined = true;
  const room = state.ship.cargoMax - state.ship.cargo;
  const mined = Math.max(0, Math.min(room, 6 + (site.id % 5)));
  state.ship.cargo += mined;
  state.scanResult = {
    siteName: site.name,
    headline: mined > 0 ? 'Ore mined' : 'Cargo hold full',
    detail: mined > 0 ? '+' + mined + ' ore in cargo. Sell at a station.' : 'Sell cargo at a station to make room.',
    at: state.clock,
  };
  logDiscovery(state, site.name + ': mined ' + mined + ' ore.');
  state.events.push('discovery');
}

/** Dock at a station: sell cargo and data, then the shop panel opens. */
export function dockAtStation(state, site) {
  state.dockedAt = site.id;
  const ship = state.ship;
  const earned = ship.data * ECONOMY.dataValue + ship.cargo * ECONOMY.oreValue;
  if (earned > 0) {
    state.credits += earned;
    logDiscovery(state, 'Docked at ' + site.name + ': sold survey goods for ' + earned + ' cr.');
    ship.data = 0;
    ship.cargo = 0;
  } else {
    logDiscovery(state, 'Docked at ' + site.name + '.');
  }
  state.events.push('dock');
}

export function buyStationService(state, key) {
  const ship = state.ship;
  if (key === 'fuel') {
    const need = Math.floor(ship.fuelMax - ship.fuel);
    const cost = Math.min(need, state.credits);
    if (cost <= 0) return 'Tank already full or no credits.';
    ship.fuel += cost;
    state.credits -= cost;
    return 'Refuelled +' + cost + ' for ' + cost + ' cr.';
  }
  if (key === 'repair') {
    const need = Math.floor(ship.hullMax - ship.hull);
    const affordable = Math.floor(state.credits / ECONOMY.repairPrice);
    const fixed = Math.min(need, affordable);
    if (fixed <= 0) return 'Hull sound or no credits.';
    ship.hull += fixed;
    state.credits -= fixed * ECONOMY.repairPrice;
    return 'Repaired +' + fixed + ' hull for ' + fixed * ECONOMY.repairPrice + ' cr.';
  }
  const upgrade = ECONOMY.upgrades[key];
  if (!upgrade || state.upgrades[key]) return 'Already fitted.';
  if (state.credits < upgrade.price) return 'Need ' + upgrade.price + ' cr for ' + upgrade.label + '.';
  state.credits -= upgrade.price;
  state.upgrades[key] = true;
  if (key === 'tank') ship.fuelMax += 60;
  if (key === 'hull') { ship.hullMax += 50; ship.hull += 50; }
  if (key === 'cargo') ship.cargoMax += 24;
  logDiscovery(state, 'Fitted ' + upgrade.label + ' at the station yard.');
  state.events.push('upgrade');
  return upgrade.label + ' fitted.';
}

function applyHazards(state, dt) {
  const ship = state.ship;
  let hurt = 0;
  for (const hazard of state.hazards) {
    if (hazard.kind === 'solar-storm') {
      hazard.x += hazard.vx * dt;
      hazard.y += hazard.vy * dt;
      if (hazard.x < 200 || hazard.x > WORLD.size - 200) hazard.vx *= -1;
      if (hazard.y < 200 || hazard.y > WORLD.size - 200) hazard.vy *= -1;
    }
    const d = distance(ship, hazard);
    if (d < hazard.radius) {
      if (hazard.kind === 'asteroid-field') {
        hurt += HAZARD.asteroidDamagePerSecond * dt * (shipSpeed(ship) > 200 ? 1.6 : 0.7);
      } else {
        const plate = state.upgrades.hull ? 0.45 : 1;
        hurt += HAZARD.stormDamagePerSecond * dt * plate;
        const push = Math.atan2(ship.y - hazard.y, ship.x - hazard.x);
        ship.vx += Math.cos(push) * HAZARD.stormPush * dt;
        ship.vy += Math.sin(push) * HAZARD.stormPush * dt;
      }
    }
  }
  if (hurt > 0) {
    ship.hull -= hurt;
    state.events.push('damage');
  }
}

function checkEndings(state) {
  const ship = state.ship;
  if (ship.hull <= 0) {
    state.status = 'lost';
    state.loseReason = 'The hull gave way among the shoals.';
    logDiscovery(state, 'Hull lost. The archipelago keeps its secrets.');
    return;
  }
  if (state.relics >= WORLD.relicCount && mappedCount(state) >= state.systems.length) {
    state.status = 'won';
    logDiscovery(state, 'Every system charted, every relic home. The archipelago is yours.');
    return;
  }
  // Stranded: no fuel, barely moving, and no station within reach.
  const station = nearestSite(state, [SITE_STATION]);
  const reachable = station && station.dist < 900;
  if (ship.fuel <= 0 && shipSpeed(ship) < 12 && !reachable && state.dockedAt === null) {
    state.strandedTimer += STEP_SECONDS;
    if (state.strandedTimer > 6) {
      state.status = 'lost';
      state.loseReason = 'Out of fuel, far from any station. A slow drift into the dark.';
      logDiscovery(state, 'Stranded with empty tanks. Rescue never came.');
    }
  } else {
    state.strandedTimer = 0;
  }
}

const STEP_SECONDS = 1 / 30;

/**
 * Advance the voyage one fixed step. `controls` comes from input.js (or the
 * screenshot autopilot): {thrust, rotate, brake, scanHeld, dockPressed,
 * buyKey}. Docking pauses flight; buying happens through buyStationService.
 */
export function stepWorld(state, controls, dt) {
  if (state.status !== 'playing') return;
  state.events = [];
  state.clock += dt;
  const ship = state.ship;

  if (state.dockedAt !== null) {
    ship.vx = 0; ship.vy = 0;
    if (controls.buyKey) {
      state.shopMessage = buyStationService(state, controls.buyKey);
    }
    if (controls.dockPressed) {
      state.dockedAt = null;
      state.shopMessage = '';
      logDiscovery(state, 'Undocked. Fair winds among the islands.');
    }
    return;
  }

  stepShip(ship, controls, dt);
  ship.x = Math.min(WORLD.size - 40, Math.max(40, ship.x));
  ship.y = Math.min(WORLD.size - 40, Math.max(40, ship.y));
  applyHazards(state, dt);

  const stationNear = nearestWithinRange(state, [SITE_STATION]);
  if (controls.dockPressed && stationNear) {
    dockAtStation(state, stationNear);
    return;
  }

  const scanTarget = nearestScannable(state);
  if (controls.scanHeld && scanTarget) {
    const site = scanTarget;
    const mining = site.scanned && site.discovery === 'ore' && !site.mined;
    if (!site.scanned || mining) {
      if (!state.scan || state.scan.siteId !== site.id) {
        state.scan = { siteId: site.id, progress: 0, seconds: mining ? SCAN.mineSeconds : scanSecondsFor(state), mining };
      }
      state.scan.progress += dt;
      state.events.push('scanning');
      if (state.scan.progress >= state.scan.seconds) {
        if (state.scan.mining) completeMining(state, site);
        else completeScan(state, site);
        state.scan = null;
      }
    }
  } else if (state.scan) {
    state.scan = null; // drifting out of range or letting go breaks the scan
  }

  checkEndings(state);
}

/** The site the ship could scan or dock with right now, for prompts. */
export function currentTarget(state) {
  return nearestWithinRange(state, null);
}
