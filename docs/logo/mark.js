// =====================================================================
//  The CLIdeo AI mark: an SD card (the footage) with a pencil drawing the cut across it, and an AI sparkle.
//  mark(cx, cy, s) draws it centred on (cx, cy) at scale s (s = 1 fills about 820 px).
// =====================================================================
function sdCardPts() {   // unrotated, centred: the corner notch top-right, the lock slider on the left edge
  return [[-190, -240], [120, -240], [190, -170], [190, 240], [-190, 240], [-190, 20], [-204, 20], [-204, -70], [-190, -70]];
}
function aiSparkle(x, y, r, key) {   // a four-point star, highlighter yellow, inked
  const P = [];
  for (let i = 0; i < 8; i++) { const a = -Math.PI / 2 + i * Math.PI / 4, rr = i % 2 ? r * 0.3 : r; P.push([x + Math.cos(a) * rr, y + Math.sin(a) * rr]); }
  gfill(P, SK.hilite, { key: key + 'f', a: 0.95 });
  gline(closeP(P), { key, w: Math.max(3, r * 0.07), amp: 0.5 });
}
function mark(cx, cy, s) {
  ctx.save(); ctx.translate(cx, cy); ctx.scale(s, s);
  smudge(-40, 330, 300, 46, 0.22, -0.05);   // its shadow on the page

  // the SD card: terracotta, hatched on the shaded side, gold contacts, a label with a play mark
  ctx.save(); ctx.translate(-95, 70); ctx.rotate(-0.42);
  const C = sdCardPts();
  gfill(C, SK.terra, { off: [8, 7], key: 'cardF' });
  litHatch(C, { ang: -0.85, gap: 11, col: SK.terraD, w: 3, a: 0.8, key: 'cardH', lx: 0.25, ly: 0.2 });
  gline(closeP(C), { w: 7, key: 'card' });
  for (let i = 0; i < 7; i++) {
    const x = -160 + i * 40, R = [[x, -222], [x + 26, -222], [x + 26, -150], [x, -150]];
    gfill(R, SK.yellow, { off: [2, 2], key: 'pinF' + i });
    gline(closeP(R), { w: 3.2, key: 'pin' + i, second: false, amp: 0.4 });
  }
  const LB = sketchBox(-145, -100, 290, 300, 16, 0.02);
  gfill(LB, SK.sheet, { off: [4, 3], key: 'labelF' });
  gline(closeP(LB), { w: 4.5, key: 'label' });
  const PL = [[-38, -10], [62, 50], [-38, 110]];
  gfill(PL, SK.ink, { off: [0, 0], key: 'playF', a: 0.92 });
  gline(closeP(PL), { w: 4, key: 'play', second: false });
  gpencil([[-110, 160], [110, 156]], { key: 'lbl1', w: 3, a: 0.6 });
  ctx.restore();

  // the cut: a dashed graphite line across the card, then the pencil that is drawing it
  ctx.save(); ctx.setLineDash([22, 16]);
  gpencil([[-330, 210], [-180, 120], [-40, 30], [70, -40]], { key: 'cut', w: 5, a: 0.85, passes: 2 });
  ctx.restore();
  pencilTool(70, -40, -0.62, 1.55);

  // the AI sparkle
  aiSparkle(-250, -250, 78, 'spk1');
  aiSparkle(-130, -340, 36, 'spk2');
  ctx.restore();
}
