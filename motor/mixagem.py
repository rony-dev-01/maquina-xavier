#!/usr/bin/env python3
"""Musica e efeitos por codigo, por produto (estudo LABS, 23/12/2026):
cama a 50% da voz (-6 dB) com DUCKING (musica abaixa quando ha fala),
1s de silencio da cama antes da virada e mix final em -14 LUFS medido
(K-weighting + gating, conferido com ffmpeg em scripts/conferir-audio.py).
Efeito so no quadro da acao visivel (sons das acoes presos a palavra)."""
import subprocess
import wave
from pathlib import Path

import numpy as np

SR = 48000
rng = np.random.default_rng(7)


def _tom(buf, t0, dur, freq, amp=0.2, kind="pluck", slide=1.0):
    n, i0 = int(dur * SR), int(t0 * SR)
    if i0 >= len(buf):
        return
    t = np.arange(n) / SR
    f = freq * (1 + (slide - 1) * t / max(dur, 1e-6))
    ph = 2 * np.pi * np.cumsum(f) / SR
    if kind == "pluck":
        x = np.sin(ph) + 0.4 * np.sin(2 * ph) + 0.15 * np.sin(3 * ph)
        env = np.exp(-t * 7) * np.minimum(1, t * 200)
    elif kind == "bass":
        x = np.sin(ph) + 0.25 * np.sin(2 * ph)
        env = np.exp(-t * 4) * np.minimum(1, t * 120)
    else:
        x = np.sin(ph)
        env = np.sin(np.pi * np.minimum(1, t / dur)) ** 1.5
    seg = amp * x * env
    end = min(len(buf), i0 + n)
    buf[i0:end] += seg[: end - i0]


def _ruido(buf, t0, dur, amp=0.15, lo=0.0, decay=6.0):
    n, i0 = int(dur * SR), int(t0 * SR)
    if i0 >= len(buf):
        return
    x = rng.standard_normal(n)
    k = max(1, int(lo * 40))
    if k > 1:
        x = np.convolve(x, np.ones(k) / k, mode="same") * np.sqrt(k)
    t = np.arange(n) / SR
    env = np.exp(-t * decay) * np.minimum(1, t * 300)
    seg = amp * x * env
    end = min(len(buf), i0 + n)
    buf[i0:end] += seg[: end - i0]


def _musica(dur, para_em, fecho_em):
    buf = np.zeros(int(dur * SR))
    acordes = [(130.81, [261.63, 329.63, 392.0]), (98.0, [246.94, 293.66, 392.0]),
               (110.0, [261.63, 329.63, 440.0]), (87.31, [261.63, 349.23, 440.0])]
    beat, bar, t, ci = 0.42, 1.68, 0.05, 0
    while t < para_em:
        bass, notas = acordes[ci % 4]
        _tom(buf, t, bar * 0.95, bass, amp=0.16, kind="bass")
        _tom(buf, t + beat * 2, bar * 0.5, bass * 1.5, amp=0.1, kind="bass")
        for j in range(8):
            _tom(buf, t + j * beat / 2, beat * 0.9, notas[(j + ci) % 3] * (2 if j % 4 == 3 else 1), amp=0.085)
        t += bar
        ci += 1
    for j, f in enumerate([523.25, 659.25, 783.99, 1046.5]):
        _tom(buf, fecho_em + j * 0.11, 0.55, f, amp=0.13)
    return buf


def _efeitos_inventor(dur, lim):
    """Sons do roteiro inventor, por cena: martelada, oleo chiando, plim,
    ventilador, mordida crocante. Cama continua a 50% da voz."""
    buf = np.zeros(int(dur * SR))
    for t0 in np.arange(lim[0] + 1.6, lim[1], 0.34):  # martelada na oficina
        _ruido(buf, t0, 0.09, amp=0.3, lo=0.25, decay=26)
        _tom(buf, t0, 0.12, 210, amp=0.2, kind="bass")
    for t0 in np.arange(lim[3], lim[5], 0.4):  # oleo chiando (avo fritando/limpando)
        _ruido(buf, t0, 0.38, amp=0.08, lo=0.15, decay=2.4)
    _tom(buf, lim[5] + (lim[6] - lim[5]) * 0.62, 0.6, 1568, amp=0.14, kind="sine")  # plim da ideia
    _tom(buf, lim[5] + (lim[6] - lim[5]) * 0.62 + 0.12, 0.5, 2093, amp=0.1, kind="sine")
    for t0 in np.arange(lim[6], lim[7], 0.5):  # ventilador do prototipo
        _ruido(buf, t0, 0.48, amp=0.1, lo=0.7, decay=1.3)
    for cena in (10, 11):  # mordida crocante (sacudir cesto / familia)
        for j in range(4):
            _ruido(buf, lim[cena] + 1.2 + j * 0.55, 0.14, amp=0.26, lo=0.2, decay=18)
    return buf


