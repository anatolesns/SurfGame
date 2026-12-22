import { type BoardDesign, type SurferLook } from '@src/surfer/types';
import { type AmbienceId } from '@src/world/ambience';

export interface Save {
  bestPoints: number;
  bestNote: number;
  rides: number;
  goals: string[];
  // Lessons the player no longer needs.
  lessons: string[];
  ambience: AmbienceId;
  board: BoardDesign;
  look: SurferLook;
  music: number;
  effects: number;
  muted: boolean;
}

export interface Records {
  readonly save: Save;
  // Writes the changes to the browser storage.
  update(changes: Partial<Save>): void;
}

const KEY = 'houle:v1';

const FRESH: Save = {
  bestPoints: 0,
  bestNote: 0,
  rides: 0,
  goals: [],
  lessons: [],
  ambience: 'couchant',
  board: 'corail',
  look: 'teiki',
  music: 0.8,
  effects: 0.9,
  muted: false,
};

type Storage = Pick<globalThis.Storage, 'getItem' | 'setItem'>;

// Private browsing and sandboxed frames refuse storage: the game then simply forgets.
export function createRecords(storage: () => Storage = () => localStorage): Records {
  const save = { ...FRESH };
  try {
    const stored: unknown = JSON.parse(storage().getItem(KEY) ?? '{}');
    if (stored && typeof stored === 'object') Object.assign(save, stored);
  } catch {
    // Unreadable save: start afresh.
  }
  return {
    save,
    update(changes) {
      Object.assign(save, changes);
      try {
        storage().setItem(KEY, JSON.stringify(save));
      } catch {
        // Nothing to do: the save lives until the page closes.
      }
    },
  };
}
