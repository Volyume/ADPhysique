import {keepAmber} from './_vf.js';
import {start,V,lerp,ss,sq,ssb,bx,rod,cyl,steel,dark,chrome,upFault,stepK} from './_wC.js';
// safety bar on the shoulders, both hands rest on the handles of a rack in front
const bar=ssb(),ZR=5.0,GY=10.4;for(const s of [1,-1]){bx(.55,17,.55,steel,2.9*s,8.5,ZR);bx(.6,.45,6.4,steel,2.9*s,.24,ZR+1.4);rod(V(2.9*s,GY-.95,ZR-.2),V(1.95*s,GY-.8,ZR-.95),.13,steel);rod(V(2.9*s,GY+.95,ZR-.2),V(1.95*s,GY+.8,ZR-.95),.13,steel);rod(V(1.95*s,GY-.85,ZR-.95),V(1.95*s,GY+.85,ZR-.95),.18,dark);bx(.68,2.4,.68,dark,2.9*s,GY,ZR)}
bx(5.8,.5,.5,steel,0,16.75,ZR);bx(5.8,.45,.5,steel,0,.24,ZR+4.2);
start({primary:'quads',secondary:['glutes','hamstrings'],first:'lower',cam:[31,5,8],cam2:[-29,6,-15],setup:{cam:[31,5,8]},fault:{red:['biceps','forearms','shoulders'],cam:[26,9,16],phase:upFault(.55)},rects:[[2.9,ZR+1.4,.6,6.4],[-2.9,ZR+1.4,.6,6.4],[0,ZR+4.2,5.8,.5]],update(r,m){const b=m.bad;
 sq(r,m,{x:1.85,yaw:17,sh:[1,33],th:[4,97],p:[2,12],dip:.45,dz:1.4*b,dy:.2*b,dp:-23*b,spine:10*b,neck:-3+8*b,head:0,clav:{e:-1,p:4},arm:(S,s)=>({G:V(1.95*s,GY,ZR-.95),k:V(0,1,0),f:V(-.1*s,.0,1),pole:V((.55+.5*b)*s,-1+.4*b,-.4-.8*b)})});bar.put()}});
