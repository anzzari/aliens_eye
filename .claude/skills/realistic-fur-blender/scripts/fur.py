"""Мех для Blender 5: каждый волос - кривая, лежит по карте направления и собран в пряди.
Нужны bpy и numpy. Работает и внутри Blender, и без окна (blender -b --python, либо pip-пакет bpy)."""
import bpy, numpy as np
from mathutils.kdtree import KDTree


def _n(v):
    return v / np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-9)


def smooth(ob, levels=2, tension=0.0):
    """Адаптивная гладкость: граней больше там, где они нужны. tension 0..1 подтягивает к исходной форме."""
    m = ob.modifiers.new('гладкость', 'SUBSURF')
    m.levels = m.render_levels = levels
    for p in ob.data.polygons:
        p.use_smooth = True
    return ob


def surface(ob):
    """Готовая поверхность с учётом модификаторов: вершины, треугольники, нормали вершин (в координатах мира)."""
    dg = bpy.context.evaluated_depsgraph_get()
    e = ob.evaluated_get(dg)
    me = e.to_mesh()
    me.calc_loop_triangles()
    V = np.empty(len(me.vertices) * 3); me.vertices.foreach_get('co', V); V = V.reshape(-1, 3)
    N = np.empty(len(me.vertices) * 3); me.vertex_normals.foreach_get('vector', N); N = N.reshape(-1, 3)
    T = np.empty(len(me.loop_triangles) * 3, 'i4'); me.loop_triangles.foreach_get('vertices', T); T = T.reshape(-1, 3)
    M = np.array(ob.matrix_world)
    e.to_mesh_clear()
    return V @ M[:3, :3].T + M[:3, 3], T, _n(N @ np.linalg.inv(M[:3, :3]))


def scatter(V, T, N, count, rng, density=None):
    """Корни волос: равномерно по площади. density(p, n) от 0 до 1 прореживает (0 - голая кожа)."""
    a = np.linalg.norm(np.cross(V[T[:, 1]] - V[T[:, 0]], V[T[:, 2]] - V[T[:, 0]]), axis=1)
    t = rng.choice(len(T), count, p=a / a.sum())
    r1, r2 = np.sqrt(rng.random(count)), rng.random(count)
    w = np.stack([1 - r1, r1 * (1 - r2), r1 * r2], 1)[..., None]
    p, n = (V[T[t]] * w).sum(1), _n((N[T[t]] * w).sum(1))
    if density is not None:
        k = rng.random(count) < density(p, n)
        p, n = p[k], n[k]
    return p, n


