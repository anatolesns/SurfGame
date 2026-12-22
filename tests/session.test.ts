import { Group } from 'three';
import { describe, expect, it } from 'vitest';
import { createCoach } from '@src/game/coach';
import { type Session, type SessionEvent } from '@src/game/session';
import { createSurferMotion, grabFor } from '@src/game/surferMotion';
import { type RideInput } from '@src/ride/state';
import { autopilotPlayer, openSession, playSession } from './support/players';

const IDLE: RideInput = { steer: 0, tuck: 0, stall: 0, pop: false };
const STEP = 1 / 60;

// Lies on the board, then presses once after `seconds`.
function standAfter(seconds: number): SessionEvent[] {
  const session = openSession(1, 1, false);
  const seen: SessionEvent[] = [];
  for (let i = 0; i < 4 / STEP && session.phase === 'paddling'; i++) {
    const pop = Math.abs(i * STEP - seconds) < STEP / 2;
    seen.push(...session.step({ ...IDLE, pop }, STEP));
  }
  expect(session.phase).toBe('riding');
  return seen;
}

describe('session', () => {
  it('rewards standing up at the right time', () => {
    expect(standAfter(2.5)).toEqual([{ type: 'stand', quality: 'perfect' }]);
    expect(standAfter(1.9)).toEqual([{ type: 'stand', quality: 'good' }]);
  });

  it('ignores the key pressed too early, and stands up by itself in the end', () => {
    expect(standAfter(0.8)).toEqual([{ type: 'stand', quality: 'late' }]);
  });

  it('announces each barrel once', () => {
    let entries = 0;
    let barrels = 0;
    const session = openSession(2);
    let inside = false;
    playSession(session, autopilotPlayer(), 45, (events) => {
      entries += events.filter(({ type }) => type === 'tubeEnter').length;
      if (session.judge.tubeSeconds > 0 && !inside) barrels++;
      inside = session.judge.tubeSeconds > 0;
    });
    expect(barrels).toBeGreaterThan(0);
    expect(entries).toBe(barrels);
  });

  it('puts the surfer back on the wave after a fall, points included', () => {
    const session = openSession(1);
    for (let i = 0; i < 60 / STEP && session.phase !== 'fallen'; i++) {
      session.step({ ...IDLE, stall: 1 }, STEP);
    }
    expect(session.phase).toBe('fallen');
    expect(session.judge.multiplier).toBe(1);
    const { points } = session.judge.tally;
    session.rescue();
    for (let i = 0; i < 5 / STEP; i++) session.step(IDLE, STEP);
    expect(session.phase).toBe('riding');
    expect(session.judge.tally.points).toBeGreaterThanOrEqual(points);
  });
});

describe('surfer motion', () => {
  it('keeps every joint of the pose within reach during a whole ride', () => {
    const session = openSession(5);
    const motion = createSurferMotion();
    const group = new Group();
    const player = autopilotPlayer();
    const grabs = new Set<string>();
    const worst = { stroke: Infinity, joint: 0, skew: 0, gap: 0 };
    playSession(session, player, 45, () => {
      motion.apply(group, session, { ...IDLE, ...player(session, STEP) }, STEP);
      const { grab, stroke, ...joints } = motion.pose;
      grabs.add(grab);
      worst.stroke = Math.min(worst.stroke, stroke);
      worst.joint = Math.max(worst.joint, ...Object.values(joints).map(Math.abs));
      worst.skew = Math.max(worst.skew, Math.abs(group.quaternion.length() - 1));
      worst.gap = Math.max(worst.gap, group.position.distanceTo(session.state.position));
    });
    expect(['indy', 'mute', 'method', 'melon']).toEqual(expect.arrayContaining([...grabs]));
    expect(worst.stroke).toBeGreaterThan(0);
    expect(worst.joint).toBeLessThanOrEqual(1.25);
    expect(worst.skew).toBeLessThan(1e-5);
    expect(worst.gap).toBeLessThan(0.05);
  });

  it('chooses the rail to grab from the keys', () => {
    expect(grabFor(IDLE)).toBe('indy');
    expect(grabFor({ ...IDLE, steer: -1 })).toBe('mute');
    expect(grabFor({ ...IDLE, tuck: 1 })).toBe('method');
    expect(grabFor({ ...IDLE, stall: 1 })).toBe('melon');
  });
});

describe('coach', () => {
  function listen(session: Session, isTouch: boolean, input = IDLE, known = new Set<string>()) {
    const learned: string[] = [];
    const coach = createCoach(known, isTouch, (ids) => learned.splice(0, Infinity, ...ids));
    const heard = new Set<string>();
    for (let i = 0; i < 8 / STEP && session.phase !== 'fallen'; i++) {
      session.step(input, STEP);
      const advice = coach.advise(session, input, STEP);
      if (advice) heard.add(advice);
    }
    return { heard: [...heard], learned };
  }

  it('starts with the direction keys, or with the thumbs on a phone', () => {
    expect(listen(openSession(1, 0.2), false).heard[0]).toContain('<kbd>←</kbd>');
    const [first] = listen(openSession(1, 0.2), true).heard;
    expect(first).toContain('Pouce gauche');
    expect(first).not.toContain('<kbd>');
  });

  it('stops repeating what the player has practiced', () => {
    const { learned } = listen(openSession(1, 0.2), false, { ...IDLE, steer: 0.35 });
    expect(learned).toContain('diriger');
  });

  it('has nothing to say to someone who knows', () => {
    const all = ['tourner', 'filer', 'sortir', 'diriger', 'vitesse', 'tube', 'decoller'];
    expect(listen(openSession(1, 0.2), false, IDLE, new Set(all)).heard).toEqual([]);
  });

  it('stays quiet while the surfer is still lying down', () => {
    const session = openSession(1, 1, false);
    const coach = createCoach(new Set(), false, () => undefined);
    session.step(IDLE, STEP);
    expect(coach.advise(session, IDLE, 5)).toBeUndefined();
  });
});
