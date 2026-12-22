import { smoothstep } from '@src/core/math';
import { type World } from '@src/game/world';
import { AMBIENCE_IDS, type AmbienceId } from '@src/world/ambience';

const STAY_SECONDS = 42;

export interface Daylight {
  // The ambience on screen, or the one being reached.
  readonly current: AmbienceId;
  // Ambiences seen since the last `flow(true)`.
  readonly seen: readonly AmbienceId[];
  // Fades to an ambience, as soon as its sky is ready.
  go(id: AmbienceId, seconds: number): void;
  // Lets the day go by on its own, or holds it.
  flow(running: boolean): void;
  update(dt: number): void;
}

export function createDaylight(world: World, first: AmbienceId): Daylight {
  let from = first;
  let to = first;
  let mix = 1;
  let fadeSeconds = 1;
  let running = false;
  let stayed = 0;
  let seen: AmbienceId[] = [first];
  world.setAmbience(first, first, 0);

  const next = (id: AmbienceId) =>
    AMBIENCE_IDS[(AMBIENCE_IDS.indexOf(id) + 1) % AMBIENCE_IDS.length];

  function go(id: AmbienceId, seconds: number): void {
    if (id === to) return;
    // Interrupted halfway: restart from the closest sky.
    from = mix > 0.5 ? to : from;
    to = id;
    mix = from === to ? 1 : 0;
    fadeSeconds = seconds;
    world.sky.request(id);
  }

  return {
    get current() {
      return to;
    },
    get seen() {
      return seen;
    },
    go,
    flow(on) {
      running = on;
      stayed = 0;
      seen = [to];
    },
    update(dt) {
      // One tile per frame: the next sky is painted without a hitch.
      world.sky.work(1);
      if (mix < 1) {
        if (!world.sky.isReady(to)) return;
        mix = Math.min(1, mix + dt / fadeSeconds);
        world.setAmbience(from, to, smoothstep(0, 1, mix));
        if (mix === 1 && !seen.includes(to)) seen = [...seen, to];
        return;
      }
      if (!running) return;
      stayed += dt;
      if (stayed > STAY_SECONDS * 0.5) world.sky.request(next(to));
      if (stayed > STAY_SECONDS) {
        stayed = 0;
        go(next(to), 13);
      }
    },
  };
}
