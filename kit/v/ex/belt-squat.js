import {tower,pulley} from '../kit.js';
import {start,V,lerp,ss,sq,rot,X,Y,group,add,box,bx,rod,cyl,link,steel,chrome,dark,plate,THREE,D} from './_wC.js';
// platform in two halves with a gap; the belt cable goes down through the gap, round a pulley and along the base to the stack in front
const Y0=2.2,HY=11.55,HZ=2.75;for(const s of [1,-1]){bx(2.6,.3,5.4,dark,2.0*s,Y0-.15,.55);bx(2.4,.35,5.0,steel,2.0*s,Y0-.45,.55);for(const z of [-1.7,2.8])bx(.5,Y0-.6,.5,steel,2.9*s,(Y0-.6)/2,z);bx(.6,.45,11.0,steel,2.9*s,.24,2.9);bx(.5,HY-.6,.5,steel,2.2*s,(HY-.6)/2,5.0);rod(V(2.2*s,HY-.9,5.0),V(2.2*s,HY,4.2),.17,steel);rod(V(2.2*s,HY,4.25),V(2.2*s,HY,HZ),.16,steel);rod(V(1.35*s,HY,HZ),V(3.05*s,HY,HZ),.18,dark);bx(1.0,.45,.5,steel,2.5*s,.7,5.0)}
bx(4.9,.45,.5,steel,0,8.6,5.0);bx(6.4,.45,.6,steel,0,.24,8.2);bx(6.4,.45,.6,steel,0,.24,-2.5);
const tw=tower({z:8.0,h:11.5,w:3.7,travel:4.7,n:12}),PZ=.85;pulley(V(0,1.0,PZ+.42));bx(.3,1.0,.5,steel,.35,.6,PZ+.42);bx(.3,1.0,.5,steel,-.35,.6,PZ+.42);bx(6.2,.35,.5,steel,0,.24,PZ+.42);rod(V(0,.6,PZ+.42),V(0,.6,7.6),.07,dark);
const cable=link(.075,dark),belt=group(),tor=new THREE.CylinderGeometry(1,1,1,64,1,true),bm=new THREE.MeshStandardMaterial({color:'#4a453d',roughness:.8,side:THREE.DoubleSide});
const ring=add(tor,bm,V(0,1.0,-.02),belt);ring.scale.set(1.84,.8,1.36);ring.rotation.x=.16;const st=[1,-1].map(()=>link(.12,bm)),hk=add(new THREE.TorusGeometry(.2,.07,12,28),chrome);let J0=null;
start({primary:'quads',secondary:['glutes'],first:'lower',cam:[30,6,17],cam2:[-29,7,15],setup:{cam:[30,6,17]},fault:{red:['lower_back','shoulders'],cam:[34,4,2]},rects:[[2.9,2.9,.6,11],[-2.9,2.9,.6,11],[0,8.2,6.4,.6],[0,-2.5,6.4,.6]],update(r,m){const b=m.bad,q=1-m.set;
 const {H,p}=sq(r,{...m,set:1},{y0:Y0,x:1.8,yaw:10,kp:.34,sh:[1,30],th:[4,95],p:[2,18],dsh:-10*b,dth:-6*b,dz:-.45*b*r*r,dp:-17*b-10*b*r*r+12*q,dy:-.6*q,spine:10*q,nk:14*b,clav:{p:12*b},arm:(S,s)=>({G:V(2.2*s,HY,HZ),k:V(-s,0,0),pole:V(.6*s,-1,-.3)})});
 belt.position.copy(H);belt.quaternion.copy(rot(X,p));const f=(x,y,z)=>V(x,y,z).applyQuaternion(belt.quaternion).add(H),J=V(0,H.y-1.55,lerp(H.z+.7,PZ+.05,.75));
 st.forEach((l,i)=>l.set(f(i?-.42:.42,.6,1.32),J));hk.position.copy(J).add(V(0,-.12,0));J0??=J.y;tw.set(Math.max(0,1-(J0-J.y)/4.7));cable.set(J.clone().add(V(0,-.3,0)),V(0,1.05,PZ))}});
