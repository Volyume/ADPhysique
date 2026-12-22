// group wC: squats, lunges, leg machines, landmine and sandbag leg work
import {start,pose,V,Q,D,lerp,ss,clamp,rot,barbell,dumbbell,along,box,add,rod,link,steel,chrome,dark,plate,vinyl,out,DIM,THREE,scene,B,bi,mid,keys,toe,side,relaxed,rackArm,barOnBack,pitchFor,at,dirOf,LEN,footShadows,backBar,stepK,liveFeet,redSide,stance,slouch,upFault,startFault,dropFault,M0,hip,group,bx,pad,cyl,fk,bandM,hang,smith,post,X,Y} from './_i_legs.js';
import {seq,keepAmber,redArm} from './_vf.js';
export * from './_i_legs.js';
export {seq,keepAmber,redArm};
export const LL=DIM.LT+DIM.LS;
export const strapM=new THREE.MeshStandardMaterial({color:'#57534b',roughness:.9});
// ---------- squat on two feet: every joint angle can be pushed off by the caller (d*). y0 = floor height under the feet, wedge = heel wedge angle
export function sq(r,m,o){const {sh=[1,34],th=[4,96],p=[2,18],x=1.85,x0=1.15,yaw=17,kp=.38,z=0,y0=0,wedge=0,dsh=0,dth=0,dp=0,cave=0,heel=0,spine=0,dip=0,neck=null,head=null,clav={},arm,barZ=null,backB=backBar,dy=0,dz=0,dx=0,nk=0,slo=0}=o;
 const st=stance(m,x,x0,dip),q=1-m.set,sl=slo?slouch(q*slo):{pitch:0,spine:0,neck:0,head:0,p:0},w=wedge*D,ay=wedge?.71*Math.cos(w)+1.85*Math.sin(w):.71,H=hip(lerp(...sh,r)+dsh,lerp(...th,r)+dth);
 H.x=st.dx+dx;H.y+=st.dy+dy+y0+ay-.71;H.z+=z+dz;const pt=(barZ?barPitch(H.z,lerp(...barZ,r),backB):lerp(...p,r))+dp+st.pitch*(barZ?.6:1)+sl.pitch;
 pose({pelvis:H,pitch:pt,spine:spine+sl.spine,neck:(neck??-pt*.42)+nk+sl.neck,head:(head??-pt*.2)+sl.head,clav:clav.L?clav:{e:0,...clav,p:(clav.p||0)+sl.p},arm,
  leg:(h,s)=>{const f=st.foot(s),a=heel*(typeof heel==='number'?1:0);const F=wedge?{A:V(f.x,f.y+ay-.71,0),foot:rot(Y,yaw*s*.8).multiply(rot(X,wedge*(1-0)))}:toe(V(f.x,f.y,0),s,a,yaw*s);F.A.y+=y0;F.A.z+=z;return {...F,pole:V((kp-cave)*s,.1,1)}}});return {H,p:pt}}
