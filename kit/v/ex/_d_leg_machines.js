import {start,pose,V,Q,D,lerp,ss,clamp,rot,mir,mid,out,DIM,THREE,scene,add,box,rod,steel,chrome,dark,plate,vinyl,link,tower,pulley,barbell,dumbbell,along,bench} from '../kit.js';
export * from '../kit.js';
export const X=V(1,0,0),Yx=V(0,1,0),Zx=V(0,0,1),ZB=1.1;
export const rx=a=>rot(X,a);
// ---- shoe with a toe joint: the sole ahead of the ball of the foot bends by deg (+ toes down) ----
let SH=null;const shoes=()=>SH||(SH=scene.children.filter(o=>o.isMesh&&o.material.vertexColors).slice(0,2).map(m=>({m,o:m.geometry.attributes.position.array.slice(),a:null})));
export function toes(deg,i=null){shoes().forEach((h,k)=>{if((i!=null&&i!==k)||h.a===deg)return;h.a=deg;const p=h.m.geometry.attributes.position,a=p.array,o=h.o;
 for(let j=0;j<a.length;j+=3){const y=o[j+1]+.71,z=o[j+2]-ZB,t=deg*D*clamp((z+.35)/.7),c=Math.cos(t),s=Math.sin(t);a[j+1]=z>-.35?y*c-z*s-.71:o[j+1];a[j+2]=z>-.35?y*s+z*c+ZB:o[j+2]}
 p.needsUpdate=true;h.m.geometry.computeVertexNormals()})}
// foot on its ball at P (sole point), heel raised by a deg (minus = heel dropped); base = extra orientation of the platform
export function ball(P,a,yaw=0,base=null){const q=rot(Yx,yaw).multiply(rx(a));if(base)q.premultiply(base);return {A:P.clone().add(V(0,.71,-ZB).applyQuaternion(q)),foot:q}}
// foot on its heel at P, toes raised by a deg
export function heel(P,a,yaw=0){const q=rot(Yx,yaw).multiply(rx(-a));return {A:P.clone().add(V(0,.71,.55).applyQuaternion(q)),foot:q}}
export const group=(p,parent=scene)=>{const g=new THREE.Group();if(p)g.position.copy(p);parent.add(g);return g};
export function roller(w,r,parent,p){const g=group(p,parent);const c=add(new THREE.CylinderGeometry(r,r,w,40),vinyl(),null,g);c.rotation.z=Math.PI/2;for(const s of [1,-1]){const e=add(new THREE.CylinderGeometry(r*.96,r*.96,.08,40),dark,V(s*w/2,0,0),g);e.rotation.z=Math.PI/2}const k=add(new THREE.CylinderGeometry(.13,.13,w+.5,20),chrome,null,g);k.rotation.z=Math.PI/2;return g}
export const disc=(r,w,m,parent,p)=>{const o=add(new THREE.CylinderGeometry(r,r,w,56),m,p,parent);o.rotation.z=Math.PI/2;return o};
export const plates=(p,parent,s,n=2,r=1.7)=>{for(let i=0;i<n;i++){const x=p.x+s*(.25+i*.46);disc(r,.4,plate,parent,V(x,p.y,p.z));disc(r*.84,.44,dark,parent,V(x,p.y,p.z));disc(r*.3,.48,plate,parent,V(x,p.y,p.z))}};
export const bx=(w,h,d,m,x,y,z,parent,r)=>add(box(w,h,d,r??Math.min(.1,w/3,h/3,d/3)),m,V(x,y,z),parent);
export const pad=(w,h,d,x,y,z,parent)=>add(box(w,h,d,Math.min(w,h,d)*.42),vinyl(),V(x,y,z),parent);
export function step({y=1.4,z0=-.9,d=3.2,w=5.6}={}){bx(w,y-.16,d-.3,steel,0,(y-.16)/2,z0+d/2+.1);bx(w+.2,.2,d,dark,0,y-.1,z0+d/2);return [[0,z0+d/2,w,d]]}
const LF=DIM.LF;export const LS=DIM.LS,LT=DIM.LT;
// ---- seat + back pad + frame. top: seat height, zf: front edge ----
export function chair({top=5,zf=2.3,w=2.7,back=-12,bw=2.7,bl=6.6,post=-.4,zb=-3.2}={}){
 pad(w,.6,zf+1.2,0,top-.3,(zf-1.2)/2);const n=V(0,0,1).applyQuaternion(rx(back)),u=V(0,1,0).applyQuaternion(rx(back)),H=V(0,top+.85,0);
 const b=pad(bw,bl,.6,0,0,0);b.quaternion.copy(rx(back));b.position.copy(H).addScaledVector(u,bl/2-.45).addScaledVector(n,-1.42);
 const lo=H.clone().addScaledVector(n,-1.95).addScaledVector(u,-1.0),hi=H.clone().addScaledVector(n,-1.95).addScaledVector(u,bl-2);
 rod(lo,hi,.2,steel);rod(lo,V(0,.3,lo.z-.3),.26,steel);bx(.8,.4,zf+1.4,steel,0,top-.8,(zf-1.2)/2-.4);bx(.7,top-1,.7,steel,0,(top-1)/2+.1,post);
 bx(.7,.45,Math.abs(zb)+1.8,steel,0,.24,(zb+1.6)/2);bx(4.2,.45,.7,steel,0,.24,1.2);bx(4.2,.45,.7,steel,0,.24,zb);
 return {rects:[[0,1.2,4.2,.7],[0,zb,4.2,.7],[0,(zb+1.6)/2,.7,Math.abs(zb)+1.8]],pitch:back,H}}
// seat side handles; returns grip points
export function handles(x,y,z,yb=y-.9){for(const s of [1,-1]){rod(V(s*x,y,z-.75),V(s*x,y,z+.75),.17,dark);rod(V(s*x,y,z-.7),V(s*x,yb,z-.7),.12,steel);rod(V(s*x,yb,z-.7),V(s*.3,yb,z-.7),.12,steel);rod(V(s*x,y,z+.7),V(s*x,yb,z+.7),.12,steel);rod(V(s*x,yb,z+.7),V(s*.3,yb,z+.7),.12,steel)}
 return (S,s)=>({G:V(s*x,y,z),f:V(0,-1,.12),k:V(0,.12,1),pole:V(s*.7,0,-1)})}
export const seatedKnee=(H,s,x=1.3,dy=0)=>{const d=x-.99;return V(s*x,H.y+dy,H.z+Math.sqrt(LT*LT-d*d-dy*dy))};
export const knee=(tf,sf)=>tf.clone().normalize().add(sf.clone().normalize());

// ---- video helpers: progress of a setup window, blends of arm and leg targets (u 0 = from, 1 = exactly the target) ----
export const win=(q,a,b)=>q>0?ss(a,b,1-q):1;
const mv=(a,b,u)=>a.clone().lerp(b,u);
export const armMix=(u,F,T,via=null,open=.75)=>{if(u>=1)return T;const w=Math.sin(Math.PI*u),G=mv(F.G,T.G,u);if(via)G.addScaledVector(via,w);const o={G,k:mv(F.k.clone().normalize(),T.k.clone().normalize(),u).normalize(),pole:mv(F.pole.clone().normalize(),T.pole.clone().normalize(),u),curl:lerp(F.curl??1,T.curl??1,u)*(1-open*w)};
 if(F.f&&T.f)o.f=mv(F.f.clone().normalize(),T.f.clone().normalize(),u).normalize();else if(F.f&&u<.01)o.f=F.f;return o};
