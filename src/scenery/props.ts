import type { BufferGeometry, Vector3 } from 'three';
import { createNoise } from '@src/core/noise';
import { createRandom } from '@src/core/random';
import { createMeshBuilder } from './meshBuilder';
import { addChapel, addLighthouse, addSeaRocks } from './monuments';
import { addMotu } from './motu';
import type { Motu } from './motuLayout';
import type { Light } from './nightLights';
import { LIGHTHOUSE, type Relief } from './relief';
import { addBungalows, addHamlet } from './village';

interface Props {
  geometry: BufferGeometry;
  lights: readonly Light[];
  // Lantern of the lighthouse.
  lamp: Vector3;
}

// Everything built or washed ashore, in a single mesh: islets, villages, chapel, lighthouse, rocks.
export function buildProps(relief: Relief, motus: readonly Motu[]): Props {
  const noise = createNoise(9);
  const random = createRandom(9);
  const mesh = createMeshBuilder();
  const lights = [
    ...motus.flatMap((motu) => addMotu(mesh, motu, noise, random)),
    ...addBungalows(mesh),
    ...addHamlet(mesh, relief, 330, 690, 36),
    ...addHamlet(mesh, relief, 1130, 1290, 70),
    ...addHamlet(mesh, relief, 2690, 2850, 48),
    ...addHamlet(mesh, relief, 4700, 4960, 58),
    ...addChapel(mesh, relief, 2560),
  ];
  const lamp = addLighthouse(mesh, relief, LIGHTHOUSE.x, LIGHTHOUSE.z);
  addSeaRocks(mesh, noise);
  return { geometry: mesh.build(), lights, lamp };
}
