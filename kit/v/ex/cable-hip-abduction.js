import {start,pose,V,rot,X,tower,pulley,link,box,add,rod,steel,chrome,dark,fk,cuff,out,lerp,handOnHip,win,legMix,armMix} from './_f_glutes_core_neck.js';
const XT=-7.0,Z=1.3,tw=tower({x:XT,z:Z,h:15,travel:2.4});tw.rotation.y=Math.PI/2;
const PU=V(XT+1.35,1.25,Z);add(box(.5,1.2,.9),steel,V(XT+.8,1.25,Z));for(const s of [1,-1])add(box(1.0,.9,.12),steel,V(PU.x-.25,1.25,Z+.2*s));pulley(PU,V(0,0,1));const cb=link(.06,dark),st=cuff();
const HB=V(XT+1.75,9.6,0);for(const s of [1,-1])rod(V(HB.x,HB.y,Z+1.5*s),V(XT+.2,HB.y,Z+1.5*s),.13,chrome);rod(V(HB.x,HB.y,Z-1.65),V(HB.x,HB.y,Z+1.65),.15,chrome);
start({primary:'glutes',secondary:[],cam:[13,5,-34],cam2:[16,5,33],setup:{cam:[16,5,33]},fault:{red:['lower_back','upper_back']},rects:[[XT,Z,1.2,5.3]],update(r,m){const b=m.bad,q=1-m.set,H=V(-.25-.15*b,8.5-.05*b,0),Rb=rot(V(0,0,1),15*b),hh=()=>{const T=handOnHip(H,1);if(b>0){T.G.sub(H).applyQuaternion(Rb).add(H);for(const k of ['f','k','pole'])T[k].applyQuaternion(Rb)}return T};
 pose({pelvis:H,roll:15*b,side:20*b,neck:0,spine:8*q,head:6*q,arm:(S,s)=>s>0?armMix(win(q,.05,.6),{G:V(S.x+.62,S.y-5.85,S.z+.3),f:V(.03,-1,.08),k:V(-.1,0,1),pole:V(.4,0,-1),curl:.35},hh(),V(.8,0,.3),0):{G:V(HB.x,HB.y,.55),k:V(0,0,1),pole:V(.1,-1,-.5)},
  leg:(h,s)=>s<0?{A:V(-.95,.71,-.1),pole:V(-.1,0,1)}:legMix(win(q,.4,1),s,{A:V(.95,.71,-.1),pole:V(.1,0,1)},fk(h,1,lerp(19,7,r),lerp(25,7,r),lerp(1,33,r)+12*b,-6),.1)});
 const e=st.set(out.legL.K,out.legL.A,PU);cb.set(e,PU.clone().add(V(.1,-.41,0)));tw.set(r)}});
