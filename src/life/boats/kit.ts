import { type BufferGeometry, CatmullRomCurve3, type Color, Euler, Matrix4, Vector3 } from 'three';
import { assemble, type Painter, type Piece } from '@src/life/sculpt/assemble';
import { type Shape, surface } from '@src/life/sculpt/shapes';

export interface BoatDesign {
  build(): BufferGeometry;
  // Position of the lamp in the boat, if it has one.
  lantern: Vector3 | null;
  // Rough size and tone, for the mark left on the water.
  length: number;
  height: number;
  tone: Color;
  // How far it rolls, in radians.
  sway: number;
  // Whether somebody on board can cheer.
  crewed: boolean;
}

export interface Finish {
  rough?: number;
  // Lets the sun through, for canvas.
  thin?: number;
  // Shines by itself at night.
  glow?: number;
  // Moves with the wind, 1 at the free end.
  flutter?: number;
}

// Rigid position in the boat: +X bow, +Y up, +Z starboard. Angles in radians.
export function at(x: number, y: number, z: number, yaw = 0, pitch = 0, roll = 0): Matrix4 {
  return new Matrix4()
    .makeRotationFromEuler(new Euler(roll, yaw, pitch, 'YZX'))
    .setPosition(x, y, z);
}

export function part(shape: Shape, color: Color | Painter, finish: Finish = {}): Piece {
  const { rough = 0.6, thin = 0, glow = 0, flutter = 0 } = finish;
  return {
    shape,
    color,
    constants: {
      surface: [0, glow, rough, thin],
      ...(flutter > 0 && { person: [PARTS.cloth, 0, 0, flutter] }),
    },
  };
}

// Kinds of moving pieces, read by the boat material.
export const PARTS = {
  still: 0,
  body: 1,
  arm: 2,
  forearm: 3,
  head: 4,
  torso: 5,
  cloth: 6,
} as const;

const DEFAULTS = {
  // Lantern light received, own glow, roughness, translucency.
  surface: [0, 0, 0.6, 0],
  // Pivot in the boat, facing of the person.
  joint: [0, 0, 0, 0],
  // Part, side, phase, energy.
  person: [0, 0, 0, 0],
};

// Merges a boat. The light of the lantern is baked per vertex and dimmed by the material.
export function buildBoat(pieces: readonly Piece[], lantern?: Vector3): BufferGeometry {
  const geometry = assemble(pieces, DEFAULTS);
  if (!lantern) return geometry;
  const position = geometry.getAttribute('position');
  const normal = geometry.getAttribute('normal');
  const surfaces = geometry.getAttribute('surface');
  const toLight = new Vector3();
  const facing = new Vector3();
  for (let i = 0; i < position.count; i++) {
    toLight.fromBufferAttribute(position, i).negate().add(lantern);
    const distance = toLight.length();
    facing.fromBufferAttribute(normal, i);
    const wrap = Math.max(0.25 + 0.75 * (facing.dot(toLight) / (distance + 1e-3)), 0.06);
    surfaces.setX(i, wrap / (0.35 + distance * distance * 0.55));
  }
  return geometry;
}

// A hull described from stern (u = 0) to bow (u = 1) and from keel (t = 0) to sheer (t = 1).
export interface Hull {
  stern: (t: number) => number;
  bow: (t: number) => number;
  keel: (u: number) => number;
  sheer: (u: number) => number;
  // Half breadth.
  breadth: (u: number, t: number) => number;
}

export function hullPoint(hull: Hull, u: number, y: number, side: number, out: Vector3): Vector3 {
  const low = hull.keel(u);
  const t = Math.min(Math.max((y - low) / (hull.sheer(u) - low), 0), 1);
  const stern = hull.stern(t);
  const x = stern + (hull.bow(t) - stern) * u;
  return out.set(x, low + t * (hull.sheer(u) - low), side * hull.breadth(u, t));
}

// Both sides of the hull between two heights, so that painted bands stay crisp.
export function planking(
  hull: Hull,
  from: (u: number) => number,
  to: (u: number) => number,
  columns: number,
  rows: number,
): Shape[] {
  return [-1, 1].map((side) =>
    surface(columns, rows, (u, v, out) => {
      hullPoint(hull, u, from(u) + (to(u) - from(u)) * v, side, out);
    }),
  );
}

// Panel fitted between the sides of a hull, slightly crowned.
export function across(
  hull: Hull,
  from: number,
  to: number,
  columns: number,
  height: (u: number) => number,
): Shape {
  return surface(columns, 2, (u, v, out) => {
    const along = from + (to - from) * u;
    hullPoint(hull, along, height(along), 1, out);
    out.y += 0.03 * (1 - Math.abs(v * 2 - 1));
    out.z = Math.max(out.z - 0.03, 0) * (v * 2 - 1);
  });
}

// Line of the sheer, for gunwales.
export function sheerLine(hull: Hull, side: number, points: number): Vector3[] {
  return Array.from({ length: points }, (_, i) => {
    const u = i / (points - 1);
    return hullPoint(hull, u, hull.sheer(u), side, new Vector3());
  });
}

export function smoothPath(points: readonly Vector3[], count: number): Vector3[] {
  return new CatmullRomCurve3([...points]).getPoints(count);
}
