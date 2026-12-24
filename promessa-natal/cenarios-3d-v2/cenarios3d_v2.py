# Cenários 3D da Promessa de Natal - um por um, caprichado (2026-12-24)
# Geometria 3D de verdade (nada de imagem chapada atras), luz/sombra Cycles,
# camera vertical 9:16, espaco livre no centro/chao p/ personagens.
import bpy, math, os
from mathutils import Vector

bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene
sc.render.engine = 'CYCLES'
sc.cycles.samples = 10
sc.cycles.use_denoising = True
sc.cycles.device = 'CPU'
sc.cycles.max_bounces = 3
sc.cycles.diffuse_bounces = 2
sc.cycles.glossy_bounces = 2
sc.cycles.transparent_max_bounces = 2
sc.cycles.use_fast_gi = True
try: sc.cycles.ao_bounces_render = 1
except Exception: pass
sc.render.resolution_x, sc.render.resolution_y = 480, 853
sc.view_settings.view_transform = 'Standard'
sc.view_settings.look = 'Medium High Contrast'
sc.view_settings.exposure = 0.15
sc.world = bpy.data.worlds.new("Noite"); sc.world.use_nodes = True
bg = sc.world.node_tree.nodes["Background"]
bg.inputs[0].default_value = (0.03, 0.05, 0.12, 1); bg.inputs[1].default_value = 0.5

OUT = os.path.expanduser("~/workspace/projeto-historias/promessa-natal/cenarios-3d-v2")
os.makedirs(os.path.join(OUT, "fotos"), exist_ok=True)

M = {}
def srgb(c): return tuple(v/12.92 if v <= 0.04045 else ((v+0.055)/1.055)**2.4 for v in c)
def mat(n, rgb, rough=.8, emit=0.0, emit_rgb=None):
    lin = srgb(rgb); m = bpy.data.materials.new(n); m.diffuse_color = (*lin, 1); m.use_nodes = True
    b = m.node_tree.nodes["Principled BSDF"]
    b.inputs["Base Color"].default_value = (*lin, 1); b.inputs["Roughness"].default_value = rough
    if emit:
        er = srgb(emit_rgb or rgb)
        try:
            b.inputs["Emission Color"].default_value = (*er, 1)
            b.inputs["Emission Strength"].default_value = emit
        except Exception: pass
    M[n] = m; return m

for n, c, r in [
    ('parede', (.93,.82,.66), .95), ('parede_sala', (.72,.85,.88), .95),
    ('parede_ext', (.55,.42,.38), .95), ('tijolo', (.62,.30,.22), .95),
    ('madeira', (.55,.36,.20), .85), ('madeira_clara', (.74,.53,.32), .85),
    ('madeira_escura', (.38,.24,.13), .85), ('piso', (.66,.46,.28), .8),
    ('piso_escuro', (.50,.34,.20), .85), ('branco', (.97,.96,.93), .7),
    ('creme', (.99,.91,.76), .85), ('vermelho', (.80,.14,.12), .7),
    ('verde', (.10,.48,.24), .85), ('verde_escuro', (.06,.34,.18), .9),
    ('azul', (.12,.32,.72), .7), ('azul_noite', (.08,.16,.38), .9),
    ('amarelo', (.96,.76,.25), .7), ('laranja', (.94,.52,.16), .7),
    ('rosa', (.92,.55,.62), .8), ('preto', (.08,.08,.10), .6),
    ('metal', (.45,.48,.52), .35), ('metal_escuro', (.16,.17,.20), .45),
    ('dourado', (.88,.62,.20), .35), ('pao', (.92,.68,.35), .85),
    ('pedra', (.62,.64,.66), .95), ('asfalto', (.20,.21,.25), .95),
    ('calcada', (.55,.56,.58), .95), ('grama', (.16,.42,.22), .95),
    ('terra', (.42,.30,.20), .95), ('vidro_noite', (.10,.20,.42), .25),
    ('sofa', (.72,.28,.26), .9), ('sofa_claro', (.88,.62,.45), .9),
    ('cortina', (.78,.30,.28), .95), ('toalha', (.92,.90,.84), .95),
    ('caixa', (.74,.57,.37), .9), ('pele_retrato', (.96,.76,.60), .8),
    ('cabelo_retrato', (.85,.84,.86), .85), ('agua', (.10,.45,.85), .15),
    ('agua_clara', (.35,.72,.95), .15), ('poca', (.25,.42,.68), .08),
]:
    mat(n, c, r)
mat('chama', (1,.62,.15), .5, emit=3.2, emit_rgb=(1,.55,.10))
mat('chama_azul', (.35,.65,1), .5, emit=2.6, emit_rgb=(.25,.55,1))
mat('lampada', (1,.85,.55), .5, emit=2.8, emit_rgb=(1,.78,.42))
mat('luz_arvore_r', (.9,.15,.12), .5, emit=1.8)
mat('luz_arvore_y', (.98,.80,.25), .5, emit=1.8)
mat('luz_arvore_b', (.25,.55,1), .5, emit=1.8)
mat('luz_arvore_g', (.25,.9,.4), .5, emit=1.8)
mat('visor', (.25,.75,1), .3, emit=1.2)
mat('agua_piscina', (.10,.62,.92), .12, emit=.55, emit_rgb=(.08,.55,.95))
mat('azulejo_piscina', (.16,.72,.85), .35)
mat('pedra_clara', (.86,.84,.78), .9)
mat('janela_luz', (1,.80,.45), .6, emit=1.1, emit_rgb=(1,.72,.35))
mat('lua', (.92,.95,1), .6, emit=.8)
mat('janela_vidro', (.55,.75,1), .08, emit=.08, emit_rgb=(.2,.4,.8))
# vidro de verdade: transparente, ve-se ceu da noite e chuva do lado de fora
_gv=M['janela_vidro'].node_tree.nodes["Principled BSDF"]
_gv.inputs["Alpha"].default_value=.28
try: _gv.inputs["Transmission Weight"].default_value=.65
except Exception: pass
mat('ceu_janela', (.04,.08,.24), .95, emit=.35, emit_rgb=(.03,.06,.20))
mat('papelao_escuro', (.58,.43,.27), .95)
mat('impresso', (.16,.17,.20), .9)
mat('impresso_cinza', (.45,.47,.50), .9)

CUR = []
def reg(o):
    CUR.append(o); return o
def finish(o, m=None, bevel=0.0):
    if m: o.data.materials.append(M[m])
    if bevel:
        mod = o.modifiers.new("suavizar", "BEVEL"); mod.width = bevel; mod.segments = 2
    return reg(o)
def box(n, loc, dim, m, rot=(0,0,0), bevel=.02):
    bpy.ops.mesh.primitive_cube_add(location=loc, rotation=rot); o = bpy.context.object
    o.name = n; o.dimensions = dim
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    return finish(o, m, bevel)
def sph(n, loc, scale, m, rot=(0,0,0)):
    bpy.ops.mesh.primitive_uv_sphere_add(location=loc, segments=18, ring_count=12, rotation=rot)
    o = bpy.context.object; o.name = n; o.scale = scale
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    bpy.ops.object.shade_smooth(); return finish(o, m)
def cyl(n, loc, r, depth, m, rot=(0,0,0), verts=24):
    bpy.ops.mesh.primitive_cylinder_add(location=loc, radius=r, depth=depth, vertices=verts, rotation=rot)
    o = bpy.context.object; o.name = n; bpy.ops.object.shade_smooth(); return finish(o, m)
def cone(n, loc, r1, r2, depth, m, verts=24):
    bpy.ops.mesh.primitive_cone_add(location=loc, radius1=r1, radius2=r2, depth=depth, vertices=verts)
    o = bpy.context.object; o.name = n; bpy.ops.object.shade_smooth(); return finish(o, m)
def torus(n, loc, major, minor, m, rot=(0,0,0), scale=(1,1,1)):
    bpy.ops.mesh.primitive_torus_add(location=loc, major_radius=major, minor_radius=minor,
        major_segments=32, minor_segments=10, rotation=rot)
    o = bpy.context.object; o.name = n; o.scale = scale
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    bpy.ops.object.shade_smooth(); return finish(o, m)
def light(n, loc, energy, color=(1,.78,.5), size=2.0, kind='POINT'):
    d = bpy.data.lights.new(n, kind); d.energy = energy; d.color = color
    if kind == 'AREA': d.size = size
    if kind == 'POINT': d.shadow_soft_size = .35
    o = bpy.data.objects.new(n, d); o.location = loc; sc.collection.objects.link(o)
    return reg(o)

R = math.radians
LUZES_ARVORE = ['luz_arvore_r','luz_arvore_y','luz_arvore_b','luz_arvore_g']

