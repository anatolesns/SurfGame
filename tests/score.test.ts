import { describe, expect, it } from 'vitest';
import { createRideState, type RideEvent, type RideState } from '@src/ride/state';
import { createJudge } from '@src/score/judge';
import { moveFromAir, moveFromTurn, tubeRate } from '@src/score/moves';
import { noteFor, verdictFor } from '@src/score/note';
import { createTurnDetector, type Turn } from '@src/score/turns';

const STEP = 1 / 60;

type Landing = Extract<RideEvent, { type: 'land' }>;

const landing: Landing = {
  type: 'land',
  quality: 'clean',
  halfTurns: 0,
  seconds: 1,
  height: 1.2,
  grabSeconds: 0,
};
const slash: Turn = { side: 'top', swing: 1.8, sharpness: 2.8, skin: 9, phase: 2.6, speed: 13 };

function riding(changes: Partial<RideState> = {}): RideState {
  return Object.assign(createRideState(8, 6, 12), changes);
}

describe('turns', () => {
  it('reports a turn once, when it ends, with its swing', () => {
    const detector = createTurnDetector();
    const state = riding({ turnRate: -2 });
    for (let i = 0; i < 60; i++) expect(detector.watch(state, STEP)).toBeUndefined();
    state.turnRate = 0;
    const turn = detector.watch(state, STEP);
    expect(turn).toMatchObject({ side: 'top', sharpness: 2 });
    expect(turn?.swing).toBeCloseTo(2, 1);
    expect(detector.watch(state, STEP)).toBeUndefined();
  });

  it('forgets a turn interrupted by a flight', () => {
    const detector = createTurnDetector();
    const state = riding({ turnRate: -2 });
    detector.watch(state, STEP);
    state.mode = 'airborne';
    detector.watch(state, STEP);
    Object.assign(state, { mode: 'surfing', turnRate: 0 });
    expect(detector.watch(state, STEP)).toBeUndefined();
  });
});

describe('moves', () => {
  it('pays the turns at the top of the wave, not the ones at the bottom', () => {
    expect(moveFromTurn({ ...slash, side: 'bottom' })).toBeUndefined();
    expect(moveFromTurn({ ...slash, skin: 5 })).toBeUndefined();
    expect(moveFromTurn(slash)?.points).toBeGreaterThan(200);
  });

  it('pays more next to the curl', () => {
    const near = moveFromTurn({ ...slash, phase: 3.4 })?.points ?? 0;
    const far = moveFromTurn({ ...slash, phase: 1.4 })?.points ?? 0;
    expect(near).toBeGreaterThan(far);
  });

  it('names the turns after their place on the wave', () => {
    expect(moveFromTurn({ ...slash, skin: 10.8, phase: 3 })?.name).toBe('Roller');
    expect(moveFromTurn({ ...slash, swing: 2.4, phase: 1.5 })?.name).toBe('Cutback');
    expect(moveFromTurn({ ...slash, swing: 1 })?.name).toBe('Snap');
  });

  it('names and pays the flights after the spin, the grab and the landing', () => {
    const plain = moveFromAir(landing, 'indy');
    const grabbed = moveFromAir({ ...landing, halfTurns: 2, grabSeconds: 0.5 }, 'indy');
    expect(plain.name).toBe('Air');
    expect(grabbed.name).toBe('Air 360 indy');
    expect(grabbed.points).toBeGreaterThan(plain.points * 2);
    expect(moveFromAir({ ...landing, quality: 'sketchy' }, 'indy').points).toBeLessThan(
      plain.points,
    );
  });

  it('pays a deep barrel more and more', () => {
    expect(tubeRate(3, 6)).toBeGreaterThan(tubeRate(1, 6));
    expect(tubeRate(1, 7)).toBeGreaterThan(tubeRate(1, 5));
  });
});

describe('judge', () => {
  const flight: readonly RideEvent[] = [landing];

  it('multiplies the moves that follow each other, up to eight times', () => {
    const judge = createJudge();
    for (let i = 1; i <= 10; i++) {
      judge.award({ kind: 'turn', name: `Figure ${i}`, points: 100, strength: 0.5 });
      expect(judge.multiplier).toBe(Math.min(8, i));
    }
    expect(judge.tally.bestCombo).toBe(8);
  });

  it('pays less for the same move again and again', () => {
    const judge = createJudge();
    const snap = { kind: 'turn', name: 'Snap', points: 200, strength: 0.4 } as const;
    const [first, second] = [judge.award(snap), judge.award(snap)];
    expect(first.total).toBe(200);
    expect(second.total).toBeLessThan(400);
  });

  it('ends the combo after a while on the water, not in the air', () => {
    const judge = createJudge();
    judge.award({ kind: 'turn', name: 'Snap', points: 200, strength: 0.4 });
    const flying = riding({ mode: 'airborne' });
    for (let i = 0; i < 300; i++) judge.watch(flying, [], 'indy', 9, STEP);
    expect(judge.comboLeft).toBe(1);
    for (let i = 0; i < 300; i++) judge.watch(riding(), [], 'indy', 9, STEP);
    expect(judge.comboLeft).toBe(0);
    expect(judge.multiplier).toBe(1);
  });

  it('pays the barrel to whoever comes out of it', () => {
    const [out, swallowed] = [createJudge(), createJudge()];
    const covered = riding({ tube: 1 });
    for (const judge of [out, swallowed]) {
      for (let i = 0; i < 150; i++) judge.watch(covered, [], 'indy', 9, STEP);
      expect(judge.tubeSeconds).toBeCloseTo(2.5, 1);
    }
    expect(out.watch(riding(), [], 'indy', 9, STEP)).toMatchObject([{ kind: 'tube' }]);
    expect(swallowed.watch(riding({ mode: 'fallen' }), [], 'indy', 9, STEP)).toEqual([]);
    expect(out.tally.points).toBeGreaterThan(swallowed.tally.points + 500);
    expect(swallowed.tally.longestTube).toBeCloseTo(2.5, 1);
  });

  it('keeps the best move and counts the flights', () => {
    const judge = createJudge();
    judge.watch(riding(), flight, 'indy', 9, STEP);
    judge.award({ kind: 'turn', name: 'Snap', points: 10, strength: 0 });
    expect(judge.tally.airs).toBe(1);
    expect(judge.tally.bestMove?.name).toBe('Air');
  });
});

describe('note', () => {
  it('climbs with the points and never passes ten', () => {
    const notes = [0, 2000, 10000, 30000, 80000, 400000, 1e9].map(noteFor);
    expect(notes[0]).toBe(0);
    expect(notes.at(-1)).toBe(10);
    expect(notes).toEqual([...notes].sort((a, b) => a - b));
  });

  it('has a word for every wave', () => {
    expect(verdictFor(0)).toBe('La mer a gagné');
    expect(verdictFor(10)).toBe('La vague parfaite');
    for (let note = 0; note <= 10; note += 0.25) expect(verdictFor(note)).not.toBe('');
  });
});
