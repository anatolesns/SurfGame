import type { Pieces } from '@src/audio/assets';
import type { Library } from '@src/audio/library';
import type { AmbienceId } from '@src/world/ambience';
import type { MusicOutputs } from './channel';
import type { FormBar } from './form';
import { SCORES } from './pieces';
import { createPlayer, type Harmony, type Player } from './player';
import { parseChord } from './theory';

export interface Music extends Harmony {
  setAmbience(id: AmbienceId): void;
  update(now: number, flow: number): void;
}

export function createMusic(
  context: BaseAudioContext,
  library: Library,
  pieces: Pieces,
  out: MusicOutputs,
  seed: number,
): Music {
  const silence = parseChord('Dmaj9');
  let wanted: AmbienceId | undefined;
  let player: Player | undefined;
  let playing: AmbienceId | undefined;
  const leaving: { player: Player; end: number }[] = [];
  let count = 0;

  // The new piece comes in while the old one goes away.
  function change(id: AmbienceId, form: FormBar[]) {
    const now = context.currentTime;
    player?.leave(now, 1.9);
    if (player) leaving.push({ player, end: now + 2.85 });
    const start = now + (player ? 0.5 : 0.08);
    player = createPlayer(context, library, SCORES[id], form, seed + count, start, 1.4, out);
    playing = id;
    count++;
  }

  return {
    setAmbience(id) {
      if (id === wanted) return;
      wanted = id;
      void pieces.load(id).then((form) => {
        // Only the last request counts.
        if (id === wanted) change(id, form);
      });
    },
    update(now, flow) {
      player?.update(now, flow);
      if (leaving.length === 0 || now < leaving[0].end) return;
      leaving.shift()?.player.close();
      // While another piece is being made, the current one still needs its instruments.
      if (leaving.length === 0 && playing && playing === wanted) pieces.keep(playing);
    },
    chordAt: (time) => player?.chordAt(time) ?? silence,
    snap: (time, beats) => player?.snap(time, beats) ?? time,
  };
}
