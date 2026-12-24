import os,sys,wave
import numpy as np
from PIL import Image,ImageDraw,ImageFont
BASE=sys.argv[1]; DUR=float(sys.argv[2]); OFF=float(sys.argv[3]); VOZ=sys.argv[4]
LEG=eval(sys.argv[5]); OUT=sys.argv[6]
SR=48000
def load(p):
    with wave.open(p) as w:
        sr=w.getframerate(); a=np.frombuffer(w.readframes(w.getnframes()),dtype=np.int16).astype(float)/32768
    return np.interp(np.linspace(0,len(a)-1,int(len(a)*SR/sr)),np.arange(len(a)),a) if sr!=SR else a
mix=np.zeros(int(SR*DUR)); voz=load(os.path.join(BASE,VOZ)); i=int(OFF*SR)
voz=voz*(0.65/(np.abs(voz).max() or 1))  # voz normalizada, pico -3,7dB, sem estourar
mix[i:i+len(voz)]+=voz[:len(mix)-i]
rng=np.random.default_rng(11); tt=np.arange(len(mix))/SR
ruido=np.convolve(rng.standard_normal(len(mix)),np.ones(240)/240,mode='same')
duck=np.where((tt>OFF)&(tt<OFF+1.3),.35,1.)
mix+=ruido*.010*duck
for off in np.arange(DUR-.7,DUR-.05,.24):
    j=int(off*SR); n=int(.09*SR); t2=np.arange(n)/SR
    mix[j:j+n]+=np.sin(2*np.pi*95*t2)*np.exp(-28*t2)*.04
pico=np.abs(mix).max()
if pico>0.71: mix*=0.71/pico  # teto -3dBFS, nunca clipar
print('mix pico',round(float(np.abs(mix).max()),3),'rms',round(float(np.sqrt(np.mean(mix*mix))),3))
with wave.open(os.path.join(BASE,OUT),'wb') as w:
    w.setnchannels(1);w.setsampwidth(2);w.setframerate(SR);w.writeframes((mix*32767).astype(np.int16).tobytes())
W,H=720,1280
font=ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf",66)
fp=ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf",30)
os.makedirs(os.path.join(BASE,"legendas"),exist_ok=True)
for idx,(a,b,txt) in enumerate(LEG):
    img=Image.new("RGBA",(W,H),(0,0,0,0)); d=ImageDraw.Draw(img)
    bb=d.textbbox((0,0),txt,font=font,stroke_width=7)
    d.text(((W-(bb[2]-bb[0]))/2-bb[0],H*.80-(bb[3]-bb[1])/2-bb[1]),txt,font=font,fill=(255,255,255,255),stroke_width=7,stroke_fill=(0,0,0,255))
    img.save(os.path.join(BASE,"legendas",f"leg{idx}.png"))
img=Image.new("RGBA",(W,H),(0,0,0,0)); d=ImageDraw.Draw(img)
d.text((W-118,26),"#publi",font=fp,fill=(255,255,255,210),stroke_width=3,stroke_fill=(0,0,0,200))
img.save(os.path.join(BASE,"legendas/publi.png")); print("montar ok",OUT)