def grow(ob, count, length, flow, density=None, points=7, lift=.35, curl=.12, clump=.75, clump_size=45,
         width=.00035, melanin=None, seed=1, name='мех'):
    """length(p, n) - длина волоса в метрах; flow(p, n) - куда он лежит (карта направления);
    lift 0..1 - насколько стоит дыбом у корня; clump 0..1 - сила сбора в пряди, clump_size - волос в пряди;
    melanin(p, n) - пигмент 0..1 на корень. Возвращает объект HAIR CURVES."""
    rng = np.random.default_rng(seed)
    p, n = scatter(*surface(ob), count, rng, density)
    K = len(p)
    d = flow(p, n)
    d = _n(d - n * (d * n).sum(1, keepdims=True))                 # вдоль кожи
    d = _n(d + rng.normal(0, .16, (K, 3)))
    L = length(p, n) * rng.uniform(.62, 1.12, K)
    t = np.linspace(0, 1, points)[None, :, None]
    # у корня волос поднят, дальше ложится по направлению и чуть вниз
    up = lift * (1 - t) + .10
    s = _n(d[:, None] * (1 - up * .5) + n[:, None] * up + np.array([0, 0, -.35]) * t ** 1.5)
    side = _n(np.cross(n, d))[:, None]
    ph = rng.uniform(0, 6.283, (K, 1, 1))
    s = s + side * np.sin(t * 7 + ph) * curl
    C = p[:, None] + np.concatenate([np.zeros((K, 1, 3)), np.cumsum((s[:, 1:] + s[:, :-1]) * .5, 1)], 1) * (L[:, None, None] / (points - 1))
    if clump > 0:                                                  # пряди: кончики тянутся к главному волосу
        q = max(1, K // clump_size)
        lead = rng.choice(K, q, replace=False)
        kd = KDTree(q)
        for i, j in enumerate(lead):
            kd.insert(p[j], i)
        kd.balance()
        o = lead[np.fromiter((kd.find(x)[1] for x in p), 'i4', K)]
        k = clump * rng.uniform(.55, 1, K)[:, None, None] * t ** 1.6
        rel = C[o] - p[o][:, None] + p[o][:, None] * 1.0
        C = C * (1 - k) + (rel * (L / L[o])[:, None, None] + p[o][:, None] * (1 - (L / L[o])[:, None, None])) * k
    cu = bpy.data.hair_curves.new(name)
    cu.add_curves([points] * K)
    cu.points.foreach_set('position', C.reshape(-1).astype('f4'))
    r = (width * (1 - .85 * t[..., 0] ** 2) * rng.uniform(.8, 1.2, (K, 1))).reshape(-1)
    cu.attributes.new('radius', 'FLOAT', 'POINT').data.foreach_set('value', r.astype('f4'))
    m = np.full(K, .5) if melanin is None else melanin(p, n)
    cu.attributes.new('pigment', 'FLOAT', 'CURVE').data.foreach_set('value', np.clip(m + rng.normal(0, .05, K), 0, 1).astype('f4'))
    h = bpy.data.objects.new(name, cu)
    bpy.context.collection.objects.link(h)
    return h


def hair_material(name='волос', redness=.45, roughness=.32, tip=-.22, root=.10):
    """Цвет из пигмента внутри волоса (Principled Hair, меланин): у корня темнее, кончик выгорел."""
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    t = m.node_tree
    t.nodes.clear()
    o, b = t.nodes.new('ShaderNodeOutputMaterial'), t.nodes.new('ShaderNodeBsdfHairPrincipled')
    b.parametrization = 'MELANIN'
    b.inputs['Melanin Redness'].default_value = redness
    b.inputs['Roughness'].default_value = roughness
    b.inputs['Random Color'].default_value = .25
    b.inputs['Random Roughness'].default_value = .2
    a, i = t.nodes.new('ShaderNodeAttribute'), t.nodes.new('ShaderNodeHairInfo')
    a.attribute_name = 'pigment'
    r = t.nodes.new('ShaderNodeMapRange')
    r.inputs['To Min'].default_value, r.inputs['To Max'].default_value = root, tip
    s = t.nodes.new('ShaderNodeMath'); s.operation = 'ADD'; s.use_clamp = True
    t.links.new(i.outputs['Intercept'], r.inputs['Value'])
    t.links.new(a.outputs['Fac'], s.inputs[0]); t.links.new(r.outputs['Result'], s.inputs[1])
    t.links.new(s.outputs[0], b.inputs['Melanin'])
    t.links.new(b.outputs[0], o.inputs['Surface'])
    return m


def eye(loc, look, r=.02, iris=(.085, .035, .012)):
    """Глаз из двух тел вращения: яблоко с радужкой и прозрачная роговица с бугорком, которая преломляет свет."""
    from mathutils import Vector
    def lathe(name, prof, mat, seg=48):
        v, f = [], []
        for x, z in prof:
            v += [(x * np.cos(a), x * np.sin(a), z) for a in np.linspace(0, 2 * np.pi, seg, False)]
        for i in range(len(prof) - 1):
            for j in range(seg):
                k = (j + 1) % seg
                f.append((i * seg + j, i * seg + k, (i + 1) * seg + k, (i + 1) * seg + j))
        me = bpy.data.meshes.new(name); me.from_pydata(v, [], f)
        for p in me.polygons: p.use_smooth = True
        ob = bpy.data.objects.new(name, me); bpy.context.collection.objects.link(ob)
        ob.location = loc; ob.rotation_euler = Vector(look).to_track_quat('Z', 'Y').to_euler(); me.materials.append(mat)
        return ob
    a = np.linspace(np.pi, 0, 28)
    ball = [(max(1e-5, np.sin(x) * r), np.cos(x) * r if np.cos(x) < .80 else r * .80 - (np.cos(x) - .80) * r * .25) for x in a]
    horn = [(max(1e-5, np.sin(x) * r * 1.03), np.cos(x) * r * 1.03 + max(0, np.cos(x) - .74) * r * .32) for x in a]
    m = bpy.data.materials.new('яблоко'); m.use_nodes = True; t = m.node_tree; b = t.nodes['Principled BSDF']
    g = t.nodes.new('ShaderNodeTexCoord'); sp = t.nodes.new('ShaderNodeSeparateXYZ'); ln = t.nodes.new('ShaderNodeVectorMath'); ln.operation = 'LENGTH'
    fl = t.nodes.new('ShaderNodeVectorMath'); fl.operation = 'MULTIPLY'; fl.inputs[1].default_value = (1 / r, 1 / r, 0)
    c = t.nodes.new('ShaderNodeValToRGB'); e = c.color_ramp.elements
    e[0].position, e[0].color = .22, (.002, .002, .002, 1); e[1].position, e[1].color = .27, (*iris, 1)
    q = e.new(.54); q.color = (iris[0] * 1.8, iris[1] * 1.7, iris[2] * 1.4, 1); q = e.new(.62); q.color = (.012, .008, .006, 1)
    t.links.new(g.outputs['Object'], fl.inputs[0]); t.links.new(fl.outputs[0], ln.inputs[0]); t.links.new(ln.outputs['Value'], c.inputs[0]); t.links.new(c.outputs[0], b.inputs['Base Color'])
    b.inputs['Roughness'].default_value = .7; b.inputs['Specular IOR Level'].default_value = .08   # блеск даёт роговица, а не яблоко
    h = bpy.data.materials.new('роговица'); h.use_nodes = True; b = h.node_tree.nodes['Principled BSDF']
    b.inputs['Transmission Weight'].default_value = 1; b.inputs['IOR'].default_value = 1.376; b.inputs['Roughness'].default_value = .015
    k = lathe('роговица', horn, h); k.visible_shadow = False                # иначе радужка чёрная: каустик мало
    return lathe('глаз', ball, m), k
