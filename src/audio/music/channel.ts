import { decibels } from '@src/audio/params';

// How an instrument sits in the mix.
export interface ChannelSettings {
  // In dB.
  level: number;
  // [-1, 1]
  pan: number;
  // Share sent to the hall.
  reverb: number;
  // Amplifier tremolo: [speed in Hz, depth in 0..1].
  tremolo?: [number, number];
  // Tape echo: [delay in beats, feedback, level].
  echo?: [number, number, number];
  // Slow sweep from one ear to the other: [speed in Hz, width].
  drift?: [number, number];
}

export interface Channel {
  // Notes connect here. A pad plays each note twice, once per side.
  readonly inputs: [AudioNode] | [AudioNode, AudioNode];
  close(): void;
}

export interface MusicOutputs {
  dry: AudioNode;
  hall: AudioNode;
}

export function createChannel(
  context: BaseAudioContext,
  settings: ChannelSettings,
  wide: boolean,
  beatSeconds: number,
  out: MusicOutputs,
): Channel {
  const level = new GainNode(context, { gain: decibels(settings.level) });
  const send = new GainNode(context, { gain: settings.reverb });
  const nodes: AudioNode[] = [level, send];
  const oscillators: OscillatorNode[] = [];

  function wobble(speed: number, depth: number, target: AudioParam) {
    const oscillator = new OscillatorNode(context, { frequency: speed });
    const amount = new GainNode(context, { gain: depth });
    oscillator.connect(amount).connect(target);
    oscillator.start();
    oscillators.push(oscillator);
    nodes.push(amount);
  }

  function side(pan: number): AudioNode {
    const panner = new StereoPannerNode(context, { pan });
    panner.connect(level);
    nodes.push(panner);
    panner.pan.automationRate = 'k-rate';
    if (settings.drift) wobble(settings.drift[0], settings.drift[1], panner.pan);
    return panner;
  }

  const inputs: Channel['inputs'] = wide ? [side(-0.8), side(0.8)] : [side(settings.pan)];
  if (settings.tremolo) {
    const [speed, depth] = settings.tremolo;
    level.gain.value *= 1 - depth / 2;
    wobble(speed, (level.gain.value * depth) / 2, level.gain);
  }
  level.connect(out.dry);
  level.connect(send).connect(out.hall);
  if (settings.echo) {
    const [beats, feedback, amount] = settings.echo;
    const delay = new DelayNode(context, { delayTime: beats * beatSeconds, maxDelayTime: 2 });
    const tone = new BiquadFilterNode(context, { type: 'lowpass', frequency: 1900, Q: 0.3 });
    const back = new GainNode(context, { gain: feedback });
    const wet = new GainNode(context, { gain: amount });
    level.connect(delay).connect(tone).connect(back).connect(delay);
    tone.connect(wet);
    wet.connect(out.dry);
    wet.connect(send);
    nodes.push(delay, tone, back, wet);
  }

  return {
    inputs,
    close() {
      for (const oscillator of oscillators) oscillator.stop();
      for (const node of [...oscillators, ...nodes]) node.disconnect();
    },
  };
}