export const barPitch=(Hz,z,b=backBar)=>{const R=Math.hypot(b.y-.46,b.z-.26);return Math.asin(clamp((z-Hz)/R,-1,1))/D+Math.atan2(.26-b.z,b.y-.46)/D};
// bar held across the back at any height
export const backArm=(gx,b)=>(S,s)=>{const c=at(V(0,b.y,b.z));return {G:V(gx*s,c.y,c.z),k:V(-s,0,0),f:V(.10*s,.95,.12),pole:V(.35*s,-1,-.55)}};
// ---------- safety squat bar: padded yoke, two forward handles, sleeves dropped a little forward of the neck
export const SB={y:6.45,z:-.72,hy:5.35,hz:2.35,hx:.98};
export function ssb(){const g=group(),bm=[[2.25,.42],[2.25,.42]],r=.17;
 rod(V(-3.2,0,0),V(3.2,0,0),r,chrome,g);const c=add(new THREE.CylinderGeometry(.46,.46,3.3,40),vinyl(),null,g);c.rotation.z=Math.PI/2;
 for(const s of [1,-1]){const a=V(3.2*s,0,0),b=V(3.9*s,-1.05,.75);add(new THREE.SphereGeometry(r,16,12),chrome,a,g);rod(a,b,r,chrome,g);add(new THREE.SphereGeometry(r,16,12),chrome,b,g);rod(b,V(6.5*s,-1.05,.75),r,chrome,g);
  const bar=group(V(0,-1.05,.75),g);cyl(.26,3.1,chrome,bar,V(8.05*s,0,0));cyl(.36,.16,steel,bar,V(6.5*s,0,0));let x=6.6;for(const [R,w] of bm){cyl(R,w,plate,bar,V(s*(x+w/2),0,0));cyl(R*.86,w+.05,dark,bar,V(s*(x+w/2),0,0));cyl(R*.34,w+.09,plate,bar,V(s*(x+w/2),0,0));x+=w+.05}cyl(.34,.3,steel,bar,V(s*(x+.17),0,0));
  const p0=V(SB.hx*s,.08,-.1),p1=V(SB.hx*s,.42,.75),p2=V(SB.hx*s,-.15,2.0),hE=V(SB.hx*s,SB.hy-SB.y-.18,SB.hz-SB.z+.75);
  rod(p0,p1,.4,vinyl(),g);add(new THREE.SphereGeometry(.4,24,18),vinyl(),p1,g);rod(p1,p2,.4,vinyl(),g);add(new THREE.SphereGeometry(.4,24,18),vinyl(),p2,g);rod(p2,hE,.16,chrome,g);const h0=p2.clone().lerp(hE,.42);rod(h0,hE,.19,dark,g);g['h'+(s>0?'L':'R')]=h0.clone().lerp(hE,.52);g.hd=hE.clone().sub(p2).normalize()}
 g.put=()=>{g.position.copy(at(V(0,SB.y,SB.z)));g.quaternion.copy(B[bi.spine01].R)};
 g.arm=(S,s)=>{const l=g['h'+(s>0?'L':'R')].clone().add(V(0,SB.y,SB.z));return {G:at(l),k:dirOf(V(0,-g.hd.y,-g.hd.z).negate().multiplyScalar(-1)),pole:dirOf(V(.55*s,-1,-.1))}};return g}
