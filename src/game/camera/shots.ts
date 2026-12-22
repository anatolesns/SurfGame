import { lerp, saturate } from '@src/core/math';
import { type Framing } from '@src/game/camera/framing';
import { type RideState } from '@src/ride/state';
import { PROFILE } from '@src/wave/profile';
import { createSurfacePoint, hollowCenter, waterHeight, type WaveSurface } from '@src/wave/surface';

// A camera placed relative to the surfer. `time` lets it drift.
export type Shot = (state: RideState, wave: WaveSurface, time: number, out: Framing) => void;

const before = createSurfacePoint();

function float(wave: WaveSurface, out: Framing, clearance: number): void {
  const { place } = out;
  place.y = Math.max(place.y, waterHeight(wave, place.x, place.z) + clearance);
}

export const SHOTS = {
  // From the shore side, close to the water: the swell rises behind the surfer.
  paddle({ position }, wave, _time, out) {
    const front = wave.sample(position.x, PROFILE.trough, before).position.z;
    out.place.set(position.x - 4.4, 0.95 + position.y * 0.22, Math.min(front, position.z) - 3.4);
    out.focus.set(position.x + 1.1, position.y * 0.8 + 0.75, position.z + 0.8);
    out.fov = 54;
    out.roll = 0;
    float(wave, out, 0.7);
  },
  // Long lens from the channel, the way surf photographers work.
  channel({ position }, wave, time, out) {
    out.place.set(position.x + 9 + Math.sin(time * 0.2), 0.9, position.z - 7.5);
    out.focus.set(position.x - 0.7, position.y * 0.72 + 0.9, position.z + 0.4);
    out.fov = 34;
    out.roll = 0;
    float(wave, out, 0.55);
  },
  // Low over the water, ahead of the break: the whole wall unrolls toward the camera.
  wall({ position }, wave, time, out) {
    out.place.set(position.x + 15 + Math.sin(time * 0.17) * 2, 1.3, position.z - 4.5);
    out.focus.set(position.x - 2, 2.1, position.z + 0.6);
    out.fov = 44;
    out.roll = -0.03;
    float(wave, out, 0.8);
  },
  // From inside the wave, facing the surfer who comes out of the barrel.
  barrel({ position, surface }, wave, _time, out) {
    // Deeper surfers are met further in, where the lip still leaves room.
    hollowCenter(wave, position.x + 3 + 1.4 * saturate((surface.phase - 5) / 2), out.place);
    out.focus.set(position.x - 0.8, position.y + 0.55, position.z - 0.1);
    out.fov = 64;
    out.roll = 0.04;
  },
} satisfies Record<string, Shot>;

// Watches a wipeout without moving: from inside the barrel that closes, or from behind elsewhere.
export function wipeoutShot(state: RideState, inBarrel: boolean): Shot {
  const { x, y, z } = state.position;
  return ({ position }, wave, _time, out) => {
    out.roll = 0;
    if (inBarrel) {
      hollowCenter(wave, x + 5.2, out.place);
      out.focus.set(x - 1, y + 0.4, z);
      out.fov = 60;
      return;
    }
    out.place.set(x - 5.5, 3, z - 5.5);
    out.focus.set(lerp(x, position.x, 0.5), lerp(y, position.y, 0.6) + 0.4, z);
    out.fov = 58;
    float(wave, out, 0.7);
  };
}
