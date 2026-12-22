import { Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { chopAt } from '@src/wave/chop';
import { createCrestMap, CREST, type CrestSettings, sampleCrest } from '@src/wave/crest';
import { buildProfileTable, PHASE, PROFILE, sampleProfile } from '@src/wave/profile';
import {
  createSurfacePoint,
  createWaveSurface,
  hollowCenter,
  waterHeight,
} from '@src/wave/surface';

const profile = buildProfileTable();
const settings: CrestSettings = {
  height: 5,
  mouth: 8,
  tube: 12,
  wall: 1,
  bowl: 1.5,
  offset: 0,
  travel: 0,
};

function place(phase: number, skin: number): { z: number; y: number } {
  const [z, y] = sampleProfile(profile, phase, skin, new Float32Array(4));
  return { z, y };
}

function crestWith(changes: Partial<CrestSettings> = {}) {
  const crest = createCrestMap(profile);
  crest.update({ ...settings, ...changes });
  return crest;
}

describe('wave profile', () => {
  it('only holds finite numbers', () => {
    expect(profile.data.every(Number.isFinite)).toBe(true);
  });

  it('throws the lip over the trough, then lands it on the water', () => {
    expect(place(PHASE.steep, PROFILE.tip).z).toBeGreaterThan(place(PHASE.steep, 5).z);
    expect(place(PHASE.pitching, PROFILE.tip).z).toBeLessThan(place(PHASE.pitching, 5).z);
    expect(place(PHASE.pitching, PROFILE.tip).y).toBeGreaterThan(0.3);
    expect(place(PHASE.landing, PROFILE.tip).y).toBeLessThan(0.15);
  });

  it('moves smoothly from one phase to the next', () => {
    for (let phase = 0; phase < 12; phase += 0.125) {
      for (let skin = 0; skin < 19; skin += 0.5) {
        const a = place(phase, skin);
        const b = place(phase + 0.125, skin);
        expect(Math.hypot(a.z - b.z, a.y - b.y)).toBeLessThan(0.3);
      }
    }
  });
});

describe('crest', () => {
  it('starts throwing at the origin and lands behind the mouth', () => {
    const { data } = crestWith();
    expect(Math.abs(sampleCrest(data, 0, 0) - PHASE.feathering)).toBeLessThan(0.45);
    expect(Math.abs(sampleCrest(data, -settings.mouth, 0) - PHASE.landing)).toBeLessThan(0.45);
    expect(sampleCrest(data, CREST.max, 0)).toBeLessThan(PHASE.shoulder);
    expect(sampleCrest(data, CREST.min, 0)).toBeGreaterThan(PHASE.bore);
  });

  it('leaves the bumps in the water while the break moves on', () => {
    const before = crestWith({ travel: 40 });
    const after = crestWith({ travel: 50 });
    for (const u of [12, 20, 31]) {
      expect(sampleCrest(after.data, u, 1)).toBeCloseTo(sampleCrest(before.data, u + 10, 1), 1);
    }
  });
});

describe('wave surface', () => {
  const wave = createWaveSurface(profile, crestWith());
  const point = createSurfacePoint();

  it('gives a square frame everywhere a surfer can go', () => {
    for (let u = -9; u < 40; u += 1.7) {
      for (let skin = 2; skin < 12; skin += 0.7) {
        const { along, up, normal } = wave.sample(u, skin, point);
        for (const axis of [along, up, normal]) expect(axis.length()).toBeCloseTo(1, 5);
        expect(along.dot(up)).toBeCloseTo(0, 5);
        expect(up.dot(normal)).toBeCloseTo(0, 5);
        expect(along.x).toBeGreaterThan(0.5);
      }
    }
  });

  it('points out of the water on the face', () => {
    expect(wave.sample(14, 6, point).normal.y).toBeGreaterThan(0);
    expect(wave.sample(14, 6, point).normal.z).toBeLessThan(0);
  });

  it('finds the height of the face from the plan', () => {
    for (const skin of [4, 6, 8]) {
      const { x, y, z } = wave.sample(25, skin, point).position;
      expect(Math.abs(waterHeight(wave, x, z) - y)).toBeLessThan(0.25);
    }
  });

  // Heights of the skin above a point of the plan, between the trough and the tip of the lip.
  function heightsAt(u: number, z: number): number[] {
    const heights: number[] = [];
    let last = wave.sample(u, PROFILE.trough, point).position.clone();
    for (let skin = PROFILE.trough + 0.1; skin <= PROFILE.tip; skin += 0.1) {
      const next = wave.sample(u, skin, point).position.clone();
      if ((last.z - z) * (next.z - z) <= 0) heights.push((last.y + next.y) / 2);
      last = next;
    }
    return heights;
  }

  it('leaves room for a crouched surfer in the barrel', () => {
    for (const u of [-9, -12, -15, -18]) {
      const { y, z } = wave.sample(u, 5.8, point).position;
      expect(Math.max(...heightsAt(u, z)) - y).toBeGreaterThan(1.3);
    }
  });

  it('finds the middle of the hollow, between the floor and the ceiling', () => {
    const center = new Vector3();
    for (const u of [-4, -8, -12, -16]) {
      hollowCenter(wave, u, center);
      const heights = heightsAt(u, center.z);
      expect(center.y - Math.min(...heights)).toBeGreaterThan(0.4);
      expect(Math.max(...heights) - center.y).toBeGreaterThan(0.4);
    }
  });
});

describe('chop', () => {
  it('rocks the open water and leaves the face clean', () => {
    const highest = (z: number) =>
      Math.max(...Array.from({ length: 400 }, (_, i) => Math.abs(chopAt(i * 0.7, i * 0.3, z, i))));
    expect(highest(-30)).toBeGreaterThan(0.2);
    expect(highest(-30)).toBeLessThan(0.45);
    expect(highest(0)).toBeLessThan(0.01);
  });
});
