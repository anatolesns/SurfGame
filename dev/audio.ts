// Every sound of the game, by hand or along a scripted ride of one minute. URL: ambience
import { createAudioEngine } from '@src/audio/engine';
import type { AudioFrame, SoundCue } from '@src/audio/types';
import { lerp } from '@src/core/math';
import { AMBIENCE_IDS } from '@src/world/ambience';

type Key = keyof AudioFrame;

const KEYS: Key[] = ['speed', 'curl', 'tube', 'carve', 'airborne', 'flow', 'underwater', 'pan'];

const CUES: SoundCue[] = [
  'takeoff',
  'snap',
  'launch',
  'land',
  'trick',
  'tubeEnter',
  'tubeExit',
  'wipeout',
  'photo',
  'goal',
  'hover',
  'select',
];

// Bottom turn, then a harder turn under the lip.
const turns = (...times: number[]) =>
  times.flatMap((at): [number, number][] => [
    [at - 0.5, 0],
    [at, 0.6],
    [at + 0.5, 0.1],
    [at + 0.8, 1],
    [at + 1.3, 0],
  ]);

// Keys of each value as [second, value], joined by straight lines.
const TRACKS: Record<Key, [number, number][]> = {
  speed: [
    [0, 0.1],
    [5, 0.15],
    [7, 0.55],
    [15, 0.65],
    [20, 0.8],
    [27, 0.95],
    [36, 0.85],
    [47, 0.9],
    [50, 0.8],
    [50.4, 0],
  ],
  curl: [
    [0, 0],
    [4, 0.1],
    [6, 0.55],
    [13, 0.6],
    [19, 0.85],
    [20, 1],
    [27, 1],
    [29, 0.6],
    [38, 0.7],
    [41, 1],
    [50, 1],
    [52, 0.4],
    [56, 0],
  ],
  tube: [
    [20, 0],
    [20.8, 1],
    [27, 1],
    [28, 0],
    [41, 0],
    [41.6, 0.9],
    [46, 0.9],
    [47, 0],
  ],
  carve: [...turns(8, 11.2, 17.5, 30, 33.2), [47.4, 0], [48, 0.9], [49, 0.3], [50, 0]],
  airborne: [
    [14, 0],
    [14.02, 1],
    [15.6, 1],
    [15.62, 0],
    [36, 0],
    [36.02, 1],
    [38.6, 1],
    [38.62, 0],
  ],
  flow: [
    [5, 0],
    [12, 0.25],
    [16, 0.5],
    [27, 0.8],
    [38, 1],
    [50, 1],
    [50.2, 0],
  ],
  underwater: [
    [50.7, 0],
    [51, 1],
    [52.6, 1],
    [53, 0],
  ],
  pan: [
    [0, 0.1],
    [6, 0.5],
    [20, 0.15],
    [29, 0.6],
    [41, 0.15],
    [50, 0.5],
  ],
};

const RIDE_CUES: [number, SoundCue, number][] = [
  [5, 'takeoff', 1],
  [8.8, 'snap', 0.35],
  [8.8, 'trick', 0.35],
  [12, 'snap', 0.55],
  [12, 'trick', 0.55],
  [14, 'launch', 0.5],
  [15.6, 'land', 0.6],
  [15.9, 'trick', 0.6],
  [18.3, 'snap', 0.8],
  [18.3, 'trick', 0.7],
  [20.2, 'tubeEnter', 1],
  [23.4, 'photo', 0.8],
  [27, 'tubeExit', 1],
  [27, 'trick', 1],
  [30.8, 'snap', 0.7],
  [30.8, 'trick', 0.6],
  [34, 'snap', 1],
  [34, 'trick', 0.9],
  [36, 'launch', 1],
  [37.3, 'photo', 1],
  [38.6, 'land', 0.6],
  [38.9, 'trick', 1],
  [41.2, 'tubeEnter', 1],
  [46, 'tubeExit', 0.7],
  [46, 'trick', 0.7],
  [50, 'wipeout', 1],
  [55.5, 'goal', 1],
  [58, 'hover', 1],
  [58.6, 'select', 1],
];

export const RIDE = { seconds: 60, cues: RIDE_CUES, frame };

function valueAt(track: [number, number][], time: number): number {
  const after = track.findIndex(([at]) => at > time);
  if (after === 0) return track[0][1];
  const [start, from] = track.at(after === -1 ? -1 : after - 1) ?? [0, 0];
  if (after === -1) return from;
  const [end, to] = track[after];
  return lerp(from, to, (time - start) / (end - start));
}

function frame(time: number): AudioFrame {
  return {
    speed: valueAt(TRACKS.speed, time),
    curl: valueAt(TRACKS.curl, time),
    tube: valueAt(TRACKS.tube, time),
    carve: valueAt(TRACKS.carve, time),
    airborne: valueAt(TRACKS.airborne, time),
    flow: valueAt(TRACKS.flow, time),
    underwater: valueAt(TRACKS.underwater, time),
    pan: valueAt(TRACKS.pan, time),
  };
}

const engine = createAudioEngine();
const page = document.querySelector('main') ?? document.body;
const current = frame(0);

function section(title: string, wide = false): HTMLElement {
  const element = document.createElement('section');
  if (wide) element.className = 'wide';
  const heading = document.createElement('h2');
  heading.textContent = title;
  element.append(heading);
  page.append(element);
  return element;
}

