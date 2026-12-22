import { Vector3 } from 'three';
import { clamp, damp, lerp, saturate, smoothstep } from '@src/core/math';
import { createFraming, type Framing, keepInView } from '@src/game/camera/framing';
import { type RideState } from '@src/ride/state';
import { createSurfacePoint, hollowCenter, type WaveSurface } from '@src/wave/surface';

const CHASE_FOV = 56;

export interface ChaseCamera {
  readonly framing: Framing;
  // How far the camera is inside the barrel, in [0, 1].
  readonly inside: number;
  // Jumps straight to the framing of the current state.
  snap(state: RideState, wave: WaveSurface): void;
  follow(state: RideState, wave: WaveSurface, waveSpeed: number, dt: number): void;
}

// Follows the surfer down the line, and slips into the barrel behind them.
export function createChaseCamera(): ChaseCamera {
  const framing = createFraming();
  const open = createFraming();
  const wanted = createFraming();
  const barrel = createFraming();
  const face = createSurfacePoint();
  const roof = createSurfacePoint();
  const chest = new Vector3();
  let inside = 0;
  // How far the lip has pushed the camera alongside the surfer, in [0, 1].
  let near = 0;
  let entering = false;
  let phase = 0;
  // Pace of the phase above the surfer, per second.
  let closing = 0;

  function frame(state: RideState, wave: WaveSurface): void {
    const { position } = state;
    const airborne = state.mode === 'airborne' ? 1 : 0;

    // Behind and on the shore side. The falling lip must not hide the surfer: the camera comes
    // alongside when it closes in.
    const { place, focus } = wanted;
    let clear = 1;
    while (clear < 2.7 && wave.phaseAt(position.x - clear) < 4.5) clear += 0.1;
    near = 1 - (clear - 1) / 1.7;
    const back = airborne ? lerp(6.6, 3.2, near) : 2 * clear;
    place.set(position.x - back, 1.5 + position.y * 0.54, position.z - 3.2);
    const tip = wave.sample(place.x, 12, face).position.z;
    const roller = wave.sample(place.x, 13, roof).position.z;
    place.z = Math.min(place.z, Math.min(tip, roller) - 1.3);
    place.y = Math.max(place.y, 1.2);
    const ahead = lerp(3.6, 1.4, near);
    focus.set(position.x + ahead, lerp(1.7, position.y, 0.66) + 0.45, position.z + 0.5);

    // Right behind the surfer, looking out through the eye of the barrel. Close at first: the lip
    // lands a few steps behind them.
    let u = position.x - lerp(2, 3.5, smoothstep(4.6, 5.6, state.surface.phase));
    while (wave.phaseAt(u) > 7.45 && u < position.x - 1.6) u += 0.2;
    hollowCenter(wave, u, barrel.place);
    barrel.place.y -= 0.12;
    hollowCenter(wave, position.x + 5, barrel.focus);
    barrel.focus.y = lerp(barrel.focus.y, position.y + 0.7, 0.5);
    barrel.focus.z = lerp(barrel.focus.z, position.z, 0.35);
  }

  function blend({ position, normal }: RideState): void {
    // The camera moves forward and down first, then slips sideways under the falling lip.
    const { place, focus } = framing;
    const eased = smoothstep(0, 1, inside);
    place.x = lerp(open.place.x, barrel.place.x, smoothstep(0, 0.65, inside));
    place.y = lerp(open.place.y, barrel.place.y, smoothstep(0, 0.7, inside));
    place.z = lerp(open.place.z, barrel.place.z, smoothstep(0.25, 1, inside));
    focus.lerpVectors(open.focus, barrel.focus, eased);
    framing.fov = lerp(open.fov, 78, eased);
    framing.roll = open.roll;
    keepInView(framing, chest.copy(position).addScaledVector(normal, 0.8));
  }

  return {
    framing,
    get inside() {
      return inside;
    },
    snap(state, wave) {
      frame(state, wave);
      open.place.copy(wanted.place);
      open.focus.copy(wanted.focus);
      open.fov = CHASE_FOV;
      open.roll = 0;
      inside = closing = 0;
      phase = state.surface.phase;
      entering = false;
      blend(state);
    },
    follow(state, wave, waveSpeed, dt) {
      frame(state, wave);
      const { place, focus } = open;
      place.x = damp(place.x, wanted.place.x, 7, dt);
      place.y = damp(place.y, wanted.place.y, 4.5, dt);
      place.z = damp(place.z, wanted.place.z, 4, dt);
      focus.x = damp(focus.x, wanted.focus.x, 9, dt);
      focus.y = damp(focus.y, wanted.focus.y, 6, dt);
      focus.z = damp(focus.z, wanted.focus.z, 6, dt);

      if (dt > 0) closing = damp(closing, (state.surface.phase - phase) / dt, 9, dt);
      phase = state.surface.phase;
      const soon = phase + clamp(closing, -2.5, 2.5) * 0.3;
      // The lip above the surfer calls the camera under it, and sends it back out.
      if (state.mode !== 'surfing') entering = false;
      else if (soon > 4.25 && state.skin < 10.5) entering = true;
      else if (soon < 3.95) entering = false;
      inside = clamp(inside + (entering ? dt : -dt) / 0.55, 0, 1);

      const lean = state.mode === 'surfing' ? state.turnRate : 0;
      open.roll = damp(open.roll, clamp(-lean * 0.028, -0.09, 0.09), 5, dt);
      const rush = saturate((state.speed - waveSpeed) / 7);
      const wide = state.mode === 'airborne' ? 7 : 0;
      open.fov = damp(open.fov, CHASE_FOV + rush * 11 + wide + near * 10, 3, dt);
      blend(state);
    },
  };
}
