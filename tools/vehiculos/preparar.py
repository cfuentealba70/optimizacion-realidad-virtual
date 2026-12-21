"""Prepara los vehículos realistas de DeriVR a partir de modelos con licencia CC BY 4.0.

Uso:  python tools/vehiculos/preparar.py <carpeta con los GLB originales> [assets/vehiculos]

Originales (se descargan aparte, ver assets/vehiculos/LICENCIA.txt):
  autos_pack.glb    «Generic passenger car pack», Comrade1280
  cargador_jcb.glb  «JCB 409 Wheel Loader», jstratandersen

De cada original se conserva solo lo que se usa, se llevan las texturas a WebP y se deja el modelo en el marco
de la escena: x hacia adelante, y hacia arriba, z a la derecha, origen en el suelo y al centro de los ejes.
Los autos se repintan y al cargador se le borran los logotipos del fabricante.
"""
import io
import json
import struct
import sys
from pathlib import Path

import numpy as np
from PIL import Image

COMP = {5120: 1, 5121: 1, 5122: 2, 5123: 2, 5125: 4, 5126: 4}
NUM = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4, 'MAT2': 4, 'MAT3': 9, 'MAT4': 16}


def leer(ruta):
    b = Path(ruta).read_bytes()
    assert b[:4] == b'glTF', ruta
    n = struct.unpack('<I', b[12:16])[0]
    return json.loads(b[20:20 + n]), b[20 + n + 8:]


def matriz(nodo):
    if 'matrix' in nodo:
        return np.array(nodo['matrix'], dtype=float).reshape(4, 4).T
    m = np.eye(4)
    if 'rotation' in nodo:
        x, y, z, w = nodo['rotation']
        m[:3, :3] = [[1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w)],
                     [2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w)],
                     [2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)]]
    if 'scale' in nodo:
        m[:3, :3] = m[:3, :3] * np.array(nodo['scale'], dtype=float)
    if 'translation' in nodo:
        m[:3, 3] = nodo['translation']
    return m


def mundos(j):
    """Matriz de mundo de cada nodo."""
    w = {}

    def bajar(i, base):
        w[i] = base @ matriz(j['nodes'][i])
        for c in j['nodes'][i].get('children', []):
            bajar(c, w[i])

    for r in j['scenes'][j.get('scene', 0)]['nodes']:
        bajar(r, np.eye(4))
    return w


