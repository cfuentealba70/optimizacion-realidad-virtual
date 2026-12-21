# Prepara para DeriVR un modelo que viene como un solo archivo GLB (por ejemplo, uno de Sketchfab con licencia CC BY).
#
#   python tools/objetos/preparar_glb.py <original.glb> <nombre> <medida> [giro] [assets/objetos] [gltfpack]
#
# `original.glb` puede ser `pleno.glb,liviano.glb` cuando la versión de las gafas sale de otro archivo (un escaneo
# rehorneado con tools/objetos/rehornear.py a menos triángulos). `medida` fija el tamaño real en metros: `y:1.45` deja el modelo de 1,45 m de alto; `max:1.5`, con su lado mayor de
# 1,5 m (también `x:` y `z:`). `giro` son los grados que se gira en torno a la vertical para que quede mirando hacia +x.
# El resultado queda apoyado en el suelo y centrado, con los materiales en el modelo metal-rugosidad (los escaneos
# antiguos traen el de especular-brillo, que three.js ya no lee), las texturas a 512 px y la malla reducida a unos
# 6.000 triángulos; además sale la versión liviana para las gafas (<nombre>.ligero.glb: 256 px y unos 1.500).
import io
import json
import math
import shutil
import struct
import sys
from pathlib import Path

import numpy as np
from PIL import Image

sys.path.insert(0, str(Path(__file__).parent))
from preparar import VARIANTES, compactar, triangulos  # noqa: E402


def leer(glb):
    datos = glb.read_bytes()
    largo = struct.unpack_from('<I', datos, 12)[0]
    doc = json.loads(datos[20:20 + largo])
    return doc, bytearray(datos[20 + largo + 8:])


def matriz(nodo):
    if 'matrix' in nodo:
        return np.array(nodo['matrix'], dtype=float).reshape(4, 4).T
    m = np.eye(4)
    x, y, z, w = nodo.get('rotation', [0, 0, 0, 1])
    r = np.array([[1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w)],
                  [2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w)],
                  [2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)]])
    m[:3, :3] = r * np.array(nodo.get('scale', [1, 1, 1]))
    m[:3, 3] = nodo.get('translation', [0, 0, 0])
    return m


def caja(doc):
    """Caja envolvente del modelo en el espacio de la escena (con las transformaciones de los nodos)."""
    lo, hi = np.full(3, np.inf), np.full(3, -np.inf)

    def bajar(i, m):
        nonlocal lo, hi
        nodo = doc['nodes'][i]
        m = m @ matriz(nodo)
        if 'mesh' in nodo:
            for p in doc['meshes'][nodo['mesh']]['primitives']:
                a = doc['accessors'][p['attributes']['POSITION']]
                for x in (a['min'][0], a['max'][0]):
                    for y in (a['min'][1], a['max'][1]):
                        for z in (a['min'][2], a['max'][2]):
                            v = (m @ np.array([x, y, z, 1.0]))[:3]
                            lo, hi = np.minimum(lo, v), np.maximum(hi, v)
        for h in nodo.get('children', []):
            bajar(h, m)

    for r in doc['scenes'][doc.get('scene', 0)]['nodes']:
        bajar(r, np.eye(4))
    return lo, hi


def a_metal_rugosidad(doc):
    for m in doc.get('materials', []):
        sg = m.get('extensions', {}).pop('KHR_materials_pbrSpecularGlossiness', None)
        if sg is not None:
            pbr = {'baseColorFactor': sg.get('diffuseFactor', [1, 1, 1, 1]), 'metallicFactor': 0.0,
                   'roughnessFactor': round(1 - 0.6 * sg.get('glossinessFactor', 0.0), 3)}
            if 'diffuseTexture' in sg:
                pbr['baseColorTexture'] = sg['diffuseTexture']
            m['pbrMetallicRoughness'] = pbr
        if not m.get('extensions'):
            m.pop('extensions', None)
    for clave in ('extensionsUsed', 'extensionsRequired'):
        if clave in doc:
            doc[clave] = [e for e in doc[clave] if e != 'KHR_materials_pbrSpecularGlossiness']
            if not doc[clave]:
                del doc[clave]


