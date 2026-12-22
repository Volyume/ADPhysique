"""python3 zoom.py out.png '[["slug",r,[dx,dy,dz],"dark",zoom,[tx,ty,tz]],...]'  close-ups"""
import sys,json;A=sys.argv[:];sys.argv=['run.py','none']
exec(open('run.py').read().split('with sync_playwright')[0])
with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']);fs=[]
    for i,v in enumerate(json.loads(A[2])):
        g=open_ex(b,v[0]);f=f'chk/_z{os.getpid()}_{i}.jpg';open(f,'wb').write(D(g.evaluate('a=>still(...a)',v[1:])));fs.append(f);g.close()
n=len(fs);subprocess.run(['ffmpeg','-y','-loglevel','error']+sum([['-i',f] for f in fs],[])+['-filter_complex',''.join(f'[{i}]scale=640:-1[a{i}];' for i in range(n))+''.join(f'[a{i}]' for i in range(n))+(f'xstack=inputs={n}:fill=black:layout='+'|'.join(f'{(i%3)*640}_{(i//3)*640}' for i in range(n)) if n>1 else 'null'),A[1]],check=True);[os.remove(f) for f in fs]
