import {benchX,barbell,pausePh,seq,keepAmber} from './_wH.js';
keepAmber({0:'1.',5:'.4'});
// the bar stops and hovers just above the chest
benchX(barbell(),{yb:7.62,reps:1.15,phase:pausePh(1.35,1.2,.95),cam:[23,13,20],cam2:[-22,19,21],setup:{cam:[-25,17,22]},bad:x=>({y:-.70*x,p:8*x,e:2*x,pole:[0,.4*x,-.4*x]}),
 fault:{red:['chest','triceps'],dim:0,cam:[21,13,23],phase:seq([[0,1,1.5,0,0],[1,1,.5,0,0],[1,1,.6,0,1],[1,1,1.0,1,1],[1,1,.7,1,0],[1,1,.6,0,0],[1,0,1.1,0,0],[0,0,.15,0,0]])}});
