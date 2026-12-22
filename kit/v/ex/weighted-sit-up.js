import {start,pose,V,lerp,layY,headRest2,bodyShadow,chestF,thumb,plateDisc,box,add,rod,steel,vinyl,cyl,scene,ss,win} from './_f_glutes_core_neck.js';
const pl=plateDisc(1.4,.32),AZ=4.0;
cyl(.38,5.0,vinyl(),scene,V(0,1.62,AZ+.62));cyl(.15,6.2,steel,scene,V(0,1.62,AZ+.62));for(const s of [1,-1]){add(box(.35,1.7,.35),steel,V(3.05*s,1.0,AZ+.62));add(box(.6,.35,3.2),steel,V(3.05*s,.2,AZ+.3))}
start({follow:0,primary:'abs',secondary:[],cam:[29,13,13],cam2:[-30,12,14],setup:{cam:[29,13,13]},fault:{red:['neck'],phase:u=>{const h=.26;if(u<.18)return [h*ss(0,.18,u),ss(.0,.12,u),1];if(u<.38)return [h,1,1];if(u<.52)return [h,1-ss(.38,.51,u),1];if(u<.7)return [h+(1-h)*ss(.52,.7,u),0,1];if(u<.75)return [1,0,1];return [1-ss(.75,.985,u),0,1]}},rects:[[0,-.5,3.4,2.6],[3.05,AZ+.3,.6,3.2],[-3.05,AZ+.3,.6,3.2]],update(r0,m){const b=m.bad,q=1-m.set,r=q>0?.92*(1-win(q,.02,1)):r0;
 const p=-90+76*Math.pow(r,1.7),sp=lerp(0,16,r)+34*Math.sin(Math.PI*Math.min(1,r))*(1-.7*b),H=V(0,Math.max(layY(p),.84)-.42*r*r,0),N0=headRest2(V(0,1.13,0),-90,0),neck=lerp(N0.neck,5,Math.min(1,r*1.6)),head=lerp(N0.head,2,Math.min(1,r*1.6));let c;
 pose({pelvis:H,pitch:p,spine:sp,neck:neck+38*b,head:head+22*b,clav:{p:12},arm:(S,s)=>{c=chestF();const f=c.d(-s*.3,.35,.9).normalize(),pm=c.d(-s,0,-.2);pm.addScaledVector(f,-pm.dot(f)).normalize();return {G:c.p(1.33*s,5.25,1.72),f,k:thumb(f,pm,s),pole:c.d(s,-.9,.1),curl:.75}},
  leg:(h,s)=>({A:V(1.2*s,.71,AZ),pole:V(.08*s,1,.2)})});
 pl.position.copy(c.p(0,5.15,1.72));pl.quaternion.copy(c.R)}});
