// Neutral test stage for building one module at a time (not shipped).
// URL parameters: ambience=aube|zenith|couchant|nuit, cam=x,y,z, look=x,y,z, fov=50, sea=0|1, still=1
// Scripted captures: window.__view(x, y, z, tx, ty, tz, fov?) moves the camera,
// window.__step(seconds) advances time in 1/60 s ticks, both render immediately.
import {
  ACESFilmicToneMapping,
  BackSide,
  Color,
  DirectionalLight,
  FogExp2,
  HemisphereLight,
  Mesh,
  MeshStandardMaterial,
  PCFShadowMap,
  PerspectiveCamera,
  PlaneGeometry,
  PMREMGenerator,
  Scene,
  ShaderMaterial,
  SphereGeometry,
  Vector3,
  WebGLRenderer,
} from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { type Ambience, AMBIENCE_IDS, createAmbience } from '@src/world/ambience';

declare global {
  interface Window {
    __ready?: boolean;
    __view?: (x: number, y: number, z: number, a: number, b: number, c: number, f?: number) => void;
    __step?: (seconds: number) => void;
  }
}

type FrameCallback = (time: number, dt: number) => void;

export interface Stage {
  scene: Scene;
  camera: PerspectiveCamera;
  renderer: WebGLRenderer;
  ambience: Ambience;
  sun: DirectionalLight;
  onFrame(callback: FrameCallback): void;
  start(): void;
}

function skyDome(ambience: Ambience): Mesh {
  const material = new ShaderMaterial({
    side: BackSide,
    depthWrite: false,
    fog: false,
    uniforms: {
      sun: { value: ambience.sunDirection },
      sunColor: { value: ambience.sunColor },
      zenith: { value: ambience.skyZenith },
      horizon: { value: ambience.skyHorizon },
      glow: { value: ambience.skyGlow },
    },
    vertexShader: `varying vec3 vDir;
      void main() {
        vDir = position;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: `varying vec3 vDir;
      uniform vec3 sun, sunColor, zenith, horizon, glow;
      void main() {
        vec3 d = normalize(vDir);
        float up = max(d.y, 0.0);
        float s = max(dot(d, sun), 0.0);
        vec3 c = mix(horizon, zenith, pow(up, 0.45));
        c += glow * (0.55 * pow(s, 8.0) + 0.6 * pow(s, 90.0));
        c += sunColor * 9.0 * smoothstep(0.99955, 0.9998, s);
        gl_FragColor = vec4(c, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const dome = new Mesh(new SphereGeometry(4500, 48, 32), material);
  dome.frustumCulled = false;
  dome.renderOrder = -1;
  return dome;
}

export function createStage(): Stage {
  const params = new URLSearchParams(location.search);
  const vector = (key: string, fallback: string) =>
    new Vector3(...(params.get(key) ?? fallback).split(',').map(Number));
  const ambience = createAmbience(
    AMBIENCE_IDS.find((id) => id === params.get('ambience')) ?? 'zenith',
  );

  const renderer = new WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(window.devicePixelRatio);
  renderer.toneMapping = ACESFilmicToneMapping;
  renderer.toneMappingExposure = ambience.exposure;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = PCFShadowMap;
  document.body.style.margin = '0';
  document.body.style.overflow = 'hidden';
  document.body.append(renderer.domElement);

  const scene = new Scene();
  scene.fog = new FogExp2(ambience.haze.clone(), ambience.hazeDensity);
  const dome = skyDome(ambience);
  const environment = new Scene();
  environment.add(dome.clone());
  scene.environment = new PMREMGenerator(renderer).fromScene(environment, 0, 0.1, 9000).texture;
  scene.environmentIntensity = 0.55;
  scene.add(dome);

  const camera = new PerspectiveCamera(Number(params.get('fov') ?? 50), 1, 0.05, 9000);
  camera.position.copy(vector('cam', '-4,2,-4'));
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.target.copy(vector('look', '0,0.9,0'));
  controls.update();

  scene.add(new HemisphereLight(ambience.ambientSky, ambience.ambientGround, 1.2));
  const sun = new DirectionalLight(ambience.sunColor, 1);
  sun.position.copy(ambience.sunDirection).multiplyScalar(20);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -4, right: 4, top: 4, bottom: -4, near: 1, far: 60 });
  sun.shadow.normalBias = 0.02;
  scene.add(sun, sun.target);

  if (params.get('sea') !== '0') {
    const sea = new Mesh(
      new PlaneGeometry(12000, 12000).rotateX(-Math.PI / 2),
      new MeshStandardMaterial({
        color: new Color().copy(ambience.waterMid),
        roughness: 0.25,
        metalness: 0,
      }),
    );
    sea.receiveShadow = true;
    scene.add(sea);
  }

  const callbacks: FrameCallback[] = [];
  let time = 0;
  const tick = (dt: number) => {
    time += dt;
    for (const callback of callbacks) callback(time, dt);
  };
  const render = () => renderer.render(scene, camera);
  const resize = () => {
    renderer.setSize(innerWidth, innerHeight);
    camera.aspect = innerWidth / innerHeight;
    camera.updateProjectionMatrix();
  };
  addEventListener('resize', resize);
  resize();

  const still = params.get('still') === '1';
  window.__view = (x, y, z, a, b, c, fov) => {
    camera.position.set(x, y, z);
    controls.target.set(a, b, c);
    if (fov) camera.fov = fov;
    camera.updateProjectionMatrix();
    controls.update();
    render();
  };
  window.__step = (seconds) => {
    for (let t = 0; t < seconds; t += 1 / 60) tick(1 / 60);
    render();
  };

  return {
    scene,
    camera,
    renderer,
    ambience,
    sun,
    onFrame: (callback) => callbacks.push(callback),
    start() {
      let last = performance.now();
      tick(0);
      render();
      renderer.setAnimationLoop((now: number) => {
        if (!still) tick(Math.min(0.05, (now - last) / 1000));
        last = now;
        controls.update();
        render();
      });
      window.__ready = true;
    },
  };
}
