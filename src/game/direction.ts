import { type AudioEngine } from '@src/audio/types';
import { type Shot, SHOTS, wipeoutShot } from '@src/game/camera/shots';
import { type RideReport } from '@src/game/goals';
import { type Lens } from '@src/game/lens';
import { type Photographer } from '@src/game/photographer';
import { type Session, type SessionEvent } from '@src/game/session';
import { type Stage } from '@src/game/stage';
import { type TimeWarp } from '@src/game/timeWarp';
import { type RideEvent } from '@src/ride/state';
import { type ScoredMove } from '@src/score/judge';
import { type Hud } from '@src/ui/hud';

// Turns what happens on the wave into camera moves, slow motion, sounds, splashes and pictures.
export interface Direction {
  // Name of the move on the best picture.
  readonly caption: string;
  readonly facts: Pick<RideReport, 'stand' | 'grabs' | 'tubesMade'>;
  react(session: Session, events: readonly SessionEvent[]): void;
  // Watches for the peaks between two events.
  watch(session: Session, dt: number): void;
  reset(): void;
}

interface Crew {
  stage: Stage;
  audio: AudioEngine;
  hud: Hud;
  warp: TimeWarp;
  lens: Lens;
  photographer: Photographer;
}

// How each moment is framed, and what the print says when a fall leaves it without a name.
const PICTURES = {
  air: { shot: SHOTS.channel, label: 'En plein vol' },
  tube: { shot: SHOTS.barrel, label: 'Dans le tube' },
  turn: { shot: SHOTS.channel, label: 'Au sommet' },
} satisfies Partial<Record<ScoredMove['kind'], { shot: Shot; label: string }>>;

export function createDirection(crew: Crew): Direction {
  const { stage, audio, hud, warp, lens, photographer } = crew;
  const facts: Direction['facts'] = { stand: undefined, grabs: 0, tubesMade: 0 };
  let caption = '';
  // Kind of move the best picture shows, until it gets its real name.
  let pictured: ScoredMove['kind'] | undefined;
  let apexSeen = false;
  let turnSeen = false;
  let tubePictures = 0;

  function shoot({ state, wave }: Session, kind: keyof typeof PICTURES, interest: number): void {
    const { shot, label } = PICTURES[kind];
    if (!photographer.shoot(interest, shot, state, wave)) return;
    pictured = kind;
    caption = label;
    audio.cue('photo', interest);
  }

  function stand(session: Session, quality: RideReport['stand']): void {
    facts.stand = quality;
    stage.camera.show(undefined, 1.15);
    audio.cue('takeoff', quality === 'perfect' ? 1 : 0.6);
    if (quality !== 'perfect') return;
    warp.slow(0.6, 0.3);
    hud.shout(
      'Départ parfait',
      session.judge.award({ kind: 'takeoff', name: 'Départ parfait', points: 200, strength: 0.3 }),
    );
  }

  function ride(session: Session, event: RideEvent): void {
    const { state } = session;
    switch (event.type) {
      case 'launch':
        apexSeen = false;
        audio.cue('launch', Math.min(1, event.lift / 6));
        stage.camera.shake(0.25);
        break;
      case 'land':
        audio.cue('land', event.quality === 'clean' ? 0.6 : 1);
        stage.motion.absorb(event.quality === 'clean' ? 0.85 : 1);
        stage.boardSpray.splash(state.position, 0.45);
        stage.camera.shake(0.42);
        lens.wet(0.5);
        if (event.grabSeconds > 0.25) facts.grabs++;
        break;
      case 'hop':
        stage.motion.absorb(0.5);
        break;
      case 'bounce':
        audio.cue('snap', 0.35);
        break;
      case 'fall': {
        const inBarrel = stage.camera.inside > 0.3;
        stage.camera.show(wipeoutShot(state, inBarrel), inBarrel ? 0 : 0.5);
        audio.cue('wipeout', 1);
        stage.tumble.start(state);
        stage.boardSpray.splash(state.position, 1);
        stage.camera.shake(0.8);
        lens.wet(1);
        warp.slow(0.4, 0.9);
        break;
      }
    }
  }

  function score(session: Session, move: ScoredMove): void {
    if (move.kind === pictured) {
      caption = move.name;
      pictured = undefined;
    }
    hud.shout(move.name, move);
    if (move.kind === 'tube') {
      facts.tubesMade++;
      tubePictures = 0;
      audio.cue('tubeExit', move.strength);
      stage.waveSpray.spit(session.wave, session.state.u - 1.5);
      lens.wet(0.9);
      warp.slow(0.6, 0.45);
      if (move.strength > 0.6) stage.motion.claim();
    } else if (move.kind === 'turn') audio.cue('snap', move.strength);
    audio.cue('trick', move.strength);
    // The boats in the channel cheer for the big ones.
    if (move.strength > 0.8) stage.life.play('boats');
  }

  return {
    get caption() {
      return caption;
    },
    facts,
    react(session, events) {
      for (const event of events) {
        if (event.type === 'stand') stand(session, event.quality);
        else if (event.type === 'ride') ride(session, event.event);
        else if (event.type === 'move') score(session, event.move);
        else audio.cue('tubeEnter');
      }
    },
    watch(session, dt) {
      const { state, judge } = session;
      if (state.danger > 0.1) stage.camera.shake(state.danger * dt * 2.4);
      if (state.mode === 'airborne' && !apexSeen && state.velocity.y < 1.1) {
        apexSeen = true;
        const height = state.position.y - state.launchHeight;
        if (height > 0.5) warp.slow(0.5, 0.42);
        shoot(
          session,
          'air',
          0.45 + 0.13 * height + 0.05 * Math.abs(state.spin) + 0.2 * Math.min(1, state.grabSeconds),
        );
      }
      // Barrel durations worth a new picture, in seconds.
      const next = [1.3, 2.8, 4.5][tubePictures];
      if (next !== undefined && judge.tubeSeconds > next) {
        tubePictures++;
        shoot(session, 'tube', 0.5 + 0.09 * next);
      }
      const slashing = state.mode === 'surfing' && state.skin > 8.6 && state.turnRate < -2.3;
      if (slashing && !turnSeen) shoot(session, 'turn', 0.24 + 0.08 * state.surface.phase);
      turnSeen = slashing;
    },
    reset() {
      Object.assign(facts, { stand: undefined, grabs: 0, tubesMade: 0 });
      caption = '';
      pictured = undefined;
      apexSeen = turnSeen = false;
      tubePictures = 0;
      photographer.reset();
    },
  };
}
