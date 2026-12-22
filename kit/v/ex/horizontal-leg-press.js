import {chair,tower} from './_d_leg_machines.js';
import {start,pose,V,lerp,ss,rot,X,Y,group,bx,rod,steel,dark,chrome,plate,add,box,cyl,toe,stepK} from './_wC.js';
// seat fixed, foot platform runs away on two level rails; cable from the platform under the seat to the stack behind
const top=3.7,c=chair({top,zf:1.6,back:-32,zb:-4.6,bl:6.8}),tw=tower({z:-7.6,h:10.4,travel:3.4,n:13}),HY=top+.85,FY=HY+.15,sl=group();
for(const s of [1,-1]){rod(V(2.1*s,1.55,1.8),V(2.1*s,1.55,12.4),.17,chrome);bx(.5,1.3,.5,steel,2.1*s,.75,1.8);bx(.5,1.3,.5,steel,2.1*s,.75,12.4);bx(.5,.45,11,steel,2.1*s,.24,7.1);
 for(const z of [.55,2.35])bx(.7,.7,.9,dark,2.1*s,1.55,z,sl);bx(.4,.4,2.9,steel,2.1*s,1.95,1.45,sl);rod(V(2.1*s,1.95,2.5),V(2.1*s,5.6,.45),.2,steel,sl);bx(.4,5.6,.35,steel,2.1*s,4.55,.36,sl);
 rod(V(2.3*s,4.45,-1.35),V(2.3*s,4.45,.15),.17,dark);rod(V(2.3*s,4.45,-1.3),V(1.2*s,3.2,-1.3),.13,steel);rod(V(2.3*s,4.45,.1),V(1.2*s,3.2,.1),.13,steel)}
bx(4.8,.45,.6,steel,0,.24,12.4);bx(4.8,.45,.6,steel,0,.24,1.8);bx(5.6,5.6,.3,steel,0,4.55,.15,sl,.1);for(let i=0;i<8;i++)bx(5.0,.12,.05,dark,0,2.2+i*.68,-.01,sl,.02);bx(.7,.45,3.6,steel,0,.24,-6);
const wire=rod(V(0,.75,-7.4),V(0,.75,1),.06,dark);const {link}=await import('../kit.js');const w2=link(.06,dark);
start({primary:'quads',secondary:['glutes','hamstrings'],cam:[32,8,11],cam2:[-31,10,13],setup:{cam:[32,8,11]},fault:{red:['ankles','calves'],cam:[34,6,-2]},rects:[...c.rects,...tw.rects,[2.1,7.1,.5,11],[-2.1,7.1,.5,11],[0,12.4,4.8,.6]],update(r,m){const b=m.bad,q=1-m.set,z=lerp(3.75,7.35,r)+.45*b;tw.set(r);sl.position.z=z+.71;w2.set(V(0,.75,1),V(0,1.9,z+1.0));
 pose({pelvis:V(0,HY,.35*q),pitch:-32+20*q,spine:10*q,neck:16-4*q,head:8,clav:{e:-2},arm:(S,s)=>({G:V(2.3*s,4.45,-.6),f:V(0,-1,.25),k:V(0,.25,1),pole:V(.8*s,-.2,-1)}),
  leg:(H,s)=>{const k=stepK(m.set,s,[[.3,.6],[.62,.92]],.5),o=toe(V(0,.71,0),s,34*b,6*s),off=o.A.clone().add(V(0,-.71,0)),bs=rot(X,-90);off.applyQuaternion(bs);return {A:V(lerp(1.2,1.5,k.k)*s,lerp(FY-1.0,FY,k.k),z-k.y).add(off),pole:V(.2*s,1,-.25),foot:o.foot.premultiply(bs)}}})}});
