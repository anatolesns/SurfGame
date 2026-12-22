import type { Group, Vector3 } from 'three';
import type { Ambience } from '@src/world/ambience';

export interface SceneryFrame {
  time: number;
  dt: number;
  // Meters travelled along the coast. World X of a fixed landmark is `landmarkX - travel`.
  travel: number;
  ambience: Ambience;
  cameraPosition: Vector3;
}

export interface Scenery {
  readonly group: Group;
  update(frame: SceneryFrame): void;
}

export interface Island extends Scenery {
  // The coast repeats along X with this period, in meters.
  readonly period: number;
  // World Z of the waterline at a coast abscissa (landmark X). Always negative.
  coastline(x: number): number;
}

export type LifeEvent = 'dolphins' | 'birds' | 'boats';

export interface Life extends Scenery {
  // Plays a visible moment ahead of the surfer: dolphins leaping, birds taking off, boats cheering.
  play(event: LifeEvent): void;
}
