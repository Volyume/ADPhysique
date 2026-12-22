// sandbag get-up: floor to standing with the bag hugged on the left side of the chest (stages copied from the kettlebell get-up)
import {pose,V,Q,D,lerp,ss,clamp,rot,out,DIM,THREE,scene,B,bi,keys,toe,X,Y,LEN,flat,headTurn,blobs,go,faultSeq} from './_k_ballistic.js';
import {sandbag,chestF,thumb} from './_wD3.js';
const bag=sandbag({r:1.0,l:4.3});
const bc=(b,q)=>V(lerp(.75,1.0,b),4.95-.7*b,2.2+1.35*b);
const hug=(s,b,q)=>{const c=chestF(),C=bc(b,q),f=c.d(-.93*s,-.10,.30).normalize(),pm=c.d(-.30*s,0,-1);pm.addScaledVector(f,-pm.dot(f)).normalize();return {G:c.p(s>0?C.x-.1:C.x-.75,C.y+(s>0?.45:-.75),C.z+1.12),f,k:thumb(f,pm,s),pole:c.d(1*s,-.6,-.1),curl:.3}};
const put=(b,q)=>{const c=chestF();bag.position.copy(c.p(...bc(b,q).toArray()));bag.quaternion.copy(c.R).multiply(rot(V(0,0,1),84+14*b))};
const HP=V(-5.0,.12,-1.65),HF=V(-.53,0,.85).normalize();
const GU=[
 {H:[0,1.12,0],u:[0,0,-1],l:[1,0,0],sp:0,sd:0,tw:0,nk:0,hd:0,ht:0,ra:[-1.75,.62,7.75],rp:[-.12,1,.1],rf:-84,rt:0,lp:[.18,.5,1],hw:1,ha:[0,0,0],hp:[-.8,-.1,-.6],hy:8},
 {H:[-.12,1.14,0],u:[-.22,.50,-.84],l:[.88,.46,0],sp:10,sd:0,tw:4,nk:-6,hd:-4,ht:12,ra:[-1.75,.62,7.75],rp:[-.12,1,.1],rf:-84,rt:0,lp:[.18,.5,1],hw:1,ha:[0,0,0],hp:[.1,-1,-.35],hy:8},
 {H:[-.1,1.2,-.05],u:[-.28,.85,-.42],l:[.90,.42,0],sp:4,sd:0,tw:4,nk:-20,hd:-18,ht:14,ra:[-1.75,.62,7.7],rp:[-.12,1,.1],rf:-84,rt:0,lp:[.18,.5,1],hw:1,ha:[0,0,0],hp:[-.3,.1,-1],hy:8},
 {H:[-.3,3.2,.1],u:[-.52,.62,-.52],l:[.72,.70,0],sp:0,sd:0,tw:4,nk:-16,hd:-14,ht:40,ra:[-1.6,.75,6.5],rp:[-.2,1,.5],rf:-60,rt:0,lp:[.18,.4,1],hw:1,ha:[0,0,0],hp:[-.3,.1,-1],hy:6},
 {H:[-.45,4.5,-.35],u:[-.60,.71,-.36],l:[.76,.65,0],sp:0,sd:30,tw:3,nk:-6,hd:-6,ht:62,ra:[-1.35,.71,-5.4],rp:[-.05,-1,.5],rf:66,rt:1,lp:[.18,.4,1],hw:1,ha:[0,0,0],hp:[-.3,.1,-1],hy:4},
 {H:[-.1,4.12,-.25],u:[0,1,0],l:[1,0,0],sp:0,sd:0,tw:0,nk:-20,hd:-18,ht:8,ra:[-1.35,.71,-5.4],rp:[-.05,-1,.5],rf:66,rt:1,lp:[.15,.4,1],hw:0,ha:[-3.0,-5.6,.35],hp:[-.4,0,-1],hy:0},
 {H:[0,8.5,3.2],u:[0,1,.02],l:[1,0,0],sp:0,sd:0,tw:0,nk:-20,hd:-18,ht:8,ra:[-1.4,.71,3.2],rp:[-.12,0,1],rf:0,rt:0,lp:[.12,0,1],hw:0,ha:[-2.95,-5.8,.35],hp:[-.4,0,-1],hy:0}];
