import {within,hinge,reach,start,pose,V,D,lerp,barbell,box,add,rod,steel,chrome,dark,hipAt,stand,trunk,front} from './_h_pull.js';
let y0=0;const BZ=2.15,X=5.3,TOP=19.5,P=61,bar=barbell({plates:[[2.0,.42]],half:8.6,grip:6.3});
for(const s of [1,-1]){add(box(.75,1.5,.75),dark,V(X*s,0,0),bar);rod(V(X*s,.5,BZ),V(X*s,TOP,BZ),.17,chrome);add(box(.65,TOP,.8),steel,V(X*s,TOP/2,BZ+1.6));add(box(.8,.5,7.4),steel,V(X*s,.26,1.4));add(box(.65,.5,2.6),steel,V(X*s,TOP,BZ+.7));
 for(let i=0;i<7;i++)rod(V(X*s,4+i*1.9,BZ+1.25),V(X*s,4+i*1.9,BZ+.8),.1,chrome)}
add(box(2*X,.5,.6),steel,V(0,TOP,BZ+1.6));add(box(2*X,.5,.6),steel,V(0,.26,4.7));
start({primary:'back',secondary:['biceps'],cam:[21,14,-28],cam2:[-24,8,-26],setup:{cam:[27,7,-24]},fault:{red:['traps','lower_back']},rects:[[X,1.4,.8,7.4],[-X,1.4,.8,7.4],[0,4.7,10.6,.6]],update(r,m){const b=m.bad,q=1-m.set;
 const Ho=hipAt(36,9),n=1.36,d=(BZ-Ho.z-n*Math.cos(P*D))/Math.sin(P*D),yT=Ho.y+d*Math.cos(P*D)-n*Math.sin(P*D),{H,p}=hinge(36,9,P,b,q);let y;
 pose({pelvis:H,pitch:p,neck:-10*(1-q),head:-8*(1-q)*(1-b),clav:{e:lerp(0,-2,r)+16*b,p:lerp(6,-13,r)*(1-.8*b)},
  arm:(S,s)=>{y=lerp(S.y-5.8,yT,r);if(b)y=lerp(y,8.75,b);if(q>0)y=y0;else if(!b&&r===0)y0=y;return within(reach({G:V(2.7*s,y,BZ),k:V(-s,0,0),pole:V(.55*s,lerp(.1,.7,r),-1)},q,{G:V(S.x+.5*s,S.y-5.7,S.z+.6),k:V(-.3*s,0,1)}),S,q)},leg:stand(1.4)});
 bar.position.set(0,y,BZ)}});
