import type { Score } from '@src/audio/music/score';

// E minor in triplets, like a boat at anchor. Twelve steps per bar.
export const nuit: Score = {
  id: 'nuit',
  tempo: 72,
  swing: { unit: 1, ratio: 0.5 },
  pulse: 1 / 6,
  form: ['A', 'A2', 'B', 'A2'],
  sections: {
    A: {
      chords: 'Em9 | Em9 | Cmaj9 | Cmaj9 | Am9 | Am9 | Bm7 | D9sus4',
      lead: [
        [
          '-:2 D5:2/3 E5:1/3 G5:2/3 E5:1/3 | /A5:2 G5:1 E5:1 | B4:3 -:1 | -:1 D5:2/3 E5:1/3 G5:2',
          'G5:3 F#5:1 | E5:2 B4:2 | D5:3 E5:1 | /G4:2 -:2',
          '-:4 | -:1 B5:1 -:1 F#5:1 | -:4 | -:1 G5:1 -:1 D5:1',
        ],
        [
          'E5:2 C5:1 B4:1 | /G4:3 -:1 | A4:2/3 B4:1/3 D5:1 F#5:2 | E5:3 -:1',
          '-:1 C5:2/3 E5:1/3 G5:1 B5:1 | A5:2 E5:2 | /F#5:2 D5:1 B4:1 | /E5:2 -:2',
          '-:1 E5:1 -:1 B4:1 | -:4 | -:1 A5:1 -:1 F#5:1 | -:4',
        ],
      ],
    },
    A2: {
      chords: 'Em9 | Gmaj9 | Cmaj9 | G/B | Am9 | Em7/G | Fmaj9#11 | B7sus4 B7b9',
      lead: [
        [
          '-:2 D5:2/3 E5:1/3 G5:2/3 A5:1/3 | /B5:2 A5:1 F#5:1 | G5:2 E5:1 D5:1 | /B4:3 -:1',
          'B4:1 E5:1 F#5:1 G5:1 | /D5:3 -:1 | E5:1 G5:1 B5:1 G5:1 | /D5:3 -:1',
        ],
        [
          'C5:1 E5:1 G5:2 | /B4:3 -:1 | A4:1 C5:1 E5:2 | F#5:2 D#5:3/2 -:1/2',
          'E5:3/2 D5:1/2 C5:1 B4:1 | G4:2 B4:2 | /E5:2 C5:1 A4:1 | B4:2 A4:1 -:1',
        ],
      ],
    },
    B: {
      chords: 'Cmaj9#11 | Bm7 | Cmaj9#11 | Em9 | Am9 | Bm7 | Cmaj9 | Fmaj9#11',
      lead: [
        [
          'F#5:2 E5:1 B4:1 | D5:3 -:1 | /F#5:1 G5:1 F#5:1 D5:1 | E5:3 -:1',
          '-:1 B4:2/3 D5:1/3 F#5:2 | A5:2 F#5:2 | /G5:2 E5:1 D5:1 | /B4:3 -:1',
        ],
        [
          'C5:2/3 E5:1/3 G5:1 B5:2 | A5:1 F#5:1 D5:2 | G5:2 E5:1 D5:1 | /E5:2 C5:1 B4:1',
          'E5:3 C5:1 | D5:3 B4:1 | G4:2 B4:2 | A4:3 -:1',
        ],
      ],
    },
  },
  pad: { instrument: 'glassPad', range: { size: 4, low: 47, high: 69 } },
  picking: {
    instrument: 'electricPiano',
    range: { size: 5, low: 50, high: 78 },
    thumb: 40,
    calm: [
      '1 2 3 4 3 2 3 4 5 4 3 2',
      '1 . 3 4 . 3 2 . 4 5 . 3',
      '1 3 4 5 . . 2 3 4 5 . .',
      '5 . 4 3 . 2 4 . 3 2 . 1',
    ],
    lively: [
      '1 2 3 4 3 2 3 4 5 4 3 2',
      '1 3 2 4 3 5 4 3 2 4 3 2',
      '1 2 3 4 5 4 3 2 3 4 5 4',
      '5 4 3 2 1 2 3 4 5 4 3 2',
    ],
    ending: ['1 2 3 4 5 . . . . . . .', '12345 . . . . . . . . 4 . 5', '1 . 3 . 5 . . . 4 . . .'],
  },
  bass: {
    low: 28,
    patterns: ['R - - - - - - - - - - -', 'R - - - - - - - - F - -', 'R - - - - - r - - - - .'],
  },
  drums: {
    light: [{ kick: '64..........' }, { kick: '64....53....' }],
    full: [
      { kick: '64....53....', shaker: '2.12.12.12.1' },
      { kick: '64....53....', shaker: '2.12.12.12.1', rim: '.........3..' },
      { kick: '64..........', shaker: '..2..2..2..2', rim: '...3........' },
    ],
    fills: [{ kick: '64....53....', shaker: '2.12.1223344' }],
  },
  lead: { instrument: 'electricPiano', double: 'bell', sketch: 'bell' },
  mix: new Map([
    ['glassPad', { level: -12, pan: 0, reverb: 0.6 }],
    [
      'electricPiano',
      { level: -4, pan: 0, reverb: 0.5, drift: [0.21, 0.35], echo: [1, 0.3, 0.18] },
    ],
    ['bell', { level: -6, pan: 0.25, reverb: 0.95, echo: [1.5, 0.35, 0.25] }],
    ['bass', { level: -3.5, pan: 0, reverb: 0.05 }],
    ['kick', { level: -6, pan: 0, reverb: 0.15 }],
    ['shaker', { level: -6, pan: 0.3, reverb: 0.5 }],
    ['rim', { level: -3, pan: -0.35, reverb: 0.9 }],
  ]),
};
