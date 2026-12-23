#!/usr/bin/env python3
"""Prepara e gera o video de um produto, escolhido SO POR NUMERO.

Uso: python motor/preparar.py [numero] [--fotos|--video]
- Confere a historia contra o cardapio (peca fora do cardapio = erro claro).
- Narracao pt-BR COM DIRECAO DE VOZ por cena (cenas[].voz no historia.json:
  emocao, enfase, pausa_antes_ms): contador de historia, nunca deboche.
  Gera cena a cena com edge-tts (rate/pitch/volume por emocao) e junta com
  as pausas; se texto ou direcao mudarem, regenera (hash inclui a direcao).
- Limites das cenas exatos da geracao (ou medidos pelo silencio, se a voz
  antiga foi reaproveitada), mistura musica/efeitos
  a 50% da voz e escreve as props que a composicao HistoriaProduto le.
"""
import hashlib
import json
import re
import shutil
import subprocess
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from comum import BASE, escolher_produto, carregar_historia
from mixagem import misturar
from validar import validar

FPS = 30
VOZ_EDGE = "pt-BR-AntonioNeural"  # masculina brasileira, contador de historia


def duracao_audio(caminho: Path) -> float:
    saida = subprocess.run(
        ["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", str(caminho)],
        capture_output=True, text=True, check=True).stdout.strip()
    return float(saida)


# --- Direcao de voz (correcao do Ronilson, 2026-12-23) -------------------
# A narracao estava em tom de deboche, feia, sem alegria/tristeza/drama,
# porque era UM texto corrido sem direcao. Agora cada cena tem direcao
# no historia.json: cenas[].voz = {emocao, enfase[], pausa_antes_ms}.
# Contador de historia pt-BR: quem zomba sao os monstrinhos na historia,
# NUNCA a voz do narrador. Velocidade alvo: 3 a 3,7 palavras/s de fala
# (medido na historia inteira, nao numa frase solta).
# Limite honesto: edge-tts (gratis) so tem rate/pitch/volume, nao emocao
# de verdade; a direcao abaixo e o maximo que ele entrega. Voz com emocao
# real e o Voicebox/Qwen local, quando o Ronilson informar GPU/RAM.
# Tabela calibrada medindo de verdade (2026-12-23): cena unica a -5% da
# 3,04 palavras/s, mas a historia inteira com reticencias de enfase e
# pausas de frase cai para ~2,4. Por isso a base e rapida no papel e a
# fala medida fica em 3 a 3,7 palavras/s, total de 55 a 65s.
PROSODIA = {  # emocao -> (rate, pitch, volume) do edge-tts
    "neutro-contador": ("+12%", "+0Hz", "+0%"),
    "alegria": ("+18%", "+16Hz", "+6%"),
    "tristeza": ("+2%", "-16Hz", "-8%"),
    "drama": ("+6%", "-10Hz", "+2%"),
    "susto": ("+22%", "+26Hz", "+10%"),
    "ideia": ("+14%", "+20Hz", "+4%"),
    "alivio": ("+8%", "+4Hz", "-4%"),
    # conta a zombaria dos monstrinhos sem zombar junto: pitch baixo,
    # ritmo calmo. Pitch alto aqui vira deboche do narrador (proibido).
    "zombaria-dos-monstros": ("+10%", "-4Hz", "+0%"),
}
VERSAO_DIRECAO = 2  # sobe quando a tabela acima mudar (entra no hash)
# cena sem campo "voz" (historia nova) ganha direcao pelo papel
EMOCAO_POR_PAPEL = {
    "gancho": "alegria", "causa": "susto", "zombaria": "zombaria-dos-monstros",
    "falha": "tristeza", "ajudante": "ideia", "prova": "alegria",
    "virada": "alivio", "fecho": "alivio", "problema": "tristeza",
    "resolve": "alegria", "paz": "alivio", "oficina-gancho": "drama",
    "erro-promessa": "drama", "vila": "tristeza", "avo-frita": "neutro-contador",
    "avo-limpa": "tristeza", "ideia": "ideia", "prototipo": "alegria",
    "vitrine": "alegria", "erro1": "drama", "erro2": "drama",
    "erro3": "drama", "familia": "alegria",
}


