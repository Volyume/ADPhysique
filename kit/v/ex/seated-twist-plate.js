import {twistSit,V,rot,X,Y,thumb,blob} from './_wJ.js';
import {plateDisc} from './_f_glutes_core_neck.js';
// heels on the floor, plate held by its rim and tapped down on its edge. mistake: swung across
const P=plateDisc(1.55,.32),sh=blob(3.6);
twistSit({C0:[0,4.75,.55],C1:[3.55,1.58,-1.35],lift:0,rush:1,lean:36,cam:[14,8,32],cam2:[-28,9,16],fault:{red:['lower_back','shoulders'],cam:[10,9,33]},
 arm:(C,r)=>{const R=rot(Y,r*52),ex=V(1,0,0).applyQuaternion(R),ez=V(0,0,1).applyQuaternion(R);return (S,s)=>{const n=ex.clone().multiplyScalar(s),f=ez.clone().addScaledVector(n,-.25).add(V(0,-.05,0)).normalize(),pm=n.clone().negate();pm.addScaledVector(f,-pm.dot(f)).normalize();return {G:C.clone().addScaledVector(n,1.38),f,k:thumb(f,pm,s),pole:V(.9*s,-1,-.3).applyQuaternion(R),curl:.75}}},
 place:(C,r)=>{P.position.copy(C);P.quaternion.copy(rot(Y,r*52));sh.position.x=C.x;sh.position.z=C.z;sh.k=Math.max(0,1-(C.y-1.55)/2.6)}});
