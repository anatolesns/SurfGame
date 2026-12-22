import { type AudioEngine, type AudioFrame } from '@src/audio/types';
import { saturate, smoothstep } from '@src/core/math';
import { createAttract } from '@src/game/attract';
import { SHOTS } from '@src/game/camera/shots';
import { createCoach } from '@src/game/coach';
import { createDirection } from '@src/game/direction';
import { newlyMet } from '@src/game/goals';
import { createControls } from '@src/game/input';
import { createLens } from '@src/game/lens';
import { createPhotographer } from '@src/game/photographer';
import { type Records } from '@src/game/records';
import { createSession, EARLIEST_STAND, PERFECT_STAND, type Session } from '@src/game/session';
import { type Stage } from '@src/game/stage';
import { createTimeWarp } from '@src/game/timeWarp';
import { type RideInput } from '@src/ride/state';
import { noteFor } from '@src/score/note';
import { type LifeEvent } from '@src/scenery/types';
import { createCorner } from '@src/ui/corner';
import { createHud } from '@src/ui/hud';
import { createPads } from '@src/ui/pads';
import { createPause } from '@src/ui/pause';
import { createResults } from '@src/ui/results';
import { createTitle, type RideMode } from '@src/ui/title';

export interface Game {
  // The ride in progress, if any.
  readonly session: Session | undefined;
  // Advances by `dt` seconds of real time and draws.
  frame(dt: number): void;
}

interface Options {
  stage: Stage;
  audio: AudioEngine;
  records: Records;
  // Where the interface lives, above the canvas.
  root: HTMLElement;
  canvas: HTMLCanvasElement;
  isTouch: boolean;
}

const EVENTS: readonly LifeEvent[] = ['dolphins', 'birds', 'boats', 'birds'];