export const legMix=(u,s,F,T,lift=.6)=>{if(u>=1)return T;const f=F.foot||rot(Yx,s*6),g=T.foot||rot(Yx,s*6);return {A:mv(F.A,T.A,u).add(V(0,lift*Math.sin(Math.PI*u),0)),pole:mv(F.pole.clone().normalize(),T.pole.clone().normalize(),u),foot:f.clone().slerp(g,u)}};
// hands resting on the thighs
export const onThigh=(y,z,x=1.4)=>(S,s)=>({G:V(x*s,y,z),f:V(-.12*s,-.28,1),k:V(-1*s,0,.1),pole:V(1*s,-.5,-.6),curl:.25});
// foot planted at ankle A turned up on its ball by a deg
export const onBall=(A,s,a,yaw=6)=>{const R0=rot(Yx,s*yaw),P=A.clone().add(V(0,-.71,ZB).applyQuaternion(R0)),q=R0.clone().multiply(rx(a));return {A:P.add(V(0,.71,-ZB).applyQuaternion(q)),foot:q}};
// mistake timelines: n quick bounces out of the bottom, then one slow full rep / the descent cut short, then a full stretch
const slowRep=(u,a)=>{const L=1-a;return u<a+.38*L?ss(a,a+.38*L,u):u<a+.48*L?1:1-ss(a+.48*L,.985,u)};
export const bounceP=(n=4,amp=.55,lo=.1)=>u=>{if(u>=.52)return [slowRep(u,.55),0,0];const t=u/.52,b=ss(0,.1,t)*(1-ss(.88,1,t));return [lo*b+amp*Math.sin(Math.PI*n*t)**2,b,1]};
export const shortP=u=>{const c=.55,k=(a,b)=>ss(a,b,u);if(u<.12)return [k(0,.12),k(0,.12),1];if(u<.24)return [1-(1-c)*k(.12,.24),1,1];if(u<.35)return [c+(1-c)*k(.24,.35),1,1];if(u<.45)return [1-(1-c)*k(.35,.45),1,1];if(u<.54)return [c,1,1];if(u<.68)return [c*(1-k(.54,.68)),1-k(.54,.66),1];if(u<.74)return [0,0,1];return u<.85?[k(.74,.85),0,1]:[1-k(.86,.985),0,1]};
const HR={};   // hip joints in the start position, kept for the seated knee machines
const LINK=()=>bx(.7,.45,2.0,steel,0,.24,-4.0);
// ---- knee machines ----
export function legExtension(){const top=5.1,c=chair({top,zf:2.3,back:-14}),K=V(0,top+.95,3.5),tw=tower({z:-4.9,h:10.4,travel:2.9,n:12}),arm=handles(2.3,5.85,.1,4.5);LINK();
 const g=group(K);roller(4.2,.5,g,V(-.05,-LS*.84,.82));rod(V(-2.55,0,0),V(-2.55,-LS*.84,.55),.22,steel,g);rod(V(-2.55,-LS*.84,.45),V(-2.55,-LS*.84,.9),.18,steel,g);disc(1.0,.22,dark,g,V(-2.8,0,0));disc(.32,.9,chrome,g,V(-2.7,0,0));
 bx(.4,.6,4.6,steel,-3.15,K.y-.05,1.5);bx(.4,K.y,.6,steel,-3.15,K.y/2,1.2);rod(V(-3.15,K.y-.05,-.6),V(-.3,top-.8,-.6),.2,steel);bx(3,.45,.7,steel,-1.7,.24,1.2);
 start({primary:'quads',secondary:[],cam:[27,13,25],cam2:[-13,13,32],setup:{cam:[27,13,25]},fault:{red:['hips','lower_back']},rects:[...c.rects,...tw.rects],update(r,m){const b=m.bad,q=1-m.set,hu=win(q,.35,.95),H1=c.H.clone().add(V(0,.9*b,.5*b+.35*q)),ph=lerp(-12,86,r);g.rotation.x=-ph*D;tw.set(r);
  pose({pelvis:H1,pitch:-14+26*q-5*b,spine:14*q,neck:8+5*b+6*q,head:4+6*b+6*q,clav:{e:-2-6*b},arm:(S,s)=>armMix(hu,onThigh(7.05,2.3)(S,s),arm(S,s),V(.9*s,.3,0)),leg:(H,s)=>{if(!q&&!b)HR[s]=H.clone();const k=seatedKnee(HR[s],s,1.25,.1),Q1=rx(-ph+11*(1-win(q,.1,.6)));return {A:k.clone().add(V(0,-LS,0).applyQuaternion(Q1)),pole:knee(V(0,1,0),V(0,0,1).applyQuaternion(Q1)),foot:Q1.clone().multiply(rot(Yx,s*5)).multiply(rx(lerp(12,4,r)))}}})}})}

export function lyingCurl(){const top=4.7,H=V(0,top+1.0,0),K=V(0,H.y,-3.5);
 pad(2.7,.6,4.2,0,top-.3,-.75);const t=pad(2.7,.6,3.4,0,top-.42,2.95);t.rotation.x=5*D;
 bx(.7,.5,8,steel,0,top-.9,.6);for(const z of [-2.2,3.6]){bx(.6,top-1.1,.6,steel,0,(top-1.1)/2+.2,z);bx(3.8,.45,.7,steel,0,.24,z)}bx(.7,.45,6,steel,0,.24,.7);
 rod(V(0,top-.9,4.4),V(0,top-1.7,6.7),.2,steel);rod(V(-1.6,top-1.7,6.7),V(1.6,top-1.7,6.7),.16,steel);for(const s of [1,-1])rod(V(1.6*s,top-1.75,6.7),V(1.6*s,top+.15,6.7),.17,dark);
 const g=group(K);roller(3.9,.5,g,V(-.1,.95,-LS*.84));rod(V(-2.4,0,0),V(-2.4,.6,-LS*.84),.22,steel,g);rod(V(-2.4,.5,-LS*.84),V(-2.4,1.05,-LS*.84),.18,steel,g);disc(.95,.22,dark,g,V(-2.65,0,0));disc(.32,.9,chrome,g,V(-2.6,0,0));
 const tw=tower({x:-4.9,z:-1.2,h:9.4,w:3.4,travel:2.4,n:11});tw.rotation.y=Math.PI/2;
 bx(.4,K.y+.3,.6,steel,-3.1,(K.y+.3)/2,-3.5);bx(.6,.45,5.4,steel,-3.1,.24,-2.2);bx(3,.45,.6,steel,-1.6,.24,-2.2);
 start({primary:'hamstrings',secondary:[],cam:[27,17,-17],cam2:[31,12,12],setup:{cam:[31,12,12]},fault:{red:['hips','lower_back']},rects:[[0,-2.2,3.8,.7],[0,3.6,3.8,.7],[-4.9,-1.2,1.2,4.8],[-3.1,-2.2,.6,5.4]],update(r,m){const b=m.bad,q=1-m.set,ph=lerp(7,122,r)-16*b*r;g.rotation.x=ph*D;tw.set(r);
  pose({pelvis:V(0,H.y+1.25*b,H.z+.1*b),pitch:93+15*b-6*q,spine:-34*q-2*b,neck:-22-6*b+8*q,head:-22-4*b+8*q,clav:{e:2},arm:(S,s)=>({G:V(1.6*s,top-.75,6.7),f:V(-.1*s,-.1,1),k:V(0,1,0),pole:V(.9*s,-.8,-.3)}),
   leg:(h,s)=>{const h0=b>0?V(h.x,H.y,H.z):h,k=V(1.1*s,h0.y,h0.z-3.518),Q1=rx(90+ph-6*(1-win(q,.3,.95)));return {A:k.clone().add(V(0,-LS,0).applyQuaternion(Q1)),pole:knee(V(0,-1,0),V(0,0,1).applyQuaternion(Q1)),foot:Q1.clone().multiply(rx(lerp(25,5,r)))}}})}})}

