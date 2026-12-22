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

const LINK=()=>bx(.7,.45,2.0,steel,0,.24,-4.0);
// ---- knee machines ----
export function legExtension(){const top=5.1,c=chair({top,zf:2.3,back:-14}),K=V(0,top+.95,3.5),tw=tower({z:-4.9,h:10.4,travel:2.9,n:12}),arm=handles(2.3,5.85,.1,4.5);LINK();
 const g=group(K);roller(4.2,.5,g,V(-.05,-LS*.84,.82));rod(V(-2.55,0,0),V(-2.55,-LS*.84,.55),.22,steel,g);rod(V(-2.55,-LS*.84,.45),V(-2.55,-LS*.84,.9),.18,steel,g);disc(1.0,.22,dark,g,V(-2.8,0,0));disc(.32,.9,chrome,g,V(-2.7,0,0));
 bx(.4,.6,4.6,steel,-3.15,K.y-.05,1.5);bx(.4,K.y,.6,steel,-3.15,K.y/2,1.2);rod(V(-3.15,K.y-.05,-.6),V(-.3,top-.8,-.6),.2,steel);bx(3,.45,.7,steel,-1.7,.24,1.2);
 start({primary:'quads',secondary:[],cam:[27,13,25],rects:[...c.rects,...tw.rects],update(r){const ph=lerp(-12,86,r);g.rotation.x=-ph*D;tw.set(r);
  pose({pelvis:c.H,pitch:-14,neck:8,head:4,clav:{e:-2},arm,leg:(H,s)=>{const k=seatedKnee(H,s,1.25,.1),q=rx(-ph);return {A:k.clone().add(V(0,-LS,0).applyQuaternion(q)),pole:knee(V(0,1,0),V(0,0,1).applyQuaternion(q)),foot:q.clone().multiply(rot(Yx,s*5)).multiply(rx(lerp(12,4,r)))}}})}})}

export function lyingCurl(){const top=4.7,H=V(0,top+1.0,0),K=V(0,H.y,-3.5);
 pad(2.7,.6,4.2,0,top-.3,-.75);const t=pad(2.7,.6,3.4,0,top-.42,2.95);t.rotation.x=5*D;
 bx(.7,.5,8,steel,0,top-.9,.6);for(const z of [-2.2,3.6]){bx(.6,top-1.1,.6,steel,0,(top-1.1)/2+.2,z);bx(3.8,.45,.7,steel,0,.24,z)}bx(.7,.45,6,steel,0,.24,.7);
 rod(V(0,top-.9,4.4),V(0,top-1.7,6.7),.2,steel);rod(V(-1.6,top-1.7,6.7),V(1.6,top-1.7,6.7),.16,steel);for(const s of [1,-1])rod(V(1.6*s,top-1.75,6.7),V(1.6*s,top+.15,6.7),.17,dark);
 const g=group(K);roller(3.9,.5,g,V(-.1,.95,-LS*.84));rod(V(-2.4,0,0),V(-2.4,.6,-LS*.84),.22,steel,g);rod(V(-2.4,.5,-LS*.84),V(-2.4,1.05,-LS*.84),.18,steel,g);disc(.95,.22,dark,g,V(-2.65,0,0));disc(.32,.9,chrome,g,V(-2.6,0,0));
 const tw=tower({x:-4.9,z:-1.2,h:9.4,w:3.4,travel:2.4,n:11});tw.rotation.y=Math.PI/2;
 bx(.4,K.y+.3,.6,steel,-3.1,(K.y+.3)/2,-3.5);bx(.6,.45,5.4,steel,-3.1,.24,-2.2);bx(3,.45,.6,steel,-1.6,.24,-2.2);
 start({primary:'hamstrings',secondary:[],cam:[27,17,-17],rects:[[0,-2.2,3.8,.7],[0,3.6,3.8,.7],[-4.9,-1.2,1.2,4.8],[-3.1,-2.2,.6,5.4]],update(r){const ph=lerp(7,122,r);g.rotation.x=ph*D;tw.set(r);
  pose({pelvis:H,pitch:93,neck:-22,head:-22,clav:{e:2},arm:(S,s)=>({G:V(1.6*s,top-.75,6.7),f:V(-.1*s,-.1,1),k:V(0,1,0),pole:V(.9*s,-.8,-.3)}),
   leg:(h,s)=>{const k=V(1.1*s,h.y,h.z-3.518),q=rx(90+ph);return {A:k.clone().add(V(0,-LS,0).applyQuaternion(q)),pole:knee(V(0,-1,0),V(0,0,1).applyQuaternion(q)),foot:q.clone().multiply(rx(lerp(25,5,r)))}}})}})}