// ---------- lunges, left leg in front. flt: short | cave | heel | lean
export const LW={zf:2.65,zr:-6.63,x:1.1,bot:[4.42,-.14]};
export function lungeW(r,mode,{pitch=[3,8],arm,neck=0,m=M0,flt='',load=false,slo=1,spine=0,dp=0,clav={},top=7.5,H1=null,front=null,rear=null}={}){let {zf,zr,x,bot}=LW;const b=m.bad,u=m.set,q=1-u,f_=m.f||0,sh=flt==='short'?2.6*f_:0,cv=flt==='cave'?b:0,hl=flt==='heel'?b:0,le=flt==='lean'?b:0,sl=slouch(load?0:q*slo),fh=(sh?16*ss(.6,1,r):0)+28*hl*ss(.3,1,r);
 if(sh){if(mode==='back'){zr+=sh;bot=[bot[0],bot[1]+sh]}else zf-=sh}let H,L_,R_;const h=ss(0,.52,r),lift=Math.sin(Math.PI*h);
 if(mode==='split'){H=V(0,lerp(top,bot[0],r),lerp(-1.1,bot[1],r));L_=()=>toe(V(x,.71,zf),1,fh,4);R_=()=>{if(!q)return toe(V(-x,.71,zr),-1,lerp(44,72,r),-2);const k=ss(.12,.92,u),f=toe(V(-x,.71,lerp(zf,zr,k)),-1,keys(k,[[0,0],[.25,30],[1,44]]),-2);f.A.y+=.8*Math.sin(Math.PI*k);return f};
  if(q){const k=ss(.05,1,u);H=V(0,keys(k,[[0,8.52],[.3,8.35],[1,7.5]]),lerp(zf-.05,-1.1,k))}}
 else if(mode==='fwd'){H=V(0,keys(r,[[0,8.52],[.25,8.2],[.52,6.95],[1,bot[0]]]),keys(r,[[0,zr],[.25,zr+2.3],[.52,-1.35],[1,bot[1]]]));
  L_=()=>{const a=lift*22-14*ss(.25,.45,r)*(1-ss(.45,.6,r));if(fh)return toe(V(x,.71,zf),1,fh,4);const f=toe(V(x,.71+lift*.95+(a<0?.14*-a/14:0),lerp(zr,zf,h)),1,0,4);f.foot.multiply(rot(X,a));return f};R_=()=>toe(V(-x,.71,zr),-1,keys(r,[[0,0],[.12,2],[.52,42],[1,72]]),-2)}
 else{H=V(0,keys(r,[[0,8.52],[.25,8.05],[.52,6.6],[1,bot[0]]]),keys(r,[[0,zf],[.25,zf-1.1],[.52,-.5+.6*sh],[1,bot[1]]]));
  L_=()=>toe(V(x,.71,zf),1,fh,4);R_=()=>{const f=toe(V(-x,.71,lerp(zf,zr,h)),-1,keys(r,[[0,0],[.2,30],[.52,48],[1,72]]),-2);f.A.y+=lift*.8;return f}}
 if(hl){H.z+=1.0*hl*ss(.3,1,r);H.y+=.12*hl}if(H1)H1(H,r);
 let st=null;if(q&&mode!=='split'){const k=ss(.25,.8,u),w=Math.sin(Math.PI*k),z0=mode==='fwd'?zr:zf;H.y-=(load?.5:.12)*(1-ss(0,.4,u))+.08*w;H.x=-.35*w;H.z-=.45*(1-k);st=()=>{const g=toe(V(x,.71,z0-1.5*(1-k)),1,20*w,4);g.A.y+=.35*w;return g}}
 const pt=lerp(...pitch,r)+sl.pitch+4*(sh?ss(.3,1,r):0)+5*hl+24*le+(load?6*(1-ss(0,.4,u)):0)+dp;
 pose({pelvis:H,pitch:pt,spine:sl.spine+spine+16*le,neck:neck+sl.neck-6*le,head:sl.head,clav:clav.L?clav:{e:0,...clav,p:(clav.p||0)+sl.p},arm,leg:(h_,s)=>({...(s>0?(st?st():L_()):R_()),pole:V((s>0?.06-.52*cv:-.03),s>0?.15:-.5,1)})});if(mode!=='split')footShadows();else liveFeet();return H}
// ---------- one leg squat on the left leg, right leg held out in front. returns hip
export const PX=.42;
export function pistol(r,m,{sh=[1,36],th=[3,99],p=[2,31],ext=[24,84],arm,cave=0,dp=0,dH=null,spine=0,neck=0,clav={},side:sd=0,twist=0,rects=[]}={}){const u=m.set,q=1-u,k=ss(.35,1,u),sl=slouch(q),H=hip(lerp(...sh,r),lerp(...th,r));H.x=-.38*k;H.y-=.02;if(dH)H.add(dH);const lx=lerp(1.0,PX,1);
 pose({pelvis:H,pitch:lerp(...p,r)+dp+sl.pitch,spine:spine+sl.spine,side:sd,twist,neck:-lerp(...p,r)*.4+neck+sl.neck,head:-lerp(...p,r)*.2+sl.head,clav:clav.L?clav:{e:0,...clav,p:(clav.p||0)+sl.p},arm,leg:(h,s)=>{if(s>0)return {...toe(V(PX,.71,0),1,0,5),pole:V(.1-.5*cave,.1,1)};
  const F=fk(h,-1,lerp(...ext,r),lerp(8,4,r),1,-4);if(k<1){const A0=V(-1.15,.71,0),A=A0.lerp(F.A,k);A.y+=.35*Math.sin(Math.PI*k);return {A,pole:V(-.05,0,1).lerp(F.pole,k),foot:rot(Y,-6).slerp(F.foot,k)}}return F}});liveFeet(rects);return H}
