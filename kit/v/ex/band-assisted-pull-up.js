import {start,pullstation,pu,kp,V,lerp,ss,rot,link,BM,out,add,THREE} from './_wG.js';
import {at} from './_c_squat_hinge.js';
import {hipIK} from './_f_glutes_core_neck.js';
const y=21.6,rects=pullstation(),BX=.55,sg=[0,1].map(()=>[0,1,2,3,4].map(()=>link(.12,BM))),jt=[0,1].map(()=>[0,1,2,3].map(()=>add(new THREE.SphereGeometry(.12,14,10),BM)));
{const o=add(new THREE.TorusGeometry(.27,.13,14,30),BM,V(BX,y,0));o.rotation.y=Math.PI/2}
// left knee kneels in the loop that hangs from the bar
start({primary:'back',secondary:['biceps'],cam:[22,3,-30],cam2:[31,4,13],setup:{cam:[31,4,13]},follow:0,fault:{red:['shoulders','elbows'],cam:[27,3,-23],phase:kp([[0,0,0],[.05,0,1],[.11,.62,1],[.20,0,1],[.27,.62,1],[.36,0,1],[.48,0,0],[.55,0,0],[.75,1,0],[.79,1,0],[.985,0,0],[1,0,0]])},rects,update(r,m){const w=1-m.set;let K,F;
 pu(r,{y,gx:3.0,bot:.15,m,mod:(P,{b,g})=>{P.pelvis.z=lerp(-.75,-1.0,r)-.35*g*0;P.pelvis.y+=1.3*g-.25*b*(1-r);P.pitch=lerp(4,-9,r);P.clav.e+=7*b*(1-r)},
  arm:(S,s,{g})=>({G:V(3.0*s,y,0),curl:1}),
  leg:(h,s,o,{g})=>{if(s<0)return {A:h.clone().add(V(.1,-6.6,-3.6)),pole:V(-.1,-.2,1),foot:rot(V(1,0,0),42)};
   const A=h.clone().add(V(-.12,-4.55,-3.1)).lerp(h.clone().add(V(-.12,-1.6,-1.2)),g),pole=V(-.05,-.35+.5*g,1);K=hipIK(h,A,pole);F=A;return {A,pole,foot:rot(V(1,0,0),104-34*g)}}});
 // loop: two strands lie against the front of the trunk and the thigh, part round the knee and meet under the shin
 const u=F.clone().sub(K).normalize(),c=K.clone().addScaledVector(u,.55),n=V(0,-1,0).addScaledVector(u,u.y).normalize(),lo=c.clone().addScaledVector(n,.72),H=out.legL.H,t=K.clone().sub(H).normalize(),fr=V(0,-t.z,t.y).multiplyScalar(-1);
 ['a','b'].forEach((_,i)=>{const s=i?-1:1,ch=at(V(.55+.17*s,4.7,1.62)),be=at(V(.70+.2*s,2.3,1.42),'spine04'),th=H.clone().lerp(K,.45).addScaledVector(fr,.98).add(V(.34*s,0,0)),kn=K.clone().addScaledVector(u,.35).addScaledVector(fr,.1).add(V(.74*s,0,0)),P=[V(BX+.1*s,y-.3,0),ch,be,th,kn,lo];for(let j=0;j<5;j++)sg[i][j].set(P[j],P[j+1]);for(let j=0;j<4;j++)jt[i][j].position.copy(P[j+1])})}});
