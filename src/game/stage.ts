import { Vector3 } from 'three';
import { saturate } from '@src/core/math';
import { createEmitter } from '@src/fx/emitter';
import { type BoardSpray, createBoardSpray } from '@src/game/boardSpray';
import { type CameraRig, createCameraRig } from '@src/game/camera/rig';
import { createDaylight, type Daylight } from '@src/game/daylight';
import { type Session } from '@src/game/session';
import { createSurferMotion, type SurferMotion } from '@src/game/surferMotion';
import { createTumble, type Tumble } from '@src/game/tumble';
import { createWaveSpray, type WaveSpray } from '@src/game/waveSpray';
import { createWorld, type World } from '@src/game/world';
import { createLife } from '@src/life/life';
import { type RideInput } from '@src/ride/state';
import { createIsland } from '@src/scenery/island';
import { type Life, type SceneryFrame } from '@src/scenery/types';
import { createSurferRig } from '@src/surfer/rig';
import { type SurferRig } from '@src/surfer/types';
import { type AmbienceId } from '@src/world/ambience';
import { connectSkyFog } from '@src/world/skyFog';

// Everything visible, kept in step with a session.
export interface Stage {
  readonly world: World;
  readonly camera: CameraRig;
  readonly surfer: SurferRig;
  readonly motion: SurferMotion;
  readonly tumble: Tumble;
  readonly waveSpray: WaveSpray;
  readonly boardSpray: BoardSpray;
  readonly life: Life;
  readonly daylight: Daylight;
  // Seconds of game time since the page opened.
  readonly time: number;
  // Shows another session from its first frame.
  begin(session: Session): void;
  advance(session: Session, input: RideInput, dt: number): void;
  render(): void;
}

export type Progress = (share: number) => Promise<void>;

export async function createStage(
  canvas: HTMLCanvasElement,
  first: AmbienceId,
  progress: Progress,
): Promise<Stage> {
  await progress(0.1);
  const world = createWorld(canvas, first);
  const { ocean, scene, sky, post } = world;
  await progress(0.35);
  const surfer = createSurferRig();
  await progress(0.55);
  const island = createIsland();
  await progress(0.85);
  const life = createLife((x, z) => ocean.heightAt(x, z));
  scene.add(surfer.group, island.group, life.group);
  for (const { group } of [surfer, island, life]) connectSkyFog(group, sky.uniforms);
  await progress(0.95);

  const daylight = createDaylight(world, first);
  const camera = createCameraRig(world.camera);
  const motion = createSurferMotion();
  const tumble = createTumble(surfer);
  const emitter = createEmitter(world.spray);
  const waveSpray = createWaveSpray(emitter);
  const boardSpray = createBoardSpray(emitter, world.roost);
  const wind = new Vector3();
  const seen = new Vector3();
  let time = 0;

  const frame: SceneryFrame = {
    time: 0,
    dt: 0,
    travel: 0,
    ambience: world.ambience,
    cameraPosition: world.camera.position,
  };

  function drawWake({ state, director, climb }: Session): void {
    if (state.mode !== 'surfing') {
      world.trail.lift();
      return;
    }
    const turning = saturate(Math.abs(state.turnRate) / 3);
    world.trail.draw(
      world.renderer,
      state.position.x - state.forward.x * 0.6 + director.settings.travel,
      ocean.waterY(state.u, state.skin) - climb - Math.sin(state.heading) * 0.6,
      0.42 + 0.5 * turning,
      0.62 + 0.38 * turning,
      time,
    );
  }

  return {
    world,
    camera,
    surfer,
    motion,
    tumble,
    waveSpray,
    boardSpray,
    life,
    daylight,
    get time() {
      return time;
    },
    begin(session) {
      tumble.reset();
      motion.reset(session.phase === 'paddling');
      world.trail.lift();
      camera.snap(session.state, session.wave);
    },
    advance(session, input, dt) {
      const { state, director, wave } = session;
      time += dt;
      daylight.update(dt);
      ocean.update(director.settings.travel, session.climb);

      wind.set(-director.speed * 0.7, 0.2, 2.6);
      waveSpray.update(wave, director.speed, dt);
      boardSpray.update(state, director.speed, time, dt);
      world.spray.update(dt, wind);
      world.roost.update(time, wind);

      motion.apply(surfer.group, session, input, dt);
      tumble.update(dt);
      surfer.update(motion.pose, dt);
      drawWake(session);
      ocean.setBoard(surfer.group.position, state.forward, state.mode === 'surfing' ? 1 : 0);

      sky.uniforms.uTime.value = time;
      post.look.time = time;
      post.look.rush =
        Math.max(0, (state.speed - director.speed) / 16) * (1 - camera.staged) +
        camera.inside * 0.3;
      world.aimSun(surfer.group.position);
      camera.update(state, wave, director.speed, dt);
      world.camera.updateMatrixWorld();
      seen.copy(surfer.group.position).project(world.camera);
      post.look.focus.set(0.5 + seen.x / 2, 0.5 + seen.y / 2);

      Object.assign(frame, {
        time,
        dt,
        travel: director.settings.travel,
        ambience: world.ambience,
      });
      island.update(frame);
      life.update(frame);
    },
    render() {
      post.render(scene, world.camera);
    },
  };
}
