# Objetos escaneados para la obra (Poly Haven, CC0).
#
#   python tools/objetos/preparar.py <carpeta de descargas> [assets/objetos] [gltfpack]
#   OBJETOS=nombre1,nombre2 python tools/objetos/preparar.py …   (solo esos objetos)
#
# Descarga de Poly Haven el modelo glTF a 1k de cada objeto de LISTA (si aún no está en la carpeta de descargas) y lo
# empaqueta en un solo archivo .glb con sus texturas reducidas y en JPEG: color, relieve y el mapa combinado de oclusión,
# rugosidad y metal. Los modelos vienen en metros, con el eje y hacia arriba y el origen en la base.
#
# De cada objeto salen dos archivos (VARIANTES): <objeto>.glb para el computador (texturas de 512 px, hasta unos 6.000
# triángulos) y <objeto>.ligero.glb para las gafas autónomas (256 px, unos 1.500 triángulos), que es el que carga
# guia4/objetos.js cuando la página se abre en ellas.
#
# Cada archivo pasa por gltfpack (meshoptimizer, https://meshoptimizer.org/gltf/), que guarda los vértices con menos bits
# (KHR_mesh_quantization, que three.js lee sin decodificador), une las piezas de un mismo material y simplifica las
# mallas que pasan del tope. El tercer argumento es el ejecutable o el cli.js de gltfpack (por ejemplo, el de
# `npm install gltfpack`); sin él se busca `gltfpack` en la ruta y, si no está, los archivos quedan con la malla completa.
import io
import os
import json
import shutil
import struct
import subprocess
import sys
import urllib.request
from pathlib import Path

from PIL import Image

LISTA = ['wooden_picnic_table', 'Barrel_01', 'barrel_03', 'old_tyre', 'wooden_crate_02', 'plastic_monobloc_chair_01',
         'metal_toolbox', 'metal_tool_chest', 'portable_generator', 'hand_truck', 'metal_jerrycan_green', 'wooden_ladder_02',
         'plastic_crate_02', 'propane_tank', 'cardboard_box_01', 'sledgehammer_01', 'trashbag', 'painted_wooden_bench',
         'cement_bag', 'concrete_road_barrier_02', 'old_military_compressor', 'industrial_storage_cart',
         'portable_welding_cart', 'lifebuoy', 'Drill_01', 'utility_box_01', 'utility_box_02', 'tool_cart',
         'rusted_spade_01', 'picke_dirty_01', 'life_jacket', 'metal_trash_can',
         'hanging_industrial_lamp', 'dead_tree_trunk', 'dead_tree_trunk_02', 'tree_stump_01', 'handsaw_wood', 'wooden_axe',
         'garden_hose_wall_mounted_01', 'worn_metal_rack', 'ladder_sectioned_01', 'flood_lights', 'security_light', 'binoculars']
VARIANTES = (('', 512, 6000), ('.ligero', 256, 1500))   # sufijo, lado de las texturas y tope de triángulos
# Objetos de tubos y piezas finas, que con el tope liviano se deforman: llevan uno propio
TOPES_LIVIANOS = {'portable_generator': 3600, 'hand_truck': 2400}
# Objetos que se apilan por decenas: además de las dos variantes llevan una malla de pocos triángulos, <nombre>_pila
PILAS = {'cement_bag': 300}
API = 'https://api.polyhaven.com/files/'


def bajar(url, destino):
    if destino.exists() and destino.stat().st_size > 0:
        return
    destino.parent.mkdir(parents=True, exist_ok=True)
    with urllib.request.urlopen(urllib.request.Request(url, headers={'User-Agent': 'Mozilla/5.0'}), timeout=120) as r:
        destino.write_bytes(r.read())


def descargar(nombre, carpeta):
    """Deja en carpeta/<nombre>/ el .gltf, su .bin y sus texturas; devuelve la ruta del .gltf."""
    ficha = carpeta / nombre / 'archivos.json'
    bajar(API + nombre, ficha)
    g = json.loads(ficha.read_text(encoding='utf-8'))['gltf']['1k']['gltf']
    gltf = carpeta / nombre / Path(g['url']).name
    bajar(g['url'], gltf)
    for relativa, dato in g.get('include', {}).items():
        if '..' in Path(relativa).parts or Path(relativa).is_absolute():
            raise ValueError(f'Ruta inesperada en {nombre}: {relativa}')
        bajar(dato['url'], carpeta / nombre / relativa)
    return gltf


