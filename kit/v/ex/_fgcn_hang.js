import {start,pose,V,lerp,chain,fk,box,add,rod,steel,chrome} from './_f_glutes_core_neck.js';
// hang from a fixed bar; a(r) gives the legs {th,kn,pf} and t = how far the pelvis curls under (deg)
export function hang(a,cam=[25,3,28]){const GY=21.6,GX=2.35;rod(V(-5.2,GY,0),V(5.2,GY,0),.16,chrome);
 for(const s of [1,-1]){add(box(.6,GY+.5,.6),steel,V(5.4*s,(GY+.5)/2,0));add(box(.8,.45,7),steel,V(5.4*s,.24,0));for(const z of [1,-1])rod(V(5.4*s,.4,2.9*z),V(5.4*s,4.6,.1*z),.2,steel)}
 add(box(11.4,.5,.5),steel,V(0,.27,-3.2));
 start({primary:'abs',secondary:[],cam,rects:[[5.4,0,.8,7],[-5.4,0,.8,7],[0,-3.2,11,.5]],update(r){const {th,kn,pf,t}=a(r),p=3-t,sp=t*.9,S=V(0,GY-5.95,-.12-.3*r),c=chain(p,sp)(6.35,.21),H=V(0,S.y-c.y,S.z-c.z);
  pose({pelvis:H,pitch:p,spine:sp,neck:lerp(-2,5,r),head:2,clav:{e:17},arm:(s0,s)=>({G:V(GX*s,GY,0),k:V(-s,0,0),pole:V(s,0,-.35)}),leg:(h,s)=>fk(h,s,th,kn,-4,pf)})}})}
