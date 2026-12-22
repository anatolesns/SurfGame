import { modulo, saturate } from '@src/core/math';
import { COAST_PERIOD, coastDelta } from './coast';

// Crest line drawn by hand: [landmark x, z, altitude]. Erosion only adds the details.
export interface Crest {
  // Horizontal distance from the crest line to the foot of the slope.
  reach: number;
  points: readonly (readonly [number, number, number])[];
}

// Peaks lost in the haze behind the front range, where it opens.
export const BACK_CRESTS: readonly Crest[] = [
  {
    reach: 400,
    points: [
      [2300, -1710, 140],
      [2470, -1690, 390],
      [2610, -1660, 620],
      [2690, -1645, 790],
      [2770, -1655, 600],
      [2930, -1690, 470],
      [3080, -1660, 610],
      [3190, -1640, 740],
      [3280, -1655, 560],
      [3480, -1690, 420],
      [3640, -1660, 600],
      [3760, -1640, 780],
      [3850, -1660, 570],
      [4040, -1700, 380],
      [4210, -1680, 480],
      [4400, -1700, 280],
      [4680, -1710, 120],
    ],
  },
  {
    reach: 250,
    points: [
      [2690, -1645, 790],
      [2650, -1500, 400],
      [2620, -1360, 130],
    ],
  },
  {
    reach: 250,
    points: [
      [3190, -1640, 740],
      [3230, -1500, 380],
      [3260, -1360, 130],
    ],
  },
  {
    reach: 250,
    points: [
      [3760, -1640, 780],
      [3710, -1490, 390],
      [3690, -1360, 130],
    ],
  },
];

export const FRONT_CRESTS: readonly Crest[] = [
  // Low green hills behind the village: the title needs a clean sky there.
  {
    reach: 330,
    points: [
      [60, -990, 100],
      [280, -1040, 130],
      [520, -1010, 150],
      [760, -930, 210],
      [900, -1010, 280],
    ],
  },
  {
    reach: 230,
    points: [
      [760, -930, 210],
      [840, -700, 150],
      [870, -500, 70],
    ],
  },
  // Waterfall amphitheatre.
  {
    reach: 330,
    points: [
      [900, -1010, 280],
      [980, -1050, 310],
      [1080, -1130, 300],
      [1200, -1150, 320],
      [1330, -1100, 310],
      [1420, -1020, 370],
    ],
  },
  {
    reach: 210,
    points: [
      [980, -1050, 310],
      [1000, -830, 250],
      [1010, -620, 130],
    ],
  },
  {
    reach: 210,
    points: [
      [1420, -1020, 370],
      [1385, -820, 270],
      [1360, -620, 140],
    ],
  },
  // Twin peaks.
  {
    reach: 380,
    points: [
      [1420, -1020, 370],
      [1500, -960, 330],
      [1570, -930, 560],
      [1610, -925, 640],
      [1660, -930, 470],
      [1760, -970, 330],
      [1900, -980, 270],
      [2020, -950, 400],
      [2110, -930, 610],
      [2160, -925, 720],
      [2200, -930, 640],
      [2260, -960, 430],
      [2370, -1010, 300],
      [2480, -1060, 160],
    ],
  },
  {
    reach: 240,
    points: [
      [1610, -925, 640],
      [1575, -760, 310],
      [1530, -590, 140],
    ],
  },
  {
    reach: 230,
    points: [
      [1660, -930, 470],
      [1720, -740, 260],
      [1760, -580, 120],
    ],
  },
  {
    reach: 250,
    points: [
      [2110, -930, 610],
      [2060, -740, 330],
      [2010, -570, 150],
    ],
  },
  {
    reach: 250,
    points: [
      [2200, -930, 640],
      [2240, -740, 330],
      [2290, -590, 130],
    ],
  },
  // Open valley behind the palm point.
  {
    reach: 260,
    points: [
      [2480, -1060, 160],
      [2650, -1120, 110],
      [2800, -1040, 200],
      [2930, -940, 360],
    ],
  },
  {
    reach: 330,
    points: [
      [2930, -940, 360],
      [3060, -900, 470],
      [3180, -890, 400],
      [3290, -900, 560],
      [3400, -910, 410],
      [3520, -930, 460],
      [3640, -970, 250],
      [3760, -980, 170],
      [3930, -930, 260],
      [4080, -960, 190],
      [4200, -960, 300],
    ],
  },
  // Cathedral cliffs, straight into the sea.
  {
    reach: 185,
    points: [
      [2940, -620, 130],
      [3000, -580, 220],
      [3040, -565, 320],
      [3085, -555, 190],
      [3130, -535, 240],
      [3170, -520, 410],
      [3215, -525, 230],
      [3265, -525, 300],
      [3310, -520, 460],
      [3360, -540, 260],
      [3420, -560, 220],
      [3455, -570, 350],
      [3500, -590, 200],
      [3560, -640, 110],
    ],
  },
  {
    reach: 220,
    points: [
      [3310, -520, 460],
      [3290, -720, 300],
      [3290, -900, 560],
    ],
  },
  // Lighthouse headland.
  {
    reach: 200,
    points: [
      [3930, -930, 260],
      [3950, -680, 170],
      [3958, -470, 80],
      [3960, -370, 50],
    ],
  },
  // Lone volcanic tower.
  {
    reach: 360,
    points: [
      [4200, -960, 300],
      [4310, -930, 370],
      [4370, -915, 590],
      [4430, -910, 640],
      [4490, -915, 600],
      [4550, -930, 390],
      [4680, -970, 230],
      [4780, -945, 260],
    ],
  },
  // Cluster of spires, like Ua Pou.
  {
    reach: 215,
    points: [
      [4760, -950, 240],
      [4815, -930, 430],
      [4860, -930, 270],
      [4910, -905, 560],
      [4960, -920, 310],
      [5015, -930, 480],
      [5060, -950, 250],
      [5120, -960, 340],
      [5190, -980, 180],
      [5290, -990, 110],
    ],
  },
  {
    reach: 190,
    points: [
      [4910, -905, 560],
      [4890, -740, 230],
      [4880, -610, 90],
    ],
  },
  {
    reach: 230,
    points: [
      [4370, -915, 590],
      [4330, -740, 260],
      [4300, -590, 120],
    ],
  },
  {
    reach: 230,
    points: [
      [4490, -915, 600],
      [4560, -740, 250],
      [4600, -600, 110],
    ],
  },
];

