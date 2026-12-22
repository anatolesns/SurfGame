import { BufferGeometry, Float32BufferAttribute, Uint16BufferAttribute, type Vector3 } from 'three';
import type { Triple } from './field';
import type { Influences } from './skinWeights';

export interface SkinVertex {
  position: Vector3;
  normal: Vector3;
  uv: readonly [number, number];
  color: Triple;
  finish: readonly [roughness: number, openness: number];
  influences: Influences;
}

// Growing list of skinned vertices and triangles.
export class SkinBuffer {
  private readonly positions: number[] = [];
  private readonly normals: number[] = [];
  private readonly uvs: number[] = [];
  private readonly colors: number[] = [];
  private readonly finishes: number[] = [];
  private readonly bones: number[] = [];
  private readonly weights: number[] = [];
  private readonly indices: number[] = [];

  push({ position, normal, uv, color, finish, influences }: SkinVertex): number {
    this.positions.push(position.x, position.y, position.z);
    this.normals.push(normal.x, normal.y, normal.z);
    this.uvs.push(...uv);
    this.colors.push(...color);
    this.finishes.push(...finish);
    this.bones.push(...influences.bones);
    this.weights.push(...influences.weights);
    return this.positions.length / 3 - 1;
  }

  triangle(a: number, b: number, c: number): void {
    this.indices.push(a, b, c);
  }

  build(): BufferGeometry {
    const geometry = new BufferGeometry();
    const attribute = (name: string, values: number[], size: number) =>
      geometry.setAttribute(name, new Float32BufferAttribute(values, size));
    attribute('position', this.positions, 3);
    attribute('normal', this.normals, 3);
    attribute('uv', this.uvs, 2);
    attribute('color', this.colors, 3);
    attribute('finish', this.finishes, 2);
    attribute('skinWeight', this.weights, 4);
    geometry.setAttribute('skinIndex', new Uint16BufferAttribute(this.bones, 4));
    geometry.setIndex(this.indices);
    return geometry;
  }
}
