import { clamp } from '@src/core/math';
import { type PostFx } from '@src/fx/postfx';

export interface Lens {
  // How deep under the surface the picture is, in [0, 1].
  readonly underwater: number;
  // Splashes the lens.
  wet(amount: number): void;
  dive(under: boolean): void;
  // Fades to black, runs the action, and comes back.
  cut(action: () => void): void;
  // `dt` in real time: the lens does not care about slow motion.
  update(dt: number): void;
}

export function createLens(look: Pick<PostFx['look'], 'drops' | 'underwater' | 'fade'>): Lens {
  let drops = 0;
  let under = false;
  let underwater = 0;
  let pending: (() => void) | undefined;
  let fade = 1;

  return {
    get underwater() {
      return underwater;
    },
    wet(amount) {
      drops = Math.max(drops, amount);
    },
    dive(on) {
      under = on;
      if (!on) underwater = 0;
    },
    cut(action) {
      pending = action;
    },
    update(dt) {
      drops = Math.max(0, drops - dt * 0.42);
      underwater = clamp(underwater + (under ? dt : -dt) / 0.3, 0, 1);
      fade = Math.min(1, Math.max(0, fade + (pending ? dt : -dt * 0.6) / 0.26));
      if (pending && fade === 1) {
        const action = pending;
        pending = undefined;
        action();
      }
      look.drops = drops;
      look.underwater = underwater;
      look.fade = fade;
    },
  };
}
