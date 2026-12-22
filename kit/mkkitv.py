import os,sys
OUT=sys.argv[1] if len(sys.argv)>1 else 'v/kit.js'
os.chdir('/home/claude/w')
open('v/kit.tmp','w').write(''.join(open(f).read() for f in ['kitv_top.js','kit_pose.js','kit_shoes.js','kit_mats.js','kitv_mrt.js','kitv_end.js']));os.replace('v/kit.tmp',OUT)
