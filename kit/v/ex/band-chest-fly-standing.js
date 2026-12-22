import {start,pose,V,lerp,box,add,rod,steel,dark,out,bandLink,bandGrip,along,sweep,split} from './_wB.js';
// two uprights of a rack behind the lifter; one band runs round both and forward to the hands
const X=6.6,Z=-5.6,Y=12.6,b=[1,-1].map(()=>bandLink(.5,.09)),g=[1,-1].map(()=>bandGrip()),bk=bandLink(.5,.09);
for(const s of [1,-1]){add(box(.7,17.5,.7),steel,V(X*s,8.75,Z));add(box(.9,.42,4.4),steel,V(X*s,.23,Z))}add(box(2*X,.5,.7),steel,V(0,17.3,Z));add(box(2*X,.4,.6),steel,V(0,.24,Z-1.5));
bk.set(V(-X-.4,Y,Z-.42),V(X+.4,Y,Z-.42),V(0,0,1));const sd=[1,-1].map(s=>{const o=bandLink(.5,.09);o.set(V(s*(X+.42),Y,Z-.45),V(s*(X+.42),Y,Z+.45),V(1,0,0));return o});
const arm=sweep(V(.94,-.09,.08),V(-.27,-.10,.95),5.7);
start({primary:'chest',secondary:['front_delts'],first:'lift',cam:[10,7,37],cam2:[-26,9,26],setup:{cam:[-26,9,26]},fault:{red:['elbows','biceps']},follow:0,rects:[[X,Z,.9,4.4],[-X,Z,.9,4.4],[0,Z-1.5,2*X,.6]],update(r,M){const x=M.bad,j=1-M.set;
 pose({pelvis:V(0,8.28-.12*j,-.1-.5*j),pitch:7-5*j,spine:4*j,neck:-3,clav:{e:-1,p:lerp(-8,7,r)},arm:(S,s)=>arm(S,s,r,-.25,1-.24*j-.34*x),leg:split()});
 [1,-1].forEach((s,i)=>{const o=out[s>0?'L':'R'];b[i].set(V(s*(X+.42),Y,Z+.4),o.G.clone().addScaledVector(o.k,.1),V(1,0,0));along(g[i],o.G,o.k)})}});
