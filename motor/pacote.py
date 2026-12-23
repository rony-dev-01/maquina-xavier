#!/usr/bin/env python3
"""Gera o pacote de publicacao do produto escolhido SO POR NUMERO:
descricao-youtube.txt, descricao-reels.txt, hashtags.txt, comentario-fixado.txt
e capa.png (a partir da foto da cena 1 em fotos/, se existir) na pasta do produto.
Link, aviso e #publi ficam SO aqui, nunca dentro do video."""
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from comum import BASE, escolher_produto, carregar_historia

FRASE_ASSOCIADO = "Como associado da Amazon, eu ganho com compras qualificadas."


def main():
    args = [a for a in sys.argv[1:] if not a.startswith("--")]
    pasta = escolher_produto(int(args[0]) if args else None)
    h = carregar_historia(pasta)
    produto = h["produto"]
    aviso = produto.get("aviso", "")
    hashtags = h.get("hashtags") or ["#historinha", "#animacao", "#achadinhos"]
    tags = " ".join(hashtags[:12])

    descricao_yt = (
        f"{h['titulo']} 🍟\n\n"
        f"O ajudante da historinha é este aqui:\n{produto['nome']}\n{produto['link']}\n\n"
        + (f"{aviso}\n\n" if aviso else "")
        + f"#publi\n{FRASE_ASSOCIADO}\n\n{tags}\n"
    )
    descricao_reels = (
        f"{h['titulo']} 😱 O nome do ajudante tá no link da bio e no comentário fixado!\n"
        + (f"{aviso}\n" if aviso else "")
        + f"#publi {tags}\n"
    )
    comentario = (
        f"👉 O ajudante é este: {produto['nome']}\n{produto['link']}\n"
        + (f"{aviso}\n" if aviso else "")
        + f"#publi | {FRASE_ASSOCIADO}\n"
    )
    (pasta / "descricao-youtube.txt").write_text(descricao_yt, encoding="utf-8")
    (pasta / "descricao-reels.txt").write_text(descricao_reels, encoding="utf-8")
    (pasta / "hashtags.txt").write_text(tags + "\n", encoding="utf-8")
    (pasta / "comentario-fixado.txt").write_text(comentario, encoding="utf-8")

    # capa: foto da cena 1 (se ja gerou fotos) + titulo grande; senao fundo colorido
    try:
        from PIL import Image, ImageDraw, ImageFont

        foto = BASE / "fotos" / f"{pasta.name}-1.png"
        if foto.exists():
            capa = Image.open(foto).convert("RGB").resize((1080, 1920))
        else:
            capa = Image.new("RGB", (1080, 1920), "#0ea5a4")
        d = ImageDraw.Draw(capa)
        try:
            fonte = ImageFont.truetype("arialbd.ttf", 92)
        except Exception:
            fonte = ImageFont.load_default()
        palavras, linhas, atual = h["titulo"].upper().split(), [], ""
        for palavra in palavras:
            if len(atual + " " + palavra) > 16:
                linhas.append(atual); atual = palavra
            else:
                atual = (atual + " " + palavra).strip()
        if atual:
            linhas.append(atual)
        y = 120
        for linha in linhas[:3]:
            d.rounded_rectangle([60, y - 18, 1020, y + 118], radius=48, fill="#ffd23c", outline="#191923", width=8)
            d.text((540, y + 48), linha, font=fonte, fill="#191923", anchor="mm")
            y += 150
        capa.save(pasta / "capa.png")
        print("Capa gerada:", pasta / "capa.png", "" if foto.exists() else "(sem foto da cena 1 ainda: rode 2-TESTE-FOTOS.bat e gere de novo para capa com imagem)")
    except Exception as e:
        print("Nao consegui gerar a capa agora:", e, "- os textos sairam normalmente.")
    print(f"Pacote pronto em produtos/{pasta.name}/: descricao-youtube, descricao-reels, hashtags, comentario-fixado, capa.")
    print("Nada foi publicado. Voce aprova primeiro, como sempre.")


if __name__ == "__main__":
    main()
