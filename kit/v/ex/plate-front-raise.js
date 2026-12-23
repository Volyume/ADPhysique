import {start,V,D,lerp,rot,X,raiseBody,bigPlate} from './_wF.js';
const R=1.9,pl=bigPlate(R);
start({cam:[27,6,26],cam2:[-26,5,28],setup:{cam:[-26,5,28]},fault:{red:['lower_back'],cam:[29,7,-19]},update(r,M){const a=lerp(17,88,r)*D;let c;
 raiseBody(r,M,{e:2,arm:(S,s)=>{const L=5.72;c=V(0,S.y-L*Math.cos(a),S.z+L*Math.sin(a));return {G:V((R+lerp(.1,-.06,r))*s,c.y,c.z),k:V(0,Math.sin(a),Math.cos(a)),pole:V(.9*s,-.5,-.6),curl:.1+.68*r*Math.sqrt(r)}}});
 pl.position.copy(c);pl.quaternion.copy(rot(X,lerp(6,-10,r)))}});
