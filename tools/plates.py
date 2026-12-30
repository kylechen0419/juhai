# the three renders of blender/garage.py, 16 bit, into what the page loads: python3 -I tools/plates.py <dir of renders> <assets/ui>
import sys, numpy as np
from PIL import Image
import subprocess
S, O = sys.argv[1:3]
for n, w, q in (('left', 2688, 80), ('right', 2688, 80), ('glow', 1344, 78)):
    im = Image.open(f'{S}/g_{n}.png').convert('RGB'); im = im.resize((w, round(w * 330 / 1600)), Image.LANCZOS); im.save(f'{O}/garage_{n[0]}.webp', quality=q, method=6)