export function seatedCurl(){const top=5.1,c=chair({top,zf:1.5,w:2.3,back:-14,post:-.7}),K=V(0,top+.95,3.5),tw=tower({z:-4.9,h:10.4,travel:2.9,n:12});LINK();
 const g=group(K);roller(4.2,.5,g,V(-.05,-LS*.84,-.98));rod(V(-2.55,0,0),V(-2.55,-LS*.84,-.6),.22,steel,g);rod(V(-2.55,-LS*.84,-.5),V(-2.55,-LS*.84,-1.05),.18,steel,g);disc(1.0,.22,dark,g,V(-2.8,0,0));disc(.32,.9,chrome,g,V(-2.7,0,0));
 bx(.4,.6,4.6,steel,-3.15,K.y-.05,1.5);bx(.4,K.y,.6,steel,-3.15,K.y/2,-.4);rod(V(-3.15,K.y-.05,-.6),V(-.3,top-.8,-.6),.2,steel);bx(3,.45,.7,steel,-1.7,.24,-.4);
 // thigh pad held down just above the knees, with the hand grips on its frame
 const tz=2.35,ty=K.y+.78+.42;const tp=group();roller(3.9,.45,tp,V(-.1,ty,tz));rod(V(-3.15,K.y+.1,tz),V(-3.15,ty,tz),.2,steel,tp);rod(V(-3.15,ty,tz),V(-1.9,ty,tz),.18,steel,tp);rod(V(-3.15,K.y,tz),V(-3.15,ty-.1,tz),.15,steel);
 for(const s of [1,-1]){rod(V(.95*s,ty+.3,tz+.05),V(.95*s,ty+1.75,tz+.25),.17,dark,tp)}rod(V(-.95,ty+.45,tz+.05),V(.95,ty+.45,tz+.05),.13,steel,tp);
 start({primary:'hamstrings',secondary:[],cam:[32,3,14],cam2:[30,8,-17],setup:{cam:[32,3,14]},fault:{red:['hips','quads']},rects:[...c.rects,...tw.rects],update(r,m){const b=m.bad,q=1-m.set,up=.8*b,ph=lerp(80,-26,r)+30*b*r;tp.position.y=up;g.rotation.x=-ph*D;tw.set(r);
  pose({pelvis:c.H.clone().add(V(0,.3*b,.2*b+.3*q)),pitch:-14+20*q-4*b,spine:16*q+10*b,neck:9+6*q,head:5+4*q,clav:{e:-1,p:4},arm:(S,s)=>({G:V(.95*s,ty+1.15+up,tz+.17),f:V(-.15*s,-.15,1),k:V(0,1,.12),pole:V(.75*s,-1,-.2)}),leg:(H,s)=>{if(!q&&!b)HR[s]=H.clone();const k=seatedKnee(HR[s],s,1.25,.1),Q1=rx(-ph-9*(1-win(q,.2,.9)));return {A:k.clone().add(V(0,-LS,0).applyQuaternion(Q1)).add(V(0,up,0)),pole:knee(V(0,1,0),V(0,0,1).applyQuaternion(Q1)),foot:Q1.clone().multiply(rot(Yx,s*5)).multiply(rx(lerp(4,-6,r)))}}})}})}

// ---- seated calf ----
const CA=[-21,38];
export function calfSeat({top=5.15,Pz=4.4,yP=1.5,x=1.25}={}){const H=V(0,top+.85,0);const step1=(q,s)=>s>0?win(q,.05,.42):win(q,.3,.67),fl=s=>({A:V((x+.05)*s,.71,Pz-ZB-1.75),pole:V(.12*s,1,.6),foot:rot(Yx,s*4)});
 return {H,leg:(r,q=0,step=true)=>{const a=lerp(...CA,r),T=s=>({...ball(V(x*s,yP,Pz),a,s*4),pole:V(.12*s,1,.6)});if(!q||!step){const e=q?lerp(a,2,1-win(q,.45,1)):a;toes(-e*(e<0?1.12:.96));return (h,s)=>{const f=ball(V(x*s,yP,Pz),e,s*4);return {...f,pole:V(.12*s,1,.6)}}}
  return (h,s)=>{const u=step1(q,s),z=ss(.55,1,u);toes(-a*1.12*z,s>0?0:1);return legMix(u,s,fl(s),T(s),1.0)}},
 kneeAt:(r,q=0)=>{const a=q?lerp(lerp(...CA,r),2,1-win(q,.45,1)):lerp(...CA,r),A=ball(V(x,yP,Pz),a,4).A,h=V(.99,H.y,0),v=A.clone().sub(h),L=v.length(),n=v.clone().normalize(),ca=(LT*LT+L*L-LS*LS)/(2*LT*L),p=V(.12,1,.6);p.addScaledVector(n,-p.dot(n)).normalize();return h.addScaledVector(n,ca*LT).addScaledVector(p,Math.sqrt(1-ca*ca)*LT)}}}
export function calfStool(top){pad(2.8,.6,2.9,0,top-.3,-.15);bx(.7,top-.7,.7,steel,0,(top-.7)/2+.1,-.3);bx(4.2,.45,.7,steel,0,.24,-1.2);return [[0,-1.2,4.2,.7]]}
export function seatedCalf({stack=false,cam=[31,7,-13],cam2=[30,8,22],scam=[30,8,22],phase=null,fault=['ankles','calves']}={}){const top=5.15,m=calfSeat({top}),R=calfStool(top),Pv=V(0,6.7,stack?8.0:8.4);
 bx(.7,.45,stack?9:10,steel,0,.24,3.6);
 if(stack){bx(5,1.35,1.5,steel,0,.7,4.4+.55);bx(5.1,.2,1.7,dark,0,1.4,4.4+.55)}else{for(const s of [1,-1]){bx(.4,1.2,.5,steel,2.4*s,.75,4.9)}bx(5.2,.35,1.5,dark,0,1.325,4.4+.5);bx(5.2,.4,.6,steel,0,.24,4.9)}
 const tw=stack?tower({z:9.2,h:7.6,w:3.6,travel:1.2,n:9}):null;if(!stack){bx(.7,Pv.y,.7,steel,0,Pv.y/2,Pv.z+.35);bx(4.2,.45,.7,steel,0,.24,8.6)}else bx(.6,.8,1.2,steel,0,Pv.y,8.7);
 const g=group(Pv),RR=Pv.z-2.75;const pd=pad(4.3,.85,1.7,0,0,-RR,g);disc(.4,1.2,chrome,g,V(0,0,0));
 rod(V(0,.1,0),V(0,.75,-RR+1.6),.24,steel,g);rod(V(0,.75,-RR+1.6),V(0,.62,-RR),.22,steel,g);bx(3.2,.16,1.2,steel,0,.48,-RR,g);
 for(const s of [1,-1]){rod(V(.9*s,.5,-RR+.35),V(.9*s,2.0,-RR+.75),.16,dark,g);if(!stack){rod(V(0,.42,-2.3),V(1.6*s,.42,-2.3),.18,chrome,g);plates(V(.32*s,.42,-2.3),g,s,2,1.75)}}
 start({primary:'calves',secondary:[],cam,cam2,setup:{cam:scam},fault:{red:fault,phase:phase||bounceP()},rects:[...R,[0,4.9,5.2,1.5],[0,3.6,.7,10],...(tw?tw.rects:[[0,8.6,4.2,.7]])],update(r,mm){const q=1-mm.set,k=m.kneeAt(r),td=k.clone().sub(m.H).normalize(),th=Math.atan2(k.y-m.H.y,k.z);
  const c=V(0,k.y,k.z-.62).add(V(0,1.03+1.05*(1-win(q,.62,1)),0));const an=Math.atan2(c.y-Pv.y,Pv.z-c.z);g.rotation.x=an;pd.rotation.x=-an-th*.8;if(tw)tw.set(r);g.updateMatrixWorld(true);
  pose({pelvis:m.H,pitch:7-9*q,spine:12*q,neck:2+8*q,head:4+6*q,clav:{e:-1,p:4},arm:(S,s)=>({G:V(.9*s,1.4,-RR+.59).applyMatrix4(g.matrixWorld),f:V(-.12*s,-.25,1),k:V(0,1,.2),pole:V(.8*s,-1,-.3)}),leg:m.leg(r,q)})}})}

