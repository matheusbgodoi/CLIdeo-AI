/**
 * The glasshouse studio from inside: golden town seen through the glass wall, cream iron mullions, the open window
 * on the left where the notes come in, wooden shelves of pots on the right (the dormant robot sits on the lower one),
 * hanging plants, and her workbench in front. Painted as multiplane plates at the rest framing of shot 2; plates
 * are larger than the frame (x −210 … 1290, y −500 … 2100) so later shots can push in or pull back.
 */
import {
  Ctx, Surface, cached, clump, shapes, mottle, streaks, rgba, GOLD, glow, Rand, hangingStrand, ink, Poly, path, Cam,
  plane, blurred, TAU, Leafage, townRow, drawDeck, smooth, cel,
} from "../../../lib/anime";
import { drawPot } from "../cast/props";
import { goldenSky, goldenDeck, farHills, W, H } from "./sets";

export const PX = -210;
export const PY = -500;
export const PW = 1500;
export const PH = 2600;

/** Rest-frame landmarks of the set. */
export const SET = {
  herPelvis: [440, 1440] as [number, number],
  herScale: 2.3,
  benchBack: 1235,
  benchFront: 1600,
  pot: [448, 1352] as [number, number],
  phone: [835, 1505] as [number, number],
  shelfY: 905,
  shelfX0: 700,
  botSeat: [945, 905] as [number, number],
  botScale: 0.12,
  window: { x0: -20, x1: 300, y0: 280, y1: 1040 },
  vent: [900, -260] as [number, number],
};

export const K = { outside: 0.35, glass: 0.6, shelves: 0.82, her: 1, bench: 1.08, fg: 1.45 };

export const LEAF_IN: Leafage = { deep: "#16301f", shade: "#22462f", mid: "#336839", light: "#5b9145", sun: "#a6bd57", glint: "#dfe491" };

/** Outside through the glass: sky, clouds and the hazy town. */
export function outsidePlate(): Surface {
  return cached("int-outside", PW, PH, (ctx) => {
    ctx.drawImage(goldenSky(), 0, -900, PW, 2600 * (PW / 1400));
    drawDeck(ctx, goldenDeck(), 0, 50, -900);
    ctx.drawImage(farHills("int", PW, 240), 0, 1440);
    const row = townRow({ key: "int-row", w: PW, h: 300, base: 220, scale: 80, haze: 0.42, litProb: 0.3, greenery: 1, trees: 0.4 });
    ctx.drawImage(row, 0, 1500);
    const row2 = townRow({ key: "int-row2", w: PW, h: 420, base: 300, scale: 130, haze: 0.28, litProb: 0.35, greenery: 1, trees: 0.4 });
    ctx.drawImage(row2, 0, 1640);
    glow(ctx, 1350, 1500, 900, GOLD.sun, 0.55);
  });
}

