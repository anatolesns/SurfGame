import { Quaternion, Vector3 } from 'three';
import { clamp, smoothstep } from '@src/core/math';
import { BONE, type Proportions, turn } from '@src/surfer/skeleton';
import { footVolumes, handVolumes } from './extremities';
import { blendVolumes, type Field, type Frame, place, type Volume } from './field';
import { earVolumes, headCenter, headSide } from './headShape';
import { mirrorVolume, type Physique } from './physique';
import { castGrid, mirrored, type Surface, surfaceNets } from './surface';

export interface BodyParts {
  field: Field;
  // The same without the ears.
  scalp: Field;
  head: Surface;
  ears: Surface[];
  // Torso, arms and legs: what a garment may cover.
  trunk: Surface[];
  // Hands and feet.
  extremities: Surface[];
}

// Skin hidden by shorts: below this height, and up to this distance from the hip joint.
export interface Hidden {
  waist: number;
  thigh: number;
}

// Azimuths of the head grid in degrees, from the face to the back of the head.
const AZIMUTHS = [
  0, 1.7, 3.6, 5.8, 8.2, 11, 14, 17.5, 21, 25, 29, 33, 37.5, 42.5, 48, 54, 61, 68, 75, 81, 86, 91,
  96, 101, 108, 118, 131, 146, 163, 180,
];
const COLUMNS = [
  ...AZIMUTHS,
  ...AZIMUTHS.slice(1, -1)
    .map((azimuth) => 360 - azimuth)
    .reverse(),
];

// Heights aimed at on the face, relative to the eyes, then elevations below the chin.
const FACE_ROWS = [
  0.112, 0.1, 0.084, 0.068, 0.054, 0.042, 0.032, 0.025, 0.019, 0.0135, 0.009, 0.005, 0.0015, -0.002,
  -0.006, -0.0105, -0.0155, -0.021, -0.0265, -0.0315, -0.036, -0.04, -0.044, -0.049, -0.054,
  -0.0585, -0.0625, -0.066, -0.0695, -0.0735, -0.078, -0.084, -0.091, -0.098, -0.1045, -0.11,
];
const NECK_ROWS = [0.3, 0.65, 1];

// Plane between the torso and the head surfaces, sloping with the neck: height at the middle.
const COLLAR_SLOPE = -0.3;

function headSurface(field: Field, skull: Frame, size: number, collar: number): Surface {
  const eyes = skull.position;
  // The neck leans forward: its axis goes from the base of the skull to the shoulders.
  const top = new Vector3(eyes.x, eyes.y - 0.085 * size, eyes.z - 0.012);
  const base = new Vector3(eyes.x, collar, eyes.z - 0.036);
  return castGrid(field, {
    rows: FACE_ROWS.length + NECK_ROWS.length,
    columns: COLUMNS.length,
    wrap: true,
    ray(row, column, origin, direction) {
      const azimuth = (COLUMNS[column] * Math.PI) / 180;
      const x = Math.sin(azimuth);
      const z = Math.cos(azimuth);
      const behind = smoothstep(0.5, -0.5, z);
      if (row < FACE_ROWS.length) {
        // Behind the jaw there is no chin to go around: the rows stop on the nape.
        const below = Math.min(0, FACE_ROWS[row] + 0.03);
        const height = FACE_ROWS[row] - below * 0.45 * behind;
        // Rays fan out from the middle of the head; the reach turns a height into an elevation.
        const reach = 0.092;
        origin.set(eyes.x, eyes.y - 0.012 * size, eyes.z);
        const rise = clamp((height + 0.012) / 0.128, -0.985, 0.985);
        const flat = Math.sqrt(1 - rise * rise);
        direction.set(x * flat * reach, rise * 0.128, z * flat * reach);
        return;
      }
      const k = NECK_ROWS[row - FACE_ROWS.length];
      origin.lerpVectors(top, base, k);
      direction.set(x, -0.8 * (1 - k) ** 2 * (1 - behind) + COLLAR_SLOPE * z * k, z);
    },
  });
}

// Rings of rays around a limb of two bones, its middle joint rounded so that rings never cross.
function limbSurface(
  field: Field,
  upper: Frame,
  lower: Frame,
  length: number,
  stations: readonly number[],
  columns: number,
): Surface {
  const rounding = 0.055;
  const at = (s: number) =>
    s < length ? place(upper, [0, -s, 0]) : place(lower, [0, length - s, 0]);
  const start = at(length - rounding);
  const corner = at(length);
  const end = at(length + rounding);
  const side = new Vector3(1, 0, 0).applyQuaternion(upper.rotation);
  const down = new Vector3();
  const front = new Vector3();
  return castGrid(field, {
    rows: stations.length,
    columns,
    wrap: true,
    ray(row, column, origin, direction) {
      const s = stations[row];
      const k = clamp((s - length + rounding) / (2 * rounding), 0, 1);
      if (k > 0 && k < 1) {
        origin
          .copy(start)
          .multiplyScalar((1 - k) * (1 - k))
          .addScaledVector(corner, 2 * k * (1 - k))
          .addScaledVector(end, k * k);
        down
          .lerpVectors(corner, end, k)
          .sub(front.lerpVectors(start, corner, k))
          .normalize();
      } else {
        origin.copy(at(s));
        down.set(0, -1, 0).applyQuaternion(s < length ? upper.rotation : lower.rotation);
      }
      front.crossVectors(down, side);
      const angle = (column / columns) * Math.PI * 2;
      direction.copy(front).multiplyScalar(Math.cos(angle)).addScaledVector(side, Math.sin(angle));
    },
  });
}

