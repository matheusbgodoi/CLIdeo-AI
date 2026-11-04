import { cancelRender, continueRender, delayRender, staticFile } from "remotion";

/**
 * Aggressive display faces for viral captions and impact titles (local, licensed with the user's machine;
 * files in <engine>/public/fonts-local/, copied by setup from ~/Library/Fonts). A missing file fails the render.
 *
 * - "Akira": Akira Expanded Super Bold — wide, heavy, aggressive (impact words, titles).
 * - "Akira Bold": the lighter cut.
 * - "Big Shoulders": Big Shoulders Display Black — condensed heavy (running captions, many words per line).
 * - "Bebas Neue": condensed caps (labels).
 * Use the family names in CSS or canvas after calling `displayFonts()` once at module level of the component.
 */
const FACES: [family: string, file: string][] = [
  ["Akira", "Akira-Super-Bold.otf"],
  ["Akira Bold", "Akira-Bold.otf"],
  ["Big Shoulders", "BigShoulders-Black.ttf"],
  ["Bebas Neue", "BebasNeue-Regular.ttf"],
];

let done = false;
export const displayFonts = () => {
  if (done || typeof FontFace === "undefined") return DISPLAY;
  done = true;
  queueMicrotask(() => {
    for (const [family, file] of FACES) {
      const handle = delayRender(`Loading font ${family}`);
      const face = new FontFace(family, `url(${staticFile(`fonts-local/${file}`)})`, { weight: "400 900", style: "normal" });
      face
        .load()
        .then(() => {
          document.fonts.add(face);
          continueRender(handle);
        })
        .catch((err) => cancelRender(new Error(`Font ${family} failed to load from public/fonts-local/${file}: ${err}`)));
    }
  });
  return DISPLAY;
};

export const DISPLAY = {
  impact: "'Akira', 'Arial Black', sans-serif",
  impactBold: "'Akira Bold', 'Arial Black', sans-serif",
  condensed: "'Big Shoulders', 'Arial Narrow', sans-serif",
  caps: "'Bebas Neue', 'Arial Narrow', sans-serif",
};
