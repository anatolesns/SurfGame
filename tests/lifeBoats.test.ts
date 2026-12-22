import { Box3, type BufferGeometry, Matrix4 } from 'three';
import { describe, expect, it } from 'vitest';
import { BUOY } from '@src/life/boats/buoy';
import { CATAMARAN } from '@src/life/boats/catamaran';
import { GUEST_DURATION, type GuestPose, poseGuest } from '@src/life/boats/guest';
import { JETSKI } from '@src/life/boats/jetski';
import { type BoatDesign } from '@src/life/boats/kit';
import { landmarkAhead, type LandmarkKind, planLandmarks } from '@src/life/boats/landmarks';
import { LINEUP } from '@src/life/boats/lineup';
import { POTI } from '@src/life/boats/poti';
import { VAA } from '@src/life/boats/vaa';

const DESIGNS: Record<LandmarkKind, BoatDesign> = {
  vaa: VAA,
  poti: POTI,
  catamaran: CATAMARAN,
  jetski: JETSKI,
  buoy: BUOY,
  lineup: LINEUP,
};

describe('landmarks', () => {
  const plans = [1, 2, 3, 23, 50].map(planLandmarks);

  it('space the boats out, lap after lap', () => {
    for (const { landmarks, period } of plans) {
      const boats = landmarks.filter(({ kind }) => kind !== 'lineup').map(({ x }) => x);
      [...boats.slice(1), boats[0] + period].forEach((x, i) => {
        expect(x - boats[i]).toBeGreaterThan(180);
        expect(x - boats[i]).toBeLessThan(350);
      });
    }
  });

  it('never show the same boat twice at once', () => {
    for (const { landmarks, period } of plans) {
      for (const a of landmarks) {
        for (const b of landmarks) {
          if (a === b || a.kind !== b.kind || a.kind === 'lineup') continue;
          const gap = Math.abs(a.x - b.x);
          expect(Math.min(gap, period - gap)).toBeGreaterThan(805);
        }
      }
    }
  });

  it('come back with the period, from the horizon', () => {
    const [{ landmarks, period }] = plans;
    const [first] = landmarks;
    expect(landmarkAhead(first, 0, period)).toBeCloseTo(first.x);
    expect(landmarkAhead(first, 40, period)).toBeCloseTo(first.x - 40);
    expect(landmarkAhead(first, 40 + period * 3, period)).toBeCloseTo(first.x - 40);
    expect(landmarkAhead(first, first.x + 100, period)).toBeCloseTo(period - 100);
  });

  it('leave the water clear next to the wave, and the lane of the guest boat', () => {
    const boxes = new Map<LandmarkKind, Box3>();
    for (const { landmarks } of plans) {
      for (const { kind, z, yaw } of landmarks) {
        const box = boxes.get(kind) ?? new Box3().setFromBufferAttribute(positions(DESIGNS[kind]));
        boxes.set(kind, box);
        const turned = box.clone().applyMatrix4(new Matrix4().makeRotationY(yaw));
        expect(z + turned.max.z).toBeLessThan(-24);
        expect(z).toBeLessThanOrEqual(-28);
        expect(z).toBeGreaterThanOrEqual(-75);
      }
    }
  });
});

const built = new Map<BoatDesign, BufferGeometry>();

function geometryOf(design: BoatDesign): BufferGeometry {
  const geometry = built.get(design) ?? design.build();
  built.set(design, geometry);
  return geometry;
}

function positions(design: BoatDesign) {
  const position = geometryOf(design).getAttribute('position');
  if (!('isBufferAttribute' in position)) throw new Error('unexpected layout');
  return position;
}

describe.each(Object.entries(DESIGNS))('%s', (_name, design) => {
  it('has clean normals and a reasonable weight', () => {
    const geometry = geometryOf(design);
    const normal = geometry.getAttribute('normal');
    const index = geometry.getIndex();
    if (!index) throw new Error('not indexed');
    // Only the vertices that are drawn: collapsed triangles leave unused ones behind.
    for (const i of index.array) {
      const length = Math.hypot(normal.getX(i), normal.getY(i), normal.getZ(i));
      expect(Math.abs(length - 1)).toBeLessThan(0.01);
    }
    expect(index.count / 3).toBeLessThan(5600);
  });

  it('sits in the water, with its lamp on board', () => {
    const box = new Box3().setFromBufferAttribute(positions(design));
    expect(box.min.y).toBeLessThan(-0.05);
    expect(box.min.y).toBeGreaterThan(-1.2);
    if (design.lantern) expect(box.containsPoint(design.lantern)).toBe(true);
  });
});

describe('guest boat', () => {
  const pose: GuestPose = { x: 0, z: 0, yaw: 0, pitch: 0, gain: 0 };
  const bearing = (t: number) => {
    poseGuest(t, pose);
    return Math.atan2(pose.z + 4, pose.x + 1.4);
  };

  it('comes in and leaves by the left border of the chase camera', () => {
    // Inside the barrel, where the view is the widest.
    expect(bearing(0)).toBeLessThan(-0.95);
    expect(bearing(GUEST_DURATION)).toBeLessThan(-0.95);
    // In the open.
    for (let t = 3.4; t < 8; t += 0.2) expect(bearing(t)).toBeGreaterThan(-0.38);
  });

  it('moves smoothly in its own lane', () => {
    let last = poseGuest(0, pose).x;
    for (let t = 0.05; t <= GUEST_DURATION; t += 0.05) {
      poseGuest(t, pose);
      expect(Math.abs(pose.x - last)).toBeLessThan(0.9);
      // Half a beam away from the clean zone.
      expect(pose.z).toBeLessThan(-21.6);
      expect(Math.abs(pose.yaw)).toBeLessThan(0.45);
      last = pose.x;
    }
  });
});
