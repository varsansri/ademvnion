"""python make-guide-images.py <dir with <slug>.png>  ->  ../img/guides/<slug>.webp (1200x675)."""
import json
import os
import sys

from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, '..', 'img', 'guides')
os.makedirs(OUT, exist_ok=True)
total = 0
for g in json.load(open(os.path.join(HERE, 'guides.json'))):
    src = Image.open(os.path.join(sys.argv[1], g['slug'] + '.png')).convert('RGB')
    img = src.resize((1200, round(src.height * 1200 / src.width)), Image.LANCZOS)
    path = os.path.join(OUT, g['slug'] + '.webp')
    img.save(path, 'WEBP', quality=80, method=6)
    total += os.path.getsize(path)
    print(g['slug'], img.size, round(os.path.getsize(path) / 1024), 'KB')
print('total', round(total / 1024), 'KB')
