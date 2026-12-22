import { describe, expect, it } from 'vitest';
import { type Session, type SessionEvent } from '@src/game/session';
import { stepRide } from '@src/ride/ride';
import { type RideEvent, type RideInput } from '@src/ride/state';
import { autopilotPlayer, openSession, playSession } from './support/players';

const IDLE: RideInput = { steer: 0, tuck: 0, stall: 0, pop: false };

function hold(session: Session, input: Partial<RideInput>, seconds: number, dt = 1 / 60) {
  const seen: SessionEvent[] = [];
  for (let time = 0; time < seconds && session.phase !== 'fallen'; time += dt) {
    seen.push(...session.step({ ...IDLE, ...input }, dt));
  }
  return seen;
}

// Drops the board on the face with a given rotation, a few centimeters above the water.
function dropWith(spin: number): RideEvent[] {
  const { state, wave, director } = openSession(1);
  Object.assign(state, { mode: 'airborne', spin });
  state.position.y += 0.12;
  state.velocity.set(0, -6, 0);
  const events: RideEvent[] = [];
  stepRide(state, IDLE, wave, director, 0.2, events);
  return events;
}

describe('surfing', () => {
  it('carries whoever lets go of the keys', () => {
    const session = openSession(3, 0.2);
    hold(session, {}, 25);
    expect(session.phase).toBe('riding');
    expect(session.state.skin).toBeGreaterThan(4);
    expect(session.state.skin).toBeLessThan(9);
  });

  it('climbs with one side of the keys and dives with the other', () => {
    const [climbing, diving] = [openSession(1), openSession(1)];
    const { skin } = climbing.state;
    hold(climbing, { steer: 1 }, 0.5);
    hold(diving, { steer: -1 }, 0.5);
    expect(climbing.state.skin).toBeGreaterThan(skin + 0.4);
    expect(diving.state.skin).toBeLessThan(skin - 0.4);
  });

  it('goes faster crouched than braking', () => {
    const [fast, slow] = [openSession(1), openSession(1)];
    hold(fast, { tuck: 1 }, 3);
    hold(slow, { stall: 1 }, 3);
    expect(fast.state.speed).toBeGreaterThan(slow.state.speed + 2);
    expect(fast.state.u).toBeGreaterThan(slow.state.u + 3);
  });

  it('ends in the foam for whoever brakes all the time', () => {
    const session = openSession(1);
    const events = hold(session, { stall: 1 }, 40);
    expect(session.phase).toBe('fallen');
    expect(events.at(-1)).toMatchObject({ type: 'ride', event: { type: 'fall' } });
  });

  it('rides the same way at 30 and at 120 images per second', () => {
    const [low, high] = [openSession(6), openSession(6)];
    hold(low, { steer: 0.4 }, 0.6, 1 / 30);
    hold(high, { steer: 0.4 }, 0.6, 1 / 120);
    hold(low, {}, 6, 1 / 30);
    hold(high, {}, 6, 1 / 120);
    expect(Math.abs(low.state.u - high.state.u)).toBeLessThan(0.6);
    expect(Math.abs(low.state.skin - high.state.skin)).toBeLessThan(0.4);
  });
});

describe('flying', () => {
  it('takes off from the lip and lands on the face', () => {
    const session = openSession(2);
    const flights: RideEvent[] = [];
    playSession(session, autopilotPlayer(), 40, (events) => {
      for (const event of events) if (event.type === 'ride') flights.push(event.event);
    });
    const launches = flights.filter(({ type }) => type === 'launch').length;
    const landings = flights.filter(({ type }) => type === 'land').length;
    expect(landings).toBeGreaterThan(1);
    expect(launches - landings).toBeLessThanOrEqual(1);
  });

  it('lands straight or backwards, not across', () => {
    expect(dropWith(0)).toMatchObject([{ type: 'land', quality: 'clean', halfTurns: 0 }]);
    expect(dropWith(Math.PI)).toMatchObject([{ type: 'land', quality: 'clean', halfTurns: 1 }]);
    expect(dropWith(Math.PI / 2)).toMatchObject([{ type: 'fall', cause: 'landing' }]);
  });
});
