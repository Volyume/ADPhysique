import {benchX,barbell} from './_wH.js';
// palms towards the face, thumbs outside, elbows close to the ribs
benchX(barbell(),{gx:2.75,topY:11.2,topZ:-5.2,yb:6.95,zb:-3.55,k:[1,0,0],pole0:[.55,-1,.75],pole1:[.45,-1,.9],cam:[21,19,23],cam2:[-22,17,23],setup:{cam:[-25,17,22]},rects:[],bad:x=>({pole:[.75*x,.12*x,-.6*x]}),fault:{red:['shoulders','elbows'],cam:[14,25,23]}});