# ---------- pecas reaproveitaveis ----------
def plataforma(larg=8.2, prof=10.4, mat_piso='piso', mat_borda='madeira_escura'):
    # ambiente COMPLETO (regra Ronilson 2026-12-24): chao vai ate alem da camera,
    # teto fecha em cima, nada de plataforma flutuando no vazio
    box("chao", (0, -1.4, -.16), (larg, prof, .32), mat_piso, bevel=0)
    for i in range(-4, 5):
        box(f"tabua{i}", (i*.92, -1.4, .012), (.035, prof-.1, .024), 'piso_escuro', bevel=0)
    # teto inteiro com vigas de madeira
    box("teto", (0, -1.4, 6.05), (larg+.4, prof+.4, .3), 'creme', bevel=0)
    for i, vy in enumerate([-4.6, -2.2, .2, 2.6]):
        box(f"viga{i}", (0, vy, 5.78), (larg, .3, .26), 'madeira_escura', bevel=.02)

def parede_fundo(mat_p='parede', larg=8.2, alt=6.0, y=3.05):
    box("parede_fundo", (0, y, alt/2), (larg, .22, alt), mat_p, bevel=0)
    box("rodape", (0, y-.16, .22), (larg, .1, .44), 'madeira_escura', bevel=.02)
    box("sanca", (0, y-.14, 5.72), (larg, .12, .34), 'creme', bevel=.02)
def parede_lado(x, mat_p='parede', prof=10.4, alt=6.0):
    # parede lateral inteira, do fundo ate alem da camera
    box("parede_lado", (x, -1.4, alt/2), (.22, prof, alt), mat_p, bevel=0)
    s_ = 1 if x < 0 else -1
    box("rodape_lado", (x+s_*.16, -1.4, .22), (.1, prof, .44), 'madeira_escura', bevel=.02)
    box("sanca_lado", (x+s_*.14, -1.4, 5.72), (.12, prof, .34), 'creme', bevel=.02)

def ceu_noite(n_estrelas=45, seed=21, y=14.0):
    # ceu com estrelas e nuvens: exterior completo, sem vazio chapado
    import random; rng = random.Random(seed)
    for i in range(n_estrelas):
        sph(f"estrela{i}", (rng.uniform(-13,13), y+rng.uniform(0,4), rng.uniform(4.5,12)),
            (rng.uniform(.04,.09),)*3, 'lua')
    pass  # ceu limpo com estrelas: nuvem-blob lia feio
def chao_exterior(mat_chao='terra', larg=44, prof=34, cy=2.0):
    box("chao_exterior", (0, cy, -.22), (larg, prof, .4), mat_chao, bevel=0)
def arvore_rua(x, y, s=1.0):
    cyl("arvore_rua_tronco", (x, y, 1.1*s), .17*s, 2.2*s, 'madeira_escura')
    for dx, dy, dz, r in [(0,0,3.1,1.25),(-.75,.1,2.55,.85),(.75,-.05,2.6,.9),(0,.3,3.75,.8)]:
        sph("arvore_rua_copa", (x+dx*s, y+dy*s, dz*s), (r*s, r*s, r*.9*s), 'verde_escuro')

def janela(x, y, z, larg=1.7, alt=2.1, chuva=True, cortina=True):
    # Relatorio Claude 2026-12-24: vidro de verdade, ceu da noite e chuva FORA.
    box("janela_ceu_noite", (x, y+.035, z), (larg+.5, .06, alt+.5), 'ceu_janela', bevel=0)
    import random; rng = random.Random(7)
    for i in range(16):
        sph(f"janela_estrela{i}", (x+rng.uniform(-larg/2,larg/2), y+.015, z+rng.uniform(-alt/2,alt/2)),
            (.022,.012,.022), 'lua')
    sph("lua", (x+larg*.28, y+.01, z+alt*.30), (.17,.05,.17), 'lua')
    if chuva:
        for i in range(52):  # chuva do lado de fora, atras do vidro
            rx = x + rng.uniform(-larg/2+.05, larg/2-.05)
            rz = z + rng.uniform(-alt/2+.08, alt/2-.08)
            cyl(f"chuva_fora{i}", (rx, y+.005, rz), .010, rng.uniform(.14,.30), 'agua_clara',
                rot=(R(7),0,0), verts=6)
    # moldura em 4 barras (nunca chapa solida tapando o vidro)
    box("janela_moldura_topo", (x, y, z+alt/2+.07), (larg+.22, .14, .16), 'madeira_escura', bevel=.03)
    box("janela_moldura_base", (x, y, z-alt/2-.07), (larg+.22, .14, .16), 'madeira_escura', bevel=.03)
    for _sx in (-1,1):
        box("janela_moldura_lado", (x+_sx*(larg/2+.07), y, z), (.16, .14, alt+.22), 'madeira_escura', bevel=.03)
    box("janela_vidro", (x, y-.025, z), (larg, .02, alt), 'janela_vidro', bevel=.005)
    for i in range(22):  # gotinhas escorrendo no vidro
        sph(f"gota_vidro{i}", (x+rng.uniform(-larg/2+.08,larg/2-.08), y-.03,
            z+rng.uniform(-alt/2+.1,alt/2-.1)), (.018,.010,rng.uniform(.03,.07)), 'agua_clara')
    box("janela_cruz_v", (x, y-.05, z), (.07, .06, alt), 'madeira_escura', bevel=.01)
    box("janela_cruz_h", (x, y-.05, z), (larg, .06, .07), 'madeira_escura', bevel=.01)
    box("janela_peitoril", (x, y-.14, z-alt/2-.08), (larg+.3, .3, .1), 'madeira_clara', bevel=.02)
    if cortina:
        for s in (-1, 1):
            box("cortina", (x+s*(larg/2+.22), y-.12, z+.08), (.34, .12, alt+.35), 'cortina', bevel=.06)
        cyl("varao", (x, y-.12, z+alt/2+.28), .035, larg+1.0, 'dourado', rot=(0, R(90), 0))

def arvore_natal(x, y, s=1.0):
    cyl("arvore_vaso", (x, y, .28*s), .34*s, .56*s, 'vermelho')
    cyl("arvore_tronco", (x, y, .72*s), .11*s, .5*s, 'madeira_escura')
    for i, (r, z, h) in enumerate([(1.02,1.35,1.5),(.80,2.05,1.35),(.55,2.70,1.2),(.32,3.25,.95)]):
        cone(f"arvore_cone{i}", (x, y, z*s), r*s, .04, h*s, 'verde' if i%2==0 else 'verde_escuro')
    sph("arvore_estrela", (x, y, 3.85*s), (.17*s,)*3, 'luz_arvore_y')
    import random; rng = random.Random(11)
    for i in range(30):
        zz = rng.uniform(.95, 3.45)*s
        rr = max(.12, (1.12-(zz/s-.85)*.30))*s
        a = rng.uniform(-2.4, .6)  # frente da arvore
        sph(f"arvore_luz{i}", (x+math.cos(a)*rr, y+math.sin(a)*rr, zz), (.055*s,)*3, LUZES_ARVORE[i%4])
    for i, (dx, dy, m) in enumerate([(-.55,-.45,'vermelho'),(.5,-.5,'azul'),(.05,-.72,'amarelo')]):
        box(f"presente{i}", (x+dx*s, y+dy*s, .22*s), (.46*s,.46*s,.44*s), m, rot=(0,0,R(12*i)), bevel=.03)
        box(f"presente_fita{i}", (x+dx*s, y+dy*s, .45*s), (.48*s,.12*s,.05*s), 'branco', rot=(0,0,R(12*i)), bevel=.01)

def relogio(x, y, z, hora=23, r=.52):
    cyl("relogio_moldura", (x, y, z), r, .12, 'madeira_escura', rot=(R(90),0,0))
    cyl("relogio_mostrador", (x, y-.07, z), r*.86, .05, 'branco', rot=(R(90),0,0))
    for i in range(12):
        a = i*math.pi/6
        sph(f"relogio_ponto{i}", (x+math.sin(a)*r*.70, y-.11, z+math.cos(a)*r*.70), (.035,.02,.035), 'preto')
    # ponteiros 23h = 11h: hora p/ cima-esquerda, minuto p/ cima
    box("ponteiro_min", (x, y-.12, z+r*.34), (.045,.03,r*.68), 'preto', bevel=.01)
    a = R(-30)
    box("ponteiro_hora", (x+math.sin(a)*r*.24, y-.12, z+math.cos(a)*r*.24), (.06,.03,r*.5), 'preto', rot=(0,a,0), bevel=.01)
    sph("relogio_centro", (x, y-.13, z), (.06,.03,.06), 'vermelho')