export function seatedCurl(){const top=5.1,c=chair({top,zf:1.5,w:2.3,back:-14,post:-.7}),K=V(0,top+.95,3.5),tw=tower({z:-4.9,h:10.4,travel:2.9,n:12});LINK();
 const g=group(K);roller(4.2,.5,g,V(-.05,-LS*.84,-.98));rod(V(-2.55,0,0),V(-2.55,-LS*.84,-.6),.22,steel,g);rod(V(-2.55,-LS*.84,-.5),V(-2.55,-LS*.84,-1.05),.18,steel,g);disc(1.0,.22,dark,g,V(-2.8,0,0));disc(.32,.9,chrome,g,V(-2.7,0,0));
 bx(.4,.6,4.6,steel,-3.15,K.y-.05,1.5);bx(.4,K.y,.6,steel,-3.15,K.y/2,-.4);rod(V(-3.15,K.y-.05,-.6),V(-.3,top-.8,-.6),.2,steel);bx(3,.45,.7,steel,-1.7,.24,-.4);
 // thigh pad held down just above the knees, with the hand grips on its frame
 const tz=2.35,ty=K.y+.78+.42;roller(3.9,.45,scene,V(-.1,ty,tz));rod(V(-3.15,K.y+.1,tz),V(-3.15,ty,tz),.2,steel);rod(V(-3.15,ty,tz),V(-1.9,ty,tz),.18,steel);
 for(const s of [1,-1]){rod(V(.95*s,ty+.3,tz+.05),V(.95*s,ty+1.75,tz+.25),.17,dark)}rod(V(-.95,ty+.45,tz+.05),V(.95,ty+.45,tz+.05),.13,steel);
 start({primary:'hamstrings',secondary:[],cam:[32,3,14],rects:[...c.rects,...tw.rects],update(r){const ph=lerp(80,-26,r);g.rotation.x=-ph*D;tw.set(r);
  pose({pelvis:c.H,pitch:-14,neck:9,head:5,clav:{e:-1,p:4},arm:(S,s)=>({G:V(.95*s,ty+1.15,tz+.17),f:V(-.15*s,-.15,1),k:V(0,1,.12),pole:V(.75*s,-1,-.2)}),leg:(H,s)=>{const k=seatedKnee(H,s,1.25,.1),q=rx(-ph);return {A:k.clone().add(V(0,-LS,0).applyQuaternion(q)),pole:knee(V(0,1,0),V(0,0,1).applyQuaternion(q)),foot:q.clone().multiply(rot(Yx,s*5)).multiply(rx(lerp(4,-6,r)))}}})}})}

// ---- seated calf ----
const CA=[-21,38];
export function calfSeat({top=5.15,Pz=4.4,yP=1.5,x=1.25}={}){const H=V(0,top+.85,0);return {H,leg:r=>{const a=lerp(...CA,r);toes(-a*(a<0?1.12:.96));return (h,s)=>{const f=ball(V(x*s,yP,Pz),a,s*4);return {...f,pole:V(.12*s,1,.6)}}},
 kneeAt:r=>{const a=lerp(...CA,r),A=ball(V(x,yP,Pz),a,4).A,h=V(.99,H.y,0),v=A.clone().sub(h),L=v.length(),n=v.clone().normalize(),ca=(LT*LT+L*L-LS*LS)/(2*LT*L),p=V(.12,1,.6);p.addScaledVector(n,-p.dot(n)).normalize();return h.addScaledVector(n,ca*LT).addScaledVector(p,Math.sqrt(1-ca*ca)*LT)}}}
