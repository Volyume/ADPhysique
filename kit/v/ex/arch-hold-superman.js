import {start,pose,V,D,lerp,ss,rot} from './_wA.js';
const ph=t=>t<.1||t>4.6?0:t<1.1?ss(.1,1.1,t):t<3.3?1-.02*(1-Math.cos((t-1.1)/2.2*4*Math.PI)):1-ss(3.3,4.6,t);
start({primary:'back',secondary:['glutes'],cam:[28,13,-19],cam2:[-29,9,17],setup:{cam:[30,12,14]},phase:ph,follow:0,fault:{red:['neck'],cam:[31,14,-7],phase:u=>u<.24?[ss(0,.24,u),ss(.04,.24,u),1]:u<.46?[1,1,1]:u<.60?[1,1-ss(.46,.60,u),1]:u<.76?[1,0,1]:[1-ss(.76,.98,u),0,1]},rects:[[0,.5,3.4,6.4],[.95,-6,1,4],[-.95,-6,1,4]],update(r,m){const b=m.bad,q=1-m.set,sp=-lerp(0,27,r)*(1-.72*b)-10*q,tl=lerp(0,13,r)*(1-.55*b)*D;
 pose({pelvis:V(0,1.02,0),pitch:lerp(90,86,r)+2*b,spine:sp,neck:lerp(-16,-2,r)-33*b,head:lerp(-13,-2,r)-26*b,clav:{e:lerp(14,18,r)-10*q,p:0},
  arm:(S,s)=>{const e=(lerp(-6.5,18,r)-9*b)*D,g=V(S.x+.35*s,S.y+5.85*Math.sin(e),S.z+5.85*Math.cos(e));if(r<.02)g.y=Math.max(.32,g.y);if(q){const h=V(3.3*s,.32,S.z-.6);g.lerp(h,q);g.y+=.5*Math.sin(Math.PI*q);g.x+=.9*s*Math.sin(Math.PI*q)}
   const f=V(0,Math.sin(e)*(1-q),Math.cos(e)).normalize();return {G:g,f,k:V(-s,0,0),curl:.08,pole:V(s,.35+.6*q,-.2-.3*q)}},
  leg:(h,s)=>({A:V(1.0*s,h.y+(-.12-.35*(1-r)+7.93*Math.sin(tl)),h.z-7.93*Math.cos(tl)),pole:V(0,-1,0),foot:rot(V(1,0,0),160)})})}});