def retrato_rosa(x, y, z, s=1.0, cavalete=False):
    if cavalete:  # apoiado sobre a mesa, pe atras
        box("retrato_pe", (x, y+.16*s, z-.52*s), (.10*s,.55*s,.08*s), 'madeira_escura', rot=(R(28),0,0), bevel=.02)
        box("retrato_base", (x, y-.02*s, z-.62*s), (.80*s,.30*s,.06*s), 'madeira_escura', bevel=.02)
    box("retrato_moldura", (x, y, z), (.95*s, .09, 1.2*s), 'dourado', bevel=.03)
    box("retrato_fundo", (x, y-.05, z), (.80*s, .04, 1.05*s), 'azul', bevel=.01)
    # Correcao Ronilson 2026-12-24: cabelo/coque da vovo DENTRO do quadro.
    # Fundo interno: meia-largura .40s, meia-altura .525s. Tudo com margem:
    # coque topo .40s+.10s=.50s < .525s; cabelo topo .26s+.16s=.42s;
    # vestido base -.36s-.15s=-.51s > -.525s. Nada sai da moldura.
    sph("retrato_rosto", (x, y-.09, z+.02*s), (.25*s,.05,.27*s), 'pele_retrato')
    sph("retrato_cabelo", (x, y-.08, z+.26*s), (.28*s,.05,.16*s), 'cabelo_retrato')
    sph("retrato_coque", (x, y-.08, z+.40*s), (.10*s,.05,.10*s), 'cabelo_retrato')
    for s_ in (-1,1):
        sph("retrato_olho", (x+s_*.095*s, y-.14, z+.05*s), (.033*s,.02,.043*s), 'preto')
        sph("retrato_bochecha", (x+s_*.15*s, y-.135, z-.08*s), (.058*s,.02,.043*s), 'rosa')
    torus("retrato_sorriso", (x, y-.14, z-.13*s), .085*s, .018*s, 'vermelho', rot=(0,0,0), scale=(1,.35,.7))
    box("retrato_vestido", (x, y-.08, z-.36*s), (.50*s,.04,.30*s), 'rosa', bevel=.06)

def vela(x, y, z, s=1.0):
    cyl("vela_prato", (x, y, z+.03), .17*s, .06, 'dourado')
    cyl("vela_corpo", (x, y, z+.26*s), .085*s, .44*s, 'branco')
    sph("vela_chama", (x, y, z+.58*s), (.055*s,.055*s,.13*s), 'chama')
    light("vela_luz", (x, y-.25, z+.65*s), 14, (1,.62,.25))

def fogao(x, y, chama_ligada=True):
    box("fogao_corpo", (x, y, .62), (1.5, 1.05, 1.24), 'branco', bevel=.06)
    box("fogao_tampo", (x, y, 1.28), (1.56, 1.1, .09), 'preto', bevel=.03)
    box("fogao_forno", (x, y-.55, .55), (1.15, .06, .72), 'metal_escuro', bevel=.03)
    cyl("fogao_puxador", (x, y-.62, .98), .035, 1.1, 'metal', rot=(0,R(90),0))
    for i in range(4):
        cyl(f"fogao_botao{i}", (x-.48+i*.32, y-.56, 1.13), .07, .07, 'preto', rot=(R(90),0,0))
    for dx, dy in [(-.38,-.25),(.38,-.25),(-.38,.28),(.38,.28)]:
        cyl("boca_fogao", (x+dx, y+dy, 1.35), .20, .05, 'metal_escuro')
    if chama_ligada:
        for i in range(10):
            a = i*math.pi/5
            sph(f"chama_gas{i}", (x-.38+math.cos(a)*.15, y-.25+math.sin(a)*.15, 1.42), (.05,.05,.09), 'chama_azul')
        light("chama_luz", (x-.38, y-.6, 1.65), 10, (.45,.65,1))
    # panela na boca de tras
    cyl("panela", (x-.38, y-.25, 1.60), .30, .34, 'metal')
    cyl("panela_tampa", (x-.38, y-.25, 1.79), .31, .05, 'metal_escuro')
    sph("panela_pomo", (x-.38, y-.25, 1.87), (.07,)*3, 'preto')

def mesa(x, y, larg=2.6, prof=1.25, alt=.98):
    box("mesa_tampo", (x, y, alt), (larg, prof, .13), 'madeira_clara', bevel=.04)
    for dx in (-larg/2+.22, larg/2-.22):
        for dy in (-prof/2+.18, prof/2-.18):
            box("mesa_perna", (x+dx, y+dy, alt/2-.05), (.15,.15,alt-.1), 'madeira_escura', bevel=.02)
def cadeira(x, y, rz=0, m='madeira'):
    g = []
    g.append(box("cadeira_assento", (x, y, .58), (.62,.58,.1), m, rot=(0,0,rz), bevel=.03))
    bx, by = x+math.sin(rz)*.26, y+math.cos(rz)*.26
    g.append(box("cadeira_encosto", (bx, by, 1.08), (.62,.09,1.0), m, rot=(0,0,rz), bevel=.03))
    for dx, dy in [(-.25,-.22),(.25,-.22),(-.25,.22),(.25,.22)]:
        c, s = math.cos(rz), math.sin(rz)
        box("cadeira_perna", (x+dx*c-dy*s, y+dx*s+dy*c, .28), (.08,.08,.56), 'madeira_escura', bevel=.015)
def armario_cozinha(x, y):
    box("armario", (x, y, 3.85), (2.6, .62, 1.5), 'madeira', bevel=.04)
    for i in range(3):
        box(f"armario_porta{i}", (x-.82+i*.82, y-.34, 3.85), (.72,.05,1.3), 'madeira_clara', bevel=.02)
        sph(f"armario_pomo{i}", (x-.55+i*.82, y-.40, 3.85), (.045,)*3, 'dourado')
    box("bancada", (x, y, .55), (2.6, .95, 1.1), 'madeira', bevel=.04)
    box("bancada_tampo", (x, y-.05, 1.14), (2.7, 1.05, .09), 'pedra', bevel=.02)
    for i, (dx, m) in enumerate([(-.9,'vermelho'),(-.45,'amarelo'),(.75,'azul'),(1.05,'verde')]):
        cyl(f"pote{i}", (x+dx, y+.12, 1.38), .14, .38, m)
        cyl(f"pote_tampa{i}", (x+dx, y+.12, 1.59), .15, .05, 'madeira_escura')
def luminaria(x, y, z=4.55, energia=260):
    cyl("luminaria_fio", (x, y, z+.55), .025, 1.1, 'preto')
    cone("luminaria_cupula", (x, y, z), .52, .16, .5, 'vermelho')
    sph("luminaria_bulbo", (x, y, z-.22), (.14,)*3, 'lampada')
    light("luminaria_luz", (x, y-.3, z-.45), energia, (1,.76,.45))
def pisca_parede(y, z0=4.9, larg=7.0, queda=.55):
    import random; rng = random.Random(5)
    n = 26
    for i in range(n):
        t = i/(n-1); x = -larg/2 + t*larg
        z = z0 - math.sin(t*math.pi*3)*queda*.5 - queda*.5
        sph(f"pisca{i}", (x, y, z), (.06,)*3, LUZES_ARVORE[i%4])
