import { Bone, type BufferGeometry, type Material, Matrix4, Skeleton, SkinnedMesh } from 'three';
import { BONE_COUNT } from '@src/surfer/skeleton';
import type { Frame } from './field';

// Bones share the parent of the meshes and are not nested: the solver places each of them directly.
export function createBones(): Bone[] {
  return Array.from({ length: BONE_COUNT }, () => new Bone());
}

// Every bone is bound with no rotation: animation gives it the turn made since the bind pose.
export function bindSkeleton(bones: Bone[], frames: readonly Frame[]): Skeleton {
  const inverses = frames.map(({ position }) =>
    new Matrix4().makeTranslation(-position.x, -position.y, -position.z),
  );
  return new Skeleton(bones, inverses);
}

export function skinnedMesh(
  geometry: BufferGeometry,
  material: Material,
  skeleton: Skeleton,
): SkinnedMesh {
  const mesh = new SkinnedMesh(geometry, material);
  mesh.bind(skeleton, new Matrix4());
  // The bind pose says nothing about where the limbs are now.
  mesh.frustumCulled = false;
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}
