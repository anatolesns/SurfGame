import { Group } from 'three';
import { damp } from '@src/core/math';
import { createBirds } from '@src/life/birds/birds';
import { createFleet } from '@src/life/boats/fleet';
import { createDolphins } from '@src/life/dolphins/dolphins';
import { createSpray } from '@src/life/effects/spray';
import { createWaterMarks } from '@src/life/effects/waterMarks';
import { type LifeFrame, type WaterHeight } from '@src/life/frame';
import { createLifeUniforms, updateLifeUniforms } from '@src/life/uniforms';
import { type Life } from '@src/scenery/types';
import { createAmbience } from '@src/world/ambience';

// `waterHeight` lets the boats ride the real surface; without it the channel is flat at y = 0.
export function createLife(waterHeight: WaterHeight = () => 0): Life {
  const uniforms = createLifeUniforms();
  const spray = createSpray(uniforms, waterHeight);
  const dolphins = createDolphins(uniforms, spray, waterHeight);
  const birds = createBirds(uniforms, spray);
  const marks = createWaterMarks(uniforms);
  const fleet = createFleet(uniforms, spray, marks, waterHeight);
  const group = new Group();
  group.name = 'life';
  group.add(dolphins.mesh, ...birds.meshes, ...fleet.meshes, marks.mesh, spray.mesh);

  const frame: LifeFrame = {
    time: 0,
    dt: 0,
    travel: 0,
    speed: 0,
    ambience: createAmbience('zenith'),
  };

  return {
    group,

    play(event) {
      if (event === 'dolphins') dolphins.play();
      if (event === 'birds') birds.play();
      if (event === 'boats') fleet.play();
    },

    update({ dt, travel, ambience }) {
      const step = travel - frame.travel;
      // A jump of the coast is a restart, not a speed.
      if (dt > 0 && Math.abs(step) < 5) frame.speed = damp(frame.speed, step / dt, 4, dt);
      frame.time += dt;
      frame.dt = dt;
      frame.travel = travel;
      frame.ambience = ambience;
      updateLifeUniforms(uniforms, frame);
      spray.update(frame.time, travel);
      dolphins.update(frame);
      birds.update(frame);
      fleet.update(frame);
    },
  };
}
