import { createRandom, randomBetween } from '@src/core/random';
import { coastline } from './coast';
import { addBungalow, addHouse, addPontoon, placeAt } from './huts';
import type { MeshBuilder } from './meshBuilder';
import type { Light } from './nightLights';
import type { Relief } from './relief';

// Houses under the palms, between two abscissas of the coast.
export function addHamlet(
  mesh: MeshBuilder,
  relief: Relief,
  from: number,
  to: number,
  spacing: number,
): Light[] {
  const random = createRandom(from);
  const lights: Light[] = [];
  const anchor = (from + to) / 2;
  mesh.anchor = anchor;
  for (let x = from; x <= to; x += spacing * randomBetween(random, 0.72, 1.28)) {
    const z = coastline(x) - randomBetween(random, 34, 58);
    const ground = relief.heightAt(x, z);
    placeAt(mesh, x, ground, z, randomBetween(random, -0.5, 0.5), randomBetween(random, 0.95, 1.3));
    addHouse(mesh, random);
    lights.push({ x, y: ground + 2.4, z: z + 5, size: 5, anchor });
  }
  mesh.transform.identity();
  return lights;
}

// Bungalows on an arc over the lagoon, with their pontoon to the beach.
export function addBungalows(mesh: MeshBuilder): Light[] {
  const random = createRandom(404);
  const lights: Light[] = [];
  const anchor = 500;
  mesh.anchor = anchor;
  const arc = (x: number) => -272 - 0.00062 * (x - 500) ** 2;
  let previous = 372;
  for (let x = 372; x <= 630; x += 18.4) {
    const z = arc(x);
    if (x > previous) addPontoon(mesh, previous, arc(previous), x, z);
    previous = x;
    const seaward = Math.round((x - 372) / 18.4) % 2 === 0;
    const yaw = (seaward ? 0 : Math.PI) + randomBetween(random, -0.12, 0.12);
    const bz = z + (seaward ? 8.5 : -8.5);
    placeAt(mesh, x, 0, bz, yaw, randomBetween(random, 0.92, 1.08));
    addBungalow(mesh, random);
    lights.push({ x, y: 3.7, z: bz, size: 5.5, anchor });
  }
  addPontoon(mesh, 501, arc(501), 512, coastline(512) - 10);
  mesh.transform.identity();
  return lights;
}