// ---- standing calf raises: ball of the foot at z 0 on a step, legs straight ----
export function calfStand(yP,x=1.1,hz=-.5,lean=2){return (r,q=0)=>{if(q>0){const T=s=>({...ball(V(s*x,yP,0),-22,s*4),pole:V(.1*s,0,1)}),L=[1,-1].map(s=>{const u=s>0?win(q,.04,.42):win(q,.52,.9);toes(24.64*ss(.6,1,u),s>0?0:1);return legMix(u,s,{A:V(s*x,.71,-3.1),pole:V(.1*s,0,1),foot:rot(Yx,s*4)},T(s),1.25)}),z=lerp(-3.25,hz,win(q,.18,.82)),dx=x-.99;
  let y=99;L.forEach((l,i)=>{const h=l.A.z-z;const e=i?win(q,.42,.6)-win(q,.8,.95):win(q,0,.12)-win(q,.36,.46);y=Math.min(y,l.A.y+Math.sqrt(7.93**2-dx*dx-h*h)+3*Math.max(0,e))});return {pelvis:V(0,y,z),pitch:lean+7*Math.sin(Math.PI*win(q,.1,.9)),leg:(H,s)=>L[s>0?0:1]}}
 const a=lerp(-22,42,r);toes(-a*(a<0?1.12:.96));const f=ball(V(x,yP,0),a),dx=x-.99,dz=f.A.z-hz;return {pelvis:V(0,f.A.y+Math.sqrt(7.93**2-dx*dx-dz*dz),hz),pitch:lean,leg:(H,s)=>({...ball(V(s*x,yP,0),a,s*4),pole:V(.1*s,0,1)})}}}
export function standingCalfMachine(){let PY0=0;const yP=1.2,zT=4.6,m=calfStand(yP),lo=m(0).pelvis.y,hi=m(1).pelvis.y,tw=tower({z:zT,h:18.5,w:3.9,travel:hi-lo,n:14});
 const R=step({y:yP,z0:-.3,d:2.4,w:5});bx(.8,.45,zT,steel,0,.24,zT/2+.3);
 const g=group();for(const s of [1,-1]){pad(1.05,.6,2.5,1.42*s,1.04,.05,g);bx(1.0,.14,2.5,steel,1.42*s,1.38,.05,g);bx(.38,.5,zT+1.0,steel,1.42*s,1.62,(zT+.5)/2-.35,g);rod(V(1.42*s,1.5,2.7),V(1.42*s,-.55,2.7),.17,dark,g)}
 bx(3.3,.9,.5,steel,0,1.5,zT+.05-.75+.55,g);
 start({primary:'calves',secondary:[],cam:[27,5,-26],cam2:[34,4,5],setup:{cam:[34,4,5]},fault:{red:['knees','quads']},rects:[...R,...tw.rects,[0,zT/2,.8,zT]],update(r,mm){const b=mm.bad,q=1-mm.set,dn=1.25*(1-win(q,.05,.8)),P=m(r);
  if(q>0||b>0){const a=q>0?-22+24*(1-win(q,.5,1)):lerp(-22,42,r)-26*b*r,L=s=>({...ball(V(s*1.1,yP,0),a,s*4),pole:V(.1*s,0,1)}),A=L(1).A,z=-.5-.75*dn-.55*b,dz=A.z-z;toes(-a*(a<0?1.12:.96));P.pelvis=V(0,A.y+Math.sqrt(7.93**2-.0121-dz*dz)-dn-1.05*b,z);P.pitch=2+7*dn+5*b;P.leg=(H,s)=>L(s)}
  tw.set(q>0?0:(P.pelvis.y-lo)/(hi-lo));let sy=0,sz=0;
  pose({...P,neck:0,head:-2,clav:{e:-1},arm:(S,s)=>{sy=q>0?PY0:S.y;sz=S.z;return {G:V(1.42*s,sy+.35,2.7),f:V(-.1*s,.1,1),k:V(0,1,0),pole:V(.6*s,-1,-.1)}}});g.position.set(0,sy,0);if(!q&&!b&&!r)PY0=sy}})}

export function dbCalf(){const m=calfStand(1.4,1.1),R=step({y:1.4,z0:-.3,d:3,w:4.6}),db=[dumbbell(),dumbbell()];
 start({primary:'calves',secondary:[],cam:[21,6,-29],cam2:[33,5,8],setup:{cam:[33,7,8]},fault:{red:['ankles','calves'],phase:bounceP()},rects:R,update(r,mm){pose({...m(r,1-mm.set),clav:{e:-3},arm:(S,s)=>({G:V(S.x+.55*s,S.y-6.02,S.z+.12),k:V(0,0,1),pole:V(.35*s,0,-1)})});['L','R'].forEach((k,i)=>along(db[i],out[k].G,out[k].k))}})}
export function bbCalf(){const m=calfStand(1.4,1.1,-.45,4),R=step({y:1.4,z0:-.3,d:3,w:5}),bar=barbell({plates:[[2.25,.42]],half:9.4,grip:6.3});
 start({primary:'calves',secondary:[],cam:[16,5,-32],cam2:[31,5,14],setup:{cam:[31,7,14]},fault:{red:['ankles','calves'],phase:bounceP()},rects:R,update(r,mm){const P=m(r,1-mm.set),q=rx(P.pitch),S0=P.pelvis.clone().add(V(0,5.37,-.05).applyQuaternion(q)),b=S0.clone().add(V(0,.5,-1.08));
  pose({...P,neck:-2,clav:{e:2,p:-14},arm:(S,s)=>({G:V(3.7*s,b.y,b.z),k:V(-s,0,0),pole:V(.25*s,-1,-.35)})});bar.position.copy(b)}})}
