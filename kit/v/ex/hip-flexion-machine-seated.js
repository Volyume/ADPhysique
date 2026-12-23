import {roller,handles,onThigh,armMix,win,tower,pulley,LS} from './_d_leg_machines.js';
import {start,pose,V,D,lerp,rot,X,Y,group,rod,bx,pad,cyl,steel,dark,chrome,link,redSide,DIM} from './_wI.js';
// seat without a back, the left leg hangs under a roller on a side lever that turns at hip height
const top=5.9,H=V(0,top+.85,0),PX=3.05,tw=tower({z:-7.2,h:10.4,travel:2.4,n:12}),arm=handles(2.2,6.05,-.75,4.9);
pad(3.0,.6,2.5,0,top-.3,-.05);bx(.8,.4,2.4,steel,0,top-.8,-.1);bx(.75,top-1,.75,steel,0,(top-1)/2+.1,-.2);bx(.7,.45,9.6,steel,0,.24,-2.4);bx(4.6,.45,.7,steel,0,.24,1.9);
bx(PX+.6,.45,.7,steel,PX/2+.15,.24,-.0);bx(.5,H.y+.2,.6,steel,PX+.55,(H.y+.2)/2,0);bx(1.9,.25,2.2,dark,-1.2,1.35,3.75);bx(.45,1.2,.45,steel,-1.2,.62,3.6);bx(.5,.35,2.4,steel,-1.2,.2,2.7);
const g=group(V(0,H.y,0)),TZ=DIM.LT*.74;roller(1.7,.5,g,V(1.15,1.30,TZ));rod(V(1.9,1.30,TZ),V(PX,1.30,TZ),.15,chrome,g);rod(V(PX,0,0),V(PX,1.30,TZ),.2,steel,g);cyl(.95,.2,dark,g,V(PX+.12,0,0));cyl(.3,.9,chrome,g,V(PX+.25,0,0));
link(.06,dark).set(V(PX+.12,H.y-.1,-.95),V(PX+.12,.75,-.95));pulley(V(PX+.12,.7,-1.3),X,.35);link(.06,dark).set(V(PX+.1,.45,-1.4),V(.4,.55,-6.6));
redSide(1);start({primary:'quads',secondary:[],first:'lift',cam:[29,9,18],cam2:[-20,12,27],setup:{cam:[29,9,18]},fault:{red:['lower_back'],dim:.45,cam:[33,7,5]},rects:[...tw.rects,[0,-2.4,.7,9.6],[0,1.9,4.6,.7],[PX/2,0,PX+1,.7],[-1.2,3.4,1.9,2.8]],update(r,m){const b=m.bad,q=1-m.set,hu=win(q,.3,.9),a=lerp(-9,40,r*(1-.12*b));g.rotation.x=-a*D;tw.set(r*(1-.12*b));
 pose({pelvis:H.clone().add(V(0,0,.1*q+.15*b)),pitch:lerp(1,-3,r)-30*b+8*q,spine:16*q+14*b,neck:2+8*q+8*b,head:3+5*q,clav:{e:-1},arm:(S,s)=>armMix(hu,onThigh(7.55,2.0,1.35)(S,s),{...arm(S,s),pole:V(.6*s,0,-1)},V(1.0*s,.3,-.2)),
  leg:(h,s)=>{if(s<0)return {A:V(-1.2,2.19,3.3),pole:V(-.05,1,1),foot:rot(Y,-5)};const A=a*D,K=h.clone().add(V(.03,Math.sin(A)*DIM.LT,Math.cos(A)*DIM.LT)),sh=lerp(5,-3,r)*D;return {A:K.clone().add(V(0,-Math.cos(sh)*(LS-.01),Math.sin(sh)*(LS-.01))),pole:V(0,1,.6),foot:rot(Y,4).multiply(rot(X,14))}}})}});
