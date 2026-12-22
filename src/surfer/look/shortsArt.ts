import type { Paint } from './atlas';
import type { PanelSide } from './pattern';

const CREAM = '#f4e4c4';
const RUST = '#b93a26';
const TEAL = '#17616b';

// Height of the hem and of the seam under the waistband, on the standing body.
const HEM = 0.687;
const BAND = 0.962;

const RINGS: readonly (readonly [radius: number, color: string])[] = [
  [0.206, RUST],
  [0.172, '#ec7f35'],
  [0.138, '#f2b53c'],
  [0.104, CREAM],
  [0.084, TEAL],
];

function laces(ctx: Paint): void {
  ctx.strokeStyle = CREAM;
  ctx.lineWidth = 0.0045;
  ctx.lineCap = 'round';
  ctx.beginPath();
  for (const y of [0.968, 0.978]) {
    ctx.moveTo(-0.014, y);
    ctx.lineTo(0.014, y + 0.01);
    ctx.moveTo(0.014, y);
    ctx.lineTo(-0.014, y + 0.01);
  }
  ctx.moveTo(0, 0.966);
  ctx.quadraticCurveTo(-0.022, 0.93, -0.012, 0.9);
  ctx.moveTo(0, 0.966);
  ctx.quadraticCurveTo(0.024, 0.94, 0.02, 0.912);
  ctx.stroke();
}

function pocket(ctx: Paint): void {
  ctx.strokeStyle = 'rgba(90, 34, 22, 0.6)';
  ctx.lineWidth = 0.0022;
  ctx.strokeRect(-0.118, 0.855, 0.075, 0.07);
  ctx.fillStyle = RUST;
  ctx.fillRect(-0.062, 0.9, 0.012, 0.017);
}

// A sun setting on each outer hem, its rings running around the thigh.
export function paintShorts(ctx: Paint, side: PanelSide): void {
  ctx.fillStyle = CREAM;
  ctx.fillRect(-0.4, 0.5, 0.8, 0.6);
  for (const leg of [1, -1]) {
    ctx.save();
    ctx.beginPath();
    ctx.rect(leg > 0 ? 0.004 : -0.4, 0.5, 0.396, BAND - 0.5);
    ctx.clip();
    for (const [radius, color] of RINGS) {
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(leg * 0.262, HEM + 0.03, radius, 0, 7);
      ctx.fill();
    }
    ctx.restore();
  }
  ctx.fillStyle = TEAL;
  ctx.fillRect(-0.4, HEM - 0.05, 0.8, 0.066);
  ctx.fillRect(-0.4, BAND, 0.8, 0.2);
  // Stitches of the hem, then the seams.
  ctx.strokeStyle = 'rgba(244, 228, 196, 0.8)';
  ctx.lineWidth = 0.0022;
  ctx.setLineDash([0.006, 0.004]);
  ctx.beginPath();
  ctx.moveTo(-0.4, HEM + 0.021);
  ctx.lineTo(0.4, HEM + 0.021);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.strokeStyle = 'rgba(60, 24, 16, 0.55)';
  ctx.beginPath();
  ctx.moveTo(-0.4, BAND);
  ctx.lineTo(0.4, BAND);
  ctx.moveTo(0, BAND);
  ctx.lineTo(0, HEM);
  ctx.stroke();
  if (side === 'front') laces(ctx);
  else pocket(ctx);
}