/** The glass wall and roof: mullions, glass tint and sheen, the knee wall; the open window has no glass. */
export function glassPlate(): Surface {
  return cached("int-glass", PW, PH, (ctx) => {
    const ox = -PX;
    const oy = -PY;
    const win = SET.window;
    const kneeTop = 1090 + oy;
    // glass tint everywhere except the open window
    ctx.save();
    const tint = new Path2D();
    tint.rect(0, 0, PW, kneeTop);
    tint.rect(win.x0 + ox, win.y0 + oy, win.x1 - win.x0, win.y1 - win.y0);
    ctx.clip(tint, "evenodd");
    ctx.fillStyle = rgba("#9cc2bd", 0.22);
    ctx.fillRect(0, 0, PW, kneeTop);
    ctx.fillStyle = rgba("#ffffff", 0.1);
    for (const [sx, sw] of [[120, 90], [260, 30], [700, 140], [880, 40], [1250, 110]] as [number, number][]) {
      ctx.beginPath();
      ctx.moveTo(sx, 0);
      ctx.lineTo(sx + sw, 0);
      ctx.lineTo(sx + sw - 700, kneeTop);
      ctx.lineTo(sx - 700, kneeTop);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
    const frame = "#efe2cc";
    const inkC = "#4a3024";
    const bar = (ax: number, ay: number, bx: number, by: number, wd: number) => {
      ctx.lineCap = "butt";
      ctx.strokeStyle = inkC;
      ctx.lineWidth = wd + 4;
      ctx.beginPath();
      ctx.moveTo(ax, ay);
      ctx.lineTo(bx, by);
      ctx.stroke();
      ctx.strokeStyle = frame;
      ctx.lineWidth = wd;
      ctx.stroke();
      ctx.strokeStyle = rgba("#b49c94", 0.9);
      ctx.lineWidth = wd * 0.3;
      ctx.beginPath();
      ctx.moveTo(ax - wd * 0.3, ay);
      ctx.lineTo(bx - wd * 0.3, by);
      ctx.stroke();
    };
    // vertical mullions and transoms of the back wall
    for (let x = -150; x <= 1350; x += 160) bar(x + ox, 220 + oy, x + ox, kneeTop, 14);
    bar(0, 1040 + oy, PW, 1040 + oy, 16);
    bar(0, 280 + oy, PW, 280 + oy, 18);
    // roof: rafters leaning towards the ridge, the ridge beam
    for (let x = -200; x <= 1400; x += 200) bar(x + ox, 280 + oy, x * 0.78 + 120 + ox, -420 + oy, 16);
    bar(0, -420 + oy, PW, -420 + oy, 22);
    bar(0, -80 + oy, PW, -80 + oy, 12);
    // the open window pane, swung inwards on its left hinge
    const pane: Poly = [[win.x0 + ox, win.y0 + oy], [win.x0 + 150 + ox, win.y0 - 40 + oy], [win.x0 + 150 + ox, win.y1 + 50 + oy], [win.x0 + ox, win.y1 + oy]];
    ctx.fillStyle = rgba("#bcd6d0", 0.4);
    ctx.fill(path(pane));
    ctx.strokeStyle = inkC;
    ctx.lineWidth = 18;
    ctx.stroke(path(pane));
    ctx.strokeStyle = frame;
    ctx.lineWidth = 12;
    ctx.stroke(path(pane));
    // knee wall (plaster) under the glass
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, kneeTop, PW, 400);
    ctx.fillStyle = "#e6cfae";
    ctx.fill();
    ctx.clip();
    mottle(ctx, 0, kneeTop, PW, 400, "#c9a888", 0.3, 50, "int-knee");
    streaks(ctx, 0, kneeTop, PW, 400, "#fff3dc", "#a88a74", 0.16, "int-knee-s", Math.PI / 2, 0.8);
    const g = ctx.createLinearGradient(0, kneeTop, 0, kneeTop + 300);
    g.addColorStop(0, rgba("#7a5a62", 0.35));
    g.addColorStop(1, rgba("#7a5a62", 0.0));
    ctx.fillStyle = g;
    ctx.fillRect(0, kneeTop, PW, 300);
    ctx.restore();
    ctx.fillStyle = GOLD.terracotta;
    ctx.fillRect(0, kneeTop - 12, PW, 16);
  });
}

