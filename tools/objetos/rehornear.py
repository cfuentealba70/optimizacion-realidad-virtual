"""Reduce un escaneo por fotogrametría y le hornea de nuevo el color sobre la malla liviana.

Los escaneos traen cientos de miles de triángulos y la textura repartida en miles de retazos, así que la malla no se
puede simplificar sin romper la textura. Aquí se suelda y se reduce una copia, se le hace un desplegado nuevo y se
transfiere el color del original (horneado de Cycles, «seleccionado a activo»). Se ejecuta dentro de Blender:

  blender -b --factory-startup --python tools/objetos/rehornear.py -- <entrada.glb> <salida.glb> <triángulos> [lado]

`entrada.glb` debe traer los materiales en metal-rugosidad (tools/objetos/preparar_glb.py los convierte). La salida es un
GLB con una sola malla y una sola textura de `lado` píxeles (1024 por omisión).
"""
import math
import sys
from pathlib import Path

import bpy

args = sys.argv[sys.argv.index('--') + 1:]
entrada, salida, tope = Path(args[0]), Path(args[1]), int(args[2])
lado = int(args[3]) if len(args) > 3 else 1024

bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=str(entrada))
ctx = bpy.context
mallas = [o for o in ctx.scene.objects if o.type == 'MESH']
bpy.ops.object.select_all(action='DESELECT')
for o in mallas:
    o.select_set(True)
ctx.view_layer.objects.active = mallas[0]
bpy.ops.object.parent_clear(type='CLEAR_KEEP_TRANSFORM')
bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
if len(mallas) > 1:
    bpy.ops.object.join()
alto = ctx.view_layer.objects.active
alto.name = 'alto'
tam = max(alto.dimensions)

# copia liviana: sin costuras, reducida y con un desplegado propio
bpy.ops.object.select_all(action='DESELECT')
alto.select_set(True)
ctx.view_layer.objects.active = alto
bpy.ops.object.duplicate()
bajo = ctx.view_layer.objects.active
bajo.name = 'bajo'
while bajo.data.uv_layers:
    bajo.data.uv_layers.remove(bajo.data.uv_layers[0])
bajo.data.materials.clear()
bpy.ops.object.mode_set(mode='EDIT')
bpy.ops.mesh.select_all(action='SELECT')
bpy.ops.mesh.remove_doubles(threshold=tam * 2e-5)
bpy.ops.object.mode_set(mode='OBJECT')
caras = sum(len(p.vertices) - 2 for p in bajo.data.polygons)
mod = bajo.modifiers.new('reducir', 'DECIMATE')
mod.ratio = min(1.0, tope / caras)
bpy.ops.object.modifier_apply(modifier=mod.name)
bpy.ops.object.mode_set(mode='EDIT')
bpy.ops.mesh.select_all(action='SELECT')
bpy.ops.uv.smart_project(angle_limit=math.radians(66), island_margin=0.004)
bpy.ops.object.mode_set(mode='OBJECT')
for p in bajo.data.polygons:
    p.use_smooth = True
print('REHORNEAR', caras, '->', sum(len(p.vertices) - 2 for p in bajo.data.polygons), 'triángulos')

imagen = bpy.data.images.new('color', lado, lado, alpha=False)
mat = bpy.data.materials.new(salida.stem)
mat.use_nodes = True
nodos = mat.node_tree.nodes
bsdf = next((n for n in nodos if n.type == 'BSDF_PRINCIPLED'), None) or nodos.new('ShaderNodeBsdfPrincipled')
salida_mat = next((n for n in nodos if n.type == 'OUTPUT_MATERIAL'), None) or nodos.new('ShaderNodeOutputMaterial')
mat.node_tree.links.new(bsdf.outputs['BSDF'], salida_mat.inputs['Surface'])
tex = nodos.new('ShaderNodeTexImage')
tex.image = imagen
mat.node_tree.links.new(tex.outputs['Color'], bsdf.inputs['Base Color'])
bsdf.inputs['Roughness'].default_value = 0.85
bsdf.inputs['Metallic'].default_value = 0.0
nodos.active = tex
bajo.data.materials.append(mat)

esc = ctx.scene
esc.render.engine = 'CYCLES'
esc.cycles.device = 'CPU'
esc.cycles.samples = 4
h = esc.render.bake
h.use_selected_to_active = True
h.use_pass_direct = False
h.use_pass_indirect = False
h.use_pass_color = True
h.cage_extrusion = tam * 0.012
h.max_ray_distance = tam * 0.04
h.margin = 6
bpy.ops.object.select_all(action='DESELECT')
alto.select_set(True)
bajo.select_set(True)
ctx.view_layer.objects.active = bajo
bpy.ops.object.bake(type='DIFFUSE')
imagen.filepath_raw = str(salida.with_suffix('.png'))
imagen.file_format = 'PNG'
imagen.save()

bpy.ops.object.select_all(action='DESELECT')
bajo.select_set(True)
ctx.view_layer.objects.active = bajo
bpy.ops.export_scene.gltf(filepath=str(salida), export_format='GLB', use_selection=True, export_yup=True, export_apply=True)
print('REHORNEAR listo', salida)
