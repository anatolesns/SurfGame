import type { AmbienceId } from '@src/world/ambience';
import type { Score } from '@src/audio/music/score';
import { aube } from './aube';
import { couchant } from './couchant';
import { nuit } from './nuit';
import { zenith } from './zenith';

export const SCORES: Record<AmbienceId, Score> = { aube, zenith, couchant, nuit };
