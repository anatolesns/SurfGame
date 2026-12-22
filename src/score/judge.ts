import { saturate, smoothstep } from '@src/core/math';
import { type RideEvent, type RideState } from '@src/ride/state';
import { type Move, moveFromAir, moveFromTube, moveFromTurn, tubeRate } from '@src/score/moves';
import { createTurnDetector } from '@src/score/turns';
import { type Grab } from '@src/surfer/types';

export interface ScoredMove extends Move {
  multiplier: number;
  // Points really added to the score.
  total: number;
}

export interface Tally {
  points: number;
  seconds: number;
  bestMove: ScoredMove | undefined;
  bestCombo: number;
  longestTube: number;
  tubeSeconds: number;
  airs: number;
  biggestSpin: number;
  turns: number;
  meters: number;
}

export interface Judge {
  readonly tally: Tally;
  // Current multiplier, 1 when no combo is running.
  readonly multiplier: number;
  // Time left to extend the combo, in [0, 1].
  readonly comboLeft: number;
  // Energy of the ride, in [0, 1].
  readonly flow: number;
  // Seconds and points of the barrel in progress, 0 outside.
  readonly tubeSeconds: number;
  readonly tubePoints: number;
  award(move: Move): ScoredMove;
  watch(
    state: RideState,
    events: readonly RideEvent[],
    grab: Grab,
    waveSpeed: number,
    dt: number,
  ): readonly ScoredMove[];
}

export function createJudge(): Judge {
  const detector = createTurnDetector();
  const tally: Tally = {
    points: 0,
    seconds: 0,
    bestMove: undefined,
    bestCombo: 1,
    longestTube: 0,
    tubeSeconds: 0,
    airs: 0,
    biggestSpin: 0,
    turns: 0,
    meters: 0,
  };
  let combo: string[] = [];
  let comboLeft = 0;
  let flow = 0;
  let inTube = false;
  let tubeSeconds = 0;
  let tubePoints = 0;

  const multiplier = () => Math.min(8, Math.max(1, combo.length));

  function award(move: Move): ScoredMove {
    // Variety pays: repeating a move inside a combo is worth less each time.
    const repeats = combo.filter((name) => name === move.name).length;
    combo.push(move.name);
    comboLeft = 1;
    flow = saturate(flow + 0.08 + 0.16 * move.strength);
    const scored: ScoredMove = {
      ...move,
      multiplier: multiplier(),
      total: Math.round((move.points * multiplier() * Math.pow(0.75, repeats)) / 10) * 10,
    };
    tally.points += scored.total;
    tally.bestCombo = Math.max(tally.bestCombo, scored.multiplier);
    if (!tally.bestMove || scored.total > tally.bestMove.total) tally.bestMove = scored;
    return scored;
  }

  function watchTube(state: RideState, dt: number): Move | undefined {
    if (state.mode === 'surfing' && state.tube > (inTube ? 0.25 : 0.6)) {
      inTube = true;
      tubeSeconds += dt;
      tally.tubeSeconds += dt;
      tubePoints += tubeRate(tubeSeconds, state.surface.phase) * dt;
      tally.longestTube = Math.max(tally.longestTube, tubeSeconds);
      return undefined;
    }
    if (!inTube) return undefined;
    inTube = false;
    // Swallowed by the wave: only riders who come out get the points.
    const move =
      state.mode !== 'fallen' && tubeSeconds > 0.7
        ? moveFromTube(tubeSeconds, tubePoints)
        : undefined;
    tubeSeconds = 0;
    tubePoints = 0;
    return move;
  }

  return {
    tally,
    award,
    get multiplier() {
      return multiplier();
    },
    get comboLeft() {
      return comboLeft;
    },
    get flow() {
      return flow;
    },
    get tubeSeconds() {
      return tubeSeconds;
    },
    get tubePoints() {
      return tubePoints;
    },
    watch(state, events, grab, waveSpeed, dt) {
      const moves: ScoredMove[] = [];
      if (state.mode !== 'fallen') {
        tally.seconds += dt;
        tally.meters += waveSpeed * dt;
        // Riding close to the curl is worth a little all by itself.
        tally.points += 25 * smoothstep(1.6, 3.2, state.surface.phase) * dt;
      }
      // The combo holds its breath in the barrel and in the air.
      const suspended = inTube || state.mode === 'airborne';
      if (!suspended) {
        comboLeft = Math.max(0, comboLeft - dt / 4);
        if (comboLeft === 0) combo = [];
      }
      flow = saturate(flow + (inTube ? 0.05 : -0.022) * dt);

      const tube = watchTube(state, dt);
      if (tube) moves.push(award(tube));

      const turn = detector.watch(state, dt);
      const carved = turn && moveFromTurn(turn);
      if (carved && !inTube) {
        tally.turns++;
        moves.push(award(carved));
      }
      for (const event of events) {
        if (event.type === 'fall') {
          combo = [];
          comboLeft = 0;
        }
        if (event.type !== 'land') continue;
        tally.airs++;
        tally.biggestSpin = Math.max(tally.biggestSpin, event.halfTurns * 180);
        moves.push(award(moveFromAir(event, grab)));
      }
      return moves;
    },
  };
}
