import {start,box,add,steel,dark,V,lerp,pose,bench,legsBench,barbell,vAtStart,VA,reachY} from './_wL.js';
// the bar rests on the rack pins just above the chest and starts every rep from there
const Y0=7.3,Z0=-3.55,bn=bench({y:4.4,z0:1.0,z1:-7.6}),bar=barbell({plates:[[2.0,.45]],half:9.6}),rects=[];
// half rack: two uprights behind the head, long safety arms that carry the bar
for(const s of [1,-1]){const x=5.2*s,z=-7.4;add(box(.6,13.5,.7),steel,V(x,6.75,z));add(box(.75,.45,8.6),steel,V(x,.24,z+2.6));add(box(.3,.75,6.9,.05),steel,V(x,Y0-.52,z+3.4));add(box(.34,.1,6.7),dark,V(x,Y0-.14-.05,z+3.4));add(box(.78,1.4,.9),dark,V(x,Y0-.6,z));add(box(.34,.55,.2),steel,V(x,Y0-.1,z+6.85));for(let i=0;i<7;i++)add(box(.62,.16,.72),dark,V(x,1.6+i*1.75,z));rects.push([x,z+2.6,.75,8.6])}add(box(10.4,.5,.6),steel,V(0,13.3,-7.4));add(box(10.4,.45,.6),steel,V(0,.24,-7.7));
start({primary:'triceps',secondary:['chest','front_delts'],first:'lift',cam:[25,10,20],cam2:[-25,11,19],setup:{cam:[-24,14,20]},follow:0,fault:{red:['shoulders','upper_back'],cam:[14,24,22],phase:vAtStart(.5)},rects:[...bn.rects,...rects],update(r,M){const x=M.bad,j=1-M.set,G=V(0,lerp(Y0,11.2,r),lerp(Z0,-5.2,r));
 // mistake: nothing reset between reps, shoulders loose and rolled forward, elbows drifting out
 pose({pelvis:V(0,5.62,0),pitch:-90,neck:4+9*x,clav:{e:-3+13*x,p:-6+15*x},arm:(S,s)=>VA.grab({G:V(2.6*s,G.y+.22*x*r*s,G.z-.5*x*r),k:V(-s,0,0),pole:V(s*(.55+1.4*x),-1+.55*x,.8-.8*x)},s,j,V(2.7,7.4,-1.6),V(.4,.9,.3)),leg:legsBench()});bar.position.copy(G).add(V(0,0,-.5*x*r));bar.rotation.z=Math.atan2(.22*x*r,2.6)}});
