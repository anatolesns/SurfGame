import { Color, Vector3 } from 'three';
import { lerp } from '@src/core/math';

export type AmbienceId = 'aube' | 'zenith' | 'couchant' | 'nuit';

// World frame: +X is the direction of travel, +Y is up, -Z is the shore, +Z is the open sea.
// Every color is linear and may exceed 1.
export interface Ambience {
  // Unit vector pointing toward the sun, or the moon at night.
  sunDirection: Vector3;
  sunColor: Color;
  skyZenith: Color;
  skyHorizon: Color;
  // Tint of the sky around the sun.
  skyGlow: Color;
  // Atmospheric perspective: distant objects fade to `haze` with exp(-hazeDensity * distance).
  haze: Color;
  hazeDensity: number;
  // Hemisphere light.
  ambientSky: Color;
  ambientGround: Color;
  waterDeep: Color;
  waterMid: Color;
  waterThin: Color;
  foam: Color;
  stars: number;
  // Glow of disturbed water, 0 except at night.
  bioluminescence: number;
  exposure: number;
}

export const AMBIENCE_IDS: readonly AmbienceId[] = ['aube', 'zenith', 'couchant', 'nuit'];

export const AMBIENCE_LABELS: Record<AmbienceId, string> = {
  aube: 'Aube',
  zenith: 'Zénith',
  couchant: 'Couchant',
  nuit: 'Nuit électrique',
};

// Azimuth goes from +X (ahead) toward +Z (open sea).
function direction(elevation: number, azimuth: number): Vector3 {
  const e = (elevation * Math.PI) / 180;
  const a = (azimuth * Math.PI) / 180;
  return new Vector3(Math.cos(e) * Math.cos(a), Math.sin(e), Math.cos(e) * Math.sin(a));
}

function rgb(r: number, g: number, b: number): Color {
  return new Color().setRGB(r, g, b);
}

export const AMBIENCES: Record<AmbienceId, Ambience> = {
  aube: {
    sunDirection: direction(9, 26),
    sunColor: rgb(3.4, 2.1, 1.35),
    skyZenith: rgb(0.16, 0.27, 0.52),
    skyHorizon: rgb(0.98, 0.62, 0.5),
    skyGlow: rgb(1.5, 0.82, 0.48),
    haze: rgb(0.78, 0.56, 0.54),
    hazeDensity: 0.00055,
    ambientSky: rgb(0.42, 0.46, 0.66),
    ambientGround: rgb(0.3, 0.26, 0.26),
    waterDeep: rgb(0.012, 0.075, 0.105),
    waterMid: rgb(0.03, 0.25, 0.27),
    waterThin: rgb(0.32, 0.74, 0.58),
    foam: rgb(0.95, 0.9, 0.9),
    stars: 0,
    bioluminescence: 0,
    exposure: 1,
  },
  zenith: {
    sunDirection: direction(46, 62),
    sunColor: rgb(3.6, 3.35, 2.95),
    skyZenith: rgb(0.06, 0.2, 0.56),
    skyHorizon: rgb(0.5, 0.72, 0.92),
    skyGlow: rgb(1, 0.95, 0.85),
    haze: rgb(0.52, 0.7, 0.86),
    hazeDensity: 0.00034,
    ambientSky: rgb(0.5, 0.68, 0.95),
    ambientGround: rgb(0.2, 0.34, 0.36),
    waterDeep: rgb(0.003, 0.062, 0.135),
    waterMid: rgb(0.008, 0.27, 0.36),
    waterThin: rgb(0.34, 0.86, 0.66),
    foam: rgb(0.96, 0.98, 1),
    stars: 0,
    bioluminescence: 0,
    exposure: 0.92,
  },
  couchant: {
    sunDirection: direction(6.5, 17),
    sunColor: rgb(4.4, 1.95, 0.72),
    skyZenith: rgb(0.1, 0.13, 0.36),
    skyHorizon: rgb(1.25, 0.46, 0.2),
    skyGlow: rgb(2.4, 0.86, 0.26),
    haze: rgb(0.86, 0.38, 0.26),
    hazeDensity: 0.00062,
    ambientSky: rgb(0.4, 0.34, 0.54),
    ambientGround: rgb(0.32, 0.18, 0.14),
    waterDeep: rgb(0.016, 0.05, 0.085),
    waterMid: rgb(0.03, 0.2, 0.22),
    waterThin: rgb(0.62, 0.68, 0.3),
    foam: rgb(1, 0.86, 0.76),
    stars: 0.06,
    bioluminescence: 0,
    exposure: 1,
  },
  nuit: {
    sunDirection: direction(27, 24),
    sunColor: rgb(0.42, 0.56, 0.86),
    skyZenith: rgb(0.006, 0.012, 0.04),
    skyHorizon: rgb(0.03, 0.06, 0.13),
    skyGlow: rgb(0.1, 0.16, 0.28),
    haze: rgb(0.022, 0.045, 0.1),
    hazeDensity: 0.00045,
    ambientSky: rgb(0.05, 0.085, 0.18),
    ambientGround: rgb(0.012, 0.03, 0.05),
    waterDeep: rgb(0.002, 0.009, 0.022),
    waterMid: rgb(0.003, 0.04, 0.075),
    waterThin: rgb(0.02, 0.2, 0.3),
    foam: rgb(0.5, 0.66, 0.9),
    stars: 1,
    bioluminescence: 1,
    exposure: 1.25,
  },
};

export function createAmbience(id: AmbienceId): Ambience {
  return mixAmbience(id, id, 0);
}

export function mixAmbience(from: AmbienceId, to: AmbienceId, k: number): Ambience {
  const a = AMBIENCES[from];
  const b = AMBIENCES[to];
  const color = (x: Color, y: Color) => x.clone().lerp(y, k);
  return {
    sunDirection: a.sunDirection.clone().lerp(b.sunDirection, k).normalize(),
    sunColor: color(a.sunColor, b.sunColor),
    skyZenith: color(a.skyZenith, b.skyZenith),
    skyHorizon: color(a.skyHorizon, b.skyHorizon),
    skyGlow: color(a.skyGlow, b.skyGlow),
    haze: color(a.haze, b.haze),
    hazeDensity: lerp(a.hazeDensity, b.hazeDensity, k),
    ambientSky: color(a.ambientSky, b.ambientSky),
    ambientGround: color(a.ambientGround, b.ambientGround),
    waterDeep: color(a.waterDeep, b.waterDeep),
    waterMid: color(a.waterMid, b.waterMid),
    waterThin: color(a.waterThin, b.waterThin),
    foam: color(a.foam, b.foam),
    stars: lerp(a.stars, b.stars, k),
    bioluminescence: lerp(a.bioluminescence, b.bioluminescence, k),
    exposure: lerp(a.exposure, b.exposure, k),
  };
}