def airfryer(x, y, z, s=1.0, visor_ligado=False, abertura=0.0):
    # Airfryer 3D de verdade (relatorio Claude 2026-12-24): formato
    # arredondado, cesto frontal que abre/fecha (abertura 0=fechado, 1=aberto),
    # puxador e painel digital, SEM marca. z = base apoiada (bancada/mesa).
    box("airfryer_corpo", (x, y, z+.50*s), (.98*s,.92*s,1.0*s), 'preto', bevel=.20*s)
    sph("airfryer_topo", (x, y, z+.98*s), (.46*s,.42*s,.20*s), 'preto')  # ombro arredondado
    box("airfryer_saida_ar", (x, y+.30*s, z+.92*s), (.52*s,.30*s,.10*s), 'metal_escuro', bevel=.04*s)
    for i in range(4):
        box(f"airfryer_grade_ar{i}", (x-.18*s+i*.12*s, y+.16*s, z+.96*s), (.05*s,.05*s,.12*s), 'preto', bevel=.01)
    for dx in (-.34,.34):
        cyl("airfryer_pe", (x+dx*s, y-.28*s, z+.03*s), .07*s, .07*s, 'metal_escuro')
    # painel digital inclinado no topo da frente
    box("airfryer_painel", (x, y-.44*s, z+.86*s), (.62*s,.06*s,.30*s), 'metal_escuro', rot=(R(-14),0,0), bevel=.03*s)
    box("airfryer_visor", (x, y-.485*s, z+.90*s), (.40*s,.025*s,.15*s),
        'visor' if visor_ligado else 'impresso', rot=(R(-14),0,0), bevel=.01)
    if visor_ligado:  # digitos do timer (sem marca, so numeros de luz)
        for i, dx in enumerate([-.13,-.045,.045,.13]):
            box(f"airfryer_digito{i}", (x+dx*s, y-.505*s, z+.90*s), (.045*s,.012*s,.09*s),
                'lampada', rot=(R(-14),0,0), bevel=.004)
    for i, dx in enumerate([-.20,0,.20]):  # botoes de toque
        cyl(f"airfryer_botao{i}", (x+dx*s, y-.49*s, z+.74*s), .045*s, .03*s,
            'visor' if visor_ligado else 'impresso_cinza', rot=(R(76),0,0))
    # cesto frontal: frente + puxador + cesta interna que desliza p/ fora
    dy = -abertura*.62*s
    box("airfryer_cesto_frente", (x, y-.46*s+dy, z+.34*s), (.80*s,.08*s,.56*s), 'preto', bevel=.07*s)
    box("airfryer_cesto_moldura", (x, y-.505*s+dy, z+.34*s), (.64*s,.03*s,.42*s), 'metal_escuro', bevel=.04*s)
    cyl("airfryer_puxador", (x, y-.63*s+dy, z+.52*s), .055*s, .62*s, 'metal', rot=(0,R(90),0))
    for dx in (-.26,.26):
        box("airfryer_puxador_apoio", (x+dx*s, y-.545*s+dy, z+.52*s), (.07*s,.12*s,.07*s), 'metal_escuro', bevel=.02)
    if abertura > .05:  # cesta interna visivel, com paes de queijo dentro
        box("airfryer_cesta_fundo", (x, y-.18*s+dy, z+.14*s), (.70*s,.78*s,.05*s), 'metal_escuro', bevel=.02)
        for sx in (-1,1):
            box("airfryer_cesta_lado", (x+sx*.35*s, y-.18*s+dy, z+.30*s), (.04*s,.78*s,.34*s), 'metal', bevel=.015)
        box("airfryer_cesta_tras", (x, y+.20*s+dy, z+.30*s), (.70*s,.04*s,.34*s), 'metal', bevel=.015)
        for i,(dx,dyy) in enumerate([(-.18,-.30),(.16,-.28),(-.05,-.02),(.22,.08),(-.24,.10)]):
            sph(f"airfryer_pao{i}", (x+dx*s, y+dyy*s+dy, z+.34*s), (.15*s,.14*s,.12*s), 'pao')
def caixa_airfryer(x, y, z, rz=0):
    # Caixa de PAPELAO (relatorio Claude): desenho impresso, SEM tela acesa.
    box("caixa", (x, y, z), (1.05,.92,1.05), 'caixa', rot=(0,0,rz), bevel=.03)
    for sx in (-1,1):  # abas superiores
        box("caixa_aba", (x+sx*.27, y, z+.545), (.52,.90,.035), 'papelao_escuro', rot=(0,0,rz), bevel=.01)
    box("caixa_fita", (x, y, z+.57), (.20,.94,.03), 'papelao_escuro', rot=(0,0,rz), bevel=.008)
    box("caixa_fita_frente", (x, y-.465, z+.30), (.20,.02,.48), 'papelao_escuro', rot=(0,0,rz), bevel=.005)
    # desenho IMPRESSO da airfryer na frente (chapado, tinta fosca, sem luz)
    # airfryer ARREDONDADA impressa (correcao Ronilson cena 6): corpo oval,
    # cesto na frente com puxador grande, painel pequeno em cima, sem tela acesa
    sph("caixa_desenho", (x, y-.475, z-.02), (.31,.025,.36), 'impresso_cinza')
    box("caixa_desenho_painel", (x, y-.50, z+.22), (.30,.02,.11), 'impresso', rot=(0,0,rz), bevel=.04)
    box("caixa_desenho_cesto", (x, y-.50, z-.17), (.46,.02,.32), 'impresso', rot=(0,0,rz), bevel=.09)
    cyl("caixa_desenho_puxador", (x, y-.52, z-.03), .04, .42, 'vermelho', rot=(0,R(90),0))
    for sx in (-1,1):
        box("caixa_desenho_puxador_pe", (x+sx*.19, y-.505, z-.06), (.045,.02,.09), 'impresso', bevel=.015)
    for i in range(3):  # linhas de texto impressas (sem marca legivel)
        box(f"caixa_texto{i}", (x, y-.485, z+.40-i*.09), (.58-i*.12,.018,.045), 'impresso', rot=(0,0,rz), bevel=.005)
    box("caixa_selo", (x+.36, y-.485, z+.36), (.20,.018,.20), 'vermelho', rot=(0,0,rz), bevel=.02)

# ---------- CENARIO 1: cozinha do Augusto ----------
def cen_cozinha(escura=False, preparo=False, ceia=False):
    # COZINHA CANONICA (relatorio Claude 2026-12-24): a MESMA cozinha em
    # todos os videos/cenas - mesmo fogao, relogio, moveis, retrato e vela
    # nos cenarios 1, 6, 7 e nas cenas animadas. Variantes so ligam/desligam
    # chama, bancada de preparo e mesa de ceia por cima da base identica.
    plataforma()
    parede_fundo(); parede_lado(-4.0); parede_lado(4.0)
    janela(2.02, 2.90, 3.45, larg=1.55, alt=2.2)
    armario_cozinha(-2.15, 2.55)
    fogao(-2.15, 1.15, chama_ligada=not (escura or preparo or ceia))
    relogio(.15, 2.90, 4.35)
    # Correcao Ronilson 2026-12-24: retrato da Dona Rosa NUNCA atras da
    # cortina nem sobre enfeite; posicao final logo abaixo (parede, ao
    # lado da janela e abaixo deste relogio).
    mesa(1.42, 2.0, larg=2.2, prof=1.1)
    # Correcao Ronilson 2026-12-24 (substitui "sobre a mesa"): retrato
    # PENDURADO na parede, do lado da janela e ABAIXO do relogio, sem
    # sobrepor/atravessar enfeite nenhum. Conta das faixas (x):
    # prateleira termina em 0.20 (pote da direita ate 0.13), cortina
    # esquerda da janela comeca em 0.855, relogio base z=3.83.
    # Retrato s=.62: largura .589 -> x 0.231..0.819 (folga dos dois
    # lados); altura .744, centro z=3.30 -> topo 3.672, abaixo do
    # relogio com folga; pisca-pisca (z>=4.8) longe. Cabelo dentro
    # da moldura (ver retrato_rosa).
    retrato_rosa(.525, 2.88, 3.30, s=.62)
    vela(2.05, 2.15, 1.05)
    cadeira(.32, 2.0, rz=R(90)); cadeira(2.52, 2.0, rz=R(-90))
    arvore_natal(-2.45, .55, s=.76)
    pisca_parede(2.82, z0=5.35)
    box("tapete_cozinha", (.2, -.15, .035), (3.4, 1.9, .07), 'vermelho', bevel=.03)
    box("tapete_cozinha_centro", (.2, -.15, .075), (2.85, 1.4, .03), 'creme', bevel=.02)
    box("prateleira", (-.55, 2.80, 3.55), (1.5, .34, .09), 'madeira_escura', bevel=.02)
    for i,(dx,m) in enumerate([(-.55,'azul'),(-.18,'vermelho'),(.2,'amarelo'),(.55,'verde')]):
        cyl(f"prateleira_pote{i}", (-.55+dx, 2.80, 3.80), .13, .36, m)
    luminaria(0, .6, energia=90 if escura else 300)
    if escura:
        light("lua_janela", (2.4, 1.6, 3.4), 60, (.45,.60,1))
    if preparo:
        # bancada seca a direita com airfryer e toalhas
        box("bancada_preparo", (1.82, .55, .55), (1.9, 1.15, 1.1), 'madeira', bevel=.04)
        box("bancada_preparo_tampo", (1.82, .5, 1.14), (2.0, 1.25, .09), 'pedra', bevel=.02)
        airfryer(1.90, .72, 1.19, s=1.0, visor_ligado=True, abertura=.85)
        box("tomada", (3.86, .2, 1.65), (.06,.34,.34), 'branco', bevel=.02)
        cyl("fio_airfryer", (3.15, .35, 1.45), .03, 1.0, 'preto', rot=(R(70),0,R(-40)))
        for i, dx in enumerate([-.32, .14]):
            box(f"toalha{i}", (1.82+dx, -.06, .72), (.36,.07,.85), 'toalha' if i==0 else 'azul', bevel=.04)
        cyl("varal_toalha", (1.73, -.06, 1.18), .03, 1.1, 'metal', rot=(0,R(90),0))
        # Correcao Ronilson 2026-12-24: UMA airfryer so por cena, apoiada
        # na bancada/mesa, NUNCA no chao. A caixa que ficava no chao aqui
        # saiu: no preparo a airfryer ja esta fora da caixa, na bancada.
    if ceia:
        mesa(0, 1.15, larg=3.6, prof=1.45, alt=1.0)
        box("toalha_mesa", (0, 1.15, 1.10), (3.7, 1.55, .07), 'vermelho', bevel=.03)
        # cesta de paes de queijo no centro
        cyl("cesta", (0, 1.15, 1.30), .62, .34, 'caixa')
        torus("cesta_borda", (0, 1.15, 1.47), .62, .06, 'madeira_escura')
        import random; rng = random.Random(3)
        for i in range(13):
            a = rng.uniform(0, 6.28); rr = rng.uniform(0, .42)
            sph(f"pao{i}", (math.cos(a)*rr, 1.15+math.sin(a)*rr, 1.52+rng.uniform(0,.16)), (.20,.18,.16), 'pao')
        for dx in (-1.35, 1.35):
            vela(dx, 1.15, 1.14, s=.9)
            cyl("prato", (dx*.62, .72, 1.16), .30, .045, 'branco')
            sph("pao_prato", (dx*.62, .72, 1.27), (.17,.15,.13), 'pao')
        for dx in (-1.55, 1.55):
            cadeira(dx, .22, rz=R(180))
        cadeira(-2.15, 1.15, rz=R(90)); cadeira(2.15, 1.15, rz=R(-90))
        # porta aberta a direita c/ chuva fraca
        box("porta_moldura", (3.90, -.9, 1.75), (.16, 1.5, 3.5), 'madeira_escura', bevel=.03)
        box("noite_porta", (4.02, -.9, 1.75), (.05, 1.3, 3.3), 'azul_noite', bevel=.01)
        sph("lua_porta", (3.97, -.55, 2.9), (.04,.16,.16), 'lua')

