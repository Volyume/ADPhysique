import {start,barbell,pullW,CONV,kp,V,add,chrome,steel,THREE,scene,rot,lerp} from './_wA.js';
// chains hang from the ends of the bar: links reach the floor and pile up there
const X0=8.6,N=34,ST=.36,bar=barbell({plates:[[2.25,.42],[2.25,.42]],half:9.8,grip:6.5}),geo=new THREE.TorusGeometry(.2,.062,10,20);geo.scale(1,1.45,1);
const ch=[1,-1].flatMap(s=>[-.42,.42].map((dx,j)=>({s,dx,j,ln:Array.from({length:N},(_,i)=>add(geo,i%2?steel:chrome))}))),Y=V(0,1,0);
for(const s of [1,-1])for(const dx of [-.42,.42]){const c=add(new THREE.TorusGeometry(.33,.08,12,28),steel,V((X0+dx)*s,0,0),bar);c.rotation.y=Math.PI/2}
const pileP=[];for(let i=0;i<N;i++){const a=i*2.05,R=.22+.62*Math.abs(Math.sin(i*1.37));pileP.push([R*Math.cos(a),R*Math.sin(a),i*1.9])}
function chains(){const p=bar.position;for(const c of ch){const x=(X0+c.dx)*c.s,top=p.y-.36;c.ln.forEach((o,i)=>{const d=(i+.5)*ST,y=top-d,k=N-1-i,h=.10+.30*Math.exp(-((k-N*.35)**2)/160)*0+.05*(k%3);const w=Math.min(1,Math.max(0,(h+.55-y)/.55)),q=pileP[i];
  const up=o.quaternion.copy(rot(Y,(i%2)*90+20)),lay=rot(Y,q[2]*57).multiply(rot(V(1,0,0),84));up.slerp(lay,w);o.position.set(x+q[0]*w*.6,Math.max(h,y),p.z+q[1]*w)})}}
const f=pullW(bar,{...CONV,flt:{z:-.35,p:6,spine:26,bar:.12}});
start({primary:'back',secondary:['hamstrings','glutes'],cam:[28,8,-22],cam2:[-28,8,-22],setup:{cam:[31,8,14]},fault:{red:['lower_back','upper_back'],cam:[32,7,-12],phase:kp([[0,0,0],[.13,.48,0],[.24,.60,.6],[.36,.68,1],[.42,.665,1],[.46,.67,1],[.60,0,0],[.63,0,0],[.79,1,0],[.82,1,0],[.985,0,0],[1,0,0]])},rects:[[X0,1.1,1.8,1.8],[-X0,1.1,1.8,1.8]],update(r,m){f(r,m);chains()}});
