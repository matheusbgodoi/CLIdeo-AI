/**
 * The comment notes inside the studio (film time, rest coordinates of the her-plane): they drift in through the
 * open window, swirl around her and settle into a growing pile on the bench. Shots 2, 3 and 5 read the same swarm,
 * so the pile the robot sweeps up in shot 5 is the pile that grew in shots 2–3.
 */
import { Rand, ease, span, snoise1 } from "../../../lib/anime";
import { NoteKind, notePile } from "../cast/props";

export const SWARM = {
  entry: [130, 640] as [number, number],
  centre: [470, 860] as [number, number],
  pile: [640, 1470] as [number, number],
  count: 44,
  first: 3.6,
  gap: 0.075,
};

/** Phone buzz times (film seconds). */
export const BUZZES = [3.25, 3.62, 4.0, 4.36, 4.72, 5.08, 5.4, 5.7, 6.0, 6.3, 6.62];

export interface NoteState {
  x: number;
  y: number;
  rot: number;
  kind: NoteKind;
  /** 1 = in front of her, 0 = behind */
  front: boolean;
  size: number;
  landed: boolean;
  i: number;
}

interface Plan {
  t0: number;
  inDur: number;
  orbit: number;
  fall: number;
  th0: number;
  w: number;
  rx: number;
  ry: number;
  kind: NoteKind;
  ph: number;
}

let PLANS: Plan[] | null = null;
function plans(): Plan[] {
  if (PLANS) return PLANS;
  const r = new Rand("swarm");
  PLANS = Array.from({ length: SWARM.count }, (_, i) => ({
    t0: SWARM.first + i * SWARM.gap + r.range(-0.03, 0.03),
    inDur: r.range(0.45, 0.7),
    orbit: r.range(0.7, 1.5),
    fall: r.range(0.35, 0.55),
    th0: r.range(-0.6, 0.6) + Math.PI,
    w: r.range(2.2, 3.6),
    rx: r.range(240, 380),
    ry: r.range(180, 300),
    kind: r.chance(0.55) ? "heart" : "bubble",
    ph: r.range(0, 10),
  }));
  return PLANS;
}

const PILE = () => notePile("bench-pile", SWARM.count, SWARM.pile[0], SWARM.pile[1], 170);

/** Every note visible at film time T, in rest coordinates. */
export function swarmAt(T: number): NoteState[] {
  const out: NoteState[] = [];
  const pile = PILE();
  plans().forEach((p, i) => {
    if (T < p.t0) return;
    const tIn = p.t0 + p.inDur;
    const tOrb = tIn + p.orbit;
    const tLand = tOrb + p.fall;
    const orbitAt = (t: number): [number, number, number] => {
      const th = p.th0 + p.w * (t - tIn);
      return [SWARM.centre[0] + Math.cos(th) * p.rx, SWARM.centre[1] + Math.sin(th) * p.ry * 0.55 - 60 + snoise1(t * 1.3 + p.ph, 2) * 30, th];
    };
    let x: number;
    let y: number;
    let front = true;
    let landed = false;
    let rot = snoise1(T * 1.1 + p.ph, 7) * 0.7;
    if (T < tIn) {
      const k = ease.outCubic(span(T, p.t0, tIn));
      const [ox, oy] = orbitAt(tIn);
      const sx = SWARM.entry[0] - 120 + snoise1(p.ph, 1) * 60;
      const sy = SWARM.entry[1] + snoise1(p.ph, 3) * 220;
      x = sx + (ox - sx) * k;
      y = sy + (oy - sy) * k - Math.sin(Math.PI * k) * 60;
    } else if (T < tOrb) {
      const [ox, oy, th] = orbitAt(T);
      x = ox;
      y = oy;
      front = Math.sin(th) > -0.2;
    } else if (T < tLand) {
      const k = ease.inQuad(span(T, tOrb, tLand));
      const [ox, oy] = orbitAt(tOrb);
      x = ox + (pile[i].x - ox) * k;
      y = oy + (pile[i].y - oy) * k;
      rot = rot * (1 - k) + pile[i].rot * k;
    } else {
      x = pile[i].x;
      y = pile[i].y;
      rot = pile[i].rot;
      landed = true;
    }
    out.push({ x, y, rot, kind: p.kind, front, size: landed ? 50 : 46, landed, i });
  });
  return out;
}

/** Pile entries (rest coords) — the notes the robot sweeps up. */
export const pileNotes = PILE;
