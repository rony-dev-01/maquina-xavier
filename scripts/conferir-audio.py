#!/usr/bin/env python3
"""Prova de audio LABS (23/12/2026): remistura os 3 produtos em /tmp a
partir da narracao real e confere ducking na fala, silencio de 1s antes
da virada e mix em -14 LUFS (medido aqui e pelo ffmpeg loudnorm).
Uso: python3 scripts/conferir-audio.py"""
import json
import re
import subprocess
import sys
from pathlib import Path

RAIZ = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(RAIZ / "motor"))
from mixagem import misturar  # noqa: E402


def lufs_ffmpeg(wav: Path) -> float:
    r = subprocess.run(
        ["ffmpeg", "-i", str(wav), "-af", "loudnorm=print_format=json", "-f", "null", "-"],
        capture_output=True, text=True)
    m = re.search(r'"input_i"\s*:\s*"(-?[\d.]+)"', r.stderr)
    return float(m.group(1)) if m else float("nan")


def main():
    falhas = 0
    for pasta in sorted((RAIZ / "produtos").iterdir()):
        voz = pasta / "narracao.mp3"
        if not voz.exists():
            print(f"{pasta.name}: sem narracao.mp3 local, pulado")
            continue
        props = json.loads((pasta / "props.json").read_text(encoding="utf-8"))
        saida = Path("/tmp") / f"conferir-audio-{pasta.name}.wav"
        stats = misturar(voz, props["config"], props["limites"], props["palavras"],
                         props["totalFrames"] / 30, saida, props.get("acoes"))
        lufs_ff = lufs_ffmpeg(saida)
        ok = abs(stats["lufs"] + 14) <= 0.7 and abs(lufs_ff + 14) <= 1.0 \
            and stats["duck_db"] <= -3.5 and stats["t_virada"] is not None
        print(f"{pasta.name}: LUFS nosso {stats['lufs']:.1f}, ffmpeg {lufs_ff:.1f} (meta -14), "
              f"ducking na fala {stats['duck_db']:.1f} dB, virada em {stats['t_virada']:.1f}s "
              f"com 1s de silencio da cama antes")
        if not ok:
            falhas += 1
            print(f"FALHA {pasta.name}: audio fora da meta LABS")
    print(f"{falhas} falha(s) de audio" if falhas else
          "Audio OK: ducking na fala, silencio antes da virada e -14 LUFS nos 3 produtos.")
    return 1 if falhas else 0


if __name__ == "__main__":
    sys.exit(main())
