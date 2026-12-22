import {closePress,barbell,reachY,V,D,DIM,seq,pausePh} from './_wL.js';
import {layY,headRest} from './_f_glutes_core_neck.js';
const H=V(0,layY(-90),0),h=headRest(H,-90),GX=2.05,EY=.52;
// upper arms come to rest on the floor beside the ribs, forearms upright. mistake: elbows slide out wide at the bottom
closePress({b:{P:H,pt:-90,rects:[[0,-2.6,3.4,6.2],[0,-6.7,1.5,2.2]]},bar:barbell({plates:[[2.0,.45]],half:9.6}),gx:GX,rk:[5.4,-7.4],G0:[2.6,3.4,-2.6],neck:h.neck,head:h.head,p:-4,leg:(q,s)=>({A:V(1.5*s,.71,4.5),pole:V(.12*s,1,.4)}),cam:[26,11,20],cam2:[-26,12,18],setup:{cam:[-26,12,18]},reps:1.15,phase:pausePh(1.5,.65,1.05),
 fault:{red:['elbows','shoulders'],cam:[13,24,21],phase:seq([[0,1,1.4,0,0],[1,1,.7,0,1],[1,1,1.1,1,1],[1,1,.8,1,0],[1,1,.3,0,0],[1,0,1.2,0,0],[0,0,.15,0,0]])},
 top:S=>[S.y+reachY(.12,.2),S.z+.2],bot:S=>[EY+DIM.LF+DIM.GR-.04,S.z+Math.sqrt(DIM.LUP**2-(S.y-EY)**2-.05)+DIM.GP*.9],pole:[.22,-.9,.8],bad:[1.6,-.55,.1]});
