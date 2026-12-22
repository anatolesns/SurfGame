import type { BufferGeometry } from 'three';
import type { Frame } from './body/field';
import { hemSurface } from './body/hems';
import { MeshBuilder } from './body/meshBuilder';
import { bodyParts } from './body/patches';
import { cutShorts } from './body/shorts';
import { SkinBuffer } from './body/skinBuffer';
import { createWeigher } from './body/skinWeights';
import { mirrored } from './body/surface';
import { shortsCover, skinCovers } from './look/covers';
import type { LookDesign } from './look/design';
import { createFlattener, createReposer } from './look/pattern';
import { bindPose, STANDING } from './skeleton';

export interface FigureGeometry {
  // Body and the clothes that follow it.
  skin: BufferGeometry;
  hair: BufferGeometry;
  // Loose clothes, for the looks that have some.
  cloth?: BufferGeometry;
}

// Every surface of a surfer, modeled in the bind pose given by `frames`.
export function createFigureGeometry(design: LookDesign, frames: readonly Frame[]): FigureGeometry {
  const { proportions, physique, shorts, suit } = design;
  const standing = bindPose(proportions, STANDING);
  const weigh = createWeigher(proportions, frames, physique.hand);
  const repose = createReposer(frames, standing);
  const flattener = createFlattener(proportions, standing);
  const parts = bodyParts(physique, proportions, frames, shorts?.hidden);
  const covers = skinCovers({ design, frames, flattener });

  const skin = new MeshBuilder(weigh, repose, parts.field);
  skin.add(parts.head, covers.head);
  for (const surface of [...parts.ears, ...parts.trunk, ...parts.extremities]) {
    skin.add(surface, covers.body);
  }
  if (suit) {
    const { paired, neck } = suit.hems(frames);
    const edges = paired.map((hem) => hemSurface(parts.field, hem));
    for (const edge of [...edges, ...edges.map(mirrored), hemSurface(parts.field, neck)]) {
      skin.add(edge, covers.hem);
    }
  }

  const hair = new SkinBuffer();
  design.growHair(hair, {
    body: parts.field,
    scalp: parts.scalp,
    frames,
    size: physique.features.size,
  });
  const geometry: FigureGeometry = { skin: skin.build(), hair: hair.build() };
  if (shorts) {
    const { cloth, surfaces } = cutShorts(parts.field, proportions, frames);
    const builder = new MeshBuilder(weigh, repose, cloth);
    for (const surface of surfaces) builder.add(surface, shortsCover(flattener));
    geometry.cloth = builder.build();
  }
  return geometry;
}
