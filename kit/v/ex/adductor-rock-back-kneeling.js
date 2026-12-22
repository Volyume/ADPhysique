import {start,pose,V,D,rot,X,Y,lerp,ss,quadArm,kneel,QK,win,legMix,liveFeet} from './_wE.js';
// right knee down, left leg straight out to the side with the foot flat; hips travel back to the heel
const LEG=7.88,R=[[-1,-2.3,1.3,5.6],[1.95,6.05,1.1,1.6],[-1.95,6.05,1.1,1.6]],AX=7.75;
start({primary:'adductors',secondary:[],first:'lower',cam:[-15,23,-25],cam2:[15,9,31],setup:{cam:[15,9,31]},fault:{red:['lower_back','upper_back'],cam:[-32,10,3]},rects:R,update(r,m){const b=m.bad,q=1-m.set,k=1-win(q,.05,.45),w=win(q,.4,.98),a=lerp(0,47,r)*(1-.22*b)*D,H=V(0,QK+3.5*Math.cos(a)+.0,-3.5*Math.sin(a));
 const dy=H.y-.71;H.x=w*(AX-.99-Math.sqrt(LEG*LEG-dy*dy-H.z*H.z));
 pose({pelvis:H,pitch:lerp(75,84,r)-26*b,spine:lerp(0,-3,r)+56*b,neck:-12+16*b,head:-12+14*b,clav:{p:4+8*b},arm:(S,s)=>({...quadArm(S,s),G:V(1.95*s,.10,6.5),pole:V(1.0*s,.55,-.55)}),leg:(h,s)=>s<0?kneel(s):legMix(w,s,kneel(s),{A:V(AX,.71,0),pole:V(.1,.6,1),foot:rot(Y,10)},1.9)});liveFeet(R)}});
