// family helpers for the h_pull group (round two): pulldowns, rows, rear delts
import {start,pose,V,Q,D,lerp,ss,rot,barbell,dumbbell,tower,pulley,link,box,add,rod,steel,chrome,dark,plate,vinyl,out,THREE,scene,along,DIM,tube,disc,stackPlates,dhandle,trunk,front} from './_b_pull.js';
export * from './_b_pull.js';
export const X=V(1,0,0),Y=V(0,1,0),Zv=V(0,0,1);
export const BM=new THREE.MeshStandardMaterial({color:'#6b675f',roughness:.85});
// lat pulldown station. returns {tw,rects,TOP,eye}: eye = where the cable leaves the top pulley
export function station(TOP=18.6){const ZT=5.6,tw=tower({z:ZT,h:TOP,travel:5.0});
 add(box(.7,.6,ZT-.6),steel,V(0,TOP,(ZT+1.0)/2-.2));pulley(V(0,TOP-.55,1.15));pulley(V(0,TOP-.55,ZT));
 add(box(.9,.5,ZT+1.6),steel,V(0,.3,ZT/2-.6));add(box(3.6,.5,.8),steel,V(0,.3,-1.1));add(box(2.9,.6,2.9,.26),vinyl(),V(0,4.42,-.1));add(box(.8,4.0,.8),steel,V(0,2.2,.1));
 thighPads();return {tw,TOP,eye:V(0,TOP-.95,1.15),rects:[...tw.rects,[0,-1.1,3.6,.8],[0,2.2,.9,7]]}}
export function thighPads(z=3.95){add(box(.6,6.6,.6),steel,V(0,3.5,z));rod(V(-2.6,7.0,2.35),V(2.6,7.0,2.35),.13,chrome);add(box(.4,.5,z-2.25),steel,V(0,6.9,(z+2.45)/2));for(const s of [1,-1])rod(V(.35*s,7.0,2.35),V(2.5*s,7.0,2.35),.46,vinyl())}
export const pdLeg=(H,s)=>({A:V(1.75*s,.71,2.9),pole:V(.15*s,1,.9)});
// flat hand resting on a surface point p (f = finger direction)
export const rest=(p,s,f=V(0,0,1),pole=V(.6*s,-.2,-1))=>({G:p,f,k:V(-s,0,0),curl:.1,pole});
// standing hinge, feet at z 0. returns hip centre
export const hipAt=(a,sh)=>{a*=D;sh*=D;return V(0,.71+DIM.LS*Math.cos(sh)+DIM.LT*Math.cos(a)-.05,DIM.LS*Math.sin(sh)-DIM.LT*Math.sin(a))};
export const stand=(x=1.4,yaw=6)=>(H,s)=>({A:V(x*s,.71,0),pole:V(.12*s,0,1),foot:rot(Y,yaw*s)});
// great-circle blend of two unit directions
export const arc=(A,B,t)=>{const w=A.angleTo(B);return A.clone().multiplyScalar(Math.sin((1-t)*w)/Math.sin(w)).addScaledVector(B,Math.sin(t*w)/Math.sin(w))};
// thumb direction for a hand with fingers f and palm facing p
export const thumbOf=(f,p,s)=>p.clone().cross(f).multiplyScalar(s).normalize();
// low cable row station with foot plates. returns {tw,P (cable exit),leg,rects}
export function rowStation(){const ZT=11.6,tw=tower({z:ZT,h:14.5,travel:4.2}),PY=5.5,PZ=10.2;
 add(box(2.9,.6,6.2,.26),vinyl(),V(0,3.1,-.1));add(box(.8,.5,11.6),steel,V(0,2.45,4.6));add(box(.7,2.3,.7),steel,V(0,1.3,-1.6));add(box(3.6,.45,.8),steel,V(0,.25,-1.6));add(box(.7,.45,ZT+1),steel,V(0,.25,4.9));add(box(.7,2.3,.7),steel,V(0,1.3,6.6));
 pulley(V(0,PY,PZ));for(const s of [1,-1])add(box(.12,1.1,1.5),steel,V(.3*s,PY,PZ+.5));add(box(.5,PY-2,.5),steel,V(0,PY/2+1,PZ+.75));
 const FD=-62,foot=rot(X,FD),fn=V(0,-1,0).applyQuaternion(foot),A0=s=>V(1.55*s,3.75,7.1);
 for(const s of [1,-1]){const o=add(box(1.9,3.6,.25,.08),steel,A0(s).add(V(0,.75,.4)).addScaledVector(fn,.5));o.quaternion.copy(rot(X,FD+90));rod(V(1.55*s,3.4,7.9),V(.2*s,2.5,8.3),.2,steel)}
 return {tw,P:V(0,PY+.4,PZ),leg:(H,s)=>({A:A0(s),pole:V(.1*s,1,.2),foot}),rects:[[0,ZT,5.3,1.2],[0,-1.6,3.6,.8],[0,4.9,.7,12]]}}
// post with an overhead arm for bands. anchor point = V(0,y,z)
export function bandPost({y=18.6,z=2.5,zp=6.5}={}){add(box(.75,y+.9,.75),steel,V(0,(y+.9)/2,zp));add(box(5,.5,.9),steel,V(0,.26,zp));add(box(.8,.5,4.6),steel,V(0,.26,zp));add(box(.6,.6,zp-z+.7),steel,V(0,y+.75,(zp+z)/2-.1));
 rod(V(0,y+.6,zp-2),V(0,y-1.6,zp-.2),.17,steel);const r=add(new THREE.TorusGeometry(.3,.08,12,32),chrome,V(0,y+.2,z));r.rotation.y=Math.PI/2;return {P:V(0,y,z),rects:[[0,zp,5,.9],[0,zp,.8,4.6]]}}
// band end held in a fist: strand from the anchor plus the piece through the hand
export function bandHand(r=.12){const a=link(r,BM),b=link(r*1.15,BM);return {set(o,P,up=.55){const e=o.G.clone().addScaledVector(o.k,up),t=o.G.clone().addScaledVector(o.k,-.5);a.set(P,e);b.set(e,t)}}}

// ---- video helpers ----
// hinge between the row position, standing tall (q) and standing up during the pull (b)
export const hinge=(a,sh,p,b,q,{f=[14,4,26],t=[3,1,2]}={})=>{const M=[a,sh,p].map((v,i)=>lerp(lerp(v,f[i],b),t[i],q));return {H:hipAt(M[0],M[1]),p:M[2]}};
