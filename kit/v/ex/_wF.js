// group wF: front raises, shoulder presses, handstands, jerks, overhead carries
import {start as start0,V,Q,D,lerp,rot,ss,clamp,box,add,rod,steel,chrome,dark,plate,vinyl,out,DIM,THREE,scene,link,tower,pulley,barbell,dumbbell,along,B,bi} from '../kit.js';
import {pose,dir,fk,stand,hang,holdBar,vSwing,redSide} from './_e_arms.js';
import {reachY,pairDB,bandLink,bandGrip,bandMat,palm,toes} from './_a_press.js';
import {toe,keys,liveFeet,footShadows,midFault,startFault} from './_c_squat_hinge.js';
import * as VA from './_va.js';
export * from '../kit.js';
export {pose,dir,fk,stand,hang,holdBar,vSwing,redSide,reachY,pairDB,bandLink,bandGrip,bandMat,palm,toes,toe,keys,liveFeet,footShadows,midFault,startFault,VA};
export const X=V(1,0,0),Y=V(0,1,0),FD=['front_delts'],TS=['triceps','side_delts'];
export const start=o=>start0({follow:0,primary:'front_delts',secondary:[],first:'lift',...o});
// ---- standing raises. kind 'lean': leans back at the top; 'swing': dips and throws the hips (fault mode redo)
export function raiseBody(r,M,{arm,kind='lean',x=1.35,z=0,e=5,p=6,neck=0,thumb,hf=1}={}){const b=kind==='lean'?M.bad:0,j=1-M.set;
 let P={pelvis:V(0,8.55-.12*b,z+hf*b),pitch:lerp(1,-1,r)-(16-3*hf)*b,spine:15*j-18*b,neck:neck+9*j+10*b,thumb,clav:{e:lerp(-1,e,r),p:lerp(2,p,r)},leg:stand(x,z),arm};if(kind==='swing')P=vSwing(P,r,M,1.15)[0];pose(P)}
// straight arm in front of the body, a0 -> a1 degrees from hanging. set j moves it from the side of the thigh
export const frontArm=(r,j=0,{a0=6,b0=23,a1=86,b1=95,g=180,x0=.02,x1=.02,f0=-.1,f1=0,gx=null}={})=>(S,s)=>fk(S,s,{u:dir(s,lerp(lerp(a0,a1,r),0,j),lerp(lerp(x0,x1,r),.17,j)),fa:dir(s,lerp(lerp(b0,b1,r),10,j)+13*Math.sin(Math.PI*j),lerp(lerp(f0,f1,r),.12,j)),g:lerp(g,92,j),gx:gx==null?null:lerp(gx,2.9,j)});
// band under both feet, an end held in each hand. off: which way the end leaves the fist (along the thumb)
export function footBand(fx,{z=.55,w=.42}={}){const bx=fx+.66,b=[bandLink(w,.09),bandLink(w,.09)],g=[bandGrip(),bandGrip()],u=bandLink(w,.09);u.set(V(-bx,.05,z),V(bx,.05,z),Y);
 return ()=>[1,-1].forEach((s,i)=>{const o=out[s>0?'L':'R'];along(g[i],o.G,o.k);b[i].set(V(bx*s,.05,z),o.G,V(0,0,1))})}
// low pulley behind the lifter at x, height y; returns the cable end and the stack
export function lowPulley({x=0,z=-4.1,y=1.1,tz=z-1.5,travel=5.2,h=15}={}){const tw=tower({x,z:tz,h,travel});pulley(V(x,y,z));for(const q of [.24,-.24])add(box(.12,.8,1.7),steel,V(x+q,y,z-.75));
 return {P:V(x,y+.4,z+.1),set:r=>tw.set(r),rects:[...tw.rects,[x,z,.8,1.2]]}}
// a round weight plate held by its edge
export function bigPlate(R=1.9){const g=new THREE.Group();scene.add(g);const pr=[[.27,-.2],[.62,-.2],[.66,-.13],[R-.34,-.13],[R-.28,-.2],[R-.04,-.2],[R,-.16],[R,.16],[R-.04,.2],[R-.28,.2],[R-.34,.13],[.66,.13],[.62,.2],[.27,.2],[.27,-.2]].map(p=>new THREE.Vector2(...p));
 const o=add(new THREE.LatheGeometry(pr,72),plate,null,g);o.rotation.x=Math.PI/2;o.material=plate.clone();o.material.side=THREE.DoubleSide;return g}
