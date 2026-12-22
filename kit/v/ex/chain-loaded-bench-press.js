import {benchBar,barbell,chains,seq,keepAmber} from './_wB.js';
keepAmber({0:'1.',5:'.4'});
const bar=barbell({plates:[[2.25,.42]],half:10.4}),ch=chains([8.1,-8.1]);
benchBar(bar,{cam:[23,17,22],cam2:[-22,12,24],scam:[-25,15,22],fault:{red:['triceps','chest'],dim:0,cam:[21,19,21],phase:seq([[0,1,1.6,0,0],[1,.36,.9,0,.4],[.36,.30,.9,.4,1],[.30,.33,.4,1,1],[.33,.29,.4,1,1],[.29,0,.9,1,0],[0,0,.2,0,0],[0,1,1.4,0,0],[1,1,.15,0,0],[1,0,1.0,0,0]])}},G=>ch(G));