def direcao_da_cena(cena):
    voz = cena.get("voz") or {}
    emocao = voz.get("emocao") or EMOCAO_POR_PAPEL.get(cena.get("papel"), "neutro-contador")
    if emocao not in PROSODIA:
        print(f'  aviso: emocao "{emocao}" nao existe, usando neutro-contador. '
              f'Opcoes: {", ".join(PROSODIA)}')
        emocao = "neutro-contador"
    pausa = voz.get("pausa_antes_ms", 350)
    pausa = max(0, min(1500, int(pausa)))
    return {"emocao": emocao, "enfase": list(voz.get("enfase") or []),
            "pausa_antes_ms": pausa}


def _limpa(palavra):
    return re.sub(r"[^\wáéíóúâêôãõç]", "", palavra.lower())


def texto_para_voz(cena, direcao):
    """Texto que vai para o edge-tts (a legenda usa o texto original).
    edge-tts nao aceita SSML livre, entao a enfase e por pontuacao:
    reticencias antes da palavra = respiro + peso na palavra seguinte.
    Alegria/susto terminam em '!' para a voz subir no fim da frase."""
    enfase = {_limpa(e) for e in direcao["enfase"]}
    tokens = cena["narracao"].split()
    saida = []
    for i, token in enumerate(tokens):
        if i > 0 and _limpa(token) in enfase:
            saida.append("…")
        saida.append(token)
    texto = " ".join(saida)
    if direcao["emocao"] in ("alegria", "susto") and texto.endswith("."):
        texto = texto[:-1] + "!"
    return texto


def _hash_narracao(cenas):
    """Hash inclui texto + direcao de voz + tabela de prosodia: mudou a
    emocao/enfase/pausa, a narracao regenera (antes so o texto contava e
    a voz velha ficava para sempre)."""
    material = {
        "voz": VOZ_EDGE, "versao_direcao": VERSAO_DIRECAO, "prosodia": PROSODIA,
        "cenas": [{"narracao": c["narracao"], "voz": direcao_da_cena(c)} for c in cenas],
    }
    return hashlib.sha256(json.dumps(material, ensure_ascii=False, sort_keys=True)
                          .encode("utf-8")).hexdigest()


def _gerar_cena_edge(texto, rate, pitch, volume, destino: Path):
    import asyncio
    import os
    import edge_tts
    # Ambiente com proxy proprio (aqui): respeita https_proxy/SSL_CERT_FILE
    # se existirem. No PC do Ronilson nao existem e nada muda.
    proxy = os.environ.get("https_proxy") or os.environ.get("HTTPS_PROXY")
    cafile = os.environ.get("SSL_CERT_FILE")
    if cafile and Path(cafile).exists():
        import ssl
        import edge_tts.communicate as _comm
        _comm.SSL_CTX = ssl.create_default_context(cafile=cafile)

    async def _gerar():
        kwargs = dict(rate=rate, pitch=pitch, volume=volume)
        if proxy:
            kwargs["proxy"] = proxy
        try:
            await edge_tts.Communicate(texto, VOZ_EDGE, **kwargs).save(str(destino))
        except TypeError:  # edge-tts antigo sem parametro proxy
            kwargs.pop("proxy", None)
            await edge_tts.Communicate(texto, VOZ_EDGE, **kwargs).save(str(destino))

    asyncio.run(_gerar())


def _aparar_silencio(origem: Path, destino: Path):
    """Tira o silencio das pontas da cena: a pausa entre cenas passa a ser
    exatamente a pausa_antes_ms da direcao, sem sobra do edge-tts."""
    filtro = ("silenceremove=start_periods=1:start_threshold=-45dB:start_silence=0.04,"
              "areverse,"
              "silenceremove=start_periods=1:start_threshold=-45dB:start_silence=0.04,"
              "areverse")
    subprocess.run(["ffmpeg", "-y", "-v", "error", "-i", str(origem),
                    "-af", filtro, "-ar", "24000", "-ac", "1", str(destino)],
                   check=True)


def _silencio_wav(ms: int, destino: Path):
    subprocess.run(["ffmpeg", "-y", "-v", "error", "-f", "lavfi",
                    "-i", "anullsrc=r=24000:cl=mono", "-t", f"{ms / 1000:.3f}",
                    "-c:a", "pcm_s16le", str(destino)], check=True)


