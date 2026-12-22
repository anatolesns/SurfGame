import { createRandom } from '@src/core/random';
import type { Paint } from './atlas';

export interface Makeup {
  brow: string;
  browHeight: number;
  iris: string;
  lash: number;
  lipUpper: string;
  lipLower: string;
  zinc: string;
  stubble?: string;
  freckles?: string;
}

function soft(
  ctx: Paint,
  x: number,
  y: number,
  rx: number,
  ry: number,
  color: string,
  alpha: number,
) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(rx, ry);
  const gradient = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
  gradient.addColorStop(0, `rgba(${color}, ${alpha})`);
  gradient.addColorStop(1, `rgba(${color}, 0)`);
  ctx.fillStyle = gradient;
  ctx.fillRect(-1, -1, 2, 2);
  ctx.restore();
}

function eye(ctx: Paint, makeup: Makeup): void {
  const opening = new Path2D();
  opening.moveTo(0.0188, -0.0042);
  opening.bezierCurveTo(0.0225, 0.0036, 0.036, 0.0064, 0.0455, 0.0004);
  opening.bezierCurveTo(0.0405, -0.0066, 0.0265, -0.0084, 0.0188, -0.0042);
  ctx.fillStyle = '#e9ddd0';
  ctx.fill(opening);
  ctx.save();
  ctx.clip(opening);
  ctx.fillStyle = makeup.iris;
  ctx.beginPath();
  ctx.arc(0.0318, -0.0006, 0.0068, 0, 7);
  ctx.fill();
  ctx.fillStyle = '#0a0605';
  ctx.beginPath();
  ctx.arc(0.0318, -0.0006, 0.0036, 0, 7);
  ctx.fill();
  // Shadow of the upper lid on the eye.
  ctx.fillStyle = 'rgba(40, 18, 10, 0.45)';
  ctx.fillRect(0.015, 0.0014, 0.035, 0.008);
  ctx.fillStyle = 'rgba(255, 250, 240, 0.95)';
  ctx.beginPath();
  ctx.arc(0.034, 0.0008, 0.0012, 0, 7);
  ctx.fill();
  ctx.restore();

  ctx.strokeStyle = '#1d0f0a';
  ctx.lineCap = 'round';
  ctx.lineWidth = 0.0019 * makeup.lash;
  ctx.beginPath();
  ctx.moveTo(0.0186, -0.0042);
  ctx.bezierCurveTo(0.0225, 0.004, 0.036, 0.007, 0.0468, 0.001);
  ctx.stroke();
  if (makeup.lash > 1) {
    ctx.lineWidth = 0.0015;
    ctx.beginPath();
    ctx.moveTo(0.043, 0.0044);
    ctx.quadraticCurveTo(0.0478, 0.004, 0.0505, 0.0068);
    ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(70, 32, 20, 0.5)';
  ctx.lineWidth = 0.0009;
  ctx.beginPath();
  ctx.moveTo(0.021, -0.0056);
  ctx.bezierCurveTo(0.0265, -0.0088, 0.0405, -0.007, 0.0455, 0.0002);
  ctx.stroke();
  // Fold of the lid.
  ctx.strokeStyle = 'rgba(80, 38, 24, 0.45)';
  ctx.lineWidth = 0.0011;
  ctx.beginPath();
  ctx.moveTo(0.02, 0.0014);
  ctx.bezierCurveTo(0.026, 0.0084, 0.038, 0.0098, 0.0475, 0.0044);
  ctx.stroke();
}

function brow(ctx: Paint, { brow: color, browHeight: h }: Makeup): void {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(0.0128, 0.0158);
  ctx.bezierCurveTo(0.022, 0.0205, 0.034, 0.0238, 0.0418, 0.0212);
  ctx.quadraticCurveTo(0.0478, 0.0184, 0.0518, 0.0142);
  ctx.quadraticCurveTo(0.046, 0.0178 + h * 0.2, 0.0408, 0.0212 - h * 0.35);
  ctx.bezierCurveTo(0.033, 0.0222 - h, 0.022, 0.0178 - h, 0.0132, 0.0162 - h * 0.92);
  ctx.closePath();
  ctx.fill();
}

function lips(ctx: Paint, { lipUpper, lipLower }: Makeup): void {
  ctx.fillStyle = lipLower;
  ctx.beginPath();
  ctx.moveTo(0, -0.0668);
  ctx.bezierCurveTo(0.01, -0.0662, 0.017, -0.0668, 0.0232, -0.067);
  ctx.bezierCurveTo(0.018, -0.0762, 0.009, -0.0802, 0, -0.0802);
  ctx.bezierCurveTo(-0.009, -0.0802, -0.018, -0.0762, -0.0232, -0.067);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = lipUpper;
  ctx.beginPath();
  ctx.moveTo(-0.0238, -0.067);
  ctx.bezierCurveTo(-0.017, -0.0612, -0.009, -0.0566, -0.0042, -0.0568);
  ctx.quadraticCurveTo(0, -0.0588, 0.0042, -0.0568);
  ctx.bezierCurveTo(0.009, -0.0566, 0.017, -0.0612, 0.0238, -0.067);
  ctx.bezierCurveTo(0.012, -0.0664, 0.005, -0.0676, 0, -0.0672);
  ctx.bezierCurveTo(-0.005, -0.0676, -0.012, -0.0664, -0.0238, -0.067);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(50, 16, 12, 0.85)';
  ctx.lineWidth = 0.0013;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-0.0246, -0.0664);
  ctx.bezierCurveTo(-0.012, -0.0666, -0.005, -0.0678, 0, -0.0672);
  ctx.bezierCurveTo(0.005, -0.0678, 0.012, -0.0666, 0.0246, -0.0664);
  ctx.stroke();
}

