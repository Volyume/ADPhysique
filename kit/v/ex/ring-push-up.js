import {start,pose,toes,V,D,lerp,plank,trxFrame,ring,out,seq} from './_wH.js';
const f=trxFrame({AY:14.2,AZ:5.3,PZ:12.5,x:3.5}),R=[ring(),ring()],Z=5.15,Y=1.0,rr=[...f.rects,[.95,-8,.9,1],[-.95,-8,.9,1],[0,-1,2.6,9]];
start({primary:'chest',secondary:['triceps','front_delts'],first:'lower',cam:[27,6,20],cam2:[-29,8,14],setup:{cam:[-29,8,14]},fault:{red:['shoulders','elbows'],cam:[25,17,16]},follow:0,rects:rr,update(r,M){const x=M.bad,j=1-M.set,a=lerp(20,0,r)+45*x,
 o={kneel:j,toe:V(0,.12,-8.4),sh:lerp(6.15,2.45,r)+.35*x,phi:lerp(65,80,r),clav:{e:3*x,p:lerp(4,-7,r)},arm:(S,s)=>({G:V(s*(lerp(2.75,2.95,r)+.85*x),Y,Z+.25*x*s),k:V(-s*Math.sin(a*D),0,Math.cos(a*D)),pole:V(s*lerp(lerp(.45,.32,r),1.7,x),lerp(.3,.05,x),lerp(-1,-.05,x))})},g=plank(o);
 pose({pelvis:g.P,pitch:g.pt,neck:-14+14*j,head:-8,clav:o.clav,arm:o.arm,leg:(H,s)=>{const t=toes(V(s*.95,.12,-8.4),o.phi,s);return {A:t.A,foot:t.foot,pole:V(.05*s,-1,0)}}});
 ['L','R'].forEach((k,i)=>R[i].put(out[k].G,out[k].k,f.T(i?-1:1)))}});
