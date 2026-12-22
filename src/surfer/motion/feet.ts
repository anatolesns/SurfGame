import { Matrix4, Quaternion, Vector3 } from 'three';
import { deckHeight, deckNormal } from '@src/surfer/board/boardShape';

export interface Footing {
  ankle: Vector3;
  foot: Quaternion;
}

// Middle of each foot on the deck, and the direction of the toes in degrees from +Z toward the nose.
const FRONT = { x: 0.3, z: 0.004, yaw: 50 };
const BACK = { x: -0.48, z: 0.002, yaw: 9 };

function plant({ x, z, yaw }: typeof FRONT, ankleHeight: number): Footing {
  const angle = (yaw * Math.PI) / 180;
  const toes = new Vector3(Math.sin(angle), 0, Math.cos(angle));
  const normal = deckNormal(x, z, 0.05);
  toes.addScaledVector(normal, -toes.dot(normal)).normalize();
  const side = new Vector3().crossVectors(normal, toes);
  const ankle = new Vector3(x, deckHeight(x, z), z)
    // From the ankle to the middle of the sole.
    .addScaledVector(toes, -0.072)
    .addScaledVector(normal, ankleHeight);
  return {
    ankle,
    foot: new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(side, normal, toes)),
  };
}

// Where the feet stay as long as the surfer stands: [front (left), back (right)].
export function plantFeet(ankleHeight: number): [Footing, Footing] {
  return [plant(FRONT, ankleHeight), plant(BACK, ankleHeight)];
}
