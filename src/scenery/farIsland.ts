import {
  BufferAttribute,
  BufferGeometry,
  Color,
  type IUniform,
  Mesh,
  MeshBasicMaterial,
} from 'three';
import { lerp } from '@src/core/math';
import { createNoise } from '@src/core/noise';
import type { Ambience } from '@src/world/ambience';
import { patchShader } from './shaderPatch';

const DISTANCE = 7800;

// Skyline seen from the wave: [azimuth from +X toward the sea, elevation], in degrees.
const SKYLINE: readonly (readonly [number, number])[] = [
  [-13, 0],
  [-12, 0.3],
  [-11.2, 0.75],
  [-10.5, 1.1],
  [-9.8, 0.95],
  [-9.1, 1.65],
  [-8.6, 2.2],
  [-8.1, 1.9],
  [-7.5, 2.55],
  [-6.8, 3.5],
  [-6.35, 2.85],
  [-5.7, 2.3],
  [-5.1, 2.75],
  [-4.75, 3.4],
  [-4.45, 2.6],
  [-3.8, 2],
  [-3.1, 2.2],
  [-2.5, 1.5],
  [-1.7, 1.2],
  [-0.9, 0.65],
  [0, 0.35],
  [1, 0],
];

export interface FarIsland {
  mesh: Mesh;
  update(ambience: Ambience): void;
}

// Hazy silhouette on the horizon. It is too far to move with the ride.
export function createFarIsland(): FarIsland {
  const noise = createNoise(77);
  const degree = Math.PI / 180;
  const positions: number[] = [];
  const heights: number[] = [];
  const indices: number[] = [];
  let step = 0;
  for (let azimuth = SKYLINE[0][0]; azimuth <= 1; azimuth += 0.07) {
    while (azimuth > SKYLINE[step + 1][0] && step < SKYLINE.length - 2) step++;
    const [a0, e0] = SKYLINE[step];
    const [a1, e1] = SKYLINE[step + 1];
    const crest = lerp(e0, e1, (azimuth - a0) / (a1 - a0));
    const jagged =
      crest * (1 + 0.1 * noise.noise2(azimuth * 5, 3) + 0.06 * noise.noise2(azimuth * 14, 8));
    const x = DISTANCE * Math.cos(azimuth * degree);
    const z = DISTANCE * Math.sin(azimuth * degree);
    positions.push(x, -40, z, x, DISTANCE * Math.tan(Math.max(0, jagged) * degree), z);
    heights.push(0, Math.max(0, jagged) / 3.5);
    const i = heights.length;
    if (i > 2) indices.push(i - 4, i - 2, i - 1, i - 4, i - 1, i - 3);
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(positions), 3));
  geometry.setAttribute('height', new BufferAttribute(new Float32Array(heights), 1));
  geometry.setIndex(indices);

  const silhouette: IUniform<Color> = { value: new Color() };
  const material = new MeshBasicMaterial({ transparent: true, depthWrite: false, fog: false });
  patchShader(material, {
    name: 'far-island',
    uniforms: { silhouette },
    vertex: {
      common: 'attribute float height;\nvarying float vHeight;\n#include <common>',
      begin_vertex: '#include <begin_vertex>\nvHeight = height;',
    },
    fragment: {
      common: 'varying float vHeight;\nuniform vec3 silhouette;\n#include <common>',
      color_fragment:
        'diffuseColor = vec4(silhouette, mix(0.22, 0.62, smoothstep(0.0, 0.7, vHeight)));',
    },
  });
  const mesh = new Mesh(geometry, material);
  mesh.frustumCulled = false;
  mesh.renderOrder = -10;
  return {
    mesh,
    update({ skyZenith, haze }) {
      silhouette.value.copy(skyZenith).multiplyScalar(0.85).lerp(haze, 0.32);
    },
  };
}
