import { type BufferGeometry, Color, Mesh, Vector3 } from 'three';
import { damp, smoothstep } from '@src/core/math';
import { type BoatUniforms, createBoatMaterial } from '@src/life/boats/boatMaterial';
import { BUOY } from '@src/life/boats/buoy';
import { CATAMARAN } from '@src/life/boats/catamaran';
import { createWake, GUEST_DURATION, type GuestPose, poseGuest } from '@src/life/boats/guest';
import { JETSKI } from '@src/life/boats/jetski';
import { type BoatDesign } from '@src/life/boats/kit';
import {
  type Landmark,
  landmarkAhead,
  type LandmarkKind,
  planLandmarks,
} from '@src/life/boats/landmarks';
import { LINEUP } from '@src/life/boats/lineup';
import { POTI } from '@src/life/boats/poti';
import { VAA } from '@src/life/boats/vaa';
import { type Spray } from '@src/life/effects/spray';
import { type WaterMarks } from '@src/life/effects/waterMarks';
import { type LifeFrame, type WaterHeight } from '@src/life/frame';
import { type LifeUniforms } from '@src/life/uniforms';

export interface Fleet {
  readonly meshes: readonly Mesh[];
  play(): void;
  update(frame: LifeFrame): void;
}

interface Vessel {
  design: BoatDesign;
  mesh: Mesh;
  own: BoatUniforms;
  // Color of the lamp right now, black in daylight.
  lamp: Color;
  moorings: readonly Landmark[];
  phase: number;
}

const DESIGNS: Record<LandmarkKind, BoatDesign> = {
  vaa: VAA,
  poti: POTI,
  catamaran: CATAMARAN,
  jetski: JETSKI,
  buoy: BUOY,
  lineup: LINEUP,
};
const KINDS: readonly LandmarkKind[] = ['vaa', 'poti', 'catamaran', 'jetski', 'buoy', 'lineup'];

// Distance from which the boats grow out of the haze.
const HORIZON = 760;