// ---------- suspension strap from a beam above
export function station(z,y=17.2,x=-4.4){const zz=z;bx(.6,y+.6,.6,steel,x,(y+.6)/2,zz);bx(Math.abs(x)+1.6,.6,.6,steel,x/2+.4,y+.7,zz);bx(.7,.45,5.4,steel,x,.24,zz);bx(2.4,.45,.7,steel,x,.24,zz);rod(V(x,y-1.7,zz),V(x+1.8,y+.6,zz),.2,steel);add(new THREE.TorusGeometry(.28,.07,12,30),chrome,V(0,y+.15,zz));return {an:V(0,y-.1,zz),rects:[[x,zz,.8,5.4],[x,zz,2.4,.7]]}}
// hand on a taut strap: strap length L from the anchor, arm length e from the shoulder; the lower of the two solutions
export function strapHand(S,an,L,e,x,up=false){const dx=x-S.x,ax=x-an.x,R1=Math.sqrt(Math.max(.01,e*e-dx*dx)),R2=Math.sqrt(L*L-ax*ax),d=V(0,an.y-S.y,an.z-S.z),l=d.length();const a=clamp((R1*R1-R2*R2+l*l)/(2*l),-R1,R1),h=Math.sqrt(Math.max(0,R1*R1-a*a));d.multiplyScalar(1/l);const n=V(0,-d.z,d.y);if(n.y>0!==up)n.negate();return V(x,S.y+d.y*a+n.y*h,S.z+d.z*a+n.z*h)}
// two suspension handles: straps join below the anchor. set(outArm, s)
export function trxHandles(an){return [1,-1].map(()=>{const h=link(.17,dark),a=link(.055,strapM),b=link(.055,strapM),t=link(.08,strapM);return {set(o){const k=o.k,u=an.clone().sub(o.G).normalize(),p=o.G.clone().addScaledVector(k,.62),q=o.G.clone().addScaledVector(k,-.62),j=o.G.clone().addScaledVector(u,2.0);h.set(p,q);a.set(p,j);b.set(q,j);t.set(j,an)}}})}
// ---------- landmine: bar turns about a floor pivot at z zp. dir +1: pivot in front of the figure. L = pivot to the grip point
export function landmine(zp,L,{plates=[[1.15,.42],[.97,.47]],over=.55,pl=2,pr=1.45,back=3.66}={}){const P=V(0,.75,zp),bar=group(P);bx(2.8,.3,2.2,steel,0,.15,zp);for(const s of [1,-1])bx(.22,1.0,.8,steel,.42*s,.7,zp);rod(V(-.55,.75,zp),V(.55,.75,zp),.17,chrome);add(box(.55,.55,1.1),dark,V(0,0,.35),bar);
 const E=L+over;rod(V(0,0,.6),V(0,0,E-4.1),.15,chrome,bar);const c=(r,a,b,m)=>rod(V(0,0,a),V(0,0,b),r,m,bar);c(.4,E-4.15,E-3.9,steel);c(.25,E-3.9,E,chrome);for(let i=0;i<pl;i++){const z=E-back+i*.47;c(pr,z-.2,z+.2,plate);c(pr*.85,z-.225,z+.225,dark);c(.5,z-.24,z+.24,plate)}
 return {P,L,bar,rects:[[0,zp,2.8,2.2]],aim(G){bar.quaternion.setFromUnitVectors(V(0,0,1),G.clone().sub(P).normalize())},
  at:(x,y,d)=>V(x,y,L+d).applyQuaternion(bar.quaternion).add(P),dir:()=>V(0,0,1).applyQuaternion(bar.quaternion),
  // z on the arc for a height y (the side towards the figure)
  z:y=>zp-Math.sign(zp)*Math.sqrt(Math.max(0,L*L-(y-.75)**2))}}