/** Shelves, pots and hanging plants (right side), a tall plant in the back-left corner. */
export function shelfPlate(): Surface {
  return cached("int-shelves", PW, PH, (ctx) => {
    const ox = -PX;
    const oy = -PY;
    const r = new Rand("int-shelves");
    // tall leafy plant in a big pot, back left (behind the window's right edge)
    const tall = clump({ key: "int-tall", w: 420, h: 640, spheres: [...shapes.crown(210, 260, 190, "int-tall", 7), ...shapes.bush(210, 630, 300, 360, "int-tallb", 4)], palette: LEAF_IN, leaf: 22, flowers: 0 });
    ctx.drawImage(tall, -60 + ox - 210, 480 + oy);
    // shelves
    const plank = (y: number, x0: number, x1: number) => {
      ctx.fillStyle = "#8a5a3a";
      ctx.fillRect(x0 + ox, y + oy, x1 - x0, 26);
      ctx.fillStyle = "#c48a5c";
      ctx.fillRect(x0 + ox, y + oy, x1 - x0, 7);
      ctx.fillStyle = rgba("#3a2014", 0.35);
      ctx.fillRect(x0 + ox, y + 26 + oy, x1 - x0, 14);
      for (const bx of [x0 + 60, x1 - 120]) {
        ctx.fillStyle = "#5e3a26";
        ctx.beginPath();
        ctx.moveTo(bx + ox, y + 26 + oy);
        ctx.lineTo(bx + 40 + ox, y + 26 + oy);
        ctx.lineTo(bx + 4 + ox, y + 90 + oy);
        ctx.closePath();
        ctx.fill();
      }
      ink(ctx, [[x0 + ox, y + oy], [x1 + ox, y + oy], [x1 + ox, y + 26 + oy], [x0 + ox, y + 26 + oy]], { width: 2.5, color: "#3b2216", seed: `plank${y}`, step: 6 });
    };
    plank(520, 640, 1300);
    plank(SET.shelfY, SET.shelfX0, 1300);
    // pots on the upper shelf
    const upper = [690, 800, 905, 1030, 1150, 1250];
    upper.forEach((x, i) => drawPot(ctx, x + ox, 520 + oy, r.range(70, 100), `up${i}`, -0.75, LEAF_IN));
    // pots on the lower shelf (leaving room for the robot at x ≈ 1010)
    drawPot(ctx, 740 + ox, SET.shelfY + oy, 92, "lo0", -0.75, LEAF_IN);
    drawPot(ctx, 830 + ox, SET.shelfY + oy, 64, "lo1", -0.75, LEAF_IN);
    drawPot(ctx, 1160 + ox, SET.shelfY + oy, 104, "lo2", -0.75, LEAF_IN);
    // hanging plants from the roof beams
    const pal = LEAF_IN;
    for (const [hx, len] of [[80, 330], [560, 260], [1150, 300]] as [number, number][]) {
      ctx.strokeStyle = "#6b4a36";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(hx + ox - 40, -80 + oy);
      ctx.lineTo(hx + ox, 40 + oy);
      ctx.lineTo(hx + ox + 40, -80 + oy);
      ctx.stroke();
      drawPot(ctx, hx + ox, 90 + oy, 90, null);
      const c = clump({ key: `hang-${hx}`, w: 220, h: 160, spheres: shapes.bush(110, 150, 200, 140, `hang-${hx}`, 4), palette: pal, leaf: 14 });
      ctx.drawImage(c, hx + ox - 110, 90 + oy - 74 - 120);
      for (let i = 0; i < 6; i++) hangingStrand(ctx, hx + ox - 60 + i * 24, 70 + oy, len * r.range(0.6, 1), 18, pal, `hs-${hx}-${i}`);
    }
  });
}

