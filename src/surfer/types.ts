import type { Group, Object3D } from 'three';

export type Grab = 'indy' | 'mute' | 'melon' | 'method';

export type BoardDesign = 'corail' | 'lagune' | 'soleil' | 'ebene';

export type SurferLook = 'teiki' | 'maeva';

// Continuous controls, already smoothed by the game. Every value is in [0, 1] unless noted.
export interface SurferPose {
  // 1 lying on the board and paddling, 0 standing. Values in between play the pop-up.
  prone: number;
  // Paddling stroke position, in cycles (wraps every 1).
  stroke: number;
  // [-1, 1] rail engaged in a turn: +1 right rail (toward the wave), -1 left rail (toward shore).
  lean: number;
  // 0 tall, 1 fully compressed.
  crouch: number;
  // [-1, 1] upper body leading the turn: +1 toward the right rail, -1 toward the left rail.
  twist: number;
  // [-1, 1] weight distribution: -1 on the nose, +1 on the tail.
  tail: number;
  // Barrel stance: low, back hand trailing in the wall on the right.
  tube: number;
  // Airborne: knees tucked under the chest, arms spread.
  air: number;
  grab: Grab;
  grabAmount: number;
  // Tumbling, limbs loose.
  fall: number;
  // Arms raised after a great ride.
  claim: number;
  // Wind on hair and clothes.
  wind: number;
}

export interface SurferRig {
  // Origin at the middle of the board, on the waterline: +X nose, +Y deck normal, +Z right rail.
  readonly group: Group;
  // Child groups of `group`, separated when the surfer falls.
  readonly board: Group;
  readonly body: Group;
  // Follow the pose: used to emit spray and to frame the photo camera.
  readonly anchors: { backHand: Object3D; frontHand: Object3D; head: Object3D };
  update(pose: SurferPose, dt: number): void;
  setBoard(design: BoardDesign): void;
  setLook(look: SurferLook): void;
}
