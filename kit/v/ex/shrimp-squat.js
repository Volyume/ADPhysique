import {redSide,start,V,lerp,ss,rearSquat,reach,relaxed,out,LEN} from './_wI.js';
// right hand on the instep of the right foot
const RF=(F,S)=>{const p=V(-.42,.30,.85).applyQuaternion(F.foot).add(F.A),v=p.clone().sub(S),l=v.length();if(l>LEN+.02)p.copy(S).addScaledVector(v,(LEN+.02)/l);return {G:p,k:V(0,-.5,.7),pole:V(-.8,-.1,-1),curl:.65}};
redSide(1);start({primary:'quads',secondary:['glutes','hamstrings'],first:'lower',cam:[-29,5,18],cam2:[30,5,15],setup:{cam:[-29,5,18]},fault:{red:['lower_back'],cam:[27,8,-19]},update(r,m){const b=m.bad,q=1-m.set,w=ss(.45,1,m.set);
 rearSquat(r,m,{sh:[1,40],p:[5,25],tr:[3,-31],kn:[143,142],pf:[45,40],ab:3,dp:17*b,spine:14*b,nk:-6*b,dkn:6*b,dz:-.3*b,twist:-15-6*b,clav:{L:{e:0,p:9},R:{e:2,p:-20}},arm:(S,s)=>{if(s>0)return reach(S,s,lerp(lerp(48,80,r),6,q),{x:.06});
  const F=out.rear,C=q>0?null:F,A=RF(F,S);if(q>0){const T=relaxed(S,s,13),e=w;return {G:T.G.clone().lerp(A.G,e),k:T.k.clone().lerp(A.k,e),pole:T.pole.clone().lerp(A.pole,e),curl:lerp(.28,A.curl,e)}}return A}})}});
