// Playable test of the wave, the physics and the cameras.
// URL: ambience, auto=1 (autopilot), paddle=1, seed, shot, still=1. __step(seconds), __state().
import { Vector3 } from 'three';
import { createEmitter } from '@src/fx/emitter';
import { createBoardSpray } from '@src/game/boardSpray';
import { applyFraming, createCameraRig } from '@src/game/camera/rig';
import { createFraming } from '@src/game/camera/framing';
import { SHOTS } from '@src/game/camera/shots';
import { createControls } from '@src/game/input';
import { createSession } from '@src/game/session';
import { createSurferMotion } from '@src/game/surferMotion';
import { createWaveSpray } from '@src/game/waveSpray';
import { createWorld } from '@src/game/world';
import { createLife } from '@src/life/life';
import { createAutopilot } from '@src/ride/autopilot';
import { createIsland } from '@src/scenery/island';
import { createSurferRig } from '@src/surfer/rig';
import { AMBIENCE_IDS } from '@src/world/ambience';
import { connectSkyFog } from '@src/world/skyFog';
import { installBench } from './bench';

declare global {
  interface Window {
    __state?: () => unknown;
    __keys?: (steer: number, tuck: number, stall: number, pop: boolean) => void;
    __cam?: (
      dx: number,
      dy: number,
      dz: number,
      tx: number,
      ty: number,
      tz: number,
      fov: number,
    ) => void;
    __shot?: (name: keyof typeof SHOTS) => void;
  }
}

const params = new URLSearchParams(location.search);
const id = AMBIENCE_IDS.find((name) => name === params.get('ambience')) ?? 'couchant';
document.body.style.margin = '0';
document.body.style.overflow = 'hidden';
const canvas = document.createElement('canvas');
canvas.style.display = 'block';
document.body.append(canvas);

const world = createWorld(canvas, id);
world.setAmbience(id, id, 0);
world.resize(innerWidth, innerHeight, Number(params.get('dpr') ?? 1));
canvas.style.width = '100vw';
canvas.style.height = '100vh';

const surferRig = createSurferRig();
const surfer = surferRig.group;
world.scene.add(surfer);
const island = createIsland();
const life = createLife();
world.scene.add(island.group, life.group);
connectSkyFog(island.group, world.sky.uniforms);
connectSkyFog(life.group, world.sky.uniforms);
connectSkyFog(surfer, world.sky.uniforms);

const session = createSession({
  profile: world.ocean.profile,
  crest: world.ocean.crest,
  seed: Number(params.get('seed') ?? 1),
  challenge: Number(params.get('challenge') ?? 1),
  standing: params.get('paddle') !== '1',
});
const rig = createCameraRig(world.camera);
rig.snap(session.state, session.wave);
if (session.phase === 'paddling') rig.show(SHOTS.paddle, 0);
const controls = createControls(canvas);
controls.enabled = true;
const pilot = params.get('auto') === '1' ? createAutopilot() : undefined;
const forced = { steer: 0, tuck: 0, stall: 0, pop: false };
let useForced = false;
const motion = createSurferMotion();
const emitter = createEmitter(world.spray);
const waveSpray = createWaveSpray(emitter);
const boardSpray = createBoardSpray(emitter, world.roost);
const wind = new Vector3();
let clock = 0;

function step(dt: number) {
  clock += dt;
  controls.update(dt);
  const { director, wave } = session;
  const input = useForced
    ? forced
    : pilot
      ? pilot.drive(session.state, director, dt)
      : controls.input;
  for (const event of session.step(input, dt)) {
    console.log(clock.toFixed(2), JSON.stringify(event));
    if (event.type === 'stand') rig.show(undefined, 1.1);
    if (event.type === 'ride' && event.event.type === 'land')
      boardSpray.splash(session.state.position, 0.5);
    if (event.type === 'ride' && event.event.type === 'fall')
      boardSpray.splash(session.state.position, 1);
  }
  if (session.phase === 'fallen' && session.seconds > 1.5) session.rescue();
  const { state } = session;
  const speed = director.speed;
  world.ocean.update(director.settings.travel, session.climb);
  waveSpray.update(wave, speed, dt);
  boardSpray.update(state, speed, clock, dt);
  wind.set(-speed * 0.7, 0.2, 2.6);
  world.spray.update(dt, wind);
  world.roost.update(clock, wind);
  motion.apply(surfer, session, input, dt);
  surferRig.update(motion.pose, dt);

  if (state.mode === 'surfing') {
    const turning = Math.min(1, Math.abs(state.turnRate) / 3);
    world.trail.draw(
      world.renderer,
      state.position.x - state.forward.x * 0.6 + director.settings.travel,
      world.ocean.waterY(state.u, state.skin) - session.climb - Math.sin(state.heading) * 0.6,
      0.42 + 0.5 * turning,
      0.62 + 0.38 * turning,
      clock,
    );
  } else world.trail.lift();
  world.ocean.setBoard(surfer.position, state.forward, state.mode === 'surfing' ? 1 : 0);
  world.sky.uniforms.uTime.value = clock;
  world.post.look.time = clock;
  world.post.look.rush = Math.max(0, (state.speed - speed) / 14) + rig.inside * 0.35;
  world.aimSun(surfer.position);
  rig.update(state, wave, speed, dt);
  const frame = {
    time: clock,
    dt,
    travel: director.settings.travel + Number(params.get('travel') ?? 0),
    ambience: world.ambience,
    cameraPosition: world.camera.position,
  };
  island.update(frame);
  life.update(frame);
}
const render = () => world.post.render(world.scene, world.camera);
step(1 / 60);
const named = params.get('shot');
if (named && named in SHOTS) rig.show(SHOTS[named as keyof typeof SHOTS], 0);
step(1 / 60);
render();

window.__step = (seconds) => {
  for (let t = 0; t < seconds - 1e-6; t += 1 / 60) step(1 / 60);
  render();
};
window.__keys = (steer, tuck, stall, pop) => {
  useForced = true;
  Object.assign(forced, { steer, tuck, stall, pop });
};
window.__state = () => {
  const { state, director, judge } = session;
  return {
    t: +clock.toFixed(2),
    phase: session.phase,
    section: director.section,
    mode: state.mode,
    u: +state.u.toFixed(1),
    skin: +state.skin.toFixed(1),
    wave: +state.surface.phase.toFixed(1),
    heading: +((state.heading * 180) / Math.PI).toFixed(0),
    speed: +state.speed.toFixed(1),
    tube: +state.tube.toFixed(2),
    points: judge.tally.points,
  };
};
window.__cam = (dx, dy, dz, tx, ty, tz, fov) => {
  const p = surfer.position;
  world.camera.position.set(p.x + dx, p.y + dy, p.z + dz);
  world.camera.lookAt(p.x + tx, p.y + ty, p.z + tz);
  world.camera.fov = fov;
  world.camera.updateProjectionMatrix();
  render();
};
const framing = createFraming();
window.__shot = (name) => {
  SHOTS[name](session.state, session.wave, clock, framing);
  applyFraming(world.camera, framing);
  render();
};
installBench(world.renderer.getContext(), () => {
  step(1 / 60);
  render();
});
if (params.get('still') !== '1') {
  let last = performance.now();
  world.renderer.setAnimationLoop((now: number) => {
    step(Math.min(0.05, (now - last) / 1000));
    last = now;
    render();
  });
}
Object.assign(window, {
  __world: world,
  __life: life,
  __render: render,
  __session: session,
  __rig: rig,
  __motion: motion,
  __surfer: surferRig,
});
window.__ready = true;
