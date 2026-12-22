import { PerspectiveCamera, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { createCameraRig } from '@src/game/camera/rig';
import { wipeoutShot } from '@src/game/camera/shots';
import {
  autopilotPlayer,
  humanPlayer,
  openSession,
  type Player,
  playSession,
  swingingPlayer,
} from './support/players';
import { isHidden } from './support/sight';

const players: Record<string, () => Player> = {
  autopilot: autopilotPlayer,
  'hesitant player': () => humanPlayer({ reaction: 0.4, runs: false }),
  'slow swings': () => swingingPlayer(1.1),
  'fast swings': () => swingingPlayer(0.55),
};
// Wide screen, window, and phone held upright.
const ASPECTS = [2.16, 1.6, 0.46];

describe('camera during a ride', () => {
  const chest = new Vector3();
  const corner = new Vector3();

  it.each(Object.keys(players))('keeps the surfer in sight: %s', { timeout: 30000 }, (name) => {
    let worst = 0;
    for (const seed of [1, 2]) {
      const session = openSession(seed);
      const camera = new PerspectiveCamera();
      const rig = createCameraRig(camera);
      rig.snap(session.state, session.wave);
      let hidden = 0;
      let tick = 0;
      playSession(session, players[name](), 45, () => {
        const { state, wave, director, phase } = session;
        rig.update(state, wave, director.speed, 1 / 60);
        if (tick++ % 6 !== 0 || phase === 'fallen') return;
        chest.copy(state.position).addScaledVector(state.normal, 0.9);
        hidden = isHidden(wave, camera.position, chest) ? hidden + 0.1 : 0;
        worst = Math.max(worst, hidden);
      });
    }
    expect(worst).toBeLessThan(0.35);
  });

  it.each(Object.keys(players))('shows the surfer from head to toe: %s', (name) => {
    for (const seed of [1, 2]) {
      const session = openSession(seed);
      const cameras = ASPECTS.map((aspect) => new PerspectiveCamera(56, aspect));
      const rigs = cameras.map(createCameraRig);
      for (const rig of rigs) rig.snap(session.state, session.wave);
      let edge = 0;
      playSession(session, players[name](), 45, () => {
        const { state, wave, director, phase } = session;
        for (const [i, rig] of rigs.entries()) {
          rig.update(state, wave, director.speed, 1 / 60);
          if (phase === 'fallen') continue;
          cameras[i].updateMatrixWorld();
          for (const height of [0, 1.5]) {
            corner.copy(state.position).addScaledVector(state.normal, height).project(cameras[i]);
            edge = Math.max(edge, corner.z > 1 ? Infinity : Math.abs(corner.x), Math.abs(corner.y));
          }
        }
      });
      expect(edge).toBeLessThan(0.9);
    }
  });

  it('comes back to the surfer after a fall', () => {
    const session = openSession(1);
    const camera = new PerspectiveCamera(56, 1.6);
    const rig = createCameraRig(camera);
    const film = () => rig.update(session.state, session.wave, session.director.speed, 1 / 60);
    rig.show(wipeoutShot(session.state, false), 0);
    film();
    expect(rig.staged).toBe(1);

    session.rescue();
    rig.snap(session.state, session.wave);
    film();
    camera.updateMatrixWorld();
    chest.copy(session.state.position).addScaledVector(session.state.normal, 0.9);
    expect(rig.staged).toBe(0);
    expect(isHidden(session.wave, camera.position, chest)).toBe(false);
    chest.project(camera);
    expect(Math.max(Math.abs(chest.x), Math.abs(chest.y))).toBeLessThan(0.9);
  });
});
