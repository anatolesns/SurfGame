import {
  DirectionalLight,
  FogExp2,
  HemisphereLight,
  PCFShadowMap,
  PerspectiveCamera,
  PMREMGenerator,
  Scene,
  type Vector3,
  WebGLRenderer,
  type WebGLRenderTarget,
} from 'three';
import { createPostFx, type PostFx } from '@src/fx/postfx';
import { createRoost, type Roost } from '@src/fx/roost';
import { createSpray, type Spray } from '@src/fx/spray';
import { type SprayLight } from '@src/fx/sprayLight';
import { createTrail, type Trail } from '@src/fx/trail';
import { createOcean, type Ocean } from '@src/wave/ocean';
import { type Ambience, type AmbienceId, createAmbience, mixAmbience } from '@src/world/ambience';
import { createSky, type Sky } from '@src/world/sky';
import { installSkyFog } from '@src/world/skyFog';

export interface World {
  readonly renderer: WebGLRenderer;
  readonly scene: Scene;
  readonly camera: PerspectiveCamera;
  readonly post: PostFx;
  readonly sky: Sky;
  readonly ocean: Ocean;
  readonly spray: Spray;
  readonly roost: Roost;
  readonly trail: Trail;
  readonly ambience: Ambience;
  // Blends between two ambiences whose skies are ready.
  setAmbience(from: AmbienceId, to: AmbienceId, mix: number): void;
  // Keeps the shadow map centered on the action.
  aimSun(target: Vector3): void;
  resize(width: number, height: number, pixelRatio: number): void;
}

export function createWorld(canvas: HTMLCanvasElement, first: AmbienceId): World {
  installSkyFog();
  const renderer = new WebGLRenderer({
    canvas,
    antialias: false,
    powerPreference: 'high-performance',
  });
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = PCFShadowMap;

  let ambience = createAmbience(first);
  const scene = new Scene();
  const fog = new FogExp2(0xffffff, ambience.hazeDensity);
  scene.fog = fog;
  const camera = new PerspectiveCamera(58, 1, 0.18, 9000);
  const post = createPostFx(renderer);

  const sky = createSky(renderer, ambience);
  sky.request(first);
  while (!sky.isReady(first)) sky.work(16);

  const trail = createTrail();
  const ocean = createOcean(renderer, ambience, sky.uniforms, trail.texture);
  const droplets: SprayLight = {
    uSunDirection: sky.uniforms.uSunDirection,
    uSunColor: sky.uniforms.uSunColor,
    uAmbientSky: { value: ambience.ambientSky },
    uFoamColor: { value: ambience.foam },
    uBioluminescence: { value: ambience.bioluminescence },
  };
  const spray = createSpray(renderer, droplets);
  const roost = createRoost(ocean.foam, droplets, ocean.uniforms.uWaterThin, sky.uniforms.uTime);

  const hemisphere = new HemisphereLight(0xffffff, 0xffffff, 1.5);
  const sun = new DirectionalLight(0xffffff, 1);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  Object.assign(sun.shadow.camera, { left: -2.6, right: 2.6, top: 2.6, bottom: -2.6 });
  Object.assign(sun.shadow.camera, { near: 1, far: 40 });
  sun.shadow.normalBias = 0.02;
  scene.add(sky.dome, ocean.mesh, roost.mesh, spray.mesh, hemisphere, sun, sun.target);

  const pmrem = new PMREMGenerator(renderer);
  const domeScene = new Scene();
  let environment: WebGLRenderTarget | undefined;
  let environmentKey = '';

  // The sky lights the surfer and the island. Rebuilt a few times along a transition.
  function lightFromSky(key: string): void {
    if (key === environmentKey) return;
    environmentKey = key;
    const next = pmrem.fromScene(domeScene, 0, 0.1, 10);
    environment?.dispose();
    environment = next;
    scene.environment = next.texture;
    scene.environmentIntensity = 0.6;
  }

  return {
    renderer,
    scene,
    camera,
    post,
    sky,
    ocean,
    spray,
    roost,
    trail,
    get ambience() {
      return ambience;
    },
    setAmbience(from, to, mix) {
      ambience = mixAmbience(from, to, mix);
      sky.show(from, to, mix, ambience);
      ocean.setAmbience(ambience);
      droplets.uAmbientSky.value = ambience.ambientSky;
      droplets.uFoamColor.value = ambience.foam;
      droplets.uBioluminescence.value = ambience.bioluminescence;
      fog.color.copy(ambience.haze);
      fog.density = ambience.hazeDensity;
      hemisphere.color.copy(ambience.ambientSky);
      hemisphere.groundColor.copy(ambience.ambientGround);
      sun.color.copy(ambience.sunColor);
      const { look } = post;
      look.exposure = ambience.exposure;
      look.deep.copy(ambience.waterDeep).lerp(ambience.waterMid, 0.35);
      look.shallow.copy(ambience.waterMid).multiplyScalar(2.2);
      look.shallow.r += 0.3 * ambience.waterThin.r;
      look.shallow.g += 0.3 * ambience.waterThin.g;
      domeScene.add(sky.dome);
      lightFromSky(`${from}-${to}-${Math.round(mix * 6)}`);
      scene.add(sky.dome);
    },
    aimSun(target) {
      sun.target.position.copy(target);
      sun.position.copy(target).addScaledVector(ambience.sunDirection, 18);
    },
    resize(width, height, pixelRatio) {
      renderer.setPixelRatio(pixelRatio);
      renderer.setSize(width, height, false);
      post.setSize(Math.round(width * pixelRatio), Math.round(height * pixelRatio));
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
    },
  };
}
