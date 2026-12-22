import {dip,V,box,add,rod,steel,chrome,dark,vinyl} from './_wL.js';
// dip station: tall frame in front, two handles towards the lifter, a step to climb up from
const Y=10.4,X=2.75,Z=5.4,ST=1.4;
for(const s of [1,-1]){add(box(.65,17.5,.8),steel,V(X*s,8.75,Z));add(box(.75,.45,9.6),steel,V(X*s,.24,.4));rod(V(X*s,Y,Z),V(X*s,Y,-1.5),.19,chrome);rod(V(X*s,Y,-1.45),V(X*s,Y,1.5),.23,dark);rod(V(X*s,Y-.1,1.9),V(X*s,Y-3.8,Z-.3),.2,steel);rod(V(1.5*s,.4,.3),V(1.5*s,ST-.2,.3),.2,steel);add(box(.3,.3,Z-.6),steel,V(1.5*s,ST-.3,(Z+.4)/2))}
add(box(2*X,.5,.7),steel,V(0,17.4,Z));add(box(2*X,.5,.6),steel,V(0,Y+.0,Z));add(box(2*X,.4,.6),steel,V(0,ST-.3,Z));add(box(2*X,.45,.7),steel,V(0,.24,-4.1));add(box(2*X,.45,.7),steel,V(0,.24,Z+.6));
add(box(3.9,.28,2.6,.06),dark,V(0,ST-.14,.35));
dip({Y,X,floor:ST,fault:{red:['chest','shoulders'],cam:[34,6,-10]},rects:[[X,.4,.75,9.6],[-X,.4,.75,9.6],[0,-4.1,5.5,.7],[0,Z+.6,5.5,.7],[0,.35,3.9,2.6]]});
