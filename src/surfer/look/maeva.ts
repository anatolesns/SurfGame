import { Vector3 } from 'three';
import { type Frame, place } from '@src/surfer/body/field';
import { maevaPhysique } from '@src/surfer/body/physiqueMaeva';
import { growMaevaHair, MAEVA_HAIRLINE } from '@src/surfer/hair/styleMaeva';
import { BONE, PROPORTIONS } from '@src/surfer/skeleton';
import { createBodyTexture } from './atlas';
import type { LookDesign } from './design';
import { paintFace } from './faceArt';
import { paintHairline } from './hairlineArt';
import { paintSuit, SUIT } from './suitArt';

const { shoulder, hip, neck, upperArm } = PROPORTIONS.maeva;
const joint = new Vector3(...shoulder);
const mirrored = new Vector3();
// The collar climbs behind the neck.
const COLLAR = { height: neck[1] + 0.034, slope: 0.36 };

function covers({ x, y, z }: Vector3): boolean {
  if (y < SUIT.hem || y > COLLAR.height + 0.008 - COLLAR.slope * (z - neck[2])) return false;
  return Math.abs(x) < 0.2 || mirrored.set(Math.abs(x), y, z).distanceTo(joint) < SUIT.sleeve;
}

function hems(frames: readonly Frame[]) {
  const around = (bone: number, along: number, width: number) => ({
    center: place(frames[bone], [0, -along, 0]),
    axis: new Vector3(0, -1, 0).applyQuaternion(frames[bone].rotation),
    width,
  });
  return {
    paired: [
      around(BONE.forearm, SUIT.sleeve - upperArm, 0.026),
      around(BONE.thigh, hip[1] - SUIT.hem, 0.028),
    ],
    neck: {
      center: new Vector3(0, COLLAR.height, neck[2]),
      axis: new Vector3(0, 1, COLLAR.slope).normalize(),
      width: 0.026,
    },
  };
}

export const maeva: LookDesign = {
  proportions: PROPORTIONS.maeva,
  physique: maevaPhysique,
  hairline: MAEVA_HAIRLINE,
  growHair: growMaevaHair,
  suit: { covers, hems },
  paintBody: () =>
    createBodyTexture({
      skin: '#b27a55',
      suit: { trim: '#0c2933', panel: paintSuit },
      face: (ctx) => {
        paintFace(ctx, {
          brow: '#2e1910',
          browHeight: 0.0046,
          iris: '#40240f',
          lash: 1.45,
          lipUpper: '#a04a40',
          lipLower: '#b45a4c',
          zinc: '#ff7f66',
          freckles: '112, 58, 36',
        });
        paintHairline(ctx, MAEVA_HAIRLINE, '#3a2318');
      },
    }),
};
