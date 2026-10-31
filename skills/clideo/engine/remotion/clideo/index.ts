// Separate Remotion entry point: render with
//   npx remotion render src/clideo/index.ts CaptionTrackVideo out.mp4 --props=plan.json
// so OpenMontage's own Root.tsx is never patched.
import { registerRoot } from "remotion";
import { ClideoRoot } from "./Root";

registerRoot(ClideoRoot);