const MIDS=[[3.35,{ra:[-1.5,1.0,3.6],rp:[-.7,.1,1],rf:-20}],[3.6,{ra:[-1.6,1.0,.6],rp:[-.8,-.35,.95],rf:20}],[3.82,{ra:[-1.5,.9,-2.6],rp:[-.5,-.75,.75],rf:50}],[4.5,{hw:.35}],[5.45,{H:[.05,6.3,1.35],u:[0,.98,.16],ra:[-1.3,.71,-3.4],rp:[-.08,-.2,1],rf:50,rt:.75}],[5.72,{ra:[-1.35,1.75,.6],rp:[-.08,.1,1],rf:18,rt:0}]];
let gt=null;
const trackS=()=>{const ch={};const put=(t,o)=>{const f=flat(o);for(const c in f)(ch[c]??=[]).push([t,f[c]])};[...GU.map((o,i)=>[i,o]),...MIDS].sort((a,b)=>a[0]-b[0]).forEach(([t,o])=>put(t,o));return s=>{const p={};for(const c in ch)p[c]=keys(clamp(s,0,6),ch[c]);return p}};
export function bagUp(place,s,{q=0,bad:bd=0}={}){gt??=trackS();const p=gt(s),v=n=>V(p[n+0],p[n+1],p[n+2]),u=v('u').normalize(),l=v('l');l.addScaledVector(u,-l.dot(u)).normalize();const f=l.clone().cross(u),E=new THREE.Euler().setFromRotationMatrix(new THREE.Matrix4().makeBasis(l,u,f),'YZX');
 const LA=V(1.4,.71,3.2),H=v('H');
 pose({pelvis:H,yaw:E.y/D,roll:E.z/D,pitch:E.x/D,spine:p.sp,side:p.sd,twist:p.tw,neck:p.nk+(p.rest||0),head:p.hd,clav:{L:{e:6,p:0},R:{e:p.hy,p:0}},
  arm:(S,sd)=>{if(sd>0)return hug(1,bd,q);const P=HP.clone(),fr=S.clone().add(v('ha')),w=clamp(p.hw),G=fr.lerp(P,w),d=G.clone().sub(S),L=d.length(),mx=LEN+.3*w*w*w;if(L>mx)G.copy(S).addScaledVector(d,mx/L);
   const free=V(-.05,-1,.1),f=w>.02?free.lerp(HF,ss(0,.8,w)).normalize():null,pole=v('hp').normalize();
   // the elbow may rest on the floor, never sink into it
   if(f){const W=G.clone().addScaledVector(f,-DIM.GR).setY(G.y+.3*w),n=W.clone().sub(S),dd=Math.min(n.length(),DIM.LUP+DIM.LF-.02);n.normalize();const ca=(DIM.LUP**2+dd*dd-DIM.LF**2)/(2*DIM.LUP*dd),sa=Math.sqrt(Math.max(0,1-ca*ca))*DIM.LUP,by=S.y+n.y*ca*DIM.LUP,up=Y.clone().addScaledVector(n,-n.y).normalize(),h0=.66;
    const pp=pole.clone().addScaledVector(n,-pole.dot(n)).normalize(),y0=by+pp.y*sa;if(y0<h0&&sa>.01){const c=clamp((h0-by)/sa/up.y,-1,1),sd_=pp.clone().addScaledVector(up,-pp.dot(up));if(sd_.length()<.05)sd_.set(-1,0,-1).addScaledVector(n,V(1,0,1).dot(n)).addScaledVector(up,V(1,0,1).dot(up));sd_.normalize();pole.copy(up).multiplyScalar(c).addScaledVector(sd_,Math.sqrt(1-c*c))}}
   const T={G,f,k:V(.3,0,1).lerp(V(.85,0,.53),w).normalize(),pole,curl:lerp(.3,-.12,w)},h0=ss(.08,.8,s);if(h0>=1)return T;const h=hug(-1,bd,q),fT=f||V(-.1,-1,.1);return {G:h.G.lerp(T.G,h0).add(V(-.9*Math.sin(Math.PI*h0),.5*Math.sin(Math.PI*h0),0)),f:h.f.lerp(fT,h0).normalize(),k:h.k.lerp(T.k,h0).normalize(),pole:h.pole.lerp(T.pole,h0),curl:lerp(.3,T.curl,h0)}},
  leg:(h,sd)=>{if(sd>0)return q>0?{A:LA.clone().lerp(V(1.5,.62,7.7),q).add(V(0,1.0*Math.sin(Math.PI*q),0)),foot:rot(Y,8).multiply(rot(X,-80*q)),pole:v('lp')}:{A:LA,foot:rot(Y,8),pole:v('lp')};const w=clamp(p.rt),t=toe(V(p.ra0,p.ra1,p.ra2),-1,66*w,-4),A=v('ra').lerp(t.A,w>0?1:0),ff=rot(Y,-6).multiply(rot(X,p.rf));return {A,foot:w>.98?t.foot:ff,pole:v('rp')}}});
 headTurn(p.ht*.25);place(bd,q);
 const sp=B[bi.spine02],kn=out.legR.K,el=out.R.E,bl_=(q,r)=>[q.x,q.z];
 blobs([[H.x,H.z,3.2,2.6,H.y-1.2],[sp.p.x,sp.p.z,3.2,3.4,sp.p.y-1.2],[out.R.G.x,out.R.G.z,1.3,1.3,out.R.G.y+.1],[el.x,el.z,1.3,1.3,el.y-.4],[LA.x+.1,LA.z+.6,1.3,2.6,0],[out.legR.A.x,out.legR.A.z+(p.rf>-40?.7:0),1.2,p.rf>-40?2.2:1.4,out.legR.A.y-.72],[kn.x,kn.z,1.3,1.6,kn.y-.55]])}


const up=[[0,0],[.08,0],[.5,1],[.80,2],[1.02,3],[1.55,4],[1.85,5],[2.28,6],[2.42,6]],K=[...up,...up.map(([t,s])=>[4.7-t,s]).reverse()].filter((k,i,a)=>!i||k[0]>a[i-1][0]);
go({primary:'abs',secondary:['quads','glutes','back'],cam:[-27,10,22],vt:[0,.8,1.85],times:[0,.25,.5,.8,1.02,1.3,1.55,1.7,1.85,2.05,2.28,2.35,2.36,2.42,2.65,2.88,3.05,3.2,3.5,3.75,3.95,4.2,4.45,4.65],cam2:[25,10,24],setup:{cam:[-27,12,22]},fault:{red:['shoulders','lower_back'],cam:[23,11,25],phase:faultSeq([[0,.76,1.5,0,1],[.76,.80,1.0,1,1],[.80,.80,.8,1,0],[3.90,4.7,1.8]])},update:(t,m={set:1,bad:0})=>bagUp(put,keys(t,K),{q:1-m.set,bad:m.bad})});
