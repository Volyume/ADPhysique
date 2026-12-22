import {start,V,D,lerp,ss,DIM,rot,Y,stepK,rod,bx,link,steel,dark,bandM,out,liveFeet} from './_wK.js';
import {pose} from './_e_arms.js';
import {startFault} from './_c_squat_hinge.js';
// band round a low post behind; both ends come forward between the legs
const ZP=-8.2,PY=1.35;bx(.9,9,.9,steel,0,4.5,ZP);bx(4.6,.45,.9,steel,0,.24,ZP);bx(.8,.45,4,steel,0,.24,ZP-.6);for(let i=0;i<7;i++)bx(.94,.14,.14,dark,0,2.6+i*.95,ZP+.44);
rod(V(-.5,PY,ZP+.0),V(.5,PY,ZP),.62,bandM);const b=[1,-1].map(()=>[link(.1,bandM),link(.13,bandM)]);
const RC=[[0,ZP,4.6,.9],[0,ZP-.6,.8,4]];start({follow:0,primary:'hamstrings',secondary:['glutes'],cam:[31,5,-13],cam2:[31,6,18],setup:{cam:[31,5,-13]},fault:{red:['hips','lower_back'],cam:[33,5,6],phase:startFault},rects:RC,update(r0,m){const r=Math.min(1,r0+1-m.set),q=1-r,bd=m.bad,hq=q*(1-.72*bd);
 const F=s=>{const k=stepK(bd,s,[[0,.5],[.5,1]],.45);return {z:2.3*k.k,y:bd<1?k.y:0}},zc=(F(1).z+F(-1).z)/2;
 const a=lerp(1,34,hq)*D,c=lerp(1,6,hq)*D,K=V(0,.71+DIM.LS*Math.cos(c),DIM.LS*Math.sin(c)),H=V(0,K.y+DIM.LT*Math.cos(a)-.12-.06*Math.sin(Math.PI*bd),zc+K.z-DIM.LT*Math.sin(a)+.25*bd*q),p=lerp(-1,64,hq)+4*bd*q,L=DIM.LUP+DIM.LF+DIM.GR-.1,ph=lerp(12,-37,hq)*D;
 pose({pelvis:H,pitch:p,neck:-p*.12,head:-p*.1,clav:{e:-3,p:6},arm:(S,s)=>{const x=.42,l=Math.sqrt(L*L-(S.x*s-x)**2);return {G:V(x*s,S.y-l*Math.cos(ph),S.z+l*Math.sin(ph)),k:V(0,Math.sin(ph),Math.cos(ph)),pole:V(.7*s,0,-1)}},
  leg:(h,s)=>{const f=F(s);return {A:V(2.0*s,.71+f.y,f.z),pole:V(.2*s,0,1),foot:rot(Y,12*s)}}});
 [1,-1].forEach((s,i)=>{const o=out[s>0?'L':'R'],g=o.G;b[i][0].set(g.clone().addScaledVector(o.k,-.4),V(.38*s,PY,ZP+.55));b[i][1].set(g.clone().addScaledVector(o.k,.62),g.clone().addScaledVector(o.k,-.55))});liveFeet(RC)}});
