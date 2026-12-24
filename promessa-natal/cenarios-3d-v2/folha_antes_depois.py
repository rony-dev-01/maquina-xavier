from PIL import Image, ImageDraw, ImageFont
import os
RAIZ=os.path.expanduser("~/workspace/projeto-historias/promessa-natal")
# (titulo, foto antiga, recorte antigo xywh relativo, close novo)
itens=[
 ("1 - Quadro da sala: Beto e Nando juntos","cenarios-3d-completos/fotos/2-sala.png",(.52,.18,.98,.42),"close-quadro.png"),
 ("2 - Airfryer cenario 6: cesto abre, puxador, painel","cenarios-3d-completos/fotos/6-preparo.png",(.55,.35,1.0,.72),"close-airfryer.png"),
 ("3 - Caixa cenario 2: papelao, desenho impresso","cenarios-3d-completos/fotos/2-sala.png",(.55,.42,1.0,.72),"close-caixa.png"),
 ("4 - Janela: vidro, ceu da noite, chuva fora","cenarios-3d-completos/fotos/1-cozinha.png",(.58,.16,1.0,.50),"close-janela.png"),
 ("5 - Cerca cenario 4: buraco baixo (cintura)","cenarios-3d-completos/fotos/4-portao-cerca.png",(.45,.38,1.0,.75),"close-cerca.png"),
]
fonte=ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf",26)
titulo=ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf",40)
W,H=460,560
folha=Image.new("RGB",(W*2+30,(H+70)*len(itens)+110),(18,20,34))
d=ImageDraw.Draw(folha)
d.text((30,26),"ANTES x DEPOIS - um por um (relatorio Claude)",font=titulo,fill=(255,220,120))
for i,(rot,antiga,rec,nova) in enumerate(itens):
    y=100+i*(H+70)
    d.text((20,y),rot,font=fonte,fill=(255,255,255))
    im=Image.open(os.path.join(RAIZ,antiga)).convert("RGB")
    w,h=im.size; x0,y0,x1,y1=[int(a*b) for a,b in zip(rec,(w,h,w,h))]
    antes=im.crop((x0,y0,x1,y1)).resize((W,H),Image.LANCZOS)
    depois=Image.open(os.path.join(RAIZ,"cenarios-3d-v2/fotos",nova)).convert("RGB").resize((W,H),Image.LANCZOS)
    folha.paste(antes,(10,y+40)); folha.paste(depois,(W+20,y+40))
    for x,lab in [(10,"ANTES"),(W+20,"DEPOIS")]:
        d.rounded_rectangle([x+8,y+48,x+150,y+88],8,fill=(0,0,0))
        d.text((x+20,y+55),lab,font=fonte,fill=(255,220,120))
folha.save(os.path.join(RAIZ,"cenarios-3d-v2/folha-antes-depois.jpg"),quality=90)
print("folha antes/depois pronta",folha.size)
