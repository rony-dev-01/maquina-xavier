#!/usr/bin/env python3
"""Validador rigido do metodo Claude (22/12/2026), antes de renderizar.

Acao presa a palavra da narracao da cena; toda mudanca tem uma mao que
causa; uma coisa por mao; >=700ms entre acoes de mao do mesmo personagem;
lugar/objeto/personagem inexistente, fora de alcance ou produto fora de
quadro = erro claro em portugues, com a correcao, antes de gastar render.
"""
import re
import unicodedata

# palco em metros (plano de acao unico): x do lugar e de quem age
LUGARES = {
    "airfryer": 0.85, "gaveta": 0.75, "botao": 0.75, "frigideira": -1.05,
    "vassoura": -0.4, "pano": -0.1, "cesto": 0.55, "janela": 0.7,
    "sofa": -0.2, "bancada": 0.3, "prototipo": 0.45, "vitrine": 0.55,
    "fogueira": 0.1, "fogao": 0.55, "placa": -1.02, "monstrinhos": 0.3,
    "pacote": 0.2, "chao": 0.0, "mesa": 0.1, "quadro": 0.55,
}
QUEM_X = {"heroi": -0.35, "fred": -0.4, "mulher": -0.5, "avo": -0.1,
          "familia": 0.0, "monstrinho": 0.3}
OBJETOS = {"airfryer", "frigideira", "vassoura", "pano", "cesto", "pacote",
           "aspirador", "batata", "tampa", "martelo", "leque", "garrafa"}
TIPOS = {"andar", "pegar", "soltar", "despejar", "mexer", "humor"}
HUMORES = {"neutro", "feliz", "susto", "pensando"}
PLANOS = {"aberto", "medio", "close", "detalhe"}
ALCANCE = 1.15  # metros ombro->alvo no palco (andar antes se passar)
BORDA = 1.30    # |x| maximo do foco/produto para nao cortar no quadro


def _limpa(s):
    s = unicodedata.normalize("NFD", str(s).lower())
    return re.sub(r"[^a-z0-9]", "", "".join(c for c in s if not unicodedata.combining(c)))


def _tempo_palavra(cena_idx, em, legendas, limites, narracao):
    palavra, _, oc = str(em).partition("#")
    oc = max(1, int(oc) if oc.isdigit() else 1)
    ini, fim = limites[cena_idx], limites[cena_idx + 1]
    alvo, vistas = _limpa(palavra), 0
    for bloco in legendas or []:
        for item in bloco["palavras"]:
            if ini - 0.01 <= item["inicio"] < fim and _limpa(item["texto"]) == alvo:
                vistas += 1
                if vistas == oc:
                    return item["inicio"]
    palavras, vistas = narracao.split(), 0
    for i, w in enumerate(palavras):
        if _limpa(w) == alvo:
            vistas += 1
            if vistas == oc:
                return ini + (fim - ini) * i / max(1, len(palavras))
    return None


