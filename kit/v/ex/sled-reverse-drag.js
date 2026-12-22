import {keepAmber,start,pose,V,D,lerp,ss,clamp,rot,X,Y,bx,rod,cyl,group,link,steel,dark,chrome,plate,add,box,THREE,scene,strapM,out,toe,footShadows,keys} from './_wC.js';
import {movingShadow} from './_va.js';
// tracking shot of a walk backwards: figure and sled stay in frame, the turf lines run past underneath, planted feet travel with the lines
keepAmber({2:.999});const N=4,a=1.05,DUTY=.62,CY=2*a/DUTY,GAP=CY,SZ=13.6,G0=[1.05,8.3];
for(const s of [1,-1]){bx(.5,.35,6.4,steel,1.55*s,.2,SZ);const u=bx(.5,.35,1.3,steel,1.55*s,.5,SZ-3.55);u.rotation.x=.6;bx(.45,5.6,.45,steel,1.55*s,3.1,SZ+1.7)}
bx(3.4,.3,.6,steel,0,.52,SZ-2.3);bx(3.4,.3,3.0,steel,0,.52,SZ);bx(3.4,.3,.5,steel,0,.52,SZ+2.4);rod(V(-1.75,5.7,SZ+1.7),V(1.75,5.7,SZ+1.7),.17,steel);rod(V(0,.6,SZ),V(0,3.3,SZ),.25,chrome);
for(let i=0;i<4;i++){const y=.67+.22+i*.47;for(const [R,w,m] of [[1.85,.42,plate],[1.55,.45,dark],[.6,.47,plate]]){const o=add(new THREE.CylinderGeometry(R,R,w,56),m,V(0,y,SZ));void o}}
const eye=add(new THREE.TorusGeometry(.26,.08,12,28),chrome,V(0,.72,SZ-2.75));const SEG=14,st=[...Array(SEG)].map(()=>link(.085,strapM)),yk=[1,-1].map(()=>link(.075,strapM)),hd=[1,-1].map(()=>link(.17,dark));
const fl=scene.children.find(o=>o.isMesh&&o.geometry.type==='PlaneGeometry'),LN=[...Array(9)].map((_,i)=>{const m=new THREE.MeshBasicMaterial({color:'#000',transparent:true,depthWrite:false,toneMapped:false}),o=new THREE.Mesh(new THREE.PlaneGeometry(6.6,.16),m);o.rotation.x=-Math.PI/2;o.userData.nofit=1;o.userData.k=1;o.onBeforeRender=()=>{m.opacity=Math.min(.6,fl.material.opacity*1.2)*o.userData.k};scene.add(o);return o});
const sh=movingShadow([[1.55,SZ,.5,6.4],[-1.55,SZ,.5,6.4],[0,SZ,3.6,3.6]]);
const ph=t=>{t-=.1;const T=4.55;if(t<=0||t>=T)return 0;const e=.12,u=t/T,v=1/(1-e);return u<e?u*u/(2*e)*v:u>1-e?1-(1-u)*(1-u)/(2*e)*v:(u-e/2)*v};
start({primary:'quads',secondary:['calves'],follow:0,phase:ph,samples:[0,.06,.12,.18,.25],cam:[32,7,-5],cam2:[-27,8,19],setup:{cam:[32,7,-5]},fault:{red:['quads'],cam:[33,6,2],phase:u=>{if(u<=0||u>=.99)return [0,0,0];const b=ss(.10,.24,u)*(1-ss(.52,.66,u));return [clamp(u/.99),b,b>0?1:0]}},rects:[],update(r,m){const b=m.bad,q=1-m.set,f=(r%1)*N,wv=f*CY;
 LN.forEach((o,i)=>{const z=((i*GAP+wv+1.3)%(9*GAP))-11;o.position.set(0,.008,z);o.userData.k=ss(-11,-7,z)*(1-ss(15,20,z))});
 const F=s=>{let c=(f+(s>0?.31:.81))%1;const A=V(1.05*s,.71,0),T=s>0?1:-1;if(c<DUTY){A.z=lerp(-a,a,c/DUTY);const h=c/DUTY,e=keys(h,[[0,20],[.22,0],[1,0]]);return toe(A,s,e,7*s)}const w=(c-DUTY)/(1-DUTY);A.z=lerp(a,-a,w*w*(3-2*w)*.6+w*.4);const o=toe(A,s,20*ss(0,1,w),7*s);o.A.y+=.62*Math.sin(Math.PI*w);return o};
 const up=Math.max(b,.8*q),bob=.06*Math.cos(4*Math.PI*(f+.31)),H=V(.12*Math.sin(2*Math.PI*(f+.05)),lerp(7.05,8.1,up)+bob,lerp(-1.25,-.35,up)+.25*b);
 pose({pelvis:H,pitch:lerp(-3,1,up),twist:4*Math.sin(2*Math.PI*f),spine:lerp(2,8,up),neck:3+3*up,head:4,clav:{e:lerp(-3,-1,up),p:lerp(9,3,up)},arm:(S,s)=>({G:V(.62*s,lerp(9.0,8.9,up)-.1*b,lerp(H.z+4.68,H.z+3.3,up)),k:V(-.25*s,1,.15),pole:V(.5*s,-1,-.35)}),leg:(h,s)=>({...F(s),pole:V(.13*s,.1,1)})});footShadows();fl.visible=false;
 const E=V(0,.78,SZ-2.98),M=V(0,(out.L.G.y+out.R.G.y)/2,(out.L.G.z+out.R.G.z)/2),J=M.clone().add(E.clone().sub(M).normalize().lerp(V(0,-.95,.3),.75*up).normalize().multiplyScalar(1.5)),sag=2.4*up,pt=i=>{const t=i/SEG,p=J.clone().lerp(E,t);p.y=Math.max(.1,p.y-sag*4*t*(1-t));return p};st.forEach((l,i)=>l.set(pt(i),pt(i+1)));
 ['L','R'].forEach((k,i)=>{const o=out[k];hd[i].set(o.G.clone().addScaledVector(o.k,-.6),o.G.clone().addScaledVector(o.k,.6));yk[i].set(o.G,J)})}});