// both hands cupped round the end of the bar, one each side
export const cupArm=(lm,{x=.42,dd=[0,0],pole=[.45,-1,-.15]}={})=>(S,s)=>{const d=lm.dir();return {G:lm.at(.27*s,-.05,s>0?dd[0]:dd[1]),k:V(.1*s,0,0).addScaledVector(d,1).normalize(),pole:V(pole[0]*s,pole[1],pole[2]),curl:.8}};
// ---------- sandbag hugged upright against the chest
export function sandbag(){const g=group(),m=new THREE.MeshStandardMaterial({color:'#5b554a',roughness:.95}),geo=new THREE.CapsuleGeometry(1.3,2.7,18,64,12);const p=geo.attributes.position;for(let i=0;i<p.count;i++){let y=p.getY(i),x=p.getX(i),z=p.getZ(i);const a=Math.atan2(z,x),c=Math.abs(y)>1.35?(Math.abs(y)-1.35)/1.3:0,e=c?Math.pow(Math.max(0,1-c**2.6),.42)/Math.max(.02,Math.sqrt(Math.max(0,1-c*c))):1;y=c?Math.sign(y)*(1.35+c*.55):y;
  const fold=.05*Math.sin(y*4.2+1.5*Math.sin(a*2))+.045*Math.sin(3*a+y*1.7)+.03*Math.sin(7*a-y*2.3)-.07*Math.cos(y*.95)+.02,k=Math.min(e,1.6)*(1+fold);p.setXYZ(i,x*k*1.08,y+.06*Math.sin(2*a),z*k*.92)}geo.computeVertexNormals();add(geo,m,null,g);
 for(const y of [1.62,-1.62]){const o=add(new THREE.TorusGeometry(1.2,.06,10,60),dark,V(0,y,0),g);o.rotation.x=Math.PI/2;o.scale.set(1.12,.95,1)}for(const s of [1,-1])rod(V(.5*s,1.9,0),V(-.5*s,1.9,0),.09,dark,g);return g}
// arms wrapped round the bag at c (chest frame): each hand lies on the far front of it
export const hugArm=c=>(S,s)=>{const f=V(-.93*s,-.14,.34).normalize(),pm=V(-.30*s,0,-1);pm.addScaledVector(f,-pm.dot(f)).normalize();const k=pm.clone().cross(f).multiplyScalar(s);return {G:at(V(c.x-.12*s,c.y+(s>0?.42:-.42),c.z+1.62)),f:dirOf(f),k:dirOf(k),pole:dirOf(V(1*s,-.55,-.1)),curl:.3}};
// ---------- bands
export const bandPair=()=>[link(.09,bandM),link(.09,bandM)];
// flat band under both shoes and the piece between them
export function underFeet(x,z=.55){const g=box(1,.07,.55,.02),o=add(g,bandM,V(0,.05,z));o.scale.x=2*x;return o}
// ---------- power rack parts: uprights at x, hooks at height hk, pins at height pn
export function rack({x=5.55,z0=-2.4,z1=2.4,h=17,pn=null,hk=null}={}){for(const s of [1,-1]){for(const z of [z0,z1])bx(.55,h,.55,steel,x*s,h/2,z);bx(.55,.5,z1-z0+1.6,steel,x*s,.25,(z0+z1)/2);bx(.5,.5,z1-z0,steel,x*s,h-.25,(z0+z1)/2);if(pn!=null){rod(V(x*s,pn,z0-.5),V(x*s,pn,z1+.5),.2,chrome);for(const z of [z0,z1])bx(.68,.5,.68,dark,x*s,pn,z)}}
 bx(2*x,.5,.5,steel,0,h-.25,z0);bx(2*x,.4,.5,steel,0,.25,z0);return {rects:[[x,(z0+z1)/2,.6,z1-z0+1.6],[-x,(z0+z1)/2,.6,z1-z0+1.6],[0,z0,2*x,.5]]}}
// ---------- chain that hangs from the bar on a strap and piles up on the floor
export function chain(x,{lead=7.4,len=8.6,pitch=.46}={}){const n=Math.round(len/pitch),st=link(.09,steel),L=[];const geo=new THREE.TorusGeometry(.2,.062,8,20);geo.scale(1,1.45,1);for(let i=0;i<n;i++)L.push(add(geo,steel));const pf=e=>{const a=e*1.55+.6,R=.42+.22*Math.sin(e*.9);return V(x+R*Math.cos(a),.1+.045*e,R*Math.sin(a))};const qz=rot(X,90);
 return {set(c){const top=c.y-lead,zz=y=>c.z*Math.max(0,y)/c.y;st.set(V(x,c.y,c.z),V(x,top+.15,zz(top)));const h=top;L.forEach((o,i)=>{const d=(i+.5)*pitch;const e=len-d;if(d<h-.1){o.position.set(x,top-d,zz(top-d));o.quaternion.copy(rot(Y,i%2?90:0))}else{const p=pf(e),p2=pf(e+.1),k=clamp((d-h+.1)/.6),a=Math.atan2(p2.x-p.x,p2.z-p.z)/D;o.position.copy(p);o.position.x=lerp(x,p.x,k);o.position.z=lerp(0,p.z,k);o.quaternion.copy(rot(Y,a).multiply(qz).multiply(rot(Y,i%2?55:-35)))}})}}}
