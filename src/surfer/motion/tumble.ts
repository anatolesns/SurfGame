import { face, type Stance } from './stance';

// Limbs loose and out of phase, as if shaken by the water.
export function tumbleStance(out: Stance, time: number): void {
  const wave = (speed: number, phase: number) => Math.sin(time * speed + phase);
  out.pelvis.set(-0.05, 0.62, 0);
  face(out.hips, 30 + 14 * wave(4.1, 0), 22 + 18 * wave(5.3, 1), 12 * wave(4.7, 2));
  face(out.chest, 40 + 26 * wave(4.6, 0.8), 18 + 26 * wave(5.1, 2.1), 22 * wave(4.3, 3));
  face(out.head, 58 + 24 * wave(5.2, 1.7), 4 + 20 * wave(4.4, 3.2), 14 * wave(5.6, 0.4));
  out.arms.forEach((arm, i) => {
    const side = i === 0 ? 1 : -1;
    const phase = i * 2.4;
    arm.upper
      .set(side * 0.75, 0.42 + 0.6 * wave(5.7, phase), 0.25 + 0.65 * wave(4.9, phase + 1.2))
      .normalize();
    arm.fore
      .set(side * 0.45, 0.6 + 0.6 * wave(6.3, phase - 0.7), 0.5 * wave(5.3, phase + 0.4))
      .normalize();
    arm.palm.set(0.2 * side, -0.6, 0.7).normalize();
    arm.elbow.set(side * 0.2, -0.8, -0.5).normalize();
    arm.grip = -0.9;
    arm.wrist = 0;
    arm.hold = 0;
  });
  out.legs.forEach((leg, i) => {
    const side = i === 0 ? 1 : -1;
    const phase = i * 2.7 + 0.6;
    leg.ankle.set(
      side * (0.36 + 0.12 * wave(4.3, phase)),
      0.12 + 0.2 * wave(5.1, phase + 1),
      -0.12 + 0.34 * wave(4.7, phase),
    );
    face(leg.foot, 20 + side * 20, 34 + 20 * wave(5.9, phase), 0);
    leg.knee.set(side * 0.55, 0.25, 0.8).normalize();
  });
}
