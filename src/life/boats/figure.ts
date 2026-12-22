import { type Color, Vector3 } from 'three';
import { smoothstep } from '@src/core/math';
import { at, part, PARTS } from '@src/life/boats/kit';
import { paint, type Painter, type Piece } from '@src/life/sculpt/assemble';
import {
  box,
  ellipsoid,
  type Level,
  place,
  type Shape,
  stack,
  tube,
} from '@src/life/sculpt/shapes';

export const SKIN = {
  brown: paint(0.3, 0.135, 0.07),
  tan: paint(0.42, 0.21, 0.12),
  deep: paint(0.17, 0.075, 0.04),
};
const BLACK_HAIR = paint(0.012, 0.009, 0.008);
const PADDLE = paint(0.4, 0.19, 0.07);
const CAMERA = paint(0.015, 0.015, 0.018);
const LENS = paint(0.8, 0.79, 0.74);

type Posture = 'stand' | 'sit' | 'straddle' | 'canoe';

export interface Figure {
  // Feet of a standing person, seat of the others.
  x: number;
  y: number;
  z: number;
  // 0 faces the bow, positive turns to port.
  yaw: number;
  posture: Posture;
  skin: Color;
  // Bare chest when missing.
  top?: Color;
  bottom: Color;
  headgear?: 'straw' | Color;
  longHair?: boolean;
  // Forward bend of the back, in radians.
  lean?: number;
  // How much the person dances when cheering, 0 keeps the arms down.
  energy: number;
  // Which arms go up.
  raise?: 'both' | 'left' | 'right';
  // Wrists held in place, from the shoulders: [forward, up, outward].
  hold?: { left: Grip; right: Grip };
  // Paddle in the hand on that side, lifted with the arm.
  paddle?: 'left' | 'right';
  // Long lens at the eye.
  camera?: boolean;
  // The whole chest follows the player, not only the head.
  tracks?: boolean;
  size?: number;
}

type Grip = readonly [number, number, number];

interface Legs {
  knee: Grip;
  ankle: Grip;
  // Height of the hips above the feet or the seat.
  hips: number;
}

// Knee and ankle from the hip joint: [forward, up, outward].
const LEGS: Record<Posture, Legs> = {
  stand: { knee: [0.03, -0.42, 0.03], ankle: [0, -0.83, 0.05], hips: 0.91 },
  sit: { knee: [0.42, 0.01, 0.05], ankle: [0.46, -0.42, 0.05], hips: 0.1 },
  straddle: { knee: [0.27, -0.12, 0.2], ankle: [0.2, -0.56, 0.2], hips: 0.1 },
  canoe: { knee: [0.36, 0.2, 0.01], ankle: [0.56, -0.12, 0.01], hips: 0.09 },
};

// Heights from the hips. The waistband and the collar are creases.
const TORSO: readonly Level[] = [
  [-0.1, 0, 0],
  [-0.085, 0.08, 0.125],
  [0, 0.11, 0.17],
  [0.1, 0.096, 0.143],
  [0.1, 0.095, 0.142],
  [0.28, 0.106, 0.16, 0.012],
  [0.43, 0.118, 0.196, 0.012],
  [0.51, 0.098, 0.196],
  [0.565, 0.054, 0.075],
  [0.565, 0.05, 0.056],
  [0.68, 0.048, 0.052, 0.01],
];
const SHOULDER = { y: 0.495, z: 0.185 };

// Thigh and shin, with a crease where the shorts end.
function legShape(hip: Vector3, knee: Vector3, ankle: Vector3): Shape {
  const hem = hip.clone().lerp(knee, 0.62);
  return tube(
    [hip, hem, hem, knee, knee.clone().lerp(ankle, 0.45), ankle],
    [0.09, 0.083, 0.071, 0.06, 0.055, 0.036],
    6,
  );
}

