import {
  DataTexture,
  LinearFilter,
  LinearMipmapLinearFilter,
  RepeatWrapping,
  RGBAFormat,
} from 'three';
import { clamp, lerp, modulo } from '@src/core/math';
import { createRandom, type Random } from '@src/core/random';

const SIZE = 256;

// Value noise on a lattice of `cells` x `cells` that wraps around the texture.
function addLattice(target: Float32Array, cells: number, weight: number, random: Random): void {
  const lattice = Float32Array.from({ length: cells * cells }, () => random() * 2 - 1);
  const step = cells / SIZE;
  for (let v = 0; v < SIZE; v++) {
    const y = v * step;
    const y0 = Math.floor(y);
    const fy = y - y0;
    const ky = fy * fy * (3 - 2 * fy);
    const top = y0 * cells;
    const bottom = ((y0 + 1) % cells) * cells;
    for (let u = 0; u < SIZE; u++) {
      const x = u * step;
      const x0 = Math.floor(x);
      const x1 = (x0 + 1) % cells;
      const fx = x - x0;
      const kx = fx * fx * (3 - 2 * fx);
      target[v * SIZE + u] +=
        weight *
        lerp(
          lerp(lattice[top + x0], lattice[top + x1], kx),
          lerp(lattice[bottom + x0], lattice[bottom + x1], kx),
          ky,
        );
    }
  }
}

// Rounded tree crowns packed side by side, 1 at the top of a crown and 0 between them.
function paintCrowns(target: Float32Array, cells: number, random: Random): void {
  const pitch = SIZE / cells;
  target.fill(0);
  for (let cell = 0; cell < cells * cells; cell++) {
    const cx = ((cell % cells) + random()) * pitch;
    const cy = (Math.floor(cell / cells) + random()) * pitch;
    const radius = pitch * (0.62 + 0.42 * random());
    const top = 0.62 + 0.38 * random();
    const reach = Math.ceil(radius);
    for (let dy = -reach; dy <= reach; dy++) {
      for (let dx = -reach; dx <= reach; dx++) {
        const px = Math.floor(cx) + dx;
        const py = Math.floor(cy) + dy;
        const k = 1 - ((px - cx) ** 2 + (py - cy) ** 2) / (radius * radius);
        if (k <= 0) continue;
        const texel = modulo(py, SIZE) * SIZE + modulo(px, SIZE);
        target[texel] = Math.max(target[texel], top * Math.sqrt(k));
      }
    }
  }
}

// Tileable detail shared by the whole coast.
// R, G: slope of the canopy; B: height of the canopy; A: soft noise.
export function createDetailTexture(): DataTexture {
  const random = createRandom(90125);
  const crowns = new Float32Array(SIZE * SIZE);
  paintCrowns(crowns, 13, random);
  const soft = new Float32Array(SIZE * SIZE);
  addLattice(soft, 4, 0.42, random);
  addLattice(soft, 9, 0.28, random);
  addLattice(soft, 21, 0.18, random);
  addLattice(soft, 47, 0.12, random);

  const data = new Uint8Array(SIZE * SIZE * 4);
  for (let v = 0; v < SIZE; v++) {
    for (let u = 0; u < SIZE; u++) {
      const texel = v * SIZE + u;
      const right = crowns[v * SIZE + ((u + 1) % SIZE)];
      const left = crowns[v * SIZE + ((u + SIZE - 1) % SIZE)];
      const up = crowns[((v + 1) % SIZE) * SIZE + u];
      const down = crowns[((v + SIZE - 1) % SIZE) * SIZE + u];
      data[texel * 4] = clamp(128 + (right - left) * 420, 0, 255);
      data[texel * 4 + 1] = clamp(128 + (up - down) * 420, 0, 255);
      data[texel * 4 + 2] = crowns[texel] * 255;
      data[texel * 4 + 3] = clamp(128 + soft[texel] * 190, 0, 255);
    }
  }
  const texture = new DataTexture(data, SIZE, SIZE, RGBAFormat);
  texture.wrapS = texture.wrapT = RepeatWrapping;
  texture.magFilter = LinearFilter;
  texture.minFilter = LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  texture.anisotropy = 4;
  texture.needsUpdate = true;
  return texture;
}
