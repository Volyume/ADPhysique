import {start,pose,V,D,lerp,calfS,step,bounceP,bentPitch,tkv,pad,bx,steel,chrome,link,rod,tower,DIM,out,clamp} from './_wK2.js';
// padded lever on the hips, pivot and stack in front, forearms on a pad
const h=1.5,m=calfS(h,{hz:-.35,A0:-26}),R=step({y:h,z0:-.3,d:2.6,w:4.8}),SY=10.3,pt=7.3,ZS=5.0,LF=DIM.LF,PV=V(0,11.6,10.0),X0=3.3;
pad(4.4,.7,3.6,0,pt-.35,ZS+1.6);bx(3.2,.3,2.8,steel,0,pt-.85,ZS+1.6);bx(.8,pt-1,.8,steel,0,(pt-1)/2,ZS+1.9);bx(.8,.45,8.4,steel,0,.24,6.6);
const tw=tower({z:11.4,h:15.5,w:4.2,travel:2.6});for(const s of [1,-1]){bx(.6,12.6,.7,steel,X0*s,6.3,10.0);bx(1.6,.45,.7,steel,(X0-.5)*s,.24,10.4)}rod(V(-X0-.5,PV.y,PV.z),V(X0+.5,PV.y,PV.z),.22,chrome);
const hp=pad(3.6,.75,1.7,0,0,0),pl=bx(3.0,.16,1.3,steel,0,0,0),cr=link(.2,steel),ar=[link(.24,steel),link(.24,steel)],st=link(.18,steel);let y0=null;
const mv=(a,b,u)=>a.clone().lerp(b,u);
start({primary:'calves',secondary:[],cam:[30,6,-17],cam2:[33,6,9],setup:{cam:[33,7,4]},fault:{red:['ankles'],cam:[34,3,-6],phase:bounceP(4,.45)},rects:[...R,...tw.rects,[0,6.6,.8,8.4],[X0,10,.7,.8],[-X0,10,.7,.8]],update(r,mm){const q=1-mm.set,P=m(r),pitch=bentPitch(P,SY),pp=pitch-7*q;
 pose({...P,pitch:pp,spine:9*q,neck:-12-4*q,head:-10,clav:{e:2},arm:(S,s)=>{const f=V(-.42*s,-.03,1).normalize(),E=V(2.0*s,pt+.42,S.z+.15-.4*q);return {G:E.addScaledVector(f,LF+.86).add(V(0,-.05,0)),f,k:V(-.35*s,1,0),pole:V(.1*s,-1,-.35),curl:.75}}});
 const c=P.pelvis.clone().add(tkv(.55,-1.42,pp));hp.position.copy(c);const a=Math.atan2(c.y+.75-PV.y,PV.z-c.z);hp.rotation.x=(pp-90)*D*.7;pl.position.copy(c).add(V(0,.45,0));pl.rotation.x=hp.rotation.x;
 const T=c.clone().add(V(0,.75,0));cr.set(T.clone().setX(-X0),T.clone().setX(X0));[1,-1].forEach((s,i)=>ar[i].set(T.clone().setX(X0*s),PV.clone().setX(X0*s)));const B=PV.clone().add(V(0,-Math.sin(-a)*1.0,Math.cos(a)*1.0));st.set(PV,B);y0??=c.y;tw.set(clamp((c.y-y0)/2.6))}});