def gerar_narracao(pasta: Path, cenas):
    """Gera a narracao CENA A CENA com a direcao de voz e junta com as
    pausas. Devolve (caminho, limites_exatos ou None). Se a geracao
    falhar e ja existir narracao, mantem a antiga (nunca apaga voz boa)
    e avisa em portugues simples; limites voltam a ser medidos pelo
    silencio, como antes."""
    destino = pasta / "narracao.mp3"
    marca = pasta / ".narracao.hash"
    lado = pasta / ".narracao.json"
    hash_atual = _hash_narracao(cenas)
    if destino.exists() and marca.exists() and marca.read_text().strip() == hash_atual:
        limites = None
        if lado.exists():
            try:
                dados = json.loads(lado.read_text(encoding="utf-8"))
                if dados.get("hash") == hash_atual and len(dados.get("limites", [])) == len(cenas) + 1:
                    limites = dados["limites"]
            except Exception:
                limites = None
        print("Narracao ja existe com esta direcao de voz, reaproveitando.")
        return destino, limites
    print("Gerando narracao cena a cena, com emocao (edge-tts, gratis)...")
    try:
        import tempfile
        with tempfile.TemporaryDirectory() as tmp:
            tmp = Path(tmp)
            partes, limites, relogio = [], [0.0], 0.0
            for i, cena in enumerate(cenas):
                direcao = direcao_da_cena(cena)
                rate, pitch, volume = PROSODIA[direcao["emocao"]]
                print(f"  cena {i + 1} ({cena.get('papel', '?')}): {direcao['emocao']} "
                      f"rate {rate} pitch {pitch} volume {volume} "
                      f"pausa {direcao['pausa_antes_ms']}ms")
                bruto, aparado = tmp / f"cena{i}.mp3", tmp / f"cena{i}.wav"
                texto = texto_para_voz(cena, direcao)
                for tentativa in (1, 2):
                    try:
                        _gerar_cena_edge(texto, rate, pitch, volume, bruto)
                        break
                    except Exception:
                        if tentativa == 2:
                            raise
                        print("    falhou uma vez, tentando de novo...")
                if not bruto.exists() or bruto.stat().st_size < 2000:
                    raise RuntimeError(f"cena {i + 1} voltou vazia do edge-tts")
                _aparar_silencio(bruto, aparado)
                dur_cena = duracao_audio(aparado)
                pausa = direcao["pausa_antes_ms"] if i > 0 else 0
                if pausa:
                    sil = tmp / f"pausa{i}.wav"
                    _silencio_wav(pausa, sil)
                    partes.append(sil)
                    # corte visual cai no respiro, um pouco antes da fala
                    limites.append(round(relogio + max(0.0, pausa / 1000 - 0.25), 3))
                    relogio += pausa / 1000
                partes.append(aparado)
                relogio += dur_cena
            cauda = tmp / "cauda.wav"
            _silencio_wav(350, cauda)
            partes.append(cauda)
            relogio += 0.35
            limites.append(round(relogio, 3))
            lista = tmp / "lista.txt"
            lista.write_text("".join(f"file '{p.as_posix()}'\n" for p in partes),
                             encoding="utf-8")
            novo = tmp / "narracao-nova.mp3"
            subprocess.run(["ffmpeg", "-y", "-v", "error", "-f", "concat", "-safe", "0",
                            "-i", str(lista), "-c:a", "libmp3lame", "-b:a", "128k",
                            "-ar", "24000", "-ac", "1", str(novo)], check=True)
            dur = duracao_audio(novo)
            if dur < 10:
                raise RuntimeError(f"narracao nova ficou curta demais ({dur:.1f}s)")
            if destino.exists():  # guarda a anterior para comparar, nao apaga
                shutil.copy2(destino, pasta / "narracao-anterior.mp3")
            shutil.copy2(novo, destino)
        marca.write_text(hash_atual)
        palavras = sum(len(c["narracao"].split()) for c in cenas)
        pausas = sum(direcao_da_cena(c)["pausa_antes_ms"] for c in cenas[1:]) / 1000 + 0.35
        lado.write_text(json.dumps(
            {"hash": hash_atual, "limites": limites, "duracao": round(dur, 3),
             "palavras": palavras,
             "palavras_por_segundo_fala": round(palavras / max(1.0, dur - pausas), 2),
             "voz": VOZ_EDGE, "versao_direcao": VERSAO_DIRECAO},
            ensure_ascii=False, indent=1), encoding="utf-8")
        print(f"Narracao nova: {dur:.1f}s, {palavras} palavras, "
              f"{palavras / max(1.0, dur - pausas):.2f} palavras/s de fala "
              f"(meta 3 a 3,7).")
        if not 55 <= dur <= 65:
            print(f"  aviso: duracao fora da faixa de 55 a 65s ({dur:.1f}s). "
                  "Ajustar rate/pausas na direcao de voz.")
        return destino, limites
    except Exception as e:
        print("\nNao consegui gerar a voz nova agora:", e)
        if destino.exists():
            print("Mantive a narracao que ja existia (nao apaguei nada) e sigo com ela.")
            print("Confira a internet e se o edge-tts esta instalado:  pip install edge-tts")
            print("Depois rode de novo para sair a voz com emocao.")
            return destino, None
        print("E nao existe narracao antiga para reaproveitar.")
        print("Confira a internet e se o edge-tts esta instalado:")
        print("  pip install edge-tts")
        print("Depois rode de novo. Se continuar falhando, me manda esta tela.")
        sys.exit(1)


