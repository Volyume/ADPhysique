import {reach,lap,start,pose,V,D,lerp,tower,box,add,rod,steel,dark,vinyl,tube,THREE,scene} from './_h_pull.js';
const ZT=8.4,YL=16.0,R=5.8,HY=10.5,tw=tower({z:ZT,h:17.2,travel:3.6});
add(box(2.9,.6,2.9,.26),vinyl(),V(0,4.1,-.1));add(box(.8,3.7,.8),steel,V(0,2.0,-.1));add(box(.9,.5,ZT+1.6),steel,V(0,.3,ZT/2-.6));add(box(3.8,.5,.8),steel,V(0,.3,-1.2));
add(box(2.0,4.0,.6,.26),vinyl(),V(0,8.9,1.55));add(box(1.1,2.6,.2),steel,V(0,8.9,1.93));add(box(.7,8.8,.7),steel,V(0,4.7,3.0));add(box(.5,.5,.9),steel,V(0,8.7,2.55));
add(box(.7,.6,ZT+.4),steel,V(0,16.9,ZT/2-.1));add(box(5.2,.6,.8),steel,V(0,16.9,.5));
// overhead arms with palms-down handles lying across the forearm
const lev=[1,-1].map(s=>{const g=new THREE.Group();g.position.set(2.1*s,0,.45);scene.add(g);rod(V(0,16.7,0),V(0,YL-.25,0),.32,dark,g);tube([V(0,YL,0),V(0,YL,R),V(.95*s,YL-.9,R),V(.95*s,HY,R),V(.6*s,HY,R)],.18,steel,g);rod(V(.75*s,HY,R),V(-.7*s,HY,R),.165,dark,g);return g});
start({primary:'rear_delts',secondary:['back'],cam:[-24,10,-27],cam2:[27,8,-25],setup:{cam:[-34,7,4]},fault:{red:['elbows']},rects:[[0,ZT,5.3,1.2],[0,-1.2,3.8,.8],[0,3.6,.9,10]],update(r,m){const b=m.bad,u=1-m.set;
 const a=lerp(-4,92,r)-46*b,c=Math.cos(a*D),q=Math.sin(a*D);
 pose({pelvis:V(0,5.25,0),pitch:5-14*u,neck:-2,clav:{e:0,p:lerp(8,-13,r)+30*b},
  arm:(S,s)=>reach({G:V(2.1*s+s*R*q,HY,.45+R*c),k:V(-s*c,0,q),pole:V(s*c,-.55,-Math.max(.2,q)).lerp(V(.5*s,-1,-.6),b)},u,{...lap(s,5.25,1.9),via:V(3.3*s,8,4.2)}),leg:(H,s)=>({A:V(1.75*s,.71,2.3),pole:V(.15*s,1,.9)})});
 lev.forEach((g,i)=>g.rotation.y=(i?-1:1)*a*D);tw.set(r)}});
