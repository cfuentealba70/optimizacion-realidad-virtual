# Hornea las vistas de un árbol de Poly Haven (CC0) para los árboles lejanos de la Guía 4.
#
#   blender -b <modelo>.blend --disable-autoexec -P hornear.py -- arboles.json <salida> <cielo.hdr> <id> [prueba]
#
# Cada variante (modelo + giro) se dibuja con Cycles desde 8 rumbos con cámara ortográfica, bajo el mismo sol y el mismo
# cielo fotografiado de la escena (guia4/world.js y src/common/cielo-foto.js): así la imagen ya trae su luz, sus sombras
# propias y la luz que atraviesa las hojas. La geometría no se mueve: girar el árbol equivale a girar cámara, sol y cielo
# en sentido contrario, y Cycles reutiliza su estructura entre vistas.
# Ejes: three (x, y, z) = Blender (x, z, -y).
import bpy, json, math, sys
import numpy as np
from pathlib import Path
from mathutils import Vector

arg = sys.argv[sys.argv.index('--') + 1:]
CFG = json.loads(Path(arg[0]).read_text(encoding='utf-8'))
SALIDA = Path(arg[1]); HDR = arg[2]; ID = arg[3]; PRUEBA = len(arg) > 4 and arg[4] == 'prueba'
SALIDA.mkdir(parents=True, exist_ok=True)
VISTAS = CFG['vistas']; PAD = 4
esc = bpy.context.scene

# ---------------------------------------------------------------- todo a la vista del render, sin luces ajenas
def abrir(lc):
    lc.exclude = False; lc.collection.hide_render = False
    for h in lc.children: abrir(h)
abrir(bpy.context.view_layer.layer_collection)
for o in list(bpy.data.objects):
    if o.type == 'LIGHT': bpy.data.objects.remove(o, do_unlink=True)
    else: o.hide_render = True

# ---------------------------------------------------------------- motor
esc.render.engine = 'CYCLES'
esc.cycles.device = 'CPU'
esc.cycles.samples = 12 if PRUEBA else CFG['muestras']
esc.cycles.use_adaptive_sampling = True
esc.cycles.use_denoising = True
esc.cycles.max_bounces = 4; esc.cycles.diffuse_bounces = 2; esc.cycles.glossy_bounces = 1; esc.cycles.transmission_bounces = 3
esc.cycles.transparent_max_bounces = 48
esc.cycles.caustics_reflective = False; esc.cycles.caustics_refractive = False
esc.render.film_transparent = True
esc.render.use_persistent_data = True
esc.render.resolution_percentage = 100
esc.render.image_settings.file_format = 'PNG'; esc.render.image_settings.color_mode = 'RGBA'; esc.render.image_settings.color_depth = '8'
esc.view_settings.view_transform = 'Standard'; esc.view_settings.look = 'None'; esc.view_settings.exposure = 0; esc.view_settings.gamma = 1

# ---------------------------------------------------------------- cielo: misma ganancia y mismo recorte del sol que la escena
def cielo_recortado():
    im = bpy.data.images.load(HDR)
    W, H = im.size
    px = np.empty(W * H * 4, dtype=np.float32); im.pixels.foreach_get(px)
    px = px.reshape(H, W, 4)
    rgb = px[:, :, :3] * CFG['cielo']['ganancia']
    m = rgb.max(axis=2, keepdims=True)
    rgb = np.where(m > CFG['cielo']['tope'], rgb * (CFG['cielo']['tope'] / np.maximum(m, 1e-6)), rgb)
    px[:, :, :3] = rgb
    nuevo = bpy.data.images.new('cielo_recortado', W, H, float_buffer=True, is_data=True)
    nuevo.pixels.foreach_set(px.ravel())
    destino = str(SALIDA / '_cielo_recortado.exr')
    nuevo.filepath_raw = destino; nuevo.file_format = 'OPEN_EXR'; nuevo.save()
    bpy.data.images.remove(im); bpy.data.images.remove(nuevo)
    return bpy.data.images.load(destino)

