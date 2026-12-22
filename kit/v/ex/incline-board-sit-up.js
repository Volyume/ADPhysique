import {start,pose,V,lerp,ss,board,layY,headRest2,win,crossed,armMix,behindHead,handsFwd} from './_wD3.js';
const B=board(20),{w,K,A,DEC}=B;
// mistake: hands behind the head haul the neck forward, then go back across the chest
start({follow:0,primary:'abs',secondary:[],cam:[29,9,13],cam2:[-29,10,15],setup:{cam:[29,9,13]},fault:{red:['neck'],cam:[30,8,10],phase:u=>u<.12?[0,ss(0,.12,u),1]:u<.28?[.3*ss(.12,.28,u),1,1]:u<.44?[.3,1,1]:u<.60?[.3,1-ss(.44,.60,u),1]:u<.77?[lerp(.3,1,ss(.6,.77,u)),0,0]:u<.8?[1,0,0]:[1-ss(.8,.985,u),0,0]},rects:B.rects,update(r0,m){const b=m.bad,q=1-m.set,r=q>0?.94*(1-win(q,.02,1)):r0;
 const pl=-90+76*Math.pow(r,1.7)+DEC*.9*r,p=pl-DEC,sp=lerp(0,18,r)+34*Math.sin(Math.PI*Math.min(1,r))*(1-.5*b),Hy=Math.max(layY(pl),.84)-.3*r*r,N0=headRest2(V(0,1.13,0),-90,0),e=Math.min(1,r*1.6),nk=lerp(N0.neck,5,e)+34*b,hd=lerp(N0.head,2,e)+22*b;
 pose({pelvis:w(Hy,0),pitch:p,spine:sp,neck:nk,head:hd,clav:{p:10*(1-b)},thumb:{L:0,R:0},arm:(S,s)=>{const c=crossed(S,s),a=b?armMix(1-ss(0,1,b),(()=>{const h=behindHead(nk,hd)(S,s);h.pole.add(V(0,0,0));return h})(),c,V(s*2.3,.3,.9),0):c;return q?armMix(win(q,.15,.8),handsFwd(K.y+.75,K.z-1.1,1.6)(S,s),a,V(.5*s,.6,.8),0):a},
  leg:(h,s)=>({A:V(1.2*s,A.y,A.z),pole:V(.05*s,1,.5)})})}});
