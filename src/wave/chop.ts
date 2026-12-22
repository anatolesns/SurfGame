import { smoothstep } from '@src/core/math';

// Gentle chop of the open water, absent from the face. Shared by the picture and by what floats.
const RIPPLES = [
  { x: 0.07, y: 0.31, pace: 0.5, height: 0.16 },
  { x: -0.12, y: 0.17, pace: -0.42, height: 0.2 },
  { x: 0.43, y: 0.52, pace: 1.1, height: 0.05 },
] as const;

const number = (value: number) => value.toFixed(3);

export const chopGlsl = /* glsl */ `
  float chop(vec2 water) {
    return ${RIPPLES.map(
      ({ x, y, pace, height }) =>
        `sin(water.x * ${number(x)} + water.y * ${number(y)} + uTime * ${number(pace)}) * ${number(height)}`,
    ).join(' + ')};
  }

  float calm(float z) {
    return smoothstep(1.0, 14.0, abs(z) + 2.0);
  }
`;

// Height added to the open water at a place of the water skin, `z` meters away from the wave line.
export function chopAt(waterX: number, waterY: number, z: number, time: number): number {
  let sum = 0;
  for (const { x, y, pace, height } of RIPPLES) {
    sum += Math.sin(waterX * x + waterY * y + time * pace) * height;
  }
  return sum * smoothstep(1, 14, Math.abs(z) + 2);
}
