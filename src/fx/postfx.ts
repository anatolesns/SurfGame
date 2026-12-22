import {
  Color,
  HalfFloatType,
  LinearFilter,
  type PerspectiveCamera,
  RGBAFormat,
  type Scene,
  Vector2,
  type WebGLRenderer,
  WebGLRenderTarget,
} from 'three';
import { createFullscreenPass } from '@src/core/fullscreen';
import { compositeFragment, downsampleFragment, upsampleFragment } from '@src/fx/postfxShaders';

const BLOOM_LEVELS = 6;

export interface PostFx {
  // Look controls, read at every render.
  readonly look: {
    exposure: number;
    bloom: number;
    vignette: number;
    // Radial blur that comes with speed and barrels.
    rush: number;
    // Water drops running on the lens, and the spot of the picture they keep clear, in [0, 1].
    drops: number;
    readonly focus: Vector2;
    // How much of the lens is under water, and the colors found there.
    underwater: number;
    deep: Color;
    shallow: Color;
    // Fade to black.
    fade: number;
    time: number;
  };
  setSize(width: number, height: number): void;
  // Draws to the screen, or to `output` when given.
  render(scene: Scene, camera: PerspectiveCamera, output?: WebGLRenderTarget): void;
}

function colorTarget(samples = 0): WebGLRenderTarget {
  return new WebGLRenderTarget(4, 4, {
    type: HalfFloatType,
    format: RGBAFormat,
    minFilter: LinearFilter,
    magFilter: LinearFilter,
    depthBuffer: samples > 0,
    samples,
  });
}

export function createPostFx(renderer: WebGLRenderer, samples = 4): PostFx {
  const color = colorTarget(samples);
  const chain = Array.from({ length: BLOOM_LEVELS }, () => colorTarget());

  const down = createFullscreenPass(downsampleFragment, {
    uSource: { value: null },
    uTexel: { value: new Vector2() },
    uFirst: { value: 0 },
  });
  const up = createFullscreenPass(upsampleFragment, {
    uSource: { value: null },
    uTexel: { value: new Vector2() },
    uStrength: { value: 1 },
  });
  up.additive();
  const composite = createFullscreenPass(compositeFragment, {
    uColor: { value: color.texture },
    uBloom: { value: chain[0].texture },
    uAspect: { value: 1 },
    uExposure: { value: 1 },
    uBloomStrength: { value: 0 },
    uVignette: { value: 0 },
    uRush: { value: 0 },
    uDrops: { value: 0 },
    uFocus: { value: new Vector2(0.5, 0.5) },
    uUnderwater: { value: 0 },
    uDeep: { value: new Color() },
    uShallow: { value: new Color() },
    uFade: { value: 0 },
    uTime: { value: 0 },
  });

  const look = {
    exposure: 1,
    bloom: 0.5,
    vignette: 0.22,
    rush: 0,
    drops: 0,
    focus: composite.uniforms.uFocus.value,
    underwater: 0,
    deep: composite.uniforms.uDeep.value,
    shallow: composite.uniforms.uShallow.value,
    fade: 0,
    time: 0,
  };

  return {
    look,
    setSize(width, height) {
      color.setSize(width, height);
      let w = width;
      let h = height;
      for (const level of chain) {
        w = Math.max(2, Math.ceil(w / 2));
        h = Math.max(2, Math.ceil(h / 2));
        level.setSize(w, h);
      }
      composite.uniforms.uAspect.value = width / height;
    },
    render(scene, camera, output) {
      const autoClear = renderer.autoClear;
      renderer.setRenderTarget(color);
      renderer.clear();
      renderer.render(scene, camera);

      renderer.autoClear = false;
      let source = color;
      for (const [i, level] of chain.entries()) {
        down.uniforms.uSource.value = source.texture;
        down.uniforms.uTexel.value.set(1 / source.width, 1 / source.height);
        down.uniforms.uFirst.value = i === 0 ? 1 : 0;
        down.render(renderer, level);
        source = level;
      }
      for (let i = BLOOM_LEVELS - 1; i > 0; i--) {
        up.uniforms.uSource.value = chain[i].texture;
        up.uniforms.uTexel.value.set(1 / chain[i].width, 1 / chain[i].height);
        up.uniforms.uStrength.value = 0.85;
        up.render(renderer, chain[i - 1]);
      }

      const { uniforms } = composite;
      uniforms.uExposure.value = look.exposure;
      uniforms.uBloomStrength.value = look.bloom;
      uniforms.uVignette.value = look.vignette;
      uniforms.uRush.value = look.rush;
      uniforms.uDrops.value = look.drops;
      uniforms.uUnderwater.value = look.underwater;
      uniforms.uFade.value = look.fade;
      uniforms.uTime.value = look.time;
      composite.render(renderer, output ?? null);
      renderer.setRenderTarget(null);
      renderer.autoClear = autoClear;
    },
  };
}