// ---------- leg press with free foot width, knee direction and mistakes (copy of legPress in _i_legs with kp, kpf = knee pole now and in the mistake)
export function legPressW({b=-.25,x=1.75,x0=null,yaw=7,trav=[7.45,4.15],kp=.32,kpf=null,...ex}){const c=Math.SQRT1_2,d=V(0,c,c),n=V(0,c,-c),Hy=3.35,sled=group(),P=(x,a,b)=>V(x,0,0).addScaledVector(d,a).addScaledVector(n,b);
 const S=(w,h,t,x,a,b,m,rr)=>{const o=add(box(w,h,t,rr),m,P(x,a,b),sled);o.quaternion.copy(rot(X,-45));return o};
 S(6.4,5.8,.35,0,.2,.7,steel,.1);for(let i=0;i<8;i++)S(5.8,.12,.42,0,.19,-1.8+i*.72,dark,.04);
 for(const s of [1,-1]){S(.5,1.0,3.4,2.95*s,1.9,-2.6,steel);rod(P(2.4*s,3.1,.4),P(4.7*s,3.1,.4),.2,chrome,sled);S(.45,4.0,.45,2.6*s,3.1,-1.0,steel);S(.45,.45,3.2,2.6*s,1.6,2.2,steel);for(let i=0;i<2;i++){cyl(1.8,.4,plate,sled,P((3.35+i*.46)*s,3.1,.4));cyl(1.5,.44,dark,sled,P((3.35+i*.46)*s,3.1,.4))}}
 const rail=a=>V(0,Hy,.2).addScaledVector(d,a).addScaledVector(n,-3.0);
 for(const s of [1,-1]){const a=rail(1.1),e=rail(13.2);a.x=e.x=2.95*s;rod(a,e,.2,chrome);const f=e.clone();f.y=.3;rod(e,f,.28,steel);rod(V(2.95*s,.3,-3.4),V(2.95*s,.3,e.z),.28,steel);const lo=a.clone();lo.y=.3;rod(a,lo,.24,steel)}
 {const e=rail(13.2);rod(V(-2.95,e.y,e.z),V(2.95,e.y,e.z),.24,steel);rod(V(-2.95,.3,e.z),V(2.95,.3,e.z),.28,steel);rod(V(-2.95,.3,-3.4),V(2.95,.3,-3.4),.28,steel)}
 const REC=-52,q=rot(X,REC),bd=V(0,1,0).applyQuaternion(q),bn=V(0,0,1).applyQuaternion(q),back=pad(3.1,7.6,.6,0,0,0);back.quaternion.copy(q);back.position.copy(V(0,Hy,0)).addScaledVector(bd,3.6).addScaledVector(bn,-1.46);
 const seat=pad(3.1,2.6,.6,0,2.05,.35);seat.quaternion.copy(rot(X,-72));rod(V(0,.3,-3.4),V(0,Hy,0).addScaledVector(bd,5.2).addScaledVector(bn,-1.8),.28,steel);rod(V(0,.3,.2),V(0,1.75,.3),.35,steel);rod(V(0,.3,-3.4),V(0,.3,2),.3,steel);
 for(const s of [1,-1]){rod(V(1.2*s,1.95,-.1),V(2.75*s,2.3,-.35),.15,steel);rod(V(2.75*s,2.55,-1.0).add(V(0,-.19,-.73)),V(2.75*s,2.55,-1.0).add(V(0,.19,.73)),.17,dark)}const base=rot(X,-135);
 start({first:'lower',cam:[34,13,9],cam2:[-30,17,14],setup:{cam:[34,13,9]},rects:[[2.95,3.2,.5,13.5],[-2.95,3.2,.5,13.5],[0,-.8,.6,5.5]],...ex,update(r,m){const w=m.bad,Q_=1-m.set,t=lerp(...trav,r);
  pose({pelvis:V(0,Hy,0),pitch:REC+27*Q_,spine:8*Q_,neck:16-8*Q_,head:8,clav:{e:-2},arm:(S,s)=>({G:V(2.75*s,2.55,-1.0),f:V(0,-1,.25),k:V(0,.25,1),pole:V(.8*s,-.2,-1)}),
   leg:(H,s)=>{const g=stepK(m.set,s,[[.35,.65],[.65,.95]],.4);return {A:V(lerp(x0??x,x,g.k)*s,Hy,0).addScaledVector(d,t-g.y).addScaledVector(n,lerp(-.35,b,g.k)),pole:V(lerp(kp,kpf??kp,w)*s,1,-.7),foot:base.clone().multiply(rot(Y,s*yaw))}}});
  sled.position.copy(V(0,Hy,0).addScaledVector(d,t+.71+.16).addScaledVector(n,.30))}})}
