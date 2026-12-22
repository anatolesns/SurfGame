import { CanvasTexture } from 'three';
import { createRandom, randomBetween } from '@src/core/random';

// Cells of the atlas, left to right then top to bottom.
export const SPRAY = { mist: 0, drops: 1, crown: 2, ring: 3 } as const;

const CELL = 128;

type Dot = (x: number, y: number, radius: number, alpha: number, softness: number) => void;

// White sprites on a transparent ground, drawn once at start-up.
export function createSprayAtlas(): CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = CELL * 2;
  canvas.height = CELL * 2;
  const context = canvas.getContext('2d');
  if (!context) throw new Error('2D canvas unavailable');
  const random = createRandom(7);
  const between = (min: number, max: number) => randomBetween(random, min, max);

  const cell = (index: number, draw: (dot: Dot) => void) => {
    context.save();
    context.beginPath();
    context.rect((index % 2) * CELL, Math.floor(index / 2) * CELL, CELL, CELL);
    context.clip();
    context.translate(((index % 2) + 0.5) * CELL, (Math.floor(index / 2) + 0.5) * CELL);
    context.scale(CELL, CELL);
    draw((x, y, radius, alpha, softness) => {
      const fill = context.createRadialGradient(x, y, 0, x, y, radius);
      fill.addColorStop(0, `rgba(255,255,255,${alpha})`);
      fill.addColorStop(1 - softness, `rgba(255,255,255,${alpha})`);
      fill.addColorStop(1, 'rgba(255,255,255,0)');
      context.fillStyle = fill;
      context.fillRect(x - radius, y - radius, radius * 2, radius * 2);
    });
    context.restore();
  };

  cell(SPRAY.mist, (dot) => {
    for (let i = 0; i < 26; i++) {
      const angle = between(0, Math.PI * 2);
      const reach = Math.sqrt(random()) * 0.24;
      const radius = between(0.09, 0.22);
      dot(Math.cos(angle) * reach, Math.sin(angle) * reach, radius, between(0.08, 0.2), 1);
    }
  });
  cell(SPRAY.drops, (dot) => {
    dot(0, 0, 0.4, 0.16, 1);
    for (let i = 0; i < 90; i++) {
      const angle = between(0, Math.PI * 2);
      const reach = Math.pow(random(), 0.8) * 0.42;
      const radius = between(0.008, 0.036) * (1.15 - reach);
      dot(Math.cos(angle) * reach, Math.sin(angle) * reach, radius, between(0.5, 1), 0.55);
    }
  });
  // Strands of water thrown up from a point at the bottom of the cell.
  cell(SPRAY.crown, (dot) => {
    for (let i = 0; i < 34; i++) {
      const angle = between(-0.95, 0.95) * between(0.4, 1);
      const reach = between(0.35, 0.9) * (1 - 0.35 * Math.abs(angle));
      const curl = angle * between(0.1, 0.35);
      for (let k = 0.04; k < 1; k += 0.035) {
        const bent = angle + curl * k;
        const x = Math.sin(bent) * reach * k;
        const y = 0.46 - Math.cos(bent) * reach * k;
        dot(x, y, 0.032 * (1 - 0.72 * k), 0.62 * (1 - k * 0.55), 0.75);
      }
      const x = Math.sin(angle + curl) * reach;
      dot(x, 0.46 - Math.cos(angle + curl) * reach, between(0.006, 0.014), 0.9, 0.4);
    }
    for (let i = 0; i < 12; i++) dot(between(-0.17, 0.17), between(0.22, 0.42), 0.17, 0.24, 1);
  });
  // Foam left on the surface: an uneven, torn outline around a few loose patches.
  cell(SPRAY.ring, (dot) => {
    const outline = (angle: number) =>
      0.3 + 0.05 * Math.sin(angle * 2 + 1) + 0.035 * Math.sin(angle * 3 + 4);
    const torn = (angle: number) =>
      0.5 + 0.3 * Math.sin(angle * 2 + 5) + 0.3 * Math.sin(angle * 5 + 2);
    for (let i = 0; i < 420; i++) {
      const angle = between(0, Math.PI * 2);
      const density = torn(angle);
      if (density < random()) continue;
      const reach = outline(angle) + between(-0.07, 0.07) * random();
      const radius = between(0.006, 0.03);
      dot(Math.cos(angle) * reach, Math.sin(angle) * reach, radius, 0.42 * density, 0.8);
    }
    for (let patch = 0; patch < 9; patch++) {
      const x = between(-0.2, 0.2);
      const y = between(-0.2, 0.2);
      dot(x, y, between(0.07, 0.14), 0.13, 1);
      for (let i = 0; i < 16; i++) {
        dot(x + between(-0.08, 0.08), y + between(-0.08, 0.08), between(0.005, 0.02), 0.32, 0.8);
      }
    }
  });
  return new CanvasTexture(canvas);
}
