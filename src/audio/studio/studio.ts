import { inSlices } from '@src/audio/dsp/steps';
import type { FormBar } from '@src/audio/music/form';
import type { AmbienceId } from '@src/world/ambience';
import { answer, type Answer, type Request, type SoundRequest } from './render';
// Inlined, so that the game also runs as a single file opened from the disk.
import SoundWorker from './worker?worker&inline';

// Does the long computations away from the game, one after the other.
export interface Studio {
  // Every take of a sound. Urgent ones go before everything else.
  render(request: SoundRequest, urgent?: boolean): Promise<Float32Array[][]>;
  // The harmony of a piece, voiced.
  form(id: AmbienceId): Promise<FormBar[]>;
}

interface Order {
  request: Request;
  resolve(answer: Answer): void;
}

export function createStudio(): Studio {
  const orders: Order[] = [];
  let current: Order | undefined;
  let worker: Worker | undefined;

  function deliver(result: Answer) {
    current?.resolve(result);
    current = orders.shift();
    work();
  }

  function work() {
    if (!current) return;
    if (worker) worker.postMessage(current.request);
    else void inSlices(answer(current.request)).then(deliver);
  }

  function ask(request: Request, urgent: boolean): Promise<Answer> {
    return new Promise((resolve) => {
      if (urgent) orders.unshift({ request, resolve });
      else orders.push({ request, resolve });
      if (current) return;
      current = orders.shift();
      work();
    });
  }

  // A page with a strict security policy refuses workers, at once or a moment later depending on
  // the browser. The work then goes on here.
  try {
    worker = new SoundWorker();
    worker.addEventListener('message', ({ data }: MessageEvent<Answer>) => deliver(data));
    worker.addEventListener('error', (event) => {
      event.preventDefault();
      worker?.terminate();
      worker = undefined;
      work();
    });
  } catch {
    worker = undefined;
  }

  return {
    render: async (request, urgent = false) => (await ask(request, urgent)).takes,
    form: async (id) => (await ask({ kind: 'form', id }, true)).form,
  };
}
