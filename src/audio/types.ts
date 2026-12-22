import type { AmbienceId } from '@src/world/ambience';

// Sent every frame. Every value is in [0, 1] unless noted; the engine smooths them.
export interface AudioFrame {
  speed: number;
  // Closeness of the breaking lip.
  curl: number;
  // Inside the barrel.
  tube: number;
  // Rail pressure in a turn.
  carve: number;
  airborne: number;
  // Combo energy, drives the music layers.
  flow: number;
  underwater: number;
  // [-1, 1] stereo position of the breaking wave.
  pan: number;
}

export type SoundCue =
  | 'takeoff'
  | 'snap'
  | 'launch'
  | 'land'
  | 'trick'
  | 'tubeEnter'
  | 'tubeExit'
  | 'wipeout'
  | 'photo'
  | 'goal'
  | 'hover'
  | 'select';

export interface AudioEngine {
  // Must be called from a user gesture. Safe to call again.
  unlock(): Promise<void>;
  update(frame: AudioFrame, dt: number): void;
  // `strength` in [0, 1]; for 'trick' it also picks how high the notes go.
  cue(cue: SoundCue, strength?: number): void;
  setAmbience(id: AmbienceId): void;
  setVolumes(music: number, effects: number): void;
  setPaused(paused: boolean): void;
}
