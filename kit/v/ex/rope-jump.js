import {pose} from './_e_arms.js';
import {start,V,lerp,ss,clamp,cruise,link,dark,steel,tube,out,THREE,bandMat} from './_wK2.js';
import {footShadows,toe,relaxed} from './_wC.js';
const NT=8,TH0=.42,HY=9.5,HZ=.75,run=cruise(.12,4.55,.10),N=61,rp=tube(N,.075,new THREE.MeshStandardMaterial({color:'#6b675f',roughness:.8})),hd=[1,-1].map(()=>link(.15,dark)),TAU=2*Math.PI;
// small hop centred on the moment the rope passes under the feet
const hop=x=>{const d=((x+.5)%1+1)%1-.5;return Math.abs(d)<.21?Math.cos(Math.PI*d/.42):0};
start({primary:'calves',secondary:['quads','glutes'],reps:1,follow:0,phase:t=>run(t),samples:[0,.05,.08,.125,.138,.148,.158,.179,.21],views:[0,.07,.125],cam:[26,5,22],cam2:[-29,6,-14],setup:{cam:[26,5,22]},fault:{red:['knees','ankles'],cam:[33,5,10],phase:u=>[u>=.985?0:u,ss(.06,.15,u)*(1-ss(.5,.6,u)),1]},rects:[],update(r,m){const b=m.bad,q=1-m.set,x=(r%1)*NT+TH0/TAU,th=x*TAU,on=ss(.0,.6,(r%1)*NT)*(1-ss(NT-.6,NT,(r%1)*NT));
 const h=hop(x)*lerp(.42,2.1,b)*on,land=Math.max(0,1-h/.35),near=((x+.5)%1)-.5,load=on*(1-b)*Math.exp(-(((Math.abs(near)-.30)/.10)**2)),kn=.22*on*(1-b)+.55*load;
 const heel=on*lerp(16,30,Math.min(1,h/.5))*(1-.25*load)+on*14*b*Math.min(1,h),F=s=>toe(V(.85*s,.71+h+.0,0),s,heel,4*s),L=F(1),R=F(-1),y=L.A.y+7.86-kn-.12*(1-on)*(1-b)*0;
 pose({pelvis:V(0,y,-.05-.25*kn+.2*(L.A.z)),pitch:lerp(1,3,on)+2*q,spine:10*q,neck:2+6*q,head:1+4*q,clav:{e:lerp(0,2,b),p:3},arm:(S,s)=>{const c=.13,G=V(lerp(2.95,3.15,on)*s,S.y-4.45-.9*q-c*Math.cos(th)*on,S.z+HZ+.35*q-c*Math.sin(th)*on);return {G,k:V(.88*s,-.30,.05),f:V(.12*s,-.12,.98),pole:V(.35*s,-1,-.75)}},leg:(H,s)=>({...(s>0?L:R),pole:V(.08*s,0,1)})});
 // rope: a wide loop turning about the line between the hands; it rests on the floor behind the heels at the start
 const P=[],A=out.L.G.clone().addScaledVector(out.L.k,.85),B=out.R.G.clone().addScaledVector(out.R.k,.85),cy=(A.y+B.y)/2,R0=Math.min(cy-.10,9.5),dir=V(0,-Math.cos(th),-Math.sin(th));hd[0].set(out.L.G.clone().addScaledVector(out.L.k,-.65),A);hd[1].set(out.R.G.clone().addScaledVector(out.R.k,-.65),B);
 for(let i=0;i<N;i++){const u=i/(N-1),c=Math.cos(Math.PI*u),sn=Math.sin(Math.PI*u),p=A.clone().lerp(B,(1-c)/2);p.x+=.55*Math.sign(c)*Math.sin(Math.PI*2*Math.min(u,1-u))*1;const R1=(R0+h*0)*Math.pow(sn,.55);p.addScaledVector(dir,R1);if(p.y<.09)p.y=.09;P.push(p)}rp.set(P);footShadows()}});
