import { clamp } from '@src/core/math';
import type { AmbienceId } from '@src/world/ambience';
import { createLoader } from './assets';
import { CALM } from './control';
import { createSoundscape, type Soundscape } from './soundscape';
import type { AudioEngine } from './types';

function volume(value: number): number {
  return Number.isFinite(value) ? clamp(value, 0, 1) : 1;
}

// Browsers refuse, and complain in the console, when sound starts before any click or key.
function mayStart(): boolean {
  return navigator.userActivation?.hasBeenActive ?? true;
}

export function createAudioEngine(): AudioEngine {
  const loader = createLoader();
  const settings = { music: 1, effects: 1, paused: false };
  let ambience: AmbienceId = 'aube';
  let frame = CALM;
  let context: AudioContext | undefined;
  let soundscape: Soundscape | undefined;
  let opening: Promise<void> | undefined;
  let pauseTimer: ReturnType<typeof setInterval> | undefined;

  async function open(live: AudioContext) {
    const assets = await loader.prepare(live);
    soundscape = createSoundscape(live, assets, Date.now() % 100000);
    soundscape.setVolumes(settings.music, settings.effects);
    soundscape.setPaused(settings.paused);
    soundscape.setAmbience(ambience);
    soundscape.setAudible(!document.hidden, 1.5);
    document.addEventListener('visibilitychange', () => followPage(live));
  }

  // A hidden page gets no frame: the sound fades out and its clock stops until the player is back.
  function followPage(live: AudioContext) {
    if (!document.hidden) void live.resume();
    soundscape?.setAudible(!document.hidden, 0.25);
    if (document.hidden) {
      setTimeout(() => {
        if (document.hidden) void live.suspend();
      }, 300);
    }
  }

  function tick() {
    if (context?.state === 'running') soundscape?.update(frame);
  }

  return {
    async unlock() {
      if (!mayStart()) return;
      try {
        context ??= new AudioContext({ latencyHint: 'interactive' });
      } catch {
        // No audio device: the game goes on in silence.
        return;
      }
      if (!document.hidden) void context.resume();
      opening ??= open(context);
      await opening;
    },
    update(next) {
      frame = next;
      tick();
    },
    cue(cue, strength = 0.7) {
      if (context?.state !== 'running') return;
      soundscape?.cue(cue, Number.isFinite(strength) ? strength : 0.7);
    },
    setAmbience(id) {
      ambience = id;
      void loader.pieces.load(id);
      soundscape?.setAmbience(id);
    },
    setVolumes(music, effects) {
      settings.music = volume(music);
      settings.effects = volume(effects);
      soundscape?.setVolumes(settings.music, settings.effects);
    },
    setPaused(paused) {
      settings.paused = paused;
      soundscape?.setPaused(paused);
      // The music goes on even if the game stops sending frames.
      clearInterval(pauseTimer);
      pauseTimer = paused ? setInterval(tick, 100) : undefined;
    },
  };
}