// ---------- barbell / dumbbell thruster: r > 0 squat depth, r < 0 press height
const RT=[[0,0],[.05,0],[.90,1],[.97,1],[1.40,0],[1.72,-1],[1.88,-1],[2.28,0],[2.35,0]];
export const thrustPhase=t=>t>=4.7||t<=0?0:keys(t%2.35,RT);
export const thrustFault=seq([[0,1,.95],[1,1,.1],[1,0,.6,0,.6],[0,0,1.0,1,1],[0,-1,1.25,1,1],[-1,-1,.2,1,1],[-1,0,.55,1,0],[0,0,.15],[0,1,.85],[1,1,.08],[1,-.02,.46],[-.02,-1,.34],[-1,-1,.2],[-1,0,.5],[0,0,.06]]);
export function thrusterPose(r,m,armAt,o={}){const d=Math.max(0,r),u=Math.max(0,-r),b=m.bad*Math.max(ss(0,.5,u),1-d*3>0?.35:0);
 return sq(d,{...m,set:o.stay?1:m.set},{x:1.8,yaw:16,kp:.36,sh:[1,34],th:[3,96],p:[1,13],slo:o.slo||0,dip:o.dip||0,dp:-1*u-6*b,spine:-9*b*u,neck:lerp(0,-6,d)-14*Math.sin(Math.PI*Math.min(1,u*1.4))+2*u,head:-4*Math.sin(Math.PI*u),clav:{e:lerp(2,11,u),p:lerp(9,-1,u)},...o.sq,arm:(S,s)=>armAt(S,s,u,d,b)})}
// ---------- landmine squat: whole body leans to stay on the arc. C = chest-frame point of the grip
export function onArc(lm,C,f,n=5){let dz=0;for(let i=0;i<n;i++){f(dz);const c=at(C);dz+=lm.z(c.y)-c.z}f(dz);lm.aim(at(C));return dz}
// ---------- V-squat / leverage squat: shoulder pads on two long arms that turn on a shaft behind; uprights lean in towards the top
export {fkArm} from './_l_kb.js';
// ---------- cross lines on the floor for tracking shots: set(d) = distance the ground has moved towards +z
const flo=scene.children.find(o=>o.isMesh&&o.geometry.type==='PlaneGeometry');
export function groundLines(GAP,{z0=-12,n=9,w=6.6,fade=[-11,-7,15,20]}={}){const L=[...Array(n)].map(()=>{const m=new THREE.MeshBasicMaterial({color:'#000',transparent:true,depthWrite:false,toneMapped:false}),o=new THREE.Mesh(new THREE.PlaneGeometry(w,.16),m);o.rotation.x=-Math.PI/2;o.userData.nofit=1;o.onBeforeRender=()=>{m.opacity=Math.min(.6,flo.material.opacity*1.2)*o.userData.k};scene.add(o);return o});
 return {set(d){L.forEach((o,i)=>{const T=n*GAP,z=(((i*GAP+d)%T)+T)%T+z0;o.position.set(0,.008,z);o.userData.k=ss(fade[0],fade[1],z)*(1-ss(fade[2],fade[3],z))})}}}
