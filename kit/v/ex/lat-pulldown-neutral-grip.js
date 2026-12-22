import {start,pose,V,lerp,tower,pulley,link,box,add,rod,steel,chrome,dark,vinyl,tube,THREE,scene} from './_b_pull.js';
const ZT=5.6,TOP=18.6,GX=2.35,tw=tower({z:ZT,h:TOP,travel:5.0});
add(box(.7,.6,ZT-.6),steel,V(0,TOP,(ZT+1.0)/2-.2));pulley(V(0,TOP-.55,1.15));pulley(V(0,TOP-.55,ZT));const c1=link(.06,dark);
add(box(.9,.5,ZT+1.6),steel,V(0,.3,ZT/2-.6));add(box(3.6,.5,.8),steel,V(0,.3,-1.1));add(box(2.9,.6,2.9,.26),vinyl(),V(0,4.42,-.1));add(box(.8,4.0,.8),steel,V(0,2.2,.1));
add(box(.6,6.6,.6),steel,V(0,3.5,3.95));rod(V(-2.6,7.0,2.35),V(2.6,7.0,2.35),.13,chrome);add(box(.4,.5,1.7),steel,V(0,6.9,3.2));for(const s of [1,-1])rod(V(.35*s,7.0,2.35),V(2.5*s,7.0,2.35),.46,vinyl());
// neutral grip bar: two parallel handles hung under a cross bar
const bar=new THREE.Group();scene.add(bar);rod(V(-GX,.75,0),V(GX,.75,0),.14,chrome,bar);rod(V(0,.75,0),V(0,1.35,0),.1,steel,bar);
for(const s of [1,-1]){tube([V(GX*s,.75,0),V(GX*s,.7,-.75),V(GX*s,0,-.75)],.12,chrome,bar);tube([V(GX*s,.75,0),V(GX*s,.7,.75),V(GX*s,0,.75)],.12,chrome,bar);rod(V(GX*s,0,-.78),V(GX*s,0,.78),.165,dark,bar)}
start({primary:'back',secondary:['biceps'],cam:[-27,8,-24],rects:[...tw.rects,[0,-1.1,3.6,.8],[0,2.2,.9,7]],update(r){
 const G=V(0,lerp(16.1,10.5,r),lerp(1.15,.75,r));
 pose({pelvis:V(0,5.6,0),pitch:lerp(-3,-12,r),neck:lerp(-6,2,r),head:lerp(-10,0,r),clav:{e:lerp(17,-3,r),p:lerp(0,-5,r)},
  arm:(S,s)=>({G:V(GX*s,G.y,G.z),k:V(0,0,-1),pole:V(.5*s,-.8,lerp(.7,-.35,r))}),leg:(H,s)=>({A:V(1.75*s,.71,2.9),pole:V(.15*s,1,.9)})});
 bar.position.copy(G);c1.set(V(0,G.y+1.35,G.z),V(0,TOP-.95,1.15));tw.set(r)}});
