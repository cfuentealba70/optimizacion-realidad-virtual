# Arma los .glb de los árboles cercanos con lo que dejó exportar.py.
#
#   python tools/arboles/empacar.py <carpeta de mallas> <carpeta de modelos descargados> [assets/vegetacion] [gltfpack]
#
# A cada material le pone su fotografía (las hojas, con su recorte) reducida a 512 px (256 en la versión liviana), deja
# todo en un solo archivo y lo pasa por gltfpack, que guarda los vértices con menos bits y une las piezas por material.
import io, json, shutil, struct, subprocess, sys
from pathlib import Path
from PIL import Image

LADO = {'': 512, '.ligero': 256}


def textura(carpeta, archivos, clase, lado):
    """Bytes y tipo de la imagen de color del material (con alfa si es de hojas)."""
    dif = next((a for a in archivos if '_diff' in a), None)
    if dif is None: return None
    foto = Image.open(carpeta / dif).convert('RGB')
    alfa = next((a for a in archivos if '_alpha' in a), None) if clase == 'hoja' else None
    if alfa:
        foto.putalpha(Image.open(carpeta / alfa).convert('L').resize(foto.size, Image.LANCZOS))
    if max(foto.size) > lado: foto = foto.resize((lado, lado), Image.LANCZOS)
    b = io.BytesIO()
    if alfa: foto.save(b, 'PNG', optimize=True)
    else: foto.save(b, 'JPEG', quality=84, optimize=True, progressive=True)
    return b.getvalue(), 'image/png' if alfa else 'image/jpeg'


def empacar(gltf, salida, ficha, texturas, lado):
    doc = json.loads(gltf.read_text(encoding='utf-8'))
    datos = bytearray((gltf.parent / doc['buffers'][0]['uri']).read_bytes())
    doc['images'], doc['textures'] = [], []
    doc['samplers'] = [{'magFilter': 9729, 'minFilter': 9987, 'wrapS': 10497, 'wrapT': 10497}]
    for mat in doc.get('materials', []):
        nombre = mat['name']; clase = ficha['clases'].get(nombre, 'tronco')
        mat.clear()
        mat.update({'name': nombre, 'pbrMetallicRoughness': {'metallicFactor': 0, 'roughnessFactor': 0.78 if clase == 'hoja' else 0.9}})
        if clase == 'hoja': mat.update({'alphaMode': 'MASK', 'alphaCutoff': 0.5, 'doubleSided': True})
        t = textura(texturas, ficha['materiales'].get(nombre, []), clase, lado)
        if t is None: continue
        while len(datos) % 4: datos.append(0)
        doc['bufferViews'].append({'buffer': 0, 'byteOffset': len(datos), 'byteLength': len(t[0])}); datos += t[0]
        doc['images'].append({'bufferView': len(doc['bufferViews']) - 1, 'mimeType': t[1]})
        doc['textures'].append({'sampler': 0, 'source': len(doc['images']) - 1})
        mat['pbrMetallicRoughness']['baseColorTexture'] = {'index': len(doc['textures']) - 1}
    while len(datos) % 4: datos.append(0)
    doc['buffers'] = [{'byteLength': len(datos)}]
    texto = json.dumps(doc, separators=(',', ':')).encode('utf-8'); texto += b' ' * (-len(texto) % 4)
    total = 12 + 8 + len(texto) + 8 + len(datos)
    salida.write_bytes(struct.pack('<4sII', b'glTF', 2, total) + struct.pack('<I4s', len(texto), b'JSON') + texto + struct.pack('<I4s', len(datos), b'BIN\0') + bytes(datos))


def triangulos(glb):
    d = glb.read_bytes(); doc = json.loads(d[20:20 + struct.unpack_from('<I', d, 12)[0]])
    return sum(doc['accessors'][p['indices']]['count'] // 3 for m in doc['meshes'] for p in m['primitives'] if 'indices' in p)


def main():
    mallas, modelos = Path(sys.argv[1]), Path(sys.argv[2])
    destino = Path(sys.argv[3]) if len(sys.argv) > 3 else Path(__file__).resolve().parents[2] / 'assets' / 'vegetacion'
    gltfpack = sys.argv[4] if len(sys.argv) > 4 else shutil.which('gltfpack')
    cfg = json.loads((Path(__file__).parent / 'arboles.json').read_text(encoding='utf-8'))
    pesados = {m['objeto'].replace('_LOD0', '').replace('_LOD1', '') for m in cfg['modelos'] if m.get('pesado')}
    for fichero in sorted(mallas.glob('*.texturas.json')):
        ficha = json.loads(fichero.read_text(encoding='utf-8')); mid = fichero.name.replace('.texturas.json', '')
        for objeto in ficha['objetos']:
            for sufijo, lado in LADO.items():
                salida = destino / f'arbol_{objeto}{sufijo}.glb'
                if sufijo and objeto in pesados:      # sin versión liviana: en las gafas ese árbol solo se ve de lejos
                    salida.unlink(missing_ok=True); continue
                empacar(mallas / f'{objeto}{sufijo}.gltf', salida, ficha, modelos / mid / 'textures', lado)
                if gltfpack:
                    orden = ['node', gltfpack] if gltfpack.endswith('.js') else [gltfpack]
                    tmp = salida.with_suffix('.tmp.glb')
                    subprocess.run(orden + ['-i', str(salida), '-o', str(tmp)], check=True, capture_output=True)
                    tmp.replace(salida)
                print(salida.name, triangulos(salida), 'triangulos', round(salida.stat().st_size / 1024), 'kB')


if __name__ == '__main__':
    main()
