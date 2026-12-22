import {hold,ss} from './_wD2.js';
// goes from an ordinary plank into the full-body squeeze: hips tucked under, glutes tight, fists pulling back
hold({fist:1,squeeze:1,secondary:['glutes'],cam:[29,4,-15],cam2:[27,1,20],setup:{cam:[27,1,20]},follow:0,phase:t=>t<=0||t>=4.6?0:t<1.0?ss(0,1,t):t<3.6?1-.04*Math.sin(Math.PI*(t-1)/.65)**2:1-ss(3.6,4.6,t),
 fault:{red:['lower_back','glutes'],cam:[33,5,-8],phase:u=>u<.16?[ss(0,.16,u),0,0]:u<.26?[1,0,0]:u<.42?[1,ss(.26,.42,u),1]:u<.58?[1,1,1]:u<.72?[1,1-ss(.58,.72,u),1]:u<.84?[1,0,0]:[1-ss(.84,.98,u),0,0]}});
