// group wG, third file: sandbag lifts and the tyre
import {pose,V,D,lerp,ss,clamp,rot,out,DIM,THREE,scene,add,rod,box,track,mix,flat,go,twice,faultSeq,ST,FREE,LEN,armOf,keys,toe,footShadows,bag,softShadow,lifter,cloth,dark} from './_wG2.js';
import {thumbWrap} from './_k_ballistic.js';
import {thumbOf} from './_wA.js';
export {V,D,lerp,ss,clamp,rot,out,THREE,scene,track,mix,flat,go,twice,faultSeq,ST,FREE,bag,softShadow,keys,thumbOf,LEN};
const X=V(1,0,0),Y=V(0,1,0);
export const HXB=2.95;
export function handled(R=1.22){const g=bag({R});for(const s of [1,-1]){for(const z of [-1,1])rod(V(2.15*s,.1,.72*z),V(HXB*s,.22,.58*z),.1,dark,g);rod(V(HXB*s,.22,-.6),V(HXB*s,.22,.6),.16,dark,g)}return g}
// lift from the floor. channels: hy hz pt sp heel (body), bx by bz bag centre, sw 0 lies across .. 1 lies over the left shoulder front to back, hw 0 hands on the end handles .. 1 end grip. end(s,C,S) = grip at hw 1
export function sandbagLift({K,KB,S,end,swQ,x=1.75,yaw=16,...e}){const g=handled(),sh=softShadow(),tr=track(K),tb=track(KB),fs=flat(S);let dh=0;const Y0=1.06;
 const run=(p,q)=>{const c={...p,hy:p.hy+dh*clamp(p.fl||0)};let C=V(p.bx||0,p.by,p.bz),up=0;const Qb=rot(X,0).slerp(swQ||rot(X,0),clamp(p.sw||0)),hw=clamp(p.hw||0);
  lifter(c,{x,yaw,arm:(S_,s)=>{const h=V(HXB*s,.22,0).applyQuaternion(Qb);if(s>0&&hw<.4&&!(p.fl>.99)){const dx=C.x+h.x-S_.x,dz=C.z+h.z-S_.z,hang=S_.y-Math.sqrt(Math.max(.05,(LEN-.02)**2-dx*dx-dz*dz));C.y=Math.max(C.y,hang-h.y)}
    const G0=h.add(C),o={G:G0,k:V(0,0,1).applyQuaternion(Qb),pole:V(p.p0*s,p.p1,p.p2),curl:1};
    if(hw>0){const t=end(s,C,S_,p),w=hw;o.G=G0.clone().lerp(t.G,w).add(V(.55*s*Math.sin(Math.PI*w),-.35*Math.sin(Math.PI*w),0));o.k=o.k.lerp(t.k,w).normalize();o.pole.lerp(t.pole,w);if(t.f){const f0=o.G.clone().sub(S_).normalize();o.f=f0.lerp(t.f,ss(.3,1,w)).normalize()}o.curl=lerp(1,t.curl??.3,ss(.1,.6,w))}
    if(q>0){const a=armOf(p,s>0?'L':'R')(S_,s),w=clamp(q*1.25);const F=V(HXB*s,Y0+.22,K[0][1].bz);o.G=F.lerp(a.G,w).add(V(.4*s*Math.sin(Math.PI*w),0,.5*Math.sin(Math.PI*w)));const v=o.G.clone().sub(S_),l=v.length();if(l>LEN)o.G.copy(S_).addScaledVector(v,LEN/l);o.k=V(0,0,1).lerp(a.k,w);o.curl=lerp(1,.3,clamp(q*7))}
    return o}});return {C,Qb}};
 const p0=tr(0);for(let i=0;i<10;i++){run(p0,0);const G=V(HXB,Y0+.22,p0.bz),dz=G.z-out.L.S.z,dx=HXB-out.L.S.x;dh+=(Y0+.22)-(out.L.S.y-Math.sqrt((LEN-.03)**2-dx*dx-dz*dz))}
 go({phase:twice,follow:0,...e,update(t,m={set:1,bad:0}){const q=1-m.set;let p=tr(t);if(m.bad>0)p=mix(p,tb(t),m.bad);if(q>0)p=mix(p,fs,q);const {C,Qb}=run(p,q);if(q>0){C.set(0,Y0,p0.bz);Qb.identity()}g.position.copy(C);g.quaternion.copy(Qb);const sw=clamp(p.sw||0);sh(C.x,C.z,lerp(5,2.4,sw),lerp(2.3,5,sw),C.y-Y0,4)}})}
export const FA={a:5,e:.97,x:2.85,k:[-.3,0,1],p:[.3,0,-1]};
