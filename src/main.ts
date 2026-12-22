import '@src/ui/styles.css';
import { createAudioEngine } from '@src/audio/engine';
import { createGame } from '@src/game/game';
import { createQuality } from '@src/game/quality';
import { createRecords } from '@src/game/records';
import { createStage } from '@src/game/stage';
import { pick } from '@src/ui/dom';

const canvas = pick(document, 'canvas', HTMLCanvasElement);
const loader = pick(document, '#loader', HTMLElement);
const bar = pick(document, '#loader i', HTMLElement);

const nextPaint = () =>
  new Promise<void>((resolve) => requestAnimationFrame(() => setTimeout(resolve)));

async function start(): Promise<void> {
  const records = createRecords();
  const isTouch = matchMedia('(pointer: coarse)').matches;
  document.body.classList.toggle('touch', isTouch);

  const stage = await createStage(canvas, records.save.ambience, async (share) => {
    bar.style.transform = `scaleX(${share})`;
    await nextPaint();
  });
  const game = createGame({
    stage,
    audio: createAudioEngine(),
    records,
    root: document.body,
    canvas,
    isTouch,
  });

  const quality = createQuality();
  const fit = () => {
    // Beyond 1.5 the eye gains little and the graphics card loses a lot.
    const density = Math.min(devicePixelRatio, 1.5) * quality.scale;
    stage.world.resize(innerWidth, innerHeight, density);
  };
  addEventListener('resize', fit);
  fit();
  // The skies and the foam drawn at startup are lost with the graphics card: start over.
  canvas.addEventListener('webglcontextrestored', () => location.reload());

  let last = performance.now();
  stage.world.renderer.setAnimationLoop((now: number) => {
    const elapsed = now - last;
    last = now;
    if (quality.watch(elapsed)) fit();
    game.frame(Math.min(0.05, Math.max(0, elapsed / 1000)));
  });
  loader.classList.add('done');
  if (import.meta.env.DEV) Object.assign(window, { __game: game, __stage: stage, __ready: true });
}

start().catch((error: unknown) => {
  loader.classList.add('failed');
  console.error(error);
});