# ---------- CENARIO 2: sala ----------
def cen_sala():
    plataforma(mat_piso='piso')
    parede_fundo('parede_sala'); parede_lado(-4.0, 'parede_sala'); parede_lado(4.0, 'parede_sala')
    janela(-2.35, 2.90, 3.35, larg=1.6, alt=2.2)
    # sofa
    box("sofa_base", (-.9, 1.95, .55), (3.1, 1.15, .75), 'sofa', bevel=.14)
    box("sofa_encosto", (-.9, 2.48, 1.18), (3.1, .38, 1.25), 'sofa', bevel=.14)
    for dx in (-1.62, 1.62):
        box("sofa_braco", (-.9+dx, 1.95, .92), (.42, 1.15, 1.05), 'sofa', bevel=.14)
    for dx in (-.78, .78):
        box("sofa_almofada", (-.9+dx, 1.82, .98), (1.38, .95, .30), 'sofa_claro', bevel=.12)
    box("almofada_verde", (-1.95, 2.22, 1.28), (.62,.24,.62), 'verde', rot=(R(-18),0,R(10)), bevel=.12)
    box("almofada_amarela", (.15, 2.22, 1.28), (.62,.24,.62), 'amarelo', rot=(R(-18),0,R(-8)), bevel=.12)
    # tapete
    box("tapete", (-.4, .35, .035), (3.6, 2.0, .07), 'vermelho', bevel=.03)
    box("tapete_centro", (-.4, .35, .075), (3.0, 1.45, .03), 'creme', bevel=.02)
    # mesa de centro com caixa
    mesa(1.35, .55, larg=1.7, prof=1.0, alt=.78)
    caixa_airfryer(1.35, .55, 1.38, rz=R(8))
    arvore_natal(2.25, 2.15, s=.78)
    pisca_parede(2.82, z0=5.0)
    # porta de saida a esquerda
    box("porta_moldura", (-3.90, -.55, 1.80), (.16, 1.55, 3.6), 'madeira_escura', bevel=.03)
    box("porta", (-3.84, -.55, 1.75), (.10, 1.38, 3.45), 'azul', bevel=.03)
    sph("macaneta", (-3.74, -1.05, 1.70), (.08,)*3, 'dourado')
    box("porta_moldura_clara", (-3.80, -.55, 3.62), (.12, 1.62, .14), 'creme', bevel=.02)
    sph("porta_luz_sala", (-3.72, -.55, 3.85), (.10,)*3, 'lampada')
    box("porta_tapete", (-3.35, -.55, .04), (.95, 1.25, .07), 'verde', bevel=.03)
    box("porta_janela", (-3.78, -.55, 2.75), (.06,.85,1.0), 'janela_vidro', bevel=.02)
    # quadro na parede: desenho claro do Beto e do Nando juntos
    # (personagens salvos: Beto bone vermelho/camiseta verde, Nando oculos/avental azul)
    box("quadro", (.9, 2.92, 3.9), (1.55,.08,1.10), 'madeira_escura', bevel=.02)
    box("quadro_arte", (.9, 2.87, 3.9), (1.38,.04,.93), 'creme', bevel=.01)
    sph("quadro_sol", (1.42, 2.84, 4.22), (.11,.03,.11), 'amarelo')
    box("quadro_chao", (.9, 2.845, 3.52), (1.30,.03,.16), 'verde', bevel=.01)
    # Beto (esquerda)
    box("quadro_beto_corpo", (.58, 2.84, 3.78), (.34,.04,.42), 'verde', bevel=.06)
    sph("quadro_beto_cabeca", (.58, 2.83, 4.13), (.19,.04,.20), 'pele_retrato')
    sph("quadro_beto_bone", (.58, 2.82, 4.27), (.20,.045,.11), 'vermelho')
    box("quadro_beto_aba", (.58, 2.80, 4.22), (.30,.05,.05), 'vermelho', bevel=.02)
    for sx in (-1,1):
        sph("quadro_beto_olho", (.58+sx*.07, 2.79, 4.14), (.028,.02,.038), 'preto')
        box("quadro_beto_braco", (.58+sx*.22, 2.84, 3.82), (.09,.04,.34), 'verde', rot=(0,sx*R(18),0), bevel=.03)
        sph("quadro_beto_mao", (.58+sx*.28, 2.83, 3.65), (.055,.03,.055), 'pele_retrato')
    torus("quadro_beto_sorriso", (.58, 2.79, 4.05), .06, .014, 'preto', scale=(1,.35,.7))
    # Nando (direita)
    box("quadro_nando_corpo", (1.22, 2.84, 3.78), (.34,.04,.42), 'branco', bevel=.06)
    box("quadro_nando_avental", (1.22, 2.815, 3.74), (.26,.04,.36), 'azul', bevel=.04)
    sph("quadro_nando_cabeca", (1.22, 2.83, 4.13), (.19,.04,.20), 'pele_retrato')
    sph("quadro_nando_cabelo", (1.22, 2.82, 4.28), (.19,.045,.09), 'madeira_escura')
    for sx in (-1,1):
        torus("quadro_nando_oculos", (1.22+sx*.085, 2.79, 4.15), .062, .013, 'preto', scale=(1,.35,1))
        sph("quadro_nando_olho", (1.22+sx*.085, 2.785, 4.15), (.026,.02,.036), 'preto')
        box("quadro_nando_braco", (1.22+sx*.22, 2.84, 3.82), (.09,.04,.34), 'branco', rot=(0,sx*R(18),0), bevel=.03)
        sph("quadro_nando_mao", (1.22+sx*.28, 2.83, 3.65), (.055,.03,.055), 'pele_retrato')
    box("quadro_nando_ponte", (1.22, 2.79, 4.17), (.06,.03,.025), 'preto', bevel=.005)
    torus("quadro_nando_sorriso", (1.22, 2.79, 4.05), .06, .014, 'preto', scale=(1,.35,.7))
    luminaria(-.6, .7, energia=320)
    light("tv_luz", (-.4, -1.6, 1.8), 55, (.55,.70,1))

