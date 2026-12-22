import {hung,footAt,A0,rot,V,X,D,lerp} from './_wJ.js';
// straight legs swing in under the hips. mistake: knees bend and the pike shrinks to a tuck
hung({secondary:['front_delts'],fault:{red:['knees'],cam:[34,4,4]},
 hip:(r,m)=>({y:4.5*r-1.3*m.bad*r,sp:14*r+10*m.bad,nk:16*r}),
 leg:(H,s,r,m)=>{const len=lerp(7.93,6.0,m.bad),A=r>0?footAt(H,len):A0.clone(),d=Math.atan2(H.y-A.y,H.z-A.z)/D-Math.atan2(H.y-A.y,H.z-A.z)*0;A.x=.8*s;return {A,foot:rot(X,118-(r>0?d-3.6+26*m.bad:0)),pole:V(.05*s,-1,lerp(0,1.4,r))}}});
