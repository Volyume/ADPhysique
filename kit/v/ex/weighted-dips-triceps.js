import {dip,V,box,add,rod,steel,chrome,dark,dipBelt} from './_wL.js';
const Y=10.6,X=2.75,belt=dipBelt();
for(const s of [1,-1]){rod(V(X*s,Y,-3.4),V(X*s,Y,3.4),.17,chrome);rod(V(X*s,Y,-1.1),V(X*s,Y,1.5),.2,dark);for(const z of [-3.2,3.2])add(box(.5,Y,.5),steel,V(X*s,Y/2,z));add(box(.7,.42,8.6),steel,V(X*s,.23,0))}
add(box(5.5,.45,.6),steel,V(0,.24,3.9));add(box(5.5,.45,.5),steel,V(0,1.6,3.2));
dip({Y,X,p:[4,14],cam:[25,6,-24],cam2:[30,6,17],setup:{cam:[30,6,17]},fault:{red:['chest','shoulders'],cam:[34,5,-10]},rects:[[X,0,.7,8.6],[-X,0,.7,8.6],[0,3.9,5.5,.6]]},({P,x,r})=>belt.set({H:P.pelvis,pt:P.pitch},0));
