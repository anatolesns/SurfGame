import { type StandUp } from '@src/game/session';
import { type Tally } from '@src/score/judge';
import { type AmbienceId } from '@src/world/ambience';

export interface RideReport {
  tally: Tally;
  note: number;
  stand: StandUp | undefined;
  grabs: number;
  tubesMade: number;
  ambiences: readonly AmbienceId[];
}

export interface Goal {
  id: string;
  label: string;
  isMet(report: RideReport): boolean;
}

// Sorted by difficulty: the interface shows the first ones still to do.
export const GOALS: readonly Goal[] = [
  { id: 'depart', label: 'Réussir un départ parfait', isMet: ({ stand }) => stand === 'perfect' },
  { id: 'air', label: 'Décoller et retomber debout', isMet: ({ tally }) => tally.airs > 0 },
  {
    id: 'tube',
    label: 'Entrer dans un tube et en sortir',
    isMet: ({ tubesMade }) => tubesMade > 0,
  },
  { id: 'serie-4', label: 'Enchaîner une série ×4', isMet: ({ tally }) => tally.bestCombo >= 4 },
  { id: 'attrape', label: 'Attraper la planche en l’air', isMet: ({ grabs }) => grabs > 0 },
  { id: 'minute', label: 'Tenir une minute debout', isMet: ({ tally }) => tally.seconds >= 60 },
  { id: 'air-360', label: 'Poser un 360', isMet: ({ tally }) => tally.biggestSpin >= 360 },
  { id: 'tube-4', label: 'Rester 4 s dans un tube', isMet: ({ tally }) => tally.longestTube >= 4 },
  { id: 'note-7', label: 'Obtenir 7 sur 10', isMet: ({ note }) => note >= 7 },
  {
    id: 'jour',
    label: 'Voir passer trois ciels sur une vague',
    isMet: ({ ambiences }) => ambiences.length >= 3,
  },
  { id: 'serie-8', label: 'Enchaîner une série ×8', isMet: ({ tally }) => tally.bestCombo >= 8 },
  { id: 'note-9', label: 'Obtenir 9 sur 10', isMet: ({ note }) => note >= 9 },
];

export function newlyMet(report: RideReport, done: ReadonlySet<string>): Goal[] {
  return GOALS.filter((goal) => !done.has(goal.id) && goal.isMet(report));
}
