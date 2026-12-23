import {V,D,Y,lerp,ss,out,pose,dumbbell,along,rot} from './_wM.js';
import {start,startFault} from './_wMlat.js';
const db=dumbbell({r:.72,w:.75,h:2.1});
// 0 = beside the left hip, 1 = beside the right hip; the weight travels in a high arc in front, the trunk turns with it
start({secondary:['front_delts','abs'],cam:[10,6,36],cam2:[-29,8,22],setup:{cam:[10,6,36]},fault:{mode:'redo',red:['knees'],cam:[18,5,32]},samples:[0,.25,.5,.75,1],reps:1,phase:t=>t<=.1||t>=4.5?0:t<2.1?ss(.1,2.0,t):t<2.3?1:1-ss(2.3,4.4,t),
 update(r,m){const b=m.f?m.bad:0,q=1-m.set,c=lerp(1,-1,r),az=lerp(64,0,q)*c,e=lerp(26,104,Math.sin(Math.PI*r)**.85),kb=b*(.55+.45*Math.sin(Math.PI*r)),tw=34*c*(1-.9*b)*(1-q),ya=16*c*(1-.9*b)*(1-q);
 const P={pelvis:V(.25*c*(1-q)*(1-b),8.42-2.5*kb,-.15-1.6*kb),pitch:7-9*Math.sin(Math.PI*r)*(1-b)+24*kb+4*q,spine:8*(1-Math.sin(Math.PI*r))+8*q,yaw:ya,twist:tw,neck:-3-10*kb,clav:{e:lerp(-2,4,Math.sin(Math.PI*r)),p:8},leg:(H,s)=>({A:V(1.75*s,.71,0),pole:V(.22*s,0,1),foot:rot(Y,10*s)})};
 let M=V(0,13.8,0),C,ax;const az1=az*(1-.25*b),go=()=>pose({...P,arm:(S,s)=>{const a=az1*D,L=5.35-.25*b-.35*(1-Math.sin(Math.PI*r));C=M.clone().add(V(L*Math.sin(e*D)*Math.sin(a),-L*Math.cos(e*D),L*Math.sin(e*D)*Math.cos(a)));if(e<50){const k=(50-e)/24;C.addScaledVector(V(Math.sin(a),0,Math.cos(a)),.55*k)}ax=V(Math.cos(a),0,-Math.sin(a));return {G:C.clone().addScaledVector(ax,.52*s),k:ax.clone().multiplyScalar(-s),pole:V(.8*s,-.8,-.2),curl:1}}});
 for(let i=0;i<4;i++){go();M=out.L.S.clone().add(out.R.S).multiplyScalar(.5)}go();along(db,C,ax)}});
