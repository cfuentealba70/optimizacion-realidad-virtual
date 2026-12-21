# Exporta la malla cercana de cada árbol (la que se ve a pocos metros) a partir del nivel de detalle intermedio del modelo.
#
#   blender -b <modelo>.blend --disable-autoexec -P exportar.py -- arboles.json <salida> <id>
#
# Los modelos traen cientos de miles de hojas sueltas. Aquí se conserva una fracción al azar de las hojas y de las ramitas
# (cada una es una isla de la malla), las hojas que quedan se agrandan para que la copa no se vea rala y la madera se
# simplifica. Quedan dos versiones por árbol: la plena para el computador y la liviana para las gafas. Se escribe un
# .gltf sin texturas y un .json con las texturas que usa cada material; empacar.py arma el .glb final.
import bpy, json, sys
import numpy as np
from pathlib import Path

arg = sys.argv[sys.argv.index('--') + 1:]
CFG = json.loads(Path(arg[0]).read_text(encoding='utf-8')); SALIDA = Path(arg[1]); ID = arg[2]
SALIDA.mkdir(parents=True, exist_ok=True)
HOJA, RAMA, TRONCO = 0, 1, 2


def clase(nombre):
    n = nombre.lower()
    if 'leaves' in n or 'twigs' in n: return HOJA
    if 'branch' in n: return RAMA
    return TRONCO


def islas(nv, aristas):
    """Etiqueta de componente conexa de cada vértice (el menor índice de su isla)."""
    lab = np.arange(nv, dtype=np.int64); a, b = aristas[:, 0], aristas[:, 1]
    while True:
        m = np.minimum(lab[a], lab[b]); nuevo = lab.copy()
        np.minimum.at(nuevo, a, m); np.minimum.at(nuevo, b, m)
        nuevo = nuevo[nuevo]; nuevo = nuevo[nuevo]
        if np.array_equal(nuevo, lab): return lab
        lab = nuevo


def leer(ob, estira):
    me = ob.data
    nv, nl, nf, ne = len(me.vertices), len(me.loops), len(me.polygons), len(me.edges)
    co = np.empty(nv * 3, dtype=np.float32); me.vertices.foreach_get('co', co); co = co.reshape(nv, 3).astype(np.float64)
    M = np.array(ob.matrix_world, dtype=np.float64); co = co @ M[:3, :3].T + M[:3, 3]
    co[:, 2] *= estira
    lv = np.empty(nl, dtype=np.int32); me.loops.foreach_get('vertex_index', lv)
    ls = np.empty(nf, dtype=np.int32); me.polygons.foreach_get('loop_start', ls)
    lt = np.empty(nf, dtype=np.int32); me.polygons.foreach_get('loop_total', lt)
    mi = np.empty(nf, dtype=np.int32); me.polygons.foreach_get('material_index', mi)
    ev = np.empty(ne * 2, dtype=np.int32); me.edges.foreach_get('vertices', ev); ev = ev.reshape(ne, 2)
    uv = np.empty(nl * 2, dtype=np.float32)
    capa = me.uv_layers.active or (me.uv_layers[0] if len(me.uv_layers) else None)
    if capa is not None:
        try: capa.data.foreach_get('uv', uv)
        except Exception: capa.uv.foreach_get('vector', uv)
    else:
        # algunos modelos traen las coordenadas de textura como un atributo de tres componentes, que Blender no lista
        # entre las capas de UV
        atr = next((x for x in me.attributes if x.domain == 'CORNER' and x.data_type in ('FLOAT2', 'FLOAT_VECTOR') and not x.name.startswith('.')), None)
        if atr is None: uv[:] = 0
        elif atr.data_type == 'FLOAT2': atr.data.foreach_get('vector', uv)
        else:
            uv3 = np.empty(len(me.loops) * 3, np.float32); atr.data.foreach_get('vector', uv3)
            uv[:] = uv3.reshape(-1, 3)[:, :2].ravel()
    return co, lv, ls, lt, mi, ev, uv.reshape(nl, 2), [m.name for m in me.materials]


def archivo(imagen):
    # nombre del archivo de una imagen; las rutas de Blender empiezan con «//», que Path tomaría por un recurso de red
    return imagen.filepath.replace('\\', '/').rsplit('/', 1)[-1]


def malla(nombre, co, lv, ls, lt, mi, uv, materiales, caras):
    """Objeto nuevo con las caras elegidas (caras: máscara)."""
    lazos = np.repeat(caras, lt)
    lv2 = lv[lazos]; usados, lv2 = np.unique(lv2, return_inverse=True)
    lt2 = lt[caras]; ls2 = np.concatenate(([0], np.cumsum(lt2)[:-1])).astype(np.int32) if lt2.size else np.zeros(0, np.int32)
    me = bpy.data.meshes.new(nombre)
    me.vertices.add(len(usados)); me.vertices.foreach_set('co', co[usados].astype(np.float32).ravel())
    me.loops.add(len(lv2)); me.loops.foreach_set('vertex_index', lv2.astype(np.int32))
    me.polygons.add(len(lt2)); me.polygons.foreach_set('loop_start', ls2)
    try: me.polygons.foreach_set('loop_total', lt2.astype(np.int32))
    except Exception: pass
    me.polygons.foreach_set('material_index', mi[caras].astype(np.int32))
    for n in materiales: me.materials.append(bpy.data.materials[n])
    me.update(calc_edges=True)
    capa = me.uv_layers.new(name='UVMap'); datos = uv[lazos].astype(np.float32).ravel()
    try: capa.data.foreach_set('uv', datos)
    except Exception: capa.uv.foreach_set('vector', datos)
    me.polygons.foreach_set('use_smooth', np.ones(len(lt2), dtype=bool))
    me.validate(); me.update()
    ob = bpy.data.objects.new(nombre, me); bpy.context.scene.collection.objects.link(ob)
    return ob