export function calfStool(top){pad(2.8,.6,2.9,0,top-.3,-.15);bx(.7,top-.7,.7,steel,0,(top-.7)/2+.1,-.3);bx(4.2,.45,.7,steel,0,.24,-1.2);return [[0,-1.2,4.2,.7]]}
export function seatedCalf({stack=false,cam=[31,7,-13]}={}){const top=5.15,m=calfSeat({top}),R=calfStool(top),Pv=V(0,6.7,stack?8.0:8.4);
 bx(.7,.45,stack?9:10,steel,0,.24,3.6);
 if(stack){bx(5,1.35,1.5,steel,0,.7,4.4+.55);bx(5.1,.2,1.7,dark,0,1.4,4.4+.55)}else{for(const s of [1,-1]){bx(.4,1.2,.5,steel,2.4*s,.75,4.9)}bx(5.2,.35,1.5,dark,0,1.325,4.4+.5);bx(5.2,.4,.6,steel,0,.24,4.9)}
 const tw=stack?tower({z:9.2,h:7.6,w:3.6,travel:1.2,n:9}):null;if(!stack){bx(.7,Pv.y,.7,steel,0,Pv.y/2,Pv.z+.35);bx(4.2,.45,.7,steel,0,.24,8.6)}else bx(.6,.8,1.2,steel,0,Pv.y,8.7);
 const g=group(Pv),RR=Pv.z-2.75;const pd=pad(4.3,.85,1.7,0,0,-RR,g);disc(.4,1.2,chrome,g,V(0,0,0));
 rod(V(0,.1,0),V(0,.75,-RR+1.6),.24,steel,g);rod(V(0,.75,-RR+1.6),V(0,.62,-RR),.22,steel,g);bx(3.2,.16,1.2,steel,0,.48,-RR,g);
 for(const s of [1,-1]){rod(V(.9*s,.5,-RR+.35),V(.9*s,2.0,-RR+.75),.16,dark,g);if(!stack){rod(V(0,.42,-2.3),V(1.6*s,.42,-2.3),.18,chrome,g);plates(V(.32*s,.42,-2.3),g,s,2,1.75)}}
 start({primary:'calves',secondary:[],cam,rects:[...R,[0,4.9,5.2,1.5],[0,3.6,.7,10],...(tw?tw.rects:[[0,8.6,4.2,.7]])],update(r){const k=m.kneeAt(r),td=k.clone().sub(m.H).normalize(),th=Math.atan2(k.y-m.H.y,k.z);
  const c=V(0,k.y,k.z-.62).add(V(0,1.03,0));const an=Math.atan2(c.y-Pv.y,Pv.z-c.z);g.rotation.x=an;pd.rotation.x=-an-th*.8;if(tw)tw.set(r);g.updateMatrixWorld(true);
  pose({pelvis:m.H,pitch:7,neck:2,head:4,clav:{e:-1,p:4},arm:(S,s)=>({G:V(.9*s,1.4,-RR+.59).applyMatrix4(g.matrixWorld),f:V(-.12*s,-.25,1),k:V(0,1,.2),pole:V(.8*s,-1,-.3)}),leg:m.leg(r)})}})}

// ---- standing calf raises: ball of the foot at z 0 on a step, legs straight ----
export function calfStand(yP,x=1.1,hz=-.5,lean=2){return r=>{const a=lerp(-22,42,r);toes(-a*(a<0?1.12:.96));const f=ball(V(x,yP,0),a),dx=x-.99,dz=f.A.z-hz;return {pelvis:V(0,f.A.y+Math.sqrt(7.93**2-dx*dx-dz*dz),hz),pitch:lean,leg:(H,s)=>({...ball(V(s*x,yP,0),a,s*4),pole:V(.1*s,0,1)})}}}
export function standingCalfMachine(){const yP=1.2,zT=4.6,m=calfStand(yP),lo=m(0).pelvis.y,hi=m(1).pelvis.y,tw=tower({z:zT,h:18.5,w:3.9,travel:hi-lo,n:14});
 const R=step({y:yP,z0:-.3,d:2.4,w:5});bx(.8,.45,zT,steel,0,.24,zT/2+.3);
 const g=group();for(const s of [1,-1]){pad(1.05,.6,2.5,1.42*s,1.04,.05,g);bx(1.0,.14,2.5,steel,1.42*s,1.38,.05,g);bx(.38,.5,zT+1.0,steel,1.42*s,1.62,(zT+.5)/2-.35,g);rod(V(1.42*s,1.5,2.7),V(1.42*s,-.55,2.7),.17,dark,g)}
 bx(3.3,.9,.5,steel,0,1.5,zT+.05-.75+.55,g);
 start({primary:'calves',secondary:[],cam:[27,5,-26],rects:[...R,...tw.rects,[0,zT/2,.8,zT]],update(r){const P=m(r);tw.set((P.pelvis.y-lo)/(hi-lo));let sy=0,sz=0;
  pose({...P,neck:0,head:-2,clav:{e:-1},arm:(S,s)=>{sy=S.y;sz=S.z;return {G:V(1.42*s,S.y+.35,2.7),f:V(-.1*s,.1,1),k:V(0,1,0),pole:V(.6*s,-1,-.1)}}});g.position.set(0,sy,0)}})}

