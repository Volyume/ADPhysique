# timelines of finished videos: python3 tl.py out.png ids..
import sys,subprocess
out,ids=sys.argv[1],sys.argv[2:];a=[]
for i in ids:
    f=f'/tmp/tl_{i}.png';subprocess.run(['ffmpeg','-y','-loglevel','error','-i',f'v2/{i}-light.mp4' if len(i)%2 else f'v2/{i}-dark.mp4','-vf','fps=1/1.7,scale=150:-1,tile=13x1','-frames:v','1',f],check=True);a+=['-i',f]
subprocess.run(['ffmpeg','-y','-loglevel','error',*a,'-filter_complex',f'vstack=inputs={len(ids)}' if len(ids)>1 else 'null','-frames:v','1',out],check=True)