# ---------- CENARIO 3: rua na chuva ----------
def casa_rua(x, y, larg, alt, m_parede, m_telhado, janelas=2):
    # Casa bonita e COMPLETA (correcao Ronilson 2026-12-24): janela inteira,
    # no lugar certo, com margem da parede e do telhado, nada cortado.
    # Grade da fachada calculada a partir da largura: porta a esquerda,
    # janelas distribuidas no espaco restante sem encostar nas bordas.
    fy = y - .8  # face da frente da casa
    # fundacao e corpo
    box("casa_fundacao", (x, y, .22), (larg+.24, 1.84, .44), 'pedra', bevel=.04)
    box("casa", (x, y, alt/2+.3), (larg, 1.6, alt), m_parede, bevel=.05)
    topo = alt + .3
    # faixa de acabamento sob o beiral e cantoneiras
    box("casa_faixa", (x, fy-.03, topo-.14), (larg+.1, .1, .28), 'branco', bevel=.02)
    for s_ in (-1, 1):
        box("casa_canto", (x+s_*(larg/2-.09), fy-.02, topo/2+.15), (.18, .08, topo-.3), 'branco', bevel=.02)
    # empena triangular fechando o telhado
    verts=[(x-larg/2,y-.8,topo),(x+larg/2,y-.8,topo),(x,y-.8,topo+1.02),
           (x-larg/2,y+.8,topo),(x+larg/2,y+.8,topo),(x,y+.8,topo+1.02)]
    faces=[(0,1,2),(5,4,3),(0,3,4,1),(1,4,5,2),(2,5,3,0)]
    me=bpy.data.meshes.new("empena"); me.from_pydata(verts,[],faces); me.update()
    ob=bpy.data.objects.new("empena",me); sc.collection.objects.link(ob); finish(ob,m_parede)
    # janelinha redonda da empena, centrada e inteira
    cyl("empena_janela_moldura", (x, fy-.04, topo+.42), .21, .09, 'branco', rot=(R(90),0,0))
    cyl("empena_janela_luz", (x, fy-.09, topo+.42), .155, .05, 'janela_luz', rot=(R(90),0,0))
    for s_ in (-1, 1):
        box("telhado", (x+s_*larg*.25, y, topo+.54), (larg*.66, 2.05, .15), m_telhado,
            rot=(0, s_*R(38), 0), bevel=.03)
    cyl("telhado_cumeeira", (x, y, topo+1.06), .09, 2.05, m_telhado, rot=(R(90),0,0))
    # chamine com fumacinha
    box("chamine", (x+larg*.30, y+.25, topo+1.05), (.42,.42,1.15), 'tijolo', bevel=.03)
    box("chamine_tampa", (x+larg*.30, y+.25, topo+1.66), (.56,.56,.12), 'pedra', bevel=.02)
    pass  # sem fumaca-bolinha
    # porta a esquerda, inteira, com moldura, degrau e luzinha
    porta_x = x - larg/2 + .62
    box("porta_moldura_casa", (porta_x, fy-.04, 1.32), (.92,.1,2.34), 'branco', bevel=.03)
    box("porta_casa", (porta_x, fy-.09, 1.28), (.76,.08,2.18), 'madeira_escura', bevel=.03)
    box("porta_vidro", (porta_x, fy-.14, 1.92), (.46,.04,.62), 'janela_luz', bevel=.02)
    box("porta_vidro_cruz_v", (porta_x, fy-.17, 1.92), (.05,.03,.62), 'madeira_escura', bevel=.005)
    box("porta_vidro_cruz_h", (porta_x, fy-.17, 1.92), (.46,.03,.05), 'madeira_escura', bevel=.005)
    sph("macaneta_casa", (porta_x+.28, fy-.17, 1.18), (.06,)*3, 'dourado')
    box("porta_degrau", (porta_x, fy-.28, .16), (1.1,.55,.32), 'pedra', bevel=.04)
    sph("porta_luz", (porta_x+.62, fy-.18, 2.28), (.09,)*3, 'lampada')
    # guirlanda de natal na porta
    torus("guirlanda", (porta_x, fy-.18, 1.30), .21, .065, 'verde_escuro')
    for i in range(6):
        a = i*math.pi/3
        sph(f"guirlanda_luz{i}", (porta_x+math.cos(a)*.21, fy-.25, 1.30+math.sin(a)*.21), (.04,)*3, LUZES_ARVORE[i%4])
    # janelas: area livre entre a porta e a borda direita, com margem dos dois lados
    area_ini = porta_x + .62          # depois da porta + margem
    area_fim = x + larg/2 - .42       # margem da borda direita
    jan_larg, jan_alt = .54, .92
    n = max(1, janelas)
    for i in range(n):
        if n == 1:
            jx = (area_ini + area_fim) / 2
        else:
            jx = area_ini + jan_larg/2 + i*((area_fim-area_ini-jan_larg)/(n-1))
        jz = 1.72
        box("janela_casa_moldura", (jx, fy-.04, jz), (jan_larg+.16,.1,jan_alt+.16), 'branco', bevel=.02)
        box("janela_casa_luz", (jx, fy-.10, jz), (jan_larg,.05,jan_alt), 'janela_luz', bevel=.01)
        box("janela_casa_cruz_v", (jx, fy-.14, jz), (.05,.03,jan_alt), 'branco', bevel=.005)
        box("janela_casa_cruz_h", (jx, fy-.14, jz), (jan_larg,.03,.05), 'branco', bevel=.005)
        box("janela_peitoril_casa", (jx, fy-.14, jz-jan_alt/2-.13), (jan_larg+.3,.26,.09), 'branco', bevel=.02)
        # floreira com flores sob a janela
        box("floreira", (jx, fy-.20, jz-jan_alt/2-.30), (jan_larg+.12,.24,.20), 'vermelho', bevel=.03)
        for k, dx in enumerate([-.22, 0, .22]):
            sph(f"flor{k}", (jx+dx, fy-.24, jz-jan_alt/2-.16), (.085,)*3,
                ['rosa','amarelo','vermelho'][k])
            sph(f"folha{k}", (jx+dx+.09, fy-.20, jz-jan_alt/2-.20), (.07,)*3, 'verde')
    # pisca no beiral, seguindo a largura inteira da casa
    n_pisca = 11
    for i in range(n_pisca):
        t = i/(n_pisca-1)
        sph(f"pisca_casa{i}", (x-larg/2+.18+t*(larg-.36), fy-.16, topo-.34-math.sin(t*math.pi)*.20),
            (.055,)*3, LUZES_ARVORE[i%4])
def poste(x, y, energia=150):
    cyl("poste", (x, y, 2.1), .09, 4.2, 'metal_escuro')
    cyl("poste_braco", (x, y-.42, 4.18), .06, .95, 'metal_escuro', rot=(R(90),0,0))
    sph("poste_lampada", (x, y-.85, 4.05), (.19,.19,.24), 'lampada')
    cone("poste_chapeu", (x, y-.85, 4.32), .34, .06, .26, 'metal_escuro')
    light("poste_luz", (x, y-.95, 3.85), energia, (1,.72,.38))
def chuva(x0=-3.8, x1=3.8, y0=-2.2, y1=2.6, n=150, seed=9):
    import random; rng = random.Random(seed)
    n = int(n*.55)
    for i in range(n):
        cyl(f"chuva{i}", (rng.uniform(x0,x1), rng.uniform(y0,y1), rng.uniform(.4,5.6)),
            .008, rng.uniform(.28,.5), 'agua_clara', rot=(R(9),0,0), verts=5)
def cen_rua():
    # plataforma rua: calcada atras, asfalto frente
    chao_exterior('asfalto')
    box("calcada", (0, 1.55, .02), (36, 2.5, .36), 'calcada', bevel=0)
    box("asfalto", (0, -2.6, -.10), (36, 6.2, .30), 'asfalto', bevel=0)
    box("meio_fio", (0, .28, .10), (36, .22, .22), 'pedra', bevel=0)
    box("calcada_frente", (0, -6.4, .02), (36, 1.8, .36), 'calcada', bevel=0)
    for i in range(13):
        box(f"faixa{i}", (-9.6+i*1.6, -2.4, .065), (.85,.22,.03), 'branco', bevel=.01)
    casa_rua(-2.75, 3.15, 2.9, 3.6, 'parede', 'vermelho')
    casa_rua(.15, 3.30, 2.7, 4.3, 'parede_sala', 'azul')
    casa_rua(2.95, 3.15, 2.7, 3.3, 'rosa', 'verde_escuro')
    casa_rua(-5.85, 3.25, 2.9, 4.0, 'creme', 'verde_escuro')
    casa_rua(5.85, 3.25, 2.9, 3.9, 'parede', 'vermelho')
    casa_rua(-8.9, 3.4, 2.9, 3.4, 'rosa', 'azul')
    casa_rua(8.9, 3.4, 2.9, 4.2, 'parede_sala', 'vermelho')
    poste(-1.95, .75); poste(1.95, .75); poste(-6.6, .75, energia=110); poste(6.8, .75, energia=110)
    arvore_rua(-4.55, 1.35, s=.95); arvore_rua(4.65, 1.35, s=1.05)
    ceu_noite(seed=23)
    # poças refletindo
    for i, (x, y, s) in enumerate([(-1.9,-.9,1.0),(.6,-1.7,1.25),(2.4,-.55,.8),(-.7,.75,.65)]):
        cyl(f"poca{i}", (x, y, .07 if y<0 else .215), .48*s, .025, 'poca', verts=28).scale = (1.35,.75,1)
        box(f"poca_brilho{i}", (x-.14*s, y-.08, .095 if y<0 else .24), (.34*s,.05*s,.012), 'janela_luz', rot=(0,0,R(18)), bevel=.01)
    arvore_natal(-2.95, 1.15, s=.52)
    chuva()
    light("noite_rua", (0, -2.5, 5.5), 120, (.45,.60,1))
    sph("lua_rua", (3.1, 4.6, 6.1), (.42,.12,.42), 'lua')

