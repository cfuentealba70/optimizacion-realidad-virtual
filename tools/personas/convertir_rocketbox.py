"""Convierte un avatar de Microsoft Rocketbox (FBX + TGA) en un GLB liviano para la web.

Se ejecuta dentro de Blender, sin ventana:
  blender -b --factory-startup --python tools/personas/convertir_rocketbox.py -- <carpeta_avatar> <salida.glb> [opciones]

Opciones (clave=valor): cuerpo=1024 cabeza=1024 normal=512 rugosidad=512 casco=512 calidad=86 suavizar=0

El resultado queda en metros, con los pies en el origen, la cara hacia +Z (en glTF) y un material por pieza
(cuerpo, cabeza, casco, herramientas y, si existe, la pieza con transparencia del pelo y las pestañas).
"""
import sys
from pathlib import Path

import bpy
import numpy as np

args = sys.argv[sys.argv.index('--') + 1:]
carpeta, salida = Path(args[0]), Path(args[1])
opc = {'cuerpo': 1024, 'cabeza': 1024, 'normal': 512, 'rugosidad': 512, 'casco': 512, 'calidad': 86, 'suavizar': 0}
for a in args[2:]:
    k, v = a.split('=')
    opc[k] = int(v)
nombre = carpeta.name
texturas = carpeta / 'Textures'
tmp = carpeta / '_tmp'
tmp.mkdir(exist_ok=True)

bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.wm.fbx_import(filepath=str(carpeta / 'Export' / f'{nombre}.fbx'))

arm = next(o for o in bpy.data.objects if o.type == 'ARMATURE')
mallas = [o for o in bpy.data.objects if o.type == 'MESH']
for o in list(bpy.data.objects):
    if o.type not in ('ARMATURE', 'MESH'):
        bpy.data.objects.remove(o)

# ---------------------------------------------------------------- transformaciones aplicadas (metros, sin giros)
from mathutils import Matrix  # noqa: E402

# el FBX trae una animación sobre el objeto del esqueleto: sin quitarla, la exportación restituye la escala en centímetros
for o in bpy.data.objects:
    o.animation_data_clear()
for a in list(bpy.data.actions):
    bpy.data.actions.remove(a)
bpy.context.view_layer.update()
mundo_arm = arm.matrix_world.copy()
mundos = [m.matrix_world.copy() for m in mallas]
for m, mw in zip(mallas, mundos):
    m.parent = None
    m.data.transform(mw)
    m.matrix_world = Matrix.Identity(4)
arm.data.transform(mundo_arm)
arm.matrix_world = Matrix.Identity(4)
for m in mallas:
    m.parent = arm
    m.matrix_parent_inverse.identity()
    for mod in m.modifiers:
        if mod.type == 'ARMATURE':
            mod.object = arm
bpy.context.view_layer.update()

# ---------------------------------------------------------------- texturas
def cargar(archivo):
    return bpy.data.images.load(str(archivo), check_existing=False)


def leer(archivo, lado):
    """Lee la imagen reducida a lo más `lado` píxeles: devuelve (ancho, alto, píxeles RGBA en una matriz n×4)."""
    img = cargar(archivo)
    w, h = img.size
    k = min(1.0, lado / max(w, h))
    if k < 1:
        img.scale(max(4, round(w * k)), max(4, round(h * k)))
    w, h = img.size
    px = np.empty(w * h * 4, dtype=np.float32)
    img.pixels.foreach_get(px)
    bpy.data.images.remove(img)
    return w, h, px.reshape(w * h, 4)


def escribir(w, h, px, destino, espacio):
    img = bpy.data.images.new(destino.stem, w, h, alpha=True)
    img.colorspace_settings.name = espacio
    img.pixels.foreach_set(px.ravel())
    img.filepath_raw = str(destino)
    img.file_format = 'PNG'
    img.save()
    bpy.data.images.remove(img)
    final = cargar(destino)
    final.colorspace_settings.name = espacio
    return final


def preparar(archivo, lado, destino, espacio='sRGB', quitar_alfa=True):
    w, h, px = leer(archivo, lado)
    if quitar_alfa:
        px[:, 3] = 1.0
    return escribir(w, h, px, destino, espacio)


def rugosidad_de(archivo, lado, destino, base):
    """El mapa especular de Rocketbox pasa a rugosidad (canal verde) con metal en cero (canal azul)."""
    w, h, px = leer(archivo, lado)
    brillo = px[:, :3].max(axis=1)
    px[:, 1] = np.clip(base - 0.85 * brillo, 0.12, 1.0)
    px[:, 0] = 1.0
    px[:, 2] = 0.0
    px[:, 3] = 1.0
    return escribir(w, h, px, destino, 'Non-Color')


def tiene_alfa(archivo):
    _, _, px = leer(archivo, 256)
    return bool((px[:, 3] < 0.98).mean() > 0.002)


