import { CanvasTexture, SRGBColorSpace } from 'three';
import type { PanelPoint, PanelSide } from './pattern';

export type Paint = CanvasRenderingContext2D;

// Texture of a surfer: face on the left, over a swatch of bare skin and one of the color of the hems,
// then the two panels.
const WIDTH = 2048;
const HEIGHT = 1024;
const FACE = { width: 512, height: 640, scale: 2560, centerY: 282 };
const PANEL = { width: 768, scale: 698, bottom: 0.33 };

// `x`, `y` relative to the eyes, for a head of standard size.
export function faceUv(x: number, y: number): [number, number] {
  const px = FACE.width / 2 + x * FACE.scale;
  const py = FACE.centerY - y * FACE.scale;
  return [px / WIDTH, 1 - py / HEIGHT];
}

const TRIM = { left: 288, top: 800, size: 224 };
const swatch = (x: number, y: number): [number, number] => [x / WIDTH, 1 - y / HEIGHT];
export const SKIN_UV = swatch(140, 850);
export const TRIM_UV = swatch(TRIM.left + TRIM.size / 2, TRIM.top + TRIM.size / 2);

export function panelUv(side: PanelSide, { x, y }: PanelPoint): [number, number] {
  const middle = FACE.width + PANEL.width * (side === 'front' ? 0.5 : 1.5);
  // The back is drawn as seen from behind.
  const px = middle + (side === 'front' ? x : -x) * PANEL.scale;
  return [px / WIDTH, ((y - PANEL.bottom) * PANEL.scale) / HEIGHT];
}

function area(ctx: Paint, left: number, width: number, height: number, paint: () => void): void {
  ctx.save();
  ctx.beginPath();
  ctx.rect(left, 0, width, height);
  ctx.clip();
  paint();
  ctx.restore();
}

// Drawings are in meters, X toward the left of the surfer, Y up.
export interface AtlasPainter {
  skin: string;
  face: (ctx: Paint) => void;
  suit?: { trim: string; panel: (ctx: Paint, side: PanelSide) => void };
}

function newCanvas(width: number, height: number): Paint {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('2D canvas is not available');
  return ctx;
}

function toTexture(ctx: Paint): CanvasTexture {
  const texture = new CanvasTexture(ctx.canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

export function createBodyTexture(painter: AtlasPainter): CanvasTexture {
  const { skin, face, suit } = painter;
  const ctx = newCanvas(WIDTH, HEIGHT);
  ctx.fillStyle = skin;
  ctx.fillRect(0, 0, WIDTH, HEIGHT);
  area(ctx, 0, FACE.width, FACE.height, () => {
    ctx.translate(FACE.width / 2, FACE.centerY);
    ctx.scale(FACE.scale, -FACE.scale);
    face(ctx);
  });
  if (!suit) return toTexture(ctx);
  ctx.fillStyle = suit.trim;
  ctx.fillRect(TRIM.left, TRIM.top, TRIM.size, TRIM.size);
  (['front', 'back'] as const).forEach((side, i) => {
    area(ctx, FACE.width + PANEL.width * i, PANEL.width, HEIGHT, () => {
      ctx.translate(FACE.width + PANEL.width * (i + 0.5), HEIGHT + PANEL.bottom * PANEL.scale);
      ctx.scale(side === 'front' ? PANEL.scale : -PANEL.scale, -PANEL.scale);
      suit.panel(ctx, side);
    });
  });
  return toTexture(ctx);
}

// Shorts have their own texture: front panel on the left, back panel on the right.
const SHORTS = { size: 512, scaleX: 850, scaleY: 1180, bottom: 0.63 };

export function shortsUv(side: PanelSide, { x, y }: PanelPoint): [number, number] {
  const middle = SHORTS.size * (side === 'front' ? 0.5 : 1.5);
  const px = middle + (side === 'front' ? x : -x) * SHORTS.scaleX;
  return [px / (2 * SHORTS.size), ((y - SHORTS.bottom) * SHORTS.scaleY) / SHORTS.size];
}

export function createShortsTexture(panel: (ctx: Paint, side: PanelSide) => void): CanvasTexture {
  const ctx = newCanvas(2 * SHORTS.size, SHORTS.size);
  (['front', 'back'] as const).forEach((side, i) => {
    area(ctx, SHORTS.size * i, SHORTS.size, SHORTS.size, () => {
      ctx.translate(SHORTS.size * (i + 0.5), SHORTS.size + SHORTS.bottom * SHORTS.scaleY);
      ctx.scale(side === 'front' ? SHORTS.scaleX : -SHORTS.scaleX, -SHORTS.scaleY);
      panel(ctx, side);
    });
  });
  return toTexture(ctx);
}