function slider(
  parent: HTMLElement,
  name: string,
  value: number,
  low: number,
  onInput: (value: number) => void,
): (value: number) => void {
  const label = document.createElement('label');
  const input = document.createElement('input');
  const output = document.createElement('output');
  Object.assign(input, { type: 'range', min: String(low), max: '1', step: '0.01' });
  const show = (shown: number) => {
    input.value = String(shown);
    output.textContent = shown.toFixed(2);
  };
  input.addEventListener('input', () => {
    output.textContent = Number(input.value).toFixed(2);
    onInput(Number(input.value));
  });
  label.append(name, input, output);
  parent.append(label);
  show(value);
  return show;
}

function button(parent: HTMLElement, name: string, onClick: () => void): HTMLButtonElement {
  const element = document.createElement('button');
  element.textContent = name;
  element.addEventListener('click', onClick);
  parent.append(element);
  return element;
}

function buttonRow(parent: HTMLElement): HTMLElement {
  const row = document.createElement('div');
  row.className = 'buttons';
  parent.append(row);
  return row;
}

const rideSection = section('Virtual ride', true);
const rideRow = buttonRow(rideSection);
const rideButton = button(rideRow, 'Start the ride', () => (ride ? stopRide() : startRide()));
const pauseButton = button(rideRow, 'Pause', () => {
  const paused = pauseButton.getAttribute('aria-pressed') !== 'true';
  pauseButton.setAttribute('aria-pressed', String(paused));
  engine.setPaused(paused);
});
const canvas = document.createElement('canvas');
rideSection.append(canvas);

const values = section('Frame');
const sliders = new Map(
  KEYS.map((key) => {
    const low = key === 'pan' ? -1 : 0;
    return [key, slider(values, key, current[key], low, (value) => (current[key] = value))];
  }),
);

const cues = section('Cues');
let strength = 0.7;
slider(cues, 'strength', strength, 0, (value) => (strength = value));
const cueRow = buttonRow(cues);
for (const cue of CUES) button(cueRow, cue, () => engine.cue(cue, strength));

const mix = section('Ambience and volumes');
const ambienceRow = buttonRow(mix);
const ambienceButtons = AMBIENCE_IDS.map((id) => {
  const element = button(ambienceRow, id, () => {
    for (const other of ambienceButtons) {
      other.setAttribute('aria-pressed', String(other === element));
    }
    engine.setAmbience(id);
  });
  return element;
});
const asked = new URLSearchParams(location.search).get('ambience');
const first = AMBIENCE_IDS.findIndex((id) => id === asked);
ambienceButtons[Math.max(0, first)].click();
const volumes = { music: 0.8, effects: 0.8 };
const applyVolumes = () => engine.setVolumes(volumes.music, volumes.effects);
slider(mix, 'music', volumes.music, 0, (value) => {
  volumes.music = value;
  applyVolumes();
});
slider(mix, 'effects', volumes.effects, 0, (value) => {
  volumes.effects = value;
  applyVolumes();
});
applyVolumes();

let ride: { time: number; nextCue: number } | undefined;

function startRide() {
  ride = { time: 0, nextCue: 0 };
  rideButton.textContent = 'Stop the ride';
}

function stopRide() {
  ride = undefined;
  rideButton.textContent = 'Start the ride';
}

function advanceRide(dt: number) {
  if (!ride) return;
  ride.time += dt;
  Object.assign(current, frame(ride.time));
  for (const [key, show] of sliders) show(current[key]);
  while (ride.nextCue < RIDE_CUES.length && RIDE_CUES[ride.nextCue][0] <= ride.time) {
    const [, cue, cueStrength] = RIDE_CUES[ride.nextCue++];
    engine.cue(cue, cueStrength);
  }
  if (ride.time > RIDE.seconds) stopRide();
}

// One lane per value, the cues on top.
function drawRide() {
  const scale = devicePixelRatio;
  const width = canvas.clientWidth;
  const height = canvas.clientHeight;
  canvas.width = width * scale;
  canvas.height = height * scale;
  const context = canvas.getContext('2d');
  if (!context) return;
  context.scale(scale, scale);
  context.textAlign = 'left';
  context.font = '11px system-ui';
  const left = 78;
  const lane = (height - 34) / KEYS.length;
  const x = (time: number) => left + (time / RIDE.seconds) * (width - left);
  KEYS.forEach((key, i) => {
    const bottom = 34 + (i + 1) * lane - 3;
    context.fillStyle = '#a9b8bd';
    context.fillText(key, 0, bottom - 3);
    context.fillStyle = '#4fa3a8';
    for (let px = left; px < width; px++) {
      const value = Math.abs(frame(((px - left) / (width - left)) * RIDE.seconds)[key]);
      context.fillRect(px, bottom - value * (lane - 5), 1, value * (lane - 5) + 1);
    }
  });
  RIDE_CUES.forEach(([time, cue], i) => {
    context.fillStyle = '#f2b87288';
    context.fillRect(x(time), 0, 1, height);
    context.fillStyle = '#f2b872';
    const flip = x(time) > width - 60;
    context.textAlign = flip ? 'right' : 'left';
    context.fillText(cue, x(time) + (flip ? -3 : 3), 10 + (i % 3) * 11);
  });
  if (!ride) return;
  context.fillStyle = '#fff';
  context.fillRect(x(ride.time), 0, 2, height);
}

let last = performance.now();
function tick(now: number) {
  const dt = (now - last) / 1000;
  last = now;
  advanceRide(dt);
  engine.update(current, dt);
  drawRide();
  requestAnimationFrame(tick);
}
requestAnimationFrame(tick);
addEventListener('pointerdown', () => void engine.unlock());
addEventListener('keydown', () => void engine.unlock());
window.__ready = true;
