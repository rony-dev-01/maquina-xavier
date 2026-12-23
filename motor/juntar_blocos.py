#!/usr/bin/env python3
"""Junta os blocos renderizados (LABS: render por cena/bloco, em paralelo,
refazer so o bloco que mudou, continuar de onde parou, juntar no final).

Uso: python motor/juntar_blocos.py [pasta-blocos] [saida.mp4]
Espera bloco-01-02.mp4, bloco-03-04.mp4, ... em ordem, sem buraco.
"""
import subprocess
import sys
from pathlib import Path

BASE = Path(__file__).resolve().parent.parent
pasta = Path(sys.argv[1]) if len(sys.argv) > 1 else BASE / "saida" / "blocos"
saida = Path(sys.argv[2]) if len(sys.argv) > 2 else BASE / "saida" / "video-juntado.mp4"

blocos = sorted(pasta.glob("bloco-*.mp4"))
if not blocos:
    sys.exit(f"Nenhum bloco em {pasta}. Renderize os blocos antes.")

# confere continuidade: bloco-01-02, bloco-03-04, ...
esperado = 1
for b in blocos:
    ini, fim = (int(x) for x in b.stem.split("-")[1:3])
    if ini != esperado:
        sys.exit(f"Buraco nos blocos: esperava cena {esperado}, achei {b.name}")
    esperado = fim + 1
print(f"{len(blocos)} blocos, cenas 1-{esperado - 1}:", ", ".join(b.name for b in blocos))

lista = pasta / "lista.txt"
lista.write_text("".join(f"file '{b.resolve()}'\n" for b in blocos))
saida.parent.mkdir(parents=True, exist_ok=True)
# re-encode leve: concat copy glitcha na emenda de audio/video entre blocos
r = subprocess.run(
    ["ffmpeg", "-y", "-f", "concat", "-safe", "0", "-i", str(lista),
     "-c:v", "libx264", "-crf", "16", "-preset", "veryfast",
     "-c:a", "aac", "-b:a", "192k", "-movflags", "+faststart", str(saida)])
if r.returncode != 0:
    sys.exit("ffmpeg falhou ao juntar os blocos")
print(f"Pronto: {saida}")
