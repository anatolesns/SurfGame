import { describe, expect, it } from 'vitest';
import { noteFor } from '@src/score/note';
import {
  autopilotPlayer,
  humanPlayer,
  openSession,
  type Player,
  playSession,
} from './support/players';

const LIMIT = 200;

// Middle of the results of a few waves.
function ride(player: () => Player): { seconds: number; note: number } {
  const rides = [1, 2, 3, 4, 5].map((seed) => {
    const session = openSession(seed);
    playSession(session, player(), LIMIT, undefined, 1 / 30);
    const { seconds, points } = session.judge.tally;
    return { seconds, note: noteFor(points) };
  });
  const middle = (values: number[]) => values.sort((a, b) => a - b)[2];
  return {
    seconds: middle(rides.map(({ seconds }) => seconds)),
    note: middle(rides.map(({ note }) => note)),
  };
}

describe('difficulty of a wave', { timeout: 30000 }, () => {
  it('gives a first wave long enough to enjoy it', () => {
    const { seconds } = ride(() => humanPlayer({ reaction: 0.4, runs: false }));
    expect(seconds).toBeGreaterThan(14);
    expect(seconds).toBeLessThan(60);
  });

  it('rewards quick reactions and attention', () => {
    const novice = ride(() => humanPlayer({ reaction: 0.4, runs: false }));
    const attentive = ride(() => humanPlayer({ reaction: 0.2, runs: true }));
    expect(attentive.seconds).toBeGreaterThan(novice.seconds * 1.4);
    expect(attentive.note).toBeGreaterThan(novice.note + 2);
  });

  it('lets an expert reach a great note, and always wins in the end', () => {
    const { seconds, note } = ride(autopilotPlayer);
    expect(note).toBeGreaterThan(8);
    expect(seconds).toBeGreaterThan(40);
    expect(seconds).toBeLessThan(LIMIT);
  });
});