mundo = bpy.data.worlds.new('cielo'); mundo.use_nodes = True; esc.world = mundo
nt = mundo.node_tree; nt.nodes.clear()
n_co = nt.nodes.new('ShaderNodeTexCoord'); n_map = nt.nodes.new('ShaderNodeMapping'); n_env = nt.nodes.new('ShaderNodeTexEnvironment')
n_fondo = nt.nodes.new('ShaderNodeBackground'); n_sal = nt.nodes.new('ShaderNodeOutputWorld')
n_env.image = cielo_recortado(); n_env.image.colorspace_settings.name = 'Linear Rec.709' if 'Linear Rec.709' in [c.name for c in type(n_env.image.colorspace_settings).bl_rna.properties['name'].enum_items] else 'Non-Color'
n_fondo.inputs['Strength'].default_value = CFG['cielo']['intensidad']
nt.links.new(n_co.outputs['Generated'], n_map.inputs['Vector']); nt.links.new(n_map.outputs['Vector'], n_env.inputs['Vector'])
nt.links.new(n_env.outputs['Color'], n_fondo.inputs['Color']); nt.links.new(n_fondo.outputs['Background'], n_sal.inputs['Surface'])

# sol de la escena, en ejes de Blender
el = math.radians(CFG['sol']['elevacion']); az = math.radians(CFG['sol']['azimut'])
SOL = Vector((math.cos(el) * math.sin(az), -math.cos(el) * math.cos(az), math.sin(el)))
# rumbo del sol dentro de la fotografía (u = 0,5 - atan2(y, x) / 2pi en Blender)
RUMBO_FOTO = -(CFG['cielo']['uSol'] - 0.5) * 2 * math.pi

luz = bpy.data.lights.new('sol', 'SUN'); luz.energy = CFG['sol']['intensidad']; luz.color = CFG['sol']['color']; luz.angle = math.radians(1.6)
sol = bpy.data.objects.new('sol', luz); esc.collection.objects.link(sol)
camd = bpy.data.cameras.new('camara'); camd.type = 'ORTHO'; camd.clip_start = 0.1; camd.clip_end = 2000
cam = bpy.data.objects.new('camara', camd); esc.collection.objects.link(cam); esc.camera = cam

# suelo que recibe la sombra del árbol y devuelve su luz a la copa; la cámara no lo ve
bpy.ops.mesh.primitive_plane_add(size=600)
suelo = bpy.context.active_object; suelo.name = 'suelo'; suelo.visible_camera = False; suelo.hide_render = False
ms = bpy.data.materials.new('suelo'); ms.use_nodes = True
ms.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (*CFG['suelo'], 1); ms.node_tree.nodes['Principled BSDF'].inputs['Roughness'].default_value = 1
suelo.data.materials.append(ms)

def girar_z(v, a):
    c, s = math.cos(a), math.sin(a)
    return Vector((v.x * c - v.y * s, v.x * s + v.y * c, v.z))