def limites_das_cenas(voz: Path, cenas, dur: float):
    """Fronteiras das cenas pelos silencios reais, guiadas pelo tamanho de cada texto."""
    proc = subprocess.run(
        ["ffmpeg", "-i", str(voz), "-af", "silencedetect=noise=-38dB:d=0.18", "-f", "null", "-"],
        capture_output=True, text=True)
    fins = [float(m) for m in re.findall(r"silence_end: ([\d.]+)", proc.stderr)]
    pesos = [len(c["narracao"]) for c in cenas]
    total = sum(pesos)
    limites, acc = [0.0], 0
    for peso in pesos[:-1]:
        acc += peso
        alvo = dur * acc / total
        candidatos = [f for f in fins if abs(f - alvo) < 1.6]
        limites.append(min(candidatos, key=lambda f: abs(f - alvo)) if candidatos else alvo)
    limites.append(dur)
    for i in range(1, len(limites)):  # garante ordem e respiro minimo
        limites[i] = max(limites[i], limites[i - 1] + 0.8)
    return limites

DESTAQUES = {"três", "fred", "ar", "primeiro", "segundo", "terceiro", "crocante", "óleo", "escorreguei", "escorregava", "monstrinhos", "ajudante", "zero",
             "douradas", "festa", "dobrou", "teste", "quietinho", "paz", "descrição"}


