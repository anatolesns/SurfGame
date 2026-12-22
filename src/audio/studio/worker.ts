import { complete } from '@src/audio/dsp/steps';
import { answer, type Request } from './render';

addEventListener('message', ({ data }: MessageEvent<Request>) => {
  const { takes, form } = complete(answer(data));
  postMessage({ takes, form }, { transfer: takes.flat().map((channel) => channel.buffer) });
});
