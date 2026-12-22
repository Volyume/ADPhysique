import numpy as np, json, re, bpy
D='/home/claude/dl/'; T=D+'mh/makehuman/data/targets/'
V=[];F=[];g=''
for l in open(D+'base.obj'):
    if l.startswith('v '): V.append([float(x) for x in l.split()[1:4]])
    elif l.startswith('g '): g=l.split()[1]
    elif l.startswith('f '): F.append((g,[int(p.split('/')[0])-1 for p in l.split()[1:]]))
V=np.array(V)
def add(p,w):
    for l in open(T+p):
        if l[0]=='#' or not l.strip(): continue
        a=l.split(); V[int(a[0])]+=w*np.array([float(x) for x in a[1:4]])
M='macrodetails/'
add(M+'caucasian-male-young.target',1)
add(M+'universal-male-young-maxmuscle-averageweight.target',.85)
add(M+'universal-male-young-averagemuscle-averageweight.target',.15)
add(M+'proportions/male-young-maxmuscle-averageweight-idealproportions.target',.8)
add('torso/torso-vshape-incr.target',.45)
for s in 'lr': add(f'armslegs/{s}-upperarm-shoulder-muscle-incr.target',.55)
sk=json.load(open(D+'default.mhskel')); W=json.load(open(D+'default_weights.mhw'))['weights']
J={k:V[v].mean(0) for k,v in sk['joints'].items()}
names=[];
def visit(b):
    names.append(b)
    for c,v in sk['bones'].items():
        if v['parent']==b: visit(c)
visit('root')
bones=[dict(name=b,parent=names.index(sk['bones'][b]['parent']) if sk['bones'][b]['parent'] else -1,head=J[sk['bones'][b]['head']].tolist(),tail=J[sk['bones'][b]['tail']].tolist()) for b in names]
import collections; print(collections.Counter(g for g,_ in F if 'joint' not in g))
out={'bones':bones}
def build(groups,level,key):
    fs=[f for g,f in F if g in groups]
    used=sorted({i for f in fs for i in f}); mp={v:i for i,v in enumerate(used)}
    me=bpy.data.meshes.new(key); me.from_pydata(V[used].tolist(),[],[[mp[i] for i in f] for f in fs]); ob=bpy.data.objects.new(key,me); bpy.context.collection.objects.link(ob)
    for bi,b in enumerate(names):
        if b not in W: continue
        vg=ob.vertex_groups.new(name=str(bi))
        for i,w in W[b]:
            if i in mp: vg.add([mp[i]],w,'REPLACE')
    if level:
        m=ob.modifiers.new('s','SUBSURF'); m.levels=level
    dg=bpy.context.evaluated_depsgraph_get(); me=ob.evaluated_get(dg).to_mesh()
    P=np.array([v.co[:] for v in me.vertices],'f4'); me.calc_loop_triangles(); I=np.array([t.vertices[:] for t in me.loop_triangles],'u4')
    B=np.zeros((len(P),4),'f4');WW=np.zeros((len(P),4),'f4'); idx=[int(v.name) for v in ob.vertex_groups]
    for k,v in enumerate(me.vertices):
        gs=sorted(((x.weight,idx[x.group]) for x in v.groups),reverse=True)[:4]; s=sum(a for a,_ in gs) or 1
        for q,(a,b) in enumerate(gs): B[k,q]=b;WW[k,q]=a/s
    P.tofile(key+'.pos');I.tofile(key+'.idx');B.tofile(key+'.bi');WW.tofile(key+'.bw'); print(key,P.shape,I.shape,P.min(0),P.max(0))
build({'body'},1,'body'); build({'helper-l-eye','helper-r-eye'},0,'eyes')
json.dump(out,open('rig.json','w'))
for b in bones:
    if re.search(r'(clavicle|shoulder|upperarm|lowerarm|wrist|upperleg|lowerleg|foot|finger2-|finger1-|metacarpal).*L$|root|spine|neck|head',b['name']): print(b['name'],np.round(b['head'],2),np.round(b['tail'],2))
