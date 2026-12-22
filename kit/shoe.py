import bpy,bmesh,numpy as np
P=np.fromfile('body.pos','f4').reshape(-1,3); F=P[(P[:,0]>0)&(P[:,1]<-7.15)]
def hull(pts):
    bm=bmesh.new()
    for p in pts: bm.verts.new(p.tolist())
    r=bmesh.ops.convex_hull(bm,input=bm.verts); bmesh.ops.delete(bm,geom=[v for v in bm.verts if not v.link_faces],context='VERTS'); return bm
# front half and heel/ankle half as separate hulls so the instep stays shaped
a=F[F[:,1]<-7.62]; b=F[F[:,2]<1.25]; bm=hull(a); me=bpy.data.meshes.new('s'); bm.to_mesh(me)
bm2=hull(b); bm2.from_mesh(me); bm2.to_mesh(me)
o=bpy.data.objects.new('s',me); bpy.context.collection.objects.link(o)
m=o.modifiers.new('r','REMESH'); m.mode='VOXEL'; m.voxel_size=.05
m=o.modifiers.new('m','SMOOTH'); m.factor=.5; m.iterations=14
m=o.modifiers.new('d','DISPLACE'); m.strength=.09; m.mid_level=0
e=o.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh(); e.calc_loop_triangles()
V=np.array([v.co[:] for v in e.vertices],'f4'); V[:,1]=np.maximum(V[:,1],-8.17)
V.tofile('shoe.pos'); np.array([t.vertices[:] for t in e.loop_triangles],'u4').tofile('shoe.idx'); print(V.shape,V.min(0),V.max(0))
