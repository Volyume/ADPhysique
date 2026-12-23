// olympic lifts with a barbell. Bar either in world space (by height, bz depth; never lower than straight arms allow) or, with rk 1, relative to the shoulders (u 0 rack .. 1 lockout, z in front of the shoulder joint)
import {V,D,DIM,Q,lerp,ss,clamp,X} from './_wN.js';
import {body,track,mix,flat,go,twice,faultSeq,sortK,ST,t2r,T} from './_k_ballistic.js';
export {body,track,mix,flat,go,twice,faultSeq,sortK,ST,t2r,T};
const LEN=DIM.LUP+DIM.LF+DIM.GR-.05;
// hand direction for a straight wrist (same solution as the kit)
function autoF(S,G,k,pole,s){const f=G.clone().sub(S).normalize();for(let i=0;i<8;i++){const kk=k.clone().addScaledVector(f,-k.dot(f)).normalize(),pm=f.clone().cross(kk).multiplyScalar(s),W=G.clone().addScaledVector(f,-DIM.GR).addScaledVector(pm,-DIM.GP),v=W.clone().sub(S),d=Math.min(v.length(),DIM.LUP+DIM.LF-.015),n=v.normalize(),ca=(DIM.LUP**2+d*d-DIM.LF**2)/(2*DIM.LUP*d),p=pole.clone().addScaledVector(n,-pole.dot(n)).normalize(),J=S.clone().addScaledVector(n,ca*DIM.LUP).addScaledVector(p,Math.sqrt(Math.max(0,1-ca*ca))*DIM.LUP),nf=S.clone().addScaledVector(n,d).sub(J).normalize();nf.addScaledVector(k,-nf.dot(k)).normalize();f.lerp(nf,.7).normalize()}return f}
export function oly({bar,gx=2.75,x=1.35,yaw=12,y0=2.25,h0=.42,K,KB,S,floor=true,...e}){const tr=track(K),tb=KB&&track(KB),fs=flat(S);let dh=0;
 const run=(p,q)=>{const c={...p,hy:(p.hy||0)+dh*clamp(p.fl||0)},rk=clamp(p.rk||0),wr=clamp(p.wr||0);for(const s of 'LR'){c[s+'.ce']=p.ce||0;c[s+'.cp']=p.cp||0;c[s+'.c']=q>0&&floor?lerp(1,.25,clamp(q*8)):1}let G=null;
  body(c,{x,yaw,arm:(S_,s)=>{if(!G){const dx=gx-Math.abs(S_.x),dz=p.bz-S_.z,hang=S_.y-Math.sqrt(Math.max(.05,(LEN-.015)**2-dx*dx-dz*dz)),zz=p.z||0,top=DIM.GR+Math.sqrt(Math.max(1,((DIM.LUP+DIM.LF)*.985)**2-dx*dx-(zz-DIM.GP)**2));G=V(0,Math.max(p.by||0,hang),p.bz).lerp(V(0,S_.y+h0+(p.u||0)*(top-h0),S_.z+zz),rk)}
   const g=V(gx*s,G.y,G.z),k=V(-s,0,0),pole=V(p.p0*s,p.p1,p.p2),o={G:g,k,pole,curl:c.c??c['L.c']};if(wr>0){o.f=autoF(S_,g,k,pole,s).lerp(V(0,.55,-.84),wr*.8).normalize()}return o}});return G};
 const p0=tr(0);if(floor)for(let i=0;i<10;i++)dh+=y0-run(p0,0).y;
 go({primary:'traps',phase:twice,follow:0,...e,update(t,m={set:1,bad:0}){const q=1-m.set;let p=tr(t);if(tb&&m.bad>0)p=mix(p,tb(t),m.bad);if(q>0)p=mix(p,fs,q);const G=run(p,q);if(q>0&&floor)G.set(0,y0,p0.bz);bar.position.copy(G)}})}
// key poses
export const N0={rk:0,wr:0,u:0,z:1.22,nk:0,hd:0,sp:0,hy:0};
export const TALL={...N0,sh:0,th:1,pt:1,heel:0,fl:0,by:0,bz:1.25,p:[.3,0,-1],ce:-3,cp:3};
export const FLOOR={...N0,sh:15,th:82,pt:57,by:0,bz:1.0,fl:1,heel:0,p:[.3,0,-1],ce:-3,cp:4,nk:-8,hd:-6};
export const SFLOOR={...FLOOR,sh:18,th:92,pt:59,bz:1.05,p:[.4,0,-1]};
export const HANGP={...N0,sh:9,th:30,pt:34,by:0,bz:1.16,fl:0,heel:0,p:[.35,0,-1],ce:-3,cp:3};
export const RACKP={rk:1,wr:1,u:0,z:1.2,p:[.45,-.08,1.2],ce:3,cp:9};
export const OVERP={rk:1,wr:0,u:1,z:-.05,p:[1,-.35,.35],ce:17,cp:0};
export const STD={sh:0,th:1,pt:0,heel:0,hy:0,sp:0};
export const QSQ={sh:21,th:43,pt:9,heel:0,hy:0,sp:0},DEEP={sh:33,th:99,pt:20,heel:0,hy:0,sp:0};
// floor to the power position, t .. t+.72
export const firstPull=(t,F=FLOOR)=>[[t,F],[t+.10,F],[t+.46,{sh:3,th:F===FLOOR?44:52,pt:F===FLOOR?52:56,bz:1.0,fl:0}],[t+.70,{sh:13,th:26,pt:21,bz:1.12,by:0,ce:-3,heel:0,p:[.5,0,-1]}]];
// extension, high pull, turnover into the rack. t = power position
export const cleanFly=(t,C=QSQ,w=1)=>[[t+.17,{sh:0,th:-1,pt:-5,heel:20,bz:1.26,by:0,ce:12,p:[.9,.2,-.6],nk:2,hd:0}],[t+.29,{sh:1,th:3,pt:-3,heel:18,bz:1.42,by:11.5,ce:11,p:[1,.5,-.2],rk:0,wr:0}],[t+.37,{sh:9,th:20,pt:1,heel:5,bz:1.6,by:12.3,rk:.55,u:-.02,z:1.45,p:[1,-.05,.75],wr:.25,ce:7,cp:5}],[t+.46,{...C,...RACKP}],[t+.58,{...C,...RACKP}],[t+.98,{...STD,...RACKP}]];
// rack back down to the hang (t .. t+.6)
export const rackDown=(t,H=HANGP)=>[[t,{...STD,...RACKP,nk:0,hd:0}],[t+.2,{sh:3,th:6,pt:2,rk:.45,wr:.1,z:1.45,bz:1.55,by:11.6,p:[1,0,.4],ce:5,cp:5}],[t+.34,{sh:3,th:7,pt:4,rk:0,wr:0,bz:1.42,by:10.0,p:[.9,.3,-.5],ce:2,cp:3}],[t+.55,{sh:8,th:17,pt:14,bz:1.28,by:0,p:[.4,0,-1],ce:-3}]];
export const toFloor=(t,F=FLOOR)=>[[t,{sh:4,th:46,pt:52,bz:1.05,by:0}],[t+.36,F]];
