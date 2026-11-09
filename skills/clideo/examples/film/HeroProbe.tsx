import React from 'react';
import {AbsoluteFill} from 'remotion';
import {HeroObject, draws3D, glTier} from './fx/three';
import {FilmProvider} from './lib/film';
import {PACE} from './lib/pace';
import type {FilmSpec} from './ClideoFilm';
export const HeroProbe: React.FC<FilmSpec> = spec => {
  const tier = glTier();
  if (!draws3D('force')) throw new Error('3D validation requires an actual WebGL context');
  return <FilmProvider value={{fps:spec.fps,width:spec.width,height:spec.height,pace:PACE.calm,copy:[]}}>
    <AbsoluteFill style={{background:'#11131B'}}>
      <HeroObject kind="card" move="turn" x={spec.width/2} y={spec.height/2} size={360} color="#657CCB" gl="force" samples={2} />
      <div style={{position:'absolute',bottom:32,left:32,color:'white',fontFamily:'sans-serif',fontSize:20}}>CLIdeo · 3D real · {tier}</div>
    </AbsoluteFill>
  </FilmProvider>;
};
