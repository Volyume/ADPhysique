import {start,V,lerp,ss,pose,dir,fk,stand,redSide,dumbbell,along,out,vAtStart,hang,VA} from './_wL.js';
redSide(1);const db=dumbbell({r:.72,w:.75});
start({primary:'triceps',secondary:[],follow:0,cam:[27,6,-20],cam2:[24,6,24],setup:{cam:[24,6,24]},fault:{phase:vAtStart(.7),red:['elbows','shoulders'],cam:[5,6,34]},update(r0,M){const x=M.bad,j=1-M.set,r=r0+.97*(1-r0)*j;
 const P={pelvis:V(0,8.55,0),pitch:1,neck:3,clav:{L:{e:18,p:4},R:{e:8,p:16}},leg:stand(1.45),thumb:{R:0},arm:(S,s)=>{if(s>0)return fk(S,s,{u:dir(s,171,-.04+.60*x),fa:dir(s,lerp(294,181,r),lerp(-.26,-.03,r)-.2*x),g:140});
   // free hand holds the front of the working arm just below the elbow
   const l=out.L,u=l&&l.E?l.E.clone().sub(l.S).normalize():V(0,1,0),E=l&&l.E?l.E.clone():V(2,13.4,.4),n=V(0,0,1).addScaledVector(u,-u.z).normalize(),f=V(.86,.42,.16).normalize(),o={G:E.addScaledVector(u,-.62).addScaledVector(n,.72).add(V(-.1,0,0)),f,k:V(-.35,1,0),pole:V(-.45,-.8,.75),curl:.35,gp:.12};return VA.mix(o,hang(S,s),ss(0,.7,j))}};pose(P);pose(P);along(db,out.L.G,out.L.k)}});