# ---------- CENARIO 4: portao e cerca ----------
def cen_portao():
    chao_exterior('grama')
    box("chao_molhado", (0, .3, -.14), (30, 16, .30), 'terra', bevel=0)
    ceu_noite(seed=29)
    box("caminho", (0, -.6, .03), (2.2, 4.6, .06), 'pedra', bevel=.02)
    for i in range(6):
        box(f"pedra_caminho{i}", ((-.4 if i%2 else .4), -2.2+i*.78, .075), (.95,.6,.05), 'calcada', bevel=.04)
    # casa ao fundo c/ janela acesa
    casa_rua(1.9, 3.6, 3.4, 3.9, 'parede', 'vermelho')
    casa_rua(-3.4, 4.1, 3.0, 3.5, 'parede_sala', 'azul')
    casa_rua(5.6, 4.1, 3.0, 4.1, 'rosa', 'verde_escuro')
    arvore_rua(-5.6, 2.2, s=1.15); arvore_rua(6.9, 1.6, s=1.0)
    arvore_natal(-2.9, 2.9, s=.7)
    # portao de ferro (esquerda-centro)
    gy = 1.15
    for px in (-2.55, -.15):
        box("pilar_portao", (px, gy, 1.55), (.42,.42,3.1), 'tijolo', bevel=.04)
        sph("pilar_bola", (px, gy, 3.28), (.27,)*3, 'pedra')
        sph("pilar_lampada", (px, gy-.35, 2.75), (.13,)*3, 'lampada')
    for i in range(11):
        x = -2.32 + i*.20
        cyl(f"grade{i}", (x, gy, 1.45), .038, 2.9, 'metal_escuro', verts=10)
        cone(f"grade_ponta{i}", (x, gy, 3.02), .075, .01, .24, 'metal_escuro', verts=10)
    for z in (.45, 1.55, 2.65):
        box(f"grade_h{z}", (-1.32, gy, z), (2.25,.07,.11), 'metal_escuro', bevel=.015)
    # cadeado + corrente
    box("cadeado", (-.42, gy-.16, 1.55), (.36,.16,.44), 'dourado', bevel=.05)
    torus("cadeado_arco", (-.42, gy-.16, 1.88), .16, .04, 'metal')
    for i in range(6):
        torus(f"corrente{i}", (-.85+i*.17, gy-.13, 1.72-math.sin(i/5*math.pi)*.14), .075, .025, 'metal', rot=(R(90),0,R(i*40)))
    # cerca de madeira (direita) com passagem baixa
    for i in range(9):
        x = .55 + i*.42
        if 3 <= i <= 5:
            continue  # PASSAGEM BAIXA: vao livre, precisam se abaixar p/ passar
        box(f"cerca{i}", (x, gy, .95), (.34,.09,1.9), 'madeira_clara', bevel=.03)
        cone(f"cerca_ponta{i}", (x, gy, 1.98), .20, .02, .22, 'madeira', verts=4)
    # travessa baixa e torta sobre o vao (altura livre ~1.05: so abaixado passa)
    box("cerca_travessa_baixa", (2.23, gy, 1.22), (1.55,.10,.30), 'madeira_clara', rot=(0,R(4),0), bevel=.03)
    box("cerca_tabua_pendurada", (2.78, gy-.04, .88), (.30,.07,.62), 'madeira_clara', rot=(0,R(9),0), bevel=.03)
    for px in (1.52, 2.94):  # postes quebrados nas bordas do vao
        box("cerca_poste_quebrado", (px, gy, .62), (.30,.10,1.24), 'madeira', bevel=.03)
    box("passagem_chao", (2.23, gy, .045), (1.35,1.5,.05), 'terra', bevel=.02)
    for z in (.55, 1.45):  # ripas so nos trechos inteiros, nao cruzando o vao
        box(f"cerca_ripa_esq{z}", (1.05, gy+.09, z), (1.35,.07,.16), 'madeira_escura', bevel=.02)
        box(f"cerca_ripa_dir{z}", (3.45, gy+.09, z), (1.35,.07,.16), 'madeira_escura', bevel=.02)
    # arbustos dos dois lados da passagem
    import random; rng = random.Random(4)
    for bx in (.85, 3.62):  # arbustos longe do buraco, passagem visivel
        for i in range(9):
            sph(f"arbusto{i}", (bx+rng.uniform(-.42,.42), gy+rng.uniform(-.3,.25), rng.uniform(.35,1.15)),
                (rng.uniform(.26,.40),)*3, 'verde' if i%2 else 'verde_escuro')
        for i in range(6):
            sph(f"arbusto_luz{i}", (bx+rng.uniform(-.5,.5), gy-.42, rng.uniform(.4,1.25)), (.05,)*3, LUZES_ARVORE[i%4])
    # placas de grama e pocas
    box("grama_esq", (-2.9, -.9, .04), (2.2, 3.2, .08), 'grama', bevel=.03)
    box("grama_dir", (2.9, -.9, .04), (2.2, 3.2, .08), 'grama', bevel=.03)
    for i, (x, y) in enumerate([(-.9,-1.8),(.85,-.75)]):
        cyl(f"poca_portao{i}", (x, y, .075), .55, .025, 'poca', verts=26).scale = (1.3,.7,1)
    # cerca continua para os dois lados ate sair do quadro
    for i in range(16):
        for sx in (-1, 1):
            x = sx*(4.35 + i*.42)
            box(f"cerca_ext{i}_{sx}", (x, gy, .95), (.34,.09,1.9), 'madeira_clara', bevel=.03)
            cone(f"cerca_ext_ponta{i}_{sx}", (x, gy, 1.98), .20, .02, .22, 'madeira', verts=4)
    for z in (.55, 1.45):
        box(f"cerca_ext_ripa{z}", (0, gy+.09, z), (22,.07,.16), 'madeira_escura', bevel=0)
    poste(-3.35, -.35, energia=170)
    chuva(n=130, seed=13)
    light("noite_portao", (1.5, -2.2, 5.2), 110, (.45,.60,1))
    light("passagem_luz", (2.23, -.6, 2.2), 60, (1,.76,.45))  # buraco legivel