export function dbCalf(){const m=calfStand(1.4,1.1),R=step({y:1.4,z0:-.3,d:3,w:4.6}),db=[dumbbell(),dumbbell()];
 start({primary:'calves',secondary:[],cam:[21,6,-29],rects:R,update(r){pose({...m(r),clav:{e:-3},arm:(S,s)=>({G:V(S.x+.55*s,S.y-6.02,S.z+.12),k:V(0,0,1),pole:V(.35*s,0,-1)})});['L','R'].forEach((k,i)=>along(db[i],out[k].G,out[k].k))}})}
export function bbCalf(){const m=calfStand(1.4,1.1,-.45,4),R=step({y:1.4,z0:-.3,d:3,w:5}),bar=barbell({plates:[[2.25,.42]],half:9.4,grip:6.3});
 start({primary:'calves',secondary:[],cam:[16,5,-32],rects:R,update(r){const P=m(r),q=rx(P.pitch),S0=P.pelvis.clone().add(V(0,5.37,-.05).applyQuaternion(q)),b=S0.clone().add(V(0,.5,-1.08));
  pose({...P,neck:-2,clav:{e:2,p:-14},arm:(S,s)=>({G:V(3.7*s,b.y,b.z),k:V(-s,0,0),pole:V(.25*s,-1,-.35)})});bar.position.copy(b)}})}
// ---- hip adduction / abduction: each lever turns about the hip joint ----
export function hipMachine(ab){const top=5.1,c=chair({top,zf:1.9,back:-14,w:2.7,bw:ab?2.1:2.7}),H=c.H,tw=tower(ab?{x:-5.6,z:-1.2,h:9.4,travel:2.4,n:11}:{z:-4.9,h:10.4,travel:2.4,n:12}),arm=handles(2.5,5.75,-.65,4.5),o=ab?.80:-.96,L=[];
 for(const s of [1,-1]){const g=group(V(.99*s,H.y,0)),x=o*s,xp=x+(ab?.1*s:0);pad(.56,1.5,2.1,x,.02,LT-.45,g);bx(.12,1.1,1.6,steel,x+(ab?.32*s:0),-.1,LT-.45,g,.04);
  rod(V(0,-2.15,0),V(xp,-2.15,LT-.4),.2,steel,g);rod(V(xp,-2.15,LT-.4),V(xp,-.7,LT-.4),.19,steel,g);disc(.01,.01,dark,g,V(0,-2.15,0));const h=add(new THREE.CylinderGeometry(.42,.42,.6,32),dark,V(0,-2.12,0),g);
  rod(V(xp,-2.15,LT-.4),V(xp*.9,-5.1,LT+1.0),.15,steel,g);bx(1.5,.2,2.9,dark,.02*s,-5.17,LT+1.6,g);L.push(g)}
 bx(3.0,.35,.9,steel,0,top-1.75-.0,0);if(ab){tw.rotation.y=Math.PI/2;bx(5,.45,.7,steel,-3,.24,-1.2)}else LINK();
 start({primary:ab?'glutes':'adductors',secondary:[],cam:ab?[17,19,-25]:[8,14,33],rects:[...c.rects,...(ab?[[-5.6,-1.2,1.2,5.3],[-3,-1.2,5,.7]]:tw.rects)],update(r){const th=ab?lerp(3,38,r):lerp(42,6,r);tw.set(r);L.forEach((g,i)=>g.rotation.y=(i?-1:1)*th*D);
  pose({pelvis:H,pitch:-14,neck:8,head:5,clav:{e:-2},arm,leg:(h,s)=>{const q=rot(Yx,s*th),k=h.clone().add(V(0,0,LT).applyQuaternion(q)),A=h.clone().add(V(0,-4.36,LT+.94).applyQuaternion(q));return {A,pole:k.sub(mid(h,A)),foot:rot(Yx,s*(th+3))}}})}})}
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
 start({primary:'calves',secondary:[],cam:[33,4,-7],rects:[[2.95,3.2,.5,13.5],[-2.95,3.2,.5,13.5],[0,-.8,.6,5.5]],update(r){const a=lerp(-14,42,r);toes(-a*(a<0?1.12:.96));
  const off=V(0,.71,-ZB).applyQuaternion(rx(a)).applyQuaternion(base),oa=off.dot(d),on=off.dot(n)+b0,dx=x-.99,t=Math.sqrt(7.86**2-dx*dx-on*on)-oa;
  const P=s=>V(x*s,Hy,0).addScaledVector(d,t).addScaledVector(n,b0);
  pose({pelvis:V(0,Hy,0),pitch:REC,neck:16,head:8,clav:{e:-2},arm:(S,s)=>({G:V(2.75*s,2.55,-1.0),f:V(0,-1,.25),k:V(0,.25,1),pole:V(.8*s,-.2,-1)}),leg:(H,s)=>({A:P(s).add(off),foot:base.clone().multiply(rx(a)),pole:V(.1*s,1,-.7)})});
  ['L','R'].forEach((k,i)=>{const o=out[k];grips[i].set(o.G.clone().addScaledVector(o.k,-.75),o.G.clone().addScaledVector(o.k,.75))});
  sled.position.copy(V(0,Hy,0).addScaledVector(d,t+.03).addScaledVector(n,.3))}})}

