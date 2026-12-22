import {bench} from '../kit.js';
import {win,armMix,onThigh,seatedKnee,knee,rx,LS} from './_d_leg_machines.js';
import {start,pose,V,D,lerp,ss,rot,Y,bx,rod,steel,chrome,dark,link,bandM,out,add,THREE,toe} from './_wC.js';
const top=4.78,bn=bench({y:top,z0:2.1,z1:-3.9}),PZ=-6.6,PY=1.0;bx(.7,5.2,.7,steel,1.3,2.6,PZ-.5);bx(3.4,.45,.8,steel,1.3,.24,PZ-.5);bx(.8,.45,3.0,steel,1.3,.24,PZ-.7);add(new THREE.TorusGeometry(.22,.07,12,28),chrome,V(1.3,PY,PZ));
const L=[link(.09,bandM),link(.09,bandM)],M=bandM.clone();M.side=THREE.DoubleSide;const lp=add(new THREE.CylinderGeometry(.50,.47,.4,32,1,true),M),HR={},H0=V(0,top+.85,0);
// a hand on its way never goes further from the shoulder than the arm allows
const near=(S,o)=>{const f=o.f.clone().normalize(),d=o.G.clone().addScaledVector(f,-.9).add(V(0,.3,0)).sub(S),l=d.length();if(l>5.12)o.G.addScaledVector(d,-(l-5.12)/l);return o};
start({primary:'quads',secondary:[],cam:[28,8,20],cam2:[33,7,-9],setup:{cam:[28,8,20]},fault:{red:['lower_back','hips'],cam:[34,6,6]},rects:[...bn.rects,[1.3,PZ-.5,3.4,.8],[1.3,PZ-.7,.8,3]],update(r,m){const b=m.bad,q=1-m.set,ph=lerp(-6,82,r);
 pose({pelvis:H0,pitch:1-33*b-3*q,spine:18*q,neck:3+10*q+14*b,head:4+6*q+8*b,clav:{e:-2+5*b,p:3+6*q},arm:(S,s)=>b>0?near(S,armMix(ss(0,.6,b),onThigh(H0.y+.95,2.25)(S,s),{G:V(1.62*s,top+.02,-2.9),f:V(.12*s,-.12,-1),k:V(s,0,.1),pole:V(.6*s,.2,-1),curl:.2},V(.5*s,.5,0),.3)):onThigh(H0.y+.95,2.25)(S,s),
  leg:(H,s)=>{if(!q&&!b)HR[s]=H.clone();if(s<0)return {...toe(V(-1.3,.71,3.35),-1,0,-6),pole:V(-.1,1,1)};const k=seatedKnee(HR[s],s,1.3,.08),Q1=rx(-ph+6*(1-win(q,.1,.8)));return {A:k.add(V(0,-LS,0).applyQuaternion(Q1)),pole:knee(V(0,1,0),V(0,0,1).applyQuaternion(Q1)),foot:Q1.clone().multiply(rot(Y,5)).multiply(rx(lerp(6,4,r)))}}});
 const l=out.legL,u=l.K.clone().sub(l.A).normalize(),c=l.A.clone().addScaledVector(u,.72);lp.position.copy(c);lp.quaternion.setFromUnitVectors(Y,u);const e=V(1.3,PY,PZ+.2);L[0].set(c.clone().add(V(.46,0,0)),e);L[1].set(c.clone().add(V(-.46,0,0)),e)}});
