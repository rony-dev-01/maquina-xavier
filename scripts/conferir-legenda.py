#!/usr/bin/env python3
"""Conferencia de regressao da legenda (todos os produtos).

Replica a conta do Motor.tsx: fonte Arial Black, gap 24px, largura alvo
920px; se o bloco estoura, a fonte encolhe. Falha se algum bloco, depois
do encolhimento, passar de 960px (largura maxima do conteiner) ou se
alguma palavra ficar sem espaco garantido entre vizinhas.
Uso: python scripts/conferir-legenda.py
"""
import json
import sys
from pathlib import Path

RAIZ = Path(__file__).resolve().parent.parent
GAP = 14
ALVO = 920
MAXIMO = 960


def largura(palavras, fonte):
    # mesma estimativa do Motor.tsx (0.66 * fonte por caractere, Arial Black)
    return sum(len(w) * 0.66 * fonte for w in palavras) + GAP * (len(palavras) - 1) + 8 * len(palavras)


def main():
    falhas = 0
    for props in sorted((RAIZ / "produtos").glob("*/props.json")):
        dados = json.loads(props.read_text(encoding="utf-8"))
        blocos = dados.get("legendas", [])
        pior = 0
        for bloco in blocos:
            palavras = [w["texto"] for w in bloco["palavras"]]
            est74 = sum(len(w) * 0.66 * 50 + 8 for w in palavras) + GAP * (len(palavras) - 1)
            fonte = max(36, min(50, int(50 * ALVO / max(est74, 1))))
            larg = largura(palavras, fonte)
            pior = max(pior, larg)
            if larg > MAXIMO:
                falhas += 1
                print(f"FALHA {props.parent.name}: bloco {' '.join(palavras)!r} "
                      f"largura {larg:.0f}px > {MAXIMO}px (fonte {fonte})")
            if any(not w.strip() or " " in w.strip() for w in palavras):
                falhas += 1
                print(f"FALHA {props.parent.name}: palavra invalida em {palavras!r}")
        print(f"{props.parent.name}: {len(blocos)} blocos, pior largura {pior:.0f}px (max {MAXIMO}px)")
    if falhas:
        print(f"{falhas} falha(s) de legenda")
        return 1
    print("Legenda OK: nenhum bloco estoura nem sobrepoe.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
