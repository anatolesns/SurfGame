import { clamp, damp, lerp, smoothstep } from '@src/core/math';
import { createRandom, type Random, randomBetween } from '@src/core/random';
import { type CrestSettings } from '@src/wave/crest';

export type SectionKind = 'open' | 'hollow' | 'ramp' | 'race';

interface SectionShape {
  // Speed of the break relative to the base speed.
  pace: number;
  height: number;
  mouth: number;
  tube: number;
  wall: number;
  seconds: readonly [min: number, max: number];
}

const SECTIONS: Record<SectionKind, SectionShape> = {
  // A long friendly wall for carving.
  open: { pace: 0.96, height: 1, mouth: 7, tube: 5, wall: 1.25, seconds: [5, 8] },
  // The break catches up and throws far: barrel time.
  hollow: { pace: 1.1, height: 1.08, mouth: 9, tube: 15, wall: 0.95, seconds: [6, 9] },
  // A steep peak that sends the board flying.
  ramp: { pace: 1, height: 1.14, mouth: 6.5, tube: 5, wall: 0.85, seconds: [4, 6] },
  // Pump or be left behind.
  race: { pace: 1.17, height: 0.96, mouth: 8, tube: 8, wall: 1.5, seconds: [3.5, 5] },
};

// Sections in a row without a barrel: nobody waits longer for the best part.
const LONGEST_WAIT = 2;

const FOLLOW_UPS: Record<SectionKind, readonly SectionKind[]> = {
  open: ['hollow', 'ramp', 'hollow', 'race'],
  hollow: ['open', 'ramp', 'open'],
  ramp: ['open', 'hollow', 'race'],
  race: ['hollow', 'open'],
};

export interface WaveDirector {
  readonly section: SectionKind;
  // Seconds left before the next section.
  readonly remaining: number;
  // Speed of the break along the coast, in m/s.
  readonly speed: number;
  // Speed of a surfer who lets the wave do all the work. It falls behind as the ride goes on.
  readonly cruise: number;
  // How fast the barrel closes in on whoever stays inside, in m/s2 per second.
  readonly squeeze: number;
  readonly settings: CrestSettings;
  // `phase` is the place of the surfer on the wave.
  update(dt: number, phase: number): void;
}

export interface DirectorOptions {
  seed: number;
  // 0 = gentle all along, 1 = regular progression.
  challenge: number;
  // Height of the wave at the start, before it grows to its normal size.
  swell: number;
}

function pickNext(current: SectionKind, random: Random): SectionKind {
  const options = FOLLOW_UPS[current];
  return options[Math.floor(random() * options.length)];
}

export function createWaveDirector({ seed, challenge, swell }: DirectorOptions): WaveDirector {
  const random = createRandom(seed);
  let section: SectionKind = 'open';
  const { mouth, tube, wall } = SECTIONS[section];
  const settings: CrestSettings = {
    height: swell,
    mouth,
    tube,
    wall,
    bowl: 1.5,
    offset: 0,
    travel: 0,
  };
  let remaining = randomBetween(random, ...SECTIONS[section].seconds);
  let waited = LONGEST_WAIT;
  let speed = 8.6;
  let cruise = 9.3;
  let squeeze = 0;
  let time = 0;

  return {
    get section() {
      return section;
    },
    get remaining() {
      return remaining;
    },
    get speed() {
      return speed;
    },
    get cruise() {
      return cruise;
    },
    get squeeze() {
      return squeeze;
    },
    settings,
    update(dt, phase) {
      time += dt;
      remaining -= dt;
      if (remaining <= 0) {
        section = waited >= LONGEST_WAIT ? 'hollow' : pickNext(section, random);
        waited = section === 'hollow' ? 0 : waited + 1;
        remaining = randomBetween(random, ...SECTIONS[section].seconds);
      }
      const shape = SECTIONS[section];
      const effort = challenge * clamp(time / 170, 0, 1.25);
      // The gentle mode softens the contrasts between sections.
      const pace = lerp(1, shape.pace, 0.55 + 0.45 * challenge);
      const base = lerp(8.7, 12.4, effort);
      // At first the break waits a little for whoever gets caught up.
      const mercy = 0.18 * smoothstep(4, 6.2, phase) * (1 - challenge * smoothstep(20, 80, time));
      speed = damp(speed, base * pace * (1 - mercy), 1.1, dt);
      const demand = smoothstep(14, 105, time) + 0.35 * clamp((time - 105) / 60, 0, 1);
      cruise = base * lerp(1.09, 0.84, challenge * demand);
      squeeze = lerp(0.1, 0.5, challenge * demand);
      settings.height = damp(settings.height, lerp(4.4, 5.5, effort) * shape.height, 0.7, dt);
      settings.mouth = damp(settings.mouth, shape.mouth, 0.9, dt);
      settings.tube = damp(settings.tube, shape.tube * lerp(1.1, 0.85, effort), 0.8, dt);
      settings.wall = damp(settings.wall, shape.wall, 0.8, dt);
      settings.travel += speed * dt;
    },
  };
}
