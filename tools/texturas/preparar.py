# Texturas fotográficas para las estaciones nuevas (Poly Haven, CC0). Las de suelo, hormigón, madera y metal que usa
# kit.mat son otras (ambientCG, en assets/texturas/<tipo>/, ver src/common/textures.js).
#
#   python tools/texturas/preparar.py <carpeta de descargas> [assets/texturas/fotos]
#
# Descarga de Poly Haven, a 1k, el color, el relieve (normal en convención OpenGL) y el mapa combinado de oclusión,
# rugosidad y metal (ARM) de cada textura de LISTA, los reduce a 512 px y los guarda en WebP como <nombre>_diff.webp,
# <nombre>_nor.webp y <nombre>_arm.webp. Escribe además indice.json con el tamaño real de cada textura en metros
# (para repetirla a escala) y su color medio (el material lo usa mientras la imagen carga). guia4/texturas.js las lee.
import io
import json
import sys
import urllib.request
from pathlib import Path

from PIL import Image, ImageStat

LISTA = ['pine_bark', 'corrugated_iron_02', 'container_side', 'plywood', 'brushed_concrete', 'raw_plank_wall']
LADO = 512
API = 'https://api.polyhaven.com'
MAPAS = {'diff': 'Diffuse', 'nor': 'nor_gl', 'arm': 'arm'}


def leer(url):
    pedido = urllib.request.Request(url, headers={'User-Agent': 'derivr-texturas/1.0'})
    with urllib.request.urlopen(pedido, timeout=120) as r:
        return r.read()


def main():
    if len(sys.argv) < 2:
        sys.exit('Falta la carpeta de descargas')
    carpeta, salida = Path(sys.argv[1]), Path(sys.argv[2] if len(sys.argv) > 2 else 'assets/texturas/fotos')
    carpeta.mkdir(parents=True, exist_ok=True)
    salida.mkdir(parents=True, exist_ok=True)
    sys.stdout.reconfigure(encoding='utf-8')
    indice = salida / 'indice.json'
    datos = json.loads(indice.read_text(encoding='utf-8')) if indice.exists() else {}
    for nombre in LISTA:
        archivos = json.loads(leer(f'{API}/files/{nombre}'))
        info = json.loads(leer(f'{API}/info/{nombre}'))
        ancho, alto = (v / 1000 for v in info.get('dimensions', [1000, 1000]))
        for corto, clave in MAPAS.items():
            origen = carpeta / f'{nombre}_{corto}_1k.jpg'
            if not origen.exists():
                origen.write_bytes(leer(archivos[clave]['1k']['jpg']['url']))
            img = Image.open(io.BytesIO(origen.read_bytes())).convert('RGB').resize((LADO, LADO), Image.LANCZOS)
            img.save(salida / f'{nombre}_{corto}.webp', 'WEBP', quality=84 if corto == 'diff' else 78, method=6)
            if corto == 'diff':
                media = [round(c) for c in ImageStat.Stat(img).mean]
        datos[nombre] = {'metros': [round(ancho, 3), round(alto, 3)], 'media': '#%02x%02x%02x' % tuple(media),
                         'autores': list(info.get('authors', {}).keys())}
        print(f'{nombre}: {ancho:.2f} × {alto:.2f} m, color medio {datos[nombre]["media"]}')
    indice.write_text(json.dumps(datos, ensure_ascii=False, indent=1), encoding='utf-8')


if __name__ == '__main__':
    main()
