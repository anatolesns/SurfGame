import { type Session } from '@src/game/session';
import { type RideInput } from '@src/ride/state';

export interface Coach {
  // Advice to show now, if any.
  advise(session: Session, input: RideInput, dt: number): string | undefined;
}

interface Lesson {
  id: string;
  keys: string;
  touch: string;
  isTimely(session: Session): boolean;
  // Seconds of practice, or a proof that the lesson is known.
  practice(session: Session, input: RideInput, dt: number): number;
}

const LEFT_RIGHT = '<kbd>←</kbd><kbd>→</kbd>';

const onFace = ({ state }: Session) => state.mode === 'surfing' && state.tube < 0.3;

const LESSONS: readonly Lesson[] = [
  {
    id: 'tourner',
    keys: `${LEFT_RIGHT} pour tourner en l’air, <kbd>Espace</kbd> pour attraper la planche`,
    touch: 'Pouce gauche pour tourner en l’air, pouce droit pour attraper la planche',
    isTimely: ({ state }) => state.mode === 'airborne',
    practice: ({ state }) => (Math.abs(state.spin) > 2.6 ? 9 : 0),
  },
  {
    id: 'filer',
    keys: '<kbd>↑</kbd> pour filer devant la mousse',
    touch: 'Pouce gauche vers le haut pour filer devant la mousse',
    isTimely: ({ state }) => state.surface.phase > 6.4,
    practice: ({ state }, input, dt) => (state.surface.phase > 5.5 ? input.tuck * dt * 2 : 0),
  },
  {
    id: 'sortir',
    keys: '<kbd>↑</kbd> pour accélérer et ressortir du tube',
    touch: 'Pouce gauche vers le haut pour ressortir du tube',
    isTimely: ({ judge }) => judge.tubeSeconds > 0.9,
    practice: ({ judge }, input, dt) => (judge.tubeSeconds > 0 ? input.tuck * dt * 2 : 0),
  },
  {
    id: 'diriger',
    keys: `${LEFT_RIGHT} pour descendre et remonter la vague`,
    touch: 'Pouce gauche pour descendre et remonter la vague',
    isTimely: onFace,
    practice: (_session, input, dt) => Math.abs(input.steer) * dt,
  },
  {
    id: 'vitesse',
    keys: 'Un virage en bas, un virage en haut : c’est là que la vague donne sa vitesse',
    touch: 'Un virage en bas, un virage en haut : c’est là que la vague donne sa vitesse',
    isTimely: (session) => onFace(session) && session.director.section !== 'hollow',
    practice: ({ judge }) => (judge.tally.turns > 1 ? 9 : 0),
  },
  {
    id: 'tube',
    keys: '<kbd>↓</kbd> pour freiner et se laisser couvrir par le tube',
    touch: 'Pouce gauche vers le bas pour se laisser couvrir par le tube',
    isTimely: (session) => onFace(session) && session.director.section === 'hollow',
    practice: ({ judge }) => (judge.tubeSeconds > 0.8 ? 9 : 0),
  },
  {
    id: 'decoller',
    keys: 'Tenir <kbd>Espace</kbd> en remontant la vague, lâcher tout en haut : décollage',
    touch: 'Garder le pouce droit appuyé en remontant, le lever tout en haut : décollage',
    isTimely: (session) => onFace(session) && session.director.section !== 'hollow',
    practice: ({ judge }) => (judge.tally.airs > 0 ? 9 : 0),
  },
];

export function createCoach(
  known: Set<string>,
  isTouch: boolean,
  learn: (known: readonly string[]) => void,
): Coach {
  const practiced = new Map<string, number>();
  let current: Lesson | undefined;
  let shown = 0;
  let rest = 1;

  return {
    advise(session, input, dt) {
      if (session.phase !== 'riding') return undefined;
      for (const lesson of LESSONS) {
        if (known.has(lesson.id)) continue;
        const seconds = (practiced.get(lesson.id) ?? 0) + lesson.practice(session, input, dt);
        practiced.set(lesson.id, seconds);
        if (seconds < 1.4) continue;
        known.add(lesson.id);
        learn([...known]);
      }
      rest -= dt;
      shown += dt;
      if (current) {
        const urgent = LESSONS.find(({ id, isTimely }) => !known.has(id) && isTimely(session));
        const over = known.has(current.id) || shown > 6 || !current.isTimely(session);
        if (over || urgent !== current) {
          rest = urgent && urgent !== current ? 0 : 1.2;
          current = undefined;
        }
      }
      if (!current && rest <= 0) {
        current = LESSONS.find(({ id, isTimely }) => !known.has(id) && isTimely(session));
        shown = 0;
      }
      return current && (isTouch ? current.touch : current.keys);
    },
  };
}