// ---- hip adduction / abduction: each lever turns about the hip joint ----
export function hipMachine(ab){const top=5.1,c=chair({top,zf:1.9,back:-14,w:2.7,bw:ab?2.1:2.7}),H=c.H,tw=tower(ab?{x:-5.6,z:-1.2,h:9.4,travel:2.4,n:11}:{z:-4.9,h:10.4,travel:2.4,n:12}),arm=handles(2.5,5.75,-.65,4.5),o=ab?.80:-.96,L=[];
 for(const s of [1,-1]){const g=group(V(.99*s,H.y,0)),x=o*s,xp=x+(ab?.1*s:0);pad(.56,1.5,2.1,x,.02,LT-.45,g);bx(.12,1.1,1.6,steel,x+(ab?.32*s:0),-.1,LT-.45,g,.04);
  rod(V(0,-2.15,0),V(xp,-2.15,LT-.4),.2,steel,g);rod(V(xp,-2.15,LT-.4),V(xp,-.7,LT-.4),.19,steel,g);disc(.01,.01,dark,g,V(0,-2.15,0));const h=add(new THREE.CylinderGeometry(.42,.42,.6,32),dark,V(0,-2.12,0),g);
  rod(V(xp,-2.15,LT-.4),V(xp*.9,-5.1,LT+1.0),.15,steel,g);bx(1.5,.2,2.9,dark,.02*s,-5.17,LT+1.6,g);L.push(g)}
 bx(3.0,.35,.9,steel,0,top-1.75-.0,0);if(ab){tw.rotation.y=Math.PI/2;bx(5,.45,.7,steel,-3,.24,-1.2)}else LINK();
 start({primary:ab?'glutes':'adductors',secondary:[],cam:ab?[17,19,-25]:[8,14,33],cam2:ab?[33,12,-3]:[-30,15,20],setup:{cam:ab?[26,13,22]:[8,14,33]},fault:{red:ab?['hips','lower_back']:['wrists','forearms']},rects:[...c.rects,...(ab?[[-5.6,-1.2,1.2,5.3],[-3,-1.2,5,.7]]:tw.rects)],update(r,m){const b=m.bad,q=1-m.set,hu=win(q,.35,.95),r1=ab?r*(1-.35*b):r,th=ab?lerp(3,38,r1):lerp(42,6,r1);tw.set(r1);L.forEach((g,i)=>g.rotation.y=(i?-1:1)*th*D);
  pose({pelvis:H.clone().add(ab?V(0,.35*b,.55*b):V(0,0,.35*b)),pitch:-14+24*q+(ab?34:24)*b,spine:14*q+(ab?14:16)*b,neck:8+6*q-(ab?8:0)*b,head:5+6*q,clav:{e:-2},
   arm:(S,s)=>{const T=arm(S,s);if(q>0)return armMix(hu,onThigh(7.05,2.1,ab?1.2:1.9)(S,s),T,V((ab?.9:.4)*s,.3,0));if(ab||!b)return T;
    const Q1=rot(Yx,s*th),c=V(.99*s,H.y,0).add(V(1.12*s,.35,LT-.75).applyQuaternion(Q1)),f=V(-.1*s,-.35,1).applyQuaternion(Q1);return armMix(ss(.0,.85,b),T,{G:c,f,k:V(0,1,.35),pole:V(1*s,.1,-.5),curl:.3},V(.7*s,.5,0),.5)},
   leg:(h1,s)=>{const h=b>0?V(.99*s,H.y,0):h1,q=rot(Yx,s*th),k=h.clone().add(V(0,0,LT).applyQuaternion(q)),A=h.clone().add(V(0,-4.36,LT+.94).applyQuaternion(q));return {A,pole:k.sub(mid(h,A)),foot:rot(Yx,s*(th+3))}}})}})}
// ---- leg press calf raise: the sled of ex/leg-press.js with the balls of the feet on the lower edge of the plate ----
export function legPressCalf(){const c=Math.SQRT1_2,d=V(0,c,c),n=V(0,c,-c),Hy=3.35,sled=group(),at=(x,a,b)=>V(x,0,0).addScaledVector(d,a).addScaledVector(n,b);
 const S=(w,h,t,x,a,b,m,rr)=>{const o=add(box(w,h,t,rr),m,at(x,a,b),sled);o.quaternion.copy(rx(-45));return o};
 S(6.4,4.6,.35,0,.2,.95,steel,.1);for(let i=0;i<6;i++)S(5.8,.12,.42,0,.19,-1.1+i*.72,dark,.04);
 for(const s of [1,-1]){S(.5,1.0,3.4,2.95*s,1.9,-2.6,steel);rod(at(2.4*s,3.1,.4),at(4.7*s,3.1,.4),.2,chrome,sled);S(.45,4.0,.45,2.6*s,3.1,-1.0,steel);S(.45,.45,3.2,2.6*s,1.6,2.2,steel);S(.45,2.2,.4,2.6*s,.4,-2.0,steel);
  for(let i=0;i<2;i++){disc(1.8,.4,plate,sled,at((3.35+i*.46)*s,3.1,.4));disc(1.5,.44,dark,sled,at((3.35+i*.46)*s,3.1,.4))}}
 const rail=a=>V(0,Hy,.2).addScaledVector(d,a).addScaledVector(n,-3.0);
 for(const s of [1,-1]){const a=rail(1.1),b=rail(13.6);a.x=b.x=2.95*s;rod(a,b,.2,chrome);const f=b.clone();f.y=.3;rod(b,f,.28,steel);rod(V(2.95*s,.3,-3.4),V(2.95*s,.3,b.z),.28,steel);const lo=a.clone();lo.y=.3;rod(a,lo,.24,steel)}
 {const b=rail(13.6);rod(V(-2.95,b.y,b.z),V(2.95,b.y,b.z),.24,steel);rod(V(-2.95,.3,b.z),V(2.95,.3,b.z),.28,steel);rod(V(-2.95,.3,-3.4),V(2.95,.3,-3.4),.28,steel)}
 const REC=-52,q=rx(REC),bd=V(0,1,0).applyQuaternion(q),bn=V(0,0,1).applyQuaternion(q),back=pad(3.1,7.6,.6,0,0,0);back.quaternion.copy(q);back.position.copy(V(0,Hy,0)).addScaledVector(bd,3.6).addScaledVector(bn,-1.46);
 const seat=pad(3.1,2.6,.6,0,2.05,.35);seat.quaternion.copy(rx(-72));rod(V(0,.3,-3.4),V(0,Hy,0).addScaledVector(bd,5.2).addScaledVector(bn,-1.8),.28,steel);rod(V(0,.3,.2),V(0,1.75,.3),.35,steel);rod(V(0,.3,-3.4),V(0,.3,2),.3,steel);
 const grips=[1,-1].map(()=>link(.17,dark));[1,-1].map(s=>rod(V(1.2*s,1.95,-.1),V(2.75*s,2.3,-.35),.15,steel));
 const base=rx(-135),b0=-1.0,x=1.4;
 start({primary:'calves',secondary:[],cam:[33,4,-7],cam2:[30,15,16],setup:{cam:[33,9,6]},fault:{red:['ankles','calves'],phase:shortP},rects:[[2.95,3.2,.5,13.5],[-2.95,3.2,.5,13.5],[0,-.8,.6,5.5]],update(r,mm){const q=1-mm.set,kb=2.6*(1-win(q,.1,.72)),a=q>0?lerp(-14,2,1-win(q,.65,1)):lerp(-14,42,r);toes(-a*(a<0?1.12:.96));
  const off=V(0,.71,-ZB).applyQuaternion(rx(a)).applyQuaternion(base),oa=off.dot(d),on=off.dot(n)+b0,dx=x-.99,t=Math.sqrt(7.86**2-dx*dx-on*on)-oa-kb;
  const P=s=>V(x*s,Hy,0).addScaledVector(d,t).addScaledVector(n,b0);
  pose({pelvis:V(0,Hy,0),pitch:REC+16*q,spine:8*q,neck:16-6*q,head:8,clav:{e:-2},arm:(S,s)=>({G:V(2.75*s,2.55,-1.0),f:V(0,-1,.25),k:V(0,.25,1),pole:V(.8*s,-.2,-1)}),leg:(H,s)=>({A:P(s).add(off),foot:base.clone().multiply(rx(a)),pole:V(.1*s,1,-.7)})});
  ['L','R'].forEach((k,i)=>{const o=out[k];grips[i].set(o.G.clone().addScaledVector(o.k,-.75),o.G.clone().addScaledVector(o.k,.75))});
  sled.position.copy(V(0,Hy,0).addScaledVector(d,t+.03).addScaledVector(n,.3))}})}

