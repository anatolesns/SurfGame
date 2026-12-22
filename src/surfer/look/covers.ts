import { Vector3 } from 'three';
import type { Frame, Triple } from '@src/surfer/body/field';
import type { Cover, Part, Vertex } from '@src/surfer/body/meshBuilder';
import { hairlineAt } from '@src/surfer/hair/cap';
import { BONE } from '@src/surfer/skeleton';
import { faceUv, panelUv, shortsUv, SKIN_UV, TRIM_UV } from './atlas';
import type { LookDesign } from './design';
import type { createFlattener } from './pattern';
import { skinTint, warmth } from './shading';

type Flattener = ReturnType<typeof createFlattener>;

interface CoverSource {
  design: LookDesign;
  frames: readonly Frame[];
  flattener: Flattener;
}

// Fabric fades to black in the folds, it does not blush like skin.
function clothTint({ openness }: Vertex): Triple {
  return [openness, openness, openness];
}

export function skinCovers(source: CoverSource): Record<'head' | 'body' | 'hem', Cover> {
  const { frames, flattener } = source;
  const { physique, hairline, suit } = source.design;
  const skull = frames[BONE.hair].position;
  const { size } = physique.features;
  const at = (bone: number, radius: number) => ({ at: frames[bone].position, radius });
  const spots = [
    at(BONE.elbow, 0.075),
    at(BONE.knee, 0.11),
    at(BONE.fingers, 0.06),
    at(BONE.foot, 0.07),
    { at: new Vector3(0.08, -0.012, -0.01).multiplyScalar(size).add(skull), radius: 0.045 },
    { at: new Vector3(0.05, -0.03, 0.055).multiplyScalar(size).add(skull), radius: 0.045 },
  ];
  const skin = ({ openness, position }: Vertex) => skinTint(openness, warmth(position, spots));
  const onHead = ({ position }: Vertex): Triple => [
    (position.x - skull.x) / size,
    (position.y - skull.y) / size,
    (position.z - skull.z) / size,
  ];

  return {
    head: {
      bare: (vertex) => onHead(vertex)[2] < 0.004,
      depth: () => 1,
      uv: (vertex, part) => {
        if (part === 'bare') return SKIN_UV;
        const [x, y] = onHead(vertex);
        return faceUv(x, Math.max(y, -0.136));
      },
      color: skin,
      finish: (vertex) => [1, vertex.openness ** 2],
      hidden: (vertex) => {
        const [x, y, z] = onHead(vertex);
        return y > hairlineAt(hairline, (Math.atan2(x, z) * 180) / Math.PI) + 0.03;
      },
    },
    body: {
      bare: ({ standing }) => !suit?.covers(standing),
      depth: ({ standing, influences }) => flattener.depth(standing, influences),
      uv: ({ standing, influences }, part) =>
        part === 'bare' ? SKIN_UV : panelUv(part, flattener.flatten(standing, influences, part)),
      color: (vertex, part) => (part === 'bare' ? skin(vertex) : clothTint(vertex)),
      finish: (vertex, part) => [part === 'bare' ? 1 : 1.25, vertex.openness ** 2],
    },
    hem: {
      bare: () => false,
      depth: () => 1,
      uv: () => TRIM_UV,
      color: clothTint,
      finish: (vertex) => [1.1, vertex.openness ** 2],
    },
  };
}

export function shortsCover(flattener: Flattener): Cover {
  const side = (part: Part) => (part === 'back' ? 'back' : 'front');
  return {
    bare: () => false,
    depth: ({ standing, influences }) => flattener.depth(standing, influences),
    uv: ({ standing, influences }, part) =>
      shortsUv(side(part), flattener.flatten(standing, influences, side(part))),
    color: clothTint,
    finish: ({ openness }) => [1, openness],
  };
}
