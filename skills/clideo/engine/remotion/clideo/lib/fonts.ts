import { cancelRender, continueRender, delayRender, staticFile } from "remotion";
// Bundled with OpenMontage's remotion-composer (SIL OFL 1.1).
import playfairItalicUrl from "../../fonts/PlayfairDisplay-Italic-latin.woff2";

/**
 * Serif-italic accent faces for captions.
 *
 * - chamberi: Chamberi Display Bold Italic — the accent face the CRIAs Captions
 *   templates declare (definition.json usedFonts). Licensed; local file only.
 * - redaction: Redaction Italic, shipped with the CRIAs extension. Local only.
 * - playfair: Playfair Display Italic, bundled with OpenMontage (portable).
 *
 * Local faces live in remotion-composer/public/fonts-local/ (gitignored and
 * filled by scripts/setup.mjs). A missing file fails the render instead of
 * silently falling back to another face.
 *
 * Registration is deferred to a microtask, as in OpenMontage's localFonts.ts:
 * a delayRender handle created during bundle evaluation can be wiped by
 * Remotion's own init and then time out.
 */
export type SerifFont = "chamberi" | "redaction" | "playfair";

export interface SerifFace {
  fontFamily: string;
  fontWeight: number;
}

const loaded = new Set<string>();

const register = (family: string, url: string, style: "normal" | "italic", weight: string, label: string) => {
  if (typeof FontFace === "undefined") return;
  const key = `${family}-${style}-${weight}`;
  if (loaded.has(key)) return;
  loaded.add(key);
  queueMicrotask(() => {
    const handle = delayRender(`Loading font ${key}`);
    const face = new FontFace(family, `url(${url})`, { weight, style });
    face
      .load()
      .then(() => {
        document.fonts.add(face);
        continueRender(handle);
      })
      .catch((err) => cancelRender(new Error(`Font ${key} failed to load from ${label}: ${err}`)));
  });
};

const local = (family: string, file: string, weight: number): SerifFace => {
  const path = `fonts-local/${file}`;
  register(family, staticFile(path), "italic", String(weight), `public/${path} (run scripts/setup.mjs)`);
  return { fontFamily: family, fontWeight: weight };
};

export const serifFace = (font: SerifFont): SerifFace => {
  if (font === "chamberi") return local("Chamberi Display", "ChamberiDisplay-BoldItalic.otf", 700);
  if (font === "redaction") return local("Redaction", "RedactionItalic.otf", 400);
  register("Playfair Display", playfairItalicUrl, "italic", "700", "bundled woff2");
  return { fontFamily: "Playfair Display", fontWeight: 700 };
};
