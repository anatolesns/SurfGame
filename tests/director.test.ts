import { describe, expect, it } from 'vitest';
import { createWaveDirector, type SectionKind, type WaveDirector } from '@src/wave/director';

const STEP = 1 / 30;

function open(seed: number, challenge = 1): WaveDirector {
  return createWaveDirector({ seed, challenge, swell: 4.4 });
}

function run(director: WaveDirector, seconds: number, phase = 3, watch?: () => void): void {
  for (let time = 0; time < seconds; time += STEP) {
    director.update(STEP, phase);
    watch?.();
  }
}

function sectionsOf(seed: number): SectionKind[] {
  const director = open(seed);
  const sections: SectionKind[] = [];
  run(director, 90, 3, () => {
    if (sections.at(-1) !== director.section) sections.push(director.section);
  });
  return sections;
}

describe('wave director', () => {
  it('starts with an open face, and replays a seed', () => {
    expect(sectionsOf(4)[0]).toBe('open');
    expect(sectionsOf(4)).toEqual(sectionsOf(4));
    expect(sectionsOf(4)).not.toEqual(sectionsOf(5));
  });

  it('brings a barrel right after the start, and keeps them coming', () => {
    for (const seed of [1, 2, 3, 4, 5, 6]) {
      const sections = sectionsOf(seed);
      expect(sections[1]).toBe('hollow');
      for (let i = 0; i + 3 <= sections.length; i++) {
        expect(sections.slice(i, i + 3)).toContain('hollow');
      }
    }
  });

  it('offers every kind of section within a minute and a half', () => {
    const met = new Set([1, 2, 3].flatMap(sectionsOf));
    expect([...met].sort()).toEqual(['hollow', 'open', 'race', 'ramp']);
  });

  it('gets faster, bigger and less generous as the ride goes on', () => {
    const director = open(1);
    run(director, 10);
    const { speed, cruise } = director;
    const { height } = director.settings;
    run(director, 140);
    expect(director.speed).toBeGreaterThan(speed);
    expect(director.settings.height).toBeGreaterThan(height * 0.95);
    expect(director.cruise / director.speed).toBeLessThan(cruise / speed);
  });

  it('lets whoever takes a stroll keep up without effort', () => {
    const director = open(1, 0.2);
    let ahead = 0;
    let steps = 0;
    run(director, 180, 3, () => {
      ahead += director.cruise / director.speed;
      steps++;
    });
    expect(ahead / steps).toBeGreaterThan(1);
  });

  it('waits for late surfers at first, not later', () => {
    const slowdown = (after: number) => {
      const [late, early] = [open(2), open(2)];
      for (const director of [late, early]) run(director, after);
      run(late, 4, 6.4);
      run(early, 4, 3);
      return early.speed - late.speed;
    };
    expect(slowdown(6)).toBeGreaterThan(0.8);
    expect(slowdown(100)).toBeLessThan(0.05);
  });
});
