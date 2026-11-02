// =====================================================================
//  SCENES: calendario. Page coords 1230x600; TT on 2s.
// =====================================================================
const PAD = { x: 405, y: 120, w: 420, h: 400 };
const YEARS = ['2030', '2029', '2028', '2027'];
const FLIP_D = 0.32;
// flip i (1..3) brings YEARS[i] down over YEARS[i-1]; the last one lands on the spoken "2027"
const flipStart = (i) => { const cu = TIMELINE.cues; return i < 3 ? cu.flip + (i - 1) * cu.flipStep : cu.y2027 - FLIP_D; };

// one calendar sheet: header strip, the year, a row of day boxes; drawn in a y-squash k (1 = flat on the pad)
function calendarSheet(year, k, o = {}) {
  const { key = 'sh', yearReveal = 1, outline = 1, back = false } = o;
  const { x, y, w, h } = PAD;
  ctx.save(); ctx.translate(0, y); ctx.scale(1, k); ctx.translate(0, -y);
  const body = sketchBox(x, y, w, h, 16, 0.02);
  gfill(body, back ? SK.cream : SK.sheet, { key: key + 'f', off: [0, 0] });
  if (back) ghatch(x + 10, y + 10, x + w - 10, y + h - 10, { ang: 0.9, gap: 16, col: SK.graphL, w: 2, a: 0.6, key: key + 'bh' });
  gline(closeP(body), { key: key + 'o', w: 4.5, part: outline });
  if (!back) {
    // the header strip: the hero's terracotta, scribbled
    const hd = [[x + 4, y + 4], [x + w - 4, y + 4], [x + w - 4, y + 78], [x + 4, y + 78]];
    if (outline >= 1) scribbleFill(hd, SK.terra, { key: key + 'hd', gap: 10, w: 4, a: 0.9, base: 0.5 });
    gline([[x, y + 80], [x + w, y + 80]], { key: key + 'hl', w: 3.5, part: outline });
    // the year
    if (yearReveal > 0) handLetter(year, x + w / 2, y + 240, 138, { face: 'marker', col: SK.ink, key: key + 'yr' + year, reveal: yearReveal });
    // a row of day boxes
    if (outline >= 1) for (let i = 0; i < 7; i++) {
      const bx = x + 34 + i * 52;
      gpencil(closeP(sketchBox(bx, y + 300, 40, 34, 4, 0.05)), { key: key + 'd' + i, w: 2, a: 0.6, passes: 1 });
      gpencil(closeP(sketchBox(bx, y + 344, 40, 34, 4, 0.05)), { key: key + 'e' + i, w: 2, a: 0.6, passes: 1 });
    }
  }
  ctx.restore();
}

// the spiral rings on top of the pad
function rings(part) {
  for (let i = 0; i < 6; i++) {
    const rx = PAD.x + 50 + i * 64, ry = PAD.y;
    gline(loopPts(rx, ry, 11, 22, 0.05, -2.2, 24), { key: 'rg' + i, w: 4, part: clamp(part * 6 - i), second: false });
  }
}

// future doodles around 2030: a rocket, a flying car, a robot head, a "?"
function futureDoodles(k, nope) {
  if (k <= 0) return;
  const a = 1 - 0.7 * nope, o = { w: 3, a, passes: 1 };
  // rocket, top right
  ctx.save(); ctx.translate(1040, 170 - 18 * EZ.o3(k)); ctx.rotate(0.5);
  gpencil(closeP([[0, -62], [22, -22], [22, 34], [-22, 34], [-22, -22]]), { ...o, key: 'rk', part: k });
  gpencil(closeP([[-22, 10], [-40, 40], [-22, 34]]), { ...o, key: 'rkf1', part: k });
  gpencil(closeP([[22, 10], [40, 40], [22, 34]]), { ...o, key: 'rkf2', part: k });
  gpencil(loopPts(0, -8, 9, 9, 0.1), { ...o, key: 'rkw', part: k });
  if (k >= 1 && nope < 1) gpencil([[-10, 40], [0, 70 + 8 * Math.sin(B * 2)], [10, 40]], { ...o, key: 'rkfl' });
  ctx.restore();
  // flying car, left
  ctx.save(); ctx.translate(195, 190);
  gpencil(closeP(sketchBox(-70, -22, 140, 44, 18, 0.04)), { ...o, key: 'car', part: k });
  gpencil(closeP([[-34, -22], [-18, -50], [26, -50], [40, -22]]), { ...o, key: 'carw', part: k });
  gpencil(loopPts(-42, 30, 14, 8, 0.1), { ...o, key: 'cw1', part: k });
  gpencil(loopPts(42, 30, 14, 8, 0.1), { ...o, key: 'cw2', part: k });
  for (let i = 0; i < 3; i++) gpencil([[96, -14 + i * 14], [140 + 10 * (i % 2), -14 + i * 14]], { ...o, key: 'cs' + i, part: k });
  ctx.restore();
  // robot head, bottom left
  ctx.save(); ctx.translate(200, 430);
  gpencil(closeP(sketchBox(-46, -40, 92, 80, 10, 0.04)), { ...o, key: 'rb', part: k });
  gpencil(loopPts(-18, -6, 10, 10, 0.1), { ...o, key: 'rbe1', part: k });
  gpencil(loopPts(18, -6, 10, 10, 0.1), { ...o, key: 'rbe2', part: k });
  gpencil([[-20, 22], [20, 22]], { ...o, key: 'rbm', part: k });
  gpencil([[0, -40], [0, -64]], { ...o, key: 'rba', part: k });
  gpencil(loopPts(0, -70, 6, 6, 0.1), { ...o, key: 'rbb', part: k });
  ctx.restore();
  if (k >= 1) handLetter('?', 1040, 455, 110, { face: 'marker', col: SK.graph, key: 'q', a });
  // "nem precisa disso": scribbled out in graphite
  if (nope > 0) {
    [[195, 175, 230, 120], [1040, 165, 150, 170], [200, 425, 140, 140], [1040, 420, 90, 110]].forEach(([cx, cy, w, h], i) => {
      ctx.save(); ctx.beginPath(); ctx.rect(cx - w / 2, cy - h / 2, w * clamp(nope * 1.6 - i * 0.15), h); ctx.clip();
      graphiteScribble(cx, cy, w, h, 'nope' + i);
      ctx.restore();
    });
  }
}

