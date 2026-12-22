import { createRandom } from '@src/core/random';
import type { Paint } from '@src/surfer/look/atlas';
import type { BoardDesign } from '@src/surfer/types';
import { HALF_LENGTH, halfWidth } from './boardShape';

// Artwork in meters, centered on the board, nose toward +X. The painter clips nothing:
// whatever leaves the outline is simply not on the board.
interface Design {
  deck: (ctx: Paint) => void;
  bottom: (ctx: Paint) => void;
  stringer: string;
  pad: string;
  groove: string;
  // Color of the fins and of their stripe.
  fin: readonly [string, string];
}

// Line parallel to the outline, `inset` meters inside it. Closed at both ends.
function outlinePath(inset: number): Path2D {
  const path = new Path2D();
  const steps = 72;
  const at = (i: number) => {
    const x = (HALF_LENGTH - inset) * ((2 * i) / steps - 1);
    return [x, Math.max(0, halfWidth(x) - inset)] as const;
  };
  for (let i = 0; i <= steps; i++) path.lineTo(...at(i));
  for (let i = steps; i >= 0; i--) {
    const [x, z] = at(i);
    path.lineTo(x, -z);
  }
  path.closePath();
  return path;
}

function fill(ctx: Paint, color: string): void {
  ctx.fillStyle = color;
  ctx.fillRect(-1, -0.3, 2, 0.6);
}

function disc(ctx: Paint, x: number, z: number, radius: number, color: string): void {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(x, z, radius, 0, 7);
  ctx.fill();
}

function pinline(ctx: Paint, inset: number, width: number, color: string): void {
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.stroke(outlinePath(inset));
}

// Maker's mark: a wave in a ring.
function mark(ctx: Paint, x: number, z: number, size: number, color: string): void {
  ctx.save();
  ctx.translate(x, z);
  ctx.rotate(-Math.PI / 2);
  ctx.strokeStyle = color;
  ctx.lineWidth = size * 0.16;
  ctx.beginPath();
  ctx.arc(0, 0, size, 0, 7);
  ctx.stroke();
  ctx.lineWidth = size * 0.17;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-size * 0.72, size * 0.35);
  ctx.bezierCurveTo(-size * 0.2, size * 0.3, -size * 0.1, -size * 0.6, size * 0.4, -size * 0.35);
  ctx.bezierCurveTo(size * 0.7, -size * 0.15, size * 0.5, size * 0.2, size * 0.24, size * 0.02);
  ctx.stroke();
  ctx.restore();
}

// Bands that run along the board, turn around the nose and come back.
function arches(
  ctx: Paint,
  center: number,
  outer: number,
  width: number,
  colors: readonly string[],
  ends: (index: number) => readonly [left: number, right: number],
): void {
  ctx.lineWidth = width * 1.02;
  ctx.lineCap = 'round';
  colors.forEach((color, i) => {
    const radius = outer - width * (i + 0.5);
    const [left, right] = ends(i);
    ctx.strokeStyle = color;
    ctx.beginPath();
    ctx.moveTo(left, -radius);
    ctx.lineTo(center, -radius);
    ctx.arc(center, 0, radius, -Math.PI / 2, Math.PI / 2);
    ctx.lineTo(right, radius);
    ctx.stroke();
  });
}

const corail: Design = {
  stringer: '#b98d5c',
  pad: '#5a1f2c',
  groove: '#7c3242',
  fin: ['#e4523c', '#f8ead0'],
  deck(ctx) {
    fill(ctx, '#f8ead0');
    arches(ctx, 0.43, 0.2, 0.031, ['#7a2233', '#e4523c', '#f28a5b', '#f3bd4f'], (i) => [
      -0.3 + i * 0.15,
      -1,
    ]);
    disc(ctx, 0.43, 0, 0.062, '#e4523c');
    mark(ctx, 0.2, -0.0005 + 0.045, 0.024, '#7a2233');
    pinline(ctx, 0.012, 0.0035, '#7a2233');
  },
  bottom(ctx) {
    fill(ctx, '#e4523c');
    ['#f8ead0', '#f3bd4f', '#7a2233'].forEach((color, i) => {
      ctx.fillStyle = color;
      ctx.fillRect(-1, -0.085 + i * 0.062, 1.2, 0.046);
    });
    const rings = ['#7a2233', '#f8ead0', '#f28a5b', '#f3bd4f', '#e4523c', '#f8ead0'];
    rings.forEach((color, i) => disc(ctx, 0.2, 0, 0.215 - i * 0.034, color));
    pinline(ctx, 0.014, 0.004, '#f8ead0');
  },
};

