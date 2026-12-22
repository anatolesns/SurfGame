import { type BufferGeometry, CubicBezierCurve3, Matrix4, Vector3 } from 'three';
import { monotoneCurve } from '@src/core/curve';
import { lerp, smoothstep } from '@src/core/math';
import { assemble, paint, type Painter, type Piece } from '@src/life/sculpt/assemble';
import { blade, ellipsoid, place, type Shape, surface } from '@src/life/sculpt/shapes';

// Proportions of a bottlenose dolphin for a body of length 1: +X beak, +Y back.
// Distances run from the tip of the beak to the notch of the flukes.
const STATIONS = [
  0, 0.004, 0.014, 0.034, 0.058, 0.074, 0.084, 0.098, 0.118, 0.145, 0.18, 0.215, 0.25, 0.285, 0.32,
  0.355, 0.39, 0.43, 0.47, 0.51, 0.55, 0.59, 0.63, 0.67, 0.72, 0.77, 0.82, 0.87, 0.91, 0.945, 0.972,
];

const top = monotoneCurve(
  [0, 0.014, 0.05, 0.074, 0.085, 0.105, 0.14, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9, 0.972],
  [
    0, 0.0105, 0.015, 0.019, 0.035, 0.053, 0.066, 0.077, 0.089, 0.0935, 0.09, 0.0785, 0.061, 0.043,
    0.027, 0.006,
  ],
);
const bottom = monotoneCurve(
  [0, 0.014, 0.05, 0.08, 0.12, 0.18, 0.26, 0.36, 0.46, 0.56, 0.66, 0.74, 0.82, 0.9, 0.972],
  [
    -0.002, -0.0145, -0.0215, -0.031, -0.048, -0.066, -0.082, -0.0915, -0.0885, -0.0755, -0.0565,
    -0.042, -0.031, -0.0205, -0.005,
  ],
);
const side = monotoneCurve(
  [0, 0.014, 0.05, 0.08, 0.11, 0.16, 0.24, 0.34, 0.44, 0.54, 0.64, 0.74, 0.82, 0.9, 0.972],
  [
    0, 0.0125, 0.019, 0.03, 0.047, 0.064, 0.079, 0.087, 0.084, 0.0715, 0.0525, 0.032, 0.0185,
    0.0105, 0.005,
  ],
);

const CAPE = paint(0.026, 0.04, 0.06);
const FLANK = paint(0.17, 0.215, 0.26);
const BELLY = paint(0.8, 0.77, 0.74);
const FIN = paint(0.03, 0.044, 0.062);

function bodyShape(): Shape {
  return surface(
    STATIONS.length - 1,
    18,
    (u, v, out) => {
      const s = STATIONS[Math.round(u * (STATIONS.length - 1))];
      const angle = v * Math.PI * 2;
      const up = Math.cos(angle);
      const across = Math.sin(angle);
      // The tail stock is a blade: deep, thin, with a keel above and below.
      const keel = lerp(1, 1.7, smoothstep(0.62, 0.9, s));
      out.set(
        0.5 - s,
        up > 0 ? up * top(s) : -up * bottom(s),
        Math.sign(across) * Math.pow(Math.abs(across), keel) * side(s),
      );
    },
    true,
  );
}

// Dark cape dipping under the dorsal fin, grey flank, pale throat and belly.
const paintBody: Painter = (position, _normal, _u, v, out) => {
  const s = 0.5 - position.x;
  const height = Math.cos(v * Math.PI * 2);
  const cape = 0.5 - 0.42 * smoothstep(0.24, 0.42, s) + 0.55 * smoothstep(0.52, 0.68, s);
  const belly =
    lerp(-0.42, -0.98, smoothstep(0.58, 0.76, s)) + 0.2 * (1 - smoothstep(0.05, 0.2, s));
  out.lerpColors(BELLY, FLANK, smoothstep(belly - 0.12, belly + 0.16, height));
  out.lerp(CAPE, smoothstep(cape - 0.28, cape + 0.24, height));
  out.lerp(CAPE, 0.85 * smoothstep(0.8, 0.95, s));
  // Mouth line.
  if (s < 0.12) out.lerp(CAPE, 0.7 * (1 - smoothstep(0.0, 0.16, Math.abs(height + 0.3))));
};

type Edge = [Vector3, Vector3, Vector3, Vector3];

// Fins flare where they leave the body.
function fin(lead: Edge, trail: Edge, thickness: number): Shape {
  const front = new CubicBezierCurve3(...lead);
  const back = new CubicBezierCurve3(...trail);
  return blade({
    lead: (u, out) => front.getPoint(u, out),
    trail: (u, out) => back.getPoint(u, out),
    thickness: (u) => thickness * (1 - 0.8 * u + 0.9 * Math.pow(1 - u, 8)),
    spans: 7,
    chords: 3,
  });
}

function dorsalFin(): Shape {
  return fin(
    [
      new Vector3(0.088, 0.08, 0),
      new Vector3(0.03, 0.115, 0),
      new Vector3(-0.03, 0.17, 0),
      new Vector3(-0.112, 0.176, 0),
    ],
    [
      new Vector3(-0.088, 0.072, 0),
      new Vector3(-0.068, 0.1, 0),
      new Vector3(-0.066, 0.14, 0),
      new Vector3(-0.115, 0.1735, 0),
    ],
    0.012,
  );
}

function flipper(): Shape {
  return fin(
    [
      new Vector3(0.274, -0.038, 0.05),
      new Vector3(0.254, -0.066, 0.1),
      new Vector3(0.212, -0.104, 0.142),
      new Vector3(0.142, -0.121, 0.15),
    ],
    [
      new Vector3(0.2, -0.054, 0.05),
      new Vector3(0.202, -0.076, 0.084),
      new Vector3(0.188, -0.1, 0.122),
      new Vector3(0.138, -0.122, 0.148),
    ],
    0.011,
  );
}

function fluke(): Shape {
  return fin(
    [
      new Vector3(-0.398, 0, 0.001),
      new Vector3(-0.438, 0, 0.03),
      new Vector3(-0.456, 0, 0.112),
      new Vector3(-0.532, 0, 0.134),
    ],
    [
      new Vector3(-0.483, 0, -0.001),
      new Vector3(-0.514, 0, 0.022),
      new Vector3(-0.496, 0, 0.074),
      new Vector3(-0.536, 0, 0.132),
    ],
    0.0095,
  );
}

const mirror = new Matrix4().makeScale(1, 1, -1);

export function dolphinGeometry(): BufferGeometry {
  const pieces: Piece[] = [
    { shape: bodyShape(), color: paintBody },
    { shape: dorsalFin(), color: FIN },
  ];
  const eyeAt = 0.136;
  const eye = new Vector3(0.5 - eyeAt, -0.012, side(eyeAt) - 0.0035);
  for (const matrix of [new Matrix4(), mirror]) {
    pieces.push(
      { shape: place(flipper(), matrix), color: FIN },
      { shape: place(fluke(), matrix), color: FIN },
      {
        shape: place(
          ellipsoid(0.0075, 0.0055, 0.0052, 3, 6),
          matrix.clone().multiply(new Matrix4().makeTranslation(eye)),
        ),
        color: paint(0.006, 0.006, 0.008),
      },
    );
  }
  return assemble(pieces);
}