export function createGame(options: Options): Game {
  const { stage, audio, records, root, canvas, isTouch } = options;
  const { save } = records;
  const controls = createControls(canvas);
  const warp = createTimeWarp();
  const lens = createLens(stage.world.post.look);
  const photographer = createPhotographer(stage.world);
  const attract = createAttract(stage, lens);
  const coach = createCoach(new Set(save.lessons), isTouch, (known) =>
    records.update({ lessons: [...known] }),
  );
  const pads = createPads();
  const hud = createHud(() => pause(true));
  const direction = createDirection({ stage, audio, hud, warp, lens, photographer });

  // The ride in progress. Without one, the attract ride plays behind the menus.
  let ride: { session: Session; mode: RideMode } | undefined;
  let paused = false;
  // A fade is already on its way.
  let leaving = false;
  let nextEvent = 0;
  let eventIndex = 0;

  const title = createTitle({
    start: (mode) => begin(mode),
    choose(changes) {
      audio.cue('select');
      records.update(changes);
      if (changes.ambience) stage.daylight.go(changes.ambience, 1.4);
      dress();
    },
  });
  const results = createResults({
    again: () => begin('session'),
    home: () => goHome(),
  });
  const pauseScreen = createPause({
    resume: () => pause(false),
    restart: () => begin(ride?.mode ?? 'session'),
    home: () => goHome(),
    setVolumes(music, effects) {
      records.update({ music, effects });
      tune();
    },
  });
  const corner = createCorner(save.muted, (muted) => {
    records.update({ muted });
    tune();
  });
  root.append(
    hud.element,
    pads.element,
    title.element,
    results.element,
    pauseScreen.element,
    corner.element,
  );

  function tune(): void {
    if (save.muted) audio.setVolumes(0, 0);
    else audio.setVolumes(save.music, save.effects);
  }

  function dress(): void {
    stage.surfer.setBoard(save.board);
    stage.surfer.setLook(save.look);
  }

  function clear(): void {
    paused = leaving = false;
    audio.setPaused(false);
    title.hide();
    results.hide();
    pauseScreen.hide();
    hud.hide();
    pads.show(false);
    corner.show(true);
    controls.enabled = false;
  }

  function begin(mode: RideMode): void {
    void audio.unlock();
    audio.cue('select');
    lens.cut(() => {
      clear();
      attract.end();
      const { profile, crest } = stage.world.ocean;
      const seed = Math.floor(Math.random() * 1e6);
      const challenge = mode === 'session' ? 1 : 0.2;
      const session = createSession({ profile, crest, seed, challenge, standing: false });
      ride = { session, mode };
      warp.reset();
      lens.dive(false);
      direction.reset();
      stage.begin(session);
      stage.camera.show(SHOTS.paddle, 0);
      stage.daylight.flow(true);
      nextEvent = 7;
      controls.enabled = true;
      hud.show();
      pads.show(true);
      corner.show(false);
    });
  }

  function goHome(): void {
    lens.cut(() => {
      clear();
      ride = undefined;
      warp.reset();
      lens.dive(false);
      stage.daylight.flow(false);
      stage.daylight.go(save.ambience, 2);
      attract.begin();
      title.show(save);
    });
  }

  function finish({ judge }: Session): void {
    lens.cut(() => {
      clear();
      ride = undefined;
      lens.dive(false);
      warp.reset();
      const { tally } = judge;
      const note = noteFor(tally.points);
      const report = { tally, note, ...direction.facts, ambiences: stage.daylight.seen };
      const goals = newlyMet(report, new Set(save.goals));
      const record = save.rides > 0 && tally.points > save.bestPoints;
      records.update({
        rides: save.rides + 1,
        bestPoints: Math.max(save.bestPoints, tally.points),
        bestNote: Math.max(save.bestNote, note),
        goals: [...save.goals, ...goals.map(({ id }) => id)],
      });
      if (goals.length > 0) audio.cue('goal');
      stage.daylight.flow(false);
      attract.begin();
      results.show({
        tally,
        note,
        record,
        goals,
        print: photographer.print,
        caption: direction.caption || 'Souvenir de session',
      });
    });
  }

  function pause(on: boolean): void {
    if (!ride || paused === on) return;
    paused = on;
    audio.setPaused(on);
    controls.enabled = !on;
    corner.show(on);
    if (on) pauseScreen.show(save.music, save.effects);
    else pauseScreen.hide();
  }

  function surprise(session: Session, dt: number): void {
    nextEvent -= dt;
    // Not when the wave is about to hide it.
    if (nextEvent > 0 || session.phase !== 'riding' || session.director.section === 'hollow')
      return;
    stage.life.play(EVENTS[eventIndex % EVENTS.length]);
    eventIndex++;
    nextEvent = 13 + Math.random() * 9;
  }

  function play({ session, mode }: { session: Session; mode: RideMode }, dt: number): void {
    controls.update(dt);
    const { input } = controls;
    warp.update(dt);
    const slowed = dt * warp.scale;
    direction.react(session, session.step(input, slowed));
    direction.watch(session, dt);
    stage.advance(session, input, slowed);
    surprise(session, slowed);
    showHud(session, input, dt);

    if (session.phase !== 'fallen') return;
    lens.dive(session.seconds > 0.45);
    if (session.seconds < 1.9 || leaving) return;
    leaving = true;
    if (mode === 'session') finish(session);
    else lens.cut(() => wakeUp(session));
  }

  // In a quiet session, a fall only costs the combo.
  function wakeUp(session: Session): void {
    leaving = false;
    session.rescue();
    lens.dive(false);
    stage.begin(session);
  }

  function showHud(session: Session, input: RideInput, dt: number): void {
    const { judge, phase, seconds, state } = session;
    const waiting = phase === 'paddling' && seconds > EARLIEST_STAND - 0.7;
    hud.update(
      {
        points: judge.tally.points,
        multiplier: judge.multiplier,
        comboLeft: judge.comboLeft,
        flow: judge.flow,
        tubeSeconds: judge.tubeSeconds,
        tubePoints: judge.tubePoints,
        danger: phase === 'fallen' ? 0 : state.danger,
        stand: waiting ? saturate(1 - Math.abs(PERFECT_STAND - seconds) / 1.4) : undefined,
      },
      dt,
    );
    hud.hint(coach.advise(session, input, dt));
    pads.update(controls.stick);
  }

  function listen(session: Session, dt: number, playing: boolean): void {
    const { state, judge, director } = session;
    const surfing = state.mode === 'surfing';
    const sound: AudioFrame = {
      speed: saturate(state.speed / 18),
      curl: smoothstep(1.6, 5.4, state.surface.phase),
      tube: state.tube,
      carve: surfing ? saturate(Math.abs(state.turnRate) / 3) * saturate(state.speed / 11) : 0,
      airborne: state.mode === 'airborne' ? 1 : 0,
      flow: playing ? judge.flow : 0.25,
      underwater: lens.underwater,
      pan: saturate(director.settings.mouth / 12) * 0.5,
    };
    audio.update(sound, dt);
  }

  addEventListener('keydown', ({ key, repeat }) => {
    if (repeat) return;
    if (key === 'Escape' || key.toLowerCase() === 'p') pause(!paused);
  });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) pause(true);
  });
  // The sea is heard from the first gesture, without waiting for a ride.
  for (const gesture of ['pointerup', 'keydown']) {
    addEventListener(gesture, () => void audio.unlock(), { once: true });
  }

  tune();
  dress();
  attract.begin();
  title.show(save);
  corner.show(true);
  let playedAmbience = stage.daylight.current;
  audio.setAmbience(playedAmbience);

  return {
    get session() {
      return ride?.session;
    },
    frame(dt) {
      if (!paused) {
        if (ride) play(ride, dt);
        else attract.update(dt);
        listen(ride?.session ?? attract.session, dt, ride !== undefined);
      }
      lens.update(dt);
      if (stage.daylight.current !== playedAmbience) {
        playedAmbience = stage.daylight.current;
        audio.setAmbience(playedAmbience);
      }
      stage.render();
    },
  };
}
