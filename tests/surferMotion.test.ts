import { Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { damp } from '@src/core/math';
import { deckHeight, halfWidth, railPoint } from '@src/surfer/board/boardShape';
import { maeva } from '@src/surfer/look/maeva';
import { teiki } from '@src/surfer/look/teiki';
import { Choreographer } from '@src/surfer/motion/choreographer';
import { plantFeet } from '@src/surfer/motion/feet';
import { solveTwoBone, type TwoBone } from '@src/surfer/motion/ik';
import { FULL_ROLL } from '@src/surfer/motion/riding';
import { BodySolver } from '@src/surfer/motion/solver';
import { Spring } from '@src/surfer/motion/spring';
import { BONE, RIGHT } from '@src/surfer/skeleton';
import type { SurferPose } from '@src/surfer/types';

const STEP = 1 / 60;
const UP = new Vector3(0, 1, 0);
const ALONG = new Vector3(1, 0, 0);
const TRIM: SurferPose = {
  prone: 0,
  stroke: 0,
  lean: 0,
  crouch: 0.24,
  twist: 0,
  tail: 0,
  tube: 0,
  air: 0,
  grab: 'indy',
  grabAmount: 0,
  fall: 0,
  claim: 0,
  wind: 0.5,
};
// The postures the game asks for.
const RIDDEN: { name: string; change: Partial<SurferPose> }[] = [
  { name: 'trim', change: {} },
  { name: 'pump', change: { crouch: 0.62, tail: -0.6 } },
  { name: 'bottom turn', change: { lean: 1, twist: 1, crouch: 0.72 } },
  { name: 'top turn', change: { lean: -1, twist: -1, crouch: 0.72, tail: 0.9 } },
  { name: 'stall', change: { tail: 1 } },
  { name: 'tube', change: { tube: 1, crouch: 0.85 } },
  { name: 'landing', change: { crouch: 1 } },
  { name: 'claim', change: { claim: 1 } },
  { name: 'air', change: { air: 1, twist: 1 } },
  { name: 'indy', change: { air: 1, grab: 'indy', grabAmount: 1 } },
  { name: 'mute', change: { air: 1, grab: 'mute', grabAmount: 1, twist: -1 } },
  { name: 'melon', change: { air: 1, grab: 'melon', grabAmount: 1 } },
  { name: 'method', change: { air: 1, grab: 'method', grabAmount: 1 } },
];

describe('two-bone limb', () => {
  const limb: TwoBone = { upper: new Vector3(), lower: new Vector3(), missing: 0 };
  const root = new Vector3(0.1, 0.9, 0);
  const solve = (target: Vector3, pole = new Vector3(0, 0, 1)) => {
    solveTwoBone(root, target, 0.44, 0.41, pole, limb);
    return root.clone().addScaledVector(limb.upper, 0.44).addScaledVector(limb.lower, 0.41);
  };

  it('lands exactly on a target within reach, bent toward the pole', () => {
    for (const target of [new Vector3(0.3, 0.2, 0), new Vector3(-0.4, 0.5, 0.2)]) {
      expect(solve(target).distanceTo(target)).toBeLessThan(1e-6);
      expect(limb.missing).toBe(0);
      expect(limb.upper.z).toBeGreaterThan(limb.lower.z);
    }
  });

  it('stretches toward a target too far and tells what is missing', () => {
    const target = new Vector3(0.1, -0.3, 0);
    expect(solve(target).distanceTo(target)).toBeCloseTo(limb.missing, 5);
    expect(limb.missing).toBeCloseTo(0.35, 2);
  });

  it('survives a pole in line with the limb', () => {
    const target = new Vector3(0.1, 0.3, 0);
    expect(solve(target, new Vector3(0, -1, 0)).distanceTo(target)).toBeLessThan(1e-6);
  });
});

describe('spring', () => {
  it('gives the same motion at any frame rate', () => {
    const smooth = new Spring(1, 12, 0.5);
    const slow = new Spring(1, 12, 0.5);
    for (let i = 0; i < 20; i++) smooth.update(0, 0.01);
    slow.update(0, 0.2);
    expect(slow.value).toBeCloseTo(smooth.value, 6);
    expect(slow.velocity).toBeCloseTo(smooth.velocity, 6);
  });

  it('overshoots, then settles on its target', () => {
    const spring = new Spring(0, 12, 0.5);
    const values = Array.from({ length: 120 }, () => spring.update(1, STEP));
    expect(Math.max(...values)).toBeGreaterThan(1.05);
    expect(values[119]).toBeCloseTo(1, 3);
  });
});

describe.each([
  { look: 'teiki', design: teiki },
  { look: 'maeva', design: maeva },
])('body of $look', ({ design: { proportions, physique } }) => {
  const feet = plantFeet(proportions.ankle);
  const create = () => {
    const choreographer = new Choreographer(proportions, physique.hand);
    const solver = new BodySolver(proportions, physique.hand);
    const pose = { ...TRIM };
    return { pose, step: (dt = STEP) => solver.solve(choreographer.update(pose, dt)) };
  };
  const hold = (change: Partial<SurferPose>, seconds = 1.5) => {
    const body = create();
    Object.assign(body.pose, change);
    for (let t = 0; t < seconds; t += STEP) body.step();
    return { ...body, bones: body.step() };
  };

  it.each(RIDDEN)('keeps both feet planted: $name', ({ change }) => {
    const { pose, step } = create();
    for (const next of [change, TRIM]) {
      Object.assign(pose, next);
      for (let i = 0; i < 40; i++) {
        const bones = step();
        feet.forEach(({ ankle, foot }, side) => {
          const { position, rotation } = bones[BONE.foot + side * RIGHT];
          expect(position.distanceTo(ankle)).toBeLessThan(0.002);
          expect(rotation.angleTo(foot)).toBeLessThan(0.01);
        });
      }
    }
  });

  it.each([
    { grab: 'indy', hand: RIGHT, side: 1 },
    { grab: 'mute', hand: 0, side: 1 },
    { grab: 'melon', hand: 0, side: -1 },
    { grab: 'method', hand: 0, side: -1 },
  ] as const)('holds the rail: $grab', ({ grab, hand, side }) => {
    const { bones } = hold({ air: 1, grab, grabAmount: 1 });
    const fingers = bones[BONE.fingers + hand].position;
    expect(fingers.distanceTo(railPoint(fingers.x, side))).toBeLessThan(0.05);
  });

  it.each([1, -1])('keeps the head close to the vertical in a turn: lean %d', (lean) => {
    const { bones } = hold({ lean, twist: lean, crouch: 0.72 });
    const up = UP.clone().applyQuaternion(bones[BONE.head].rotation);
    expect(up.applyAxisAngle(ALONG, lean * FULL_ROLL).angleTo(UP)).toBeLessThan(0.55 * FULL_ROLL);
  });

  it.each([
    { lean: 1, hand: RIGHT },
    { lean: -1, hand: 0 },
  ])('brushes the water with the inside hand: lean $lean', ({ lean, hand }) => {
    const { bones } = hold({ lean, twist: lean, crouch: 0.72 });
    const { position, rotation } = bones[BONE.fingertips + hand];
    const tip = new Vector3(0, -0.05, 0).applyQuaternion(rotation).add(position);
    expect(Math.abs(tip.applyAxisAngle(ALONG, lean * FULL_ROLL).y)).toBeLessThan(0.1);
  });

  it('never stands still, never loses its balance', () => {
    const { step } = hold({});
    const places = Array.from({ length: 240 }, () => step()[BONE.head].position.clone());
    const drift = Math.max(...places.map((place) => place.distanceTo(places[0])));
    expect(drift).toBeGreaterThan(0.005);
    expect(drift).toBeLessThan(0.15);
  });

  it('paddles with the hips and the knees on the deck', () => {
    const { pose, step } = hold({ prone: 1 });
    for (let i = 0; i < 90; i++) {
      pose.stroke = (i / 60) % 1;
      const bones = step();
      for (const bone of [BONE.pelvis, BONE.shin, BONE.shin + RIGHT]) {
        const { x, y, z } = bones[bone].position;
        expect(y - deckHeight(x, z)).toBeGreaterThan(0.03);
        expect(y - deckHeight(x, z)).toBeLessThan(0.14);
      }
    }
  });

  it.each([0, 0.25, 0.75])('stands up without a jump, from stroke %d', (stroke) => {
    const { pose, step } = hold({ prone: 1, stroke });
    const before = step().map(({ position }) => position.clone());
    const knees = [BONE.shin, BONE.shin + RIGHT];
    const hands = [BONE.hand, BONE.hand + RIGHT];
    for (let i = 0; i < 400; i++) {
      pose.prone = damp(pose.prone, 0, 9, STEP / 8);
      step(STEP / 8).forEach(({ position }, bone) => {
        // Legs swing under the body in a tenth of a second: fast, but never at once.
        expect(position.distanceTo(before[bone])).toBeLessThan(0.1);
        before[bone].copy(position);
      });
      // Hands come out of the water first, then nothing goes through the board.
      for (const bone of pose.prone < 0.6 ? [...knees, ...hands] : knees) {
        const { x, y, z } = before[bone];
        if (Math.abs(x) < 0.9 && Math.abs(z) < halfWidth(x)) {
          expect(y).toBeGreaterThan(deckHeight(x, z));
        }
      }
    }
  });

  it('stays in one piece while falling', () => {
    for (const { position, rotation } of hold({ fall: 1, crouch: 0.4 }, 0.8).bones) {
      expect(position.length()).toBeLessThan(2.2);
      expect(rotation.length()).toBeCloseTo(1, 4);
    }
  });
});
