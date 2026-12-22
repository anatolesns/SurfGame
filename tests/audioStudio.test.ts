import { afterEach, describe, expect, it, vi } from 'vitest';
import { complete, inSlices, type Steps } from '@src/audio/dsp/steps';
import { answer, type Request } from '@src/audio/studio/render';
import { createStudio } from '@src/audio/studio/studio';

const TICK = { kind: 'effect', id: 'tick' } as const;

// Three busy steps of 5 ms.
function* busy(log: string[]): Steps<string> {
  for (let i = 0; i < 3; i++) {
    const end = performance.now() + 5;
    while (performance.now() < end);
    log.push('work');
    yield;
  }
  return 'done';
}

afterEach(() => vi.unstubAllGlobals());

describe('long computations', () => {
  it('leave the thread between two slices', async () => {
    const log: string[] = [];
    const timer = setInterval(() => log.push('frame'), 1);
    expect(await inSlices(busy(log))).toBe('done');
    clearInterval(timer);
    expect(log.indexOf('frame')).toBeLessThan(log.lastIndexOf('work'));
  });

  it('give the same samples at once or in slices', async () => {
    const request: Request = { kind: 'loop', id: 'bubbles' };
    expect(await inSlices(answer(request))).toEqual(complete(answer(request)));
  });
});

describe('studio', () => {
  it('works without any worker', async () => {
    vi.stubGlobal(
      'Worker',
      class {
        constructor() {
          throw new Error('refused');
        }
      },
    );
    const studio = createStudio();
    expect(await studio.render(TICK)).toEqual(complete(answer(TICK)).takes);
    expect((await studio.form('aube')).length).toBeGreaterThan(16);
  });

  it('takes over, in silence, from a worker refused a moment later', async () => {
    const refusal = new Event('error', { cancelable: true });
    const terminate = vi.fn();
    vi.stubGlobal(
      'Worker',
      class extends EventTarget {
        terminate = terminate;
        postMessage = vi.fn();
        constructor() {
          super();
          setTimeout(() => this.dispatchEvent(refusal), 5);
        }
      },
    );
    const studio = createStudio();
    const order: string[] = [];
    await Promise.all([
      studio.render(TICK).then(() => order.push('first')),
      studio.render(TICK).then(() => order.push('second')),
      studio.render(TICK, true).then(() => order.push('urgent')),
    ]);
    expect(order).toEqual(['first', 'urgent', 'second']);
    expect(refusal.defaultPrevented).toBe(true);
    expect(terminate).toHaveBeenCalledOnce();
  });

  it('leaves the work to the worker when there is one', async () => {
    vi.stubGlobal(
      'Worker',
      class extends EventTarget {
        postMessage(request: Request) {
          const data = { takes: [[Float32Array.of(1, 2)]], form: [], request };
          queueMicrotask(() => this.dispatchEvent(new MessageEvent('message', { data })));
        }
      },
    );
    const studio = createStudio();
    expect(await studio.render(TICK)).toEqual([[Float32Array.of(1, 2)]]);
    expect(await studio.render({ kind: 'hall', rate: 48000 })).toHaveLength(1);
  });
});
