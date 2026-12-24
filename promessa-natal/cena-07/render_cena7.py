# Cena 7: Nando "Leva a airfryer!", pega a MESMA caixa da mesa (mesma
# impressao arredondada) com as duas maos, levanta no peito e sai correndo
# atras do Beto p/ porta. Padrao aprovado: fluido, boca por palavra presa no
# rosto, palpebra sem mexer sobrancelha, cotovelo p/ fora, legenda grande.
import bpy, math, os, sys, wave
import numpy as np
BASE=os.path.expanduser("~/workspace/projeto-historias/cinematografia/cena-07-airfryer")
CEN=os.path.expanduser("~/workspace/projeto-historias/promessa-natal/cenarios-3d-v2/cenarios3d_v2.py")
exec(open(CEN).read().split("CENARIOS = [")[0])
cen_sala(); sc=bpy.context.scene; FPS=24; NF=58  # 2,42s
sc.render.engine='CYCLES'; sc.cycles.samples=3; sc.cycles.adaptive_threshold=.10
sc.cycles.max_bounces=4; sc.cycles.diffuse_bounces=2; sc.cycles.glossy_bounces=2
sc.cycles.transmission_bounces=0; sc.cycles.volume_bounces=0
sc.render.use_simplify=True; sc.render.simplify_subdivision_render=0
sc.cycles.use_denoising=True; sc.cycles.device='CPU'; sc.render.use_persistent_data=True
sc.render.resolution_x,sc.render.resolution_y=360,640; sc.render.fps=FPS
sc.render.use_motion_blur=True; sc.render.motion_blur_shutter=.3
sc.view_settings.view_transform='Standard'; sc.view_settings.look='Medium High Contrast'
sc.view_settings.exposure=.15; sc.frame_start,sc.frame_end=1,NF
R=math.radians
BLEND=os.path.expanduser("~/workspace/projeto-historias/modelo-3d-aprovado/modelos-3d-aprovados-v2.blend")
with bpy.data.libraries.load(BLEND) as (de,para):
    para.objects=[n for n in de.objects if n.startswith('INV_')]
for o in para.objects:
    if o and o.name not in sc.collection.objects: sc.collection.objects.link(o)
    if o and o.animation_data: o.animation_data_clear()
def O(n): return bpy.data.objects[n]
light("cine_chave",(-1.6,-2.6,4.4),380,(1,.80,.55),size=2.2)
light("cine_preenche",(2.4,-2.4,3.0),120,(.60,.72,1),size=2.0)
light("cine_rosto",(.6,-2.4,3.2),80,(1,.85,.65),size=1.2)
VOZ_OFF=.20; env=np.zeros(NF+2)
with wave.open(os.path.join(BASE,"audio","cena-07.wav")) as w:
    sr=w.getframerate(); a=np.frombuffer(w.readframes(w.getnframes()),dtype=np.int16).astype(float)/32768
