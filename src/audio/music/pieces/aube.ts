import type { Score } from '@src/audio/music/score';

// D major, tender. The theme that all four pieces share rises "A B D E" and falls back like a swell.
export const aube: Score = {
  id: 'aube',
  tempo: 78,
  swing: { unit: 1, ratio: 0.53 },
  pulse: 1 / 4,
  form: ['A', 'A2', 'B', 'A2'],
  sections: {
    A: {
      chords: 'Dmaj9 | Dmaj9 | Bm9 | Bm9 | Gmaj9 | Gmaj9 | Em9 | A9sus4',
      lead: [
        [
          '-:5/2 A4:1/2 B4:1/2 D5:1/2 | /E5:5/2 F#5:1/2 E5:1/2 D5:1/2 | B4:3 -:1 | -:1 D5:1/2 C#5:1/2 B4:1/2 A4:1/2 F#4:1',
          'F#5:3/2 E5:1/2 D5:1/2 E5:1 A4:1/2 | =:2 -:1 B4:1/2 C#5:1/2 | /D5:3/2 C#5:1/2 B4:1 F#4:1 | A4:5/2 -:3/2',
          '-:4 | -:2 A4:1/2 B4:1/2 D5:1 | /F#5:3 -:1 | E5:1/2 D5:1/2 B4:2 -:1',
        ],
        [
          '-:1/2 D4:1/2 G4:1/2 A4:1/2 B4:1 D5:1 | F#5:3/2 E5:1/2 D5:3/2 B4:1/2 | =:1 A4:1/2 B4:1/2 D5:2 | /E5:3 -:1',
          '-:1 B4:1/2 D5:1/2 F#5:3/2 G5:1/2 | F#5:1/2 E5:1/2 D5:2 -:1 | -:1/2 B4:1/2 D5:1/2 E5:1/2 G5:1 F#5:1 | E5:2 D5:1 -:1',
          'D5:5/2 -:3/2 | -:2 B4:1 A4:1 | G4:2 B4:1 D5:1 | /B4:5/2 -:3/2',
        ],
      ],
    },
    A2: {
      chords: 'Dmaj9 | F#m7 | Bm9 | Bm7/A | Gmaj9 | Gm6 | Dmaj9/A | A9sus4 A7',
      lead: [
        [
          '-:5/2 A4:1/2 B4:1/2 D5:1/2 | /E5:2 C#5:1 A4:1 | D5:3/2 C#5:1/2 B4:2 | -:1 F#4:1/2 A4:1/2 B4:1 D5:1',
          'D5:1 E5:1/2 F#5:3/2 A5:1 | E5:5/2 -:1/2 C#5:1/2 E5:1/2 | /D5:2 B4:1 F#4:1 | A4:3 -:1',
        ],
        [
          '-:1/2 B4:1/2 D5:1/2 F#5:1 E5:1/2 D5:1 | =:1 Bb4:2 -:1 | A4:1 D5:1 /F#5:3/2 E5:1/2 | D5:1 E5:1 C#5:3/2 -:1/2',
          'F#5:2 D5:1 B4:1 | E5:3/2 D5:1/2 Bb4:1 G4:1 | A4:5/2 -:1/2 F#4:1/2 G4:1/2 | A4:1 B4:1 C#5:2',
        ],
      ],
    },
    B: {
      chords: 'Gmaj9 | A/G | F#m7 | Bm9 | Em9 | F#m7 | Gmaj9 | A9sus4',
      lead: [
        [
          'B4:3/2 D5:1/2 F#5:3/2 E5:1/2 | =:3/2 C#5:3/2 A4:1 | -:1/2 A4:1/2 C#5:1/2 E5:1 C#5:1/2 A4:1 | /D5:5/2 -:3/2',
          'D5:1 B4:1/2 A4:1/2 B4:1 D5:1 | /E5:3 -:1 | E5:1/2 F#5:1/2 E5:1/2 C#5:1/2 A4:2 | B4:3/2 C#5:1/2 D5:2',
        ],
        [
          '-:1/2 G4:1/2 B4:1/2 D5:1/2 F#5:1 E5:1 | -:1/2 A4:1/2 C#5:1/2 E5:1/2 A5:1 F#5:1 | -:1/2 B4:1/2 D5:1/2 F#5:1/2 A5:1 /B5:1 | A5:3/2 G5:1/2 E5:1 -:1',
          'G5:3/2 F#5:1/2 E5:1 B4:1 | A4:1/2 C#5:1/2 E5:2 C#5:1 | D5:3/2 E5:1/2 F#5:1 D5:1 | /E5:2 -:2',
        ],
      ],
    },
  },
  pad: { instrument: 'warmPad', range: { size: 4, low: 50, high: 73 } },
  picking: {
    instrument: 'nylon',
    range: { size: 4, low: 54, high: 74 },
    thumb: 40,
    calm: ['T 1 2 3 4 3 2 3', 'T4 1 2 3 t 3 2 1', 'T . 2 3 t4 . 2 3', 'T . 3 2 4 . 3 .'],
    lively: ['T 1 2 3 4 3 2 3', 'T4 2 3 1 t 3 4 2', 'T 2 4 3 t 2 4 3', 'T4 1 2 3 t 3 2 1'],
    ending: ['T4 . . 3 2 . 1 .', 'T1234 . . . . . 4 .', 'T . 1 2 3 . . 4'],
  },
  bass: {
    low: 28,
    patterns: ['R - - - - - - .', 'R - - - F - - A', 'R - - F r - - .', 'R - - - - . F A'],
  },
  drums: {
    light: [{ shaker: '3.2.4.2.3.2.4.2.' }, { shaker: '3.224.2.3.2.4.21' }],
    full: [
      { shaker: '3.224.2.3.224.2.', kick: '6.........4.....', swirl: '4.......4.......' },
      { shaker: '3.2.4.223.2.4.2.', kick: '6.......5.......', swirl: '4.......3.......' },
      { shaker: '3.224.2.3.2.4.22', kick: '6.....3...4.....', brush: '....2.......3...' },
    ],
    fills: [
      { shaker: '3.2.4.2.34455667', kick: '6.........4.....', swirl: '4...............' },
      { shaker: '3.224.2.3.......', kick: '6...............', brush: '........2.2.3.4.' },
    ],
  },
  lead: { instrument: 'electric', sketch: 'nylon' },
  mix: new Map([
    ['warmPad', { level: -13, pan: 0, reverb: 0.5 }],
    ['nylon', { level: 0, pan: -0.18, reverb: 0.3 }],
    ['bass', { level: -3.5, pan: 0, reverb: 0.05 }],
    ['shaker', { level: -8, pan: 0.35, reverb: 0.25 }],
    ['kick', { level: -8, pan: 0, reverb: 0.1 }],
    ['swirl', { level: -12, pan: -0.3, reverb: 0.4 }],
    ['brush', { level: -5, pan: 0.1, reverb: 0.4 }],
    [
      'electric',
      { level: -2, pan: 0.2, reverb: 0.55, tremolo: [4.6, 0.22], echo: [0.75, 0.25, 0.22] },
    ],
  ]),
};
