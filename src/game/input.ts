import { clamp, damp } from '@src/core/math';
import { type RideInput } from '@src/ride/state';

type Action = 'left' | 'right' | 'up' | 'down' | 'pop';

// Physical keys, so that WASD and ZQSD keyboards both work.
const KEYS: Partial<Record<string, Action>> = {
  ArrowLeft: 'left',
  KeyA: 'left',
  ArrowRight: 'right',
  KeyD: 'right',
  ArrowUp: 'up',
  KeyW: 'up',
  ArrowDown: 'down',
  KeyS: 'down',
  Space: 'pop',
};

// Fraction of the stick that does nothing, then travel in pixels to reach the end.
const DEAD_ZONE = 0.16;
const STICK_REACH = 52;

export interface Controls {
  readonly input: RideInput;
  // Thumb position on a touch screen, in [-1, 1], for the interface.
  readonly stick: { x: number; y: number; popping: boolean };
  // Ignores everything while false.
  enabled: boolean;
  update(dt: number): void;
}

interface Wanted {
  steer: number;
  // Positive speeds up, negative slows down.
  drive: number;
  pop: boolean;
}

function soften(value: number): number {
  const size = Math.abs(value);
  return size < DEAD_ZONE ? 0 : (Math.sign(value) * (size - DEAD_ZONE)) / (1 - DEAD_ZONE);
}

function createKeyboard(isEnabled: () => boolean): (wanted: Wanted) => void {
  const held = new Set<Action>();
  addEventListener('keydown', (event) => {
    const action = KEYS[event.code];
    if (!action || !isEnabled() || event.metaKey || event.ctrlKey || event.altKey) return;
    held.add(action);
    event.preventDefault();
  });
  addEventListener('keyup', (event) => {
    const action = KEYS[event.code];
    if (action) held.delete(action);
  });
  addEventListener('blur', () => held.clear());
  const axis = (positive: Action, negative: Action) =>
    (held.has(positive) ? 1 : 0) - (held.has(negative) ? 1 : 0);
  return (wanted) => {
    wanted.steer += axis('right', 'left');
    wanted.drive += axis('up', 'down');
    wanted.pop ||= held.has('pop');
  };
}

// Left half: a stick that appears under the thumb. Right half: the pop button.
function createTouch(surface: HTMLElement, stick: Controls['stick']): (wanted: Wanted) => void {
  let steering: { id: number; x: number; y: number } | undefined;
  let popping: number | undefined;

  surface.addEventListener('pointerdown', (event) => {
    if (event.pointerType === 'mouse') return;
    if (event.clientX < innerWidth / 2) {
      steering = { id: event.pointerId, x: event.clientX, y: event.clientY };
    } else popping = event.pointerId;
  });
  surface.addEventListener('pointermove', (event) => {
    if (event.pointerId !== steering?.id) return;
    stick.x = clamp((event.clientX - steering.x) / STICK_REACH, -1, 1);
    stick.y = clamp((steering.y - event.clientY) / STICK_REACH, -1, 1);
  });
  const lift = (event: PointerEvent) => {
    if (event.pointerId === steering?.id) {
      steering = undefined;
      stick.x = stick.y = 0;
    }
    if (event.pointerId === popping) popping = undefined;
  };
  surface.addEventListener('pointerup', lift);
  surface.addEventListener('pointercancel', lift);

  return (wanted) => {
    stick.popping = popping !== undefined;
    wanted.steer += soften(stick.x);
    wanted.drive += soften(stick.y);
    wanted.pop ||= stick.popping;
  };
}

function readGamepads(wanted: Wanted): void {
  for (const pad of navigator.getGamepads()) {
    if (!pad) continue;
    const pressed = (button: number) => pad.buttons[button]?.value ?? 0;
    wanted.steer += soften(pad.axes[0] ?? 0) + pressed(15) - pressed(14);
    wanted.drive += pressed(7) - pressed(6) - soften(pad.axes[1] ?? 0) + pressed(12) - pressed(13);
    wanted.pop ||= pressed(0) > 0.5;
  }
}

export function createControls(surface: HTMLElement): Controls {
  const input: RideInput = { steer: 0, tuck: 0, stall: 0, pop: false };
  const stick = { x: 0, y: 0, popping: false };
  const controls: Controls = {
    input,
    stick,
    enabled: false,
    update(dt) {
      const wanted: Wanted = { steer: 0, drive: 0, pop: false };
      if (controls.enabled) for (const read of sources) read(wanted);
      const steer = clamp(wanted.steer, -1, 1);
      // Quick to engage, quicker to release: taps stay precise.
      input.steer = damp(input.steer, steer, steer === 0 ? 22 : 14, dt);
      input.tuck = damp(input.tuck, clamp(wanted.drive, 0, 1), 12, dt);
      input.stall = damp(input.stall, clamp(-wanted.drive, 0, 1), 12, dt);
      input.pop = wanted.pop;
    },
  };
  const sources = [createKeyboard(() => controls.enabled), createTouch(surface, stick)];
  try {
    navigator.getGamepads();
    sources.push(readGamepads);
  } catch {
    // Some embedded pages forbid gamepads.
  }
  return controls;
}