hop=sr//FPS
for i in range(len(a)//hop):
    f=int((VOZ_OFF+i/FPS)*FPS)+1
    if 1<=f<=NF: env[f]=max(env[f],float(np.sqrt(np.mean(a[i*hop:(i+1)*hop]**2))))
env=np.clip(env/(env.max() or 1)*1.7,0,1); ENV=np.zeros_like(env); v=0.
for i in range(len(env)):
    v+=(env[i]-v)*(.8 if env[i]>v else .4); ENV[i]=v
root,spine_o,head_o,mouth_o=O('INV_RAIZ'),O('INV_COLUNA'),O('INV_CABECA'),O('INV_BOCA')
arms={1:(O('INV_PIVO_OMBROD'),O('INV_PIVO_COTOVELOD')),-1:(O('INV_PIVO_OMBROE'),O('INV_PIVO_COTOVELOE'))}
legs={1:(O('INV_PIVO_QUADRILD'),O('INV_PIVO_JOELHOD')),-1:(O('INV_PIVO_QUADRILE'),O('INV_PIVO_JOELHOE'))}
eyes=[O('INV_OLHOD'),O('INV_OLHOE')]; eyelids=[O('INV_palpebraD'),O('INV_palpebraE')]
brows={1:O('INV_sobrancelhaD'),-1:O('INV_sobrancelhaE')}
SH={1:(.44,0,2.45),-1:(-.44,0,2.45)}
def key(o,f):
    o.keyframe_insert("location",frame=f);o.keyframe_insert("rotation_euler",frame=f);o.keyframe_insert("scale",frame=f)
def arm(s,f,abd,flex,elb,rot,lift):
    sp,ep=arms[s]; sp.rotation_euler=(R(-flex),R(-s*abd),R(-s*rot))
    b=SH[s]; sp.location=(b[0]+s*lift*.5,b[1]-lift*.3,b[2]+lift); key(sp,f)
    ep.rotation_euler=(R(-elb),0,0); key(ep,f)
def smooth(u): return u*u*(3-2*u)
def clamp01(u): return max(0.,min(1.,u))
# caixa: agrupa as pecas da MESMA caixa num vazio p/ animar junto das maos
caixa=bpy.data.objects.new("CAIXA_GRUPO",None); sc.collection.objects.link(caixa)
caixa.location=(1.35,.55,1.38)
bpy.context.view_layer.update()
for o in list(bpy.data.objects):
    if o.name.startswith("caixa"):
        mw=o.matrix_world.copy(); o.parent=caixa
        o.matrix_parent_inverse=caixa.matrix_world.inverted(); o.matrix_world=mw
# t,x,y,yaw,lean,head,armE,armD,caixa(x,y,z,yaw)
P=[(0.00,2.35,.05,14,4,(2,3,-14),(16,8,34,8,0),(72,18,6,10,.05),(1.35,.55,1.38,8)),
   (.75,2.30,.05,10,6,(0,2,-10),(18,16,44,10,0),(76,22,6,10,.06),(1.35,.55,1.38,8)), # "airfryer!"
   (1.15,1.98,.18,-6,16,(10,0,-4),(30,58,30,10,0),(30,58,30,10,0),(1.35,.55,1.38,8)), # maos na caixa
   (1.50,1.95,.05,-10,10,(6,0,-2),(28,52,58,8,.02),(28,52,58,8,.02),(1.92,-.42,1.52,-6)), # levanta no peito
   (1.90,1.15,-.15,-52,14,(6,1,8),(28,52,58,8,.02),(28,52,58,8,.02),(.58,-.55,1.52,-46)),
   (2.42,-.35,-.35,-64,15,(6,1,10),(28,52,58,8,.02),(28,52,58,8,.02),(-.92,-.72,1.52,-58))]
def interp(t):
    if t<=P[0][0]: return P[0]
    for a,b in zip(P,P[1:]):
        if a[0]<=t<=b[0]:
            u=smooth((t-a[0])/(b[0]-a[0]))
            def L(x,y): return tuple(L(i,j) for i,j in zip(x,y)) if isinstance(x,tuple) else x+(y-x)*u
            return tuple([t]+[L(a[i],b[i]) for i in range(1,len(a))])
    return P[-1]
for f in range(1,NF+1):
    t=(f-1)/FPS; _,rx,ry,ryaw,lean,(nod,tilt,hyaw),aE,aD,(cx,cy,cz,cyaw)=interp(t)
    breath=math.sin(t*2*math.pi*.26); amp=float(ENV[f])
    run=clamp01((t-1.75)/.3); ph=math.sin((t-1.75)*2*math.pi*2.2)*run
    bob=abs(math.cos((t-1.75)*2*math.pi*2.2))*.08*run
    root.location=(rx,ry,.02+bob+breath*.008*(1-run)); root.rotation_euler=(0,0,R(ryaw))
    root.scale=(.94,.94,.94); key(root,f)
    spine_o.rotation_euler=(R(lean+breath-amp*2),R(ph*3),R(-ryaw*.15)); key(spine_o,f)
    head_o.rotation_euler=(R(nod+breath*.7+amp*2),R(tilt),R(hyaw)); key(head_o,f)
    abd,flex,elb,rot,lift=aE; arm(-1,f,abd,flex+amp*3,elb,rot,lift)
    abd,flex,elb,rot,lift=aD; arm(1,f,abd,flex+amp*3,elb,rot,lift)
    for s in (1,-1):
        hp,kp=legs[s]; p=ph if s==1 else -ph
        hp.rotation_euler=(R(-(p*42+(1-run)*(3 if s==1 else -2))),R(-s*5),0); key(hp,f)
        kp.rotation_euler=(R(14+run*(8+58*max(0.,-p))),0,0); key(kp,f)
    mouth_o.scale=(1.25-amp*.25,1,min(1.15,.3+amp*.85)); key(mouth_o,f)
    for s,b in brows.items():
        b.location=(0,0,.06); b.rotation_euler=(0,0,-s*.12); key(b,f)
    amt=math.exp(-((t-1.65)/.055)**2)
    for e in eyes: e.scale=(1,1,1); key(e,f)
    for lid in eyelids:
        lid.location=(0,-.004-.008*amt,.16-.16*amt); lid.scale=(1,1,.10+.90*amt); key(lid,f)
    caixa.location=(cx,cy,cz+bob*.7); caixa.rotation_euler=(0,0,R(cyaw)); key(caixa,f)
cam_data=bpy.data.cameras.new("CAM_CINE"); cam_data.lens=34
cam_data.dof.use_dof=True; cam_data.dof.aperture_fstop=3.6
cam=bpy.data.objects.new("CAM_CINE",cam_data); sc.collection.objects.link(cam); sc.camera=cam
alvo=bpy.data.objects.new("CINE_ALVO",None); sc.collection.objects.link(alvo)
foco=bpy.data.objects.new("CINE_FOCO",None); sc.collection.objects.link(foco)
con=cam.constraints.new('TRACK_TO'); con.target=alvo; con.track_axis='TRACK_NEGATIVE_Z'; con.up_axis='UP_Y'
cam_data.dof.focus_object=foco
CK=[(0.,(1.3,-6.6,3.0),(.9,.6,1.85),33,(2.3,.05,2.55)),
    (1.5,(.9,-6.5,2.9),(.7,.4,1.85),34,(1.95,.05,2.55)),
    (2.42,(-.5,-6.0,2.85),(-.6,.2,1.8),36,(-.35,-.35,2.5))]
for f in range(1,NF+1):
    t=(f-1)/FPS; a,b=(CK[0],CK[1]) if t<=1.5 else (CK[1],CK[2])
    u=smooth(clamp01((t-a[0])/(b[0]-a[0])))
    def L(x,y): return tuple(L(i,j) for i,j in zip(x,y)) if isinstance(x,tuple) else x+(y-x)*u
    _,loc,al,lente,fo=tuple([t]+[L(a[i],b[i]) for i in range(1,5)])
    cam.location=loc; cam.keyframe_insert("location",frame=f)
    alvo.location=al; alvo.keyframe_insert("location",frame=f)
    foco.location=fo; foco.keyframe_insert("location",frame=f)
    cam_data.lens=lente; cam_data.keyframe_insert("lens",frame=f)
for ob in list(bpy.data.objects)+[cam_data]:
    ad=getattr(ob,"animation_data",None)
    if ad and ad.action:
        for fc in ad.action.fcurves:
            for kp in fc.keyframe_points:
                kp.interpolation='BEZIER'; kp.handle_left_type=kp.handle_right_type='AUTO_CLAMPED'
if "--fotos" in sys.argv:
    bpy.ops.wm.save_as_mainfile(filepath=os.path.join(BASE,"cena-07-airfryer.blend"))
    for t in [.3,.9,1.3,1.7,2.1,2.38]:
        sc.frame_set(int(t*FPS)+1); sc.render.filepath=os.path.join(BASE,"fotos",f"foto-{t:.2f}s.png")
        bpy.ops.render.render(write_still=True); print("FOTO",t,flush=True)
elif "--quadros" in sys.argv:
    i=sys.argv.index("--quadros"); a,b=int(sys.argv[i+1]),int(sys.argv[i+2])
    for f in range(a,b+1):
        sc.frame_set(f); sc.render.filepath=os.path.join(BASE,"quadros",f"q{f:03d}.png")
        bpy.ops.render.render(write_still=True); print("QUADRO",f,flush=True)
print("FIM cena7")