// Stylized person with a clean outline: under 600 triangles.
export function figure(look: Figure): Piece[] {
  const { posture, skin, top, bottom, energy, size = 1, lean = 0, yaw } = look;
  const legs = LEGS[posture];
  const pieces: Piece[] = [];
  const phase = (Math.abs(look.x * 1.7 + look.z * 2.9 + yaw) * 1.37) % 1;
  const base = at(look.x, look.y, look.z, yaw).scale(new Vector3().setScalar(size));
  const back = base.clone().multiply(at(0, legs.hips, 0, 0, -lean));
  const chest = look.tracks ? PARTS.torso : PARTS.body;
  const pivots = {
    torso: new Vector3(0, 0, 0).applyMatrix4(back),
    head: new Vector3(0, 0.62, 0).applyMatrix4(back),
  };
  const add = (shape: Shape, color: Color | Painter, kind: number, pivot: Vector3, side = 0) => {
    const piece = part(shape, color, { rough: 0.62 });
    pieces.push({
      ...piece,
      constants: {
        ...piece.constants,
        joint: [pivot.x, pivot.y, pivot.z, yaw],
        person: [kind, side, phase, energy],
      },
    });
  };

  const clothes: Painter = (p, _n, u, _v, out) => {
    const level = u * (TORSO.length - 1);
    out.copy(level < 3.5 ? bottom : level > 8.5 ? skin : (top ?? skin));
    // Soft shade between the torso and the legs.
    out.multiplyScalar(0.7 + 0.3 * smoothstep(-0.1, 0.1, p.y - pivots.torso.y));
  };
  add(place(stack(TORSO, 8), back), clothes, chest, pivots.torso);

  const headKind = look.tracks ? PARTS.torso : PARTS.head;
  const headPivot = look.tracks ? pivots.torso : pivots.head;
  const head = back.clone().multiply(at(0.02, 0.765, 0, 0, lean * 0.8));
  const onHead = (shape: Shape, color: Color, x: number, y: number, tilt = 0) =>
    add(place(shape, head.clone().multiply(at(x, y, 0, 0, tilt))), color, headKind, headPivot);
  onHead(ellipsoid(0.112, 0.142, 0.096, 5, 8), skin, 0, 0);
  onHead(ellipsoid(0.125, 0.128, 0.111, 4, 8), BLACK_HAIR, -0.022, 0.036, 0.25);
  if (look.longHair) {
    onHead(ellipsoid(0.06, 0.22, 0.1, 4, 6), BLACK_HAIR, -0.1, -0.11, -0.1);
  }
  if (look.headgear === 'straw') {
    const hat: Level[] = [
      [0.055, 0.26, 0.25],
      [0.09, 0.13, 0.118],
      [0.09, 0.126, 0.115],
      [0.18, 0.1, 0.092],
      [0.192, 0, 0],
    ];
    onHead(stack(hat, 9), paint(0.62, 0.43, 0.2), -0.005, 0, 0.08);
  } else if (look.headgear) {
    onHead(ellipsoid(0.128, 0.112, 0.113, 4, 8), look.headgear, -0.009, 0.056);
    onHead(ellipsoid(0.095, 0.013, 0.084, 2, 7), look.headgear, 0.118, 0.058, -0.12);
  }

  if (look.camera) {
    const lens = [0.2, 0.27, 0.27, 0.5, 0.5, 0.64].map((x) => new Vector3(x, 0, 0));
    const optics: Painter = (_p, _n, u, _v, out) => out.copy(u > 0.4 && u < 0.7 ? LENS : CAMERA);
    onHead(box(0.11, 0.15, 0.17, 0.02), CAMERA, 0.15, 0);
    add(
      place(tube(lens, [0.05, 0.05, 0.066, 0.076, 0.09, 0.094], 8), head),
      optics,
      headKind,
      headPivot,
    );
  }

  for (const side of [-1, 1]) {
    const hip = new Vector3(0, legs.hips, side * 0.085);
    const knee = hip.clone().add(new Vector3(legs.knee[0], legs.knee[1], side * legs.knee[2]));
    const ankle = hip.clone().add(new Vector3(legs.ankle[0], legs.ankle[1], side * legs.ankle[2]));
    const shorts: Painter = (_p, _n, u, _v, out) => out.copy(u < 0.32 ? bottom : skin);
    add(place(legShape(hip, knee, ankle), base), shorts, PARTS.body, pivots.torso);
    const foot = place(
      ellipsoid(0.125, 0.036, 0.048, 3, 5),
      at(ankle.x + 0.07, ankle.y - 0.04, ankle.z),
    );
    add(place(foot, base), skin, PARTS.body, pivots.torso);

    const grip = side < 0 ? look.hold?.left : look.hold?.right;
    const shoulder = new Vector3(0, SHOULDER.y, side * SHOULDER.z);
    const wrist = shoulder.clone();
    const elbow = shoulder.clone();
    if (grip) {
      wrist.add(new Vector3(grip[0], grip[1], side * grip[2]));
      // The elbow hangs below the line from shoulder to wrist.
      const slack = Math.sqrt(Math.max(0.0729 - shoulder.distanceToSquared(wrist) / 4, 0));
      elbow.lerp(wrist, 0.5).add(new Vector3(-slack * 0.35, -slack * 0.85, side * slack * 0.4));
    } else {
      elbow.add(new Vector3(0, -0.27, side * 0.05));
      wrist.copy(elbow).add(new Vector3(0.05, -0.24, 0));
    }
    const lifted = !grip && energy > 0 && (look.raise ?? 'both') !== (side < 0 ? 'right' : 'left');
    const pivot = lifted ? shoulder.clone().applyMatrix4(back) : pivots.torso;
    const sleeve = top ?? skin;
    const hem = shoulder.clone().lerp(elbow, 0.62);
    const upper = tube(
      [shoulder.clone().add(new Vector3(0, 0.035, -side * 0.045)), shoulder, hem, hem, elbow],
      [0.036, 0.062, 0.052, 0.044, 0.039],
      5,
    );
    const hand = wrist.clone().sub(elbow).setLength(0.1).add(wrist);
    const lower = tube(
      [elbow, elbow.clone().lerp(wrist, 0.35), wrist, wrist.clone().lerp(hand, 0.45), hand],
      [0.038, 0.042, 0.03, 0.043, 0.024],
      5,
    );
    const cuff: Painter = (_p, _n, u, _v, out) => out.copy(u < 0.55 ? sleeve : skin);
    add(place(upper, back), cuff, lifted ? PARTS.arm : chest, pivot, side);
    add(place(lower, back), skin, lifted ? PARTS.forearm : chest, pivot, side);
    if (look.paddle === (side < 0 ? 'left' : 'right')) {
      const top = wrist.clone().add(new Vector3(0.02, 0.62, 0));
      const low = wrist.clone().add(new Vector3(0.02, -0.62, side * 0.03));
      const blade = place(ellipsoid(0.12, 0.3, 0.014, 5, 7), at(low.x, low.y - 0.18, low.z));
      const kind = lifted ? PARTS.forearm : chest;
      add(place(tube([top, low], [0.017], 5), back), PADDLE, kind, pivot, side);
      add(place(blade, back), PADDLE, kind, pivot, side);
    }
  }
  return pieces;
}
