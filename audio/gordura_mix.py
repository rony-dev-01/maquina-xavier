#!/usr/bin/env python3
"""Mix da festa da gordura: voz intocada + musica/efeitos sintetizados a 50% do nivel da voz (-6 dB).

Uso: python audio/gordura_mix.py
Le public/narracao.mp3, escreve public/gordura-mix.wav (48 kHz, duracao do video: 611 quadros a 30 fps).
Imprime os niveis medidos: musica+efeitos tem que ficar em -6 dB vs voz.
"""
import os
import subprocess
import wave

import numpy as np

SR = 48000
DUR = 673 / 30  # TOTAL quadros / fps, igual ao story.ts
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
rng = np.random.default_rng(7)


def load_voice():
    raw = subprocess.run(
        ["ffmpeg", "-v", "error", "-i", os.path.join(ROOT, "public", "narracao.mp3"),
         "-ac", "1", "-ar", str(SR), "-f", "f32le", "-"],
        capture_output=True, check=True).stdout
    v = np.frombuffer(raw, dtype=np.float32).astype(np.float64)
    out = np.zeros(int(DUR * SR))
    out[: min(len(v), len(out))] = v[: len(out)]
    return out


def tone(buf, t0, dur, freq, amp=0.2, kind="pluck", slide=1.0):
    n = int(dur * SR)
    i0 = int(t0 * SR)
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
    else:  # sine puro (assobio, ding)
        x = np.sin(ph)
        env = np.sin(np.pi * np.minimum(1, t / dur)) ** 1.5
    seg = amp * x * env
    end = min(len(buf), i0 + n)
    buf[i0:end] += seg[: end - i0]


def noise(buf, t0, dur, amp=0.15, lo=0.0, hi=1.0, decay=6.0):
    n = int(dur * SR)
    i0 = int(t0 * SR)
    if i0 >= len(buf):
        return
    x = rng.standard_normal(n)
    # filtro simples de media movel = passa-baixa grosseiro
    k = max(1, int(lo * 40))
    if k > 1:
        x = np.convolve(x, np.ones(k) / k, mode="same") * np.sqrt(k)
    t = np.arange(n) / SR
    env = np.exp(-t * decay) * np.minimum(1, t * 300)
    seg = amp * hi * x * env
    end = min(len(buf), i0 + n)
    buf[i0:end] += seg[: end - i0]


def music():
    """Loop alegre de historinha: Do - Sol - La menor - Fa, dedilhado + baixo, para no nome da descricao."""
    buf = np.zeros(int(DUR * SR))
    chords = [(130.81, [261.63, 329.63, 392.0]), (98.0, [246.94, 293.66, 392.0]),
              (110.0, [261.63, 329.63, 440.0]), (87.31, [261.63, 349.23, 440.0])]
    beat = 0.42
    bar = beat * 4
    t = 0.05
    ci = 0
    while t < 19.0:  # para antes de "O nome do ajudante..." e deixa a frase limpa
        bass, notes = chords[ci % 4]
        tone(buf, t, bar * 0.95, bass, amp=0.16, kind="bass")
        tone(buf, t + beat * 2, bar * 0.5, bass * 1.5, amp=0.1, kind="bass")
        for j in range(8):
            tone(buf, t + j * beat / 2, beat * 0.9, notes[(j + ci) % 3] * (2 if j % 4 == 3 else 1), amp=0.085)
        t += bar
        ci += 1
    # fecho: arpejo de comemoracao depois da ultima frase
    for j, f in enumerate([523.25, 659.25, 783.99, 1046.5]):
        tone(buf, 21.65 + j * 0.11, 0.55, f, amp=0.13)
    return buf


def sfx():
    buf = np.zeros(int(DUR * SR))
    # frigideira fritando na festa e na manha (chiado baixinho)
    for t0 in np.arange(0.1, 9.2, 0.55):
        noise(buf, t0, 0.5, amp=0.05, lo=0.15, decay=2.5)
    for t0 in np.arange(0.3, 4.8, 0.9):  # borbulhas
        tone(buf, t0, 0.14, 620 + (t0 * 137) % 300, amp=0.05, kind="sine", slide=1.6)
    # escorregao: assobio descendo + baque
    tone(buf, 7.55, 0.55, 1250, amp=0.16, kind="sine", slide=0.32)
    noise(buf, 8.15, 0.22, amp=0.3, lo=0.9, decay=14)
    tone(buf, 8.15, 0.3, 82, amp=0.3, kind="bass")
    # ajudante entra: whoosh + ding de ideia
    noise(buf, 10.5, 0.5, amp=0.14, lo=0.35, decay=3.5)
    tone(buf, 10.95, 0.5, 1318.5, amp=0.12, kind="sine")
    # gaveta abre: deslize + pops das batatinhas
    noise(buf, 12.95, 0.45, amp=0.16, lo=0.6, decay=4)
    for j in range(7):
        tone(buf, 13.35 + j * 0.16, 0.12, 740 + (j * 173) % 420, amp=0.1, kind="sine", slide=1.5)
    # monstrinhos fugindo: passinhos rapidos
    for j in range(14):
        noise(buf, 13.2 + j * 0.13, 0.07, amp=0.09, lo=0.7, decay=22)
    # paz: passarinho de manha
    for j, f in enumerate([1568, 2093, 1568]):
        tone(buf, 17.3 + j * 0.22, 0.16, f, amp=0.05, kind="sine", slide=1.12)
    return buf


def gated_rms(x):
    """RMS so nos trechos com som (janelas de 50 ms acima de -45 dB do pico)."""
    w = SR // 20
    n = len(x) // w
    frames = x[: n * w].reshape(n, w)
    rms = np.sqrt((frames ** 2).mean(axis=1) + 1e-12)
    keep = rms > rms.max() * 10 ** (-45 / 20)
    return float(np.sqrt((frames[keep] ** 2).mean())) if keep.any() else float(np.sqrt((x ** 2).mean()))


def main():
    voice = load_voice()
    bed = music() + sfx()
    v_rms, b_rms = gated_rms(voice), gated_rms(bed)
    gain = (v_rms * 10 ** (-6 / 20)) / max(b_rms, 1e-9)  # cama a 50% da voz
    bed = bed * gain
    # pico do efeito nunca passa da voz
    v_peak = np.abs(voice).max()
    if np.abs(bed).max() > v_peak:
        bed *= v_peak / np.abs(bed).max()
    mix = voice + bed
    peak = np.abs(mix).max()
    if peak > 0.89:  # -1 dBFS, um ganho linear so
        mix *= 0.89 / peak
        voice *= 0.89 / peak
        bed *= 0.89 / peak
    rel = 20 * np.log10(gated_rms(bed) / gated_rms(voice))
    print(f"voz RMS {20*np.log10(gated_rms(voice)):.1f} dBFS | musica+efeitos {rel:.1f} dB vs voz (meta -6)")
    print(f"pico final {20*np.log10(np.abs(mix).max()):.1f} dBFS | duracao {len(mix)/SR:.2f} s")
    stereo = np.stack([mix, mix], axis=1)
    pcm = (np.clip(stereo, -1, 1) * 32767).astype("<i2")
    out = os.path.join(ROOT, "public", "gordura-mix.wav")
    with wave.open(out, "wb") as w:
        w.setnchannels(2)
        w.setsampwidth(2)
        w.setframerate(SR)
        w.writeframes(pcm.tobytes())
    print("escreveu", out)


if __name__ == "__main__":
    main()
