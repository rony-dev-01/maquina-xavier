# Cena 6 v2 (ajustes Ronilson 24/12): Beto SENTADO no sofa celular na orelha,
# pula de susto, "To indo!" boca aberta por silaba presa no rosto, sai correndo
# p/ porta visivel a esquerda; cotovelo dobrado p/ fora, mao nunca cruza peito,
# joelho sobe/pe empurra (corrida nao tosca); olhos sem deformar; caixa com
# airfryer arredondada impressa; ate 2s. Estilo/luz/corrida mantidos.
import bpy, math, os, sys, wave
import numpy as np
BASE = os.path.expanduser("~/workspace/projeto-historias/cinematografia/cena-06-to-indo")
CEN = os.path.expanduser("~/workspace/projeto-historias/promessa-natal/cenarios-3d-v2/cenarios3d_v2.py")
exec(open(CEN).read().split("CENARIOS = [")[0])
cen_sala()
sc = bpy.context.scene
FPS=24; NF=48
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
    para.objects=[n for n in de.objects if n.startswith('AJU_')]
for o in para.objects:
    if o and o.name not in sc.collection.objects: sc.collection.objects.link(o)
    if o and o.animation_data: o.animation_data_clear()
def O(n): return bpy.data.objects[n]
light("cine_chave",(-1.6,-2.6,4.4),380,(1,.80,.55),size=2.2)
light("cine_preenche",(2.4,-2.4,3.0),120,(.60,.72,1),size=2.0)
light("cine_rosto",(-0.2,-2.4,3.2),80,(1,.85,.65),size=1.2)
VOZ_OFF=.35; env=np.zeros(NF+2)
with wave.open(os.path.join(BASE,"audio","cena-06.wav")) as w:
    sr=w.getframerate(); a=np.frombuffer(w.readframes(w.getnframes()),dtype=np.int16).astype(float)/32768
