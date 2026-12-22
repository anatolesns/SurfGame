import type { Score } from '@src/audio/music/score';

// B minor opening onto D major: gold that is about to go out.
export const couchant: Score = {
  id: 'couchant',
  tempo: 88,
  swing: { unit: 1, ratio: 0.58 },
  pulse: 1 / 4,
  form: ['A', 'A2', 'B', 'A2'],
  sections: {
    A: {
      chords: 'Bm9 | Bm9 | Em9 | Em9 | Gmaj9 | F#m7 | Em9 | F#7sus4 F#7',
      lead: [
        [
          '-:5/2 A4:1/2 B4:1/2 D5:1/2 | /E5:3/2 D5:1/2 B4:2 | -:1 D5:1/2 E5:1/2 F#5:1 G5:1 | F#5:3/2 E5:1/2 D5:1/2 B4:3/2',
          'F#5:2 E5:1/2 D5:1/2 E5:1 | /B4:3 -:1 | G5:3/2 F#5:1/2 E5:1 D5:1 | /E5:5/2 -:3/2',
          'B4:1/2 D5:1/2 F#5:1/2 B5:3/2 A5:1 | F#5:5/2 -:3/2 | B4:1/2 E5:1/2 G5:1/2 B5:3/2 A5:1 | /G5:3/2 F#5:1/2 E5:1 -:1',
        ],
        [
          'D5:3/2 B4:1/2 A4:1 B4:1 | /C#5:3/2 A4:1/2 F#4:2 | G4:1 B4:1/2 D5:1/2 F#5:3/2 E5:1/2 | =:1/2 C#5:1/2 B4:1 A#4:2',
          '-:1/2 B4:1/2 D5:1/2 G5:1/2 F#5:2 | E5:3/2 C#5:1/2 A4:2 | -:1/2 E5:1/2 G5:1/2 F#5:1/2 E5:1 B4:1 | C#5:1 E5:1 /C#5:3/2 -:1/2',
        ],
      ],
    },
    A2: {
      chords: 'Bm9 | A69 | Gmaj9 | Gmaj9 | Em9 | F#m7 | Bm9 | Bm9',
      lead: [
        [
          '-:1 F#5:1/2 E5:1/2 D5:1 C#5:1 | /E5:3/2 C#5:1/2 B4:2 | A4:1/2 B4:1/2 D5:1 /F#5:2 | -:1 E5:1/2 D5:1/2 B4:2',
          'D5:2 C#5:1 B4:1 | C#5:3 -:1 | B4:2 A4:1 G4:1 | A4:5/2 -:3/2',
        ],
        [
          'G5:3/2 F#5:1/2 E5:1 D5:1 | /C#5:3/2 E5:1/2 A4:2 | B4:1/2 C#5:1/2 D5:1 F#5:1 E5:1 | D5:1 B4:5/2 -:1/2',
          'B4:1 E5:1 G5:1 B5:1 | A5:3/2 F#5:1/2 C#5:1 E5:1 | /D5:3 -:1 | -:2 A4:1/2 B4:1/2 D5:1',
        ],
      ],
    },
    B: {
      chords: 'Dmaj9 | A/C# | Bm9 | F#m7 | Gmaj9 | Dmaj9/F# | Em9 | A9sus4 F#7',
      lead: [
        [
          'F#5:3/2 E5:1/2 F#5:1 A5:1 | E5:2 C#5:1 E5:1 | D5:3/2 C#5:1/2 D5:1 F#5:1 | /C#5:5/2 -:3/2',
          'A5:2 F#5:1 D5:1 | E5:3/2 A4:1/2 C#5:2 | F#5:2 D5:1 B4:1 | /C#5:3/2 F#4:1/2 A4:2',
        ],
        [
          'B4:1/2 D5:1/2 F#5:1 A5:1 B5:1 | /A5:3/2 F#5:1/2 D5:2 | G5:3/2 F#5:1/2 E5:1 B4:1 | D5:1 E5:1 C#5:3/2 -:1/2',
          'D5:1 B5:2 A5:1 | F#5:1 A5:2 F#5:1 | E5:1 G5:2 F#5:1 | E5:3/2 D5:1/2 C#5:1 A#4:1',
        ],
      ],
    },
  },
  pad: { instrument: 'warmPad', range: { size: 4, low: 50, high: 71 } },
  picking: {
    instrument: 'nylon',
    range: { size: 4, low: 52, high: 71 },
    thumb: 40,
    calm: ['T . 2 3 4 . 3 2', 'T . 3 4 . 3 2 .', 'T 2 3 4 . 3 2 .', 'T . 1 3 4 3 . 2'],
    lively: ['T . 234 . t . 234 .', 'T . 234 . t . 234 3', 'T . 2 3 4 . 3 2', 'T . 234 2 t . 34 2'],
    ending: ['T1234 . . . . . . 4', 'T . 1 2 3 . 4 .', 'T . 234 . . . . .'],
  },
  bass: {
    low: 30,
    patterns: [
      'R - - - - - F - r - - - . . A -',
      'R - - - - . R - F - - - - . A -',
      'R - - - - - - . . . F - r - F -',
      'R - - . . . R - - - F - . . A -',
    ],
  },
  drums: {
    light: [{ ride: '4...3.2.4...3.2.' }, { ride: '4...3.2.4.......', swirl: '3.......3.......' }],
    full: [
      { ride: '4...3.3.4...3.3.', brush: '....5.......5...', kick: '6.........4.....' },
      { ride: '4...3.3.4...3.3.', brush: '....5.......5.2.', kick: '6.......4.3.....' },
      {
        ride: '4...3...4...3.3.',
        brush: '....5..2....5...',
        kick: '6.....3...5.....',
        shaker: '2.3.2.3.2.3.2.3.',
      },
    ],
    fills: [
      { ride: '4...3.3.........', brush: '....5...2.3.4.5.', kick: '6.........4.....' },
      {
        ride: '4...3...........',
        brush: '....5.....334455',
        kick: '6...............',
        swirl: '........4.......',
      },
    ],
  },
  lead: { instrument: 'electric', sketch: 'nylon' },
  mix: new Map([
    ['warmPad', { level: -13, pan: 0, reverb: 0.5 }],
    ['nylon', { level: -2, pan: -0.3, reverb: 0.35 }],
    ['bass', { level: -3, pan: 0, reverb: 0.05 }],
    ['ride', { level: -8, pan: 0.35, reverb: 0.25 }],
    ['brush', { level: -3, pan: 0.05, reverb: 0.3 }],
    ['swirl', { level: -13, pan: -0.25, reverb: 0.35 }],
    ['kick', { level: -5, pan: 0, reverb: 0.08 }],
    ['shaker', { level: -3, pan: -0.4, reverb: 0.2 }],
    [
      'electric',
      { level: -2, pan: 0.18, reverb: 0.9, tremolo: [5, 0.3], echo: [0.75, 0.38, 0.32] },
    ],
  ]),
};
