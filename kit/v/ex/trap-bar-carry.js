import {march,V,lerp,drop,out} from './_wN.js';
import {hexbar,HX} from './_wG.js';
// setup: standing up with the bar by driving through the legs. mistake: shoulders round forward
const bar=hexbar({plates:[[2.25,.42],[1.75,.36]]});let g;
march({secondary:['forearms','quads'],cam:[23,10,-27],cam2:[-26,8,24],setup:{cam:[30,9,17]},fault:{red:['upper_back','shoulders'],cam:[32,8,-10]},bad:b=>({sp:36*b,p:3*b,nk:-6*b,cp:14*b,ce:-3*b}),
 arm:(S,s,{m,h})=>{const c=S.x-2.17*s,z=S.z*.5+.35+.3*m.bad;g=V(c,Math.max(3.1,drop(S,c+HX*s,z)),z);return {G:V(c+HX*s,g.y,z),k:V(0,0,1),pole:V(.3*s,0,-1)}},place:()=>{bar.position.set(out.L.G.x-HX,(out.L.G.y+out.R.G.y)/2,out.L.G.z)}});
