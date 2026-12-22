import { clamp } from '@src/core/math';

// Monotone cubic through (xs, ys) with xs increasing: smooth, and never overshoots the points.
export function monotoneCurve(xs: readonly number[], ys: readonly number[]) {
  const last = xs.length - 1;
  const slopes = xs.slice(1).map((x, i) => (ys[i + 1] - ys[i]) / (x - xs[i]));
  const tangents = xs.map((_, i) => {
    if (i === 0) return slopes[0];
    if (i === last) return slopes[last - 1];
    const before = slopes[i - 1];
    const after = slopes[i];
    return before * after <= 0 ? 0 : (2 * before * after) / (before + after);
  });

  return (x: number): number => {
    const at = clamp(x, xs[0], xs[last]);
    let i = 0;
    while (i < last - 1 && at > xs[i + 1]) i++;
    const width = xs[i + 1] - xs[i];
    const k = (at - xs[i]) / width;
    const k2 = k * k;
    const k3 = k2 * k;
    return (
      (2 * k3 - 3 * k2 + 1) * ys[i] +
      (k3 - 2 * k2 + k) * width * tangents[i] +
      (3 * k2 - 2 * k3) * ys[i + 1] +
      (k3 - k2) * width * tangents[i + 1]
    );
  };
}
