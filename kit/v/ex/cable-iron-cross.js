import {start,pose,V,lerp,columns,handles,sweep,split,midFault} from './_wH.js';
// both pulleys low, arms long, hands sweep up and across to chest height
const c=columns({X:8.9,Z:-1.0,py:1.5}),h=handles(c.P),arm=sweep(V(.95,-.42,.06),V(-.27,-.02,.96),5.72);
start({primary:'chest',secondary:[],first:'lift',cam:[10,4,37],cam2:[-26,8,26],setup:{cam:[-26,8,26]},fault:{red:['biceps','elbows'],cam:[9,9,36],phase:midFault(.45)},follow:0,rects:c.rects,update(r,M){const x=M.bad,j=1-M.set;
 pose({pelvis:V(0,8.28-.12*j,-.25-.5*j),pitch:lerp(6,5,r)-6*j,spine:4*j,neck:-3,clav:{e:lerp(-4,-6,r),p:lerp(-3,7,r)},arm:(S,s)=>{const o=arm(S,s,r,-.25,1-.24*j);if(x>0){o.G.lerp(V(s*2.75,S.y-.75,S.z+2.7),x*.9);o.pole.lerp(V(s*.35,-1,-.25),x);o.k.lerp(V(s*.7,.35,.5),x).normalize()}return o},leg:split()});h();c.set(r*(1-.1*x))}});
