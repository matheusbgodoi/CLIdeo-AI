// Separate Remotion entry point: render with
//   npx remotion render src/clideo/index.ts CaptionTrackVideo out.mp4 --props=plan.json
// from the engine workspace (`clideo setup`).
import { registerRoot } from "remotion";
import { ClideoRoot } from "./Root";

registerRoot(ClideoRoot);
