import {dip,kp,keepAmber,V,rot,DIM,tower,link,pulley,box,add,rod,steel,chrome,dark,vinyl,THREE,scene} from './_wL.js';
keepAmber({0:'.4'});
const Y=13.5,X=2.75,ZT=5.2,KZ=.2,tw=tower({z:ZT,h:19,travel:3.4});
add(box(6.6,.55,.7),steel,V(0,Y,ZT-.6));for(const s of [1,-1]){rod(V(X*s,Y,-1.7),V(X*s,Y,ZT-.6),.16,chrome);rod(V(X*s,Y,-1.2),V(X*s,Y,1.6),.2,dark);rod(V(X*s,Y-.1,2.2),V(X*s,Y-3.2,ZT-.7),.17,steel);add(box(.55,Y,.6),steel,V(3.05*s,Y/2,ZT-.6));add(box(.7,.5,9.4),steel,V(2.55*s,.26,1.2));for(const y of [2.4,4.8])add(box(1.2,.25,1.0),dark,V(3.2*s,y,ZT-1.3))}add(box(5.8,.5,.7),steel,V(0,.26,-3.2));
for(const s of [1,-1])rod(V(1.15*s,.5,ZT-.95),V(1.15*s,18.7,ZT-.95),.11,chrome);
// kneeling platform on a carriage that runs on the front of the tower
const car=new THREE.Group();scene.add(car);add(box(3.4,.6,5.4,.2),vinyl(),V(0,-.3,-1.95),car);add(box(2.9,.2,4.9,.05),steel,V(0,-.68,-1.95),car);add(box(.8,.5,4.6),steel,V(0,-.95,1.9),car);add(box(3.0,2.0,.5),steel,V(0,-.6,ZT-1.05),car);
const cab=link(.06,dark);pulley(V(0,18.4,ZT-1.0));
const ky=P=>P.pelvis.y-Math.sqrt(DIM.LT**2-(KZ+.26-P.pelvis.z)**2)+.02;
dip({Y,X,mis:'none',from:'grab',deep:.25,rects:[...tw.rects,[2.55,1.2,.7,9.4],[-2.55,1.2,.7,9.4],[0,-3.2,5.8,.7]],fault:{red:['chest','elbows'],dim:0,cam:[34,6,-10],phase:kp([[0,0,0],[.2,.42,1],[.44,.42,1],[.64,1,0],[.72,1,0],[.975,0,0],[1,0,0]])},
 leg:(H,s,{P})=>({A:V(1.0*s,ky(P)+.05,KZ-4.2),pole:V(0,-.6,1),foot:rot(V(1,0,0),160)})},({r,P})=>{const k=ky(P);car.position.set(0,k-.55,0);tw.set(1-0*r-(0));tw.set(r===undefined?0:1-r);cab.set(V(0,k-.2,ZT-1.05),V(0,18.2,ZT-1.05))});
