import {start,pose,V,Q,D,X,lerp,ss,rx,win,add,THREE,LT,LS} from './_wK.js';
import {hipIK} from './_f_glutes_core_neck.js';
import {riseFault} from './_vf.js';
import {toes} from './_d_leg_machines.js';
import {movingShadow} from './_va.js';
const R=2.55,RA=.62,mt=new THREE.MeshStandardMaterial({color:'#57534b',roughness:.55}),ball=new THREE.Group(),ZSH=-5.4,YSH=1.08,PUP=V(0,1,-.15);add(new THREE.SphereGeometry(R,72,48),mt,null,ball);
for(let i=-4;i<=4;i++){const a=i*.17,o=add(new THREE.TorusGeometry(R*Math.cos(a)+.004,.022,8,96),mt,null,ball);o.rotation.y=Math.PI/2;o.position.x=R*Math.sin(a)}
import {scene} from './_wK.js';scene.add(ball);const sh=movingShadow([[0,0,2.2,2.2]]);
const bridge=py=>{const t=Math.acos((YSH-py)/5.37);return {pelvis:V(0,py,ZSH+5.37*Math.sin(t)),pitch:-t/D,neck:(t/D-90)*.55+6,head:(t/D-90)*.35,clav:{e:-3},arm:(S,s)=>({G:V(S.x+1.75*s,.10,S.z+5.25),f:V(.22*s,.17,1),k:V(-s,0,0),pole:V(s,.25,0),curl:0})}};
start({primary:'hamstrings',secondary:['glutes'],cam:[31,6,15],cam2:[30,9,-14],setup:{cam:[31,6,15]},fault:{red:['hips','lower_back'],cam:[33,6,8],phase:riseFault(.1)},rects:[[0,-5,3.2,3.4]],update(r,m){toes(0);const b=m.bad,q=1-m.set,u=win(q,.3,1),py=lerp(2.95,4.35,r),B1=bridge(py),B0=bridge(lerp(py,1.9-.45*r,b>0?.9*b:1-u));
 // contact point on the ball: phi from the top towards the lifter
 const ph=lerp(-18,28,r)*D,A=V(0,R+(R+RA)*Math.cos(ph),B1.pelvis.z+lerp(7.2,3.6,r)),c=V(0,R,A.z+(R+RA)*Math.sin(ph));ball.position.copy(c);ball.rotation.x=c.z/R;sh.position.z=c.z;
 pose({...B0,neck:B0.neck+12*q,head:B0.head+10*q,leg:(H,s)=>{const F=V(.78*s,A.y,A.z),K=hipIK(H,F,PUP.clone().setX(.08*s)),v=F.clone().sub(K),t=Math.atan2(-v.z,-v.y)/D;return {A:F,pole:PUP.clone().setX(.08*s),foot:rx(t+lerp(10,26,r))}}})}});