// ---- free-weight seated and bent-over calf raises ----
const kSide=(m,s,r)=>{const k=m.kneeAt(r);return V(k.x*s,k.y,k.z)};
export function seatedBarCalf(){const top=4.8,m=calfSeat({top,yP:1.3,Pz:4.3}),bn=bench({y:top,z0:1.3,z1:-4.6}),R=step({y:1.3,z0:4.0,d:2.6,w:5.2}),bar=barbell({plates:[[1.75,.38]],half:8.6,grip:6.2});
 const sl=add(new THREE.CylinderGeometry(.42,.42,4.1,40),vinyl(),null,bar);sl.rotation.z=Math.PI/2;
 start({primary:'calves',secondary:[],cam:[26,5,-20],cam2:[28,9,21],setup:{cam:[28,9,21]},fault:{red:['ankles','calves'],phase:bounceP()},rects:[...bn.rects,...R],update(r,mm){const q=1-mm.set,k=m.kneeAt(r,q),t=V(0,k.y-m.H.y,k.z).normalize(),up=V(0,t.z,-t.y),b=V(0,k.y,k.z).addScaledVector(t,-.75-1.0*(1-win(q,.08,.7))).addScaledVector(up,1.02+.12*(1-win(q,.08,.7)));bar.position.copy(b);
  pose({pelvis:m.H,pitch:6-3*q,spine:12*q,neck:4+8*q,head:6+6*q,clav:{e:-2,p:3},arm:(S,s)=>({G:V(2.62*s,b.y,b.z),k:V(-s,0,0),pole:V(.7*s,-.5,-1)}),leg:m.leg(r,q,false)})}})}
export function seatedDbCalf(){const top=4.8,m=calfSeat({top,yP:1.3,Pz:4.3}),bn=bench({y:top,z0:1.3,z1:-4.6}),R=step({y:1.3,z0:4.0,d:2.6,w:5.2}),db=[dumbbell(),dumbbell()];
 start({primary:'calves',secondary:[],cam:[28,6,-18],cam2:[28,9,21],setup:{cam:[28,9,21]},fault:{red:['ankles','calves'],phase:bounceP()},rects:[...bn.rects,...R],update(r,mm){const q=1-mm.set,w=win(q,.08,.7),k=m.kneeAt(r,q),t=V(0,k.y-m.H.y,k.z).normalize(),up=V(0,t.z,-t.y),c=s=>V(1.2*s,k.y,k.z).addScaledVector(t,-.85-.95*(1-w)).addScaledVector(up,.60+.75+.675+.12*(1-w)+.7*Math.sin(Math.PI*w)*(q>0?1:0));
  pose({pelvis:m.H,pitch:5-3*q,spine:10*q,neck:4+8*q,head:6+6*q,clav:{e:-1,p:2},arm:(S,s)=>({G:c(s),f:V(-.25*s,-.25,1),k:up,pole:V(.9*s,-.7,-.6)}),leg:m.leg(r,q,false)});[1,-1].forEach((s,i)=>along(db[i],c(s),up))}})}
export function donkey(){const m=calfStand(1.4,1.1,-.35),R=step({y:1.4,z0:-.3,d:2.6,w:4.8}),SY=10.2,pt=7.2,ZS=5.0;
 pad(4.6,.7,4.2,0,pt-.35,ZS+1.9);bx(3.4,.3,3.4,steel,0,pt-.85,ZS+1.9);for(const s of [1,-1]){bx(.5,pt-1,.5,steel,1.4*s,(pt-1)/2,ZS+1.9);bx(.6,.45,4.2,steel,1.4*s,.24,ZS+1.9)}bx(2.8,.4,.5,steel,0,1.8,ZS+1.9);
 start({primary:'calves',secondary:[],cam:[29,6,-19],cam2:[32,7,12],setup:{cam:[33,7,3]},fault:{red:['ankles','calves'],phase:bounceP()},rects:[...R,[1.4,ZS+1.9,.6,4.2],[-1.4,ZS+1.9,.6,4.2]],update(r,mm){const q=1-mm.set,P=m(r),pitch=Math.acos(clamp((SY-P.pelvis.y)/5.37,-1,1))/D-1;
  pose({...P,pitch:pitch-19*q,spine:6*q,neck:-12-4*q,head:-10,clav:{e:2},arm:(S,s)=>{const E=V(2.0*s,pt+.42,S.z+.15),f=V(-.42*s,-.03,1).normalize();if(q>0){const e0=V(2.0*s,pt+.42,P.pelvis.z+5.37*Math.sin((pitch+1)*D)+.15-.05);const g=e0.addScaledVector(f,LF+.86).add(V(0,-.05,0));g.z-=.8*q;return {G:g,f:mv(f,V(-.3*s,-.4,.85),Math.min(1,q*1.2)).normalize(),k:V(-.35*s,1,.0),pole:V(.35*s,-1,-.35),curl:.75}}return {G:E.addScaledVector(f,LF+.86).add(V(0,-.05,0)),f,k:V(-.35*s,1,0),pole:V(.1*s,-1,-.35),curl:.75}}})}})}
// ---- tibialis ----
const thighHands=(y,z,x=1.35)=>(S,s)=>({G:V(x*s,y,z),f:V(-.12*s,-.28,1),k:V(-1*s,0,.1),pole:V(1*s,-.5,-.6),curl:.22});
export function dbTib(){const top=4.5,H=V(0,top+.85,0),bn=bench({y:top,z0:1.3,z1:-4.6}),db=dumbbell({r:.66,w:.85}),x=.98,Pz=3.0;
 start({primary:'tibialis',secondary:[],cam:[21,7,27],cam2:[-32,7,10],setup:{cam:[30,8,16]},fault:{red:['ankles','quads']},rects:bn.rects,update(r,m){const b=m.bad,qq=1-m.set,w=win(qq,.3,1),up=1.15*b,a=lerp(0,27,r)*(1-.55*b);toes(0);
  pose({pelvis:H,pitch:7+50*(1-win(qq,.12,1)),spine:26*(1-win(qq,.12,1)),neck:8,head:10,clav:{e:-1,p:10*(1-w)},arm:(S,s)=>armMix(win(qq,.08,.85),{G:V(1.42*s,1.42,Pz+1.75),f:V(-.12*s,-.9,.45),k:V(-.1*s,.4,1),pole:V(1*s,.1,-.5),curl:.6},thighHands(H.y+.93,2.35)(S,s),V(.35*s,.9,.5)),leg:(h,s)=>{const F=heel(V(x*s,0,Pz),a,s*2);F.A.y+=up;return {...F,pole:V(.12*s,1,.8)}}});
  const q=rx(-a);db.position.copy(V(0,up,Pz).add(V(0,.71-.02+.58,.55+1.36).applyQuaternion(q)));db.quaternion.copy(q).multiply(rx(30))}})}
export function machineTib(){const top=5.05,c=chair({top,zf:2.0,back:-12,zb:-3.0}),H=c.H,C=V(0,1.35,4.7),rr=.42,x=1.05,arm=handles(2.3,5.75,-.1,4.4);
 roller(3.6,rr,scene,C);for(const s of [1,-1]){bx(.4,C.y+.3,.8,steel,2.3*s,(C.y+.3)/2,C.z);disc(.45,.5,chrome,scene,V(2.6*s,C.y,C.z))}bx(5.2,.45,.8,steel,0,.24,C.z);bx(.7,.45,C.z,steel,0,.24,C.z/2);
 const g=group(C),py=rr+.71+.06+.40,pz=.1+1.2;roller(4.6,.4,g,V(0,py,pz));for(const s of [1,-1]){rod(V(2.6*s,0,0),V(2.6*s,py,pz),.2,steel,g);rod(V(2.6*s,py,pz),V(2.6*s,py+.7,pz+1.5),.2,steel,g);rod(V(2.6*s,py,pz),V(2.3*s,py,pz),.16,steel,g)}
 rod(V(-2.6,py+.7,pz+1.5),V(2.6,py+.7,pz+1.5),.2,steel,g);for(const s of [1,-1]){rod(V(2.6*s,py+.7,pz+1.5),V(3.9*s,py+.7,pz+1.5),.18,chrome,g);plates(V(2.75*s,py+.7,pz+1.5),g,s,1,1.35)}
 start({primary:'tibialis',secondary:[],cam:[15,9,31],cam2:[33,8,10],setup:{cam:[31,9,17]},fault:{red:['knees','quads']},rects:[...c.rects,[0,C.z,5.2,.8],[0,C.z/2,.7,C.z]],update(r,m){const b=m.bad,q=1-m.set,hu=win(q,.45,.95),a=lerp(-20,24,r)-14*b;toes(0);g.rotation.x=-(a+30*(1-win(q,.78,1))+5*b)*D;
  pose({pelvis:H,pitch:-12+22*q,spine:14*q,neck:10+4*q,head:8+4*q,clav:{e:-2},arm:(S,s)=>armMix(hu,onThigh(6.72,1.9)(S,s),arm(S,s),V(.9*s,.3,0)),leg:(h,s)=>legMix(s>0?win(q,.05,.42):win(q,.36,.74),s,{A:V(1.2*s,.71,1.9),pole:V(.12*s,1,.8),foot:rot(Yx,s*4)},{A:C.clone().add(V(0,rr+.71+.15*b,.1+.85*b).applyQuaternion(rx(-a))).setX(x*s),foot:rx(-a).multiply(rot(Yx,s*2)),pole:V(.12*s,1,.8)},1.05)})}})}