/** The workbench: worn wood top seen from a little above, plank front, static props. */
export function benchPlate(): Surface {
  return cached("int-bench", PW, 1100, (ctx) => {
    const ox = -PX;
    // plate y origin = benchBack − 300 (see drawBench)
    const by = 300;
    const fy = by + (SET.benchFront - SET.benchBack);
    // top surface
    ctx.fillStyle = "#b98458";
    ctx.fillRect(0, by, PW, fy - by);
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, by, PW, fy - by);
    ctx.clip();
    streaks(ctx, 0, by, PW, fy - by, "#e2ae7c", "#7a4a2e", 0.5, "bench-top", 0.01, 5);
    for (let y = by + 70; y < fy; y += 92) {
      ctx.fillStyle = rgba("#5a3220", 0.45);
      ctx.fillRect(0, y, PW, 3);
      ctx.fillStyle = rgba("#f0c08c", 0.35);
      ctx.fillRect(0, y + 3, PW, 2);
    }
    const lg = ctx.createLinearGradient(0, by, 0, fy);
    lg.addColorStop(0, rgba("#4a2a1a", 0.25));
    lg.addColorStop(1, rgba("#ffd9a0", 0.12));
    ctx.fillStyle = lg;
    ctx.fillRect(0, by, PW, fy - by);
    ctx.restore();
    ctx.fillStyle = "#e9b886";
    ctx.fillRect(0, fy - 6, PW, 6);
    // front planks
    ctx.fillStyle = "#7a4c30";
    ctx.fillRect(0, fy, PW, 1100 - fy);
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, fy, PW, 1100 - fy);
    ctx.clip();
    streaks(ctx, 0, fy, PW, 1100 - fy, "#a87048", "#4a2a1a", 0.45, "bench-front", 0, 2);
    for (let y = fy + 120; y < 1100; y += 130) {
      ctx.fillStyle = rgba("#3a2014", 0.5);
      ctx.fillRect(0, y, PW, 5);
    }
    const g = ctx.createLinearGradient(0, fy, 0, fy + 300);
    g.addColorStop(0, rgba("#2a160c", 0.0));
    g.addColorStop(1, rgba("#2a160c", 0.35));
    ctx.fillStyle = g;
    ctx.fillRect(0, fy, PW, 1100 - fy);
    ctx.restore();
    ink(ctx, [[0, fy], [PW, fy]], { width: 3, color: "#3b2216", closed: false, taper: false, seed: "bench-edge", step: 8 });
    // static props on the bench
    const r = new Rand("bench-props");
    drawPot(ctx, 90 + ox, by + 190, 130, null);
    drawPot(ctx, 90 + ox, by + 128, 116, null);
    // two of her handmade vases (glazed ceramics) and a watering can
    vase(ctx, 760 + ox, by + 120, 70, "#6f9fa0", "#4c7a7c");
    vase(ctx, 690 + ox, by + 105, 52, "#e9d8bd", "#bfa88c");
    drawPot(ctx, 1000 + ox, by + 150, 96, "b-succ", -0.75, LEAF_IN);
    drawPot(ctx, 1150 + ox, by + 260, 150, "b-fern", -0.75, LEAF_IN);
    // soil heap and a trowel by the working pot
    const sx = SET.pot[0] + ox - 190;
    const sy = by + 170;
    ctx.fillStyle = "#4a3022";
    ctx.beginPath();
    ctx.ellipse(sx, sy, 110, 34, 0, Math.PI, TAU);
    ctx.fill();
    for (let i = 0; i < 60; i++) {
      ctx.fillStyle = r.chance(0.5) ? "#5e3d2a" : "#38241a";
      ctx.beginPath();
      ctx.arc(sx + r.range(-110, 110), sy - r.range(0, 28) + r.range(0, 12), r.range(2, 6), 0, TAU);
      ctx.fill();
    }
    ctx.save();
    ctx.translate(sx + 70, sy + 110);
    ctx.rotate(-0.4);
    ctx.fillStyle = "#9fa6a8";
    ctx.beginPath();
    ctx.ellipse(0, 0, 46, 20, 0, 0, TAU);
    ctx.fill();
    ctx.fillStyle = "#8a5a3a";
    ctx.fillRect(40, -8, 90, 16);
    ctx.strokeStyle = "#3b2216";
    ctx.lineWidth = 2.5;
    ctx.strokeRect(40, -8, 90, 16);
    ctx.beginPath();
    ctx.ellipse(0, 0, 46, 20, 0, 0, TAU);
    ctx.stroke();
    ctx.restore();
  });
}

function vase(ctx: Ctx, x: number, y: number, w: number, glaze: string, shade: string): void {
  const h = w * 1.5;
  const body: Poly = [[-w * 0.18, -h], [w * 0.18, -h], [w * 0.16, -h * 0.82], [w * 0.5, -h * 0.45], [w * 0.42, -h * 0.08], [w * 0.28, 0], [-w * 0.28, 0], [-w * 0.42, -h * 0.08], [-w * 0.5, -h * 0.45], [-w * 0.16, -h * 0.82]];
  ctx.save();
  ctx.translate(x, y);
  const p = smooth(body, true, 0.8);
  cel(ctx, p, { base: glaze, shade, shadeDepth: w * 0.16, rim: "#fff4e2", rimWidth: w * 0.05, light: -0.75 });
  ink(ctx, body, { width: 2.4, color: "#3b2216", seed: `vase${x}`, step: 3 });
  ctx.restore();
}

