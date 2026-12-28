// Separate Remotion entry point: render with
//   clideo render CaptionTrackVideo plan.json out.mp4
// from the engine workspace (`clideo setup`).
import { registerRoot } from "remotion";
import { ClideoRoot } from "./Root";

registerRoot(ClideoRoot);