def _intervalos_com_voz(voz: Path, dur: float):
    """Onde a voz realmente esta falando, medido pela energia do audio
    (quadros de 10ms). Pausas e respiros ficam de fora, entao a legenda
    nao acende palavra durante silencio."""
    import struct, tempfile, wave
    with tempfile.NamedTemporaryFile(suffix=".wav", delete=False) as tmp:
        wav = tmp.name
    subprocess.run(["ffmpeg", "-y", "-v", "error", "-i", str(voz),
                    "-ac", "1", "-ar", "16000", "-sample_fmt", "s16", wav],
                   check=True)
    with wave.open(wav) as w:
        n = w.getnframes(); raw = w.readframes(n)
    amostras = struct.unpack(f"<{n}h", raw)
    passo = 160  # 10ms a 16kHz
    rms = []
    for i in range(0, n - passo, passo):
        seg = amostras[i:i + passo]
        rms.append((sum(x * x for x in seg) / passo) ** 0.5)
    ordenado = sorted(rms)
    ruido = ordenado[len(ordenado) // 10]
    pico = ordenado[int(len(ordenado) * 0.97)]
    limiar = max(ruido * 3.2, pico * 0.045, 60)
    falado = [r > limiar for r in rms]
    # fecha buracos curtos (dentro da palavra) e apaga ilhas curtas (clique)
    for i in range(len(falado)):
        if not falado[i] and any(falado[max(0, i - 6):i]) and any(falado[i + 1:i + 7]):
            falado[i] = True
    intervalos, ini = [], None
    for i, f in enumerate(falado):
        if f and ini is None:
            ini = i * 0.01
        if not f and ini is not None:
            if i * 0.01 - ini >= 0.05:
                intervalos.append((ini, i * 0.01))
            ini = None
    if ini is not None:
        intervalos.append((ini, min(dur, len(falado) * 0.01)))
    return intervalos


def _peso_palavra(palavra: str) -> float:
    """Peso pelo numero de silabas (grupos de vogais): palavra longa
    ocupa mais tempo de voz que palavra curta."""
    limpa = re.sub(r"[^a-záéíóúâêôãõàü]", "", palavra.lower())
    silabas = len(re.findall(r"[aeiouáéíóúâêôãõàü]+", limpa)) or 1
    return 0.55 + silabas


def legendas_palavra_a_palavra(cenas, limites, voz: Path, dur: float):
    """Palavra acende quando e falada: os tempos sao distribuidos so
    sobre os trechos com voz de verdade (energia medida), pesados por
    silabas, dentro de cada cena. Nada de tempo proporcional ao tamanho
    do texto contando pausa como se fosse fala."""
    intervalos = _intervalos_com_voz(voz, dur)
    blocos = []
    for i, cena in enumerate(cenas):
        ini, fim = limites[i], limites[i + 1]
        trechos = [(max(a, ini), min(b, fim)) for a, b in intervalos
                   if b > ini and a < fim]
        trechos = [(a, b) for a, b in trechos if b - a > 0.02] or [(ini, fim)]
        total_voz = sum(b - a for a, b in trechos)
        def mapa(u):  # tempo-de-voz u (0..total_voz) -> tempo real
            acc = 0.0
            for a, b in trechos:
                if u <= acc + (b - a):
                    return a + (u - acc)
                acc += b - a
            return trechos[-1][1]
        palavras = cena["narracao"].split()
        pesos = [_peso_palavra(p) for p in palavras]
        escala = total_voz / max(0.01, sum(pesos))
        tempos, acc = [], 0.0
        for peso in pesos:
            tempos.append((mapa(acc), mapa(acc + peso * escala)))
            acc += peso * escala
        # blocos de 2-4 palavras que CABEM: bloco largo demais quebra antes
        # (regressao aspirador: "ajudante, monstrinho por monstrinho" estourava)
        grupos, atual = [], []
        for idx_w, palavra in enumerate(palavras):
            larg = sum(len(palavras[k]) * 0.66 * 44 + 8 for k in atual + [idx_w]) + 24 * len(atual)
            if atual and (len(atual) >= 4 or larg > 920):
                grupos.append(atual); atual = []
            atual.append(idx_w)
        if atual:
            grupos.append(atual)
        for grupo_idx in grupos:
            j = grupo_idx[0]
            grupo = [palavras[k] for k in grupo_idx]
            itens = []
            # palavra com enfase na direcao de voz tambem destaca na legenda:
            # o olho ve o peso que o ouvido ouve, na mesma palavra
            enfase_cena = {_limpa(e) for e in direcao_da_cena(cena)["enfase"]}
            for palavra, (a, b) in zip(grupo, [tempos[k] for k in grupo_idx]):
                limpa = re.sub(r"[^\wáéíóúâêôãõç]", "", palavra.lower())
                itens.append({"texto": palavra, "inicio": round(a, 3),
                              "fim": round(max(b, a + 0.08), 3),
                              "destaque": limpa in DESTAQUES or limpa in enfase_cena})
            blocos.append({"inicio": itens[0]["inicio"],
                           "fim": itens[-1]["fim"], "palavras": itens})
    return blocos


def energia_da_voz(voz: Path, dur: float):
    """Energia real da voz por quadro (30fps), 0..1, suavizada.
    Manda na boca, na cabeca e no gesto do personagem: rosto e corpo
    reagem ao audio de verdade (pedido do Ronilson 23/12/2026)."""
    import struct, tempfile, wave
    with tempfile.NamedTemporaryFile(suffix=".wav", delete=False) as tmp:
        wav = tmp.name
    subprocess.run(["ffmpeg", "-y", "-v", "error", "-i", str(voz),
                    "-ac", "1", "-ar", "16000", "-sample_fmt", "s16", wav],
                   check=True)
    with wave.open(wav) as w:
        n = w.getnframes(); raw = w.readframes(n)
    amostras = struct.unpack(f"<{n}h", raw)
    quadros = max(1, int(round((dur + 0.8) * FPS)))
    por_quadro = 16000 / FPS
    rms = []
    for i in range(quadros):
        a, b = int(i * por_quadro), int((i + 1) * por_quadro)
        seg = amostras[a:b]
        rms.append((sum(x * x for x in seg) / max(1, len(seg))) ** 0.5 if seg else 0.0)
    ordenado = sorted(rms)
    pico = ordenado[int(len(ordenado) * 0.97)] or 1.0
    ruido = ordenado[len(ordenado) // 10]
    bruto = [max(0.0, min(1.0, (r - ruido) / max(1.0, pico - ruido))) ** 0.7 for r in rms]
    # suaviza (ataque rapido, queda macia): boca nao treme quadro a quadro
    suave, atual = [], 0.0
    for v in bruto:
        atual = v if v > atual else atual * 0.62 + v * 0.38
        suave.append(round(atual, 3))
    return suave


def preparar(pasta: Path):
    historia = carregar_historia(pasta)
    voz, limites = gerar_narracao(pasta, historia["cenas"])
    dur = duracao_audio(voz)
    if limites is None or len(limites) != len(historia["cenas"]) + 1:
        # voz antiga reaproveitada (geracao falhou): mede pelo silencio
        limites = limites_das_cenas(voz, historia["cenas"], dur)
    else:
        limites = [0.0] + list(limites[1:-1]) + [dur]
    papeis = [c["papel"] for c in historia["cenas"]]
    def ini(*nomes):
        for n in nomes:
            if n in papeis:
                return limites[papeis.index(n)]
        return limites[-2]
    palavras = {
        "problema": ini("zombaria", "problema") + 0.25,
        "falha": ini("falha") + 0.4,
        "ajudante": ini("ajudante") + 0.55,
        "resolve": ini("prova", "resolve") + 0.1,
        "paz": ini("virada", "paz") + 0.1,
        "nome": ini("fecho", "paz") + (dur - ini("fecho", "paz")) * 0.62,
    }
    legendas = legendas_palavra_a_palavra(historia["cenas"], limites, voz, dur)
    # validador rigido (metodo Claude): acao presa a palavra, mao, alcance
    erros, acoes = validar(historia, legendas, limites)
    if erros:
        print("\nHistoria nao passou no validador rigido (nada renderizado):")
        for e in erros:
            print(" -", e)
        sys.exit(1)
    print(f"Validador rigido OK: {len(acoes)} acoes presas a palavras, maos e alcance conferidos.")
    dur_total = dur + 0.8
    slug = pasta.name
    mix = BASE / "public" / f"{slug}-mix.wav"
    misturar(voz, historia, limites, palavras, dur_total, mix, acoes)
    props = {
        "config": historia,
        "slug": slug,
        "audio": mix.name,
        "totalFrames": int(round(dur_total * FPS)),
        "limites": [round(x, 3) for x in limites],
        "palavras": {k: round(v, 3) for k, v in palavras.items()},
        "legendas": legendas,
        "energia": energia_da_voz(voz, dur),
        "acoes": acoes,
    }
    props_path = pasta / "props.json"
    props_path.write_text(json.dumps(props, ensure_ascii=False, indent=1), encoding="utf-8")
    print(f"Pronto: {historia['titulo']} | voz {dur:.1f}s | cenas em " +
          ", ".join(f"{x:.1f}s" for x in limites))
    return historia, props, props_path


def rodar(cmd):
    print(">", " ".join(str(c) for c in cmd))
    r = subprocess.run(cmd, cwd=BASE, shell=(sys.platform == "win32"))
    if r.returncode != 0:
        print("\nDeu erro. Me manda a foto desta tela que eu corrijo.")
        sys.exit(r.returncode)


def main():
    args = [a for a in sys.argv[1:] if not a.startswith("--")]
    modo = "bloco" if any(a.startswith("--bloco=") for a in sys.argv) else "video" if "--video" in sys.argv else "fotos" if "--fotos" in sys.argv else "preparar"
    pasta = escolher_produto(int(args[0]) if args else None)
    historia, props, props_path = preparar(pasta)
    rel_props = props_path.relative_to(BASE).as_posix()
    if modo == "fotos":
        # rascunho em metade do tamanho; --cena=N refaz so a cena mudada
        # (estudo LABS: prova em imagem e refazer so o que mudou)
        fotos = BASE / "fotos"
        fotos.mkdir(exist_ok=True)
        so_cena = next((int(a.split("=")[1]) for a in sys.argv
                        if a.startswith("--cena=")), None)
        for i in range(len(props["limites"]) - 1):
            if so_cena is not None and i + 1 != so_cena:
                continue
            meio = int((props["limites"][i] + props["limites"][i + 1]) / 2 * FPS)
            # enable-unsafe-swiftshader tambem nas fotos (igual ao video):
            # sem ele, --gl=swiftshader no CI (sem placa de video) quebra
            # com "THREE.WebGLRenderer: Error creating WebGL context"
            # ja na primeira foto (falha da execucao LABS no GitHub).
            rodar(["npx", "remotion", "still", "src/index.ts", "HistoriaProduto",
                   f"fotos/{pasta.name}-{i + 1}.png", f"--frame={meio}",
                   f"--props={rel_props}", "--scale=0.5", f"--gl={__import__('os').environ.get('REMOTION_GL','angle')}",
                   "--timeout=180000",
                   "--chromium-flags={\"enable-unsafe-swiftshader\":true}"])
        print(f"\nFotos na pasta fotos/ ({pasta.name}-1 a {len(props['limites']) - 1}). Me manda todas.")

    elif modo == "bloco":
        # LABS: render por bloco/cena em arquivo separado, em paralelo,
        # refazer so o bloco que mudou e juntar no final.
        # --bloco=N (1..total) ou --bloco=N-M (cenas N ate M)
        esp = next(a.split("=")[1] for a in sys.argv if a.startswith("--bloco="))
        ini, fim = (int(x) for x in esp.split("-")) if "-" in esp else (int(esp), int(esp))
        total = len(props["limites"]) - 1
        ini, fim = max(1, ini), min(total, fim)
        f0 = int(props["limites"][ini - 1] * FPS)
        f1 = int(props["limites"][fim] * FPS) - 1
        if fim == total:
            f1 = props["totalFrames"] - 1
        saida = BASE / "saida" / "blocos"
        saida.mkdir(parents=True, exist_ok=True)
        nome = f"bloco-{ini:02d}-{fim:02d}.mp4"
        rodar(["npx", "remotion", "render", "src/index.ts", "HistoriaProduto",
               f"saida/blocos/{nome}", "--codec", "h264", "--crf", "16",
               f"--frames={f0}-{f1}",
               f"--props={rel_props}", f"--gl={__import__('os').environ.get('REMOTION_GL','angle')}",
               "--timeout=180000",
               "--chromium-flags={\"enable-unsafe-swiftshader\":true}",
               f"--concurrency={__import__('os').environ.get('REMOTION_CONCURRENCY','4' if __import__('os').environ.get('CI') else '2')}"])
        print(f"\nBloco pronto: saida/blocos/{nome} (cenas {ini}-{fim}, quadros {f0}-{f1})")
    elif modo == "video":
        # LABS: prova antes de renderizar — checklist automatica completa
        # (camera, quadros, boneco, legenda, LABS, audio, regras da casa).
        # --sem-prova pula (so para emergencia; o normal e provar antes).
        if "--sem-prova" not in sys.argv:
            print("\nProva antes do render (checklist automatica)...")
            r = subprocess.run(["node", "scripts/prova-antes-render.mjs"], cwd=BASE)
            if r.returncode != 0:
                print("\nProva falhou: nada renderizado. Corrigir o que ela apontou.")
                sys.exit(r.returncode)
        from datetime import datetime
        saida = BASE / "saida"
        saida.mkdir(exist_ok=True)
        # Nome unico com data/hora: nunca trava se o mp4 antigo estiver
        # aberto num player (erro EPERM ao renomear no passo final).
        carimbo = datetime.now().strftime("%Y-%m-%d-%H%M%S")
        nome = f"{pasta.name}-{carimbo}.mp4"
        rodar(["npx", "remotion", "render", "src/index.ts", "HistoriaProduto",
               f"saida/{nome}", "--codec", "h264", "--crf", "16",
               f"--props={rel_props}", f"--gl={__import__('os').environ.get('REMOTION_GL','angle')}",
               "--chromium-flags={\"enable-unsafe-swiftshader\":true}",
               f"--concurrency={__import__('os').environ.get('REMOTION_CONCURRENCY','4' if __import__('os').environ.get('CI') else '2')}"])
        # UM video so, com nome unico de data/hora. Antes tambem saia uma
        # copia com nome fixo e parecia que gerava dois videos iguais.
        print(f"\nPronto: saida/{nome} - assiste e me fala o que achou.")


if __name__ == "__main__":
    main()