/** Draw the bench plate in rest coords. */
export function drawBench(ctx: Ctx): void {
  ctx.drawImage(benchPlate(), PX, SET.benchBack - 300);
}

/** Foreground leaves at the frame edges (out of focus). */
export function fgPlate(): Surface {
  const sharp = cached("int-fg", PW, PH, (ctx) => {
    const ox = -PX;
    const oy = -PY;
    const pal: Leafage = { deep: "#132a1c", shade: "#1d3a28", mid: "#2c5538", light: "#4c7d43", sun: "#93ae55", glint: "#cbd96c" };
    const a = clump({ key: "int-fg-a", w: 520, h: 520, spheres: shapes.crown(260, 260, 240, "int-fg-a", 6), palette: pal, leaf: 46 });
    ctx.drawImage(a, -200 + ox, 1560 + oy);
    const b = clump({ key: "int-fg-b", w: 460, h: 420, spheres: shapes.crown(230, 210, 200, "int-fg-b", 6), palette: pal, leaf: 44 });
    ctx.drawImage(b, 900 + ox, -120 + oy);
    const c = clump({ key: "int-fg-c", w: 620, h: 520, spheres: shapes.bush(310, 516, 600, 500, "int-fg-c", 6), palette: pal, leaf: 48 });
    ctx.drawImage(c, 820 + ox, 1580 + oy);
    drawPot(ctx, 1060 + ox, 2150 + oy, 300, null);
  });
  return blurred("int-fg", sharp, 7, 0);
}

/** Paint the static interior behind the characters for a camera (outside → glass → shelves). */
export function drawInteriorBack(ctx: Ctx, cam: Cam, opts: { blur?: number } = {}): void {
  const b = opts.blur ?? 0;
  const o = b > 0 ? blurred("int-outside", outsidePlate(), b * 1.6, 0) : outsidePlate();
  const g = b > 0 ? blurred("int-glass", glassPlate(), b, 0) : glassPlate();
  const s = b > 0 ? blurred("int-shelves", shelfPlate(), b * 0.8, 0) : shelfPlate();
  plane(ctx, cam, K.outside, W, H, () => ctx.drawImage(o, PX, PY));
  plane(ctx, cam, K.glass, W, H, () => ctx.drawImage(g, PX, PY));
  // warm sun pouring through the glass from the upper right
  plane(ctx, cam, K.glass, W, H, () => {
    ctx.save();
    ctx.globalCompositeOperation = "screen";
    const gr = ctx.createLinearGradient(1300, -200, 200, 1400);
    gr.addColorStop(0, rgba("#ffd790", 0.35));
    gr.addColorStop(1, rgba("#ffd790", 0));
    ctx.fillStyle = gr;
    ctx.fillRect(PX, PY, PW, PH);
    ctx.restore();
  });
  plane(ctx, cam, K.shelves, W, H, () => {
    ctx.drawImage(s, PX, PY);
    // the room is in warm shade below the bright glass
    const g = ctx.createLinearGradient(0, 400, 0, 1500);
    g.addColorStop(0, rgba("#5a3a3a", 0));
    g.addColorStop(1, rgba("#5a3a3a", 0.32));
    ctx.fillStyle = g;
    ctx.fillRect(PX, 400, PW, PH);
  });
}

/** Slanted sunbeams across the room with dust (screen space, after the characters). */
export function sunBeams(ctx: Ctx, alpha = 1): void {
  ctx.save();
  ctx.globalCompositeOperation = "screen";
  for (const [x, w, a] of [[980, 170, 0.16], [760, 90, 0.11], [1180, 110, 0.12]] as [number, number, number][]) {
    const g = ctx.createLinearGradient(x, 0, x - 700, 1700);
    g.addColorStop(0, rgba("#ffe2a8", a * alpha));
    g.addColorStop(1, rgba("#ffe2a8", 0));
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(x, -50);
    ctx.lineTo(x + w, -50);
    ctx.lineTo(x + w - 760, 1800);
    ctx.lineTo(x - 760, 1800);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}
