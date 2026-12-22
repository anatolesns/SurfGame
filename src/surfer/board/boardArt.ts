import { CanvasTexture, SRGBColorSpace } from 'three';
import { createRandom } from '@src/core/random';
import type { Paint } from '@src/surfer/look/atlas';
import type { BoardDesign } from '@src/surfer/types';
import { ART, FIN_ART } from './boardMesh';
import { PAD, padFront, padHalfWidth } from './boardShape';
import { DESIGNS } from './designs';

const WIDTH = 2048;
const HEIGHT = 1024;

function padPath(margin: number): Path2D {
  const path = new Path2D();
  const steps = 24;
  const from = PAD.tail - margin;
  for (const side of [1, -1]) {
    for (let i = 0; i <= steps; i++) {
      const k = side > 0 ? i / steps : 1 - i / steps;
      const x = from + (PAD.front - from) * k;
      path.lineTo(x, side * (padHalfWidth(x) + margin));
    }
    if (side > 0) {
      for (let z = padHalfWidth(PAD.front); z > -padHalfWidth(PAD.front); z -= 0.01) {
        path.lineTo(padFront(z) + margin, z);
      }
    }
  }
  path.closePath();
  return path;
}

function paintPad(ctx: Paint, color: string, groove: string): void {
  const { tail, front } = PAD;
  ctx.fillStyle = 'rgba(20, 12, 10, 0.5)';
  ctx.fill(padPath(0.004));
  ctx.fillStyle = color;
  ctx.fill(padPath(0.0012));
  ctx.save();
  ctx.clip(padPath(-0.002));
  ctx.strokeStyle = groove;
  ctx.lineWidth = 0.0018;
  ctx.beginPath();
  for (let d = -0.6; d < 0.6; d += 0.0125) {
    ctx.moveTo(tail, d);
    ctx.lineTo(front, d + (front - tail) * 0.62);
    ctx.moveTo(tail, d);
    ctx.lineTo(front, d - (front - tail) * 0.62);
  }
  ctx.stroke();
  // Arch bar, then the seams between the three pieces.
  ctx.fillStyle = color;
  ctx.fillRect(tail, -0.014, front - tail, 0.028);
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.6)';
  ctx.lineWidth = 0.0035;
  ctx.beginPath();
  ctx.moveTo(tail + 0.078, -0.2);
  ctx.lineTo(tail + 0.078, 0.2);
  for (const z of [-0.05, 0.05]) {
    ctx.moveTo(tail, z);
    ctx.lineTo(front, z);
  }
  ctx.stroke();
  ctx.restore();
}

// Small bumps of wax where the front foot stands.
function paintWax(ctx: Paint): void {
  const random = createRandom(91);
  for (let i = 0; i < 1500; i++) {
    const x = -0.36 + 0.86 * random();
    const z = (random() - 0.5) * 0.4;
    ctx.fillStyle = `rgba(255, 252, 240, ${0.04 + 0.11 * random()})`;
    ctx.beginPath();
    ctx.arc(x, z, 0.0015 + 0.003 * random(), 0, 7);
    ctx.fill();
  }
}

function faceArea(ctx: Paint, face: 'deck' | 'bottom', paint: () => void): void {
  const onDeck = face === 'deck';
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, onDeck ? 0 : HEIGHT / 2, WIDTH, HEIGHT / 2);
  ctx.clip();
  ctx.translate(WIDTH / 2, onDeck ? HEIGHT / 4 : (HEIGHT * 3) / 4);
  // Drawn as seen by someone looking at that face, nose to the right.
  ctx.scale(WIDTH / ART.length, ((onDeck ? 1 : -1) * HEIGHT) / 2 / ART.width);
  paint();
  ctx.restore();
}

export function createBoardTexture(design: BoardDesign): CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = WIDTH;
  canvas.height = HEIGHT;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('2D canvas is not available');
  const { deck, bottom, stringer, pad, groove, fin } = DESIGNS[design];

  faceArea(ctx, 'deck', () => {
    deck(ctx);
    ctx.fillStyle = stringer;
    ctx.fillRect(-1, -0.0022, 2, 0.0044);
    paintWax(ctx);
    paintPad(ctx, pad, groove);
    // Leash plug.
    ctx.fillStyle = '#17130f';
    ctx.beginPath();
    ctx.arc(-0.875, 0, 0.011, 0, 7);
    ctx.fill();
  });
  faceArea(ctx, 'bottom', () => {
    bottom(ctx);
    ctx.fillStyle = stringer;
    ctx.fillRect(-1, -0.0018, 2, 0.0036);
    const { x, z, length, height } = FIN_ART;
    ctx.fillStyle = fin[0];
    ctx.fillRect(x - length, z - 0.02, 2 * length, 0.2);
    ctx.fillStyle = fin[1];
    ctx.fillRect(x - length, z + height * 0.42, 2 * length, height * 0.2);
  });

  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}
