import { type CanvasTexture, Group, type Material, Vector3 } from 'three';
import { bindSkeleton, createBones, skinnedMesh } from './body/figure';
import { createFigureGeometry } from './figureGeometry';
import type { LookDesign } from './look/design';
import { Choreographer } from './motion/choreographer';
import { HairMotion } from './motion/hairMotion';
import { Puppet } from './motion/puppet';
import { BodySolver } from './motion/solver';
import { BONE, bindPose, RIGHT } from './skeleton';
import type { SurferPose } from './types';

export interface FigureMaterials {
  skin: Material;
  cloth: Material;
  hair: Material;
}

export interface Figure {
  readonly root: Group;
  // Paintings of the skin and of the clothes.
  readonly skinMap: CanvasTexture;
  readonly clothMap: CanvasTexture | null;
  update(pose: SurferPose, dt: number): void;
  // Positions in the axes of the root, valid after an update.
  palm(side: 'front' | 'back', out: Vector3): Vector3;
  face(out: Vector3): Vector3;
}

export function createFigure(design: LookDesign, materials: FigureMaterials): Figure {
  const { proportions, physique, shorts } = design;
  const frames = bindPose(proportions);
  const { skin, hair, cloth } = createFigureGeometry(design, frames);
  const root = new Group();
  const bones = createBones();
  const skeleton = bindSkeleton(bones, frames);
  root.add(...bones);
  root.add(skinnedMesh(skin, materials.skin, skeleton));
  if (cloth) root.add(skinnedMesh(cloth, materials.cloth, skeleton));
  root.add(skinnedMesh(hair, materials.hair, skeleton));

  const choreographer = new Choreographer(proportions, physique.hand);
  const solver = new BodySolver(proportions, physique.hand);
  const hairMotion = new HairMotion(proportions, frames);
  const puppet = new Puppet(bones, frames);
  const local = new Vector3();
  const from = (bone: number, x: number, y: number, z: number, out: Vector3) => {
    const { position, rotation } = solver.bones[bone];
    return out.copy(local.set(x, y, z).applyQuaternion(rotation)).add(position);
  };
  return {
    root,
    skinMap: design.paintBody(),
    clothMap: shorts?.paint() ?? null,
    update(pose, dt) {
      const solved = solver.solve(choreographer.update(pose, dt));
      hairMotion.update(solved, root, pose.wind, dt);
      puppet.apply(solved);
    },
    palm: (side, out) => from(BONE.hand + (side === 'back' ? RIGHT : 0), 0, -0.09, 0, out),
    face: (out) => from(BONE.head, 0, 0.08, 0.02, out),
  };
}
