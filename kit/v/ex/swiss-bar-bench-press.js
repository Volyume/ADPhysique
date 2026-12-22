import {benchX,swissBar,D} from './_wH.js';
const w=x=>[Math.sin(46*D*x),Math.cos(46*D*x),0];
benchX(swissBar(2.55),{gx:2.55,topY:11.3,yb:7.02,zb:-4.05,k:[0,0,-1],pole0:[.8,-1,.85],pole1:[.7,-1,.85],cam:[22,20,21],cam2:[-22,17,23],setup:{cam:[-25,17,22]},bad:x=>x?{f:w(x),pole:[.3*x,.2*x,0]}:{},fault:{red:['wrists'],cam:[15,24,22]}});