# ---------- CENARIO 5: piscina ----------
def cen_piscina():
    # Piscina que LE como piscina (correcao Ronilson 2026-12-24): agua turquesa
    # iluminada por dentro, borda de pedra clara, azulejo so na faixa interna,
    # escada de metal, raias no fundo. Nada de faixa azul/branco/vermelho confusa.
    chao_exterior('grama')
    box("deck", (0, -1.2, -.14), (30, 13, .30), 'pedra', bevel=0)
    for i in range(-8, 9):
        box(f"deck_linha{i}", (i*.92, -1.2, .02), (.035, 12.6, .03), 'calcada', bevel=0)
    ceu_noite(seed=31)
    # bacia da piscina: borda de pedra clara em moldura
    box("piscina_base", (0, .95, .18), (7.0, 4.0, .42), 'pedra_clara', bevel=.08)
    box("piscina_fundo", (0, .95, .34), (6.3, 3.3, .18), 'azulejo_piscina', bevel=.04)
    # raias escuras no fundo, visiveis sob a agua
    for i, rx in enumerate([-2.1, -.7, .7, 2.1]):
        box(f"raia{i}", (rx, .95, .445), (.20, 2.95, .02), 'azul', bevel=0)
    # agua turquesa iluminada
    box("piscina_agua", (0, .95, .50), (6.3, 3.3, .16), 'agua_piscina', bevel=.04)
    # faixa de azulejo na parede interna da borda (so ali)
    box("azulejo_frente", (0, -.72, .52), (6.3, .07, .30), 'azulejo_piscina', bevel=.01)
    box("azulejo_fundo", (0, 2.62, .52), (6.3, .07, .30), 'azulejo_piscina', bevel=.01)
    for s_ in (-1, 1):
        box("azulejo_lado", (s_*3.17, .95, .52), (.07, 3.3, .30), 'azulejo_piscina', bevel=.01)
    # luzes subaquaticas brilhando na parede interna
    for i, lx in enumerate([-2.2, 0, 2.2]):
        cyl(f"luz_sub{i}", (lx, -.66, .50), .13, .05, 'lampada', rot=(R(90),0,0))
    import random; rng = random.Random(8)
    for i in range(26):  # ondinhas brancas na superficie
        torus(f"onda{i}", (rng.uniform(-2.85,2.85), rng.uniform(-.45,2.35), .595),
              rng.uniform(.13,.28), .015, 'agua_clara', scale=(1,.55,1))
    for i in range(55):  # pingos de chuva na agua
        cyl(f"pingo{i}", (rng.uniform(-3.0,3.0), rng.uniform(-.55,2.45), rng.uniform(.62,.92)),
            .010, .16, 'agua_clara', verts=5)
    # escada de metal dos dois lados, entrando na agua
    for ex in (-2.75, 2.75):
        for s_ in (-1, 1):
            cyl("escada_piscina", (ex+s_*.26, -.78, .78), .04, 1.25, 'metal')
            torus("escada_curva", (ex+s_*.26, -.62, 1.40), .17, .04, 'metal', rot=(0,R(90),0))
        for z in (.38, .70, 1.02):
            cyl("degrau_piscina", (ex, -.78, z), .035, .52, 'metal', rot=(0,R(90),0))
    # degraus de canto dentro da piscina
    for i, (w, z) in enumerate([(1.5,.30),(1.1,.44),(.7,.58)]):
        box(f"degrau_canto{i}", (-3.15+w/2, 2.6-w/2, z-.14), (w, w, .28), 'azulejo_piscina', bevel=.03)
    # boia e bola na agua
    torus("boia", (1.85, 1.75, .66), .42, .15, 'vermelho')
    torus("boia_faixa", (1.85, 1.75, .70), .42, .10, 'branco')
    sph("bola_praia", (-1.7, .15, .78), (.30,)*3, 'amarelo')
    sph("bola_praia_faixa", (-1.7, .15, .80), (.305,.305,.13), 'vermelho')
    # fundo: muro quente simples com cerca-viva, casas atras (sem faixa de azulejo)
    box("muro", (0, 3.35, .85), (30, .3, 1.7), 'parede', bevel=0)
    box("muro_topo", (0, 3.35, 1.76), (30, .44, .14), 'tijolo', bevel=0)
    for i in range(15):
        sph(f"cerca_viva{i}", (-7+i*1.0, 3.05, 1.38), (.46,.38,.42), 'verde_escuro' if i%2 else 'verde')
    casa_rua(-2.35, 4.85, 2.7, 3.8, 'parede', 'vermelho')
    casa_rua(2.45, 4.85, 2.7, 3.4, 'parede_sala', 'azul')
    casa_rua(-6.1, 5.0, 2.9, 3.6, 'rosa', 'verde_escuro')
    casa_rua(6.2, 5.0, 2.9, 4.0, 'creme', 'vermelho')
    arvore_rua(-5.7, 2.4, s=.95); arvore_rua(5.4, 2.4, s=.9)
    pisca_parede(3.12, z0=2.15, larg=13.0, queda=.5)
    arvore_natal(3.95, 1.35, s=.72)
    arvore_natal(-4.0, 1.7, s=.58)
    # espreguicadeiras e guarda-sol no deck (frente, fora da agua)
    for ex, rz in [(1.5, R(-14)), (-2.35, R(12))]:
        box("espreguicadeira", (ex, -1.72, .30), (.85, 1.9, .16), 'branco', rot=(R(-6),0,rz), bevel=.05)
        box("espreguicadeira_encosto", (ex+.22, -2.52, .66), (.85, .16, .95), 'azul', rot=(R(28),0,rz), bevel=.05)
        box("toalha_espreguicadeira", (ex, -1.62, .42), (.62, 1.15, .07), 'amarelo', rot=(R(-6),0,rz), bevel=.03)
    cyl("guarda_sol_mastro", (-3.85, -2.5, 1.35), .045, 2.7, 'metal')
    cone("guarda_sol", (-3.85, -2.5, 2.45), 1.05, .06, .55, 'verde')
    chuva(n=120, seed=17)
    light("piscina_luz_agua", (0, .95, 1.6), 210, (.35,.68,1))
    light("piscina_luz_quente", (-2.8, -1.8, 4.2), 150, (1,.76,.45))
    sph("lua_piscina", (-4.4, 6.0, 6.9), (.42,.12,.42), 'lua')

CENARIOS = [
    ("1-cozinha", lambda: cen_cozinha(), (1.2,-6.3,3.35), (-.15,1.35,2.0), 26),
    ("2-sala", cen_sala, (1.2,-6.3,3.3), (-.15,1.35,1.95), 26),
    ("3-rua-chuva", cen_rua, (2.55,-6.3,2.85), (-.35,1.2,2.3), 32),
    ("4-portao-cerca", cen_portao, (2.6,-6.4,2.8), (-.25,1.1,2.0), 32),
    ("5-piscina", cen_piscina, (2.3,-6.7,3.6), (-.25,1.05,1.5), 30),
    ("6-preparo", lambda: cen_cozinha(preparo=True), (1.2,-6.3,3.35), (-.15,1.35,1.95), 26),
    ("7-ceia", lambda: cen_cozinha(ceia=True), (1.25,-6.4,3.45), (-.15,1.3,1.95), 26),
    # closes um por um (antes/depois a pedido do Ronilson)
    ("close-quadro", cen_sala, (.9,-1.2,3.9), (.9,2.9,3.9), 30),
    ("close-caixa", cen_sala, (1.35,-2.0,1.6), (1.35,.55,1.35), 30),
    ("close-airfryer", lambda: cen_cozinha(preparo=True), (1.9,-2.2,2.0), (1.9,.6,1.7), 30),
    ("close-janela", lambda: cen_cozinha(), (2.02,-.6,3.45), (2.02,2.9,3.45), 30),
    ("close-retrato", lambda: cen_cozinha(), (.45,-.4,3.55), (.45,2.9,3.55), 30),
    ("close-cerca", cen_portao, (2.23,-2.6,1.3), (2.23,1.15,1.0), 30),
]

def juntar_grupo(objs):
    # assa bevel e junta por material: render muito mais leve, visual igual
    dg = bpy.context.evaluated_depsgraph_get()
    meshes = [o for o in objs if o.type == 'MESH']
    outros = [o for o in objs if o.type != 'MESH']
    for o in meshes:
        if o.modifiers:
            me = bpy.data.meshes.new_from_object(o.evaluated_get(dg))
            o.modifiers.clear(); o.data = me
    por_mat = {}
    for o in meshes:
        chave = o.data.materials[0].name if o.data.materials else '_sem'
        por_mat.setdefault(chave, []).append(o)
    juntos = []
    for chave, lista in por_mat.items():
        if len(lista) == 1:
            juntos.append(lista[0]); continue
        bpy.ops.object.select_all(action='DESELECT')
        for o in lista: o.select_set(True)
        bpy.context.view_layer.objects.active = lista[0]
        bpy.ops.object.join()
        lista[0].name = 'junto_' + chave
        juntos.append(lista[0])
    return juntos + outros

cam_data = bpy.data.cameras.new("Camera"); cam_data.lens = 36
cam = bpy.data.objects.new("Camera", cam_data); sc.collection.objects.link(cam); sc.camera = cam
def look_at(o, target):
    o.rotation_euler = (Vector(target)-o.location).to_track_quat('-Z','Y').to_euler()

import sys
so = sys.argv[sys.argv.index('--')+1] if '--' in sys.argv else None
grupos = {}
for nome, fn, campos, alvo, lente in CENARIOS:
    if so and not any(t in nome for t in so.split(',')):
        grupos[nome] = []
        continue
    CUR = []
    fn()
    grupos[nome] = juntar_grupo(list(CUR))
    print("CENARIO", nome, len(CUR), "->", len(grupos[nome]), "objetos", flush=True)
for nome, fn, campos, alvo, lente in CENARIOS:
    if so and not any(t in nome for t in so.split(',')): continue
    for outro, objs in grupos.items():
        for o in objs: o.hide_render = (outro != nome)
    cam.location = campos; cam_data.lens = lente; look_at(cam, alvo)
    sc.render.filepath = os.path.join(OUT, "fotos", nome + ".png")
    bpy.ops.render.render(write_still=True)
    print("FOTO OK", nome)

if not so or 'salvar' in so:
    bpy.ops.wm.save_as_mainfile(filepath=os.path.join(OUT, "cenarios-3d-v2.blend"))
print("SALVO cenarios-3d-v2.blend")