function swell(ctx: Paint, offset: number, slope: number, phase: number, color: string): void {
  const height = (x: number) =>
    offset + slope * x + 0.052 * Math.sin(x * 4.3 + phase) + 0.02 * Math.sin(x * 8.1 + phase * 2);
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(-1, 0.4);
  for (let x = -1; x <= 1.001; x += 0.02) ctx.lineTo(x, height(x));
  ctx.lineTo(1, 0.4);
  ctx.closePath();
  ctx.fill();
}

// Breaking wave seen from the side: a long back, a lip that throws over a hollow.
function breaker(ctx: Paint, x: number, z: number, size: number, color: string): void {
  ctx.save();
  ctx.translate(x, z);
  ctx.scale(size, size);
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(-2.6, 0.62);
  ctx.bezierCurveTo(-1.5, 0.5, -0.9, -0.55, 0.05, -0.62);
  ctx.bezierCurveTo(0.72, -0.66, 1.02, -0.22, 0.86, 0.12);
  ctx.bezierCurveTo(0.78, -0.12, 0.52, -0.26, 0.28, -0.18);
  ctx.bezierCurveTo(-0.05, -0.06, -0.02, 0.42, 0.62, 0.6);
  ctx.lineTo(1.6, 0.66);
  ctx.lineTo(1.6, 1.4);
  ctx.lineTo(-2.6, 1.4);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

const lagune: Design = {
  stringer: '#0c3f50',
  pad: '#0b3442',
  groove: '#17596b',
  fin: ['#f3ecd8', '#138a90'],
  deck(ctx) {
    fill(ctx, '#f3ecd8');
    disc(ctx, 0.47, -0.045, 0.085, '#f08b3e');
    breaker(ctx, 0.12, 0.02, 0.36, '#7fd3bf');
    breaker(ctx, 0.07, 0.055, 0.33, '#2bada8');
    breaker(ctx, 0.02, 0.095, 0.3, '#138a90');
    swell(ctx, 0.085, -0.02, 1.2, '#0c5a6b');
    swell(ctx, 0.15, -0.03, 0.4, '#0c3f50');
    mark(ctx, 0.72, 0.002, 0.024, '#0c3f50');
    pinline(ctx, 0.012, 0.0035, '#0c3f50');
  },
  bottom(ctx) {
    fill(ctx, '#138a90');
    swell(ctx, -0.16, 0.05, 2.1, '#2bada8');
    swell(ctx, -0.09, 0.03, 1.5, '#7fd3bf');
    swell(ctx, -0.02, 0.02, 0.9, '#f3ecd8');
    swell(ctx, 0.035, 0.01, 0.5, '#f08b3e');
    swell(ctx, 0.085, 0, 0.1, '#0c5a6b');
    swell(ctx, 0.15, -0.01, -0.3, '#0c3f50');
    pinline(ctx, 0.014, 0.004, '#f3ecd8');
  },
};

function rays(ctx: Paint, x: number, count: number, colors: readonly string[], turn: number): void {
  for (let i = 0; i < count; i++) {
    const from = turn + (i / count) * Math.PI * 2;
    const to = turn + ((i + 1) / count) * Math.PI * 2 + 0.002;
    ctx.fillStyle = colors[i % colors.length];
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x + 3 * Math.cos(from), 3 * Math.sin(from));
    ctx.lineTo(x + 3 * Math.cos(to), 3 * Math.sin(to));
    ctx.closePath();
    ctx.fill();
  }
}