function sceneCalendar() {
  const cu = TIMELINE.cues;
  sketchPage({ grid: 'dots' });
  [[70, 70, 0], [1165, 545, 1]].forEach(([x, y, i]) => doodleStar(x, y, 16 + 5 * ((B + i) % 3 === 0), 'mstar' + i, { w: 3 }));

  const drawK = ev(cu.draw, 1.6);
  const { x, y, w, h } = PAD;
  // the hop on 2027
  const hop = Math.sin(Math.PI * ev(cu.y2027, 0.24));
  ctx.save(); ctx.translate(x + w / 2, y + h); ctx.scale(1 + 0.05 * hop, 1 - 0.06 * hop); ctx.translate(-(x + w / 2), -(y + h));

  // the pad's shadow and the edges of the sheets below
  smudge(x + w / 2 + 14, y + h + 22, w * 0.55, 18, 0.22, 0);
  for (let i = 3; i >= 1; i--) gpencil(closeP(sketchBox(x + i * 5, y + i * 6, w, h, 16, 0.02)), { key: 'under' + i, w: 2, a: 0.55 * drawK, passes: 1, part: drawK });

  // which year is settled on the pad, and which (if any) is falling onto it
  let settled = 0, falling = 0, u = 0;
  for (let i = 1; i <= 3; i++) {
    const s = flipStart(i);
    if (TT >= s + FLIP_D) settled = i;
    else if (TT >= s) { falling = i; u = ev(s, FLIP_D); }
  }
  const yearReveal = settled === 0 ? ev(cu.y2030 - 0.06, 0.3) : 1;
  calendarSheet(YEARS[settled], 1, { key: 'base' + settled, outline: drawK, yearReveal });

  // a sheet coming back over the binding: its back above the rings, then its face swinging down
  if (falling) {
    if (u < 0.45) {
      const k = 0.42 * (1 - u / 0.45);
      ctx.save(); ctx.translate(0, y); ctx.scale(1, -1); ctx.translate(0, -y);
      calendarSheet('', k, { key: 'back' + falling, back: true });
      ctx.restore();
    } else {
      const k = EZ.o3((u - 0.45) / 0.55);
      smudge(x + w / 2, y + h * k + 8, w * 0.48, 14, 0.25 * k, 0);
      calendarSheet(YEARS[falling], Math.max(0.02, k), { key: 'fall' + falling });
    }
  }
  rings(drawK);
  ctx.restore();

  // 2030: future doodles, scribbled out on "nem precisa disso"
  if (TT < cu.y2027) futureDoodles(ev(cu.y2030 + 0.1, 0.45), TT < cu.flip + 0.4 ? ev(cu.nope, 0.5) : 1);

  // 2027: circled red, "daqui 1 ano!" with an arrow
  if (TT >= cu.y2027 - 0.02) {
    const cx = x + w / 2, cy = y + 196;
    gline(loopPts(cx, cy - 10, 190, 88, 0.14), { key: 'ring27', w: 6, col: SK.red, part: ev(cu.y2027 + 0.02, 0.24), second: false });
    for (let i = 0; i < 3; i++) sparkle(cx - 250 + i * 250, cy - 130 + (i % 2) * 30, 24, ev(cu.y2027 + 0.05 * i, 0.5), 'spk' + i);
    const nx = 1045, ny = 330, k = ev(cu.y2027 + 0.12, 0.4);
    highlight(nx - 84, nx + 90, ny + 8, 50, ev(cu.y2027 + 0.45, 0.2));
    handLetter('daqui', nx, ny - 56, 66, { face: 'hand', col: SK.ink, key: 'nq', reveal: k });
    handLetter('1 ano!', nx, ny + 26, 84, { face: 'marker', col: SK.ink, key: 'na', reveal: ev(cu.y2027 + 0.25, 0.3) });
    arrowPencil([[nx - 90, ny + 70], [nx - 150, ny + 95], [x + w + 18, y + 230]], ev(cu.y2027 + 0.4, 0.25), { key: 'arw27' });
  }

  // the pencil: draws the pad, then writes 2030, then leaves
  let tip = null;
  if (drawK > 0 && drawK < 1) { const P = closeP(sketchBox(x, y, w, h, 16, 0.02)); tip = writeEnd(P, drawK); }
  else if (TT >= cu.y2030 - 0.06 && TT < cu.y2030 + 0.3) tip = [x + w / 2 - 150 + 300 * yearReveal, y + 220];
  if (tip) pencilTool(tip[0], tip[1], -0.75 + 0.08 * Math.sin(B * 1.7), 0.9);
}
