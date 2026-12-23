"""Gera uma folha com 24 quadros do vídeo: python folha_de_quadros.py video.mp4 [folha.jpg]"""
import re, shutil, subprocess, sys
try:
    import imageio_ffmpeg
    FF = imageio_ffmpeg.get_ffmpeg_exe()
except ImportError:
    FF = shutil.which("ffmpeg")
video = sys.argv[1]
out = sys.argv[2] if len(sys.argv) > 2 else "folha.jpg"
info = subprocess.run([FF, "-i", video], capture_output=True, text=True, errors="ignore").stderr
h, m, s = re.search(r"Duration: (\d+):(\d+):([\d.]+)", info).groups()
dur = int(h) * 3600 + int(m) * 60 + float(s)
subprocess.run([FF, "-y", "-v", "error", "-i", video, "-vf", f"fps=24/{dur},scale=180:320,tile=8x3",
                "-frames:v", "1", out], check=True)
print(out)
