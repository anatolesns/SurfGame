import { type Shot, SHOTS } from '@src/game/camera/shots';
import { type Lens } from '@src/game/lens';
import { createSession, type Session } from '@src/game/session';
import { type Stage } from '@src/game/stage';
import { createAutopilot } from '@src/ride/autopilot';

export interface Attract {
  readonly session: Session;
  // Restarts the ride that plays behind the menus.
  begin(): void;
  update(dt: number): void;
  // Gives the camera back.
  end(): void;
}

const SHOT_SECONDS = 9;
// Moves the picture aside from the menus, as a share of the screen.
const ASIDE = 0.17;
const REEL: readonly (Shot | undefined)[] = [SHOTS.wall, SHOTS.channel, undefined];

export function createAttract(stage: Stage, lens: Lens): Attract {
  let pilot = createAutopilot();
  let session = open();
  let reel = 0;
  let left = SHOT_SECONDS;

  function open(): Session {
    const { profile, crest } = stage.world.ocean;
    return createSession({ profile, crest, seed: 5, challenge: 0.2, standing: true });
  }

  function frame(): void {
    stage.camera.snap(session.state, session.wave);
    stage.camera.show(REEL[reel], 0);
    left = SHOT_SECONDS;
  }

  function makeRoom(): void {
    const { camera } = stage.world;
    const wide = camera.aspect > 1.2;
    const [offsetX, offsetY] = wide ? [-ASIDE, 0] : [0, ASIDE];
    const unit = { fullWidth: 1, fullHeight: 1, width: 1, height: 1 };
    camera.view = { enabled: true, offsetX, offsetY, ...unit };
  }

  return {
    get session() {
      return session;
    },
    begin() {
      pilot = createAutopilot();
      session = open();
      stage.begin(session);
      reel = 0;
      frame();
    },
    end() {
      stage.world.camera.view = null;
    },
    update(dt) {
      makeRoom();
      const input = pilot.drive(session.state, session.director, dt);
      session.step(input, dt);
      if (session.phase === 'fallen') {
        session.rescue();
        frame();
      }
      stage.advance(session, input, dt);
      left -= dt;
      if (left > 0) return;
      left = SHOT_SECONDS;
      lens.cut(() => {
        reel = (reel + 1) % REEL.length;
        frame();
      });
    },
  };
}
