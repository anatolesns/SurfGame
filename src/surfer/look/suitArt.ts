import type { Paint } from './atlas';
import { PANEL, type PanelSide } from './pattern';

const NAVY = '#123a47';
const DEEP = '#0c2933';
const CORAL = '#ee6a4b';
const APRICOT = '#f7a75c';
const CREAM = '#f8e9cb';

// On the standing body: height of the hem of the legs, and end of the sleeves along the arm.
export const SUIT = { hem: 0.708, sleeve: 0.472 };

// Axes of a sleeve: X along the arm from the shoulder, Y toward its upper side.
function alongSleeve(ctx: Paint, paint: () => void): void {
  const sin = Math.sin(PANEL.armAngle);
  const cos = Math.cos(PANEL.armAngle);
  ctx.save();
  ctx.transform(sin, -cos, cos, sin, PANEL.torso, 1.362);
  paint();
  ctx.restore();
}

function sleeve(ctx: Paint): void {
  // Raglan seam, from the collar to the armpit.
  ctx.fillStyle = CORAL;
  ctx.beginPath();
  ctx.moveTo(0.052, 1.45);
  ctx.quadraticCurveTo(0.118, 1.33, 0.182, 1.232);
  ctx.lineTo(0.4, 0.8);
  ctx.lineTo(0.9, 1.1);
  ctx.lineTo(0.5, 1.6);
  ctx.lineTo(0.052, 1.6);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = CREAM;
  ctx.lineWidth = 0.0075;
  ctx.beginPath();
  ctx.moveTo(0.052, 1.45);
  ctx.quadraticCurveTo(0.118, 1.33, 0.182, 1.232);
  ctx.lineTo(0.215, 1.166);
  ctx.stroke();
  alongSleeve(ctx, () => {
    const bands: readonly (readonly [from: number, to: number, color: string])[] = [
      [0.33, 0.352, APRICOT],
      [0.362, 0.384, CREAM],
    ];
    for (const [from, to, color] of bands) {
      ctx.fillStyle = color;
      ctx.fillRect(from, -0.12, to - from, 0.24);
    }
  });
}

// Retro sun between the shoulder blades, sinking into the waist in thinner and thinner slices.
function sun(ctx: Paint, x: number, y: number, radius: number): void {
  const sky = ctx.createLinearGradient(0, y + radius, 0, y - radius);
  sky.addColorStop(0, CREAM);
  sky.addColorStop(0.35, APRICOT);
  sky.addColorStop(1, CORAL);
  ctx.fillStyle = sky;
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, 7);
  ctx.fill();
  ctx.fillStyle = NAVY;
  for (let i = 0; i < 5; i++) {
    const top = y - radius * (0.02 + i * 0.2);
    ctx.fillRect(
      x - radius,
      top - radius * (0.03 + 0.022 * i),
      2 * radius,
      radius * (0.03 + 0.022 * i),
    );
  }
}

export function paintSuit(ctx: Paint, side: PanelSide): void {
  ctx.fillStyle = NAVY;
  ctx.fillRect(-0.6, 0.6, 1.2, 1);
  const mirror = (paint: () => void) => {
    paint();
    ctx.save();
    ctx.scale(-1, 1);
    paint();
    ctx.restore();
  };
  // Side panels that narrow the waist, then widen down the thighs.
  mirror(() => {
    ctx.fillStyle = DEEP;
    ctx.beginPath();
    ctx.moveTo(0.2, 1.24);
    ctx.bezierCurveTo(0.12, 1.12, 0.12, 1.02, 0.17, 0.93);
    ctx.bezierCurveTo(0.21, 0.86, 0.215, 0.78, 0.21, SUIT.hem);
    ctx.lineTo(0.4, SUIT.hem);
    ctx.lineTo(0.4, 1.24);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = APRICOT;
    ctx.lineWidth = 0.0055;
    ctx.beginPath();
    ctx.moveTo(0.2, 1.24);
    ctx.bezierCurveTo(0.12, 1.12, 0.12, 1.02, 0.17, 0.93);
    ctx.bezierCurveTo(0.21, 0.86, 0.215, 0.78, 0.21, SUIT.hem);
    ctx.stroke();
  });
  if (side === 'back') {
    sun(ctx, 0, 1.228, 0.088);
  } else {
    // Three stripes under the collar, and the zip.
    for (const [y, height, color] of [
      [1.176, 0.02, CORAL],
      [1.202, 0.02, APRICOT],
      [1.228, 0.02, CREAM],
    ] as const) {
      ctx.fillStyle = color;
      ctx.fillRect(-0.3, y, 0.6, height);
    }
    ctx.strokeStyle = DEEP;
    ctx.lineWidth = 0.005;
    ctx.beginPath();
    ctx.moveTo(0, 1.45);
    ctx.lineTo(0, 1.26);
    ctx.stroke();
    ctx.fillStyle = CREAM;
    ctx.fillRect(-0.0035, 1.268, 0.007, 0.016);
  }
  mirror(() => sleeve(ctx));
  ctx.fillStyle = CREAM;
  ctx.fillRect(-0.4, SUIT.hem + 0.022, 0.8, 0.011);
}