def _efeitos(dur, cfg, lim, pal):
    if len(cfg.get("cenas", [])) == 12:
        return _efeitos_inventor(dur, lim)
    buf = np.zeros(int(dur * SR))
    causa, problema, ajudante = cfg["causa"], cfg["problema"], cfg["ajudante"]
    # cena 1: a causa trabalhando
    if causa == "frigideira":  # chiado forte + espirros de oleo
        for t0 in np.arange(0.1, pal.get("ajudante", lim[2]), 0.45):
            _ruido(buf, t0, 0.42, amp=0.075, lo=0.15, decay=2.2)
        for t0 in np.arange(0.4, pal.get("ajudante", lim[1]), 0.7):
            _tom(buf, t0, 0.13, 700 + (t0 * 173) % 350, amp=0.06, kind="sine", slide=1.7)
            _ruido(buf, t0 + 0.05, 0.16, amp=0.07, lo=0.3, decay=9)
    elif causa == "vassoura":  # varridas ritmicas
        for t0 in np.arange(0.2, lim[1], 0.62):
            _ruido(buf, t0, 0.4, amp=0.09, lo=0.55, decay=3.5)
    elif causa in ("cobertor", "roupa"):
        for t0 in np.arange(0.3, lim[1], 0.8):
            _ruido(buf, t0, 0.35, amp=0.06, lo=0.8, decay=4)
    # cena 2: o problema
    tp = pal["problema"]
    if problema == "escorregar":
        _tom(buf, tp, 0.55, 1250, amp=0.16, kind="sine", slide=0.32)
        _ruido(buf, tp + 0.6, 0.22, amp=0.3, lo=0.9, decay=14)
        _tom(buf, tp + 0.6, 0.3, 82, amp=0.3, kind="bass")
    elif problema == "espirrar":
        _ruido(buf, tp + 0.1, 0.3, amp=0.32, lo=0.25, decay=10)
        _tom(buf, tp + 0.1, 0.25, 900, amp=0.14, kind="sine", slide=0.4)
        _ruido(buf, tp + 0.75, 0.25, amp=0.24, lo=0.25, decay=10)
    elif problema == "tropecar":
        _ruido(buf, tp + 0.35, 0.2, amp=0.3, lo=0.9, decay=14)
        _tom(buf, tp + 0.35, 0.3, 75, amp=0.3, kind="bass")
    else:
        _tom(buf, tp, 0.4, 700, amp=0.12, kind="sine", slide=1.4)
    # zombaria: risada dos monstrinhos (molde 1 minuto)
    if "falha" in pal and pal["falha"] > tp + 2:
        for j in range(9):  # risadinhas agudas em coro
            _tom(buf, tp + 0.9 + j * 0.34, 0.16, 1150 + (j % 3) * 260, amp=0.055, kind="sine", slide=0.72)
        # falha: pano esfregando + segundo escorregao
        tf = pal["falha"]
        for t0 in np.arange(tf, tf + 3.2, 0.5):
            _ruido(buf, t0, 0.42, amp=0.09, lo=0.65, decay=3.2)
        _tom(buf, tf + 3.6, 0.55, 1250, amp=0.15, kind="sine", slide=0.32)
        _ruido(buf, tf + 4.2, 0.22, amp=0.28, lo=0.9, decay=14)
        _tom(buf, tf + 4.2, 0.3, 82, amp=0.28, kind="bass")
    # cena 3: ajudante entra
    _ruido(buf, pal["ajudante"] - 0.2, 0.5, amp=0.14, lo=0.35, decay=3.5)
    _tom(buf, pal["ajudante"] + 0.25, 0.5, 1318.5, amp=0.12, kind="sine")
    # cena 4: ajudante trabalhando + monstrinhos fugindo
    tr = pal["resolve"]
    if ajudante == "airfryer":
        _ruido(buf, tr - 0.1, 0.45, amp=0.16, lo=0.6, decay=4)
        for j in range(7):
            _tom(buf, tr + 0.35 + j * 0.16, 0.12, 740 + (j * 173) % 420, amp=0.1, kind="sine", slide=1.5)
    elif ajudante == "aspirador":  # motor sugando
        for t0 in np.arange(tr, pal["paz"], 0.5):
            _ruido(buf, t0, 0.48, amp=0.11, lo=0.85, decay=1.2)
            _tom(buf, t0, 0.48, 118, amp=0.1, kind="bass")
        for j in range(5):  # monstrinhos sendo sugados
            _tom(buf, tr + 0.3 + j * 0.42, 0.3, 900 + j * 120, amp=0.09, kind="sine", slide=1.9)
    elif ajudante == "ventilador":
        for t0 in np.arange(tr, pal["paz"], 0.6):
            _ruido(buf, t0, 0.58, amp=0.08, lo=0.4, decay=1.5)
    elif ajudante == "luminaria":
        _tom(buf, tr, 0.6, 1568, amp=0.11, kind="sine")
        _tom(buf, tr + 0.15, 0.6, 2093, amp=0.08, kind="sine")
    elif ajudante == "caixa-organizadora":
        _ruido(buf, tr, 0.4, amp=0.15, lo=0.7, decay=5)
        for j in range(6):
            _tom(buf, tr + 0.3 + j * 0.18, 0.12, 600 + (j * 211) % 500, amp=0.1, kind="sine", slide=1.4)
    for j in range(14):  # passinhos da fuga
        _ruido(buf, tr + 0.2 + j * 0.13, 0.07, amp=0.08, lo=0.7, decay=22)
    # cena 5: passarinho da paz
    for j, f in enumerate([1568, 2093, 1568]):
        _tom(buf, pal["paz"] + 0.35 + j * 0.22, 0.16, f, amp=0.05, kind="sine", slide=1.12)
    return buf


