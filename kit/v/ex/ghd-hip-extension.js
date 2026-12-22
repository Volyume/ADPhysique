import {start,pose,V,D,X,rot,lerp,at,dirOf,cyl,pad,bx,box,add,rod,steel,dark,vinyl,chrome,scene} from './_wE.js';
// glute ham bench: split pads under the front of the hips, ankles between rollers, foot plate behind
const HY=8.9,H=V(0,HY,0),AZ=-7.88;
for(const s of [1,-1]){const p=pad(1.6,1.15,2.5,.95*s,HY-1.62,-1.85);bx(1.1,.2,2.0,steel,.95*s,HY-2.25,-1.85)}
bx(3.0,.45,.9,steel,0,HY-2.55,-1.85);for(const s of [1,-1]){bx(.6,HY-2.7,.7,steel,1.5*s,(HY-2.7)/2+.1,-1.85);bx(.6,.45,10.4,steel,1.5*s,.24,-4.6);bx(.45,HY+1.2,.6,steel,2.75*s,(HY+1.2)/2,-7.0);bx(1.6,.45,.7,steel,2.1*s,.24,-7.0)}
bx(3.6,.45,.7,steel,0,.24,.4);bx(3.6,.45,.7,steel,0,.24,-9.6);bx(3.0,.45,.6,steel,0,3.4,-1.85);
rod(V(-2.75,HY+1.0,-7.0),V(2.75,HY+1.0,-7.0),.15,steel);cyl(.44,4.2,vinyl(),V(0,HY+1.0,-7.0));rod(V(-2.75,HY-1.02,-6.6),V(2.75,HY-1.02,-6.6),.15,steel);cyl(.44,4.2,vinyl(),V(0,HY-1.02,-6.6));
add(box(4.2,3.6,.3,.08),steel,V(0,HY-.6,AZ-.71-.17));add(box(3.8,3.2,.06,.02),dark,V(0,HY-.6,AZ-.71-.01));for(const s of [1,-1])bx(.45,HY-1.0,.6,steel,1.5*s,(HY-1.0)/2,AZ-1.2);
const rects=[[1.5,-4.6,.6,10.4],[-1.5,-4.6,.6,10.4],[0,.4,3.6,.7],[0,-9.6,3.6,.7]];
start({primary:'glutes',secondary:['hamstrings','back'],follow:0,cam:[29,8,-15],cam2:[30,6,14],setup:{cam:[30,6,14]},fault:{red:['lower_back','upper_back'],cam:[33,8,-4],mode:'redo'},rects,update(r,m){const b=m.bad,q=1-m.set,p=lerp(158,90,r)-60*q-14*b;
 pose({pelvis:H,pitch:p,spine:8*(1-r)*(1-b)-40*b+8*q,neck:-5-12*b,head:-6-10*b,clav:{p:12},arm:(S,s)=>{const f=V(-.72*s,.62,-.12).normalize(),pm=V(0,0,-1);pm.addScaledVector(f,-pm.dot(f)).normalize();const k=pm.clone().cross(f).multiplyScalar(s);
   return {G:at(V(-1.15*s,5.45,s>0?1.72:1.22)),f:dirOf(f),k:dirOf(k),pole:dirOf(V(.55*s,-1,.45)),curl:.2}},leg:(h,s)=>({A:V(1.0*s,HY,AZ),pole:V(.08*s,-1,.1),foot:rot(X,90).multiply(rot(V(0,1,0),4*s))})})}});