// ---- presses. dumbbells from beside the shoulders to lockout. h0: hand height above the shoulder at the start
export const dbPress=(r,{gx0=3.75,gx1=2.75,h0=1.15,z0=.6,z1=.05,zs=0,ext=.975}={})=>(S,s)=>({G:V(s*lerp(gx0,gx1,r),lerp(S.y+h0,S.y+reachY(gx1-2.17,z1+zs-S.z,ext),r),lerp(z0,z1,r)+zs),k:V(-s,0,.12),pole:V(s,lerp(-1,-.4,r),.4)});
// bar from the front of the shoulders to overhead: G for a trunk near z 0. y0 start height
export const barPath=(r,y0,yS,{z0=1.5,z1=.15,gx=2.75,ext=.975}={})=>V(0,lerp(y0,yS+reachY(gx-2.17,z1,ext),r),lerp(z0,z1,ss(.42,1,r)));
export const barArm=(G,r,gx=2.75,j=0)=>(S,s)=>({G:V(gx*s,G.y,G.z),k:V(-s,0,0),pole:V(s*lerp(.55,1,r),lerp(-1,-.35,r)-.5*j,lerp(.55,.35,r)-.3*j)});
// head moves back out of the way of a bar passing the face
export const headBack=r=>ss(0,.22,r)*(1-ss(.5,.85,r));
// sitting on the floor, legs straight out in front
export const floorLegs=(x=1.75,z=7.88)=>(H,s)=>({A:V(x*s,.62,z),pole:V(.12*s,1,.1),foot:rot(Y,8*s).multiply(rot(X,-82))});
export const floorSitRects=[[0,0,3.2,2.6],[1.4,4.3,1.3,6.6],[-1.4,4.3,1.3,6.6]];
// kneeling on both knees, toes tucked. hip height 3.86 above bent toes
export const kneelLegs=(x=1.25,dz=0)=>{const q=toe(V(x,.71,0),1,74,3),zr=-4.3-q.A.z+dz;return (H,s)=>({...toe(V(x*s,.71,zr),s,74,3*s),pole:V(.06*s,-.4,1)})};
// plates on a horn along x
export function plates(parent,x,y,z,s,list=[[1.75,.4],[1.75,.4]]){let q=x;rod(V(s*(x-.3),y,z),V(s*(x+list.reduce((a,p)=>a+p[1]+.04,0)+.35),y,z),.2,chrome,parent);for(const [R,w] of list){for(const [r,e,m] of [[R,w,plate],[R*.86,w+.05,dark],[R*.34,w+.09,plate]]){const o=add(new THREE.CylinderGeometry(r,r,e,56),m,V(s*(q+w/2),y,z),parent);o.rotation.z=Math.PI/2}q+=w+.04}}
// ---- seated shoulder press machine with an own lever per side. piv [y,z], h0 [y,z] of the handle at the start, ang degrees of travel, ny tilt of the axis (levers converge), load: plates instead of a stack
export function dualPress({seat=4.5,rec=6,piv=[14.6,-7],h0=[11.45,.55],ang=-46,ny=0,gx=3.3,hx=4.2,load=false,tz=-9.2,neutral=false}={}){const [PY,PZ]=piv,rects=[],a=-rec*D;
 add(box(3.0,.6,3.1,.26),vinyl(),V(0,seat-.3,.35));const u=V(0,Math.cos(a),Math.sin(a)),n=V(0,-Math.sin(a),Math.cos(a)),B0=V(0,seat+.1,-.85).addScaledVector(n,-.3),bk=add(box(2.9,7.4,.6,.26),vinyl(),B0.clone().addScaledVector(u,3.7));bk.rotation.x=a;
 add(box(.8,seat-.9,.8),steel,V(0,(seat-.9)/2+.3,.25));const zb=load?PZ:tz;add(box(.9,.5,2.6-zb),steel,V(0,.3,(zb+2.2)/2));add(box(3.8,.5,.8),steel,V(0,.3,1.9));{const q=B0.clone().addScaledVector(u,4.6).addScaledVector(n,-.55);rod(V(0,.4,q.z-.35),q,.27,steel)}
 rects.push([0,1.9,3.8,.8],[0,(zb+2.2)/2,.9,2.6-zb]);
 for(const s of [1,-1]){add(box(.55,PY+.5,.8),steel,V(2.3*s,(PY+.5)/2,PZ));add(box(.7,.42,3.2),steel,V(2.3*s,.24,PZ));rects.push([2.3*s,PZ,.7,3.2])}
 add(box(5.1,.5,.6),steel,V(0,.8,PZ));add(box(5.1,.5,.6),steel,V(0,9.2,PZ));add(box(5.1,.5,.6),steel,V(0,PY+.35,PZ-.1));
 let tw=null;if(!load){tw=tower({z:tz,h:14.5,w:3.6,travel:4});rects.push(...tw.rects)}
 const L=[1,-1].map(s=>{const g=new THREE.Group(),ax=V(1,ny*s,0).normalize();g.position.set(2.95*s,PY,PZ);scene.add(g);const e=V((hx-2.95)*s,h0[0]-PY,h0[1]-PZ),c=V((gx-2.95)*s,e.y,e.z);
  const hub=add(new THREE.CylinderGeometry(.55,.55,.7,36),dark,null,g);hub.quaternion.setFromUnitVectors(Y,ax);const el=V((hx-2.95)*s,(h0[0]-PY)*.12,(h0[1]-PZ)*.12);
  rod(V(0,0,0),el,.26,steel,g);add(new THREE.SphereGeometry(.26,20,14),steel,el,g);rod(el,e,.24,steel,g);add(new THREE.SphereGeometry(.25,20,14),steel,e,g);
  if(neutral){rod(e,c.clone().add(V(0,0,-.75)),.13,chrome,g);rod(c.clone().add(V(0,0,-.7)),c.clone().add(V(0,0,.65)),.19,dark,g)}else{rod(e,c.clone().add(V(.75*s,0,0)),.13,chrome,g);rod(c.clone().add(V(.72*s,0,0)),c.clone().add(V(-.65*s,0,0)),.19,dark,g)}
  if(load)plates(g,hx-2.95+.55,e.y*.52,e.z*.52,s);
  else{const cw=add(new THREE.CylinderGeometry(.75,.75,.26,40),dark,V(-.35*s,0,0),g);cw.quaternion.setFromUnitVectors(Y,ax);pulley(V(1.3*s,PY+1.1,tz),V(1,0,0),.4);rod(V(2.6*s,PY+.72,PZ),V(1.3*s,PY+1.48,tz),.05,dark);rod(V(1.3*s,PY+1.1,tz-.4),V(.2*s,14.4,tz-.1),.05,dark)}
  return {g,ax,c}});
 if(!load){add(box(3.4,.4,PZ-tz+.8),steel,V(0,PY+.5,(PZ+tz)/2));rod(V(0,14.4,tz),V(0,PY+1.0,tz),.3,steel)}
 // r per side; returns grip point and handle direction of a side
 return {rects,B0,u,n,set:(rl,rr)=>{[rl,rr].forEach((r,i)=>L[i].g.quaternion.setFromAxisAngle(L[i].ax,ang*D*r));tw&&tw.set(Math.max(rl,rr))},
  handle:(r,s)=>{const l=L[s>0?0:1],q=Q().setFromAxisAngle(l.ax,ang*D*r);return {G:l.c.clone().applyQuaternion(q).add(l.g.position),k:(neutral?V(0,0,1):V(-s,0,0)).applyQuaternion(q)}}}}
