import {start,pose,V,D,lerp,rot,ss,tower,pulley,box,add,rod,steel,chrome,dark,vinyl,THREE,scene,out} from './_g_press.js';
import {onThigh} from './_e_arms.js';
import * as VA from './_va.js';
// chest press with two independent levers: only the left one moves
const PY=17.6,PZ=2.9,H0=[9.75,1.0],ANG=-29,HX=4.15,GX=3.2,seat=4.5,TZ=-5.2,tw=tower({z:TZ,h:13.5,w:3.6,travel:4}),a=-6*D;
add(box(3.0,.6,3.1,.26),vinyl(),V(0,seat-.3,.35));const u=V(0,Math.cos(a),Math.sin(a)),n=V(0,-Math.sin(a),Math.cos(a)),B0=V(0,seat+.1,-.85).addScaledVector(n,-.3),bk=add(box(2.9,7.4,.6,.26),vinyl(),B0.clone().addScaledVector(u,3.7));bk.rotation.x=a;
add(box(.8,seat-.9,.8),steel,V(0,(seat-.9)/2+.3,.25));add(box(.9,.5,7.4),steel,V(0,.3,-1.5));add(box(3.8,.5,.8),steel,V(0,.3,1.9));{const q=B0.clone().addScaledVector(u,4.6).addScaledVector(n,-.55);rod(V(0,.4,q.z-.35),q,.27,steel)}
for(const s of [1,-1]){add(box(.5,PY+.2,.7),steel,V(2.55*s,(PY+.2)/2,-3.6));add(box(.5,.55,PZ+4.3),steel,V(2.55*s,PY,(PZ-3.6)/2+.1));add(box(.7,.42,2.6),steel,V(2.55*s,.24,-3.6))}
add(box(5.6,.5,.6),steel,V(0,PY,-3.6));add(box(5.1,.45,.6),steel,V(0,.8,-3.6));rod(V(-HX-.1,PY,PZ),V(HX+.1,PY,PZ),.2,chrome);
const r0=V(0,H0[0]-PY,H0[1]-PZ),L=[1,-1].map(s=>{const g=new THREE.Group();g.position.set(0,PY,PZ);scene.add(g);const e=V(HX*s,r0.y,r0.z);rod(V(HX*s,0,0),e,.24,steel,g);add(new THREE.SphereGeometry(.25,20,14),steel,e.clone(),g);rod(e,V((GX-.75)*s,r0.y,r0.z),.13,chrome,g);rod(V((GX+.62)*s,r0.y,r0.z),V((GX-.72)*s,r0.y,r0.z),.19,dark,g);
 for(const x of [HX,1.1]){add(new THREE.CylinderGeometry(.5,.5,.5,32),dark,V(x*s,0,0),g).rotation.z=Math.PI/2}add(new THREE.CylinderGeometry(.75,.75,.24,40),dark,V(.55*s,0,0),g).rotation.z=Math.PI/2;
 pulley(V(.55*s,PY+.35,TZ),V(1,0,0),.4);rod(V(.55*s,PY+.72,PZ),V(.55*s,PY+.72,TZ),.05,dark);rod(V(.55*s,PY+.35,TZ-.4),V(.2*s,13.5,TZ-.1),.05,dark);return g});
add(box(1.9,.4,4.6),steel,V(0,PY-.35,TZ+1.9));rod(V(0,13.5,TZ-.55),V(0,PY-.4,TZ-.05),.2,steel);
start({primary:'chest',secondary:['triceps','front_delts'],first:'lift',cam:[25,5,28],cam2:[-27,9,25],setup:{cam:[-27,9,25]},fault:{red:['abs'],cam:[-20,17,24]},follow:0,rects:[...tw.rects,[0,1.9,3.8,.8],[0,-1.5,.9,7.4],[2.55,-3.6,.7,2.6],[-2.55,-3.6,.7,2.6]],update(r,M){const x=M.bad,j=1-M.set;
 const h=r0.clone().applyQuaternion(rot(V(1,0,0),ANG*r)).add(V(GX,PY,PZ)),L0=VA.sit(j,V(0,5.38,.2),-6,4,.3),P={pelvis:L0.pelvis,pitch:L0.pitch+4*x,spine:L0.spine,neck:L0.neck,twist:-38*x,yaw:-8*x,thumb:{R:0},clav:{L:{e:-3,p:lerp(-7,-2,r)},R:{e:-3,p:-4}},
  arm:(S,s)=>{if(s>0)return VA.grab({G:h,k:V(-1,0,0),pole:V(1,-.75,-.3)},s,j,V(1.6,6.35,2.5),V(.5,0,-.2),{pole:V(.5,-.2,-1)});const l=out.legR;return l?{G:l.H.clone().lerp(l.K,.62).add(V(-.1,.92,0)),f:V(.25,-.1,1),k:V(1,-.05,-.25),pole:V(-1,-.2,-.6),curl:.2,gp:.1}:{G:V(-2,6.5,2),k:V(1,0,0),pole:V(-1,-.2,-.6)}},
  leg:(H,s)=>({A:V(2.0*s,.71,3.5),pole:V(.3*s,1,.8)})};
 if(!out.legR)pose(P);pose(P);L[0].rotation.x=ANG*D*r;tw.set(r)}});