def escribir(doc, binario, salida, lado):
    """Guarda el GLB con las imágenes reducidas a `lado` píxeles (las demás vistas del buffer se copian tal cual)."""
    doc = json.loads(json.dumps(doc))
    de_imagen = {im['bufferView'] for im in doc.get('images', [])}
    nuevo, vistas = bytearray(), []
    for i, v in enumerate(doc['bufferViews']):
        trozo = bytes(binario[v.get('byteOffset', 0): v.get('byteOffset', 0) + v['byteLength']])
        if i in de_imagen:
            foto = Image.open(io.BytesIO(trozo))
            alfa = foto.mode in ('RGBA', 'LA') and foto.getchannel('A').getextrema()[0] < 250
            foto = foto.convert('RGBA' if alfa else 'RGB')
            if max(foto.size) > lado:
                k = lado / max(foto.size)
                foto = foto.resize((max(4, round(foto.width * k)), max(4, round(foto.height * k))), Image.LANCZOS)
            b = io.BytesIO()
            foto.save(b, 'PNG', optimize=True) if alfa else foto.save(b, 'JPEG', quality=84, optimize=True, progressive=True)
            trozo = b.getvalue()
            for im in doc['images']:
                if im['bufferView'] == i:
                    im['mimeType'] = 'image/png' if alfa else 'image/jpeg'
        while len(nuevo) % 4:
            nuevo.append(0)
        v = dict(v, buffer=0, byteOffset=len(nuevo), byteLength=len(trozo))
        nuevo += trozo
        vistas.append(v)
    while len(nuevo) % 4:
        nuevo.append(0)
    doc['bufferViews'] = vistas
    doc['buffers'] = [{'byteLength': len(nuevo)}]
    texto = json.dumps(doc, separators=(',', ':')).encode('utf-8')
    texto += b' ' * (-len(texto) % 4)
    total = 12 + 8 + len(texto) + 8 + len(nuevo)
    salida.write_bytes(struct.pack('<4sII', b'glTF', 2, total) + struct.pack('<I4s', len(texto), b'JSON') + texto
                       + struct.pack('<I4s', len(nuevo), b'BIN\0') + bytes(nuevo))


def main():
    if len(sys.argv) < 4:
        sys.exit('Uso: preparar_glb.py <original.glb> <nombre> <medida> [giro] [salida] [gltfpack]')
    originales, nombre, medida = [Path(x) for x in sys.argv[1].split(',')], sys.argv[2], sys.argv[3]
    giro = math.radians(float(sys.argv[4])) if len(sys.argv) > 4 else 0.0
    salida = Path(sys.argv[5] if len(sys.argv) > 5 else 'assets/objetos')
    gltfpack = sys.argv[6] if len(sys.argv) > 6 else shutil.which('gltfpack')
    sys.stdout.reconfigure(encoding='utf-8')
    for n, (sufijo, lado, tope) in enumerate(VARIANTES):
        doc, binario = leer(originales[min(n, len(originales) - 1)])
        a_metal_rugosidad(doc)
        doc.pop('animations', None)
        # un nodo raíz nuevo deja el modelo a escala real, girado, centrado y apoyado en el suelo
        lo, hi = caja(doc)
        tam, (eje, valor) = hi - lo, medida.split(':')
        k = float(valor) / (tam.max() if eje == 'max' else tam['xyz'.index(eje)])
        c, s = math.cos(giro), math.sin(giro)
        centro = np.array([(lo[0] + hi[0]) / 2, lo[1], (lo[2] + hi[2]) / 2])
        m = np.array([[c * k, 0, s * k, 0], [0, k, 0, 0], [-s * k, 0, c * k, 0], [0, 0, 0, 1.0]])
        m[:3, 3] = -(m[:3, :3] @ centro)
        escena = doc['scenes'][doc.get('scene', 0)]
        doc['nodes'].append({'name': nombre, 'children': escena['nodes'], 'matrix': [float(v) for v in m.T.reshape(-1)]})
        escena['nodes'] = [len(doc['nodes']) - 1]
        destino = salida / f'{nombre}{sufijo}.glb'
        escribir(doc, binario, destino, lado)
        caras = triangulos(destino)
        if gltfpack:
            caras = compactar(destino, caras, gltfpack, tope)
        print(f'{destino.name}: {caras} triángulos, {destino.stat().st_size // 1024} kB; medía {tam.round(3).tolist()}, queda de {(tam * k).round(2).tolist()} m')


if __name__ == '__main__':
    main()