def exportar(mod, liviana):
    c = mod['cerca']; ob = bpy.data.objects[c.get('objetoLiviano', c['objeto']) if liviana else c['objeto']]
    pHoja, pRamita, rMadera = c['liviana'] if liviana else c['plena']
    estira = mod.get('estira', 1.0)
    co, lv, ls, lt, mi, ev, uv, materiales = leer(ob, estira)
    # mismo pie y misma escala que el horneado
    zmin, zmax = co[:, 2].min(), co[:, 2].max(); alto = zmax - zmin
    pie = co[co[:, 2] < zmin + 0.035 * alto]
    co = (co - np.array([pie[:, 0].mean(), pie[:, 1].mean(), zmin])) * (mod['altura'] / alto)
    lab = islas(len(co), ev)
    isla_cara = lab[lv[ls]]
    unicas, inv = np.unique(isla_cara, return_inverse=True)
    tri = np.bincount(inv, weights=lt - 2)
    clases = np.array([clase(n) for n in materiales])
    cls_isla = np.zeros(len(unicas), dtype=np.int64); cls_isla[inv] = clases[mi]
    azar = np.random.default_rng(7).random(len(unicas))
    suelta = (cls_isla == RAMA) & (tri < 3000)
    queda = np.where(cls_isla == HOJA, azar < pHoja, np.where(suelta, azar < pRamita, True))
    # las hojas que quedan crecen en torno a su propio centro
    f = min(c.get('agranda', 2.8), pHoja ** -0.45)      # casi conserva la superficie de hojas: la copa no se ve rala
    if f > 1.01:
        pos = np.searchsorted(unicas, lab); pos[pos >= len(unicas)] = 0
        valido = unicas[pos] == lab
        hoja_v = valido & (cls_isla[pos] == HOJA)
        n = np.bincount(pos[hoja_v], minlength=len(unicas)).astype(np.float64); n[n == 0] = 1
        centro = np.stack([np.bincount(pos[hoja_v], weights=co[hoja_v, k], minlength=len(unicas)) / n for k in range(3)], axis=1)
        co[hoja_v] = centro[pos[hoja_v]] + (co[hoja_v] - centro[pos[hoja_v]]) * f
    cara_queda = queda[inv]; es_hoja = cls_isla[inv] == HOJA; firme = ~suelta[inv] & ~es_hoja
    nombre = mod['objeto'].replace('_LOD0', '').replace('_LOD1', '')
    piezas = []
    for sufijo, mascara, razon in (('hojas', cara_queda & es_hoja, 1), ('ramitas', cara_queda & suelta[inv], 1), ('madera', cara_queda & firme, rMadera)):
        if not mascara.any(): continue
        o = malla(f'{nombre}_{sufijo}', co, lv, ls, lt, mi, uv, materiales, mascara)
        if razon < 0.999:
            antes = sum(len(q.vertices) - 2 for q in o.data.polygons)
            d = o.modifiers.new('simplifica', 'DECIMATE'); d.ratio = razon
            bpy.context.view_layer.objects.active = o
            bpy.ops.object.modifier_apply(modifier='simplifica')
            print('  madera', antes, '->', sum(len(q.vertices) - 2 for q in o.data.polygons), 'islas firmes', int((~suelta & (cls_isla != HOJA) & queda).sum()), 'razon', razon, flush=True)
        piezas.append(o)
    bpy.ops.object.select_all(action='DESELECT')
    for o in piezas: o.select_set(True)
    destino = SALIDA / f"{nombre}{'.ligero' if liviana else ''}.gltf"
    bpy.ops.export_scene.gltf(filepath=str(destino), export_format='GLTF_SEPARATE', use_selection=True, export_yup=True, export_apply=True,
                              export_image_format='NONE', export_materials='EXPORT', export_normals=True, export_texcoords=True,
                              export_animations=False, export_skins=False, export_morph=False, export_cameras=False, export_lights=False)
    total = sum(sum(len(p.vertices) - 2 for p in o.data.polygons) for o in piezas)
    print('MALLA', destino.name, 'triangulos', total, {o.name: len(o.data.polygons) for o in piezas}, flush=True)
    for o in piezas: bpy.data.objects.remove(o, do_unlink=True)
    return nombre


texturas = {}
for m in bpy.data.materials:
    if m.node_tree: texturas[m.name] = sorted({archivo(n.image) for n in m.node_tree.nodes if n.type == 'TEX_IMAGE' and n.image})
    for g in ([n.node_tree for n in m.node_tree.nodes if n.type == 'GROUP' and n.node_tree] if m.node_tree else []):
        texturas[m.name] = sorted(set(texturas[m.name]) | {archivo(n.image) for n in g.nodes if n.type == 'TEX_IMAGE' and n.image})
hechos = []
for mod in CFG['modelos']:
    if mod['id'] != ID: continue
    for liviana in (False, True): nombre = exportar(mod, liviana)
    hechos.append(nombre)
(SALIDA / f'{ID}.texturas.json').write_text(json.dumps({'materiales': texturas, 'clases': {n: ['hoja', 'rama', 'tronco'][clase(n)] for n in texturas}, 'objetos': hechos}, indent=1), encoding='utf-8')
print('EXPORTADO', ID, hechos, flush=True)
