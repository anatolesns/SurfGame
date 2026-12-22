// The living elements on the test stage.
// URL: ambience, travel (meters), speed (m/s, 0 holds the coast still)
// Scripted captures: window.__play(event), window.__travel(meters), window.__stats()
import { createStage } from './stage';
import { createLife } from '@src/life/life';
import { type LifeEvent } from '@src/scenery/types';

declare global {
  interface Window {
    __play?: (event: LifeEvent) => void;
    __travel?: (meters: number) => void;
    __stats?: () => { calls: number; triangles: number; build: number };
  }
}

const params = new URLSearchParams(location.search);
const stage = createStage();

const buildStart = performance.now();
const life = createLife();
const build = performance.now() - buildStart;
stage.scene.add(life.group);

let travel = Number(params.get('travel') ?? 0);
const speed = Number(params.get('speed') ?? 10);
let spent = 0;
let frames = 0;
stage.onFrame((time, dt) => {
  travel += dt * speed;
  const start = performance.now();
  life.update({
    time,
    dt,
    travel,
    ambience: stage.ambience,
    cameraPosition: stage.camera.position,
  });
  spent += performance.now() - start;
  frames++;
});

window.__play = (event) => life.play(event);
window.__travel = (meters) => {
  travel = meters;
};
window.__stats = () => {
  const { render } = stage.renderer.info;
  const measure = () => {
    stage.renderer.render(stage.scene, stage.camera);
    return { calls: render.calls, triangles: render.triangles };
  };
  const all = measure();
  life.group.visible = false;
  const rest = measure();
  life.group.visible = true;
  const stats = {
    build: Number(build.toFixed(1)),
    update: Number((spent / frames).toFixed(4)),
    calls: all.calls - rest.calls,
    triangles: all.triangles - rest.triangles,
  };
  return stats;
};
stage.start();