export const machineLegs=(H,s)=>({A:V(2.0*s,.71,3.5),pole:V(.3*s,1,.8)});
// ---- standing press body. bad = hips forward, lower back arched. sl: slouch in the setup
export function pressBody(r,M,{arm,leg,x=1.45,h=0,neck=0,sq=0,y=8.55,sl=1,e1=17,thumb}={}){const b=M.bad,j=1-M.set;
 pose({pelvis:V(0,y-.1*b-sq*j,1.0*b-.7*sq*j),pitch:1-2*h-14*b+3*sq*j,spine:14*j*sl-18*b,neck:neck-11*h+8*j*sl+10*b,head:-8*h,thumb,clav:{e:lerp(1,e1,r)},arm,leg:leg||stand(x)})}
// two bones between two fixed points: hip above the line from the ankle a to the shoulder S. returns {H,pitch} (yz plane)
export function pikeHip(a,S,L1=DIM.LT+DIM.LS-.06,L2=5.4){const dy=S.y-a.y,dz=S.z-a.z,d=Math.min(Math.hypot(dy,dz),L1+L2-.02),t=Math.atan2(dy,dz),c=Math.acos(clamp((L1*L1+d*d-L2*L2)/(2*L1*d),-1,1)),H=V(0,a.y+L1*Math.sin(t+c),a.z+L1*Math.cos(t+c));
 return {H,pitch:Math.atan2(S.z-H.z,S.y-H.y)/D}}

// start() with floor shadows that follow the feet (kick-ups, planche)
export const startLive=o=>start({...o,update:(r,m)=>{o.update(r,m);liveFeet(o.rects)}});
