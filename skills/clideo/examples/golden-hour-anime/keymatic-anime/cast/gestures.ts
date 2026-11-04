/** Reusable character actions. Keep fixes here so a new film cannot start from a rejected local pose. */
import { P, rotateAround } from '../../../lib/anime';
import { Arm, HerPose, herHead } from './creator';
import { drawCup } from './props';

/** A same-side, depth-foreshortened cup lift. Screen-right is the creator's LEFT arm. */
export function holdCoffee(p: HerPose, lift: number, t: number, sip = 0): HerPose {
  const width = 62, pitch = .7 * sip, height = width * .9 * (1 - .13 * pitch);
  const mouth = herHead(p, [0, 33]);
  const mouthLocal = rotateAround([(mouth[0] - p.x) / p.s, (mouth[1] - p.y) / p.s], [0, 0], -(p.lean ?? 0));
  const end: P = [mouthLocal[0] + 4 + .73 * width, mouthLocal[1] + 15 + .45 * height];
  const elbow: P = [70, -88 - 23 * lift];
  const wrist: P = [80 + (end[0] - 80) * lift, -118 + (end[1] + 118) * lift];
  const upperAngle = Math.atan2(elbow[0] - 50, elbow[1] + 163);
  const lowerAngle = Math.atan2(wrist[0] - elbow[0], wrist[1] - elbow[1]);
  p.armR = { a: upperAngle, b: Math.atan2(Math.sin(lowerAngle - upperAngle), Math.cos(lowerAngle - upperAngle)), elbowPoint: elbow, wristPoint: wrist, hand: 'cup', holdAngle: -Math.PI / 2, front: true };
  p.armL = { a: -.12, b: .08, hand: 'rest' };
  p.holdR = (c, g) => drawCup(c, g[0] - 4 - .73 * width, g[1] + 3 + .55 * height, width, t, .6, -.65, pitch);
  return p;
}

/** Target is the creator's fist centre, with space already reserved for the other character's knuckles. */
export function herFistBumpArm(pose: HerPose, side: -1 | 1, contact: P, amount: number): Arm {
  if (!Number.isFinite(amount) || amount < 0 || amount > 1 || !(pose.s > 0)) throw new RangeError('Fist bump requires a positive scale and an amount in [0, 1]');
  const target = rotateAround([(contact[0] - pose.x) / pose.s, (contact[1] - pose.y) / pose.s], [0, 0], -(pose.lean ?? 0));
  if (!target.every(Number.isFinite) || side * target[0] < 50) throw new RangeError('Fist bump contact must stay on the arm side of the body');
  // Author the projected joints instead of choosing the lowest 2-D IK solution.
  // The latter folds the upper arm inward at the start and end of this low greeting.
  const elbow: P = [side * (62 + 18 * amount), -88 - 3 * amount];
  const hand: P = [side * 68 + (target[0] - side * 68) * amount, -12 + (target[1] + 12) * amount];
  const dx = hand[0] - elbow[0], dy = hand[1] - elbow[1], reach = Math.hypot(dx, dy);
  if (side * dx < 0 || reach < 11 || reach > 85) throw new RangeError('Fist bump target exceeds the authored forearm reach; reposition the characters');
  const wrist: P = [hand[0] - 11 * dx / reach, hand[1] - 11 * dy / reach];
  const a = Math.atan2(elbow[0] - side * 50, elbow[1] + 163);
  const forearm = Math.atan2(dx, dy);
  return { a, b: Math.atan2(Math.sin(forearm - a), Math.cos(forearm - a)), elbowPoint: elbow, wristPoint: wrist, hand: 'grip', roundedElbow: true, front: true };
}
