// The baked sky alone. URL: ambience
import { PerspectiveCamera, Scene, WebGLRenderer } from 'three';
import { createPostFx } from '@src/fx/postfx';
import { AMBIENCE_IDS, createAmbience } from '@src/world/ambience';
import { createSky } from '@src/world/sky';

const params = new URLSearchParams(location.search);
const id = AMBIENCE_IDS.find((name) => name === params.get('ambience')) ?? 'zenith';
const ambience = createAmbience(id);
const renderer = new WebGLRenderer({ antialias: true });
renderer.setSize(innerWidth, innerHeight);
const post = createPostFx(renderer);
post.setSize(innerWidth, innerHeight);
post.look.exposure = ambience.exposure;
document.body.style.margin = '0';
document.body.append(renderer.domElement);
const scene = new Scene();
const camera = new PerspectiveCamera(60, innerWidth / innerHeight, 0.1, 10);
const sky = createSky(renderer, ambience);
scene.add(sky.dome);
sky.request(id);
const start = performance.now();
while (!sky.isReady(id)) {
  sky.work(4);
  renderer.getContext().finish();
}
const pixel = new Uint8Array(4);
renderer.getContext().readPixels(0, 0, 1, 1, 6408, 5121, pixel);
console.log('sky ms', Math.round(performance.now() - start));
sky.show(id, id, 0, ambience);
window.__view = (x, y, z, a, b, c, fov) => {
  camera.position.set(x, y, z);
  camera.lookAt(a, b, c);
  camera.fov = fov ?? 60;
  camera.updateProjectionMatrix();
  post.render(scene, camera);
};
window.__view(0, 0, 0, 1, 0.22, -0.1);
window.__ready = true;
