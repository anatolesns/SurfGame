import { type Object3D, Quaternion, Vector3 } from 'three';
import { clamp } from '@src/core/math';
import type { Frame } from '@src/surfer/body/field';
import { BONE, type Proportions, TAIL_BONES, TAIL_STEP } from '@src/surfer/skeleton';
import { orient } from './solver';
import { VectorSpring } from './spring';

const TICK = 1 / 120;
const WIND = 13;
// Where the tips of short hair hang, from the middle of the head.
const TIPS = new Vector3(0, -0.07, -0.09);

interface Bead {
  position: Vector3;
  before: Vector3;
}

// Hair lags behind the head in the world, pulled by gravity and by the wind of the ride.
export class HairMotion {
  private readonly toSkull: Vector3;
  private readonly knot: Vector3;
  private readonly restDirections: Vector3[];
  private readonly beads: Bead[] = Array.from({ length: TAIL_BONES + 1 }, () => ({
    position: new Vector3(),
    before: new Vector3(),
  }));
  private readonly tips = new VectorSpring(new Vector3(), 15, 0.4);
  private readonly balls = [
    { bone: BONE.hair, offset: new Vector3(0, 0.02, -0.01), radius: 0.106, center: new Vector3() },
    { bone: BONE.neck, offset: new Vector3(0, 0.02, 0), radius: 0.075, center: new Vector3() },
    { bone: BONE.chest, offset: new Vector3(0, 0.08, 0), radius: 0.145, center: new Vector3() },
  ];
  private readonly world = new Quaternion();
  private readonly fromWorld = new Quaternion();
  private readonly turned = new Quaternion();
  private readonly point = new Vector3();
  private readonly offset = new Vector3();
  private readonly hanging = new Vector3();
  private readonly start = new Vector3();
  private readonly front = new Vector3();
  private time = 0;
  private late = 0;
  private settled = false;

  constructor({ head, skull }: Proportions, bind: readonly Frame[]) {
    this.toSkull = new Vector3(...skull).sub(new Vector3(...head));
    this.knot = bind[BONE.tail].position.clone().sub(new Vector3(...skull));
    this.restDirections = bind
      .slice(BONE.tail, BONE.tail + TAIL_BONES)
      .map(({ rotation }) => new Vector3(0, -1, 0).applyQuaternion(rotation));
  }

  // `space` carries the bones in the world. Fills the bones of the hair from the one of the head.
  update(bones: Frame[], space: Object3D, wind: number, dt: number): void {
    const { rotation, position } = bones[BONE.head];
    const hair = bones[BONE.hair];
    hair.position.copy(this.toSkull).applyQuaternion(rotation).add(position);
    hair.rotation.copy(rotation);
    space.updateWorldMatrix(true, false);
    space.getWorldQuaternion(this.world);
    this.fromWorld.copy(this.world).invert();
    this.time += dt;
    this.moveTail(bones, space, wind, dt);
    this.swayTips(hair, space, wind, dt);
    this.settled = true;
  }

  private swayTips(hair: Frame, space: Object3D, wind: number, dt: number): void {
    const { hanging, offset, point, turned, world, fromWorld, time, tips } = this;
    hanging.copy(TIPS).applyQuaternion(hair.rotation).applyQuaternion(world);
    point.copy(hair.position).applyMatrix4(space.matrixWorld).add(hanging);
    if (!this.settled || tips.distanceTo(point) > 0.6) tips.reset(point);
    offset.copy(point);
    offset.x -= 0.02 * wind * (1 + 0.5 * Math.sin(time * 9) * Math.sin(time * 5.3));
    offset.y += 0.006 * wind * Math.sin(time * 11);
    tips.update(offset, dt, offset).sub(point).clampLength(0, 0.034);
    point.copy(hanging).add(offset).normalize();
    // Turn found in the world, applied in the axes of the body.
    turned.setFromUnitVectors(hanging.normalize(), point);
    hair.rotation.premultiply(turned.premultiply(fromWorld).multiply(world));
  }

  private moveTail(bones: Frame[], space: Object3D, wind: number, dt: number): void {
    const { beads, balls, point, offset, front, start } = this;
    const hair = bones[BONE.hair];
    const root = point.copy(this.knot).applyQuaternion(hair.rotation).add(hair.position);
    root.applyMatrix4(space.matrixWorld);
    if (!this.settled || root.distanceTo(beads[0].position) > 0.6) this.dropTail(root, hair);
    for (const ball of balls) {
      const { position, rotation } = bones[ball.bone];
      ball.center.copy(ball.offset).applyQuaternion(rotation).add(position);
      ball.center.applyMatrix4(space.matrixWorld);
    }
    start.copy(beads[0].position);
    this.late = Math.min(this.late + dt, 0.1);
    const ticks = Math.floor(this.late / TICK);
    this.late -= ticks * TICK;
    for (let tick = 1; tick <= ticks; tick++) {
      beads[0].position.lerpVectors(start, root, tick / ticks);
      this.tickTail(hair, wind);
    }

    front.set(0, 0, 1).applyQuaternion(hair.rotation);
    for (let i = 0; i < TAIL_BONES; i++) {
      const frame = bones[BONE.tail + i];
      if (i === 0) {
        frame.position.copy(this.knot).applyQuaternion(hair.rotation).add(hair.position);
      } else {
        const before = bones[BONE.tail + i - 1];
        frame.position.set(0, -TAIL_STEP, 0).applyQuaternion(before.rotation).add(before.position);
      }
      offset.subVectors(beads[i + 1].position, beads[i].position).applyQuaternion(this.fromWorld);
      orient(frame.rotation, offset.normalize(), front);
    }
  }

  private dropTail(root: Vector3, hair: Frame): void {
    const { beads, restDirections, hanging, world } = this;
    beads[0].position.copy(root);
    restDirections.forEach((direction, i) => {
      hanging.copy(direction).applyQuaternion(hair.rotation).applyQuaternion(world);
      beads[i + 1].position.copy(beads[i].position).addScaledVector(hanging, TAIL_STEP);
    });
    for (const bead of beads) bead.before.copy(bead.position);
  }

  private tickTail(hair: Frame, wind: number): void {
    const { beads, balls, restDirections, hanging, offset, world, time } = this;
    const gust = 0.75 + 0.35 * Math.sin(time * 3.1) + 0.25 * Math.sin(time * 7.7);
    const push = TICK * TICK;
    beads.forEach(({ position, before }, i) => {
      if (i === 0) return;
      offset.subVectors(position, before).multiplyScalar(0.982).clampLength(0, 0.06);
      before.copy(position);
      position.add(offset);
      position.x -= WIND * wind * gust * push;
      position.y -= 7 * push;
      position.z += WIND * wind * 0.25 * Math.sin(time * 6.3 + i * 0.9) * push;
    });
    for (let pass = 0; pass < 3; pass++) {
      for (let i = 1; i < beads.length; i++) {
        const { position } = beads[i];
        const from = beads[i - 1].position;
        // The tie holds the first piece close to its place, the others are nearly free.
        const hold = clamp(0.2 - 0.09 * i, 0.004, 0.2);
        hanging
          .copy(restDirections[i - 1])
          .applyQuaternion(hair.rotation)
          .applyQuaternion(world);
        offset.subVectors(position, from).normalize().lerp(hanging, hold).normalize();
        position.copy(from).addScaledVector(offset, TAIL_STEP);
        for (const { center, radius } of balls) {
          const reach = radius + 0.02;
          if (position.distanceToSquared(center) > reach * reach) continue;
          position.sub(center).setLength(reach).add(center);
        }
      }
    }
  }
}
