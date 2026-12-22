import { lerp, smoothstep } from '@src/core/math';
import { createRandom } from '@src/core/random';
import { type Hairline, hairlineAt } from '@src/surfer/hair/cap';
import type { Paint } from './atlas';

// Fine hair painted on the skin along the edge of the hair, which would look like a helmet without it.
export function paintHairline(ctx: Paint, line: Hairline, color: string): void {
  const random = createRandom(31);
  const at = (azimuth: number) => {
    const radius = lerp(0.08, 0.068, smoothstep(0, 80, Math.abs(azimuth)));
    return {
      x: radius * Math.sin((azimuth * Math.PI) / 180),
      y: hairlineAt(line, azimuth),
    };
  };
  ctx.strokeStyle = color;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (const [width, alpha] of [
    [0.017, 0.12],
    [0.011, 0.2],
    [0.006, 0.3],
  ]) {
    ctx.lineWidth = width;
    ctx.globalAlpha = alpha;
    ctx.beginPath();
    for (let azimuth = -84; azimuth <= 84; azimuth += 3) {
      const { x, y } = at(azimuth);
      ctx.lineTo(x, y + 0.004);
    }
    ctx.stroke();
  }
  for (let i = 0; i < 760; i++) {
    const azimuth = (random() * 2 - 1) * 76;
    const front = 1 - 0.6 * smoothstep(40, 76, Math.abs(azimuth));
    const here = at(azimuth);
    const next = at(azimuth + 1);
    const step = Math.hypot(next.x - here.x, next.y - here.y);
    // Across the hairline, toward the hair, swept to the side.
    const up = { x: (here.y - next.y) / step, y: (next.x - here.x) / step };
    const start = (0.001 + 0.0085 * random() ** 1.6) * front;
    const sweep = 0.004 * Math.sign(azimuth) * (0.4 + random());
    ctx.lineWidth = 0.0006 + 0.0006 * random();
    ctx.globalAlpha = (0.25 + 0.4 * random()) * front;
    ctx.beginPath();
    ctx.moveTo(here.x - up.x * start, here.y - up.y * start);
    ctx.quadraticCurveTo(here.x, here.y, here.x + up.x * 0.009 + sweep, here.y + up.y * 0.009);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
}
