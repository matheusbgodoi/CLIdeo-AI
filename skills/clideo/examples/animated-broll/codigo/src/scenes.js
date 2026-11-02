// =====================================================================
//  SCENES: codigo. Page coords 1230x600; TT on 2s.
// =====================================================================
const LAP = { x: 150, y: 110, w: 450, h: 300 };
const ROBOT = { x: 930, y: 330, s: 1 };
const CODE = [[0, 0.62], [1, 0.48], [1, 0.7], [2, 0.4], [1, 0.55], [0, 0.3]]; // [indent, length] per line

// the robot doodle (the hero): head, antenna, body, arms, legs; part 0..1 draws it, col > 0 scribbles it in
function robotDoodle(x, y, s, part, col, o = {}) {
  const { key = 'rb', mood = 'calm' } = o;
  ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
  const head = sketchBox(-58, -150, 116, 92, 16, 0.04), body = sketchBox(-72, -48, 144, 130, 18, 0.04);
  if (col > 0) {
    scribbleFill(body, SK.terra, { key: key + 'bf', part: col, gap: 10, w: 4, a: 0.92, base: 0.5 });
    scribbleFill(head, SK.terra, { key: key + 'hf', part: col, gap: 10, w: 4, a: 0.92, base: 0.5 });
  }
  gline(closeP(head), { key: key + 'h', w: 5, part: clamp(part * 4) });
  gline(closeP(body), { key: key + 'b', w: 5, part: clamp(part * 4 - 1) });
  gline([[0, -150], [0, -184]], { key: key + 'an', w: 4, part: clamp(part * 4 - 2) });
  gline(loopPts(0, -192, 9, 9, 0.1), { key: key + 'ab', w: 4, part: clamp(part * 4 - 2) });
  gline([[-72, -20], [-112, 30 + 6 * Math.sin(B)]], { key: key + 'al', w: 5, part: clamp(part * 4 - 2.5) });
  gline([[72, -20], [118, mood === 'wow' ? -60 : 26]], { key: key + 'ar', w: 5, part: clamp(part * 4 - 2.5) });
  gline([[-34, 82], [-38, 128]], { key: key + 'll', w: 5, part: clamp(part * 4 - 3) });
  gline([[34, 82], [38, 128]], { key: key + 'lr', w: 5, part: clamp(part * 4 - 3) });
  if (part >= 0.6) {
    gfill(loopPts(-24, -106, 11, 11, 0, 0, 20), SK.ink, { key: key + 'e1', off: [0, 0] });
    gfill(loopPts(24, -106, 11, 11, 0, 0, 20), SK.ink, { key: key + 'e2', off: [0, 0] });
    gline(mood === 'wow' ? loopPts(0, -78, 12, 9, 0.1) : [[-18, -76], [0, -70], [18, -76]], { key: key + 'm', w: 4, second: false });
    gline(loopPts(0, 18, 26, 26, 0.1), { key: key + 'core', w: 4, part: clamp(part * 4 - 3) });
  }
  ctx.restore();
}

