// Archipelago Drift — balance constants. One place to tune the whole voyage:
// how big the archipelago is, how the ship flies, what scanning costs and pays,
// and what stations charge. Everything else reads from here.

export const WORLD = {
  size: 6400,            // the chart is size x size world units
  systemCount: 14,       // star systems ("islands") to map
  systemMinGap: 900,     // systems never spawn closer than this
  siteOrbitMin: 170,     // sites orbit their star between these radii
  siteOrbitMax: 420,
  relicCount: 5,         // ancient relics hidden at ancient sites
  hazardFieldCount: 7,   // asteroid fields scattered between systems
  stormCount: 4,         // solar storms that drift slowly
};

export const SHIP = {
  thrustAccel: 300,      // units per second squared while thrusting
  rotateSpeed: 2.7,      // radians per second
  driftDamping: 0.10,    // fraction of velocity shed per second (space is slippery)
  brakeDamping: 1.6,     // extra damping while braking
  maxSpeed: 460,         // soft cap: thrust fades as speed approaches this
  fuelTank: 100,
  hullMax: 100,
  cargoMax: 24,
  fuelPerThrustSecond: 1.35,
  radius: 16,
};

export const SCAN = {
  range: 300,            // ship must be this close to a site to scan it
  baseSeconds: 2.4,      // scan duration before scanner upgrades
  upgradedSeconds: 1.3,
  mineSeconds: 3.2,      // extra time to mine a scanned rich site
};

export const ECONOMY = {
  startCredits: 60,
  dataValue: 18,         // credits per unit of survey data sold at a station
  oreValue: 9,           // credits per unit of ore sold at a station
  relicBonus: 120,       // credits a station pays to log a recovered relic
  fuelPrice: 1,          // credits per fuel unit
  repairPrice: 2,        // credits per hull point
  upgrades: {
    tank:    { label: 'Reserve Tank',   price: 90,  blurb: '+60 fuel capacity' },
    hull:    { label: 'Plated Hull',    price: 110, blurb: '+50 hull, less storm damage' },
    scanner: { label: 'Deep Scanner',   price: 130, blurb: 'Faster scans, spots relics from afar' },
    cargo:   { label: 'Cargo Bay',      price: 70,  blurb: '+24 cargo space' },
  },
};

export const HAZARD = {
  asteroidDamagePerSecond: 7,
  stormDamagePerSecond: 5,
  stormPush: 90,         // storms shove the ship sideways
  stormDriftSpeed: 14,   // storms wander this fast
};

export const STEP = 1 / 30; // fixed simulation step, seconds

export const COLORS = {
  deepSpace: '#070b1d',
  panel: 'rgba(10, 18, 38, 0.82)',
  panelEdge: '#2e4a7a',
  ink: '#dce9ff',
  dim: '#8fa8cc',
  accent: '#ffd166',
  good: '#7be0a3',
  bad: '#ff7b7b',
  fuel: '#ffb454',
  hull: '#6fd3ff',
};
