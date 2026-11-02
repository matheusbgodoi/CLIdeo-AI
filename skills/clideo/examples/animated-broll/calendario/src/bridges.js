// =====================================================================
//  ERAS, CAMERAS, BRIDGES: one shot; a small lean-in on 2030, another on 2027
// =====================================================================
const ERA_BG = ['#f2ead8'];
function pieceCam(era, t) {
  const cu = TIMELINE.cues;
  return t < cu.y2027 - 0.05 ? bump(t, cu.y2030, [615, 300], 0.05, 10) : bump(t, cu.y2027, [615, 300], 0.07, 10);
}
const BRIDGES = [];
