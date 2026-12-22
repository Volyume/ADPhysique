"""python3 wC_look.py out.png '[["id","seg",t,r|null,[dx,dy,dz],zoom,[tx,ty,tz]|null],...]' close-ups in a video state"""
import sys,json
out,specs=sys.argv[1],json.loads(sys.argv[2]);sys.argv=['vrun.py','none']
exec(open('/home/claude/w/vrun.py').read().split("if __name__=='__main__'")[0])
os.nice(10)
with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
    fs=[];cur=None
    for j,(slug,seg,t,r,d,z,tg) in enumerate(specs):
        if slug!=cur:
            g=openv(b,slug);g.evaluate('o=>vinit(o)',{'s':6,'a':3.7,'l':3.7,'m':6,'mot':3});cur=slug
        u=g.evaluate(f"(()=>{{vshot('{seg}',{int(t*30)},['dark']);const q=vstate('{seg}',{t});return still({'q.r' if r is None else r},{json.dumps(d)},'dark',{z},{json.dumps(tg)})}})()")
        f=f'chk/_w{os.getpid()}{j}.jpg';open(f,'wb').write(D(u));fs.append(f)
    n=len(fs);c=min(4,n)
    from PIL import Image
    im=[Image.open(f).resize((560,560)) for f in fs];W=Image.new('RGB',(560*c,560*((n+c-1)//c)))
    for i,x in enumerate(im): W.paste(x,(560*(i%c),560*(i//c)))
    W.save(out);[os.remove(f) for f in fs]
