"""Tempo, fase y energía por compás de una canción, para que su entrada caiga en el plano clave. Necesita numpy y ffmpeg.
python beats.py cancion.mp3 [bpm aproximado]"""
import subprocess
import sys
import numpy as np

path, guess = sys.argv[1], float(sys.argv[2]) if len(sys.argv) > 2 else None
rate, hop = 11025, 55
a = np.frombuffer(subprocess.check_output(
    ["ffmpeg", "-v", "error", "-i", path, "-ac", "1", "-ar", str(rate), "-f", "f32le", "-"]), np.float32)
frames = np.lib.stride_tricks.sliding_window_view(a, 512)[::hop]*np.hanning(512)
flux = np.maximum(0, np.diff(np.log1p(30*np.abs(np.fft.rfft(frames))), axis=0)).sum(1)
fps, length = rate/hop, len(a)/rate

def score(bpm, phase):
    beats = phase + np.arange(int((length-2)*bpm/60))*60/bpm
    return flux[(beats*fps).astype(int)].mean()/flux.mean()

tempos = np.arange(guess-2, guess+2, .05) if guess else np.arange(80, 160, .25)
best = max((score(b, p), b, p) for b in tempos for p in np.arange(0, 60/b, .02))
bar = 240/best[1]
best = max((score(best[1], p), best[1], p) for p in np.arange(0, 60/best[1], .005))
# El ataque cae en el centro de la ventana de análisis.
first = (best[2]+256/rate) % (60/best[1])
print(f"{best[1]:.2f} BPM, primer pulso en {first:.2f} s, nitidez {best[0]:.1f}")
print("segundo  volumen  ataques")
for i in range(int(length/bar)):
    t = i*bar
    print(f"{t:7.1f}  {np.sqrt((a[int(t*rate):int((t+bar)*rate)]**2).mean()):.2f}     {flux[int(t*fps):int((t+bar)*fps)].mean():.0f}")