// ---- free-weight seated and bent-over calf raises ----
const kSide=(m,s,r)=>{const k=m.kneeAt(r);return V(k.x*s,k.y,k.z)};
export function seatedBarCalf(){const top=4.8,m=calfSeat({top,yP:1.3,Pz:4.3}),bn=bench({y:top,z0:1.3,z1:-4.6}),R=step({y:1.3,z0:4.0,d:2.6,w:5.2}),bar=barbell({plates:[[1.75,.38]],half:8.6,grip:6.2});
 const sl=add(new THREE.CylinderGeometry(.42,.42,4.1,40),vinyl(),null,bar);sl.rotation.z=Math.PI/2;
 start({primary:'calves',secondary:[],cam:[26,5,-20],rects:[...bn.rects,...R],update(r){const k=m.kneeAt(r),t=V(0,k.y-m.H.y,k.z).normalize(),up=V(0,t.z,-t.y),b=V(0,k.y,k.z).addScaledVector(t,-.75).addScaledVector(up,1.02);bar.position.copy(b);
  pose({pelvis:m.H,pitch:6,neck:4,head:6,clav:{e:-2,p:3},arm:(S,s)=>({G:V(2.62*s,b.y,b.z),k:V(-s,0,0),pole:V(.7*s,-.5,-1)}),leg:m.leg(r)})}})}
export function seatedDbCalf(){const top=4.8,m=calfSeat({top,yP:1.3,Pz:4.3}),bn=bench({y:top,z0:1.3,z1:-4.6}),R=step({y:1.3,z0:4.0,d:2.6,w:5.2}),db=[dumbbell(),dumbbell()];
 start({primary:'calves',secondary:[],cam:[28,6,-18],rects:[...bn.rects,...R],update(r){const k=m.kneeAt(r),t=V(0,k.y-m.H.y,k.z).normalize(),up=V(0,t.z,-t.y),c=s=>V(1.2*s,k.y,k.z).addScaledVector(t,-.85).addScaledVector(up,.60+.75+.675);
  pose({pelvis:m.H,pitch:5,neck:4,head:6,clav:{e:-1,p:2},arm:(S,s)=>({G:c(s),f:V(-.25*s,-.25,1),k:up,pole:V(.9*s,-.7,-.6)}),leg:m.leg(r)});[1,-1].forEach((s,i)=>along(db[i],c(s),up))}})}
