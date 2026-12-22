import type { DrumId, InstrumentId } from '@src/audio/instruments/band';
import type { AmbienceId } from '@src/world/ambience';
import type { ChannelSettings } from './channel';
import type { VoicingRange } from './voicing';

// In the order they join when the flow rises.
export type LayerId = 'pad' | 'picking' | 'bass' | 'percussion' | 'lead';

export interface Note {
  layer: LayerId;
  instrument: InstrumentId;
  // In beats, from the start of the bar.
  beat: number;
  length: number;
  // For percussion, the take to play.
  midi: number;
  velocity: number;
  // Semitones between where the note starts and where it settles.
  slide: number;
}

// One character per step: "." is a rest, digits are strengths.
export type Groove = Partial<Record<DrumId, string>>;

export interface Section {
  // Eight bars, separated by "|", of one or two chords.
  chords: string;
  // Melodies to choose from, for the first and the last four bars.
  lead: [string[], string[]];
}

export interface Score {
  id: AmbienceId;
  tempo: number;
  // Off-beats are delayed: `ratio` is their place inside a cell of `unit` beats, 0.5 being straight.
  swing: { unit: number; ratio: number };
  // Beats between two notes of the effects that play along.
  pulse: number;
  form: string[];
  sections: Record<string, Section>;
  pad: { instrument: InstrumentId; range: VoicingRange };
  picking: {
    instrument: InstrumentId;
    range: VoicingRange;
    // Lowest note of the thumb.
    thumb: number;
    // Patterns when alone, with the whole band, and at the end of a phrase.
    calm: string[];
    lively: string[];
    ending: string[];
  };
  bass: { low: number; patterns: string[] };
  drums: { light: Groove[]; full: Groove[]; fills: Groove[] };
  // `double` plays an octave above, `sketch` hums the theme while the lead is silent.
  lead: { instrument: InstrumentId; double?: InstrumentId; sketch: InstrumentId };
  // Every instrument used above has its place here.
  mix: ReadonlyMap<InstrumentId, ChannelSettings>;
}