export function wallTib(){const zw=-2.62,mat=new THREE.MeshStandardMaterial({color:'#6d6a62',roughness:.95}),w=add(box(7.4,17.2,.5,.06),mat,V(0,8.6,zw-.25));w.castShadow=false;
 const x=1.05,Pz=1.0,pz=zw+1.14;
 start({primary:'tibialis',secondary:[],cam:[25,6,27],cam2:[34,5,4],setup:{cam:[31,6,14]},fault:{red:['ankles','calves']},rects:[[0,zw-.2,7.4,.6]],update(r,m){const b=m.bad,q=1-m.set,a=lerp(0,29,r)-52*b*r,ft=s=>{if(q>0)return legMix(s>0?win(q,.05,.45):win(q,.5,.9),s,{A:V(x*s,.71,-1.0),pole:V(.12*s,0,1),foot:rot(Yx,s*4)},{...heel(V(x*s,0,Pz),0,s*4),pole:V(.12*s,0,1)},.5);
   return {...(a<0?ball(V(x*s,0,Pz+.55+ZB),-a,s*4):heel(V(x*s,0,Pz),a,s*4)),pole:V(.12*s,0,1)}};toes(a<0?a*.96:0);
  const reach=l=>l.A.y+Math.sqrt(7.9**2-(l.A.z-pz)**2),A=a<0?ball(V(x,0,Pz+.55+ZB),-a).A:heel(V(x,0,Pz),a).A,py=q>0?Math.min(reach(ft(1)),reach(ft(-1))):reach({A});
  pose({pelvis:V(0,py,pz),pitch:-1+3*q,neck:4+8*q,head:5+8*q,clav:{e:-2},arm:(S,s)=>({G:V(S.x+.62*s,S.y-5.85,S.z+.35),k:V(-.1*s,0,1),pole:V(.4*s,0,-1),curl:.35}),leg:(h,s)=>ft(s)})}})}

// ---- floor and suspension curls ----
const kneeIK=(H,A,pole)=>{const v=A.clone().sub(H),L=Math.min(v.length(),LT+LS-.02),n=v.normalize(),c=(LT*LT+L*L-LS*LS)/(2*LT*L),p=pole.clone().addScaledVector(n,-pole.dot(n)).normalize();return H.clone().addScaledVector(n,c*LT).addScaledVector(p,Math.sqrt(1-c*c)*LT)};
const shinQ=(K,A)=>{const v=A.clone().sub(K);return Math.atan2(-v.z,-v.y)/D};
const SHOE=[[-.68,-.05],[-.6,-.6],[-.45,-.71],[1.1,-.71]];
const ZSH=-5.4,YSH=1.08;
function bridge(py){const t=Math.acos((YSH-py)/5.37);return {pelvis:V(0,py,ZSH+5.37*Math.sin(t)),pitch:-t/D,neck:(t/D-90)*.55+6,head:(t/D-90)*.35,clav:{e:-3},arm:(S,s)=>({G:V(S.x+1.75*s,.36,S.z+5.35),f:V(.22*s,-.03,1),k:V(-s,0,0),pole:V(1*s,.25,0),curl:.12})}}
const PUP=V(0,1,-.15);
export function trxCurl(){const an=V(0,12.4,6.0),LR=9.75,strap=new THREE.MeshStandardMaterial({color:'#57534b',roughness:.9});
 bx(.6,13.4,.6,steel,-4.6,6.7,an.z);bx(5.6,.6,.6,steel,-2.1,13.2,an.z);bx(.7,.45,5.6,steel,-4.6,.24,an.z);bx(2.4,.45,.7,steel,-4.6,.24,an.z);rod(V(-4.6,10.8,an.z),V(-2.4,13.0,an.z),.2,steel);const rg=add(new THREE.TorusGeometry(.28,.07,12,30),chrome,V(0,12.65,an.z));
 const F=[1,-1].map(()=>({m:link(.075,strap),a:link(.07,strap),b:link(.07,strap),bar:link(.13,dark),c:add(box(1.3,.12,.75,.05),strap)}));
 start({primary:'hamstrings',secondary:['glutes'],cam:[30,4,17],cam2:[31,9,-13],setup:{cam:[30,4,17]},fault:{red:['hips','lower_back']},rects:[[0,-5,3.2,3.4],[-4.6,an.z,.8,5.6]],update(r,m){toes(0);const b=m.bad,q=1-m.set,py0=lerp(1.95,3.55,r),B1=bridge(py0),B0=bridge(lerp(py0,1.12,b>0?.97*b:1-win(q,.5,1))),Az=lerp(B1.pelvis.z+7.72,B1.pelvis.z+3.3,q>0?.62*(1-win(q,0,.6)):r),Ay=an.y-Math.sqrt(LR*LR-(Az-an.z)**2);
  pose({...B0,neck:B0.neck+16*q,head:B0.head+14*q,leg:(H,s)=>{const A=V(.95*s,Ay,Az),K=kneeIK(H,A,PUP.clone().setX(.1*s)),t=shinQ(K,A),q=rx(t+6),f=F[s>0?0:1],u=V(0,1,0),dn=an.clone().sub(A).normalize(),J=A.clone().addScaledVector(dn,2.3);
   const w=x=>V(x,-.12,-.74).applyQuaternion(q).add(A);f.c.position.copy(w(0));f.c.quaternion.copy(q).multiply(rx(90));f.c.quaternion.copy(q).multiply(rx(80));
   f.a.set(w(.62),J.clone().add(V(.42,0,0)));f.b.set(w(-.62),J.clone().add(V(-.42,0,0)));f.bar.set(J.clone().add(V(-.55,0,0)),J.clone().add(V(.55,0,0)));f.m.set(J,an);
   return {A,pole:PUP.clone().setX(.1*s),foot:q}}})}})}