function sceneCode() {
  const cu = TIMELINE.cues, { x, y, w, h } = LAP;
  sketchPage({ grid: 'dots' });
  [[70, 70, 0], [1165, 545, 1]].forEach(([sx, sy, i]) => doodleStar(sx, sy, 16 + 5 * ((B + i) % 3 === 0), 'mstar' + i, { w: 3 }));

  // the laptop: screen, then the base
  const dk = ev(cu.draw, 0.55);
  smudge(x + w / 2 + 10, y + h + 70, w * 0.55, 16, 0.2, 0);
  const scr = sketchBox(x, y, w, h, 14, 0.02);
  gfill(scr, SK.sheet, { key: 'scrF', off: [0, 0], a: dk });
  gline(closeP(scr), { key: 'scr', w: 5, part: dk });
  gline(closeP([[x - 30, y + h + 6], [x + w + 30, y + h + 6], [x + w + 60, y + h + 52], [x - 60, y + h + 52]]), { key: 'base', w: 5, part: ev(cu.draw + 0.35, 0.3) });
  // code typing in graphite, line by line; it lifts off toward the robot on "conseguiu fazer isso"
  const lift = ev(cu.build, 0.45);
  CODE.forEach(([ind, len], i) => {
    const t0 = 0.5 + i * 0.16, k = ev(t0, 0.18);
    if (k <= 0) return;
    const lx = x + 40 + ind * 34, ly = y + 52 + i * 38, lw = (w - 90) * len;
    const u = EZ.i2(clamp(lift * 1.4 - i * 0.08));
    const tx = lerp(lx, ROBOT.x - 60, u), ty = lerp(ly, ROBOT.y - 40 + (i - 2.5) * 22, u) - 120 * Math.sin(Math.PI * u);
    if (u >= 1) return;
    handLetter(i % 2 ? '{' : '<', tx - 14, ty + 10, 30, { face: 'marker', col: SK.graph, key: 'ch' + i, a: 1 - u });
    gpencil([[tx + 4, ty], [tx + 4 + lw * k * (1 - 0.6 * u), ty]], { key: 'cl' + i, w: 4, a: 0.85 * (1 - u), passes: 1 });
  });
  // "</>" stamped on "programação", with the word under the laptop
  if (TT >= cu.prog - 0.04) {
    const k = ev(cu.prog - 0.04, 0.16), pop = 1 + 0.25 * Math.sin(Math.PI * ev(cu.prog, 0.22));
    ctx.save(); ctx.translate(x + w / 2, y + h / 2 + 10); ctx.scale(pop, pop);
    handLetter('</>', 0, 40, 130, { face: 'marker', col: SK.ink, key: 'tag', reveal: k });
    ctx.restore();
    const lw = letterW('programação', 62, 'hand');
    highlight(x + w / 2 - lw / 2 - 8, x + w / 2 + lw / 2 + 8, y + h + 116, 44, ev(cu.prog + 0.12, 0.2));
    handLetter('programação', x + w / 2, y + h + 132, 62, { face: 'hand', col: SK.ink, key: 'pw', reveal: ev(cu.prog, 0.3) });
  }
  // the robot, assembled from the code; scribbled terracotta, then it hops on "isso"
  const rp = ev(cu.build + 0.15, 0.35);
  if (rp > 0) {
    const hop = springMove(cu.isso, 0, -36, SPRING.playful) * (TT >= cu.isso ? 1 : 0);
    const sq = Math.sin(Math.PI * ev(cu.isso, 0.2));
    smudge(ROBOT.x, ROBOT.y + 150, 110 + 0.6 * hop, 14, 0.2, 0);
    ctx.save(); ctx.translate(ROBOT.x, ROBOT.y + 130); ctx.scale(1 + 0.08 * sq, 1 - 0.08 * sq); ctx.translate(-ROBOT.x, -(ROBOT.y + 130));
    robotDoodle(ROBOT.x, ROBOT.y + hop, 1, rp, ev(cu.build + 0.4, 0.2), { mood: TT >= cu.isso ? 'wow' : 'calm' });
    ctx.restore();
    if (TT >= cu.isso) {
      handLetter('!', ROBOT.x + 150, ROBOT.y - 150, 96, { face: 'marker', col: SK.ink, key: 'bang', reveal: ev(cu.isso, 0.08) });
      for (let i = 0; i < 3; i++) sparkle(ROBOT.x - 150 + i * 150, ROBOT.y - 210 + (i % 2) * 40, 22, ev(cu.isso + 0.05 * i, 0.45), 'spk' + i);
    }
    arrowPencil([[x + w + 40, y + 120], [x + w + 120, y + 90], [ROBOT.x - 140, ROBOT.y - 30]], ev(cu.build, 0.3), { key: 'arw' });
  }
  // the pencil: draws the laptop, then types
  let tip = null;
  if (dk > 0 && dk < 1) tip = writeEnd(closeP(scr), dk);
  else if (TT > 0.5 && TT < 0.5 + CODE.length * 0.16 + 0.1) { const i = Math.min(CODE.length - 1, Math.floor((TT - 0.5) / 0.16)); tip = [x + 40 + CODE[i][0] * 34 + (w - 90) * CODE[i][1] * ev(0.5 + i * 0.16, 0.18), y + 52 + i * 38]; }
  else if (rp > 0 && rp < 1) tip = [ROBOT.x + 60 * Math.cos(rp * 6), ROBOT.y - 60 + 80 * rp];
  if (tip) pencilTool(tip[0], tip[1], -0.75 + 0.08 * Math.sin(B * 1.7), 0.9);
}
