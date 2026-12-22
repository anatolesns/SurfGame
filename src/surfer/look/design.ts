import type { CanvasTexture, Vector3 } from 'three';
import type { Frame } from '@src/surfer/body/field';
import type { Hem } from '@src/surfer/body/hems';
import type { Hidden } from '@src/surfer/body/patches';
import type { Physique } from '@src/surfer/body/physique';
import type { SkinBuffer } from '@src/surfer/body/skinBuffer';
import type { Hairline } from '@src/surfer/hair/cap';
import type { HairPlace } from '@src/surfer/hair/style';
import type { Proportions } from '@src/surfer/skeleton';

// Everything that makes one surfer different from the other.
export interface LookDesign {
  proportions: Proportions;
  physique: Physique;
  hairline: Hairline;
  growHair: (buffer: SkinBuffer, place: HairPlace) => void;
  // Painting of the body, clothes that follow the skin included.
  paintBody: () => CanvasTexture;
  // Tight suit: where it covers the standing body, and its openings on the left side and at the neck.
  suit?: {
    covers: (standing: Vector3) => boolean;
    hems: (frames: readonly Frame[]) => { paired: readonly Hem[]; neck: Hem };
  };
  // Loose shorts, and the skin they hide.
  shorts?: { hidden: Hidden; paint: () => CanvasTexture };
}