const soleil: Design = {
  stringer: '#7a3316',
  pad: '#4a1f12',
  groove: '#6e3420',
  fin: ['#f6b12f', '#d9481f'],
  deck(ctx) {
    fill(ctx, '#f6b12f');
    rays(ctx, -0.16, 40, ['#f6b12f', '#ee7b26', '#fbe3b0', '#ee7b26'], Math.PI / 40);
    disc(ctx, -0.16, 0, 0.165, '#7a3316');
    disc(ctx, -0.16, 0, 0.15, '#fbe3b0');
    disc(ctx, -0.16, 0, 0.128, '#d9481f');
    mark(ctx, 0.62, 0, 0.026, '#7a3316');
    pinline(ctx, 0.016, 0.016, '#7a3316');
    pinline(ctx, 0.027, 0.003, '#fbe3b0');
  },
  bottom(ctx) {
    // Sun sinking behind a banded sea, tail down.
    const bands = ['#fbe3b0', '#f9cd72', '#f6b12f', '#ee7b26', '#d9481f', '#a5341d', '#7a3316'];
    bands.forEach((color, i) => {
      ctx.fillStyle = color;
      ctx.fillRect(0.94 - (i + 1) * 0.14, -0.3, 0.142, 0.6);
    });
    ctx.fillStyle = '#4a1f12';
    ctx.fillRect(-1, -0.3, 0.961, 0.6);
    disc(ctx, 0.12, 0, 0.19, '#d9481f');
    disc(ctx, 0.12, 0, 0.178, '#fbe3b0');
    for (let i = 0; i < 7; i++) {
      ctx.fillStyle = i % 2 === 0 ? '#ee7b26' : '#f6b12f';
      ctx.fillRect(-0.1 - i * 0.105, -0.24 + i * 0.012, 0.026 + i * 0.005, 0.48 - i * 0.024);
    }
    ctx.fillStyle = '#4a1f12';
    for (let i = 0; i < 4; i++) ctx.fillRect(0.06 - i * 0.036, -0.3, 0.007 + i * 0.004, 0.6);
    pinline(ctx, 0.014, 0.004, '#fbe3b0');
  },
};

function grain(ctx: Paint, light: string, dark: string): void {
  const random = createRandom(23);
  for (let i = 0; i < 90; i++) {
    const z = -0.27 + 0.54 * random();
    const bend = 0.03 * (random() - 0.5);
    ctx.strokeStyle = random() < 0.5 ? light : dark;
    ctx.lineWidth = 0.0006 + 0.0022 * random();
    ctx.beginPath();
    ctx.moveTo(-1, z);
    ctx.bezierCurveTo(-0.4, z + bend, 0.3, z - bend, 1, z + bend * 0.6);
    ctx.stroke();
  }
}

function chevrons(ctx: Paint, tip: number, step: number, colors: readonly string[]): void {
  colors.forEach((color, i) => {
    const x = tip - i * step;
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x - 0.34, -0.3);
    ctx.lineTo(x - 0.34 - step, -0.3);
    ctx.lineTo(x - step, 0);
    ctx.lineTo(x - 0.34 - step, 0.3);
    ctx.lineTo(x - 0.34, 0.3);
    ctx.closePath();
    ctx.fill();
  });
}

const ebene: Design = {
  stringer: '#c9974a',
  pad: '#12100f',
  groove: '#33291f',
  fin: ['#1d1512', '#c9974a'],
  deck(ctx) {
    fill(ctx, '#241813');
    grain(ctx, 'rgba(120, 78, 48, 0.4)', 'rgba(8, 5, 4, 0.55)');
    chevrons(ctx, 0.8, 0.034, ['#c9974a', '#241813', '#efe2c6', '#efe2c6', '#b3532b', '#b3532b']);
    chevrons(ctx, 0.56, 0.02, ['#2e8f88', '#241813', '#c9974a']);
    disc(ctx, 0.2, 0, 0.05, '#c9974a');
    disc(ctx, 0.2, 0, 0.043, '#241813');
    mark(ctx, 0.2, 0, 0.026, '#efe2c6');
    pinline(ctx, 0.02, 0.004, '#c9974a');
    pinline(ctx, 0.029, 0.0018, '#efe2c6');
  },
  bottom(ctx) {
    fill(ctx, '#1b120f');
    grain(ctx, 'rgba(96, 62, 38, 0.4)', 'rgba(5, 3, 3, 0.6)');
    disc(ctx, 0.3, 0, 0.17, '#b3532b');
    disc(ctx, 0.3, 0, 0.155, '#e08a4c');
    for (let i = 0; i < 8; i++) {
      ctx.strokeStyle = i % 3 === 2 ? '#2e8f88' : '#efe2c6';
      ctx.lineWidth = 0.008 - i * 0.0005;
      ctx.beginPath();
      for (let z = -0.3; z <= 0.301; z += 0.01) {
        ctx.lineTo(0.2 - i * 0.075 + 0.022 * Math.cos(z * 21 + i * 0.9), z);
      }
      ctx.stroke();
    }
    pinline(ctx, 0.016, 0.004, '#c9974a');
  },
};

export const DESIGNS: Record<BoardDesign, Design> = { corail, lagune, soleil, ebene };
