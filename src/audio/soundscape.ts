import { damp } from '@src/core/math';
import { createRandom } from '@src/core/random';
import type { AmbienceId } from '@src/world/ambience';
import type { Assets } from './assets';
import { createSmoother } from './control';
import { createCues } from './cues/cues';
import { createHalo } from './cues/halo';
import { createShots } from './cues/shots';
import { mixLevels } from './mix';
import { createMixer } from './mixer';
import { createMusic } from './music/music';
import { decibels } from './params';
import type { AudioFrame, SoundCue } from './types';
import { createBoard } from './water/board';
import { createOcean, startLoop } from './water/ocean';

export interface Soundscape {
  // To call often: it also writes the next notes of the music.
  update(frame: AudioFrame): void;
  cue(cue: SoundCue, strength: number): void;
  setAmbience(id: AmbienceId): void;
  setVolumes(music: number, effects: number): void;
  // Leaves only the music, far away.
  setPaused(paused: boolean): void;
  // Fades everything in or out, in about `seconds`.
  setAudible(audible: boolean, seconds: number): void;
}

// The whole graph, on any context: live for the game, offline to be measured.
export function createSoundscape(
  context: BaseAudioContext,
  assets: Assets,
  seed: number,
): Soundscape {
  const { loops, library } = assets;
  // One random stream per part: what happens in one never changes the others.
  const stream = (part: number) => createRandom(seed + 1009 * part);
  const mixer = createMixer(context, assets);
  const smoother = createSmoother();
  const shotsFor = (part: number) => createShots(context, assets.effects, stream(part));
  const ocean = createOcean(context, loops, shotsFor(1), mixer.world, stream(2));
  const board = createBoard(context, loops, mixer.world, stream(3));
  const music = createMusic(context, library, assets.pieces, mixer.music, seed);
  const halo = createHalo(context, library, shotsFor(4), music, mixer.notes, stream(5));
  const cues = createCues(context, library, shotsFor(6), music, mixer, stream(7));
  startLoop(context, loops, 'bubbles', 1, stream(8)).connect(mixer.bubbles);
  const { controls } = mixer;
  const volumes = { music: 1, effects: 1 };
  let clock = context.currentTime;
  // The music steps back after a fall, then returns.
  let fall = 0;
  let paused = false;
  let pause = 0;

  return {
    update(frame) {
      // The audio clock, because the game may slow down or freeze its own.
      const now = context.currentTime;
      const dt = Math.min(0.1, now - clock);
      clock = now;
      smoother.update(frame, dt);
      fall = damp(fall, 0, 0.7, dt);
      pause = damp(pause, paused ? 1 : 0, 5, dt);
      const { state } = smoother;
      ocean.update(state, now);
      board.update(state, now);
      music.update(now, state.flow);
      halo.update(state.tube, now);
      const levels = mixLevels(state, pause);
      // Volumes are squared: half way on the slider then sounds like half as loud.
      const musicGain = levels.music * decibels(-14 * fall) * volumes.music ** 2;
      const effectsGain = volumes.effects ** 2;
      const worldGain = effectsGain * (1 - pause);
      for (const control of controls.music) control.set(musicGain, now, 0.08);
      for (const control of controls.effects) control.set(worldGain, now, 0.05);
      controls.interface.set(effectsGain, now, 0.02);
      for (const control of controls.musicTone) control.set(levels.musicTone, now, 0.04);
      controls.musicFloor.set(levels.musicFloor, now, 0.05);
      for (const control of controls.worldTone) control.set(levels.worldTone, now, 0.04);
      controls.tubeSend.set(levels.tubeSend, now, 0.05);
      controls.direct.set(levels.direct, now, 0.05);
      controls.bubbles.set(levels.bubbles * worldGain, now, 0.06);
    },
    cue(cue, strength) {
      if (cue === 'tubeExit') smoother.leaveTube();
      if (cue === 'wipeout') fall = 1;
      cues.play(cue, strength, context.currentTime);
    },
    setAmbience: music.setAmbience,
    setVolumes(musicVolume, effectsVolume) {
      volumes.music = musicVolume;
      volumes.effects = effectsVolume;
    },
    setPaused(value) {
      paused = value;
    },
    setAudible(audible, seconds) {
      controls.output.set(audible ? 1 : 0, context.currentTime, seconds / 3);
    },
  };
}
