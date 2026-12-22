import {start,pu,kp,V,rot,DIM,tower,link,pulley,box,add,rod,steel,chrome,dark,vinyl,THREE,scene} from './_wA.js';
const y=21.6,ZT=5.2,KZ=.25,tw=tower({z:ZT,h:21.6,travel:5.6});
add(box(9.8,.55,.7),steel,V(0,y,ZT-.6));rod(V(-4.6,y,0),V(4.6,y,0),.155,chrome);for(const s of [1,-1]){rod(V(4.6*s,y,ZT-.6),V(4.6*s,y,-.15),.2,steel);rod(V(4.6*s,y-.1,1.6),V(1.8*s,y-3.4,ZT-.2),.15,steel);add(box(.7,.5,9.4),steel,V(2.35*s,.26,1.2))}add(box(5.4,.5,.7),steel,V(0,.26,-3.2));
for(const s of [1,-1])rod(V(1.15*s,.5,ZT-.95),V(1.15*s,21.3,ZT-.95),.11,chrome);
// kneeling platform on a carriage that runs up the front of the tower
const car=new THREE.Group();scene.add(car);add(box(3.4,.6,5.4,.2),vinyl(),V(0,-.3,-1.95),car);add(box(2.9,.2,4.9,.05),steel,V(0,-.68,-1.95),car);add(box(.8,.5,4.6),steel,V(0,-.95,1.9),car);add(box(3.0,2.0,.5),steel,V(0,-.6,ZT-1.05),car);
const cab=link(.06,dark);pulley(V(0,21.0,ZT-1.0));
start({primary:'back',secondary:['biceps'],cam:[-21,4,-31],cam2:[30,5,-15],setup:{cam:[-34,3,-4]},follow:0,
 fault:{red:['knees'],cam:[-31,4,-13],dim:.85,phase:kp([[0,0,0],[.05,0,1],[.12,1,1],[.18,1,1],[.27,0,1],[.34,1,1],[.40,1,1],[.52,0,0],[.55,0,0],[.75,1,0],[.79,1,0],[.985,0,0],[1,0,0]])},
 rects:[...tw.rects,[2.35,1.2,.7,9.4],[-2.35,1.2,.7,9.4],[0,-3.2,5.4,.7]],update(r,m){let ky=0;
 pu(r,{y,gx:3.0,m,mod:(P,{g})=>{ky=P.pelvis.y=P.pelvis.y+1.3*g;P.pelvis.z=.05-.35*r-.15*g;P.pitch=-2-9*r+3*g;ky=P.pelvis.y-Math.sqrt(DIM.LT**2-(KZ+.26-P.pelvis.z)**2)+.02},
  arm:(S,s,{g})=>g?{G:V((3.0-.6*Math.sin(Math.PI*g)*0-.7*g)*s,y-8.2*g,.2+2.6*g+1.6*Math.sin(Math.PI*g)),pole:V(.95*s,-.8,.45-.9*g)}:{},
  leg:(h,s)=>({A:V(1.0*s,ky+.05,KZ-4.2),pole:V(0,-.6,1),foot:rot(V(1,0,0),160)})});
 car.position.set(0,ky-.55,0);tw.set(1-r);cab.set(V(0,ky-.2,ZT-1.05),V(0,20.8,ZT-1.05))}});
