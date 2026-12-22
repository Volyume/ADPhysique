import {start,pose,V,rot,X,link,box,add,rod,steel,chrome,dark,fk,cuff,out,lerp,handOnHip,THREE,win,legMix,armMix} from './_f_glutes_core_neck.js';
// upright of a rack: band looped round it low down, hand on it for balance
const XP=-5.6,Z=1.4,band=new THREE.MeshStandardMaterial({color:'#6b675f',roughness:.85});
for(const z of [Z,Z-6]){add(box(.75,15,.75),steel,V(XP,7.5,z));for(let i=0;i<11;i++)add(box(.78,.16,.16,.02),dark,V(XP,3.2+i*1.05,z))}
add(box(1.0,.5,8.4),steel,V(XP,.26,Z-3));add(box(.7,.7,6),steel,V(XP,14.6,Z-3));add(box(3.2,.5,1.0),steel,V(XP-.6,.26,Z-6));
const PY=1.35,lp=[-1,1].map(()=>link(.075,band));add(box(.92,.3,.92,.1),band,V(XP,PY,Z));
const cf=add(new THREE.CylinderGeometry(.52,.5,.3,40),band);
start({primary:'glutes',secondary:[],cam:[13,5,-34],cam2:[16,5,33],setup:{cam:[16,5,33]},fault:{red:['lower_back','upper_back']},rects:[[XP,Z-3,1,8.4]],update(r,m){const b=m.bad,q=1-m.set,H=V(-.25-.15*b,8.5-.05*b,-.25),Rb=rot(V(0,0,1),15*b),hh=()=>{const T=handOnHip(H,1);if(b>0){T.G.sub(H).applyQuaternion(Rb).add(H);for(const k of ['f','k','pole'])T[k].applyQuaternion(Rb)}return T};
 pose({pelvis:H,roll:15*b,side:20*b,neck:0,spine:8*q,head:6*q,arm:(S,s)=>s>0?armMix(win(q,.05,.6),{G:V(S.x+.62,S.y-5.85,S.z+.3),f:V(.03,-1,.08),k:V(-.1,0,1),pole:V(.4,0,-1),curl:.35},hh(),V(.8,0,.3),0):{G:V(XP+.12,9.9,Z-.05),f:V(-.75,.35,.3),k:V(.3,1,-.2),pole:V(.1,-1,-.5),curl:.45,gp:.55},
  leg:(h,s)=>s<0?{A:V(-.95,.71,-.4),pole:V(-.1,0,1)}:legMix(win(q,.4,1),s,{A:V(.95,.71,-.4),pole:V(.1,0,1)},fk(h,1,lerp(19,7,r),lerp(25,7,r),lerp(1,31,r)+12*b,-6),.1)});
 const {K,A}=out.legL,u=K.clone().sub(A).normalize(),c=A.clone().addScaledVector(u,.62);cf.position.copy(c);cf.quaternion.setFromUnitVectors(V(0,1,0),u);
 [-1,1].forEach((s,i)=>lp[i].set(c.clone().add(V(0,0,.47*s)),V(XP,PY,Z+.44*s)))}});