export function sliderCurl(){const mt=new THREE.MeshStandardMaterial({color:'#57534b',roughness:.6}),sd=[1,-1].map(()=>{const g=group();add(new THREE.CylinderGeometry(.95,1.0,.12,48),mt,V(0,.06,0),g);add(new THREE.CylinderGeometry(.75,.75,.13,48),dark,V(0,.065,0),g);return g});
 start({primary:'hamstrings',secondary:['glutes'],first:'lower',cam:[30,7,17],cam2:[31,9,-13],setup:{cam:[30,7,17]},fault:{red:['hips','lower_back']},rects:[[0,-5,3.2,3.4]],update(r,m){toes(0);const b=m.bad,q=1-m.set,py0=lerp(2.75,1.72,r),B1=bridge(py0),B0=bridge(lerp(py0,1.1,b>0?b:1-win(q,.25,1))),Az=B1.pelvis.z+lerp(3.35,7.72,r);
  pose({...B0,neck:B0.neck+20*q,head:B0.head+16*q,leg:(H,s)=>{let A=V(1.0*s,1,Az),q,lo;for(let i=0;i<4;i++){const K=kneeIK(H,A,PUP.clone().setX(.1*s));q=rx(shinQ(K,A)+lerp(2,8,r));lo=SHOE.map(([z,y])=>V(0,y,z).applyQuaternion(q)).sort((a,b)=>a.y-b.y)[0];A.y=.13-lo.y}
   sd[s>0?0:1].position.set(A.x,0,A.z+lo.z+.1);return {A,pole:PUP.clone().setX(.1*s),foot:q}}})}})}
export function lyingDbCurl(){const db=dumbbell(),H=V(0,1.02,0),x=.74;
 start({primary:'hamstrings',secondary:[],cam:[27,13,-19],cam2:[31,12,12],setup:{cam:[31,12,12]},fault:{red:['hips','lower_back']},rects:[[0,1.2,2.8,8.6]],update(r,m){toes(0);const b=m.bad,qq=1-m.set,ph=lerp(24,103,r)-4*qq,q=rx(90+ph),Ky=.66,A=V(0,Ky,-Math.sqrt(LT*LT-.06-.13)).add(V(0,-LS,0).applyQuaternion(q));
  pose({pelvis:V(0,H.y+1.15*b,-.27*b),pitch:87.5+13*b-4*qq,spine:-34*qq-2*b,neck:-30+10*qq-5*b,head:-18+6*qq-4*b,clav:{e:6},arm:(S,s)=>({G:V(.95*s,s>0?.62:.36,S.z+2.25),f:V(-1*s,0,.12),k:V(0,0,-1),pole:V(1*s,-.12,.55),curl:.12}),
   leg:(h,s)=>({A:A.clone().setX(x*s),pole:knee(V(0,-1,0),V(0,0,1).applyQuaternion(q)),foot:q})});
  db.position.copy(A).add(V(0,-.035,1.0).applyQuaternion(q));db.quaternion.copy(q).multiply(rot(Zx,90))}})}
// ---- adduction without a machine ----
export function copenhagen(){const py=5.12,top=4.6,bxx=7.9;pad(2.7,.55,6.6,bxx,top-.275,0);for(const z of [2.7,-2.7]){bx(.5,top-.7,.5,steel,bxx,(top-.7)/2+.1,z);bx(3.2,.42,.6,steel,bxx,.23,z);bx(2.2,.18,.6,steel,bxx,top-.62,z)}
 let gy0=0,A0=null;start({primary:'adductors',secondary:['abs'],cam:[-8,10,33],cam2:[-30,9,20],setup:{cam:[-8,10,33]},fault:{red:['hips','lower_back']},rects:[[-5.4,1.6,.9,3.6],[bxx,2.7,3.2,.6],[bxx,-2.7,3.2,.6]],update(r,m){toes(0);const b=m.bad,q=1-m.set,d=2.75*(1-win(q,.15,1))+1.75*b,dl=Math.asin(d/5.4)/D,roll=89-dl,sx=.55*d/2.75;
  pose({pelvis:V(-5.4*Math.sin(89*D)+sx+5.4*Math.sin(roll*D),py+5.4*Math.cos(89*D)-5.4*Math.cos(roll*D),0),roll,side:-dl*.35,neck:0,head:2,clav:{L:{e:0},R:{e:3}},arm:(S,s)=>s<0?{G:V(S.x+.05,.42,S.z+LF+.95),f:V(0,-.02,1),k:V(0,1,0),pole:V(0,-1,-.15),curl:.8}:{G:d>0?S.clone().add(V(5.7,gy0,.15).applyQuaternion(rot(Zx,-dl*.8))):V(S.x+5.7,(gy0=py+2.28-S.y,py+2.28),S.z+.15),f:V(1,-.06,0),k:V(0,0,1),pole:V(0,.5,-1),curl:.12},
   leg:(h,s)=>{const y=s>0?top+.5:lerp(.95,3.2,r)-.9*b-.2*q,L=7.9,dy=h.y-y,A=V(h.x+Math.sqrt(L*L-dy*dy),y,h.z+.05);if(s>0){if(d>0)A.copy(A0);else A0=A.clone()}const th=Math.atan2(A.x-h.x,dy)/D;return {A,pole:V(0,.05,1),foot:rot(Zx,s>0?88:th).multiply(rx(10))}}})}})}
export function bandAdduction(){const bm=new THREE.MeshStandardMaterial({color:'#6b675f',roughness:.8}),an=V(8.6,1.5,.5);bx(.7,6.4,.7,steel,9.1,3.2,.5);bx(3,.45,.8,steel,9.1,.24,.5);bx(.8,.45,3.6,steel,9.1,.24,.5);const ring=add(new THREE.TorusGeometry(.24,.07,12,28),chrome,an);
 const b=[link(.085,bm),link(.085,bm)],lp=add(new THREE.CylinderGeometry(.47,.46,.36,32,1,true),bm);bm.side=THREE.DoubleSide;
 start({primary:'adductors',secondary:[],cam:[5,5,36],cam2:[-27,6,24],setup:{cam:[5,5,36]},fault:{red:['hips','lower_back']},rects:[[9.1,.5,3,.8],[9.1,.5,.8,3.6]],update(r,m){toes(0);const bz=m.bad,q=1-m.set,yw=-38*bz,Ry=rot(Yx,yw),w=win(q,.35,1),th=lerp(lerp(29,-6,r),3,1-w)*D,ph=lerp(3,11,r)*D,px=-.75;let A,K;
  pose({pelvis:V(px,8.56,0),yaw:yw,twist:10*bz,spine:12*q,neck:2+6*q,head:3+8*q,clav:{e:-2},arm:(S,s)=>{const T={G:V(px+1.95*s,10.35,.35),f:V(-.25*s,-.3,1),k:V(0,1,.2),pole:V(1*s,-.1,-.6),curl:.3};if(bz>0){T.G=V(1.95*s,0,.35).applyQuaternion(Ry).add(V(px,10.35,0));for(const k of ['f','k','pole'])T[k].applyQuaternion(Ry)}return armMix(win(q,.02,.55),{G:V(S.x+.62*s,S.y-5.85,S.z+.35),f:V(.03*s,-1,.08),k:V(-.1*s,0,1),pole:V(.4*s,0,-1),curl:.35},T,V(.9*s,0,.3),0)},
   leg:(H,s)=>{if(s<0)return {A:V(-1.68,.71,0),pole:V(-.1,0,1)};A=H.clone().add(V(Math.sin(th),-Math.cos(th)*Math.cos(ph),Math.cos(th)*Math.sin(ph)).multiplyScalar(7.86));if(q>0)A.y=Math.max(A.y,.72)+.25*Math.sin(Math.PI*w);const ft=rot(Zx,th/D*.85).multiply(rx(-ph/D+4));if(bz>0)ft.premultiply(rot(Yx,yw*.8));return {A,pole:V(.1,0,1).applyQuaternion(Ry),foot:q>0?rot(Yx,6).slerp(ft,w):ft}}});
  const L=out.legL,u=L.K.clone().sub(L.A).normalize(),c=L.A.clone().addScaledVector(u,.75).add(V(.08,0,0));lp.position.copy(c);lp.quaternion.setFromUnitVectors(V(0,1,0),u);
  const o=an.clone().sub(c).normalize();b[0].set(c.clone().add(V(o.x*.25,0,.4)),an);b[1].set(c.clone().add(V(o.x*.25,0,-.4)),an)}})}