def empaquetar(gltf, salida, lado):
    doc = json.loads(gltf.read_text(encoding='utf-8'))
    if len(doc.get('buffers', [])) != 1:
        raise ValueError(f'{gltf.name}: se esperaba un solo buffer')
    datos = bytearray((gltf.parent / doc['buffers'][0]['uri']).read_bytes())
    for im in doc.get('images', []):
        foto = Image.open(gltf.parent / im.pop('uri'))
        alfa = foto.mode in ('RGBA', 'LA') and foto.getchannel('A').getextrema()[0] < 250
        foto = foto.convert('RGBA' if alfa else 'RGB')
        if max(foto.size) > lado:
            foto = foto.resize((max(4, round(foto.width * lado / max(foto.size))), max(4, round(foto.height * lado / max(foto.size)))), Image.LANCZOS)
        b = io.BytesIO()
        if alfa:
            foto.save(b, 'PNG', optimize=True)
        else:
            foto.save(b, 'JPEG', quality=84, optimize=True, progressive=True)
        while len(datos) % 4:
            datos.append(0)
        doc['bufferViews'].append({'buffer': 0, 'byteOffset': len(datos), 'byteLength': b.tell()})
        datos += b.getvalue()
        im['bufferView'] = len(doc['bufferViews']) - 1
        im['mimeType'] = 'image/png' if alfa else 'image/jpeg'
    while len(datos) % 4:
        datos.append(0)
    doc['buffers'] = [{'byteLength': len(datos)}]
    doc['asset'] = {'version': '2.0'}
    texto = json.dumps(doc, separators=(',', ':')).encode('utf-8')
    texto += b' ' * (-len(texto) % 4)
    total = 12 + 8 + len(texto) + 8 + len(datos)
    salida.write_bytes(struct.pack('<4sII', b'glTF', 2, total) + struct.pack('<I4s', len(texto), b'JSON') + texto
                       + struct.pack('<I4s', len(datos), b'BIN\0') + bytes(datos))
    caras = sum(doc['accessors'][p['indices']]['count'] // 3 for m in doc['meshes'] for p in m['primitives'] if 'indices' in p)
    return caras


def triangulos(glb):
    datos = glb.read_bytes()
    largo = struct.unpack_from('<I', datos, 12)[0]
    doc = json.loads(datos[20:20 + largo])
    return sum(doc['accessors'][p['indices']]['count'] // 3 for m in doc['meshes'] for p in m['primitives'] if 'indices' in p)


def compactar(glb, caras, gltfpack, tope):
    """Guarda los vértices con menos bits, une las piezas que comparten material (una llamada de dibujo por objeto) y, si
    hace falta, reduce la malla a unos `tope` triángulos, sin tocar las texturas. Si la simplificación cuidadosa se queda
    lejos del tope, repite con la que admite cambiar la forma. Devuelve los triángulos que quedan."""
    orden = ['node', gltfpack] if gltfpack.endswith('.js') else [gltfpack]
    reducido = glb.with_suffix('.tmp.glb')
    intentos = [['-si', f'{tope / caras:.3f}', '-se', '0.03'], ['-si', f'{tope / caras:.3f}', '-se', '0.08', '-sa']] if caras > tope * 1.15 else [[]]
    for simplifica in intentos:
        subprocess.run(orden + ['-i', str(glb), '-o', str(reducido)] + simplifica, check=True, capture_output=True)
        if triangulos(reducido) <= tope * 1.3:
            break
    reducido.replace(glb)
    return triangulos(glb)


def main():
    if len(sys.argv) < 2:
        sys.exit('Falta la carpeta de descargas')
    carpeta, salida = Path(sys.argv[1]), Path(sys.argv[2] if len(sys.argv) > 2 else 'assets/objetos')
    gltfpack = sys.argv[3] if len(sys.argv) > 3 else shutil.which('gltfpack')
    salida.mkdir(parents=True, exist_ok=True)
    sys.stdout.reconfigure(encoding='utf-8')
    # OBJETOS=a,b,c en el entorno prepara solo esos (los demás quedan como están)
    solo = {n.strip() for n in os.environ.get('OBJETOS', '').split(',') if n.strip()}
    for nombre in LISTA:
        if solo and nombre not in solo:
            continue
        gltf = descargar(nombre, carpeta)
        for sufijo, lado, tope in VARIANTES:
            if sufijo:
                tope = TOPES_LIVIANOS.get(nombre, tope)
            destino = salida / f'{nombre.lower()}{sufijo}.glb'
            caras = empaquetar(gltf, destino, lado)
            nota = ''
            if gltfpack:
                antes, caras = caras, compactar(destino, caras, gltfpack, tope)
                nota = f' (de {antes})' if caras < antes else ''
            elif caras > tope * 1.15:
                nota = ' (sin simplificar: falta gltfpack)'
            print(f'{destino.name}: {caras} triángulos{nota}, {destino.stat().st_size // 1024} kB')
        if nombre in PILAS and gltfpack:
            for sufijo, lado, _ in VARIANTES:
                destino = salida / f'{nombre.lower()}_pila{sufijo}.glb'
                caras = compactar(destino, empaquetar(gltf, destino, lado), gltfpack, PILAS[nombre])
                print(f'{destino.name}: {caras} triángulos, {destino.stat().st_size // 1024} kB')


if __name__ == '__main__':
    main()
