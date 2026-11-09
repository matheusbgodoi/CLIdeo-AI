# Source-backed motion examples

`spec.json` is an illustrative editable typography/seam example, with original Portuguese display copy (an idea takes shape; each scene leads to the next), not a product or performance claim. Scaffold it with `clideo film new DIR --spec PATH/spec.json`, then setup, check and render through CLIdeo.

`HeroProbe.tsx` is a minimal authored browser-3D scene exercised during integration. After scaffold, copy it into the generated project's `src/`, import `HeroProbe as ClideoFilm` in `src/clideo-index.tsx` and retain the `FilmSpec` type import from `ClideoFilm`. Use a landscape manifest with an illustrative `custom` scene and matching frame duration. The probe explicitly requires a WebGL context and requests actual 3D (`gl="force"`); the on-screen label states the observed renderer tier. It does not silently use the 2D fallback. A hardware GPU result on one machine does not certify every upstream 3D primitive/configuration.

The generic unbranded card demonstrates source integration. Real product scenes require the current brand, authorized marks/screens and a narrative purpose. CLIdeo's existing Blender route remains available for realistic bespoke models and physical simulations. See [film.md](../../references/film.md) and [direction-motion.md](../../references/direction-motion.md).
