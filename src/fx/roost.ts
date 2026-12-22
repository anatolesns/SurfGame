import {
  BufferAttribute,
  BufferGeometry,
  DataTexture,
  DoubleSide,
  FloatType,
  type IUniform,
  Mesh,
  RGBAFormat,
  ShaderMaterial,
  type Texture,
  Vector3,
} from 'three';
import { type SprayLight, sprayLightGlsl } from '@src/fx/sprayLight';

const COLUMNS = 96;
const ROWS = 9;
const SECONDS = 0.95;

const vertexShader = /* glsl */ `
  attribute vec2 aGrid;  // column, height in [0, 1]
  uniform sampler2D uColumns;
  uniform float uTime, uHead;
  uniform vec3 uAir;
  varying vec4 vSheet;  // distance along the sheet, height, age, strength
  varying vec3 vWorld;

  void main() {
    int column = int(mod(uHead - aGrid.x, float(${COLUMNS})));
    vec4 start = texelFetch(uColumns, ivec2(column, 0), 0);
    vec4 throwing = texelFetch(uColumns, ivec2(column, 1), 0);
    vec4 leaving = texelFetch(uColumns, ivec2(column, 2), 0);
    float h = aGrid.y, seconds = max(uTime - start.w, 0.0);
    // Each column is a jet: slow droplets stay by the water, fast ones reach the top.
    vec3 speed = mix(leaving.xyz, throwing.xyz, pow(h, 0.8));
    float slowed = (1.0 - exp(-1.5 * seconds)) / 1.5;
    vec3 p = start.xyz + uAir * seconds + (speed - uAir) * slowed;
    p.y -= 4.9 * seconds * seconds * mix(0.35, 1.0, h);
    vWorld = p;
    vSheet = vec4(leaving.w, h, seconds / ${SECONDS.toFixed(2)}, throwing.w);
    gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
  }
`;

const fragmentShader = /* glsl */ `
  uniform sampler2D uFoam;
  uniform vec3 uWaterThin;
  ${sprayLightGlsl}
  varying vec4 vSheet;
  varying vec3 vWorld;
  void main() {
    float h = vSheet.y, age = vSheet.z, strength = vSheet.w;
    if (age >= 1.0 || strength < 0.02) discard;
    // Jets run up the sheet and tear into filaments, then droplets.
    vec4 jets = texture2D(uFoam, vec2(vSheet.x / 1.5, h * 0.35 - age * 0.12));
    vec4 grain = texture2D(uFoam, vec2(vSheet.x / 0.55, h * 1.3 - age * 0.5) + 0.4);
    float body = jets.b * 0.45 + grain.g * 0.35 + grain.r * 0.2;
    float tear = 0.2 + 0.42 * h + 0.5 * age;
    float density = smoothstep(tear - 0.1, tear + 0.24, body);
    // The foot of the sheet melts into the water it comes from.
    float foot = smoothstep(0.0, 0.16 + 0.3 * age, h + (jets.b - 0.5) * 0.16);
    float alpha = density * strength * foot * (1.0 - h * h * 0.85) * (1.0 - age) * smoothstep(0.0, 0.06, age);
    if (alpha < 0.01) discard;
    vec3 light = sprayLight(cameraPosition - vWorld, 1.0 - density * 0.6);
    vec3 color = mix(uFoamColor, uWaterThin * 1.2, 0.45 * (1.0 - h) * (1.0 - age)) * light;
    gl_FragColor = vec4(color * (0.75 + 0.4 * grain.g), min(alpha, 0.9));
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

export interface Jet {
  position: Vector3;
  // Velocity of the fastest droplets, then of the water leaving the rail.
  top: Vector3;
  base: Vector3;
  // [0, 1]
  strength: number;
}

// Curtain of water thrown by the rail: a strip with one new column per frame.
export interface Roost {
  readonly mesh: Mesh;
  push(jet: Jet, time: number): void;
  // `air` is the air velocity in the frame of the wave.
  update(time: number, air: Vector3): void;
}

export function createRoost(
  foam: Texture,
  light: SprayLight,
  waterThin: IUniform,
  time: IUniform<number>,
): Roost {
  const data = new Float32Array(COLUMNS * 3 * 4);
  const columns = new DataTexture(data, COLUMNS, 3, RGBAFormat, FloatType);
  const grid = new Float32Array(COLUMNS * ROWS * 2);
  const index: number[] = [];
  for (let c = 0; c < COLUMNS; c++) {
    for (let r = 0; r < ROWS; r++) {
      const v = c * ROWS + r;
      grid.set([c, r / (ROWS - 1)], v * 2);
      if (c < COLUMNS - 1 && r < ROWS - 1) {
        index.push(v, v + ROWS, v + 1, v + 1, v + ROWS, v + ROWS + 1);
      }
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(COLUMNS * ROWS * 3), 3));
  geometry.setAttribute('aGrid', new BufferAttribute(grid, 2));
  geometry.setIndex(index);

  const uniforms = {
    ...light,
    uFoam: { value: foam },
    uColumns: { value: columns },
    uWaterThin: waterThin,
    uTime: time,
    uHead: { value: 0 },
    uAir: { value: new Vector3() },
  };
  const mesh = new Mesh(
    geometry,
    new ShaderMaterial({
      uniforms,
      vertexShader,
      fragmentShader,
      transparent: true,
      depthWrite: false,
      side: DoubleSide,
    }),
  );
  mesh.frustumCulled = false;
  mesh.renderOrder = 4;
  let head = 0;
  let length = 0;

  return {
    mesh,
    push({ position, top, base, strength }, now) {
      const before = head * 4;
      head = (head + 1) % COLUMNS;
      length += Math.hypot(
        position.x - data[before] + (data[before + 3] - now) * base.x,
        position.y - data[before + 1],
        position.z - data[before + 2],
      );
      if (length > 1000) length = 0;
      data.set([position.x, position.y, position.z, now], head * 4);
      data.set([top.x, top.y, top.z, strength], (COLUMNS + head) * 4);
      data.set([base.x, base.y, base.z, length], (2 * COLUMNS + head) * 4);
      columns.needsUpdate = true;
      uniforms.uHead.value = head;
    },
    update(now, air) {
      uniforms.uAir.value.copy(air);
      mesh.visible = now - data[head * 4 + 3] < SECONDS;
    },
  };
}
