import { Vector3 } from 'three';
import { type CrestMap, sampleCrest } from '@src/wave/crest';
import { PROFILE, type ProfileTable, sampleProfile } from '@src/wave/profile';

export interface SurfacePoint {
  position: Vector3;
  // Unit frame of the water skin: `along` stays as close as possible to the direction of
  // travel, `up` climbs the face, `normal` points out of the water.
  along: Vector3;
  up: Vector3;
  normal: Vector3;
  // Meters per landmark when moving up the skin at constant u.
  stretch: number;
  // Meters the skin slides up per meter of u, at constant landmark.
  shear: number;
  phase: number;
}

export interface WaveSurface {
  sample(u: number, skin: number, out: SurfacePoint): SurfacePoint;
  phaseAt(u: number): number;
  heightAt(u: number): number;
}

export function createSurfacePoint(): SurfacePoint {
  return {
    position: new Vector3(),
    along: new Vector3(1, 0, 0),
    up: new Vector3(0, 0, 1),
    normal: new Vector3(0, 1, 0),
    stretch: 1,
    shear: 0,
    phase: 0,
  };
}

const DU = 0.12;
const DSKIN = 0.08;

export function createWaveSurface(profile: ProfileTable, crest: CrestMap): WaveSurface {
  const cell = new Float32Array(4);
  const nextU = new Vector3();
  const nextSkin = new Vector3();

  function point(u: number, skin: number, out: Vector3): Vector3 {
    const height = sampleCrest(crest.data, u, 1);
    sampleProfile(profile, sampleCrest(crest.data, u, 0), skin, cell);
    return out.set(u, cell[1] * height, cell[0] * height + sampleCrest(crest.data, u, 2));
  }

  return {
    phaseAt: (u) => sampleCrest(crest.data, u, 0),
    heightAt: (u) => sampleCrest(crest.data, u, 1),
    sample(u, skin, out) {
      point(u, skin, out.position);
      point(u + DU, skin, nextU)
        .sub(out.position)
        .divideScalar(DU);
      point(u, skin + DSKIN, nextSkin)
        .sub(out.position)
        .divideScalar(DSKIN);
      out.stretch = Math.max(0.05, nextSkin.length());
      out.up.copy(nextSkin).divideScalar(out.stretch);
      out.shear = nextU.dot(out.up);
      out.normal.crossVectors(out.up, nextU).normalize();
      // Rebuild `along` inside the tangent plane, square with `up`.
      out.along.crossVectors(out.normal, out.up).normalize();
      out.phase = sampleCrest(crest.data, u, 0);
      return out;
    },
  };
}

const before = createSurfacePoint();
const after = createSurfacePoint();

// Highest water above a point of the plan, following the skin of the wave across it.
export function waterHeight(wave: WaveSurface, x: number, z: number): number {
  let top = 0;
  wave.sample(x, 0, before);
  for (let skin = 1; skin < PROFILE.landmarks; skin++) {
    wave.sample(x, skin, after);
    const a = before.position;
    const b = after.position;
    if ((a.z - z) * (b.z - z) <= 0 && a.z !== b.z) {
      top = Math.max(top, a.y + ((z - a.z) / (b.z - a.z)) * (b.y - a.y));
    }
    a.copy(b);
  }
  return top;
}

// Middle of the hollow of the wave at a given distance along the crest.
export function hollowCenter(wave: WaveSurface, u: number, out: Vector3): void {
  wave.sample(u, 6.2, before);
  wave.sample(u, 10.4, after);
  out.copy(before.position).lerp(after.position, 0.45);
}
