"""Turn the simulator screenshot into the landing page images.

python make-shot-images.py <circuit-app.png>
Writes ../img/circuit-app.webp (1600 wide), ../img/circuit-app-800.webp and
../img/og-circuit.jpg (1200x630, for link previews).
"""
import os
import sys

from PIL import Image

src = Image.open(sys.argv[1]).convert('RGB')
img = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'img')

for w, name in ((1600, 'circuit-app.webp'), (800, 'circuit-app-800.webp')):
    h = round(src.height * w / src.width)
    src.resize((w, h), Image.LANCZOS).save(os.path.join(img, name), 'WEBP', quality=82, method=6)

# Link preview: the board and the screen, cropped to 1.91:1.
w = 1200
scaled = src.resize((w, round(src.height * w / src.width)), Image.LANCZOS)
top = 20
scaled.crop((0, top, w, top + 630)).save(os.path.join(img, 'og-circuit.jpg'), 'JPEG', quality=85, optimize=True)

for name in ('circuit-app.webp', 'circuit-app-800.webp', 'og-circuit.jpg'):
    print(name, round(os.path.getsize(os.path.join(img, name)) / 1024), 'KB')
