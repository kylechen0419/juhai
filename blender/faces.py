"""Ring-side portraits and turnarounds. python faces.py <texdir> <out> <view> <name...>
view: face -> <out>/face_<name>.webp (640x720, RGBA: the robot is cut out, the arena light stays on it)   turn -> <out>/turn_<name>.jpg (front, side, back)"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import hero
from hero import *
from PIL import Image, ImageFilter, ImageChops, ImageEnhance
def light(kind, loc, look, e, col, size=60):
    l = bpy.data.lights.new('k', kind); l.energy = e; l.color = col; l.size = size; o = bpy.data.objects.new('k', l); bpy.context.collection.objects.link(o); o.location = loc; o.rotation_euler = (V3(look) - V3(loc)).to_track_quat('-Z', 'Y').to_euler(); return o
def pose(**k):
    for n, r in k.items(): bpy.data.objects[n].rotation_euler = [math.radians(a) for a in r]
def setup(name, tex, floor):
    [bpy.data.materials.remove(q) for q in list(bpy.data.materials)]; m = hero.build(name); m.build(ao=False); hero.textured(tex)
    for n, s in (('glow', 3.2), ('plasma', 2.2), ('fire', 6), ('ember', 3), ('lamp', 5)):
        if n in bpy.data.materials: next(x for x in bpy.data.materials[n].node_tree.nodes if x.type == 'BSDF_PRINCIPLED').inputs['Emission Strength'].default_value = s
    for n in ('rubber', 'hose'):
        if n in bpy.data.materials: next(x for x in bpy.data.materials[n].node_tree.nodes if x.type == 'BSDF_PRINCIPLED').inputs['Base Color'].default_value = (.03, .032, .035, 1)
    sc = bpy.context.scene; sc.render.engine = 'CYCLES'; sc.cycles.device = 'CPU'; sc.cycles.max_bounces = 4; sc.cycles.use_adaptive_sampling = True; sc.view_settings.view_transform = 'AgX'; sc.view_settings.look = 'AgX - Medium High Contrast'
    try: sc.cycles.use_denoising = True; sc.cycles.denoiser = 'OPENIMAGEDENOISE'
    except Exception as e: print('no denoiser', e); sc.cycles.use_denoising = False
    w = sc.world or bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True; T = w.node_tree; bg = next(n for n in T.nodes if n.type == 'BACKGROUND'); tc = T.nodes.new('ShaderNodeTexCoord'); wv = T.nodes.new('ShaderNodeTexWave'); wv.inputs['Scale'].default_value = 1.6; cr = T.nodes.new('ShaderNodeValToRGB'); cr.color_ramp.elements[0].position = .8 if not floor else .999; cr.color_ramp.elements[0].color = (.012, .015, .022, 1); cr.color_ramp.elements[1].color = (.6, .68, .8, 1); T.links.new(tc.outputs['Generated'], wv.inputs[0]); T.links.new(wv.outputs[1], cr.inputs[0]); T.links.new(cr.outputs[0], bg.inputs[0]); bg.inputs[1].default_value = .8      # rows of roof lights for the metal to mirror
    if floor: bpy.ops.mesh.primitive_plane_add(size=900, location=(0, 0, -3)); bpy.context.object.data.materials.append(material('frame'))
    return sc
def shoot(sc, out, cam, look, res, lens, samples, alpha):
    cd = bpy.data.cameras.new('c'); cd.lens = lens; cd.clip_end = 3000; co = bpy.data.objects.new('c', cd); bpy.context.collection.objects.link(co); co.location = cam; co.rotation_euler = (V3(look) - V3(cam)).to_track_quat('-Z', 'Y').to_euler(); sc.camera = co
    sc.render.resolution_x, sc.render.resolution_y = res; sc.render.resolution_percentage = 100; sc.cycles.samples = samples if K > .5 else 14; sc.render.film_transparent = alpha; sc.render.image_settings.file_format = 'PNG'; sc.render.image_settings.color_mode = 'RGBA' if alpha else 'RGB'; sc.render.filepath = out; bpy.ops.render.render(write_still=True); return Image.open(out)
GUARD = dict(pelvis=(5, 0, 6), torso=(9, 0, -16), head=(-5, 0, 14), thighL=(-24, -8, 0), shinL=(22, 0, 0), footL=(2, 0, 0), thighR=(12, 10, 0), shinR=(16, 0, 0), footR=(-22, 0, 0), uarmL=(-18, -30, 0), farmL=(-104, 0, 24), handL=(-6, 0, 0), uarmR=(-10, 20, 0), farmR=(-52, 0, -10), handR=(-14, 0, 0))
K = float(os.environ.get('K', 1)); CAM = dict(sun=(91, .76, 1), bone=(91, .82, 1), dragon=(92, .76, 1), king=(94, .84, 1), flame=(89, .82, 1), lion=(92, .8, 1), moth=(97, .82, 1), mount=(90, .98, 1), abyss=(89, .8, 1), sakura=(92, .76, 1), phoenix=(94, .82, 0), asura=(95, .88, 0))      # per robot: look height, distance, sideways
if __name__ == '__main__':
    tex, out, view = sys.argv[1:4]
    for n in sys.argv[4:]:
        if view == 'turn':
            sc = setup(n, tex, True); pose(uarmL=(-12, -12, 0), uarmR=(-12, 12, 0), farmL=(-30, 0, 0), farmR=(-30, 0, 0), handR=(12, 0, 0)); light('AREA', (-150, -190, 210), (0, 0, 60), 1.5e6, (1, .93, .84), 120); light('AREA', (190, 60, 150), (0, 0, 70), 1.6e6, (.55, .75, 1), 90); light('AREA', (-60, 220, 170), (0, 0, 70), 1.2e6, (1, .8, .6), 90)
            I = [shoot(sc, f'{out}/_{n}{i}.png', c, (0, 0, 66), (520, 640), 54, 16, False).convert('RGB') for i, c in enumerate(((80, -245, 74), (258, 20, 74), (-110, 240, 100)))]; o = Image.new('RGB', (1560, 640)); [o.paste(q, (i * 520, 0)) for i, q in enumerate(I)]; o.save(f'{out}/turn_{n}.jpg', quality=88)
        else:
            sc = setup(n, tex, False); pose(**GUARD); z, d, x = CAM.get(n, (88, 1, 0)); z += 6; d *= .86; c = V3((x + 38 * d, -128 * d, z - 9))
            light('AREA', (-46, -150, 170), (0, 0, 88), 4.2e5, (1, .95, .9), 50); light('AREA', (120, 46, 128), (0, 0, 88), 1.5e6, (.35, .62, 1), 44); light('AREA', (-120, 40, 116), (0, 0, 86), 1.5e6, (1, .46, .18), 44); light('AREA', (0, 110, 190), (0, 0, 100), 6e5, (1, 1, 1), 50)
            im = shoot(sc, f'{out}/_{n}.png', c, (x, 0, z), (int(1280 * K), int(1440 * K)), 50, 40, True).convert('RGBA').resize((640, 720), Image.LANCZOS); rgb = im.convert('RGB'); A = im.getchannel('A'); hi = rgb.point(lambda p: max(0, p - 185) * 2.4)
            for r in (3, 9): rgb = ImageChops.screen(rgb, hi.filter(ImageFilter.GaussianBlur(r)).point(lambda p: int(p * .42)))
            rgb = ImageEnhance.Contrast(rgb).enhance(1.1).filter(ImageFilter.UnsharpMask(1.2, 60, 2)); rgb.putalpha(A); rgb.save(f'{out}/face_{n}.webp', quality=88, method=6, alpha_quality=90)
        print('SHOT', view, n, flush=True)
