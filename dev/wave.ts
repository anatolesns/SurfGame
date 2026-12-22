// Wave, sky and final image chain. URL: ambience, t (seconds), speed, height, mouth, tube, wall, bowl
import { PerspectiveCamera, Scene, WebGLRenderer } from 'three';
import { createPostFx } from '@src/fx/postfx';
import { createTrail } from '@src/fx/trail';
import { createOcean } from '@src/wave/ocean';
import { AMBIENCE_IDS, createAmbience } from '@src/world/ambience';
import { createSky } from '@src/world/sky';
import { installBench } from './bench';

const params = new URLSearchParams(location.search);
const number = (key: string, fallback: number) => Number(params.get(key) ?? fallback);
const id = AMBIENCE_IDS.find((name) => name === params.get('ambience')) ?? 'zenith';
const ambience = createAmbience(id);

const renderer = new WebGLRenderer({ antialias: false });
renderer.setSize(innerWidth, innerHeight);
document.body.style.margin = '0';
document.body.style.overflow = 'hidden';
document.body.append(renderer.domElement);
const post = createPostFx(renderer);
post.setSize(innerWidth, innerHeight);
post.look.exposure = ambience.exposure;

const scene = new Scene();
const camera = new PerspectiveCamera(60, innerWidth / innerHeight, 0.2, 9000);
const sky = createSky(renderer, ambience);
sky.request(id);
while (!sky.isReady(id)) sky.work(8);
sky.show(id, id, 0, ambience);
const ocean = createOcean(renderer, ambience, sky.uniforms, createTrail().texture);
scene.add(sky.dome, ocean.mesh);

let clock = number('t', 0);
const advance = (dt: number) => {
  clock += dt;
  sky.uniforms.uTime.value = clock;
  post.look.time = clock;
  const travel = clock * number('speed', 0);
  ocean.crest.update({
    height: number('height', 4.6),
    mouth: number('mouth', 8),
    tube: number('tube', 5),
    wall: number('wall', 1),
    bowl: number('bowl', 1.5),
    offset: number('offset', 0),
    travel,
  });
  ocean.update(travel, clock * 7);
};
const render = () => post.render(scene, camera);
window.__view = (x, y, z, a, b, c, fov) => {
  camera.position.set(x, y, z);
  camera.lookAt(a, b, c);
  camera.fov = fov ?? 60;
  camera.updateProjectionMatrix();
  render();
};
window.__step = (seconds) => {
  advance(seconds);
  render();
};
advance(0);
window.__view(-7, 3.2, -6, 6, 2.2, -1, 62);
if (params.get('still') !== '1') {
  let last = performance.now();
  renderer.setAnimationLoop((now: number) => {
    advance(Math.min(0.05, (now - last) / 1000));
    last = now;
    render();
  });
}
installBench(renderer.getContext(), () => window.__step?.(1 / 60));
window.__ready = true;