export function donkey(){const m=calfStand(1.4,1.1,-.35),R=step({y:1.4,z0:-.3,d:2.6,w:4.8}),SY=10.2,pt=7.2,ZS=5.0;
 pad(4.6,.7,4.2,0,pt-.35,ZS+1.9);bx(3.4,.3,3.4,steel,0,pt-.85,ZS+1.9);for(const s of [1,-1]){bx(.5,pt-1,.5,steel,1.4*s,(pt-1)/2,ZS+1.9);bx(.6,.45,4.2,steel,1.4*s,.24,ZS+1.9)}bx(2.8,.4,.5,steel,0,1.8,ZS+1.9);
 start({primary:'calves',secondary:[],cam:[29,6,-19],rects:[...R,[1.4,ZS+1.9,.6,4.2],[-1.4,ZS+1.9,.6,4.2]],update(r){const P=m(r),pitch=Math.acos(clamp((SY-P.pelvis.y)/5.37,-1,1))/D-1;
  pose({...P,pitch,neck:-12,head:-10,clav:{e:2},arm:(S,s)=>{const E=V(2.0*s,pt+.42,S.z+.15),f=V(-.42*s,-.03,1).normalize();return {G:E.addScaledVector(f,LF+.86).add(V(0,-.05,0)),f,k:V(-.35*s,1,0),pole:V(.1*s,-1,-.35),curl:.75}}})}})}
// ---- tibialis ----
const thighHands=(y,z,x=1.35)=>(S,s)=>({G:V(x*s,y,z),f:V(-.12*s,-.28,1),k:V(-1*s,0,.1),pole:V(1*s,-.5,-.6),curl:.22});
export function dbTib(){const top=4.5,H=V(0,top+.85,0),bn=bench({y:top,z0:1.3,z1:-4.6}),db=dumbbell({r:.66,w:.85}),x=.98,Pz=3.0;
 start({primary:'tibialis',secondary:[],cam:[21,7,27],rects:bn.rects,update(r){const a=lerp(0,27,r);toes(0);
  pose({pelvis:H,pitch:7,neck:8,head:10,clav:{e:-1},arm:thighHands(H.y+.93,2.35),leg:(h,s)=>({...heel(V(x*s,0,Pz),a,s*2),pole:V(.12*s,1,.8)})});
  const q=rx(-a);db.position.copy(V(0,0,Pz).add(V(0,.71-.02+.58,.55+1.36).applyQuaternion(q)));db.quaternion.copy(q).multiply(rx(30))}})}
export function machineTib(){const top=5.05,c=chair({top,zf:2.0,back:-12,zb:-3.0}),H=c.H,C=V(0,1.35,4.7),rr=.42,x=1.05,arm=handles(2.3,5.75,-.1,4.4);
 roller(3.6,rr,scene,C);for(const s of [1,-1]){bx(.4,C.y+.3,.8,steel,2.3*s,(C.y+.3)/2,C.z);disc(.45,.5,chrome,scene,V(2.6*s,C.y,C.z))}bx(5.2,.45,.8,steel,0,.24,C.z);bx(.7,.45,C.z,steel,0,.24,C.z/2);
 const g=group(C),py=rr+.71+.06+.40,pz=.1+1.2;roller(4.6,.4,g,V(0,py,pz));for(const s of [1,-1]){rod(V(2.6*s,0,0),V(2.6*s,py,pz),.2,steel,g);rod(V(2.6*s,py,pz),V(2.6*s,py+.7,pz+1.5),.2,steel,g);rod(V(2.6*s,py,pz),V(2.3*s,py,pz),.16,steel,g)}
 rod(V(-2.6,py+.7,pz+1.5),V(2.6,py+.7,pz+1.5),.2,steel,g);for(const s of [1,-1]){rod(V(2.6*s,py+.7,pz+1.5),V(3.9*s,py+.7,pz+1.5),.18,chrome,g);plates(V(2.75*s,py+.7,pz+1.5),g,s,1,1.35)}
 start({primary:'tibialis',secondary:[],cam:[15,9,31],rects:[...c.rects,[0,C.z,5.2,.8],[0,C.z/2,.7,C.z]],update(r){const a=lerp(-20,24,r);toes(0);g.rotation.x=-a*D;
  pose({pelvis:H,pitch:-12,neck:10,head:8,clav:{e:-2},arm,leg:(h,s)=>({A:C.clone().add(V(0,rr+.71,.1).applyQuaternion(rx(-a))).setX(x*s),foot:rx(-a).multiply(rot(Yx,s*2)),pole:V(.12*s,1,.8)})})}})}