PIEZAS = {'body': ('cuerpo', 0.95), 'head': ('cabeza', 0.78), 'helmet': ('casco', 0.6), 'tools': ('casco', 0.8), 'opacity': ('cabeza', 0.85)}
resumen = []
for mat in list(bpy.data.materials):
    pieza = mat.name.split('_')[-1].lower()
    if pieza not in PIEZAS:
        pieza = next((p for p in PIEZAS if p in mat.name.lower()), 'body')
    clave, rug_base = PIEZAS[pieza]
    prefijo = mat.name
    color = texturas / f'{prefijo}_color.tga'
    normal = texturas / f'{prefijo}_normal.tga'
    espec = texturas / f'{prefijo}_specular.tga'
    if not color.exists():
        print('SIN TEXTURA', mat.name)
        continue
    con_alfa = pieza == 'opacity' or tiene_alfa(color) and pieza in ('head', 'opacity')
    mat.use_nodes = True
    nt = mat.node_tree
    nt.nodes.clear()
    salida_n = nt.nodes.new('ShaderNodeOutputMaterial')
    bsdf = nt.nodes.new('ShaderNodeBsdfPrincipled')
    nt.links.new(bsdf.outputs['BSDF'], salida_n.inputs['Surface'])
    lado = opc[clave]
    t = nt.nodes.new('ShaderNodeTexImage')
    t.image = preparar(color, lado, tmp / f'{prefijo}_color.png', 'sRGB', quitar_alfa=not con_alfa)
    nt.links.new(t.outputs['Color'], bsdf.inputs['Base Color'])
    if con_alfa:
        nt.links.new(t.outputs['Alpha'], bsdf.inputs['Alpha'])
        mat.blend_method = 'CLIP' if hasattr(mat, 'blend_method') else mat.blend_method
        try:
            mat.alpha_threshold = 0.5
        except Exception:
            pass
    else:
        try:
            mat.blend_method = 'OPAQUE'
        except Exception:
            pass
    if normal.exists():
        tn = nt.nodes.new('ShaderNodeTexImage')
        tn.image = preparar(normal, min(lado, opc['normal']), tmp / f'{prefijo}_normal.png', 'Non-Color')
        nm = nt.nodes.new('ShaderNodeNormalMap')
        nt.links.new(tn.outputs['Color'], nm.inputs['Color'])
        nt.links.new(nm.outputs['Normal'], bsdf.inputs['Normal'])
    if espec.exists():
        tr = nt.nodes.new('ShaderNodeTexImage')
        tr.image = rugosidad_de(espec, min(lado, opc['rugosidad']), tmp / f'{prefijo}_rug.png', rug_base)
        sep = nt.nodes.new('ShaderNodeSeparateColor')
        nt.links.new(tr.outputs['Color'], sep.inputs['Color'])
        nt.links.new(sep.outputs['Green'], bsdf.inputs['Roughness'])
        nt.links.new(sep.outputs['Blue'], bsdf.inputs['Metallic'])
    else:
        bsdf.inputs['Roughness'].default_value = rug_base
        bsdf.inputs['Metallic'].default_value = 0.0
    mat.use_backface_culling = not con_alfa
    mat.name = pieza if pieza not in bpy.data.materials else mat.name
    resumen.append((mat.name, pieza, lado, con_alfa))

# ---------------------------------------------------------------- malla
for m in mallas:
    m.name = 'persona'
    bpy.context.view_layer.objects.active = m
    for p in m.data.polygons:
        p.use_smooth = True
    if opc['suavizar'] > 0:
        mod = m.modifiers.new('subdiv', 'SUBSURF')
        mod.levels = opc['suavizar']
        mod.render_levels = opc['suavizar']
        mod.uv_smooth = 'PRESERVE_BOUNDARIES'
        mod.boundary_smooth = 'PRESERVE_CORNERS'
        # el suavizado va antes de la armadura para que los pesos se interpolen
        while m.modifiers[0] != mod:
            bpy.ops.object.modifier_move_up(modifier=mod.name)
        bpy.ops.object.modifier_apply(modifier=mod.name)
arm.name = 'esqueleto'

bpy.ops.object.select_all(action='SELECT')
bpy.ops.export_scene.gltf(
    filepath=str(salida), export_format='GLB', use_selection=True,
    export_image_format='WEBP', export_image_quality=opc['calidad'],
    export_animations=False, export_skins=True, export_morph=False,
    export_yup=True, export_apply=False, export_tangents=False, export_materials='EXPORT',
    export_cameras=False, export_lights=False, export_extras=False,
)
print('LISTO', nombre, salida, f'{salida.stat().st_size / 1e6:.2f} MB', resumen,
      'verts', sum(len(m.data.vertices) for m in mallas), 'caras', sum(len(m.data.polygons) for m in mallas))
