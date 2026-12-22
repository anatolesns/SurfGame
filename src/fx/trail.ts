import {
  BufferAttribute,
  DoubleSide,
  DynamicDrawUsage,
  HalfFloatType,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  LinearFilter,
  Mesh,
  OrthographicCamera,
  RepeatWrapping,
  RGBAFormat,
  ShaderMaterial,
  type Texture,
  Vector2,
  type WebGLRenderer,
  WebGLRenderTarget,
} from 'three';
import { modulo } from '@src/core/math';

// Patch of water covered by the map, in meters. It wraps around, like the water it follows.
export const TRAIL = { width: 48, height: 24, seconds: 2.6, period: 32 } as const;

export interface Trail {
  // r: birth time modulo the period, g: strength.
  readonly texture: Texture;
  // Extends the wake to a new point of the water, in water coordinates.
  draw(
    renderer: WebGLRenderer,
    x: number,
    y: number,
    width: number,
    strength: number,
    time: number,
  ): void;
  // Lifts the pen: the next point starts a new line.
  lift(): void;
}

export function createTrail(): Trail {
  const target = new WebGLRenderTarget(1024, 512, {
    type: HalfFloatType,
    format: RGBAFormat,
    wrapS: RepeatWrapping,
    wrapT: RepeatWrapping,
    minFilter: LinearFilter,
    magFilter: LinearFilter,
    depthBuffer: false,
  });

  // Two quads per frame (eraser ahead, then the new segment), copied around to wrap.
  const corners = new BufferAttribute(new Float32Array(8 * 3), 3).setUsage(DynamicDrawUsage);
  const values = new BufferAttribute(new Float32Array(8 * 3), 3).setUsage(DynamicDrawUsage);
  const geometry = new InstancedBufferGeometry();
  geometry.setAttribute('position', corners);
  geometry.setAttribute('aValue', values);
  geometry.setIndex([0, 1, 2, 2, 1, 3, 4, 5, 6, 6, 5, 7]);
  const copies = [-1, 0, 1].flatMap((x) => [-1, 0, 1].flatMap((y) => [x, y]));
  geometry.setAttribute('aCopy', new InstancedBufferAttribute(new Float32Array(copies), 2));
  geometry.instanceCount = 9;
  const mesh = new Mesh(
    geometry,
    new ShaderMaterial({
      depthTest: false,
      depthWrite: false,
      side: DoubleSide,
      vertexShader: `attribute vec3 aValue;
        attribute vec2 aCopy;
        varying vec3 vValue;
        void main() {
          vValue = aValue;
          gl_Position = vec4((position.xy + aCopy) * 2.0 - 1.0, 0.0, 1.0);
        }`,
      fragmentShader: `varying vec3 vValue;
        void main() {
          float across = 1.0 - vValue.z * vValue.z;
          gl_FragColor = vec4(vValue.x, vValue.y * across, 0.0, 1.0);
        }`,
    }),
  );
  mesh.frustumCulled = false;
  const camera = new OrthographicCamera();

  const last = new Vector2();
  // Half width of the wake, at the previous point and at the new one.
  const lastSide = new Vector2();
  const side = new Vector2();
  let drawing = false;
  let joined = false;
  let cleared = false;

  function quad(
    first: number,
    points: readonly [number, number][],
    birth: number,
    strength: number,
  ) {
    points.forEach(([x, y], i) => {
      corners.setXYZ(first + i, x / TRAIL.width, y / TRAIL.height, 0);
      values.setXYZ(first + i, birth, strength, i % 2 === 0 ? -1 : 1);
    });
  }

  return {
    texture: target.texture,
    lift: () => {
      drawing = false;
    },
    draw(renderer, x, y, width, strength, time) {
      const autoClear = renderer.autoClear;
      renderer.autoClear = false;
      renderer.setRenderTarget(target);
      if (!cleared) {
        renderer.setClearColor(0x000000, 0);
        renderer.clear();
        cleared = true;
      }
      if (drawing && Math.hypot(x - last.x, y - last.y) < 4) {
        // Work near the origin of the map: water coordinates keep growing during a ride.
        const ox = Math.floor(x / TRAIL.width) * TRAIL.width;
        const oy = Math.floor(y / TRAIL.height) * TRAIL.height;
        const ax = last.x - ox;
        const ay = last.y - oy;
        const bx = x - ox;
        const by = y - oy;
        side.set(-(by - ay), bx - ax).setLength(width / 2);
        if (!joined) lastSide.copy(side);
        const birth = modulo(time, TRAIL.period);
        quad(
          0,
          [
            [bx + 9, -TRAIL.height],
            [bx + 9, 2 * TRAIL.height],
            [bx + 20, -TRAIL.height],
            [bx + 20, 2 * TRAIL.height],
          ],
          birth,
          0,
        );
        quad(
          4,
          [
            [ax - lastSide.x, ay - lastSide.y],
            [ax + lastSide.x, ay + lastSide.y],
            [bx - side.x, by - side.y],
            [bx + side.x, by + side.y],
          ],
          birth,
          strength,
        );
        corners.needsUpdate = true;
        values.needsUpdate = true;
        renderer.render(mesh, camera);
        lastSide.copy(side);
        joined = true;
      } else joined = false;
      renderer.setRenderTarget(null);
      renderer.autoClear = autoClear;
      last.set(x, y);
      drawing = true;
    },
  };
}