def _rms(x):
    w = SR // 20
    n = len(x) // w
    quadros = x[: n * w].reshape(n, w)
    rms = np.sqrt((quadros ** 2).mean(axis=1) + 1e-12)
    manter = rms > rms.max() * 10 ** (-45 / 20)
    return float(np.sqrt((quadros[manter] ** 2).mean())) if manter.any() else float(np.sqrt((x ** 2).mean()))


def _som_acao(buf, t, som):
    """Som da acao, colado na palavra: gaveta, botao, campainha, espirro,
    succao, martelo, vassoura, pano, cesto, plim, mordida."""
    if som == "gaveta":
        _ruido(buf, t, 0.4, amp=0.2, lo=0.7, decay=4); _tom(buf, t + 0.32, 0.12, 180, amp=0.16, kind="bass")
    elif som == "botao":
        _ruido(buf, t, 0.05, amp=0.22, lo=0.2, decay=30); _tom(buf, t + 0.06, 0.35, 1318, amp=0.13, kind="sine")
    elif som == "campainha":
        _tom(buf, t, 0.5, 1568, amp=0.13, kind="sine"); _tom(buf, t + 0.28, 0.6, 1175, amp=0.13, kind="sine")
    elif som == "espirro":
        _ruido(buf, t, 0.3, amp=0.34, lo=0.25, decay=10); _tom(buf, t, 0.25, 900, amp=0.14, kind="sine", slide=0.4)
    elif som == "succao":
        for j in range(4):
            _ruido(buf, t + j * 0.5, 0.48, amp=0.11, lo=0.85, decay=1.2)
            _tom(buf, t + j * 0.5, 0.48, 118, amp=0.1, kind="bass")
    elif som == "martelo":
        for j in range(3):
            _ruido(buf, t + j * 0.34, 0.09, amp=0.3, lo=0.25, decay=26)
            _tom(buf, t + j * 0.34, 0.12, 210, amp=0.2, kind="bass")
    elif som in ("vassoura", "pano"):
        for j in range(3):
            _ruido(buf, t + j * 0.55, 0.42, amp=0.1, lo=0.6, decay=3.4)
    elif som == "cesto":
        for j in range(4):
            _ruido(buf, t + j * 0.3, 0.16, amp=0.18, lo=0.45, decay=9)
    elif som == "plim":
        _tom(buf, t, 0.6, 1568, amp=0.14, kind="sine"); _tom(buf, t + 0.12, 0.5, 2093, amp=0.1, kind="sine")
    elif som == "mordida":
        for j in range(3):
            _ruido(buf, t + j * 0.4, 0.14, amp=0.26, lo=0.2, decay=18)
    elif som == "oleo":
        for j in range(4):
            _ruido(buf, t + j * 0.4, 0.38, amp=0.08, lo=0.15, decay=2.4)


