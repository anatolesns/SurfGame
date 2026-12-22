import { lerp, saturate, smoothstep } from '@src/core/math';
import { type RideEvent } from '@src/ride/state';
import { type Turn } from '@src/score/turns';
import { type Grab } from '@src/surfer/types';

export type MoveKind = 'takeoff' | 'turn' | 'tube' | 'air';

export interface Move {
  kind: MoveKind;
  name: string;
  points: number;
  // How impressive it looks, in [0, 1]: drives sounds, slow motion and photos.
  strength: number;
}

type Landing = Extract<RideEvent, { type: 'land' }>;

const SPINS = ['Air', 'Air reverse', 'Air 360', 'Air 540', 'Air 720'];

const round = (points: number) => Math.round(points / 10) * 10;

// Judges reward power, speed, and closeness to the breaking lip.
export function moveFromTurn(turn: Turn): Move | undefined {
  if (turn.side === 'bottom' || turn.swing < 0.8 || turn.skin < 6.8) return undefined;
  const critical = smoothstep(1.4, 3.4, turn.phase);
  const high = smoothstep(7, 11, turn.skin);
  const power = saturate((turn.speed - 6) / 9);
  const strength = saturate(0.4 * critical + 0.3 * high + 0.3 * power);
  const wide = smoothstep(0.8, 2.2, turn.swing);

  let name = 'Snap';
  let base = 260;
  if (turn.skin > 10.2 && turn.phase > 2.7) {
    name = 'Roller';
    base = 420;
  } else if (wide > 0.75) {
    name = turn.phase < 2.1 ? 'Cutback' : 'Carve';
    base = 380;
  }
  return {
    kind: 'turn',
    name,
    points: round(base * lerp(0.6, 1.5, strength) * lerp(0.85, 1.25, wide)),
    strength,
  };
}

export function moveFromAir(landing: Landing, grab: Grab): Move {
  const grabbed = landing.grabSeconds > 0.25;
  const spin = Math.min(landing.halfTurns, SPINS.length - 1);
  const points =
    (340 + 260 * landing.seconds + 170 * landing.height + 430 * Math.pow(spin, 1.25)) *
    (grabbed ? 1.3 : 1) *
    (landing.quality === 'clean' ? 1 : 0.6);
  return {
    kind: 'air',
    name: `${SPINS[spin]}${grabbed ? ` ${grab}` : ''}`,
    points: round(points),
    strength: saturate(0.35 + 0.18 * spin + 0.14 * landing.height + (grabbed ? 0.1 : 0)),
  };
}

// Points earned by each second in the barrel: deeper and longer is worth more.
export function tubeRate(seconds: number, phase: number): number {
  return (240 + 420 * smoothstep(5, 7, phase)) * (1 + Math.min(seconds, 8) * 0.22);
}

export function moveFromTube(seconds: number, points: number): Move {
  const name = seconds > 6 ? 'Tube de légende' : seconds > 3.5 ? 'Tube profond' : 'Tube';
  return { kind: 'tube', name, points: round(points), strength: saturate(0.4 + seconds * 0.1) };
}
