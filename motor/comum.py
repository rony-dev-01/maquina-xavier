#!/usr/bin/env python3
"""Pecas comuns da automacao: cardapio, lista de produtos por numero, validacao."""
import json
import sys
from pathlib import Path

BASE = Path(__file__).resolve().parent.parent
PRODUTOS = BASE / "produtos"

CARDAPIO = {
    "cenario": ["cozinha", "sala", "quarto", "oficina", "vila", "cozinha-antiga", "cozinha-moderna", "cidade"],
    "vilao": ["gordura", "poeira", "calor", "bagunca"],
    "ajudante": ["airfryer", "aspirador", "ventilador", "luminaria", "caixa-organizadora"],
    "causa": ["frigideira", "vassoura", "cobertor", "escuro", "roupa"],
    "problema": ["escorregar", "espirrar", "suar", "tropecar", "assustar"],
}


def listar_produtos():
    if not PRODUTOS.exists():
        return []
    return sorted(p for p in PRODUTOS.iterdir() if (p / "historia.json").exists())


def escolher_produto(numero=None):
    """Ele digita so o numero da lista, nunca nome de pasta."""
    produtos = listar_produtos()
    if not produtos:
        print("Nenhum produto na pasta produtos/. Crie produtos/<nome>/historia.json primeiro.")
        sys.exit(1)
    if numero is None:
        print("\nProdutos:")
        for i, p in enumerate(produtos, 1):
            titulo = json.loads((p / "historia.json").read_text(encoding="utf-8")).get("titulo", p.name)
            print(f"  {i} - {titulo}  ({p.name})")
        while True:
            resp = input("\nDigite so o numero do produto: ").strip()
            if resp.isdigit() and 1 <= int(resp) <= len(produtos):
                numero = int(resp)
                break
            print(f"Numero invalido. Digite um numero de 1 a {len(produtos)}.")
    if not (1 <= numero <= len(produtos)):
        print(f"Numero invalido: {numero}. Existem {len(produtos)} produtos.")
        sys.exit(1)
    return produtos[numero - 1]


def carregar_historia(pasta: Path):
    caminho = pasta / "historia.json"
    try:
        h = json.loads(caminho.read_text(encoding="utf-8"))
    except Exception as e:
        print(f"historia.json com erro em {pasta.name}: {e}")
        sys.exit(1)
    erros = []
    for campo, opcoes in CARDAPIO.items():
        valor = h.get(campo)
        if valor not in opcoes:
            erros.append(
                f'"{campo}": "{valor}" nao existe no cardapio. Opcoes: {", ".join(opcoes)}. '
                f"Se o produto precisa de outra peca, ela tem que ser modelada uma vez no motor antes "
                f"(me manda o produto que eu modelo e entra no cardapio para sempre)."
            )
    cenas = h.get("cenas", [])
    papeis = [c.get("papel") for c in cenas]
    molde5 = ["causa", "problema", "ajudante", "resolve", "paz"]
    molde8 = ["gancho", "causa", "zombaria", "falha", "ajudante", "prova", "virada", "fecho"]
    # molde inventor (12 cenas, 22/12/2026): historia de epocas do roteiro
    # "A batata frita que irritou um inventor", cenario/acao por cena
    molde12 = ["oficina-gancho", "erro-promessa", "vila", "avo-frita", "avo-limpa",
               "ideia", "prototipo", "vitrine", "erro1", "erro2", "erro3", "familia"]
    if papeis not in (molde5, molde8, molde12):
        erros.append("Cenas fora dos moldes. Curta (5): causa, problema, ajudante, resolve, paz. "
                     "1 minuto molde A (8): gancho, causa, zombaria, falha, ajudante, prova, virada, fecho. "
                     f"Inventor (12): {', '.join(molde12)}. Veio: {papeis}.")
    if papeis == molde12:
        cenarios12 = ["oficina", "vila", "cozinha-antiga", "cozinha-moderna", "cidade"]
        acoes12 = ["montar_prototipo", "segurar_batata_mole", "abanar_fogo", "fritar",
                   "limpar_fogao", "desenhar_ideia", "testar_prototipo", "olhar_vitrine",
                   "encher_demais", "secar_batata", "sacudir_cesto", "comemorar"]
        for i, c in enumerate(cenas):
            if c.get("cenario") not in cenarios12:
                erros.append(f'Cena {i+1}: cenario "{c.get("cenario")}" nao existe. Opcoes: {", ".join(cenarios12)}.')
            if c.get("acao") not in acoes12:
                erros.append(f'Cena {i+1}: acao "{c.get("acao")}" nao existe. Opcoes: {", ".join(acoes12)}.')
    texto = " ".join(c.get("narracao", "") for c in cenas)
    # molde inventor: fecho fiel ao roteiro ("deixei o link no perfil"),
    # autorizado pelo dono do projeto em 22/12/2026 a noite, com #publi discreto no video
    fecho_ok = texto.strip().endswith("O nome do ajudante está na descrição.") or \
        (papeis == molde12 and texto.strip().endswith("deixei o link no perfil."))
    if not fecho_ok:
        erros.append('A ultima frase da narracao tem que ser: "O nome do ajudante está na descrição."')
    proibido = ["http", "compre"] if papeis == molde12 else ["http", "#publi", "compre", "afiliado", "link na"]
    for palavra in proibido:
        if palavra in texto.lower():
            erros.append(f'Naracao nao pode conter "{palavra}". Link e aviso ficam so na descricao.')
    produto = h.get("produto", {})
    if not produto.get("nome") or not produto.get("link"):
        erros.append('Falta produto.nome ou produto.link (vao so para a descricao, nunca para o video).')
    if erros:
        print(f"\nHistoria de {pasta.name} nao passou na conferencia:")
        for e in erros:
            print(" -", e)
        sys.exit(1)
    return h
