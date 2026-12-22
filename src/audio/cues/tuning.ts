// Playback speed that brings a sound of pitch `midi` to the nearest note of class `pitchClass`.
export function tuned(pitchClass: number, midi: number): number {
  const up = (pitchClass - (midi % 12) + 12) % 12;
  return 2 ** ((up > 6 ? up - 12 : up) / 12);
}
