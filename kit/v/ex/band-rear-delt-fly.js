import {start,pose,V,D,lerp,link,dark,steel,chrome,box,add,rod,out,dhandle,THREE} from './_b_pull.js';
const BM=new THREE.MeshStandardMaterial({color:'#6b675f',roughness:.85});
const Z=11.2,Y=12.9;add(box(.75,17,.75),steel,V(0,8.7,Z));add(box(5,.5,.9),steel,V(0,.26,Z));add(box(.8,.5,4.4),steel,V(0,.26,Z));add(box(.95,.6,.95),dark,V(0,Y,Z));const ring=add(new THREE.TorusGeometry(.26,.07,12,32),chrome,V(0,Y,Z-.68));ring.rotation.y=Math.PI/2;
const h=[dhandle(),dhandle()],bnd=[link(.1,BM),link(.1,BM)];
start({primary:'rear_delts',secondary:['back'],cam:[-22,11,-26],cam2:[25,8,-24],setup:{cam:[-33,6,-8]},fault:{red:['elbows']},rects:[[0,Z,5,.9],[0,Z,.8,4.4]],update(r,m){const b=m.bad,q=1-m.set;
 const a=lerp(-9,94,r)*D;
 pose({pelvis:V(0,8.5-.05*q,.5*q),pitch:2+4*q,clav:{e:0,p:lerp(8,-13,r)},
  arm:(S,s)=>({G:V(S.x+s*5.75*Math.sin(a),lerp(13.35,13.75,r),S.z+5.75*Math.cos(a)).lerp(V(3.5*s,12.3,S.z+1.3),b).add(V(0,-1.3*q,-1.8*q)),k:V(0,1,0),pole:V(s*Math.cos(a)+.6*s*b,-.7,-Math.max(.1,Math.sin(a)))}),
  leg:(H,s)=>({A:V(1.4*s,.71,s>0?1.0:-1.0),pole:V(.12*s,0,1)})});
 ['L','R'].forEach((k,i)=>{const P=V(i?-.12:.12,Y,Z-.85),o=out[k];bnd[i].set(h[i].put(o.G,o.k,P.clone().sub(o.G)),P)})}});