def validar(historia, legendas, limites):
    """Devolve (erros, acoes_resolvidas). Erro = nao renderiza."""
    erros, resolvidas = [], []
    for ci, cena in enumerate(historia.get("cenas", [])):
        narracao = cena.get("narracao", "")
        for plano in cena.get("planos", []) or []:
            if plano.get("plano") not in PLANOS:
                erros.append(f'Cena {ci+1}: plano "{plano.get("plano")}" nao existe. '
                             f'Opcoes: {", ".join(sorted(PLANOS))}.')
            foco = plano.get("foco")
            if foco is not None and foco not in LUGARES and foco not in QUEM_X:
                erros.append(f'Cena {ci+1}: foco "{foco}" nao existe no palco. '
                             f'Opcoes: {", ".join(sorted(set(LUGARES) | set(QUEM_X)))}.')
            elif foco in LUGARES and abs(LUGARES[foco]) > BORDA:
                erros.append(f'Cena {ci+1}: foco "{foco}" fica fora de quadro '
                             f'(x={LUGARES[foco]}). Aproxime o lugar do centro.')
            if _tempo_palavra(ci, plano.get("em", ""), legendas, limites, narracao) is None:
                erros.append(f'Cena {ci+1}: plano preso a palavra "{plano.get("em")}" que '
                             f'nao esta na narracao da cena: "{narracao}"')
        maos = {}       # quem -> objeto na mao (None = vazia)
        ultimo_gesto = {}  # quem -> tempo da ultima acao de mao
        for a in cena.get("acoes", []) or []:
            tipo, quem, em = a.get("tipo"), a.get("quem"), a.get("em", "")
            onde = f"Cena {ci+1} ({cena.get('papel')}), acao {tipo} de {quem} em \"{em}\""
            if tipo not in TIPOS:
                erros.append(f'{onde}: tipo nao existe. Opcoes: {", ".join(sorted(TIPOS))}.')
                continue
            if quem not in QUEM_X:
                erros.append(f'{onde}: personagem nao existe. Opcoes: {", ".join(sorted(QUEM_X))}.')
                continue
            t = _tempo_palavra(ci, em, legendas, limites, narracao)
            if t is None:
                erros.append(f'{onde}: palavra nao esta na narracao da cena: "{narracao}" '
                             f'(repetida usa palavra#2).')
                continue
            alvo = a.get("alvo") or a.get("onde")
            if tipo in ("mexer", "despejar") and alvo not in LUGARES:
                erros.append(f'{onde}: lugar "{alvo}" nao existe. Opcoes: {", ".join(sorted(LUGARES))}.')
            if tipo in ("pegar", "soltar", "despejar") and a.get("obj") not in OBJETOS:
                erros.append(f'{onde}: objeto "{a.get("obj")}" nao existe. Opcoes: {", ".join(sorted(OBJETOS))}.')
            if tipo == "humor" and a.get("humor") not in HUMORES:
                erros.append(f'{onde}: humor "{a.get("humor")}" nao existe. Opcoes: {", ".join(sorted(HUMORES))}.')
            # alcance: mao nao encosta se o alvo esta longe demais
            if alvo in LUGARES and abs(LUGARES[alvo] - QUEM_X[quem]) > ALCANCE:
                erros.append(f'{onde}: "{alvo}" fora de alcance de {quem} '
                             f'({abs(LUGARES[alvo]-QUEM_X[quem]):.2f}m > {ALCANCE}m). '
                             f'Ponha um "andar" antes ou aproxime o lugar.')
            # uma coisa por mao + estado so muda com a mao
            na_mao = maos.get(quem)
            if tipo == "pegar":
                if na_mao:
                    erros.append(f'{onde}: mao ocupada com "{na_mao}". Solte antes de pegar outra coisa.')
                maos[quem] = a.get("obj")
            elif tipo == "soltar":
                if na_mao != a.get("obj"):
                    erros.append(f'{onde}: nao da para soltar "{a.get("obj")}", a mao esta '
                                 f'{"vazia" if not na_mao else "com " + str(na_mao)}.')
                maos[quem] = None
            elif tipo == "despejar" and na_mao != a.get("obj"):
                erros.append(f'{onde}: despejar pede "{a.get("obj")}" na mao, esta '
                             f'{"vazia" if not na_mao else "com " + str(na_mao)}. Pegue antes.')
            elif tipo == "mexer" and na_mao:
                erros.append(f'{onde}: mexer pede mao vazia, esta com "{na_mao}". Solte antes.')
            # gestos colados: >=700ms entre acoes de mao do mesmo personagem
            if tipo in ("pegar", "soltar", "despejar", "mexer"):
                if quem in ultimo_gesto and t - ultimo_gesto[quem] < 0.7:
                    erros.append(f'{onde}: gesto colado no anterior de {quem} '
                                 f'({(t-ultimo_gesto[quem])*1000:.0f}ms < 700ms). '
                                 f'Espalhe as acoes pelas palavras da frase.')
                ultimo_gesto[quem] = t
            resolvidas.append({**a, "cena": ci + 1, "tempo": round(t, 3)})
    return erros, resolvidas