class Salida:
    """Arma un GLB nuevo copiando solo lo que se le pide del original."""

    def __init__(self, j, binario, asset):
        self.j, self.bin = j, binario
        self.out = {'asset': asset, 'scene': 0, 'scenes': [{'nodes': [0]}], 'nodes': [{'name': 'modelo', 'children': []}],
                    'meshes': [], 'materials': [], 'textures': [], 'images': [], 'samplers': [], 'accessors': [], 'bufferViews': [],
                    'extensionsUsed': ['EXT_texture_webp'], 'extensionsRequired': ['EXT_texture_webp']}
        self.trozos, self.largo = [], 0
        self.acc, self.mat, self.tex, self.mesh = {}, {}, {}, {}

    def _vista(self, datos, destino=None):
        relleno = (-self.largo) % 4
        if relleno:
            self.trozos.append(b'\0' * relleno)
            self.largo += relleno
        v = {'buffer': 0, 'byteOffset': self.largo, 'byteLength': len(datos)}
        if destino:
            v['target'] = destino
        self.trozos.append(datos)
        self.largo += len(datos)
        self.out['bufferViews'].append(v)
        return len(self.out['bufferViews']) - 1

    def accesor(self, i, indices=False):
        if i in self.acc:
            return self.acc[i]
        a = dict(self.j['accessors'][i])
        bv = self.j['bufferViews'][a['bufferView']]
        tam = COMP[a['componentType']] * NUM[a['type']]
        ini = bv.get('byteOffset', 0) + a.get('byteOffset', 0)
        paso = bv.get('byteStride') or tam
        if paso == tam:
            datos = self.bin[ini:ini + tam * a['count']]
        else:
            datos = b''.join(self.bin[ini + k * paso:ini + k * paso + tam] for k in range(a['count']))
        a['bufferView'] = self._vista(datos, 34963 if indices else 34962)
        a.pop('byteOffset', None)
        self.out['accessors'].append(a)
        self.acc[i] = len(self.out['accessors']) - 1
        return self.acc[i]

    def imagen_original(self, fuente):
        bv = self.j['bufferViews'][self.j['images'][fuente]['bufferView']]
        o = bv.get('byteOffset', 0)
        return Image.open(io.BytesIO(self.bin[o:o + bv['byteLength']]))

    def textura(self, ref, proceso=None, lado=1024, calidad=88, clave=''):
        """ref es {index: ...} del original; devuelve la referencia nueva."""
        if ref is None:
            return None
        k = (ref['index'], clave)
        if k not in self.tex:
            t = self.j['textures'][ref['index']]
            im = self.imagen_original(t['source'])
            im = im.convert('RGBA' if im.mode in ('RGBA', 'LA', 'P') and 'A' in im.convert('RGBA').getbands() and proceso != 'sin_alfa' else 'RGB')
            if im.mode == 'RGBA' and np.asarray(im)[..., 3].min() == 255:
                im = im.convert('RGB')
            if callable(proceso):
                im = proceso(im)
            if max(im.size) > lado:
                im = im.resize((lado, lado), Image.LANCZOS)
            buf = io.BytesIO()
            im.save(buf, 'WEBP', quality=calidad, method=6)
            self.out['images'].append({'bufferView': self._vista(buf.getvalue()), 'mimeType': 'image/webp'})
            nueva = {'extensions': {'EXT_texture_webp': {'source': len(self.out['images']) - 1}}}
            if 'sampler' in t:
                s = self.j['samplers'][t['sampler']]
                if s not in self.out['samplers']:
                    self.out['samplers'].append(s)
                nueva['sampler'] = self.out['samplers'].index(s)
            self.out['textures'].append(nueva)
            self.tex[k] = len(self.out['textures']) - 1
        r = dict(ref)
        r['index'] = self.tex[k]
        return r

    def material(self, i, ajustar):
        """ajustar(material original, self) devuelve el material nuevo ya con sus texturas."""
        if i not in self.mat:
            self.out['materials'].append(ajustar(self.j['materials'][i], self))
            self.mat[i] = len(self.out['materials']) - 1
        return self.mat[i]

    def malla(self, i, ajustar):
        if i not in self.mesh:
            m = self.j['meshes'][i]
            prims = []
            for p in m['primitives']:
                at = {k: self.accesor(v) for k, v in p['attributes'].items() if k in ('POSITION', 'NORMAL', 'TEXCOORD_0')}
                q = {'attributes': at, 'mode': p.get('mode', 4), 'material': self.material(p['material'], ajustar)}
                if 'indices' in p:
                    q['indices'] = self.accesor(p['indices'], True)
                prims.append(q)
            self.out['meshes'].append({'primitives': prims})
            self.mesh[i] = len(self.out['meshes']) - 1
        return self.mesh[i]

    def nodo(self, nombre, m4, malla=None, extras=None):
        n = {'name': nombre, 'matrix': [float(x) for x in np.asarray(m4).T.reshape(16)]}
        if malla is not None:
            n['mesh'] = malla
        if extras:
            n['extras'] = extras
        self.out['nodes'].append(n)
        self.out['nodes'][0]['children'].append(len(self.out['nodes']) - 1)
        return n

    def guardar(self, ruta, extras=None):
        if extras:
            self.out['nodes'][0]['extras'] = extras
        if not self.out['samplers']:
            del self.out['samplers']
        relleno = (-self.largo) % 4
        binario = b''.join(self.trozos) + b'\0' * relleno
        self.out['buffers'] = [{'byteLength': len(binario)}]
        texto = json.dumps(self.out, separators=(',', ':'), ensure_ascii=False).encode('utf-8')
        texto += b' ' * ((-len(texto)) % 4)
        total = 12 + 8 + len(texto) + 8 + len(binario)
        Path(ruta).write_bytes(b'glTF' + struct.pack('<II', 2, total) + struct.pack('<I', len(texto)) + b'JSON' + texto
                               + struct.pack('<I', len(binario)) + b'BIN\0' + binario)
        tri = sum(self.out['accessors'][p['indices']]['count'] // 3 for m in self.out['meshes'] for p in m['primitives'] if 'indices' in p)
        print(f'{Path(ruta).name}: {total / 1e6:.2f} MB, {tri} triángulos, {len(self.out["images"])} texturas')


def caja_de(j, malla, m4):
    """Caja de una malla llevada por m4, a partir del mínimo y el máximo de sus posiciones."""
    pts = []
    for p in j['meshes'][malla]['primitives']:
        a = j['accessors'][p['attributes']['POSITION']]
        lo, hi = a['min'], a['max']
        for x in (lo[0], hi[0]):
            for y in (lo[1], hi[1]):
                for z in (lo[2], hi[2]):
                    pts.append((m4 @ np.array([x, y, z, 1.0]))[:3])
    pts = np.array(pts)
    return pts.min(0), pts.max(0)


def repintar(tono, sat=1.0, luz=1.0):
    """Cambia el tono de la pintura (los píxeles saturados) y deja intactos los negros, grises y cromados."""
    def f(im):
        hsv = np.asarray(im.convert('RGB').convert('HSV')).astype(np.float32)
        h, s, v = hsv[..., 0], hsv[..., 1], hsv[..., 2]
        peso = np.clip((s - 60) / 60, 0, 1) * np.clip((v - 25) / 40, 0, 1)
        h2 = np.where(peso > 0, tono * 255 / 360, h)
        s2 = s * (1 - peso) + np.clip(s * sat, 0, 255) * peso
        v2 = v * (1 - peso) + np.clip(v * luz, 0, 255) * peso
        return Image.fromarray(np.stack([h2, s2, v2], -1).astype(np.uint8), 'HSV').convert('RGB')
    return f


def auto(j, binario, nombre, salida, tono, sat, luz, frente=-1, lado_rueda=512):
    """Extrae un auto del paquete: carrocería, vidrios, luces y sus cuatro ruedas."""
    W = mundos(j)
    nodos = j['nodes']
    cuerpo = next(i for i, n in enumerate(nodos) if n.get('name') == f'{nombre} Body' and 'mesh' not in n)
    Wc = W[cuerpo]
    rot = Wc[:3, :3] / np.linalg.norm(Wc[:3, 0])
    ruedas = []
    for i, n in enumerate(nodos):
        if n.get('name', '').startswith('Wheel_') and 'mesh' not in n and n.get('children'):
            Wr = W[i]
            if np.allclose(Wr[:3, :3] / np.linalg.norm(Wr[:3, 0]), rot, atol=1e-3) and np.linalg.norm(Wr[:3, 3] - Wc[:3, 3]) < 2.6:
                ruedas.append(i)
    assert len(ruedas) == 4, (nombre, len(ruedas))
    centro = np.mean([W[i][:3, 3] for i in ruedas], 0)
    arriba = np.array([0.0, 1.0, 0.0])
    # el eje largo del auto es el eje local y de la carrocería, y en el paquete el frente mira hacia −y
    f = rot @ np.array([0.0, float(frente), 0.0])
    f = f - arriba * (f @ arriba)
    f /= np.linalg.norm(f)
    d = np.cross(f, arriba)
    C = np.eye(4)
    C[:3, 0], C[:3, 1], C[:3, 2], C[:3, 3] = f, arriba, d, [centro[0], 0.0, centro[2]]
    Ci = np.linalg.inv(C)
    s = Salida(j, binario, {'version': '2.0', 'generator': 'DeriVR tools/vehiculos/preparar.py', 'extras': j['asset'].get('extras', {})})

    def ajustar(m, s_):
        p = m.get('pbrMetallicRoughness', {})
        n = {'name': m['name'].split('_')[0].lower().replace('wheek', 'wheel'), 'pbrMetallicRoughness': {}}
        q = n['pbrMetallicRoughness']
        es_cuerpo = n['name'] == 'body'
        lado = 1024 if es_cuerpo else lado_rueda
        for k in ('baseColorFactor', 'metallicFactor', 'roughnessFactor'):
            if k in p:
                q[k] = p[k]
        if 'baseColorTexture' in p:
            q['baseColorTexture'] = s_.textura(p['baseColorTexture'], repintar(tono, sat, luz) if es_cuerpo else None, lado, 90)
        if 'metallicRoughnessTexture' in p:
            q['metallicRoughnessTexture'] = s_.textura(p['metallicRoughnessTexture'], None, min(lado, 512), 86)
        for k in ('alphaMode', 'doubleSided'):
            if k in m:
                n[k] = m[k]
        return n

    lo, hi = np.full(3, 1e9), np.full(3, -1e9)
    for h in nodos[cuerpo].get('children', []):
        if 'mesh' in nodos[h]:
            parte = nodos[h]['name'].split('_')[-2].lower()
            m4 = Ci @ W[h]
            a, b = caja_de(j, nodos[h]['mesh'], m4)
            lo, hi = np.minimum(lo, a), np.maximum(hi, b)
            s.nodo({'body': 'carroceria', 'glass': 'vidrios', 'optics': 'luces'}.get(parte, parte), m4, s.malla(nodos[h]['mesh'], ajustar))
    pos = []
    for i in ruedas:
        h = next(c for c in nodos[i]['children'] if 'mesh' in nodos[c])
        m4 = Ci @ W[h]
        p = m4[:3, 3]
        a, b = caja_de(j, nodos[h]['mesh'], m4)
        pos.append([round(float(v), 4) for v in p] + [round(float((b[1] - a[1]) / 2), 4)])
        s.nodo('rueda_' + ('d' if p[0] > 0 else 't') + ('d' if p[2] > 0 else 'i'), m4, s.malla(nodos[h]['mesh'], ajustar))
    extras = {'caja': [[round(float(v), 4) for v in lo], [round(float(v), 4) for v in hi]], 'ruedas': pos}
    print(nombre, extras)
    s.guardar(salida, extras)


# Logotipos del fabricante en las texturas del cargador: [x0, y0, x1, y1] en píxeles de la textura de 1024.
LOGOS_CARROCERIA = [(334, 428, 374, 480), (364, 520, 402, 570), (458, 535, 508, 554), (42, 746, 92, 772), (292, 728, 348, 774)]
LOGOS_VIDRIO = [(318, 874, 354, 900)]


def borrar(cajas):
    """Tapa cada recuadro con el color mediano de su borde."""
    def f(im):
        a = np.asarray(im).copy()
        for x0, y0, x1, y1 in cajas:
            borde = np.concatenate([a[y0 - 3:y0, x0:x1].reshape(-1, a.shape[2]), a[y1:y1 + 3, x0:x1].reshape(-1, a.shape[2]),
                                    a[y0:y1, x0 - 3:x0].reshape(-1, a.shape[2]), a[y0:y1, x1:x1 + 3].reshape(-1, a.shape[2])])
            a[y0:y1, x0:x1] = np.median(borde, 0).astype(a.dtype)
        return Image.fromarray(a, im.mode)
    return f


def cargador(j, binario, salida, alto=2.9):
    W = mundos(j)
    nodos = j['nodes']
    mallas = [i for i, n in enumerate(nodos) if 'mesh' in n]
    lo, hi = np.full(3, 1e9), np.full(3, -1e9)
    for i in mallas:
        a, b = caja_de(j, nodos[i]['mesh'], W[i])
        lo, hi = np.minimum(lo, a), np.maximum(hi, b)
    k = alto / (hi[1] - lo[1])
    # el balde queda hacia +x; en el modelo original apunta hacia +z
    C = np.array([[0, 0, k, -k * (hi[2] + lo[2]) / 2], [0, k, 0, -k * lo[1]], [-k, 0, 0, k * (hi[0] + lo[0]) / 2], [0, 0, 0, 1.0]])
    s = Salida(j, binario, {'version': '2.0', 'generator': 'DeriVR tools/vehiculos/preparar.py', 'extras': j['asset'].get('extras', {})})

    def ajustar(m, s_):
        nombre = {'lambert2SG': 'carroceria', 'blinn1SG': 'ruedas', 'blinn2SG': 'detalles', 'blinn3SG': 'vidrios'}[m['name']]
        p = m.get('pbrMetallicRoughness', {})
        q = {}
        proc = {'carroceria': borrar(LOGOS_CARROCERIA), 'detalles': borrar(LOGOS_VIDRIO)}.get(nombre)
        q['baseColorTexture'] = s_.textura(p['baseColorTexture'], proc, 1024, 90)
        n = {'name': nombre, 'pbrMetallicRoughness': q, 'doubleSided': nombre == 'vidrios'}
        if nombre == 'vidrios':
            n['alphaMode'] = 'BLEND'
            q['metallicFactor'], q['roughnessFactor'] = 0.0, 0.08
        else:
            q['metallicRoughnessTexture'] = s_.textura(p['metallicRoughnessTexture'], borrar(proc and (LOGOS_CARROCERIA if nombre == 'carroceria' else LOGOS_VIDRIO) or []), 1024, 88, 'orm')
            n['occlusionTexture'] = dict(q['metallicRoughnessTexture'])
            n['normalTexture'] = s_.textura(m['normalTexture'], lambda im: im.convert('RGB'), 1024, 92)
        if nombre == 'detalles':
            n['emissiveTexture'] = s_.textura(m['emissiveTexture'], None, 512, 80)
            n['emissiveFactor'] = [1.0, 1.0, 1.0]
        return n

    for i in mallas:
        s.nodo('cargador', C @ W[i], s.malla(nodos[i]['mesh'], ajustar))
    lo2, hi2 = np.full(3, 1e9), np.full(3, -1e9)
    for i in mallas:
        a, b = caja_de(j, nodos[i]['mesh'], C @ W[i])
        lo2, hi2 = np.minimum(lo2, a), np.maximum(hi2, b)
    extras = {'caja': [[round(float(v), 3) for v in lo2], [round(float(v), 3) for v in hi2]]}
    print('cargador', extras)
    s.guardar(salida, extras)


if __name__ == '__main__':
    origen = Path(sys.argv[1])
    destino = Path(sys.argv[2] if len(sys.argv) > 2 else 'assets/vehiculos')
    destino.mkdir(parents=True, exist_ok=True)
    j, b = leer(origen / 'autos_pack.glb')
    auto(j, b, 'Sedan', destino / 'sedan.glb', tono=357, sat=1.18, luz=0.98)
    auto(j, b, 'Hatchback', destino / 'hatchback.glb', tono=216, sat=0.86, luz=0.62)
    j, b = leer(origen / 'cargador_jcb.glb')
    cargador(j, b, destino / 'cargador.glb')