def _sons_das_acoes(dur, acoes):
    buf = np.zeros(int(dur * SR))
    for a in acoes or []:
        som = a.get("som")
        if not som:  # som padrao pelo alvo/objeto da acao
            som = {"gaveta": "gaveta", "botao": "botao", "vassoura": "vassoura",
                   "pano": "pano", "cesto": "cesto", "frigideira": "oleo"}.get(
                       a.get("alvo") or a.get("obj"))
        if som:
            _som_acao(buf, max(0.0, a["tempo"] - 0.05), som)
    return buf


def _envelope_ducking(voz):
    """Ganho da musica por amostra: abaixa ~-7 dB enquanto ha fala e volta
    nas pausas (ataque 30ms, retorno 350ms). LABS: ducking na fala."""
    janela = SR // 100  # 10ms
    n = len(voz) // janela
    rms = np.sqrt((voz[: n * janela].reshape(n, janela) ** 2).mean(axis=1) + 1e-12)
    limiar = max(rms.max() * 10 ** (-38 / 20), 1e-4)
    alvo = np.where(rms > limiar, 10 ** (-7 / 20), 1.0)
    env = np.ones(n)
    atk = 1 - np.exp(-0.01 / 0.03)
    rel = 1 - np.exp(-0.01 / 0.35)
    atual = 1.0
    for i in range(n):
        atual += (alvo[i] - atual) * (atk if alvo[i] < atual else rel)
        env[i] = atual
    ganho = np.repeat(env, janela)
    return np.concatenate([ganho, np.ones(len(voz) - len(ganho))]), rms > limiar


def _silencio_virada(buf, cfg, limites):
    """1s de silencio da cama (musica+efeitos) antes da virada: o momento
    mais forte ganha mais com silencio do que com efeito (LABS). A voz nao
    e cortada; quem cala e a cama, voltando 0,15s depois do limite."""
    papeis = [c.get("papel") for c in cfg.get("cenas", [])]
    idx = next((i for i, papel in enumerate(papeis)
                if papel in ("virada", "familia", "paz") and i > 0), None)
    if idx is None:
        return buf, None
    t_virada = limites[idx]
    env = np.ones(len(buf))
    i0, i1 = int(max(0.0, t_virada - 1.0) * SR), int((t_virada + 0.15) * SR)
    fade = int(0.18 * SR)
    env[i0:i1] = 0.04
    if i0 > fade:
        env[i0 - fade:i0] = np.linspace(1.0, 0.04, fade)
    if i1 + fade < len(env):
        env[i1:i1 + fade] = np.linspace(0.04, 1.0, fade)
    return buf * env, t_virada


