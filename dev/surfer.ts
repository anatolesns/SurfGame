// Test page of the surfer.
// URL parameters, on top of those of dev/stage.ts: look=teiki|maeva, board=<design>,
// solo=board|body, studio=1 (neutral light that follows the camera), and any number of the pose,
// for example lean=1&crouch=.6&grab=indy&grabAmount=1.
// Scripted captures: window.__pose({ lean: 1, crouch: .6 }, seconds) starts from the neutral pose,
// window.__look(look), window.__board(design), window.__turn(degrees, y, distance, targetY, fov),
// window.__head() and window.__hand('frontHand') give positions to aim the camera at.
import { Color, DirectionalLight, HemisphereLight, Mesh, Vector3 } from 'three';
import { createRideState } from '@src/ride/state';
import { createTumble } from '@src/game/tumble';
import { createSurferRig } from '@src/surfer/rig';
import type { BoardDesign, SurferLook, SurferPose } from '@src/surfer/types';
import { createStage } from './stage';

declare global {
  interface Window {
    __turn?: (
      degrees: number,
      y?: number,
      distance?: number,
      targetY?: number,
      fov?: number,
    ) => void;
    __board?: (design: BoardDesign) => void;
    __look?: (look: SurferLook) => void;
    __pose?: (pose: Partial<SurferPose>, seconds?: number) => void;
    __head?: () => Vector3;
    __hand?: (name: 'frontHand' | 'backHand') => Vector3;
  }
}

const NEUTRAL: SurferPose = {
  prone: 0,
  stroke: 0,
  lean: 0,
  crouch: 0.35,
  twist: 0,
  tail: 0,
  tube: 0,
  air: 0,
  grab: 'indy',
  grabAmount: 0,
  fall: 0,
  claim: 0,
  wind: 0.4,
};
const BOARDS: readonly BoardDesign[] = ['corail', 'lagune', 'soleil', 'ebene'];
const GRABS = ['indy', 'mute', 'melon', 'method'] as const;

const params = new URLSearchParams(location.search);
const stage = createStage();

function lightLikeAStudio(): void {
  stage.sun.intensity = 0;
  for (const child of stage.scene.children) {
    if (child instanceof HemisphereLight || child instanceof Mesh) child.visible = false;
  }
  stage.scene.environmentIntensity = 0;
  stage.scene.fog = null;
  stage.scene.background = new Color(0x3a3d42);
  stage.scene.add(stage.camera, new HemisphereLight(0xc8d4e8, 0x55483c, 0.75));
  const key = new DirectionalLight(0xfff2e0, 2.6);
  key.position.set(-2.2, 2.6, 1.6);
  const fill = new DirectionalLight(0xbfd2ff, 0.5);
  fill.position.set(3, 0.2, 1);
  for (const light of [key, fill]) {
    light.target.position.set(0, 0, -3);
    stage.camera.add(light, light.target);
  }
}
if (params.get('studio') === '1') lightLikeAStudio();

const start = performance.now();
const rig = createSurferRig();
const triangles: string[] = [];
rig.group.traverse((child) => {
  if (child instanceof Mesh) triangles.push(String(child.geometry.index.count / 3));
});
console.log(
  'surfer:',
  Math.round(performance.now() - start),
  'ms, triangles',
  triangles.join(' + '),
);
stage.scene.add(rig.group);
rig.board.visible = params.get('solo') !== 'body';
rig.body.visible = params.get('solo') !== 'board';

const pose: SurferPose = { ...NEUTRAL };
const numbers = Object.keys(NEUTRAL).filter((key) => key !== 'grab' && params.has(key));
Object.assign(pose, Object.fromEntries(numbers.map((key) => [key, Number(params.get(key))])));
pose.grab = GRABS.find((grab) => grab === params.get('grab')) ?? 'indy';
rig.setBoard(BOARDS.find((design) => design === params.get('board')) ?? 'corail');
rig.setLook(params.get('look') === 'maeva' ? 'maeva' : 'teiki');

// The game rolls the group with the lean and flies the two parts of a fall: same thing here.
const tumble = createTumble(rig);
let falling = false;
stage.onFrame((_, dt) => {
  rig.group.rotation.x = (pose.lean * 50 * Math.PI) / 180;
  rig.group.position.y = pose.air * 0.8;
  if (pose.fall > 0 !== falling) {
    falling = !falling;
    if (falling) tumble.start(createRideState(8, 6, 11));
    else tumble.reset();
  }
  tumble.update(dt);
  rig.update(pose, dt);
});

window.__turn = (degrees, y = 1, distance = 6, targetY = 0.9, fov = 18) => {
  const a = (degrees * Math.PI) / 180;
  window.__view?.(Math.sin(a) * distance, y, Math.cos(a) * distance, 0, targetY, 0, fov);
};
window.__board = (design) => rig.setBoard(design);
window.__look = (look) => rig.setLook(look);
window.__pose = (next, seconds = 1.5) => {
  Object.assign(pose, NEUTRAL, next);
  window.__step?.(seconds);
};
window.__head = () => rig.anchors.head.getWorldPosition(new Vector3());
window.__hand = (name) => rig.anchors[name].getWorldPosition(new Vector3());
stage.start();
