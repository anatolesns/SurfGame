import { type BufferGeometry, Color, Vector3 } from 'three';
import { lerp } from '@src/core/math';
import { createRandom, type Random, randomBetween } from '@src/core/random';
import { createMeshBuilder, type MeshBuilder } from './meshBuilder';

// A coconut palm in meters: 12 m tall, leaning toward +X.
const HEIGHT = 12;
const LEAN = 3.8;
const RIB_STEPS = 24;

const LEAF = new Color(0x3f8230);
const LEAF_TIP = new Color(0x9cc053);
const LEAF_OLD = new Color(0xb08f48);

interface Frond {
  // Points of the midrib, evenly spaced from the crown to the tip.
  rib: Vector3[];
  out: Vector3;
  side: Vector3;
  // Angle of the leaflets below the horizontal.
  droop: number;
  base: Color;
  tip: Color;
}

function addTrunk(mesh: MeshBuilder, sides: number, rows: number): void {
  const foot = new Color(0x6a5a4a);
  const bark = new Color(0xa08e78);
  mesh.surface(
    rows,
    sides,
    (vertex, row, column) => {
      const t = row / (rows - 1);
      const angle = (column / sides) * 2 * Math.PI;
      const radius = 0.12 + 0.07 * (1 - t) + 0.14 * Math.exp(-t * 16);
      vertex.position.set(
        LEAN * Math.pow(t, 1.75) + Math.cos(angle) * radius,
        t * HEIGHT - 0.5 * (1 - t),
        -Math.sin(angle) * radius,
      );
      vertex.color.copy(foot).lerp(bark, Math.min(1, t * 3));
      vertex.sway = 0.42 * t * t;
    },
    { closed: true },
  );
}

// `age` goes from 0 (upright, at the heart of the crown) to 1 (hanging along the trunk).
function growFrond(age: number, azimuth: number, random: Random): Frond {
  const length =
    lerp(4.1, 5.9, Math.sin(Math.PI * Math.min(1, age + 0.25))) * randomBetween(random, 0.9, 1.1);
  const rise = lerp(1.32, -0.18, Math.pow(age, 0.85));
  const bend = lerp(1.35, 1.5, age);
  const out = new Vector3(Math.cos(azimuth), 0, Math.sin(azimuth));
  const point = new Vector3(LEAN, HEIGHT - 0.35, 0).addScaledVector(out, 0.1);
  const rib = [point.clone()];
  for (let i = 0; i < RIB_STEPS; i++) {
    const slope = rise - bend * Math.pow((i + 0.5) / RIB_STEPS, 1.25);
    point.addScaledVector(out, (Math.cos(slope) * length) / RIB_STEPS);
    point.y += (Math.sin(slope) * length) / RIB_STEPS;
    rib.push(point.clone());
  }
  const dry = age > 0.88;
  return {
    rib,
    out,
    side: new Vector3(-out.z, 0, out.x),
    droop: lerp(0.35, 1.05, age),
    base: LEAF.clone().lerp(LEAF_OLD, dry ? 0.85 : 0.2 * age * random()),
    tip: LEAF_TIP.clone().lerp(LEAF_OLD, dry ? 0.9 : 0.25 * age),
  };
}

function ribPoint(frond: Frond, s: number, target: Vector3): Vector3 {
  const k = Math.min(RIB_STEPS - 1e-3, Math.max(0, s) * RIB_STEPS);
  const i = Math.floor(k);
  return target.lerpVectors(frond.rib[i], frond.rib[i + 1], k - i);
}

function leafletLength(s: number): number {
  return 1.2 * Math.pow(Math.sin(Math.PI * (0.1 + 0.86 * s)), 0.7);
}

// Folded blade along the midrib. `width` is a share of the length of the leaflets.
function addBlade(mesh: MeshBuilder, frond: Frond, joints: number, width: number): void {
  const { side, droop, base, tip } = frond;
  mesh.surface(
    joints,
    3,
    (vertex, row, column) => {
      const s = row / (joints - 1);
      const across = column - 1;
      const reach = leafletLength(s) * width;
      ribPoint(frond, s, vertex.position);
      vertex.position.addScaledVector(side, -across * reach * Math.cos(droop));
      vertex.position.y -= Math.abs(across) * reach * Math.sin(droop);
      vertex.color.copy(base).lerp(tip, 0.75 * s + (across === 0 ? 0.25 : 0));
      vertex.sway = 0.42 + 0.5 * s * s;
      vertex.sheer = 0.8;
    },
    { lift: 0.7 },
  );
}

