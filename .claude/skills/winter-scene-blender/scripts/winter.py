"""Зимняя сцена в Blender 5: заснеженный рельеф, снегопад с размытием, метель-дымка, материалы под снегом.
Нужны bpy и numpy."""
import bpy, math, random
import numpy as np
from mathutils import Vector, noise


def _link(name, me):
    o = bpy.data.objects.new(name, me); bpy.context.collection.objects.link(o); return o


def mat(name):
    m = bpy.data.materials.new(name); m.use_nodes = True
    t = m.node_tree
    return m, t, t.nodes['Principled BSDF'], (lambda k: t.nodes.new('ShaderNode' + k))


def snow_material(name='снег', dirt=0.0):
    """Снег: не чисто белый, с синевой в тенях за счёт рассеяния внутри, мелким зерном и редким блеском."""
    m, t, b, n = mat(name)
    b.inputs['Base Color'].default_value = (.76, .80, .86, 1)
    b.inputs['Roughness'].default_value = .62
    b.inputs['Subsurface Weight'].default_value = .35
    b.inputs['Subsurface Radius'].default_value = (.03, .05, .09)
    b.inputs['Subsurface Scale'].default_value = .5
    g = n('TexCoord')
    a, c, u, v = n('TexNoise'), n('TexNoise'), n('Bump'), n('Bump')
    a.inputs['Scale'].default_value, a.inputs['Detail'].default_value = 7, 10
    c.inputs['Scale'].default_value, c.inputs['Detail'].default_value = 190, 3
    u.inputs['Strength'].default_value, u.inputs['Distance'].default_value = .5, .06
    v.inputs['Strength'].default_value, v.inputs['Distance'].default_value = .35, .004
    for q in (a, c): t.links.new(g.outputs['Object'], q.inputs['Vector'])
    t.links.new(a.outputs[0], u.inputs['Height']); t.links.new(c.outputs[0], v.inputs['Height'])
    t.links.new(u.outputs[0], v.inputs['Normal']); t.links.new(v.outputs[0], b.inputs['Normal'])
    if dirt:
        r, x = n('ValToRGB'), n('Mix'); x.data_type = 'RGBA'
        r.color_ramp.elements[0].position, r.color_ramp.elements[1].position = .62 - dirt * .2, .72
        t.links.new(a.outputs[0], r.inputs[0]); t.links.new(r.outputs[0], x.inputs['Factor'])
        x.inputs[6].default_value = (.76, .80, .86, 1); x.inputs[7].default_value = (.20, .20, .21, 1)
        t.links.new(x.outputs[2], b.inputs['Base Color'])
    return m


def snowed(color, name, rough=.6, metal=0.0, scale=6.0, amount=.55, bump=.5, brick=None):
    """Любой материал, присыпанный снегом сверху: снег ложится по нормали, край рваный от шума."""
    m, t, b, n = mat(name)
    g, a, u = n('TexCoord'), n('TexNoise'), n('Bump')
    a.inputs['Scale'].default_value, a.inputs['Detail'].default_value = scale, 9
    r = n('ValToRGB'); e = r.color_ramp.elements
    e[0].position, e[1].position = .3, .72
    e[0].color, e[1].color = (*[c * .45 for c in color], 1), (*[min(1, c * 1.45) for c in color], 1)
    src = r.outputs[0]; h = a.outputs[0]
    if brick:
        k = n('TexBrick'); k.inputs['Scale'].default_value = brick; k.inputs['Mortar Size'].default_value = .018
        k.inputs['Color1'].default_value = (.75, .75, .75, 1); k.inputs['Color2'].default_value = (1, 1, 1, 1); k.inputs['Mortar'].default_value = (.32, .32, .32, 1)
        x = n('Mix'); x.data_type = 'RGBA'; x.blend_type = 'MULTIPLY'; x.inputs['Factor'].default_value = 1
        t.links.new(g.outputs['UV'], k.inputs['Vector']); t.links.new(src, x.inputs[6]); t.links.new(k.outputs['Color'], x.inputs[7]); src = x.outputs[2]
        w = n('Math'); w.operation = 'MULTIPLY_ADD'; w.inputs[1].default_value = .35; t.links.new(a.outputs[0], w.inputs[0]); t.links.new(k.outputs['Color'], w.inputs[2]); h = w.outputs[0]
    u.inputs['Strength'].default_value, u.inputs['Distance'].default_value = bump, .03
    t.links.new(g.outputs['Object'], a.inputs['Vector']); t.links.new(a.outputs[0], r.inputs[0]); t.links.new(h, u.inputs['Height']); t.links.new(u.outputs[0], b.inputs['Normal'])
    q, s = n('NewGeometry'), n('SeparateXYZ'); t.links.new(u.outputs[0], s.inputs[0])
    z = n('Math'); z.operation = 'MULTIPLY_ADD'; z.inputs[1].default_value = .55; t.links.new(a.outputs[0], z.inputs[0]); t.links.new(s.outputs['Z'], z.inputs[2])
    f = n('MapRange'); f.inputs['From Min'].default_value = 1.18 - amount * .55; f.inputs['From Max'].default_value = 1.30 - amount * .55
    t.links.new(z.outputs[0], f.inputs['Value'])
    x = n('Mix'); x.data_type = 'RGBA'; t.links.new(f.outputs[0], x.inputs['Factor']); t.links.new(src, x.inputs[6]); x.inputs[7].default_value = (.76, .80, .86, 1); t.links.new(x.outputs[2], b.inputs['Base Color'])
    ro = n('MapRange'); ro.inputs['To Min'].default_value = rough; ro.inputs['To Max'].default_value = .7; t.links.new(f.outputs[0], ro.inputs['Value']); t.links.new(ro.outputs[0], b.inputs['Roughness'])
    me = n('MapRange'); me.inputs['To Min'].default_value = metal; me.inputs['To Max'].default_value = 0; t.links.new(f.outputs[0], me.inputs['Value']); t.links.new(me.outputs[0], b.inputs['Metallic'])
    return m


