import {benchX,barbell,seq} from './_wH.js';
// bar comes down to the collarbone, elbows straight out from the shoulders. mistake: too heavy, the shoulders roll up and the bar stalls and tips
benchX(barbell(),{gx:4.35,rx:5.75,topY:10.85,topZ:-5.35,yb:6.75,zb:-5.25,pole0:[1,-.9,.2],pole1:[1,-.8,.02],cam:[18,22,21],cam2:[-22,15,22],setup:{cam:[-25,17,22]},rects:[],bad:(x,r)=>({tip:.42*x,e:9*x,p:15*x,z:.35*x}),
 fault:{red:['shoulders'],cam:[10,29,16],phase:seq([[0,1,1.4,0,0],[1,.45,.9,.0,1],[.45,.40,.6,1,1],[.40,.45,.5,1,1],[.45,.45,.5,1,0],[.45,0,.8,0,0],[0,0,.2,0,0]])}});
