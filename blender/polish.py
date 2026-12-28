"""python3 polish.py <renders> <juhai/assets/ui>: the big words get a bright shoulder, a darker waist and light at the foot"""
import subprocess, glob, os, sys
S, O = sys.argv[1] + '/', sys.argv[2] + '/'
for k in ['logo', 'vs', 'fight', 'r1', 'r2', 'rf', 'time', 'train', 'perf'] + [os.path.basename(f)[:-4] for f in glob.glob(S + 'n_*.png')]:
    w, h = map(int, subprocess.check_output(['identify', '-format', '%w %h', S + k + '.png']).split()); a = int(h * .55)
    subprocess.run(['convert', S + k + '.png', '-channel', 'RGB', '-sigmoidal-contrast', '6x40%', '-evaluate', 'multiply', '1.2', '+channel', '(', '-size', f'{w}x{a}', 'gradient:#ffffff-#a9b3c0', '-size', f'{w}x{h - a}', 'gradient:#b9c2ce-#ffffff', '-append', '-resize', f'{w}x{h}!', ')', '-compose', 'Multiply', '-channel', 'RGB', '-composite', '+channel', '(', S + k + '.png', '-alpha', 'extract', ')', '-compose', 'CopyOpacity', '-composite', '-quality', '88', O + k + '.webp'], check=True)
