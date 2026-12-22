import { type BufferGeometry } from 'three';
import { smoothstep } from '@src/core/math';
import { figure, SKIN } from '@src/life/boats/figure';
import { at, type BoatDesign, buildBoat, part } from '@src/life/boats/kit';
import { paint, type Painter, type Piece } from '@src/life/sculpt/assemble';
import { place, type Shape, surface } from '@src/life/sculpt/shapes';

const CREAM = paint(0.82, 0.76, 0.64);
const CORAL = paint(0.72, 0.1, 0.04);
const BLACK = paint(0.02, 0.022, 0.028);

// Surfboard of length 1 along X, nose forward.
function board(length: number): Shape {
  return surface(
    12,
    8,
    (u, v, out) => {
      const x = u * 2 - 1;
      const width =
        0.27 * Math.pow(Math.max(0, 1 - Math.pow(Math.abs(x), 2.6)), 0.62) * (1 - 0.12 * x);
      const angle = v * Math.PI * 2;
      const rocker = 0.05 * x * x + 0.05 * Math.pow(Math.max(0, x), 4);
      out.set((x * length) / 2, rocker + 0.034 * Math.cos(angle), width * Math.sin(angle));
    },
    true,
  );
}

interface Seat {
  x: number;
  z: number;
  yaw: number;
  length: number;
  color: typeof CREAM;
  stripe: typeof CREAM;
}

// The board floats under the surfer, nose out of the water.
function floating({ x, z, yaw, length, color, stripe }: Seat): Piece[] {
  const deck: Painter = (_p, _n, u, _v, out) =>
    out.copy(color).lerp(stripe, smoothstep(0.76, 0.77, u) * smoothstep(0.93, 0.92, u));
  const shape = place(board(length), at(0.42, 0.02, 0, 0, 0.2));
  return [part(place(shape, at(x, 0, z, yaw)), deck, { rough: 0.2 })];
}

function build(): BufferGeometry {
  const rest = { left: [0.3, -0.4, 0.02], right: [0.3, -0.4, 0.02] } as const;
  const seats: Seat[] = [
    { x: 0.6, z: 0, yaw: 0.35, length: 2.1, color: CREAM, stripe: CORAL },
    { x: -1.3, z: 2.7, yaw: 0.1, length: 1.95, color: paint(0.86, 0.46, 0.04), stripe: CREAM },
    { x: 1.1, z: -4, yaw: 0.6, length: 2.7, color: paint(0.015, 0.32, 0.34), stripe: CREAM },
  ];
  const [first, second, third] = seats;
  const pose = { posture: 'straddle', y: -0.03 } as const;
  return buildBoat([
    ...seats.flatMap(floating),
    ...figure({
      ...{ ...pose, x: first.x, z: first.z, yaw: first.yaw, skin: SKIN.brown },
      ...{ bottom: CORAL, energy: 0.35, lean: 0.06 },
    }),
    ...figure({
      ...{ ...pose, x: second.x, z: second.z, yaw: second.yaw, skin: SKIN.tan },
      ...{ top: BLACK, bottom: BLACK, longHair: true, energy: 0.35, raise: 'right', lean: 0.1 },
    }),
    ...figure({
      ...{ ...pose, x: third.x, z: third.z, yaw: third.yaw, skin: SKIN.deep },
      ...{ bottom: paint(0.015, 0.04, 0.1), energy: 0.1, lean: 0.22, hold: rest },
    }),
  ]);
}

// Three friends waiting for their wave in the channel. Boards point to the open sea (+X here).
export const LINEUP: BoatDesign = {
  build,
  lantern: null,
  length: 6,
  height: 0.8,
  tone: paint(0.1, 0.07, 0.06),
  sway: 0.02,
  crewed: true,
};
