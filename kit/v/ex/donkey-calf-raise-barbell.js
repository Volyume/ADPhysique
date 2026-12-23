import {start,V,D,calfS,step,shortP,bentPitch,tkv,pad,bx,steel} from './_wK2.js';
import {barbell} from '../kit.js';
import {pose} from './_e_arms.js';
// chest lies on a high pad so the hips carry the bar; the hands hold it in place on the lower back
const h=1.7,m=calfS(h,{hz:-.35,A0:-26}),R=step({y:h,z0:-.3,d:2.4,w:4.6}),SY=10.6,ZP=4.35,PT=SY-1.32,bar=barbell({plates:[[1.75,.4]],half:8.8,grip:6.0});
const c=pad(2.5,.75,3.0,0,PT-.375,ZP);bx(1.9,.25,2.4,steel,0,PT-.85,ZP);bx(.75,PT-1,.75,steel,0,(PT-1)/2+.1,ZP+.5);bx(.8,.45,4.4,steel,0,.24,ZP+1.0);for(const z of [ZP+2.9])bx(4.4,.45,.7,steel,0,.24,z);bx(4.4,.45,.7,steel,0,.24,ZP-.9);
start({primary:'calves',secondary:[],cam:[28,7,-20],cam2:[30,7,14],setup:{cam:[30,7,14]},fault:{red:['ankles','calves'],cam:[33,3,-9],phase:shortP},rects:[...R,[0,ZP+1,.8,4.4],[0,ZP+2.9,4.4,.7],[0,ZP-.9,4.4,.7]],update(r,mm){const q=1-mm.set,P=m(q>0?.35*q:r),pitch=bentPitch(P,SY),b=P.pelvis.clone().add(tkv(.35,-1.24,pitch));
 pose({...P,pitch,neck:-10+22*q,head:-8+8*q,clav:{e:2,p:-6},arm:(S,s)=>({G:V(2.75*s,b.y,b.z),k:V(-s,0,0),pole:V(1*s,.55,.1)})});bar.position.copy(b)}});