export function wallTib(){const zw=-2.62,mat=new THREE.MeshStandardMaterial({color:'#6d6a62',roughness:.95}),w=add(box(7.4,17.2,.5,.06),mat,V(0,8.6,zw-.25));w.castShadow=false;
 const x=1.05,Pz=1.0,pz=zw+1.14;
 start({primary:'tibialis',secondary:[],cam:[25,6,27],rects:[[0,zw-.2,7.4,.6]],update(r){const a=lerp(0,29,r);toes(0);const A=heel(V(x,0,Pz),a).A,py=A.y+Math.sqrt(7.9**2-(A.z-pz)**2);
  pose({pelvis:V(0,py,pz),pitch:-1,neck:4,head:5,clav:{e:-2},arm:(S,s)=>({G:V(S.x+.62*s,S.y-5.85,S.z+.35),k:V(-.1*s,0,1),pole:V(.4*s,0,-1),curl:.35}),leg:(h,s)=>({...heel(V(x*s,0,Pz),a,s*4),pole:V(.12*s,0,1)})})}})}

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
 start({primary:'hamstrings',secondary:['glutes'],cam:[30,4,17],rects:[[0,-5,3.2,3.4],[-4.6,an.z,.8,5.6]],update(r){toes(0);const B0=bridge(lerp(1.95,3.55,r)),Az=lerp(B0.pelvis.z+7.72,B0.pelvis.z+3.3,r),Ay=an.y-Math.sqrt(LR*LR-(Az-an.z)**2);
  pose({...B0,leg:(H,s)=>{const A=V(.95*s,Ay,Az),K=kneeIK(H,A,PUP.clone().setX(.1*s)),t=shinQ(K,A),q=rx(t+6),f=F[s>0?0:1],u=V(0,1,0),dn=an.clone().sub(A).normalize(),J=A.clone().addScaledVector(dn,2.3);
   const w=x=>V(x,-.12,-.74).applyQuaternion(q).add(A);f.c.position.copy(w(0));f.c.quaternion.copy(q).multiply(rx(90));f.c.quaternion.copy(q).multiply(rx(80));
   f.a.set(w(.62),J.clone().add(V(.42,0,0)));f.b.set(w(-.62),J.clone().add(V(-.42,0,0)));f.bar.set(J.clone().add(V(-.55,0,0)),J.clone().add(V(.55,0,0)));f.m.set(J,an);
   return {A,pole:PUP.clone().setX(.1*s),foot:q}}})}})}
export function sliderCurl(){const mt=new THREE.MeshStandardMaterial({color:'#57534b',roughness:.6}),sd=[1,-1].map(()=>{const g=group();add(new THREE.CylinderGeometry(.95,1.0,.12,48),mt,V(0,.06,0),g);add(new THREE.CylinderGeometry(.75,.75,.13,48),dark,V(0,.065,0),g);return g});
 start({primary:'hamstrings',secondary:['glutes'],first:'lower',cam:[30,7,17],rects:[[0,-5,3.2,3.4]],update(r){toes(0);const B0=bridge(lerp(2.75,1.72,r)),Az=B0.pelvis.z+lerp(3.35,7.72,r);
  pose({...B0,leg:(H,s)=>{let A=V(1.0*s,1,Az),q,lo;for(let i=0;i<4;i++){const K=kneeIK(H,A,PUP.clone().setX(.1*s));q=rx(shinQ(K,A)+lerp(2,8,r));lo=SHOE.map(([z,y])=>V(0,y,z).applyQuaternion(q)).sort((a,b)=>a.y-b.y)[0];A.y=.13-lo.y}
   sd[s>0?0:1].position.set(A.x,0,A.z+lo.z+.1);return {A,pole:PUP.clone().setX(.1*s),foot:q}}})}})}