fichas = []
variantes = [m for m in CFG['modelos'] if m['id'] == ID]
for mod in variantes:
    ob = bpy.data.objects[mod['objeto']]
    for o in bpy.data.objects:
        if o.type == 'MESH' and o is not suelo: o.hide_render = True
    ob.hide_render = False
    estira = mod.get('estira', 1.0)
    ob.scale = (ob.scale[0], ob.scale[1], ob.scale[2] * estira)
    bpy.context.view_layer.update()
    n = len(ob.data.vertices)
    co = np.empty(n * 3, dtype=np.float32); ob.data.vertices.foreach_get('co', co); co = co.reshape(n, 3)
    M = np.array(ob.matrix_world, dtype=np.float64)
    co = co @ M[:3, :3].T + M[:3, 3]
    zmin, zmax = float(co[:, 2].min()), float(co[:, 2].max()); alto = zmax - zmin
    pie = co[co[:, 2] < zmin + 0.035 * alto]
    bx, by = float(pie[:, 0].mean()), float(pie[:, 1].mean())
    rmax = float(np.hypot(co[:, 0] - bx, co[:, 1] - by).max())
    w, h = mod['celda']
    ppm = min((w - 2 * PAD) / (2 * rmax), (h - 2 * PAD) / alto)      # pixeles por metro del modelo
    anchoM, altoM, baseM = w / ppm, h / ppm, -PAD / ppm
    escala = mod['altura'] / alto
    suelo.location = (bx, by, zmin + 0.02 * alto)
    camd.ortho_scale = max(anchoM, altoM)
    esc.render.resolution_x = w; esc.render.resolution_y = h
    centro = Vector((bx, by, zmin + baseM + altoM / 2))
    for g, giro in enumerate(mod['giros']):
        nombre = f"{mod['esp']}_{mod['objeto'].replace('_LOD0', '').replace('_LOD1', '')}_{g}"
        s = girar_z(SOL, -giro)
        sol.rotation_mode = 'QUATERNION'; sol.rotation_quaternion = s.to_track_quat('Z', 'Y')
        n_map.inputs['Rotation'].default_value = (0, 0, -(math.atan2(s.y, s.x) - RUMBO_FOTO))
        for k in range(VISTAS):
            if PRUEBA and (k not in (0, 3) or g > 0): continue
            a = k * 2 * math.pi / VISTAS
            d = girar_z(Vector((math.sin(a), -math.cos(a), 0)), -giro)      # del árbol hacia la cámara
            cam.location = centro + d * (rmax * 2 + 30)
            cam.rotation_mode = 'QUATERNION'; cam.rotation_quaternion = (-d).to_track_quat('-Z', 'Y')
            destino = SALIDA / f'{nombre}_{k}.png'
            if destino.exists(): continue                                # permite retomar un horneado interrumpido
            esc.render.filepath = str(destino)
            bpy.ops.render.render(write_still=True)
            print('VISTA', nombre, k, flush=True)
        # Sombra del árbol sobre el suelo, vista desde arriba: el suelo pasa a ser un receptor de sombras y el árbol
        # deja de verse (pero sigue tapando el sol y el cielo). La imagen queda con los ejes de la escena: derecha = +x,
        # arriba = -z de three.
        sh = Vector((s.x, s.y, 0)).normalized()
        medio = 0.45 * alto                                              # la sombra se alarga alto / tan(elevación)
        lado = 2 * (rmax + medio + 0.05 * alto)
        destino = SALIDA / f'{nombre}_sombra.png'
        if not destino.exists() and not PRUEBA:
            suelo.is_shadow_catcher = True; suelo.visible_camera = True; ob.visible_camera = False
            camd.ortho_scale = lado; esc.render.resolution_x = 256; esc.render.resolution_y = 256
            cam.location = Vector((bx, by, zmax + 30)) - sh * medio
            cam.rotation_mode = 'XYZ'; cam.rotation_euler = (0, 0, -giro)
            esc.render.filepath = str(destino)
            bpy.ops.render.render(write_still=True)
            print('SOMBRA', nombre, flush=True)
            suelo.is_shadow_catcher = False; suelo.visible_camera = False; ob.visible_camera = True
            camd.ortho_scale = max(anchoM, altoM); esc.render.resolution_x = w; esc.render.resolution_y = h
        solH = Vector((SOL.x, SOL.y, 0)).normalized()
        fichas.append({'nombre': nombre, 'esp': mod['esp'], 'modelo': mod['id'], 'objeto': mod['objeto'], 'giro': giro, 'celda': [w, h],
                       'cuadro': [anchoM * escala, altoM * escala, baseM * escala], 'escala': escala, 'estira': estira,
                       'pie': [bx, by, zmin], 'radio': rmax * escala, 'alto': mod['altura'],
                       'sombra': {'lado': lado * escala, 'dx': -solH.x * medio * escala, 'dz': solH.y * medio * escala}})
    ob.scale = (ob.scale[0], ob.scale[1], ob.scale[2] / estira)
if not PRUEBA: (SALIDA / f'{ID}.json').write_text(json.dumps(fichas, indent=1), encoding='utf-8')
print('HORNEADO', ID, len(fichas), flush=True)