// Polynomial smooth maximum, blending over `k` meters.
function smoothMax(a: number, b: number, k: number): number {
  const h = Math.max(k - Math.abs(a - b), 0) / k;
  return Math.max(a, b) + (h * h * k) / 4;
}

interface Segment {
  x: number;
  z: number;
  height: number;
  // From one end to the other.
  dx: number;
  dz: number;
  rise: number;
  reach: number;
}

const BINS = 52;

// Altitude of the massifs before erosion, 0 on the plain.
export function createMassifs(crests: readonly Crest[]): (x: number, z: number) => number {
  // Segments sorted by the slices of coast they reach.
  const bins: Segment[][] = Array.from({ length: BINS }, () => []);
  const width = COAST_PERIOD / BINS;
  for (const { reach, points } of crests) {
    for (let i = 1; i < points.length; i++) {
      const [x, z, height] = points[i - 1];
      const [nextX, nextZ, nextHeight] = points[i];
      const segment = {
        x,
        z,
        height,
        dx: nextX - x,
        dz: nextZ - z,
        rise: nextHeight - height,
        reach,
      };
      const last = Math.floor((Math.max(x, nextX) + reach) / width);
      for (let bin = Math.floor((Math.min(x, nextX) - reach) / width); bin <= last; bin++) {
        bins[modulo(bin, BINS)].push(segment);
      }
    }
  }

  return (x, z) => {
    let result = 0;
    for (const segment of bins[Math.floor(modulo(x, COAST_PERIOD) / width) % BINS]) {
      const { dx, dz, reach } = segment;
      const px = coastDelta(x, segment.x);
      const pz = z - segment.z;
      const k = saturate((px * dx + pz * dz) / (dx * dx + dz * dz));
      const distance = Math.hypot(px - dx * k, pz - dz * k);
      if (distance >= reach) continue;
      const fall = 1 - distance / reach;
      const height = (segment.height + segment.rise * k) * fall * (0.35 + 0.65 * fall);
      result = smoothMax(result, height, 24);
    }
    return result;
  };
}
