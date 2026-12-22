import {start,pose,V,D,lerp,barbell,box,add,rod,steel,chrome,dark,hipAt,stand,trunk,front} from './_h_pull.js';
const BZ=2.15,X=5.3,TOP=19.5,P=61,bar=barbell({plates:[[2.0,.42]],half:8.6,grip:6.3});
for(const s of [1,-1]){add(box(.75,1.5,.75),dark,V(X*s,0,0),bar);rod(V(X*s,.5,BZ),V(X*s,TOP,BZ),.17,chrome);add(box(.65,TOP,.8),steel,V(X*s,TOP/2,BZ+1.6));add(box(.8,.5,7.4),steel,V(X*s,.26,1.4));add(box(.65,.5,2.6),steel,V(X*s,TOP,BZ+.7));
 for(let i=0;i<7;i++)rod(V(X*s,4+i*1.9,BZ+1.25),V(X*s,4+i*1.9,BZ+.8),.1,chrome)}
add(box(2*X,.5,.6),steel,V(0,TOP,BZ+1.6));add(box(2*X,.5,.6),steel,V(0,.26,4.7));
start({primary:'back',secondary:['biceps'],cam:[21,14,-28],rects:[[X,1.4,.8,7.4],[-X,1.4,.8,7.4],[0,4.7,10.6,.6]],update(r){
 const H=hipAt(36,9),n=1.36,d=(BZ-H.z-n*Math.cos(P*D))/Math.sin(P*D),yT=H.y+d*Math.cos(P*D)-n*Math.sin(P*D);let y;
 pose({pelvis:H,pitch:P,neck:-10,head:-8,clav:{e:lerp(0,-2,r),p:lerp(6,-13,r)},
  arm:(S,s)=>{y=lerp(S.y-5.8,yT,r);return {G:V(2.7*s,y,BZ),k:V(-s,0,0),pole:V(.55*s,lerp(.1,.7,r),-1)}},leg:stand(1.4)});
 bar.position.set(0,y,BZ)}});
