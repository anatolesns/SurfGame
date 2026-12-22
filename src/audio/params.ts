export function decibels(db: number): number {
  return 10 ** (db / 20);
}

// Drives an AudioParam from values sent every frame: always ramped, and left alone while the
// value does not move.
export interface Control {
  // `tau` is the time constant of the approach, in seconds.
  set(value: number, now: number, tau: number): void;
}

export function createControl(param: AudioParam): Control {
  let last = param.value;
  return {
    set(wanted, now, tau) {
      // A headset in call mode runs so slowly that it cannot play the highest cutoffs.
      const value = Math.min(wanted, param.maxValue);
      if (Math.abs(value - last) <= 0.0008 * Math.max(1, Math.abs(last))) return;
      last = value;
      param.setTargetAtTime(value, now, tau);
    },
  };
}

// A filter whose cutoff moves all the time. Its settings are read once per block of samples: by
// default they are for every sample, four times heavier for no audible gain.
export function createFilter(
  context: BaseAudioContext,
  type: BiquadFilterType,
  frequency: number,
  Q: number,
): BiquadFilterNode {
  const highest = context.sampleRate / 2;
  const settings = { type, frequency: Math.min(frequency, highest), Q };
  const filter = new BiquadFilterNode(context, settings);
  for (const param of [filter.frequency, filter.Q, filter.gain, filter.detune]) {
    param.automationRate = 'k-rate';
  }
  return filter;
}
