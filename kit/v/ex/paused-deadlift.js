import {start,barbell,pullW,CONV,kp,ss,lerp} from './_wA.js';
const R0=.31,bar=barbell({plates:[[2.25,.42],[2.25,.42]],half:9.8,grip:6.5}),f=pullW(bar,{...CONV,flt:{y:.3,z:-.1,p:3,spine:34,bar:1.35}});
// up to just below the knee, a full stop, then on to the top
const ph=t=>t<.1?0:t<.8?R0*ss(.1,.8,t):t<1.75?R0:t<2.6?lerp(R0,1,ss(1.75,2.6,t)):t<2.8?1:t<3.88?1-ss(2.8,3.88,t):0;
start({primary:'back',secondary:['glutes','hamstrings','quads'],cam:[28,8,-22],cam2:[-28,8,-22],setup:{cam:[31,8,14]},phase:ph,reps:1.2,fault:{red:['lower_back','shoulders'],cam:[33,6,-9],phase:kp([[0,0,0],[.12,R0,0],[.23,R0,0],[.28,.5,1],[.42,.5,1],[.55,R0,0],[.67,R0,0],[.80,1,0],[.83,1,0],[.985,0,0],[1,0,0]])},update(r,m){f(r,m)}});