def ground(height, x, y, material, name='снег'):
    """Рельеф по функции height(x, y); x, y - массивы координат сетки (сгущай их у камеры)."""
    v = [(a, b, height(a, b)) for b in y for a in x]; w = len(x)
    f = [(j * w + i, j * w + i + 1, (j + 1) * w + i + 1, (j + 1) * w + i) for j in range(len(y) - 1) for i in range(w - 1)]
    me = bpy.data.meshes.new(name); me.from_pydata(v, [], f)
    me.polygons.foreach_set('use_smooth', [True] * len(f)); me.materials.append(material)
    return _link(name, me)


def snowfall(box, count, wind=(1.2, -3.0, -1.4), size=(.004, .012), seed=1, fps=24):
    """Снегопад: точечное облако со скоростью, поэтому хлопья размываются в штрихи.
    Повторяется без шва: снежинка, выйдя из коробки, входит с другой стороны. box = ((x0,y0,z0),(x1,y1,z1))."""
    r = np.random.default_rng(seed); lo, hi = np.array(box[0]), np.array(box[1]); d = hi - lo
    p0 = r.random((count, 3)); k = r.uniform(.7, 1.3, (count, 1)); ph = r.uniform(0, 6.28, (count, 3))
    me = bpy.data.pointclouds.new('снегопад'); me.resize(count)
    s = size[0] + (size[1] - size[0]) * r.random(count) ** 3
    me.attributes['radius'].data.foreach_set('value', s.astype('f4')) if 'radius' in me.attributes else me.attributes.new('radius', 'FLOAT', 'POINT').data.foreach_set('value', s.astype('f4'))
    vel = me.attributes.new('velocity', 'FLOAT_VECTOR', 'POINT')
    o = _link('снегопад', me); w = np.array(wind)
    m, t, b, n = mat('хлопья'); b.inputs['Base Color'].default_value = (.85, .88, .92, 1); b.inputs['Roughness'].default_value = .8
    b.inputs['Emission Color'].default_value = (.8, .86, .95, 1); b.inputs['Emission Strength'].default_value = .12
    me.materials.append(m)
    def at(frame):
        T = frame / fps
        sway = np.sin(T * 2.1 + ph) * [.12, .12, .03]
        p = lo + ((p0 * d + w * k * T + sway) % d)
        me.points.foreach_set('co', p.reshape(-1).astype('f4'))
        vel.data.foreach_set('vector', ((w * k + np.cos(T * 2.1 + ph) * [.25, .25, .06])).reshape(-1).astype('f4'))   # в метрах за секунду
        me.update_tag()
    at(1)
    return o, at


def haze(box, density=.03, color=(.80, .86, .93)):
    """Метель вдали: объёмная дымка. Дальние предметы тают в цвет неба."""
    import bmesh
    bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1); me = bpy.data.meshes.new('дымка'); bm.to_mesh(me)
    o = _link('дымка', me); lo, hi = Vector(box[0]), Vector(box[1]); o.location = (lo + hi) / 2; o.scale = hi - lo
    m = bpy.data.materials.new('дымка'); m.use_nodes = True; t = m.node_tree; t.nodes.clear()
    a, s = t.nodes.new('ShaderNodeOutputMaterial'), t.nodes.new('ShaderNodeVolumeScatter')
    s.inputs['Density'].default_value, s.inputs['Color'].default_value, s.inputs['Anisotropy'].default_value = density, (*color, 1), .3
    t.links.new(s.outputs[0], a.inputs['Volume']); me.materials.append(m)
    return o


def camera_shake(cam, frames, pos=.012, rot=.006, seed=3, fps=24):
    """Живая камера в руке у окна: плавный шум, а не дрожь каждого кадра."""
    base, br = cam.location.copy(), cam.rotation_euler.copy()
    for f in range(1, frames + 1):
        t = f / fps * 1.6
        q = [noise.fractal(Vector((t, i * 9.1, seed)), 1, 2, 3) for i in range(6)]
        cam.location = base + Vector(q[:3]) * pos
        cam.rotation_euler = (br.x + q[3] * rot, br.y + q[4] * rot, br.z + q[5] * rot)
        cam.keyframe_insert('location', frame=f); cam.keyframe_insert('rotation_euler', frame=f)
