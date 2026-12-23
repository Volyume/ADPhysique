import {start,V,lerp,ss,out,add,THREE,keepAmber,link,midFault,DIM} from './_wL.js';
import {pullstation,pu} from './_wA.js';
keepAmber({12:'1.'});
const y=22.6,GY=2.3,rects=pullstation({y}),cl=new THREE.MeshStandardMaterial({color:'#8d867a',roughness:.95});
// towel over the bar: one bunched end in front, one behind, a hand on each
const st=[0,1].map(()=>({a:link(.25,cl),b:link(.23,cl),c:link(.27,cl),j:[0,1,2,3].map(()=>add(new THREE.SphereGeometry(1,18,14),cl))}));
const over=add(new THREE.TorusGeometry(.33,.25,16,30,Math.PI),cl,V(0,y,0));over.rotation.y=Math.PI/2;over.scale.z=1.7;
start({primary:'forearms',secondary:['back','biceps'],follow:0,cam:[-20,3,31],cam2:[27,4,-21],setup:{cam:[30,3,14]},rects,fault:{red:['wrists','forearms'],dim:0,cam:[-15,2,32],phase:midFault(.55)},update(r,m){const x=m.bad,g=1-m.set,hy=y-GY-1.25*x,hz=lerp(.05,-.25,r);
 pu(r,{y,m:{...m,bad:0},bot:0,mod:(P,{q})=>{const b=P.pelvis;b.y=lerp(lerp(y-GY-11.35,y-6.35,r)-1.0*x,8.5,g);b.z=lerp(lerp(-.55,-1.75,ss(0,.7,r)),-.3,g);P.pitch=lerp(lerp(0,-9,q),1,g);P.clav={e:lerp(16,-3,r)+7*x-8*g,p:lerp(2,-4,r)}},
  arm:(S,s)=>({G:V(.62*s,hy-.6*g,hz+s*.16*(1-g)+.25*g),k:V(-.08*s,.78,-.62),pole:V(.9*s,-.8,lerp(.3,-.25,r)),gp:.36,curl:lerp(lerp(.9,.55,x),.25,Math.min(1,g*4))}),
  leg:(h,s,o,{g})=>{o.A=h.clone().add(V(.12*s,-6.3,-2.9)).lerp(V(1.15*s,.71,.0),g);return o}});
 // towel strands run through the fists and hang below them
 st.forEach((t,i)=>{const s=i?-1:1,o=out[i?'R':'L'],k=V(0,1,-.2).normalize(),G=g>0?V(.62*s,y-GY,hz+s*.16):o.G,z=.33*s,top=V(.06*s,y,z),up=G.clone().addScaledVector(k,.75),dn=G.clone().addScaledVector(k,-.7),end=V(G.x+.06*s,y-3.85,G.z+.02);t.a.set(top,up);t.b.set(up,dn);t.c.set(dn,end);[[top,.25],[up,.245],[dn,.25],[end,.27]].forEach(([p,R],n)=>{t.j[n].position.copy(p);t.j[n].scale.setScalar(R)})})}});
