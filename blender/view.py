"""Quick look while designing: python view.py <out dir> <view: front|side|back|head> <name...>  (studio light, few samples)"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import faces; from faces import *
CAMS = dict(front=((88, -250, 66), (0, 0, 60), (430, 600), 56), side=((262, -30, 62), (0, 0, 60), (460, 640), 56), back=((-120, 236, 80), (0, 0, 60), (460, 640), 56), head=((30, -76, 104), (1, 0, 101), (560, 480), 70))
out, views = sys.argv[1], sys.argv[2].split(',')
for n in sys.argv[3:]:
    sc = setup(n, os.path.join(os.path.dirname(os.path.abspath(__file__)), '../assets'), True); print('TRIS', n, sum(len(p.vertices) - 2 for o in bpy.data.objects if o.type == 'MESH' for p in o.data.polygons)); pose(uarmL=(-10, -10, 0), uarmR=(-10, 10, 0), farmL=(-26, 0, 0), farmR=(-26, 0, 0), thighL=(-8, -5, 0), thighR=(6, 5, 0), shinL=(10, 0, 0), shinR=(4, 0, 0), handR=(10, 0, 0))
    light('AREA', (-150, -190, 210), (0, 0, 60), 1.5e6, (1, .95, .88), 120); light('AREA', (200, 30, 150), (0, 0, 70), 1.3e6, (.6, .78, 1), 90); light('AREA', (-60, 220, 170), (0, 0, 70), 1.2e6, (1, .8, .6), 90); light('AREA', (80, -240, 40), (0, 0, 60), 3e5, (1, 1, 1), 120)
    for v in views: c, l, r, f = CAMS[v]; shoot(sc, f'{out}/v_{n}_{v}.png', c, l, r, f, 10, False).convert('RGB').save(f'{out}/v_{n}_{v}.jpg', quality=88)
