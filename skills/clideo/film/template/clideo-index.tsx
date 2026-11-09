import React from 'react';
import {Composition, registerRoot} from 'remotion';
import manifest from '../clideo-film.json';
import {ClideoFilm, type FilmSpec} from './ClideoFilm';

const spec = manifest as FilmSpec;
const Root: React.FC = () => <Composition id="ClideoFilm" component={ClideoFilm}
  width={spec.width} height={spec.height} fps={spec.fps} durationInFrames={spec.durationInFrames} defaultProps={spec} />;
registerRoot(Root);
