import type { Control } from './params';
import { createControl, createFilter, decibels } from './params';

export interface Mixer {
  // Where sounds come in.
  readonly music: { dry: AudioNode; hall: AudioNode };
  readonly world: AudioNode;
  // Played notes that belong to the effects: they follow the effects volume.
  readonly notes: { dry: AudioNode; hall: AudioNode };
  // Not touched by water nor by the barrel.
  readonly bubbles: AudioNode;
  readonly interface: AudioNode;
  readonly controls: MixerControls;
}

export interface MixerControls {
  // Volumes, as gains.
  music: Control[];
  effects: Control[];
  interface: Control;
  // Cutoffs in Hz.
  musicTone: Control[];
  musicFloor: Control;
  worldTone: Control[];
  // Gains.
  tubeSend: Control;
  direct: Control;
  bubbles: Control;
  // Last fader of all. It starts closed.
  output: Control;
}

// Hard guarantee behind the limiter: straight up to 0.8, then bends and never passes 0.97.
function softClipCurve(): Float32Array<ArrayBuffer> {
  const curve = new Float32Array(2049);
  for (let i = 0; i < curve.length; i++) {
    const x = (i / 1024 - 1) * 2;
    const over = Math.max(0, Math.abs(x) - 0.8);
    curve[i] = Math.sign(x) * (Math.min(Math.abs(x), 0.8) + 0.17 * Math.tanh(over / 0.17));
  }
  return curve;
}

function createLimiter(context: BaseAudioContext, out: AudioNode): AudioNode {
  const input = new DynamicsCompressorNode(context, {
    threshold: -7,
    knee: 4,
    ratio: 12,
    attack: 0.002,
    release: 0.18,
  });
  // The compressor applies a make-up gain of its own: this takes it back, and halves the range that
  // the shaper sees so that peaks above 1 still land on its curve.
  const trim = new GainNode(context, { gain: decibels(-3.6) / 2 });
  const clip = new WaveShaperNode(context, { curve: softClipCurve() });
  input.connect(trim).connect(clip).connect(out);
  return input;
}

// An old tape machine: a little more light, and a pitch that drifts by two cents.
function createTape(context: BaseAudioContext): { input: AudioNode; output: AudioNode } {
  const input = new DelayNode(context, { delayTime: 0.004, maxDelayTime: 0.02 });
  const wow = new OscillatorNode(context, { frequency: 0.55 });
  const depth = new GainNode(context, { gain: 0.00035 });
  wow.connect(depth).connect(input.delayTime);
  wow.start();
  const settings = { type: 'highshelf', frequency: 2600, gain: 4.5 } as const;
  const output = new BiquadFilterNode(context, settings);
  input.connect(output);
  return { input, output };
}

export function createMixer(
  context: BaseAudioContext,
  { hall, tube }: { hall: ConvolverNode; tube: ConvolverNode },
): Mixer {
  const gain = (value: number) => new GainNode(context, { gain: value });
  const lowpass = () => createFilter(context, 'lowpass', 20000, 0.6);

  const output = gain(0);
  output.connect(context.destination);
  const master = createLimiter(context, output);
  // Everything that is in the world, before the barrel closes on it.
  const outside = gain(1);
  const direct = gain(1);
  const tubeSend = gain(0);
  outside.connect(direct).connect(master);
  outside.connect(tubeSend).connect(tube).connect(master);

  const musicTone = lowpass();
  const hallTone = lowpass();
  const worldTone = [lowpass(), lowpass()];
  const musicFloor = createFilter(context, 'highpass', 20, 0.6);
  musicTone.connect(musicFloor).connect(outside);
  hall.connect(hallTone).connect(outside);
  worldTone[0].connect(worldTone[1]).connect(outside);

  const musicDry = gain(1);
  const musicHall = gain(1);
  const notesDry = gain(1);
  const notesHall = gain(1);
  const world = gain(1);
  const bubbles = gain(0);
  const buttons = gain(1);
  const tape = createTape(context);
  musicDry.connect(tape.input);
  tape.output.connect(musicTone);
  musicHall.connect(hall);
  notesDry.connect(outside);
  notesHall.connect(hall);
  world.connect(worldTone[0]);
  bubbles.connect(master);
  buttons.connect(master);

  return {
    music: { dry: musicDry, hall: musicHall },
    world,
    notes: { dry: notesDry, hall: notesHall },
    bubbles,
    interface: buttons,
    controls: {
      music: [musicDry, musicHall].map((node) => createControl(node.gain)),
      effects: [notesDry, notesHall, world].map((node) => createControl(node.gain)),
      interface: createControl(buttons.gain),
      musicTone: [musicTone, hallTone].map((node) => createControl(node.frequency)),
      musicFloor: createControl(musicFloor.frequency),
      worldTone: worldTone.map((node) => createControl(node.frequency)),
      tubeSend: createControl(tubeSend.gain),
      direct: createControl(direct.gain),
      bubbles: createControl(bubbles.gain),
      output: createControl(output.gain),
    },
  };
}
