import { PerspectiveCamera, UnsignedByteType, WebGLRenderTarget } from 'three';
import { createFraming } from '@src/game/camera/framing';
import { applyFraming } from '@src/game/camera/rig';
import { type Shot } from '@src/game/camera/shots';
import { type World } from '@src/game/world';
import { type RideState } from '@src/ride/state';
import { type WaveSurface } from '@src/wave/surface';

export interface Photographer {
  // Best picture of the ride, if any.
  readonly print: HTMLCanvasElement | undefined;
  // Shoots when this moment beats the best one so far. Returns whether it did.
  shoot(interest: number, shot: Shot, state: RideState, wave: WaveSurface): boolean;
  // Starts a new roll.
  reset(): void;
}

const WIDTH = 1200;
const HEIGHT = 900;

export function createPhotographer(world: World): Photographer {
  const camera = new PerspectiveCamera(34, WIDTH / HEIGHT, 0.18, 9000);
  const target = new WebGLRenderTarget(WIDTH, HEIGHT, {
    type: UnsignedByteType,
    depthBuffer: false,
  });
  const framing = createFraming();
  let best = 0;
  let roll = 0;
  let print: HTMLCanvasElement | undefined;

  function develop(pixels: Uint8Array): void {
    const canvas = document.createElement('canvas');
    canvas.width = WIDTH;
    canvas.height = HEIGHT;
    const context = canvas.getContext('2d');
    if (!context) return;
    const image = context.createImageData(WIDTH, HEIGHT);
    const line = WIDTH * 4;
    for (let y = 0; y < HEIGHT; y++) {
      image.data.set(pixels.subarray((HEIGHT - 1 - y) * line, (HEIGHT - y) * line), y * line);
    }
    context.putImageData(image, 0, 0);
    print = canvas;
  }

  return {
    get print() {
      return print;
    },
    shoot(interest, shot, state, wave) {
      if (interest <= best) return false;
      best = interest;
      shot(state, wave, 0, framing);
      applyFraming(camera, framing);
      const { look } = world.post;
      const { rush, drops } = look;
      Object.assign(look, { rush: 0, drops: 0 });
      world.post.render(world.scene, camera, target);
      Object.assign(look, { rush, drops });
      const pixels = new Uint8Array(WIDTH * HEIGHT * 4);
      const taken = roll;
      world.renderer
        .readRenderTargetPixelsAsync(target, 0, 0, WIDTH, HEIGHT, pixels)
        .then(() => {
          if (taken === roll) develop(pixels);
        })
        .catch(() => undefined);
      return true;
    },
    reset() {
      best = 0;
      roll++;
      print = undefined;
    },
  };
}
