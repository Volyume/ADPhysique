import {column1,handles,sweep,start,pose,V,lerp,rot,handOnHip,redArm} from './_wB.js';
redArm(1);const c=column1({X:9.2,Z:-1.0,py:12.5,H:18}),h=handles(c.P,['L']),arm=sweep(V(.95,-.07,.10),V(-.60,-.10,.80),5.7);
start({primary:'chest',secondary:[],first:'lift',cam:[-8,7,37],cam2:[-31,9,14],setup:{cam:[-8,7,37]},fault:{red:['shoulders'],cam:[8,16,33]},follow:0,rects:c.rects,update(r,M){const x=M.bad,j=1-M.set,H=V(-.15*(1-j),8.5-.08*(1-j),0);
 pose({pelvis:H,pitch:3+3*x,spine:5*j+7*x,twist:-20*x,neck:-2+4*j,thumb:{R:0},clav:{L:{e:lerp(-1,-1,r)+9*x,p:lerp(-8,5,r)+24*x},R:{e:-1}},arm:(S,s)=>s>0?arm(S,s,r,-.25,1-.24*j):handOnHip(H,s,3),
  leg:(q,s)=>({A:V(1.65*s,.71,s>0?.35:-.35),pole:V(.13*s,0,1),foot:rot(V(0,1,0),8*s)})});h();c.set(r)}});