export function lyingDbCurl(){const db=dumbbell(),H=V(0,1.02,0),x=.74;
 start({primary:'hamstrings',secondary:[],cam:[27,13,-19],rects:[[0,1.2,2.8,8.6]],update(r){toes(0);const ph=lerp(24,103,r),q=rx(90+ph),Ky=.66,A=V(0,Ky,-Math.sqrt(LT*LT-.06-.13)).add(V(0,-LS,0).applyQuaternion(q));
  pose({pelvis:H,pitch:87.5,neck:-30,head:-18,clav:{e:6},arm:(S,s)=>({G:V(.95*s,s>0?.62:.36,S.z+2.25),f:V(-1*s,0,.12),k:V(0,0,-1),pole:V(1*s,-.12,.55),curl:.12}),
   leg:(h,s)=>({A:A.clone().setX(x*s),pole:knee(V(0,-1,0),V(0,0,1).applyQuaternion(q)),foot:q})});
  db.position.copy(A).add(V(0,-.035,1.0).applyQuaternion(q));db.quaternion.copy(q).multiply(rot(Zx,90))}})}
// ---- adduction without a machine ----
export function copenhagen(){const py=5.12,top=4.6,bxx=7.9;pad(2.7,.55,6.6,bxx,top-.275,0);for(const z of [2.7,-2.7]){bx(.5,top-.7,.5,steel,bxx,(top-.7)/2+.1,z);bx(3.2,.42,.6,steel,bxx,.23,z);bx(2.2,.18,.6,steel,bxx,top-.62,z)}
 start({primary:'adductors',secondary:['abs'],cam:[-8,10,33],rects:[[-5.4,1.6,.9,3.6],[bxx,2.7,3.2,.6],[bxx,-2.7,3.2,.6]],update(r){toes(0);const roll=89;
  pose({pelvis:V(0,py,0),roll,neck:0,head:2,clav:{L:{e:0},R:{e:3}},arm:(S,s)=>s<0?{G:V(S.x+.05,.42,S.z+LF+.95),f:V(0,-.02,1),k:V(0,1,0),pole:V(0,-1,-.15),curl:.8}:{G:V(S.x+5.7,py+2.28,S.z+.15),f:V(1,-.06,0),k:V(0,0,1),pole:V(0,.5,-1),curl:.12},
   leg:(h,s)=>{const y=s>0?top+.5:lerp(.95,3.2,r),L=7.9,dy=h.y-y,A=V(h.x+Math.sqrt(L*L-dy*dy),y,h.z+.05),th=Math.atan2(A.x-h.x,dy)/D;return {A,pole:V(0,.05,1),foot:rot(Zx,s>0?88:th).multiply(rx(10))}}})}})}
export function bandAdduction(){const bm=new THREE.MeshStandardMaterial({color:'#6b675f',roughness:.8}),an=V(8.6,1.5,.5);bx(.7,6.4,.7,steel,9.1,3.2,.5);bx(3,.45,.8,steel,9.1,.24,.5);bx(.8,.45,3.6,steel,9.1,.24,.5);const ring=add(new THREE.TorusGeometry(.24,.07,12,28),chrome,an);
 const b=[link(.085,bm),link(.085,bm)],lp=add(new THREE.CylinderGeometry(.47,.46,.36,32,1,true),bm);bm.side=THREE.DoubleSide;
 start({primary:'adductors',secondary:[],cam:[5,5,36],rects:[[9.1,.5,3,.8],[9.1,.5,.8,3.6]],update(r){toes(0);const th=lerp(29,-6,r)*D,ph=lerp(3,11,r)*D,px=-.75;let A,K;
  pose({pelvis:V(px,8.56,0),neck:2,head:3,clav:{e:-2},arm:(S,s)=>({G:V(px+1.95*s,10.35,.35),f:V(-.25*s,-.3,1),k:V(0,1,.2),pole:V(1*s,-.1,-.6),curl:.3}),
   leg:(H,s)=>{if(s<0)return {A:V(-1.68,.71,0),pole:V(-.1,0,1)};A=H.clone().add(V(Math.sin(th),-Math.cos(th)*Math.cos(ph),Math.cos(th)*Math.sin(ph)).multiplyScalar(7.86));return {A,pole:V(.1,0,1),foot:rot(Zx,th/D*.85).multiply(rx(-ph/D+4))}}});
  const L=out.legL,u=L.K.clone().sub(L.A).normalize(),c=L.A.clone().addScaledVector(u,.75).add(V(.08,0,0));lp.position.copy(c);lp.quaternion.setFromUnitVectors(V(0,1,0),u);
  const o=an.clone().sub(c).normalize();b[0].set(c.clone().add(V(o.x*.25,0,.4)),an);b[1].set(c.clone().add(V(o.x*.25,0,-.4)),an)}})}
