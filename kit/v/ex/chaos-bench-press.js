import {benchX,barbell,kettlebell,bandLink,bandMat,add,V,D,rot,THREE,seq,lerp} from './_wH.js';
// kettlebells hang from the bar ends on bands and keep swinging
const bar=barbell({plates:[],half:10.2}),XB=7.9,kb=[1,-1].map(()=>kettlebell({r:.95})),b=[1,-1].map(()=>[bandLink(.34,.08),bandLink(.34,.08)]);
for(const s of [1,-1]){const c=add(new THREE.CylinderGeometry(.34,.34,.36,28),bandMat,V(XB*s,0,0),bar);c.rotation.z=Math.PI/2}
const W=r=>Math.sin(r*Math.PI*3)*(1-.35*r);
benchX(bar,{topY:11.1,cam:[17,15,27],cam2:[-23,13,23],setup:{cam:[-25,15,22]},rects:[],bad:(x,r)=>({tip:.10*W(r)+1.05*x,x:0,y:-.1*x,p:6*x}),fault:{red:['shoulders'],cam:[-17,20,21],phase:seq([[0,1,1.5,0,0],[1,.55,.9,0,1],[.55,.55,1.1,1,1],[.55,.55,.8,1,0],[.55,0,.8,0,0],[0,0,.2,0,0]])},
 after:(G,r,M)=>[1,-1].forEach((s,i)=>{const x=M.bad,E=V(XB*s,G.y+XB*Math.tan(bar.rotation.z)*s,G.z),a=(16*W(r)*(s>0?1:-.8)+15*x)*D,c=11*W(r*.8+.1*(s>0?1:0)*r)*D,L=1.75+.18*W(r)*s,d=V(Math.sin(a),-1,Math.sin(c)).normalize(),H=E.clone().addScaledVector(d,L);kb[i].place(H,V(0,0,1),d);
  for(const q of [0,1])b[i][q].set(H.clone().add(V(0,0,q?.2:-.2)),E.clone().add(V(0,.12,q?.24:-.24)),V(0,0,1))})});