function addLeaflet(
  mesh: MeshBuilder,
  frond: Frond,
  s: number,
  hand: number,
  random: Random,
): void {
  const { side, out, base, tip } = frond;
  const blade = leafletLength(s) * randomBetween(random, 0.85, 1.15);
  const angle = frond.droop + 0.35 * (random() - 0.5);
  mesh.surface(
    2,
    2,
    (vertex, row, column) => {
      // Two corners on the midrib, the two others merged at the tip.
      const inner = (row === 0) === hand > 0;
      ribPoint(frond, inner ? s + (column === 0 ? -0.024 : 0.024) : s, vertex.position);
      if (!inner) {
        vertex.position
          .addScaledVector(side, -hand * blade * Math.cos(angle))
          .addScaledVector(out, blade * 0.55 * (1 - s) + 0.12);
        vertex.position.y -= blade * Math.sin(angle);
      }
      vertex.color.copy(base).lerp(tip, inner ? 0.3 * s : 0.55 + 0.45 * s);
      vertex.sway = 0.42 + 0.5 * s * s + (inner ? 0 : 0.12);
      vertex.sheer = 1;
    },
    { lift: 0.7 },
  );
}

// Seen from the sea, distant fronds read by their hanging leaflets: one vertical ribbon each.
function addRibbon(mesh: MeshBuilder, frond: Frond, joints: number): void {
  const { side, droop, base, tip } = frond;
  mesh.surface(
    joints,
    2,
    (vertex, row, column) => {
      const s = row / (joints - 1);
      ribPoint(frond, s, vertex.position);
      if (column === 1) {
        const reach = leafletLength(s) * 0.8;
        vertex.position.addScaledVector(side, reach * Math.cos(droop) * 0.6);
        vertex.position.y -= reach * (0.35 + 0.65 * Math.sin(droop));
      }
      vertex.color.copy(base).lerp(tip, 0.7 * s);
      vertex.sway = 0.42 + 0.5 * s * s;
      vertex.sheer = 0.8;
    },
    { lift: 0.9 },
  );
}

function addCoconuts(mesh: MeshBuilder): void {
  const husk = new Color(0x7d6a35);
  for (let i = 0; i < 4; i++) {
    const angle = i * 1.55;
    mesh.surface(
      3,
      5,
      (vertex, row, column) => {
        const tilt = ((row - 1) * Math.PI) / 2;
        const turn = (column / 5) * 2 * Math.PI;
        const radius = 0.18 * Math.cos(tilt);
        vertex.position.set(
          LEAN + 0.27 * Math.cos(angle) + radius * Math.cos(turn),
          HEIGHT - 0.62 + 0.2 * Math.sin(tilt),
          0.27 * Math.sin(angle) - radius * Math.sin(turn),
        );
        vertex.color.copy(husk);
        vertex.sway = 0.42;
      },
      { closed: true },
    );
  }
}

function growCrown(count: number, random: Random): Frond[] {
  return Array.from({ length: count }, (_, i) =>
    growFrond((i + 0.5) / count, i * 2.39996 + 0.3 * random(), random),
  );
}

// Full feathered palm for the islets, about 1200 triangles.
export function nearPalm(): BufferGeometry {
  const mesh = createMeshBuilder();
  const random = createRandom(31);
  addTrunk(mesh, 6, 9);
  addCoconuts(mesh);
  for (const frond of growCrown(20, random)) {
    addBlade(mesh, frond, 6, 0.24);
    for (let i = 0; i < 15; i++) {
      const s = lerp(0.1, 0.985, (i + 0.5 * random()) / 15);
      addLeaflet(mesh, frond, s, 1, random);
      addLeaflet(mesh, frond, s, -1, random);
    }
  }
  return mesh.build();
}

// Silhouette for the shore, about 80 triangles.
export function farPalm(): BufferGeometry {
  const mesh = createMeshBuilder();
  addTrunk(mesh, 3, 4);
  for (const frond of growCrown(11, createRandom(12))) addRibbon(mesh, frond, 4);
  return mesh.build();
}
