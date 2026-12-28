"""Twelve suits on the hero chassis: colours, proportions of the plates, heads and the parts nobody else has."""
import math
def setup(G):
    V3, X, Y, Z, sym, skull, crest, blade, fin, pair, pad = (G[k] for k in ('V3', 'X', 'Y', 'Z', 'sym', 'skull', 'crest', 'blade', 'fin', 'pair', 'pad')); STY = G['STY']; rad, sin, cos = math.radians, math.sin, math.cos; H, C = 'head', 'torso'
    F = (.3, -1, 0)       # the flat side of a horn looks forward
    def sun(m, q):        # a dawn: five gold rays over the brow
        skull(m, q, chin='orange'); crest(m, 'orange', ((-4.6, 108.6, .5), (-3, 111.6, .55), (3.6, 112, .4), (5.4, 109, .5), (0, 109, .8)))
        pair(m, lambda: [blade(m, o, d, F, L, w, 'gold') for o, d, L, w in (((.7, -5.9, 107.4), (.26, -.1, 1), 8.4, 1.8), ((1.5, -5.6, 107), (.75, .05, 1), 9.6, 2), ((2.4, -4.6, 106.4), (1.2, .25, .55), 7, 1.8))])
    def bone(m, q):       # a skull in armour, two heavy horns
        skull(m, q, mask='bwhite', chin='bwhite', gem=False); crest(m, 'dred', ((-5.6, 107, .7), (-4, 111, .8), (3.4, 111.6, .6), (5.2, 108.6, .7), (0, 108.6, 1)))
        def half(): m.tube(H, 'dred', [(3, 0, 107), (5.4, -.4, 108.2), (6.8, -2.2, 111), (6.2, -4.2, 114.6)], [1.5, 1.35, .95, .08], 8, 5); m.cyl(H, 'gunm', (2.9, 0, 106.9), (4.3, -.1, 107.6), 1.8, 1.6, 10, bv=.12); m.plate(H, 'bwhite', (1.7, -5.4, 106.2), (1, .42, 0), (0, .2, 1), [(-1.5, -.7), (1.9, .5), (2.1, 1.7), (-1.6, 1.1)], .6, .2, .4)
        pair(m, half)
    def dragon(m, q):     # long horns laid back, a hooked nose guard
        skull(m, q, mask='carbon', chin='gold'); m.keel(H, 'emer', [(-6.9, 104.6, .3), (-6.3, 107.4, .8), (-3.6, 111, .8), (4, 111, .5), (5, 108, .6), (-4, 106, 1)], 0, .15)
        pair(m, lambda: [blade(m, o, d, n, L, w, a, b) for o, d, n, L, w, a, b in (((2, -2.6, 108.4), (.42, .62, 1), (1, 0, -.3), 19, 2.4, 'gold', None), ((3, -.6, 106.6), (.7, .9, .55), (.6, 0, -1), 12, 2.2, 'emer', 'gold'), ((3.2, -3, 101.6), (.5, .9, -.1), (1, -.4, 0), 6, 1.8, 'emer', None))])
    def king(m, q):       # a crown, and a black mirror under it
        skull(m, q, mask='mirror', eyes='pair', chin='gold', gem=False); m.arc(H, 'gold', (0, -.4, 107.2), 3.9, 0, 360, 1.1, .7, X, Y, 26); m.plate(H, 'glow', (0, -5.2, 107.6), X, (0, .1, 1), sym([(.1, -1.2), (.9, 0), (.1, 1.4)]), .4, .15, .3, under='gold')
        pair(m, lambda: [blade(m, o, d, n, L, w, 'gold') for o, d, n, L, w in (((1.3, -4.5, 107.6), (.18, -.08, 1), F, 7.6, 1.7), ((2.8, -2.8, 107.6), (.34, .02, 1), (1, -1, 0), 9, 1.7), ((3.6, .2, 107.6), (.4, .2, 1), (1, 0, 0), 10.6, 1.8), ((2.8, 2.8, 107.6), (.34, .4, 1), (1, 1, 0), 9, 1.7))]); blade(m, (0, -4.9, 108.4), (0, -.08, 1), -Y, 10, 1.9, 'gold')
    def flame(m, q):      # a welder's mask, slats for a mouth, a comb of fire
        skull(m, q, mask='gunm', chin='dred', gem=False, ear=False); m.louvre(H, (0, -5.7, 101.2), X, (0, .06, 1), 2.8, 2.6, 3, 'fire', 'steel', .5); m.plate(H, 'dred', (0, -5.9, 107.2), X, (0, .5, 1), sym([(2.6, -1.6), (3, 0), (1, 2)]), .8, .24, .5)
        for i in range(4): blade(m, (0, -4 + i * 2.5, 108.8 - i * .3), (0, .5 + i * .12, 1), X, 7.4 - i * .7, 2.8, ('orange', 'dred')[i % 2], th=0) if 0 else fin(m, H, (0, -3.8 + i * 2.5, 108.8 - i * .3), (0, .5 + i * .12, 1), X, 8 - i * .7, 2.8, ('orange', 'dred')[i % 2], None, None, .35)
        pair(m, lambda: (m.cyl(H, 'gunm', (4, 1.4, 101), (4.4, 2.6, 109), 1.1, seg=12, bv=.1), m.nozzle(H, (4.45, 2.8, 110.4), (.05, .15, 1), 1.2, 2.6), m.cyl(H, 'dred', (4.1, 1.7, 103.6), (4.2, 2, 105.6), 1.35, seg=12, bv=.1)))
    def lion(m, q):       # a broad muzzle, round ears, the mane is behind
        skull(m, q, mask='ice', chin='sea', ear=False); m.keel(H, 'steel', [(-6.6, 101, .7), (-6.8, 102.6, .9), (-5.6, 105.6, .7), (-4, 105, .8), (-4, 101, .9)], 0, .16)
        pair(m, lambda: (m.sweep(H, 'steel', [(1.1, -5.7, 100.9), (1.3, -6, 98.6)], -Y, [.6, .1], .5), m.plate(H, 'ice', (3, .6, 108.6), (0, 1, 0), (.36, 0, 1), [(-1.6, -1), (1.7, -1), (1.5, 1.9), (0, 3.4), (-1.4, 1.9)], .6, .2, .5, fill='sea'), blade(m, (1.4, -5.2, 107.4), (.5, .5, 1), F, 6, 1.7, 'sea', 'steel')))
    def moth(m, q):       # feathered antennae over one long visor
        skull(m, q, mask='gunm', eyes='visor', chin='cwhite', ear=False); m.keel(H, 'cwhite', [(-5.4, 107.4, .4), (-3, 111.4, .5), (6, 112.4, .15), (5.4, 109, .5), (0, 108.8, .7)], 0, .1)
        def half():
            o, d = V3((1.9, -3.6, 108)), V3((.62, .1, 1)).normalized(); s = d.cross(V3(F)).normalized(); m.sweep(H, 'steel', [o, o + d * 9, o + d * 17 + X * 2.4], F, [.9, .7, .12], .5)
            for i in range(6):
                k = 3 + i * 2.2; [fin(m, H, o + d * k + X * (.3 * max(0, i - 3)), d * .55 + s * e * .9, F, 4.6 - i * .5, 1, 'plasma' if i % 2 else 'cwhite', None, None, .16) for e in (-1, 1)]
            m.cyl(H, 'gunm', (3.3, 1, 104.6), (4.6, 1, 104.6), 1.7, 1.5, 16, bv=.12); m.cyl(H, 'glow', (4.5, 1, 104.6), (4.8, 1, 104.6), .9, seg=14, bv=0)
        pair(m, half)
    def mount(m, q):      # a shelf of a brow, a wide window, a jaw like a shovel
        skull(m, q, mask='igrey', eyes='visor', chin='yellow', gem=False); m.plate(H, 'yellow', (0, -5.5, 107.9), X, (0, .62, 1), sym([(3.2, -1), (3.6, .3), (2.5, 2)]), .8, .3, .4, bolts=1); m.box(H, 'yellow', (0, .6, 110.4), (2, 7, 1.8), bv=.4, top=(.8, .8)); m.lamp(H, [(-1.2, -4.7, 109.4), (1.2, -4.7, 109.4)], (0, -1, .3), .9, .4)
        pair(m, lambda: (m.box(H, 'yellow', (3.8, -.6, 102), (1.5, 5.4, 5), bv=.4), m.bolt(H, [(4.6, -2, 103.4), (4.6, 1, 103.4), (4.6, -.6, 100.8)], X, .34), m.cyl(H, 'steel', (4.4, 2.4, 105), (4.6, 2.8, 113), .3, .16, 8, bv=0)))
    def abyss(m, q):      # a brass porthole for a face, three prongs above it
        skull(m, q, mask='tgrey', eyes='mono', chin='brass', ear=False); m.cyl(H, 'glow', (0, -5.4, 104.2), (0, -6.5, 104.2), 1.5, 1.2, 20, bv=.12); m.cyl(H, 'brass', (0, -5.2, 104.2), (0, -6, 104.2), 1.95, 1.8, 20, bv=.12); m.arc(H, 'brass', (0, -4.8, 103.6), 3.8, 0, 360, .8, 1.3, X, Z, 28); m.bolt(H, [V3((3.6 * cos(a * .785 + .39), -5, 103.6 + 3.6 * sin(a * .785 + .39))) for a in range(8)], -Y, .3)
        blade(m, (0, -5, 108), (0, .1, 1), -Y, 10, 1.9, 'brass'); pair(m, lambda: (m.sweep(H, 'brass', [(.6, -4.8, 107.8), (3.2, -4.4, 109), (3.9, -4, 112.4), (3.3, -3.8, 116)], F, [1.5, 1.4, 1.1, .1], .6), m.cyl(H, 'brass', (3.2, 1, 104.4), (4.8, 1, 104.4), 2.1, 1.8, 18, bv=.18), m.cyl(H, 'glow', (4.7, 1, 104.4), (5, 1, 104.4), .9, seg=14, bv=0), fin(m, H, (3.6, 2.6, 105.4), (.5, 1, .55), (.5, 0, -1), 7, 3, 'sea', 'brass')))
    def sakura(m, q):     # long side vanes like bound hair, a crescent, petals at the ears
        skull(m, q, mask='pearl', chin='crim', ear=False); m.sweep(H, 'gold', [(-3.7, -5.2, 111.4), (-2.3, -5.9, 108.6), (0, -6.2, 107.4), (2.3, -5.9, 108.6), (3.7, -5.2, 111.4)], -Y, [.1, 1, 1.4, 1, .1], .5)
        def half():
            [fin(m, H, (3.4, 1, 104.8), (.5, cos(a) * 1, sin(a) * 1), (1, -.2, 0), 3.4, 2.2, ('pink', 'pearl')[i % 2], None, None, .3) for i, a in enumerate((.4, 1.5, 2.6, 3.8, 5.1))]; m.cyl(H, 'gold', (3.4, 1, 104.8), (4.6, 1, 104.8), 1, .8, 10, bv=.1)
            m.plate(H, 'pink', (4.4, 4.6, 99.6), (.1, 1, .25), (.22, -.1, 1), [(-1.4, 5), (1.2, 4), (2.4, -4), (1.6, -11), (.4, -13.4), (-.8, -9), (-1.8, -1)], .6, .2, .5, under='crim')
        pair(m, half)
    def phoenix(m, q):    # a comb of feathers blown back
        skull(m, q, mask='cwhite', chin='gold', gem=True); m.keel(H, 'fred', [(-6.5, 105.4, .3), (-5.6, 108.4, .7), (-2, 111.6, .6), (4, 111, .5), (4, 108, .7), (-3, 107, .9)], 0, .14)
        for i, (y, z, L) in enumerate(((-2, 110.6, 10), (.6, 110.6, 13), (3, 109.4, 11))): fin(m, H, (0, y, z), (0, .95 + i * .25, 1 - i * .22), X, L, 2.4, ('gold', 'fred', 'gold')[i], None, None, .32)
        pair(m, lambda: [blade(m, o, d, n, L, w, a, b) for o, d, n, L, w, a, b in (((2.2, -3.4, 107.4), (.5, .85, 1), (1, 0, -.4), 11, 2.1, 'cwhite', 'gold'), ((3.2, -.6, 105.6), (.6, 1, .5), (1, 0, -.6), 9, 2, 'fred', 'gold'))])
    def asura(m, q):      # three eyes, a side face on each temple, a diadem of five points
        skull(m, q, mask='igrey', chin='gold', ear=False); m.arc(H, 'gold', (0, -.2, 107.4), 3.8, 180, 360, 1, .7, X, Y, 18)
        for i in range(5): a = rad(-90 + (i - 2) * 38); blade(m, (cos(a) * 3.9, -.2 + sin(a) * 4.6, 107.8), (cos(a) * .32, sin(a) * .2, 1), (cos(a), sin(a), 0), (9.4, 7.4, 6)[abs(i - 2)], 1.8, 'gold')
        def half():
            m.plate(H, 'gold', (3.6, .8, 103), (0, 1, 0), (.06, 0, 1), [(-1.7, 1.8), (1.7, 1.8), (1.6, -1.4), (0, -3.8), (-1.6, -1.4)], .8, .26, .5); [m.sweep(H, 'glow', [(4.55, .8 + e * .3, 103.6), (4.5, .8 + e * 1.4, 104.2)], X, [.35, .7], .3) for e in (-1, 1)]
        pair(m, half)
    k = lambda head, a, b, t, c, glow, **o: dict(a=a, b=b, t=t, c=c, glow=glow, head=head, **o)
    # fins: calf (root (y, z), direction, length, width, colour, trim, light); fore (same on the forearm); sfin on the shoulder block (its own axes)
    STY.update(
        sun=k(sun, 'cwhite', 'orange', 'gold', 'cwhite', (1, .45, .1), l='lgrey', no='01', ink='cwhite', core='bars', calf=(((7.4, 22), (.28, .55, 1), 13, 4.4, 'orange', 'gold'),), fore=(((4.4, 62), (.06, .6, 1), 15, 4.2, 'cwhite', 'gold'),)),
        bone=k(bone, 'bwhite', 'igrey', 'dred', 'igrey', (1, .06, .04), l='igrey', no='02', drop=1, ink='bwhite', vent='turbine', core='disc', leg=1.06, arm=1.1, pad=1.06, cant=8, waist=1.08, calf=(((7.6, 13), (.16, 1, -.1), 6, 5, 'dred', None),), fore=(((5, 56), (.05, 1, .2), 5, 4, 'dred', None), ((5, 63), (.05, 1, .5), 6, 4, 'dred', None))),
        dragon=k(dragon, 'emer', 'carbon', 'gold', 'carbon', (.1, 1, .6), l='carbon', no='03', ink='gold', vent='slash', core='slit', prow=1.7, leg=.94, pad=.9, cant=18, calf=(((6.8, 18), (.2, .7, 1), 17, 4.6, 'emer', 'gold', 'glow'), ((7, 11), (.1, 1, .5), 8, 3.6, 'carbon', 'gold')), fore=(((4, 60), (.12, .6, 1), 18, 4.6, 'emer', 'gold', 'glow'),), sfin=(((3, 3, 4), (.55, .62, 1), (.9, 0, -.5), 12, 4.4, 'emer', 'gold'),)),
        king=k(king, 'black', 'igrey', 'gold', 'crim', (1, .08, .03), l='igrey', no='12', ink='gold', core='slit', prow=1.3, skirt=1.35, cant=10, pad=1.04, helm='black', calf=(((7, 16), (.14, .34, 1), 20, 5, 'black', 'gold'),), fore=(((4.4, 58), (.08, .4, 1), 19, 5, 'black', 'gold'),)),
        flame=k(flame, 'igrey', 'dred', 'orange', 'dred', (1, .35, .04), l='gunm', no='05', drop=1, ink='orange', vent='gill', core='furnace', leg=1.08, arm=1.12, pad=1.1, cant=8, waist=1.12, wide=1.04, calf=(((8, 14), (.2, 1, -.1), 6, 5.4, 'dred', 'orange'),), fore=(((5, 58), (.1, 1, .5), 7, 5, 'dred', 'orange'),)),
        lion=k(lion, 'ice', 'sea', 'steel', 'ice', (.25, .7, 1), l='lgrey', no='04', ink='ice', vent='gill', core='slit', arm=1.14, leg=1.02, pad=1.04, waist=.96, calf=(((7, 24), (.24, .8, .7), 10, 4.4, 'sea', 'steel'), ((7.4, 15), (.2, 1, .3), 9, 4.4, 'sea', 'steel')), fore=(((4.6, 66), (.2, .9, .7), 9, 4, 'sea', 'steel'), ((4.8, 58), (.14, 1, .4), 8, 4, 'sea', 'steel')), sfin=(((3, 5, 3), (.5, 1, .5), (.8, 0, -.8), 9, 4.4, 'sea', 'steel'),)),
        moth=k(moth, 'night', 'cwhite', 'steel', 'night', (.3, .8, 1), l='cwhite', no='07', ink='night', vent='slash', core='gem', prow=1.5, leg=.86, arm=.88, pad=.86, waist=.84, cant=20, skirt=1.2, calf=(((6, 20), (.2, .5, 1), 18, 4, 'cwhite', 'steel', 'glow'),), fore=(((3.6, 60), (.1, .4, 1), 18, 3.8, 'night', 'steel', 'glow'),)),
        mount=k(mount, 'yellow', 'igrey', 'gunm', 'yellow', (1, .7, .2), l='igrey', no='08', drop=1.6, ink='yellow', face=1.24, vent='turbine', core='port', leg=1.12, arm=1.14, pad=1.04, waist=1.2, wide=1.06, cant=6, skirt=.85),
        abyss=k(abyss, 'sea', 'tgrey', 'brass', 'dteal', (.05, .9, .85), l='tgrey', no='09', ink='sea', vent='turbine', core='port', leg=1.04, arm=1.1, pad=1.02, waist=1.1, cant=10, calf=(((7, 17), (.2, 1, .35), 9, 6, 'sea', 'brass'),), fore=(((4.6, 60), (.2, 1, .45), 9, 6, 'sea', 'brass'),)),
        sakura=k(sakura, 'pearl', 'pink', 'crim', 'pearl', (1, .16, .3), l='igrey', no='86', ink='crim', vent='leaf', core='gem', prow=1.2, leg=.92, arm=.92, pad=.94, waist=.86, cant=16, skirt=1.3, calf=(((6.6, 17), (.2, .8, .7), 11, 5, 'pink', 'crim'),), fore=(((4, 60), (.1, .7, .8), 11, 4.4, 'pink', 'crim'),)),
        phoenix=k(phoenix, 'fred', 'cwhite', 'gold', 'fred', (1, .5, .08), l='igrey', no='10', ink='fred', vent='slash', core='gem', prow=1.5, leg=.94, arm=.94, pad=.94, waist=.92, cant=17, calf=(((6.8, 21), (.26, .8, .8), 14, 4.4, 'cwhite', 'gold'), ((7.2, 14), (.18, 1, .35), 10, 4, 'fred', 'gold')), fore=(((4, 61), (.12, .8, .9), 14, 4.2, 'cwhite', 'gold'),), sfin=(((3, 4, 5), (.5, .8, .9), (.9, 0, -.5), 12, 4.6, 'cwhite', 'gold'),)),
        asura=k(asura, 'violet', 'igrey', 'gold', 'igrey', (.75, .2, 1), l='igrey', no='11', ink='gold', vent='leaf', core='gem', cant=12, skirt=1.15, calf=(((7, 18), (.2, .6, 1), 14, 4.4, 'violet', 'gold'),), fore=(((4.4, 60), (.1, .6, 1), 13, 4.4, 'violet', 'gold'),)))
