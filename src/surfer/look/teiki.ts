import { teikiPhysique } from '@src/surfer/body/physiqueTeiki';
import { growTeikiHair, TEIKI_HAIRLINE } from '@src/surfer/hair/styleTeiki';
import { PROPORTIONS } from '@src/surfer/skeleton';
import { createBodyTexture, createShortsTexture } from './atlas';
import type { LookDesign } from './design';
import { paintFace } from './faceArt';
import { paintHairline } from './hairlineArt';
import { paintShorts } from './shortsArt';

export const teiki: LookDesign = {
  proportions: PROPORTIONS.teiki,
  physique: teikiPhysique,
  hairline: TEIKI_HAIRLINE,
  growHair: growTeikiHair,
  shorts: {
    hidden: { waist: 0.955, thigh: 0.19 },
    paint: () => createShortsTexture(paintShorts),
  },
  paintBody: () =>
    createBodyTexture({
      skin: '#a56d49',
      face: (ctx) => {
        paintFace(ctx, {
          brow: '#4a2c17',
          browHeight: 0.0062,
          iris: '#3a2114',
          lash: 1,
          lipUpper: '#874838',
          lipLower: '#985744',
          zinc: '#f4f1e6',
          stubble: '58, 34, 20',
        });
        paintHairline(ctx, TEIKI_HAIRLINE, '#4f301d');
      },
    }),
};
