import { describe, expect, it, vi } from 'vitest';
import { GOALS, newlyMet, type RideReport } from '@src/game/goals';
import { createLens } from '@src/game/lens';
import { createQuality } from '@src/game/quality';
import { createRecords } from '@src/game/records';
import { createTimeWarp } from '@src/game/timeWarp';
import { createJudge } from '@src/score/judge';
import { formatNote, formatPoints, formatSeconds } from '@src/ui/dom';
import { type Ambience, createAmbience, mixAmbience } from '@src/world/ambience';

const STEP = 1 / 60;

describe('goals', () => {
  const report: RideReport = {
    tally: createJudge().tally,
    note: 0,
    stand: undefined,
    grabs: 0,
    tubesMade: 0,
    ambiences: ['couchant'],
  };

  it('asks nothing of a wave where nothing happened', () => {
    expect(newlyMet(report, new Set())).toEqual([]);
  });

  it('only announces the new ones', () => {
    const great = { ...report, stand: 'perfect', tubesMade: 1 } as const;
    expect(newlyMet(great, new Set()).map(({ id }) => id)).toEqual(['depart', 'tube']);
    expect(newlyMet(great, new Set(['depart'])).map(({ id }) => id)).toEqual(['tube']);
  });

  it('never uses the same name twice', () => {
    expect(new Set(GOALS.map(({ id }) => id)).size).toBe(GOALS.length);
  });
});

describe('records', () => {
  function fakeStorage(content: string | null = null) {
    let kept = content;
    return {
      getItem: () => kept,
      setItem(_key: string, value: string) {
        kept = value;
      },
    };
  }

  it('finds again what it wrote', () => {
    const storage = fakeStorage();
    createRecords(() => storage).update({ bestPoints: 4200, look: 'maeva' });
    expect(createRecords(() => storage).save).toMatchObject({ bestPoints: 4200, look: 'maeva' });
  });

  it('starts afresh from an unreadable save', () => {
    expect(createRecords(() => fakeStorage('{oops')).save.bestPoints).toBe(0);
    expect(createRecords(() => fakeStorage('null')).save.ambience).toBe('couchant');
  });

  it('works without any storage', () => {
    const records = createRecords(() => {
      throw new Error('Denied');
    });
    records.update({ rides: 3 });
    expect(records.save.rides).toBe(3);
  });
});

describe('time warp', () => {
  it('slows the game down, then gives it its speed back', () => {
    const warp = createTimeWarp();
    warp.slow(0.4, 0.8);
    for (let i = 0; i < 0.5 / STEP; i++) warp.update(STEP);
    expect(warp.scale).toBeCloseTo(0.4, 1);
    for (let i = 0; i < 2 / STEP; i++) warp.update(STEP);
    expect(warp.scale).toBeCloseTo(1, 2);
    warp.slow(0.4, 5);
    warp.update(STEP);
    warp.reset();
    expect(warp.scale).toBe(1);
  });
});