def _lufs(x):
    """LUFS integrado aproximado (BS.1770): K-weighting a 48kHz + gating
    absoluto -70 LUFS e relativo -10 LU em blocos de 400ms/75% overlap.
    Sinal mono duplicado em estereo soma +3,01 dB (dois canais iguais)."""
    # K-weighting pela resposta em frequencia (FFT): sem dependencia de
    # scipy no computador do dono nem no CI.
    n = len(x)
    freqs = np.fft.rfftfreq(n, 1 / SR)
    z = np.exp(-2j * np.pi * freqs / SR)
    def resp(b, a):
        return (b[0] + b[1] * z + b[2] * z ** 2) / (a[0] + a[1] * z + a[2] * z ** 2)
    h = resp([1.53512485958697, -2.69169618940638, 1.19839281085285],
             [1.0, -1.69065929318241, 0.73248077421585]) * \
        resp([1.0, -2.0, 1.0], [1.0, -1.99004745483398, 0.99007225036621])
    y = np.fft.irfft(np.fft.rfft(x) * h, n)
    bloco, passo = int(0.4 * SR), int(0.1 * SR)
    energias = []
    for ini in range(0, max(1, len(y) - bloco), passo):
        energias.append(float((y[ini:ini + bloco] ** 2).mean()))
    if not energias:
        return -70.0
    e = np.array(energias)
    loud = -0.691 + 10 * np.log10(e + 1e-12) + 3.01
    manter = loud > -70
    if not manter.any():
        return -70.0
    rel = -0.691 + 10 * np.log10(e[manter].mean() + 1e-12) + 3.01 - 10
    manter &= loud > rel
    return float(-0.691 + 10 * np.log10(e[manter].mean() + 1e-12) + 3.01)


def misturar(voz_mp3: Path, cfg, limites, palavras, dur_total, saida: Path, acoes=None):
    raw = subprocess.run(
        ["ffmpeg", "-v", "error", "-i", str(voz_mp3), "-ac", "1", "-ar", str(SR), "-f", "f32le", "-"],
        capture_output=True, check=True).stdout
    voz = np.zeros(int(dur_total * SR))
    v = np.frombuffer(raw, dtype=np.float32).astype(np.float64)
    voz[: min(len(v), len(voz))] = v[: len(voz)]
    musica = _musica(dur_total, para_em=palavras["nome"] - 0.3, fecho_em=limites[-1] + 0.15)
    efeitos = _efeitos(dur_total, cfg, limites, palavras) + _sons_das_acoes(dur_total, acoes)
    duck, falando = _envelope_ducking(voz)
    cama = musica * duck + efeitos  # LABS: musica abaixa na fala, efeito fica na acao
    cama, t_virada = _silencio_virada(cama, cfg, limites)
    ganho = (_rms(voz) * 10 ** (-6 / 20)) / max(_rms(cama), 1e-9)  # cama a 50% da voz
    cama = cama * ganho
    if np.abs(cama).max() > np.abs(voz).max():
        cama *= np.abs(voz).max() / np.abs(cama).max()
    mix = voz + cama
    # LABS: mix em -14 LUFS medido, com limitador suave (tanh) e teto de
    # pico -1 dBFS. Duas passadas: mede, ajusta o ganho, mede de novo.
    for _ in range(3):
        mix = np.tanh(mix * 1.35) * 0.89
        lufs = _lufs(mix)
        if abs(lufs + 14.0) < 0.15:
            break
        mix = mix * 10 ** ((-14.0 - lufs) / 20)
    pico = np.abs(mix).max()
    if pico > 0.89:
        mix = mix * 0.89 / pico
    lufs = _lufs(mix)
    rel = 20 * np.log10(_rms(cama) / _rms(voz))
    duck_janelas = duck[: len(falando) * (SR // 100)].reshape(-1, SR // 100).mean(axis=1)
    duck_db = float(20 * np.log10(np.median(duck_janelas[falando]) + 1e-9)) if falando.any() else 0.0
    print(f"Audio: cama {rel:.1f} dB vs voz (meta -6 = 50%), ducking mediano na fala {duck_db:.1f} dB, "
          f"silencio antes da virada em {t_virada if t_virada is None else round(t_virada, 1)}s, "
          f"mix {lufs:.1f} LUFS (meta -14), pico {20*np.log10(np.abs(mix).max()):.1f} dBFS")
    estereo = np.stack([mix, mix], axis=1)
    pcm = (np.clip(estereo, -1, 1) * 32767).astype("<i2")
    saida.parent.mkdir(parents=True, exist_ok=True)
    with wave.open(str(saida), "wb") as w:
        w.setnchannels(2)
        w.setsampwidth(2)
        w.setframerate(SR)
        w.writeframes(pcm.tobytes())
    return {"saida": str(saida), "lufs": round(float(lufs), 2), "duck_db": round(duck_db, 2),
            "t_virada": t_virada, "cama_db_vs_voz": round(float(rel), 2)}
