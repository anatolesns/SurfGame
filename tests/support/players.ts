import { createAutopilot } from '@src/ride/autopilot';
import { type RideInput } from '@src/ride/state';
import { createSession, type Session } from '@src/game/session';
import { createCrestMap } from '@src/wave/crest';
import { buildProfileTable } from '@src/wave/profile';

const profile = buildProfileTable();

// Decides what to press from what happens on the wave.
export type Player = (session: Session, dt: number) => Partial<RideInput>;

export function openSession(seed: number, challenge = 1, standing = true): Session {
  return createSession({ profile, crest: createCrestMap(profile), seed, challenge, standing });
}

export function autopilotPlayer(): Player {
  const pilot = createAutopilot();
  return ({ state, director }, dt) => pilot.drive(state, director, dt);
}

// Swings left and right at a fixed pace, whatever the wave does.
export function swingingPlayer(halfPeriod: number): Player {
  return ({ seconds }) => ({ steer: Math.floor(seconds / halfPeriod) % 2 === 0 ? 1 : -1 });
}

// Plays until the fall or the time limit, and calls `watch` after each step.
export function playSession(
  session: Session,
  player: Player,
  limit: number,
  watch?: (events: ReturnType<Session['step']>, time: number) => void,
  dt = 1 / 60,
): void {
  for (let time = 0; time < limit && session.phase !== 'fallen'; time += dt) {
    const pressed = session.phase === 'riding' ? player(session, dt) : {};
    const input = { steer: 0, tuck: 0, stall: 0, pop: false, ...pressed };
    const events = session.step(input, dt);
    watch?.(events, time);
  }
}

interface Human {
  // Seconds between seeing and pressing.
  reaction: number;
  // Speeds up when the foam comes close.
  runs: boolean;
}

// Goes up and down the face with full key presses, always a little late.
export function humanPlayer({ reaction, runs }: Human): Player {
  const seen: { skin: number; heading: number; phase: number }[] = [];
  let climbing = false;
  return ({ state }, dt) => {
    seen.push({ skin: state.skin, heading: state.heading, phase: state.surface.phase });
    const { skin, heading, phase } = seen[Math.max(0, seen.length - 1 - Math.round(reaction / dt))];
    if (state.mode === 'airborne') return {};
    if (skin < 5) climbing = true;
    if (skin > 8.5) climbing = false;
    const wanted = climbing ? 0.8 : -0.7;
    const gap = wanted - heading;
    return {
      steer: Math.abs(gap) < 0.25 ? 0 : Math.sign(gap),
      tuck: runs && phase > 4 ? 1 : 0,
    };
  };
}
