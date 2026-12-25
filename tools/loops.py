# Cuts the picked music takes to seamless loops → public/audio/m/<song>.m4a + index.json.   uv run --with numpy --with scipy python tools/loops.py
# The loop points come from listening (docs/SOUND.md); this moves the end by up to 60 ms to where both joins sound most alike, and fades 25 ms across.
import json, subprocess, numpy as np
from scipy.io import wavfile
PICK = json.load(open('tools/loops.json')); out = {}; SR = 48000
for name, (take, a, b) in PICK.items():
    raw = subprocess.run(['ffmpeg', '-nostdin', '-v', 'error', '-i', f'.local/music/{take}.wav', '-ar', str(SR), '-ac', '2', '-f', 'f32le', '-'], capture_output=True, check=True).stdout
    x = np.frombuffer(raw, np.float32).reshape(-1, 2).copy(); m = x.mean(1); i = int(a * SR); W = int(.12 * SR); best = (9e9, 0)
    if i < W: i = W
    ref = m[i - W:i + W]
    for d in range(-int(.06 * SR), int(.06 * SR), 8):
        j = int(b * SR) + d; seg = m[j - W:j + W]
        if len(seg) < 2 * W: continue
        e = float(((seg - ref) ** 2).mean() / ((seg ** 2).mean() + (ref ** 2).mean() + 1e-9)); best = min(best, (e, j))
    j = best[1]; F = int(.025 * SR); y = x[i:j].copy(); t = np.linspace(0, 1, F)[:, None]
    y[-F:] = y[-F:] * np.cos(t * np.pi / 2) + x[i - F:i] * np.sin(t * np.pi / 2)      # the last 25 ms become the lead-in of the start
    pad = int(.08 * SR); full = np.concatenate([y[-pad:], y, y[:pad]])                 # AAC needs run-in and run-out around the loop
    wavfile.write(f'.local/music/{name}-loop.wav', SR, full)
    s = subprocess.run(['ffmpeg', '-nostdin', '-hide_banner', '-i', f'.local/music/{name}-loop.wav', '-af', 'loudnorm=I=-18:TP=-2:print_format=json', '-f', 'null', '-'], capture_output=True, text=True).stderr
    lvl = float(json.loads(s[s.rindex('{'):s.rindex('}') + 1])['input_i']); f = f'public/audio/m/{name}.m4a'
    subprocess.run(['ffmpeg', '-nostdin', '-v', 'error', '-y', '-i', f'.local/music/{name}-loop.wav', '-af', f'volume={-18 - lvl:.2f}dB,alimiter=limit=.89:level=false', '-c:a', 'aac', '-b:a', '112k', '-movflags', '+faststart', f], check=True)
    n = len(y) / SR; out[name] = dict(file=f'{name}.m4a', dur=round(n + .16, 3), loop=[.08, round(.08 + n, 5)]); print(name, take, f'{n:.3f} s, join {best[0]:.2f}, {lvl:.1f} LUFS')
json.dump(out, open('public/audio/m/index.json', 'w'), indent=1)
