export function clamp(value: number, min: number, max: number): number {
  return value < min ? min : value > max ? max : value;
}

export function lerp(a: number, b: number, k: number): number {
  return a + (b - a) * k;
}

export function saturate(value: number): number {
  return clamp(value, 0, 1);
}

export function smoothstep(edge0: number, edge1: number, value: number): number {
  const k = saturate((value - edge0) / (edge1 - edge0));
  return k * k * (3 - 2 * k);
}

// Frame-rate independent exponential approach. `rate` is in 1/s.
export function damp(current: number, target: number, rate: number, dt: number): number {
  return lerp(target, current, Math.exp(-rate * dt));
}

export function wrapAngle(angle: number): number {
  return Math.atan2(Math.sin(angle), Math.cos(angle));
}

export function modulo(value: number, period: number): number {
  return ((value % period) + period) % period;
}
