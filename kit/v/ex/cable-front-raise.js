import {start,V,lerp,raiseBody,frontArm,lowPulley,link,rod,chrome,dark,vinyl,out,THREE,scene,steel} from './_wF.js';
const lp=lowPulley({z:-3.6,y:.9}),bar=new THREE.Group();scene.add(bar);rod(V(-2.5,0,0),V(2.5,0,0),.14,chrome,bar);for(const s of [1,-1])rod(V(.75*s,0,0),V(2.5*s,0,0),.17,vinyl(),bar);rod(V(0,0,0),V(0,-.55,0),.09,steel,bar);
const c=link(.06,dark);
start({cam:[27,5,26],cam2:[-29,6,20],setup:{cam:[-27,5,26]},rects:lp.rects,fault:{red:['lower_back'],cam:[29,7,-19]},update(r,M){const j=1-M.set;
 raiseBody(r,M,{x:1.75,hf:.25,arm:(S,s)=>{return frontArm(r,0,{gx:1.45,a0:9,b0:25,a1:80,b1:95})(S,s)}});
 const G=out.L.G.clone().add(out.R.G).multiplyScalar(.5),d=lp.P.clone().sub(G).normalize();bar.position.copy(G);bar.quaternion.setFromUnitVectors(V(0,-1,0),d);c.set(G.addScaledVector(d,.5),lp.P);lp.set(r)}});
