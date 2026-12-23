#!/usr/bin/env python3
"""Prépare les musiques et les sons : même volume partout, silence de fin coupé, fondu, MP3 léger. Les originaux ne sont pas dans le dépôt.
Usage : python3 tools/make_audio.py <dossier des originaux>   (il faut ffmpeg)"""
import glob, os, re, subprocess, sys
from concurrent.futures import ThreadPoolExecutor
M = {'salon-1': 'cozy-christmas-180585', 'salon-2': 'christmas-lofi-christmas-182488', 'salon-3': 'nostalgic-lofi', 'salon-4': 'christmas-magic', 'salon-5': 'christmas-lofi-599786', 'salon-6': 'christmas-background',
     'boutique-1': 'jazz-cafe-bossa', 'boutique-2': 'christmas-morning', 'loup-1': 'funny-chase', 'loup-2': 'crazy-chase', 'loup-3': 'cartoon-chase', 'epervier-1': 'jungle-tribe', 'epervier-2': 'running-through', 'epervier-3': 'jungle-forest',
     'drapeau-1': 'heroic-battle', 'drapeau-2': 'battle-for-the-sun', 'drapeau-3': 'heroic-adventure', 'parcours-1': 'pizzicato', 'parcours-2': 'quirky', 'zone-1': 'lava-150307', 'zone-2': 'lavabrook', 'zone-3': 'dark-fight', 'dropper-1': 'space-ship', 'dropper-2': 'soundscape',
     'trailer': 'one-last-time'}
S = {'rires-1': ('kids-laugh', -17, None), 'rires-2': ('female-laughing', -17, None), 'foule': ('crowd', -17, (.4, 2.8)), 'boule-de-neige': ('snowball-hit', -17, None), 'pas-neige': ('steps-on-the-snow', -22, (20, 12)), 'luge-neige': ('sledding', -22, (2, 10))}
SRC = sys.argv[1]; OUT = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'audio'); os.makedirs(OUT, exist_ok=True)
find = lambda k: next(f for f in glob.glob(SRC + '/*.mp3') if k in f)
run = lambda *a: subprocess.run(['ffmpeg', '-hide_banner', '-nostats', '-y', *a], capture_output=True, text=True).stderr
def loud(f, pre=''): return float(re.findall(r'I:\s+(-?[\d.]+) LUFS', run(*(pre.split() if pre else []), '-i', f, '-af', 'ebur128', '-f', 'null', '-'))[-1])
def music(n):
    f = find(M[n]); gain = -18 - loud(f); e = run('-i', f, '-af', f'volume={gain}dB,silencedetect=n=-46dB:d=2', '-f', 'null', '-')
    dur = [float(h) * 3600 + float(m) * 60 + float(s) for h, m, s in re.findall(r'Duration: (\d+):(\d+):([\d.]+)', e)][0]; st = [float(x) for x in re.findall(r'silence_start: ([\d.]+)', e)]; en = [float(x) for x in re.findall(r'silence_end: ([\d.]+)', e)]
    end = st[-1] + .6 if st and (len(en) < len(st) or en[-1] > dur - 1) else dur
    if n == 'trailer': end = dur
    run('-i', f, '-t', f'{end:.2f}', '-af', f'volume={gain}dB,alimiter=limit=0.8:level=false,afade=t=in:d=0.05,afade=t=out:st={end - 1.6:.2f}:d=1.6', '-map', '0:a', '-map_metadata', '-1', '-ar', '44100', '-c:a', 'libmp3lame', '-b:a', '112k', f'{OUT}/{n}.mp3'); return f'{n:12} {gain:+5.1f} dB  {end:5.1f} s sur {dur:5.1f}'
def fx(n):
    k, lv, cut = S[n]; f = find(k); g = lv - loud(f); t = ['-ss', str(cut[0]), '-t', str(cut[1])] if cut else []
    run(*t, '-i', f, '-af', f'silenceremove=start_periods=1:start_threshold=-45dB,volume={g}dB,alimiter=limit=0.8:level=false' + (',afade=t=out:st=1.2:d=1.6' if n == 'foule' else ''), '-map', '0:a', '-map_metadata', '-1', '-ar', '44100', '-ac', '1', '-c:a', 'libmp3lame', '-b:a', '80k', f'{OUT}/{n}.mp3'); return f'{n} {g:+.1f} dB'
with ThreadPoolExecutor(2) as ex:
    for r in list(ex.map(music, M)) + list(ex.map(fx, S)): print(r)