export function createFleet(
  shared: LifeUniforms,
  spray: Spray,
  marks: WaterMarks,
  waterHeight: WaterHeight,
): Fleet {
  const plan = planLandmarks(23);
  const vessel = (design: BoatDesign, geometry: BufferGeometry, kind?: LandmarkKind): Vessel => {
    const own: BoatUniforms = { uCheer: { value: 0 } };
    if (design === BUOY) own.uLantern = { value: new Color() };
    const mesh = new Mesh(geometry, createBoatMaterial(shared, own));
    mesh.rotation.order = 'YZX';
    mesh.visible = false;
    return {
      design,
      mesh,
      own,
      lamp: own.uLantern?.value ?? shared.uLantern.value,
      moorings: plan.landmarks.filter((landmark) => landmark.kind === kind),
      phase: KINDS.findIndex((other) => other === kind) * 2.1,
    };
  };
  const fleet = KINDS.map((kind) => vessel(DESIGNS[kind], DESIGNS[kind].build(), kind));
  const crowd = fleet.find(({ design }) => design === POTI);
  const guest = vessel(POTI, crowd?.mesh.geometry ?? POTI.build());
  // Mirrored: its crew looks to starboard, where the player is.
  guest.mesh.scale.z = -1;

  const wake = createWake(spray);
  const guestPose: GuestPose = { x: 0, z: 0, yaw: 0, pitch: 0, gain: 0 };
  const lampAt = new Vector3();
  let clock = 0;
  let cheerUntil = 0;
  let guestStart = -GUEST_DURATION;

  // Floats on the swell, held by its bow and its stern, with a slow roll of its own.
  function rock({ mesh, design, phase }: Vessel, x: number, z: number, lively: number): void {
    const t = clock;
    const quarter = design.length / 4;
    const dx = Math.cos(mesh.rotation.y) * quarter;
    const dz = -Math.sin(mesh.rotation.y) * quarter;
    const bow = waterHeight(x + dx, z + dz);
    const stern = waterHeight(x - dx, z - dz);
    const heave = 0.05 * Math.sin(t * 0.9 + phase) + 0.025 * Math.sin(t * 1.7 + phase * 3);
    mesh.position.set(x, (bow + stern) / 2 + heave, z);
    const sway = design.sway * lively;
    mesh.rotation.x = sway * (Math.sin(t * 1.1 + phase) + 0.4 * Math.sin(t * 1.9 + phase * 2));
    mesh.rotation.z =
      0.7 * Math.atan2(bow - stern, quarter * 2) + sway * 0.5 * Math.sin(t * 0.8 + phase + 1.3);
  }

  // Broken reflection on the water, plus the halo and the trail of the lamp at night.
  function mark({ mesh, design, lamp }: Vessel, size: number): void {
    const { x, y, z } = mesh.position;
    const bearing = Math.atan2(z + 4, x + 6) + mesh.rotation.y;
    const width = design.length * (0.4 + 0.6 * Math.abs(Math.sin(bearing)));
    marks.reflection(x, y, z, width * 1.15 * size, design.height * size, design.tone);
    if (!design.lantern || lamp.r < 0.02) return;
    mesh.updateMatrix();
    lampAt.copy(design.lantern).applyMatrix4(mesh.matrix);
    marks.lamp(lampAt.x, lampAt.y, lampAt.z, y, lamp);
  }

  function nearest({ moorings }: Vessel, travel: number): { landmark: Landmark; x: number } | null {
    let best = null;
    for (const landmark of moorings) {
      const x = landmarkAhead(landmark, travel, plan.period);
      if (x < HORIZON && x > -45 && (!best || x < best.x)) best = { landmark, x };
    }
    return best;
  }

  return {
    meshes: [...fleet, guest].map(({ mesh }) => mesh),

    play() {
      cheerUntil = clock + 7;
      // Someone is in the frame of the chase camera, and will stay there for a while.
      const watched = fleet.some(
        ({ design, mesh }) =>
          design.crewed && mesh.visible && mesh.position.x > 95 && mesh.position.x < 165,
      );
      if (!watched && clock - guestStart > GUEST_DURATION) guestStart = clock;
    },

    update({ dt, time, travel, speed, ambience }) {
      clock = time;
      marks.reset();
      for (const boat of fleet) {
        const { mesh, own, design, lamp } = boat;
        const spot = nearest(boat, travel);
        mesh.visible = spot !== null;
        if (!spot) continue;
        const { landmark, x } = spot;
        mesh.rotation.y = landmark.yaw;
        rock(boat, x, landmark.z, 1);
        const size = smoothstep(HORIZON, 560, x);
        mesh.scale.setScalar(size);
        const near = x < 125 && x > -16;
        own.uCheer.value = damp(own.uCheer.value, near || time < cheerUntil ? 1 : 0, 3.2, dt);
        if (design === BUOY) {
          const flash = smoothstep(0.55, 0.45, Math.abs((time % 3) - 0.6));
          lamp.setRGB(3.6, 0.22, 0.08).multiplyScalar(ambience.stars * (0.06 + flash));
        }
        mark(boat, size);
      }

      const t = time - guestStart;
      guest.mesh.visible = t < GUEST_DURATION;
      if (!guest.mesh.visible) return;
      poseGuest(t, guestPose);
      const forward = speed + guestPose.gain;
      rock(guest, guestPose.x, guestPose.z, 0.6);
      guest.mesh.rotation.y = guestPose.yaw;
      guest.mesh.rotation.z =
        guestPose.pitch + 0.018 * Math.sin(t * 7.3) + 0.012 * Math.sin(t * 11);
      guest.mesh.position.y += 0.08 + 0.035 * Math.sin(t * 7.3 + 1);
      guest.own.uCheer.value = smoothstep(1.4, 2.2, t) * smoothstep(10.4, 9.4, t);
      wake.update(dt, guestPose.x + travel, guestPose.z, forward);
      mark(guest, 1);
    },
  };
}
