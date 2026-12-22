import {start,pose,V,D,lerp,bandPost,bandHand,out} from './_wA.js';
const pt=bandPost({y:18.6,z:6.6,zp:10.4}),bn=[bandHand(),bandHand()];
start({primary:'back',secondary:['triceps'],cam:[-28,8,-21],cam2:[33,7,-10],setup:{cam:[-33,6,-6]},fault:{red:['elbows','triceps']},rects:pt.rects,update(r,m){const b=m.bad,q=1-m.set,a=lerp(4,-84,r)*D;
 pose({pelvis:V(0,8.42+.1*q,-.7+.6*q),pitch:lerp(17,13,r)-12*q,neck:-6+4*q,head:-4,clav:{e:lerp(5,-4,r),p:lerp(7,-5,r)},
  arm:(S,s)=>{const R=Math.sqrt(5.78**2-.1),G=V(lerp(1.7,2.15,r)*s,S.y+R*Math.sin(a),S.z+R*Math.cos(a));if(G.z<1.05)G.z=1.05;if(b)G.lerp(V(1.9*s,S.y-3.0,S.z+3.3),b);if(q)G.lerp(V(1.9*s,S.y-2.4,S.z+4.0),q);return {G,k:V(-s,0,0),pole:V(.9*s,-.5*Math.cos(a),-.7+.3*Math.sin(a))}},
  leg:(H,s)=>({A:V(1.3*s,.71,0),pole:V(.12*s,0,1)})});
 bn[0].set(out.L,pt.P);bn[1].set(out.R,pt.P)}});
