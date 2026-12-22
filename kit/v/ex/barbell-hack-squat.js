import {start,pose,V,lerp,keys,sq,barbell,LEN} from './_wC.js';
const bar=barbell({plates:[[2.0,.42]],half:9.2,grip:6.4}),gx=2.8,Z=[[0,-1.42],[.35,-1.75],[.62,-1.45],[1,-.45]];
start({primary:'quads',secondary:['glutes'],first:'lower',cam:[30,5,-14],cam2:[29,6,18],setup:{cam:[30,5,-14]},fault:{red:['lower_back','upper_back'],cam:[33,5,2]},update(r,m){const b=m.bad;let g=null;
 sq(r,m,{x:1.45,x0:1.45,yaw:11,kp:.24,sh:[1,37],th:[3,91],p:[1,21],slo:.8,dp:16*b,spine:34*b,dth:-5*b,nk:-6*b,clav:{e:-3,p:lerp(-8,-3,r)+10*b},arm:(S,s)=>{const z=keys(r,Z)+.25*b,y=S.y-Math.sqrt(LEN*LEN-(gx-Math.abs(S.x))**2-(S.z-z)**2);g=V(0,y,z);return {G:V(gx*s,y,z),k:V(-s,0,0),pole:V(.6*s,0,-1)}}});bar.position.copy(g)}});
