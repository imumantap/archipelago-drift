// Deterministic seeded random numbers (mulberry32). The same seed always
// builds the same archipelago, so screenshots and replays match exactly.

export function createRandom(seed) {
  let state = (seed >>> 0) || 1;
  function nextFloat() {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  return {
    nextFloat,
    range(min, max) {
      return min + nextFloat() * (max - min);
    },
    int(min, max) {
      return Math.floor(min + nextFloat() * (max - min + 1));
    },
    pick(list) {
      return list[Math.floor(nextFloat() * list.length)];
    },
    chance(probability) {
      return nextFloat() < probability;
    },
  };
}

const NAME_OPENINGS = ['Te', 'On', 'Va', 'Ke', 'Lu', 'Mar', 'Sel', 'Tor', 'Ith', 'Bre', 'Cal', 'No', 'Rhu', 'Es', 'Wil', 'Aza'];
const NAME_MIDDLES = ['ra', 'di', 'lo', 'mi', 'ta', 've', 'sa', 'kor', 'an', 'el', 'ur', 'is'];
const NAME_ENDINGS = ['lis', 'ne', 'ra', 'th', 'os', 'ia', 'ek', 'un', 'ara', 'is', 'or', 'a'];

/** A pronounceable original star-system name, e.g. "Teralis". */
export function inventSystemName(random) {
  return random.pick(NAME_OPENINGS) + random.pick(NAME_MIDDLES) + random.pick(NAME_ENDINGS);
}

const SITE_WORDS = ['Reach', 'Shoal', 'Anchorage', 'Drift', 'Lookout', 'Hollow', 'Garden', 'Vault', 'Crossing', 'Mirror', 'Tide', 'Lantern'];

/** A chart name for a site inside a system, e.g. "Teralis Lantern". */
export function inventSiteName(random, systemName) {
  return systemName + ' ' + random.pick(SITE_WORDS);
}