// Sunscreen stick, applied by hand: one stroke across the nose, one under each eye.
function zinc(ctx: Paint, color: string): void {
  const random = createRandom(5);
  ctx.strokeStyle = color;
  ctx.lineCap = 'round';
  for (let i = 0; i < 9; i++) {
    const y = -0.0165 - i * 0.00135 + 0.0006 * (random() - 0.5);
    const reach = 0.049 + 0.006 * random();
    ctx.lineWidth = 0.0021;
    ctx.globalAlpha = 0.86 + 0.12 * random();
    ctx.beginPath();
    ctx.moveTo(-reach, y - 0.0012 + 0.002 * random());
    ctx.bezierCurveTo(-0.022, y - 0.0042, -0.012, y + 0.0008, 0, y + 0.0012);
    ctx.bezierCurveTo(0.012, y + 0.0008, 0.022, y - 0.0042, reach, y - 0.0012 + 0.002 * random());
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
}

export function paintFace(ctx: Paint, makeup: Makeup): void {
  const mirror = (paint: () => void) => {
    paint();
    ctx.save();
    ctx.scale(-1, 1);
    paint();
    ctx.restore();
  };
  const random = createRandom(17);
  mirror(() => {
    soft(ctx, 0.032, 0.002, 0.027, 0.019, '92, 38, 24', 0.42);
    soft(ctx, 0.042, -0.034, 0.03, 0.024, '196, 74, 52', 0.3);
    soft(ctx, 0.0115, -0.045, 0.009, 0.006, '92, 34, 22', 0.4);
  });
  soft(ctx, 0, -0.034, 0.017, 0.016, '204, 84, 60', 0.34);
  soft(ctx, 0, 0.058, 0.055, 0.03, '255, 214, 170', 0.16);
  soft(ctx, 0, -0.0855, 0.02, 0.0065, '92, 38, 24', 0.3);

  const { stubble, freckles } = makeup;
  if (stubble) {
    soft(ctx, 0, -0.088, 0.058, 0.034, stubble, 0.34);
    mirror(() => soft(ctx, 0.05, -0.062, 0.022, 0.05, stubble, 0.3));
    soft(ctx, 0, -0.0545, 0.026, 0.0075, stubble, 0.34);
  }
  mirror(() => {
    ctx.fillStyle = 'rgba(38, 12, 8, 0.85)';
    ctx.beginPath();
    ctx.ellipse(0.0066, -0.0452, 0.0037, 0.0021, 0.35, 0, 7);
    ctx.fill();
  });
  zinc(ctx, makeup.zinc);
  if (freckles) {
    for (let i = 0; i < 70; i++) {
      const x = (random() - 0.5) * 0.1;
      ctx.fillStyle = `rgba(${freckles}, ${0.15 + 0.3 * random()})`;
      ctx.beginPath();
      ctx.arc(x, -0.03 + 0.024 * (random() - 0.5), 0.0006 + 0.0007 * random(), 0, 7);
      ctx.fill();
    }
  }
  mirror(() => {
    eye(ctx, makeup);
    brow(ctx, makeup);
  });
  lips(ctx, makeup);
}