function stations(from: number, to: number, step: number): number[] {
  const count = Math.round((to - from) / step);
  return Array.from({ length: count + 1 }, (_, i) => from + ((to - from) * i) / count);
}

export function bodyParts(
  physique: Physique,
  p: Proportions,
  frames: readonly Frame[],
  hidden?: Hidden,
): BodyParts {
  const skull = frames[BONE.hair];
  const upperArm = frames[BONE.upperArm];
  const thigh = frames[BONE.thigh];
  const hand = frames[BONE.hand];
  const foot = frames[BONE.foot];

  const center = [...physique.core(), ...headCenter(skull, physique.features)];
  const side: Volume[] = [
    ...headSide(skull, physique.features),
    ...physique.torsoSide(frames),
    ...physique.arm(frames),
    ...physique.leg(frames),
    ...handVolumes(frames, physique.hand),
    ...footVolumes(frames, p.ankle),
  ];
  const both = (volumes: readonly Volume[]) =>
    volumes.flatMap((volume) => [volume, mirrorVolume(volume)]);
  const volumes = [...center, ...both(side)];
  const ear = earVolumes(skull, physique.features);
  const scalp = blendVolumes(volumes);
  const field = blendVolumes([...volumes, ...both(ear)]);

  const still: Frame = { position: new Vector3(), rotation: new Quaternion() };
  const offset = new Vector3();
  // True for the part of a limb that its own surface already covers.
  const limb = ({ position, rotation }: Frame, from: number, radius: number) => {
    const down = new Vector3(0, -1, 0).applyQuaternion(rotation);
    return (point: Vector3) => {
      offset.set(Math.abs(point.x), point.y, point.z).sub(position);
      const along = offset.dot(down);
      return along > from && offset.addScaledVector(down, -along).length() < radius;
    };
  };
  const inArm = limb(upperArm, 0.135, 0.085);
  const inThigh = limb(thigh, 0.215, 0.13);
  const top = p.neck[1] + 0.095;
  const belowNeck = ({ y, z }: Vector3) => y < top + COLLAR_SLOPE * (z - p.neck[2]);

  const torso = surfaceNets(scalp, {
    frame: still,
    min: [-0.32, hidden ? hidden.waist - 0.03 : p.hip[1] - 0.24, -0.2],
    max: [0.32, top + 0.045, 0.24],
    cell: [0.0175, 0.0202, 0.0175],
    keep: (point) =>
      belowNeck(point) && point.y > (hidden?.waist ?? 0) && !inArm(point) && !inThigh(point),
  });

  const handSurface = surfaceNets(scalp, {
    frame: hand,
    min: [-0.085 * physique.hand, -0.2 * physique.hand, -0.052 * physique.hand],
    max: [0.028 * physique.hand, 0.014, 0.088 * physique.hand],
    cell: [0.0072, 0.0098, 0.0072],
  });
  const footSurface = surfaceNets(scalp, {
    frame: foot,
    min: [-0.056, -p.ankle - 0.008, -0.075],
    max: [0.058, 0.04, 0.215],
    cell: [0.0095, 0.0098, 0.0115],
  });
  // The ear overhangs the head: it is a surface of its own, resting on the bare head.
  const { size } = physique.features;
  const temple = skull.position.clone().add(new Vector3(0.08 * size, -0.012 * size, -0.01));
  const earSurface = surfaceNets(field, {
    frame: { position: temple, rotation: turn(new Vector3(0, 1, 0), -26) },
    min: [-0.024, -0.041, -0.031],
    max: [0.021, 0.041, 0.038],
    cell: [0.0046, 0.0055, 0.0046],
    keep: ({ x, y, z }) => scalp(x, y, z) > 0.0007,
  });
  const armLength = p.upperArm + p.forearm;
  const legLength = p.thigh + p.shin;
  const armSurface = limbSurface(
    scalp,
    upperArm,
    frames[BONE.forearm],
    p.upperArm,
    stations(0.1, armLength - 0.004, 0.026),
    16,
  );
  const legSurface = limbSurface(
    scalp,
    thigh,
    frames[BONE.shin],
    p.thigh,
    stations(hidden?.thigh ?? 0.18, legLength - 0.025, 0.024),
    20,
  );
  return {
    field,
    scalp,
    head: headSurface(scalp, skull, size, top - 0.032),
    ears: [earSurface, mirrored(earSurface)],
    trunk: [torso, armSurface, legSurface, mirrored(armSurface), mirrored(legSurface)],
    extremities: [handSurface, footSurface, mirrored(handSurface), mirrored(footSurface)],
  };
}
