import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { type Controls, createControls } from '@src/game/input';

const STEP = 1 / 60;

// The few properties the game reads, on top of a plain event.
function send(target: EventTarget, type: string, properties: object): Event {
  const event = Object.assign(new Event(type, { cancelable: true }), properties);
  target.dispatchEvent(event);
  return event;
}

describe('controls', () => {
  let page: EventTarget;
  let surface: HTMLElement;
  let controls: Controls;

  const settle = () => {
    for (let i = 0; i < 60; i++) controls.update(STEP);
  };

  beforeEach(() => {
    page = new EventTarget();
    // No document here: only the events of the canvas matter.
    surface = new EventTarget() as HTMLElement;
    vi.stubGlobal('addEventListener', page.addEventListener.bind(page));
    vi.stubGlobal('innerWidth', 800);
    vi.stubGlobal('navigator', { getGamepads: () => [] });
    controls = createControls(surface);
    controls.enabled = true;
  });
  afterEach(() => vi.unstubAllGlobals());

  it('steers with the arrows and with the letters of any keyboard', () => {
    for (const [code, steer] of [
      ['ArrowRight', 1],
      ['KeyA', -1],
    ] as const) {
      send(page, 'keydown', { code });
      settle();
      expect(controls.input.steer).toBeCloseTo(steer, 3);
      send(page, 'keyup', { code });
      settle();
      expect(controls.input.steer).toBeCloseTo(0, 3);
    }
  });

  it('crouches, brakes and jumps', () => {
    send(page, 'keydown', { code: 'ArrowUp' });
    send(page, 'keydown', { code: 'Space' });
    settle();
    expect(controls.input).toMatchObject({ pop: true, stall: 0 });
    expect(controls.input.tuck).toBeCloseTo(1, 3);
    send(page, 'keyup', { code: 'ArrowUp' });
    send(page, 'keyup', { code: 'Space' });
    send(page, 'keydown', { code: 'KeyS' });
    settle();
    expect(controls.input.pop).toBe(false);
    expect(controls.input.stall).toBeCloseTo(1, 3);
  });

  it('leaves the keys to the menus and to the browser', () => {
    expect(send(page, 'keydown', { code: 'Space' }).defaultPrevented).toBe(true);
    expect(send(page, 'keydown', { code: 'KeyD', ctrlKey: true }).defaultPrevented).toBe(false);
    controls.enabled = false;
    expect(send(page, 'keydown', { code: 'ArrowLeft' }).defaultPrevented).toBe(false);
    settle();
    expect(controls.input.pop).toBe(false);
  });

  it('forgets the held keys when the window loses the focus', () => {
    send(page, 'keydown', { code: 'ArrowRight' });
    send(page, 'blur', {});
    settle();
    expect(controls.input.steer).toBeCloseTo(0, 3);
  });

  it('steers with the left thumb and jumps with the right one', () => {
    const touch = { pointerType: 'touch', clientY: 300 };
    send(surface, 'pointerdown', { ...touch, pointerId: 1, clientX: 150 });
    send(surface, 'pointermove', { ...touch, pointerId: 1, clientX: 98 });
    send(surface, 'pointerdown', { ...touch, pointerId: 2, clientX: 700 });
    settle();
    expect(controls.input.steer).toBeCloseTo(-1, 3);
    expect(controls.input.pop).toBe(true);
    send(surface, 'pointerup', { ...touch, pointerId: 2, clientX: 700 });
    send(surface, 'pointercancel', { ...touch, pointerId: 1, clientX: 98 });
    settle();
    expect(controls.input.steer).toBeCloseTo(0, 3);
    expect(controls.input.pop).toBe(false);
  });

  it('does without gamepads where they are forbidden', () => {
    const getGamepads = () => {
      throw new Error('SecurityError');
    };
    vi.stubGlobal('navigator', { getGamepads });
    controls = createControls(surface);
    controls.enabled = true;
    send(page, 'keydown', { code: 'ArrowRight' });
    settle();
    expect(controls.input.steer).toBeCloseTo(1, 3);
  });

  it('reads a gamepad and ignores a stick at rest', () => {
    const buttons = Array.from({ length: 16 }, (_, i) => ({ value: i === 0 ? 1 : 0 }));
    const pad = { axes: [0.1, -1], buttons };
    vi.stubGlobal('navigator', { getGamepads: () => [null, pad] });
    settle();
    expect(controls.input.steer).toBe(0);
    expect(controls.input.tuck).toBeCloseTo(1, 3);
    expect(controls.input.pop).toBe(true);
  });
});
