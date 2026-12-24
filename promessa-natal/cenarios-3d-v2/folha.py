from PIL import Image, ImageDraw, ImageFont
import os
RAIZ=os.path.expanduser("~/workspace/projeto-historias/promessa-natal/cenarios-3d-v2")
nomes=[("1-cozinha","1 - Cozinha do Seu Augusto"),("2-sala","2 - Sala do Beto e do Nando"),
("3-rua-chuva","3 - Rua na chuva"),("4-portao-cerca","4 - Portao e cerca"),
("5-piscina","5 - Piscina do condominio"),("6-preparo","6 - Preparo na cozinha"),
("7-ceia","7 - Ceia final")]
fonte=ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf",24)
titulo=ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf",44)
W,H=405,720
folha=Image.new("RGB",(W*4+50,H*2+190),(18,20,34))
d=ImageDraw.Draw(folha)
d.text((30,28),"A PROMESSA DE NATAL - cenarios 3D COMPLETOS",font=titulo,fill=(255,220,120))
d.text((30,86),"Ambiente inteiro: chao, paredes, teto e entorno. Nada flutuando, nada cortado.",font=fonte,fill=(230,230,240))
for i,(arq,rot) in enumerate(nomes):
    im=Image.open(os.path.join(RAIZ,"fotos",arq+".png")).convert("RGB").resize((W,H),Image.LANCZOS)
    x=10+(i%4)*(W+10); y=140+(i//4)*(H+50)
    folha.paste(im,(x,y))
    d.rounded_rectangle([x+8,y+H-48,x+8+d.textlength(rot,font=fonte)+22,y+H-6],10,fill=(0,0,0))
    d.text((x+19,y+H-42),rot,font=fonte,fill=(255,255,255))
folha.save(os.path.join(RAIZ,"folha-cenarios-3d-v2.jpg"),quality=90)
print("folha pronta",folha.size)