hop=sr//FPS
for i in range(len(a)//hop):
    f=int((VOZ_OFF+i/FPS)*FPS)+1
    if 1<=f<=NF: env[f]=max(env[f],float(np.sqrt(np.mean(a[i*hop:(i+1)*hop]**2))))
env=np.clip(env/(env.max() or 1)*1.7,0,1); ENV=np.zeros_like(env); v=0.
for i in range(len(env)):
    v+=(env[i]-v)*(.8 if env[i]>v else .4); ENV[i]=v
root,spine_o,head_o,mouth_o=O('AJU_RAIZ'),O('AJU_COLUNA'),O('AJU_CABECA'),O('AJU_BOCA')
arms={1:(O('AJU_PIVO_OMBROD'),O('AJU_PIVO_COTOVELOD')),-1:(O('AJU_PIVO_OMBROE'),O('AJU_PIVO_COTOVELOE'))}
legs={1:(O('AJU_PIVO_QUADRILD'),O('AJU_PIVO_JOELHOD')),-1:(O('AJU_PIVO_QUADRILE'),O('AJU_PIVO_JOELHOE'))}
eyes=[O('AJU_OLHOD'),O('AJU_OLHOE')]; eyelids=[O('AJU_palpebraD'),O('AJU_palpebraE')]
brows={1:O('AJU_sobrancelhaD'),-1:O('AJU_sobrancelhaE')}
SH={1:(.44,0,2.45),-1:(-.44,0,2.45)}
def key(o,f):
    o.keyframe_insert("location",frame=f);o.keyframe_insert("rotation_euler",frame=f);o.keyframe_insert("scale",frame=f)
def arm(s,f,abd,flex,elb,rot,lift):
    sp,ep=arms[s]; sp.rotation_euler=(R(-flex),R(-s*abd),R(-s*rot))
    b=SH[s]; sp.location=(b[0]+s*lift*.5,b[1]-lift*.3,b[2]+lift); key(sp,f)
    ep.rotation_euler=(R(-elb),0,0); key(ep,f)
def smooth(u): return u*u*(3-2*u)
def clamp01(u): return max(0.,min(1.,u))
# t, x, y, z, yaw, lean, head(nod,tilt,yaw), armE(celular->corrida), armD, senta(1=sentado)
P=[(0.00,-.55,1.62,-.62,-4,6,(8,7,10),(68,62,110,28,.03),(14,6,32,8,0),1),
   (.35,-.55,1.62,-.62,-4,4,(4,5,8),(68,63,110,28,.03),(18,14,44,10,0),1),   # "To" susto comeca
   (.58,-.58,1.15,.16,-10,-4,(-4,2,6),(64,58,104,26,.06),(42,86,70,18,.06),0),# pula de susto
   (.82,-.70,.75,.02,-18,8,(2,2,4),(52,44,92,20,.03),(40,84,88,18,.05),0),   # pousa "indo!"
   (1.10,-1.05,.35,.02,-42,13,(5,1,8),(16,10,86,8,0),(16,-8,86,8,0),0),      # gira p/ porta
   (1.55,-2.05,-.05,.02,-62,15,(6,1,10),(15,8,86,8,0),(15,-8,86,8,0),0),
   (2.00,-2.72,-.40,.02,-70,16,(6,1,10),(15,8,86,8,0),(15,-8,86,8,0),0)]
def interp(t):
    if t<=P[0][0]: return P[0]
    for a,b in zip(P,P[1:]):
        if a[0]<=t<=b[0]:
            u=smooth((t-a[0])/(b[0]-a[0]))
            def L(x,y):
                return tuple(L(i,j) for i,j in zip(x,y)) if isinstance(x,tuple) else x+(y-x)*u
            return tuple([t]+[L(a[i],b[i]) for i in range(1,len(a))])
    return P[-1]
for f in range(1,NF+1):
    t=(f-1)/FPS; _,rx,ry,rz,ryaw,lean,(nod,tilt,hyaw),aE,aD,senta=interp(t)
    breath=math.sin(t*2*math.pi*.26); amp=float(ENV[f])
    run=clamp01((t-1.05)/.3); ph=math.sin((t-1.05)*2*math.pi*2.2)*run
    bob=abs(math.cos((t-1.05)*2*math.pi*2.2))*.08*run
    root.location=(rx,ry,rz+bob+breath*.008*(1-run)); root.rotation_euler=(0,0,R(ryaw))
    root.scale=(.94,.94,.94); key(root,f)
    spine_o.rotation_euler=(R(lean+breath-amp*2),R(ph*3),R(-ryaw*.15)); key(spine_o,f)
    head_o.rotation_euler=(R(nod+breath*.7+amp*2),R(tilt),R(hyaw)); key(head_o,f)
    # corrida: cotovelo 86 p/ fora (abd>=15), balanco curto +-30 oposto a perna
    abd,flex,elb,rot,lift=aE; arm(-1,f,abd,flex+ph*30,elb,rot,lift)
    abd,flex,elb,rot,lift=aD; arm(1,f,abd,flex-ph*30,elb,rot,lift)
    for s in (1,-1):
        hp,kp=legs[s]; p=ph if s==1 else -ph
        hip=senta*86+(1-senta)*(p*42)
        knee=senta*88+(1-senta)*(22+58*max(0.,-p)*run+10*(1-run))
        hp.rotation_euler=(R(-hip),R(-s*5),0); key(hp,f)
        kp.rotation_euler=(R(knee),0,0); key(kp,f)
    # boca por silaba, presa no rosto, teto scale z=1: To=redonda, in=larga, do=aberta
    if t<.62: sx,sz=.85, .35+amp*.85
    elif t<.88: sx,sz=1.50, .40+amp*.45
    else: sx,sz=1.25, .35+amp*.85
    mouth_o.scale=(sx,1,min(1.2,sz))  # Beto sem bigode: abre mais, centro preso no rosto; key(mouth_o,f)
    for s,b in brows.items():
        b.location=(0,0,.07 if t>.35 else .045); b.rotation_euler=(0,0,-s*.15); key(b,f)
    amt=math.exp(-((t-1.45)/.055)**2)  # piscada so na corrida, olhos nao deformam
    for e in eyes: e.scale=(1,1,1); key(e,f)
    for lid in eyelids:
        lid.location=(0,-.004-.008*amt,.16-.16*amt); lid.scale=(1,1,.10+.90*amt); key(lid,f)
# celular segurado topo na orelha (pose sentada t=.2)
sc.frame_set(6); dg=bpy.context.evaluated_depsgraph_get()
hand,ear=O('AJU_mao_bolinhaE'),O('AJU_orelhaE')
hw=hand.evaluated_get(dg).matrix_world.translation.copy()
ew=ear.evaluated_get(dg).matrix_world.translation.copy()
pc=hw.lerp(ew,.38); pc.y-=.07; pc.x-=.055; pc.z+=.02
tel=box("celular_corpo",(pc.x,pc.y,pc.z),(.165,.042,.34),'preto',rot=(R(-6),R(10),R(-20)),bevel=.03)
tela=box("celular_tela",(pc.x+.008,pc.y-.024,pc.z),(.13,.012,.285),'visor',rot=(R(-6),R(10),R(-20)),bevel=.01)
for o in (tel,tela):
    mw=o.matrix_world.copy(); o.parent=hand; o.matrix_parent_inverse=hand.matrix_world.inverted(); o.matrix_world=mw
cam_data=bpy.data.cameras.new("CAM_CINE"); cam_data.lens=34
cam_data.dof.use_dof=True; cam_data.dof.aperture_fstop=3.6
cam=bpy.data.objects.new("CAM_CINE",cam_data); sc.collection.objects.link(cam); sc.camera=cam
alvo=bpy.data.objects.new("CINE_ALVO",None); sc.collection.objects.link(alvo)
foco=bpy.data.objects.new("CINE_FOCO",None); sc.collection.objects.link(foco)
con=cam.constraints.new('TRACK_TO'); con.target=alvo; con.track_axis='TRACK_NEGATIVE_Z'; con.up_axis='UP_Y'
cam_data.dof.focus_object=foco
CK=[(0.,(1.15,-6.6,3.0),(-.25,.7,1.9),33,(-.55,1.45,2.1)),
    (1.1,(.4,-6.5,2.9),(-.9,.5,1.85),34,(-1.05,.35,2.5)),
    (2.,(-1.15,-5.9,2.85),(-2.35,.1,1.8),36,(-2.72,-.4,2.5))]
for f in range(1,NF+1):
    t=(f-1)/FPS; a,b=(CK[0],CK[1]) if t<=1.1 else (CK[1],CK[2])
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
    bpy.ops.wm.save_as_mainfile(filepath=os.path.join(BASE,"cena-06-to-indo-v2.blend"))
    for t in [.15,.5,.75,1.3,1.7,1.95]:
        sc.frame_set(int(t*FPS)+1); sc.render.filepath=os.path.join(BASE,"fotos",f"v2-{t:.2f}s.png")
        bpy.ops.render.render(write_still=True); print("FOTO",t,flush=True)
elif "--quadros" in sys.argv:
    i=sys.argv.index("--quadros"); a,b=int(sys.argv[i+1]),int(sys.argv[i+2])
    os.makedirs(os.path.join(BASE,"quadros-v2"),exist_ok=True)
    for f in range(a,b+1):
        sc.frame_set(f); sc.render.filepath=os.path.join(BASE,"quadros-v2",f"q{f:03d}.png")
        bpy.ops.render.render(write_still=True); print("QUADRO",f,flush=True)
print("FIM cena6v2")
