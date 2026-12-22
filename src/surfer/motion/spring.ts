import type { Vector3 } from 'three';

// Damped spring toward a moving target, exact for a target held during dt: stable at any frame rate.
// `frequency` in rad/s, `damping` below 1 overshoots.
export class Spring {
  velocity = 0;

  constructor(
    public value: number,
    private readonly frequency: number,
    private readonly damping: number,
  ) {}

  update(target: number, dt: number): number {
    const offset = this.value - target;
    const decay = Math.exp(-this.damping * this.frequency * dt);
    const swing = this.frequency * Math.sqrt(1 - this.damping * this.damping);
    const cos = Math.cos(swing * dt);
    const sin = Math.sin(swing * dt);
    const start = (this.velocity + this.damping * this.frequency * offset) / swing;
    this.value = target + decay * (offset * cos + start * sin);
    this.velocity =
      decay *
      (this.velocity * cos -
        ((this.velocity * this.damping * this.frequency + this.frequency ** 2 * offset) / swing) *
          sin);
    return this.value;
  }

  reset(value: number): void {
    this.value = value;
    this.velocity = 0;
  }
}

export class VectorSpring {
  private readonly axes: [Spring, Spring, Spring];

  constructor(value: Vector3, frequency: number, damping: number) {
    const axis = (start: number) => new Spring(start, frequency, damping);
    this.axes = [axis(value.x), axis(value.y), axis(value.z)];
  }

  update(target: Vector3, dt: number, out: Vector3): Vector3 {
    const [x, y, z] = this.axes;
    return out.set(x.update(target.x, dt), y.update(target.y, dt), z.update(target.z, dt));
  }

  distanceTo({ x, y, z }: Vector3): number {
    const [a, b, c] = this.axes;
    return Math.hypot(a.value - x, b.value - y, c.value - z);
  }

  reset(value: Vector3): void {
    this.axes[0].reset(value.x);
    this.axes[1].reset(value.y);
    this.axes[2].reset(value.z);
  }
}
