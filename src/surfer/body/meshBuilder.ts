import { type BufferGeometry, Vector3 } from 'three';
import { type Field, openness } from './field';
import { SkinBuffer, type SkinVertex } from './skinBuffer';
import type { Influences } from './skinWeights';
import type { Surface } from './surface';

export interface Vertex {
  position: Vector3;
  normal: Vector3;
  // Same point on the standing body.
  standing: Vector3;
  influences: Influences;
  // Share of the space above it that is free, 1 in the open and lower in folds.
  openness: number;
}

export type Part = 'front' | 'back' | 'bare';

// How a surface is painted. Triangles are shared between a front and a back painting and the bare
// skin; the vertices on the seams are doubled.
export interface Cover {
  // Without any painting: a triangle is bare as soon as one of its corners is.
  bare: (vertex: Vertex) => boolean;
  // Positive in front of the seam between the two paintings.
  depth: (vertex: Vertex) => number;
  uv: (vertex: Vertex, part: Part) => SkinVertex['uv'];
  color: (vertex: Vertex, part: Part) => SkinVertex['color'];
  finish: (vertex: Vertex, part: Part) => SkinVertex['finish'];
  // Triangles fully hidden under hair or clothes are dropped.
  hidden?: (vertex: Vertex) => boolean;
}

export class MeshBuilder {
  private readonly buffer = new SkinBuffer();

  constructor(
    private readonly weigh: (position: Vector3) => Influences,
    private readonly stand: (position: Vector3, influences: Influences, out: Vector3) => Vector3,
    private readonly field: Field,
  ) {}

  add(surface: Surface, cover: Cover): void {
    const count = surface.positions.length / 3;
    const vertices = Array.from({ length: count }, (_, i): Vertex => {
      const position = new Vector3().fromArray(surface.positions, i * 3);
      const normal = new Vector3().fromArray(surface.normals, i * 3);
      const influences = this.weigh(position);
      return {
        position,
        normal,
        standing: this.stand(position, influences, new Vector3()),
        influences,
        openness: openness(this.field, position, normal),
      };
    });
    const bare = vertices.map(cover.bare);
    const depths = vertices.map((vertex, i) => (bare[i] ? 0 : cover.depth(vertex)));
    const hidden = vertices.map((vertex) => cover.hidden?.(vertex) ?? false);
    const copies: Record<Part, Map<number, number>> = {
      front: new Map(),
      back: new Map(),
      bare: new Map(),
    };
    const partOf = (corners: readonly number[]): Part => {
      if (corners.some((corner) => bare[corner])) return 'bare';
      return corners.reduce((sum, corner) => sum + depths[corner], 0) >= 0 ? 'front' : 'back';
    };
    const { indices } = surface;
    for (let i = 0; i < indices.length; i += 3) {
      const corners = [indices[i], indices[i + 1], indices[i + 2]];
      if (corners.every((corner) => hidden[corner])) continue;
      const part = partOf(corners);
      const [a, b, c] = corners.map((corner) => {
        const known = copies[part].get(corner);
        if (known !== undefined) return known;
        const vertex = vertices[corner];
        const copy = this.buffer.push({
          ...vertex,
          uv: cover.uv(vertex, part),
          color: cover.color(vertex, part),
          finish: cover.finish(vertex, part),
        });
        copies[part].set(corner, copy);
        return copy;
      });
      this.buffer.triangle(a, b, c);
    }
  }

  build(): BufferGeometry {
    return this.buffer.build();
  }
}