describe('quality', () => {
  const SIXTY = 1000 / 60;

  // Runs a machine that needs `draw(scale)` ms per image, behind a 60 Hz display.
  // Returns the share of images that came late.
  function run(
    quality: ReturnType<typeof createQuality>,
    seconds: number,
    draw: (scale: number) => number,
  ): number {
    let late = 0;
    let count = 0;
    let debt = 0;
    for (let time = 0; time < seconds * 1000; count++) {
      debt += Math.max(0, draw(quality.scale) - SIXTY);
      const missed = Math.floor(debt / SIXTY);
      debt -= missed * SIXTY;
      if (missed > 0) late++;
      quality.watch(SIXTY * (1 + missed));
      time += SIXTY * (1 + missed);
    }
    return late / count;
  }

  it('gives a strong card the full resolution', () => {
    const quality = createQuality();
    run(quality, 10, () => 8);
    expect(quality.scale).toBe(1);
  });

  it('finds the resolution that a weak card can hold, and stays there', () => {
    const quality = createQuality();
    const weak = (scale: number) => 5 + 24 * scale ** 2;
    run(quality, 60, weak);
    expect(run(quality, 180, weak)).toBeLessThan(0.02);
    expect(quality.scale).toBeGreaterThan(0.55);
    expect(quality.scale).toBeLessThan(0.72);
  });

  it('goes down to a limit', () => {
    const quality = createQuality();
    run(quality, 60, (scale) => 20 + 200 * scale ** 2);
    expect(quality.scale).toBe(0.5);
  });

  it('forgives hitches', () => {
    const quality = createQuality(1);
    let image = 0;
    run(quality, 60, (scale) => {
      expect(scale).toBe(1);
      return ++image % 40 === 0 ? 90 : 12;
    });
  });

  it('gets over a slowness that passes', () => {
    const quality = createQuality();
    run(quality, 6, () => 80);
    run(quality, 30, () => 12);
    expect(quality.scale).toBe(1);
  });

  it('keeps a fine picture on a display that is slow by itself', () => {
    for (const pace of [20, 2 * SIXTY]) {
      const quality = createQuality();
      for (let i = 0; i < 900; i++) quality.watch(pace);
      const { scale } = quality;
      expect(scale).toBeGreaterThanOrEqual(0.85);
      for (let i = 0; i < 1800; i++) quality.watch(pace);
      expect(quality.scale).toBe(1);
    }
  });

  it('ignores a hidden tab', () => {
    const quality = createQuality(1);
    for (let i = 0; i < 500; i++) quality.watch(1000);
    expect(quality.scale).toBe(1);
  });
});

describe('lens', () => {
  function openLens() {
    const look = { drops: 0, underwater: 0, fade: 0 };
    return { look, lens: createLens(look) };
  }

  it('cuts in the dark, once', () => {
    const { look, lens } = openLens();
    for (let i = 0; i < 60; i++) lens.update(STEP);
    expect(look.fade).toBe(0);
    const action = vi.fn(() => expect(look.fade).toBeGreaterThan(0.9));
    lens.cut(action);
    for (let i = 0; i < 90; i++) lens.update(STEP);
    expect(action).toHaveBeenCalledOnce();
    expect(look.fade).toBe(0);
  });

  it('dries after a splash, and dives and surfaces', () => {
    const { look, lens } = openLens();
    lens.wet(1);
    lens.dive(true);
    lens.update(STEP);
    expect(look.drops).toBeGreaterThan(0.9);
    for (let i = 0; i < 180; i++) lens.update(STEP);
    expect(look.drops).toBe(0);
    expect(look.underwater).toBe(1);
    lens.dive(false);
    lens.update(STEP);
    expect(look.underwater).toBe(0);
  });
});

describe('numbers on screen', () => {
  it('writes them the French way', () => {
    expect(formatPoints(12345.6).replace(/\s/g, ' ')).toBe('12 346');
    expect(formatNote(7.5)).toBe('7,50');
    expect(formatSeconds(3.84)).toBe('3,8 s');
  });
});

describe('ambience', () => {
  const rounded = (ambience: Ambience) =>
    JSON.stringify(ambience, (_key, value: unknown) =>
      typeof value === 'number' ? Math.round(value * 1e6) : value,
    );

  it('starts from one sky and arrives at the other', () => {
    expect(rounded(mixAmbience('aube', 'nuit', 0))).toBe(rounded(createAmbience('aube')));
    expect(rounded(mixAmbience('aube', 'nuit', 1))).toBe(rounded(createAmbience('nuit')));
  });

  it('keeps the sun or the moon above the horizon on the way', () => {
    const skies = ['aube', 'zenith', 'couchant', 'nuit'] as const;
    for (const from of skies) {
      for (const to of skies) {
        for (let k = 0; k <= 1; k += 0.1) {
          expect(mixAmbience(from, to, k).sunDirection.y).toBeGreaterThan(0.05);
        }
      }
    }
  });
});
