import {start,oneLeg,reachTo,side,V,lerp,dumbbell,along,out} from './_wK.js';
// standing knee almost straight the whole way, dumbbell in the hand opposite the standing leg
const db=dumbbell();
start({primary:'hamstrings',secondary:['glutes'],first:'lower',cam:[31,5,-15],cam2:[-26,7,19],setup:{cam:[-24,6,26]},fault:{red:['lower_back','upper_back'],cam:[34,5,-5]},update(r,m){oneLeg(r,m,{th:[1,16],sh:[1,-7],pt:[1,82],arm:(S,s)=>{if(s>0)return {...side(S,s,lerp(10,38,r),{zf:.04,soft:.2}),curl:.28};const z=lerp(.95,2.0,r),x=S.x+lerp(-.35,.6,r);return {G:V(x,reachTo(S,x,z),z),k:V(lerp(.55,.95,r),0,lerp(.84,.3,r)),pole:V(-.3,0,-1)}}});along(db,out.R.G,out.R.k)}});