// ---------- walking lunge seen from a camera that travels along: left lunge, then right lunge, always through to the next step. r 0..1 = both
export const WS=LW.zf-LW.zr;
const wt=v=>v<.46?['fwd',ss(.02,.46,v)]:v<.52?['back',1]:['back',1-ss(.52,.98,v)];
export function walkLunge(r,m,lines,{pitch=[5,8],arm,neck=-4,clav={},load=true}={}){const h=r>=1?0:r*2,sd=h<1?1:-1,v=h%1,[mode,k]=wt(v),b=m.bad,sh=2.6*(m.f||0),u=m.set,q=1-u;let {zf,zr,x,bot}=LW;zf-=sh*(mode==='fwd'?1:0);const lift=ss(0,.52,k),up=Math.sin(Math.PI*lift),fh=sh?16*ss(.6,1,k):0;let H,F,R;
 if(mode==='fwd'){H=V(0,keys(k,[[0,8.52],[.25,8.2],[.52,6.95],[1,bot[0]]]),keys(k,[[0,zr],[.25,zr+2.3],[.52,-1.35],[1,bot[1]]]));F=()=>{const a=up*22-14*ss(.25,.45,k)*(1-ss(.45,.6,k));if(fh)return toe(V(x*sd,.71,zf),sd,fh,4*sd);const f=toe(V(x*sd,.71+up*.95+(a<0?.14*-a/14:0),lerp(zr,zf,lift)),sd,0,4*sd);f.foot.multiply(rot(X,a));return f};R=()=>toe(V(-x*sd,.71,zr),-sd,keys(k,[[0,0],[.12,2],[.52,42],[1,72]]),-2*sd)}
 else{H=V(0,keys(k,[[0,8.52],[.25,8.05],[.52,6.6],[1,bot[0]]]),keys(k,[[0,zf],[.25,zf-1.1],[.52,-.5],[1,bot[1]]]));F=()=>toe(V(x*sd,.71,zf),sd,0,4*sd);R=()=>{const f=toe(V(-x*sd,.71,lerp(zf,zr,lift)),-sd,keys(k,[[0,0],[.2,30],[.52,48],[1,72]]),-2*sd);f.A.y+=up*.8;return f}}
 const Z=H.z;H.z=0;let L0=null;if(q){const w=ss(.25,.8,u),n=Math.sin(Math.PI*w);H.y-=(load?.5:.12)*(1-ss(0,.4,u))+.08*n;H.x=-.35*n;H.z-=.45*(1-w);L0=()=>{const g=toe(V(x,.71,-1.5*(1-w)),1,20*n,4);g.A.y+=.35*n;return g}}
 lines.set(-(Z-zr+(sd<0?WS:0)));
 pose({pelvis:H,pitch:lerp(...pitch,k)+4*(sh?ss(.3,1,k):0)+(load?6*(1-ss(0,.4,u)):0),neck,clav:{e:4,p:-10,...clav},arm,leg:(h_,s)=>{if(L0&&s>0)return {...L0(),pole:V(.06,.15,1)};const f=s===sd?F():R();f.A.z-=Z;return {...f,pole:V(s===sd?.06*s:.03*s,s===sd?.15:-.5,1)}}});footShadows()}
export const walkPhase=t=>{const u=(t-.1)/4.5;return u<=0||u>=1?0:u};
// short step, back to the start, then a full step
export const walkFault=u=>u<.24?[.245*ss(0,.24,u)*1,ss(.12,.22,u),1]:u<.36?[.245,1,1]:u<.52?[.245*(1-ss(.36,.52,u)),1-ss(.40,.51,u),1]:u<.72?[.245*ss(.54,.72,u),0,0]:u<.77?[.245,0,0]:[.245*(1-ss(.77,.98,u)),0,0];
