"""Transcribes every take and compares it with the script: finds doubled, dropped or wrong words.
   node tools/voices.mjs files | uv run --python 3.12 --with mlx-whisper --with opencc-python-reimplemented python tools/voice-check.py [dir-of-m4a]"""
import sys, re, json, difflib, mlx_whisper
from opencc import OpenCC
cc = OpenCC('s2twp'); norm = lambda s: re.sub(r'[^\w]', '', cc.convert(s)).replace('他', '她').replace('牠', '她').replace('它', '她').replace('喔', '哦').replace('妳', '你').lower()
rows = [l.rstrip('\n').split(' ', 3) for l in sys.stdin if l.strip()]; out = {}
for id, who, file, text in rows:
    if len(sys.argv) > 1: file = f'{sys.argv[1]}/{id}.m4a'
    r = mlx_whisper.transcribe(file, path_or_hf_repo='mlx-community/whisper-large-v3-turbo', language='zh', condition_on_previous_text=False, word_timestamps=True, initial_prompt='以下是台灣的繁體中文對白，有標點符號。')
    got = r['text'].strip(); k = difflib.SequenceMatcher(None, norm(text), norm(got)).ratio()
    out[id] = dict(text=text, got=cc.convert(got), k=round(k, 2), words=[[w['word'], round(float(w['start']), 2), round(float(w['end']), 2)] for s in r['segments'] for w in s.get('words', [])])
    print(f"{'  ' if k > .84 else '✗ '}{id:6} {who} {k:.2f} {text}  →  {cc.convert(got)}", flush=True)
import os
json.dump(out, open(os.environ.get('OUT', '.local/heard.json'), 'w'), ensure_ascii=False, indent=0)
