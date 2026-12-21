# Arma el atlas de árboles lejanos de la Guía 4 con las vistas que dejó hornear.py.
#
#   python tools/arboles/armar.py <carpeta de vistas> [assets/vegetacion]
#
# Escribe arboles.webp (4096 x 2048: una fila de 8 vistas por variante), arboles.ligero.webp (la mitad, para gafas),
# arboles_sombra.webp (la sombra de cada variante sobre el suelo, como nivel de gris) y arboles.json con la región de
# cada variante en el atlas, el tamaño en metros de su cuadrilátero y el de su sombra. `pesado` marca los modelos sin malla
# liviana: en las gafas solo se plantan lejos de donde se para la gente.
import json, sys
from pathlib import Path
from PIL import Image

ORDEN = ['roble', 'alamo', 'pino']
ANCHO = 4096


def main():
    vistas = Path(sys.argv[1])
    destino = Path(sys.argv[2]) if len(sys.argv) > 2 else Path(__file__).resolve().parents[2] / 'assets' / 'vegetacion'
    cfg = json.loads((Path(__file__).parent / 'arboles.json').read_text(encoding='utf-8'))
    n = cfg['vistas']
    fichas = []
    pesados = {m['objeto'] for m in cfg['modelos'] if m.get('pesado')}
    tintes = {m['objeto']: m['cerca'].get('tinte') for m in cfg['modelos']}
    for mid in dict.fromkeys(m['id'] for m in cfg['modelos']):
        fichas += json.loads((vistas / f'{mid}.json').read_text(encoding='utf-8'))
    # estantes: los bloques de cada especie (8 vistas de ancho, una fila por variante) se acomodan de izquierda a derecha
    bloques = []
    for esp in ORDEN:
        f = [x for x in fichas if x['esp'] == esp]
        w, h = f[0]['celda']
        bloques.append((esp, f, w * n, h * len(f), w, h))
    x = y = alto_fila = 0
    lugares = {}
    for esp, f, bw, bh, w, h in bloques:
        if x + bw > ANCHO: x, y, alto_fila = 0, y + alto_fila, 0
        lugares[esp] = (x, y); x += bw; alto_fila = max(alto_fila, bh)
    alto = y + alto_fila
    alto += (-alto) % 64
    atlas = Image.new('RGBA', (ANCHO, alto), (0, 0, 0, 0))
    lado = 256; cols = 3
    sombras = Image.new('L', (lado * cols, lado * ((len(fichas) + cols - 1) // cols)), 0)
    salida = {'vistas': n, 'atlas': [ANCHO, alto], 'variantes': {e: [] for e in ORDEN}}
    k = 0
    for esp, f, bw, bh, w, h in bloques:
        x0, y0 = lugares[esp]
        for fila, v in enumerate(f):
            yy = y0 + fila * h
            for i in range(n):
                im = Image.open(vistas / f"{v['nombre']}_{i}.png").convert('RGBA')
                assert im.size == (w, h), (v['nombre'], im.size)
                atlas.paste(im, (x0 + i * w, yy))
            sx, sy = (k % cols) * lado, (k // cols) * lado
            sombra = Image.open(vistas / f"{v['nombre']}_sombra.png").convert('RGBA').getchannel('A')
            sombras.paste(sombra, (sx, sy)); k += 1
            salida['variantes'][esp].append({
                'nombre': v['nombre'], 'modelo': v['objeto'].replace('_LOD0', '').replace('_LOD1', ''), 'giro': v['giro'],
                # región de la primera vista (v medido desde abajo) y celda en pixeles (x, y desde arriba, ancho, alto)
                'region': [x0 / ANCHO, 1 - (yy + h) / alto, w / ANCHO, h / alto], 'celda': [x0, yy, w, h],
                'cuadro': [round(c, 4) for c in v['cuadro']], 'radio': round(v['radio'], 3), 'alto': v['alto'], 'pesado': v['objeto'] in pesados, 'tinte': tintes.get(v['objeto']) or [1, 1, 1],
                'sombra': {'region': [sx / sombras.width, 1 - (sy + lado) / sombras.height, lado / sombras.width, lado / sombras.height],
                           'lado': round(v['sombra']['lado'], 3), 'dx': round(v['sombra']['dx'], 3), 'dz': round(v['sombra']['dz'], 3)},
            })
    destino.mkdir(parents=True, exist_ok=True)
    atlas.save(destino / 'arboles.webp', quality=90, alpha_quality=95, method=6)
    atlas.resize((ANCHO // 2, alto // 2), Image.LANCZOS).save(destino / 'arboles.ligero.webp', quality=88, alpha_quality=95, method=6)
    sombras.save(destino / 'arboles_sombra.webp', quality=85, method=6)
    (destino / 'arboles.json').write_text(json.dumps(salida, separators=(',', ':')), encoding='utf-8')
    for a in ('arboles.webp', 'arboles.ligero.webp', 'arboles_sombra.webp', 'arboles.json'):
        print(a, round((destino / a).stat().st_size / 1024), 'kB')
    print('atlas', atlas.size, 'variantes', {e: len(v) for e, v in salida['variantes'].items()})


if __name__ == '__main__':
    main()
