import {start,pose,V,D,lerp,ss,clamp,rot,box,add,rod,steel,dark,chrome,plate,vinyl,DIM,THREE,scene,out} from '../kit.js';
// lever arms turn level with the shoulder joints; pads lie on the outside of the upper arms
const LO=9,HI=88,legs=(h,s)=>({A:V(1.95*s,.71,3.35),pole:V(.1*s,1,.9),foot:rot(V(0,1,0),6*s)}),PIV=V();
const body=(r,m)=>{const b=m.bad,q=1-m.set,q1=1-ss(0,.6,m.set),hu=ss(.3,.98,m.set),th=lerp(LO,HI,r)-9*b*r;
 pose({pelvis:V(0,5.62,.26),pitch:15*q1,spine:14*q1-4*b,neck:-1+9*q1,head:1+5*q1+5*b,clav:{e:lerp(-1,3.5,r)+18*b,p:0},leg:legs,
  arm:(S,s)=>{if(!PIV.y)PIV.set(Math.abs(S.x),S.y,S.z);const c=Math.sqrt(1-.16*.16),u=V(s*Math.sin(th*D)*c,-Math.cos(th*D)*c,.16),E=V(PIV.x*s,PIV.y,PIV.z).addScaledVector(u,DIM.LUP),f=V(0,0,1).addScaledVector(u,.06).normalize(),k=u.clone().negate();k.addScaledVector(f,-f.dot(k)).normalize();
   const pm=f.clone().cross(k).multiplyScalar(s),G=E.clone().addScaledVector(f,DIM.LF+DIM.GR).addScaledVector(pm,DIM.GP),pole=E.clone().sub(S);if(q<=0)return {G,f,k,pole};
   const G0=V(1.25*s,6.95,2.3),w=hu;return {G:G0.lerp(G,w).add(V(-.35*s*Math.sin(Math.PI*w),.5*Math.sin(Math.PI*w),-.2*Math.sin(Math.PI*w))),f:V(-.1*s,-.3,1).normalize().lerp(f,w).normalize(),k:V(-.9*s,.3,0).normalize().lerp(k,w).normalize(),pole:V(-.15*s,-1,-.7).lerp(pole.normalize(),w),curl:w<1?lerp(.25,1,ss(.85,1,w)):1}}});return th};
body(.5,{set:1,bad:0});
const SEAT=4.75,BZ=-2.35; // frame plane behind the back pad
add(box(1.0,.5,9.2),steel,V(0,.3,-1.3));add(box(6.2,.5,.9),steel,V(0,.3,BZ-2.2));add(box(3.4,.5,.8),steel,V(0,.3,2.7));
add(box(.9,PIV.y+.2,.7),steel,V(0,(PIV.y+.5)/2,BZ-.25));                         // spine post
add(box(PIV.x*2+1.0,.75,.6),steel,V(0,PIV.y,BZ-.3));                               // cross beam with the two pivots
const seat=new THREE.Group();scene.add(seat);
add(box(3.7,.62,3.5,.26),vinyl(),V(0,SEAT-.31,.45),seat);add(box(1.5,.2,2.4),dark,V(0,SEAT-.72,.3),seat);rod(V(0,SEAT-.8,.2),V(0,SEAT-3.0,.2),.24,chrome,seat);
rod(V(0,.4,.2),V(0,2.75,.2),.4,steel);rod(V(.4,2.4,.2),V(.95,2.4,.2),.11,chrome);add(new THREE.SphereGeometry(.2,24,16),chrome,V(1.05,2.4,.2));
const back=add(box(2.7,5.0,.55,.24),vinyl(),V(0,PIV.y-2.35,-1.2));add(box(.8,.8,.8),dark,V(0,PIV.y-2.6,-1.75));
// tower
const TZ=BZ-2.4;for(const x of [-1.75,1.75])add(box(.35,14.2,.7),steel,V(x,7.3,TZ));add(box(3.85,.4,.8),steel,V(0,14.3,TZ));
for(const x of [-.75,.75])rod(V(x,.5,TZ),V(x,14.1,TZ),.09,chrome);
const N=13,SEL=5,ph=.42,stack=[];for(let i=0;i<N;i++){stack.push(add(box(2.9,ph-.05,1.0,.05),plate,V(0,.95+ph*(i+.5),TZ)))}
const cable=add(new THREE.CylinderGeometry(.05,.05,1,10),dark,V(0,10,TZ));
// levers
const PADR=.40,OFF=.91,RPAD=2.0;
const lev=[1,-1].map(s=>{const g=new THREE.Group();g.position.set(PIV.x*s,PIV.y,0);scene.add(g);
 const hub=add(new THREE.CylinderGeometry(.52,.52,.62,48),dark,V(0,0,BZ+.25),g);hub.rotation.x=Math.PI/2;const cap=add(new THREE.CylinderGeometry(.27,.27,.7,40),chrome,V(0,0,BZ+.28),g);cap.rotation.x=Math.PI/2;
 // built for theta = 0: u = (0,-1), outward n = (s,0)
 const X=s*OFF,Y=-RPAD,z0=BZ+.25,gz=PIV.z+.16*DIM.LUP+3.55;
 rod(V(0,0,z0),V(X,-.95,z0),.23,steel,g);add(new THREE.SphereGeometry(.23,20,14),steel,V(X,-.95,z0),g);rod(V(X,-.95,z0),V(X,Y,z0),.23,steel,g);add(new THREE.SphereGeometry(.23,20,14),steel,V(X,Y,z0),g);
 rod(V(X,Y,z0),V(X,Y,gz),.13,chrome,g);
 const pad=rod(V(X,Y,-.75),V(X,Y,1.55),PADR,vinyl(),g);for(const z of [-.75,1.55]){const e=add(new THREE.CylinderGeometry(PADR*.98,PADR*.8,.1,32),dark,V(X,Y,z+(z<0?-.04:.04)),g);e.rotation.x=z<0?-Math.PI/2:Math.PI/2}
 const gx=-s*.30,gy=-DIM.LUP+.02;add(new THREE.SphereGeometry(.13,20,14),chrome,V(X,Y,gz),g);rod(V(X,Y,gz),V(X,gy-.85,gz),.13,chrome,g);add(new THREE.SphereGeometry(.13,20,14),chrome,V(X,gy-.85,gz),g);
 rod(V(X,gy-.85,gz),V(gx,gy-.85,gz),.13,chrome,g);add(new THREE.SphereGeometry(.13,20,14),chrome,V(gx,gy-.85,gz),g);rod(V(gx,gy-.85,gz),V(gx,gy+.72,gz),.17,vinyl(),g);
 return {g,s,pad}});


start({primary:'side_delts',secondary:[],cam:[14.5,4.3,37.5],cam2:[-19,3.6,34],setup:{cam:[27,4.2,24]},fault:{red:['traps','neck'],cam:[-7,8.5,34]},
 rects:[[0,-1.3,1.0,9.2],[0,-4.55,6.2,.9],[0,2.7,3.4,.8],[0,TZ,3.9,.8]],update(r,m={set:1,bad:0}){const th=body(r,m);lev.forEach(l=>l.g.rotation.z=l.s*th*D);
 const lift=clamp((th-LO)/80)*3.4;stack.forEach((o,i)=>{o.position.y=.95+ph*(i+.5)+(i>=N-SEL?lift:0)});const top=.95+ph*N+lift;cable.scale.y=14.1-top;cable.position.y=(14.1+top)/2}});
