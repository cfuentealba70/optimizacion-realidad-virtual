# Follaje, pasto y juncos fotografiados para la vegetación de la obra.
#
#   python tools/follaje/preparar.py <carpeta con las texturas de Poly Haven> [assets/vegetacion]
#
# Lee fotografías de Poly Haven (CC0) y compone con ellas lo que usa el atlas de vegetación de guia4/entorno.js:
#   - hojas sueltas de «island_tree_02» (island_tree_02_leaves_diff.jpg y _alpha) y ramillas de abeto de «fir_tree_01»
#     (fir_tree_01_twig_diff.jpg y _alpha), a 1k: los racimos de roble, álamo, pino y arbusto (384 × 384 cada uno);
#   - briznas de «grass_medium_02» (mapas Diffuse, dry_diff y Alpha guardados como grass_medium_02_diff.jpg, _seco.jpg y
#     _alpha.jpg), matas de «grass_medium_01» y «grass_bermuda_01» y hojas anchas de «weed_plant_02» (cada uno con su
#     _diff.jpg y _alpha.jpg), a 2k: las cinco matas de pasto (256 × 256 cada una) y los juncos de la orilla del río.
# Escribe follaje.webp (1024 × 1024, con la misma disposición del atlas y transparente donde va la corteza), juncos.webp
# (256 × 512) y borde.webp (512 × 256: una mata de pasto y un racimo de hojas para la vegetación del borde del camino de la
# estación de los autos). Van en WebP con la transparencia sin pérdida: pesan la cuarta parte que en PNG.
import colorsys
import math
import random
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage

S = 384


def recortes(carpeta, color, alfa, minimo=1500, relleno=(0.0, 1.0), lado=40, zona=(0.0, 0.0, 1.0, 1.0)):
    """Cada hoja, brizna o mata de la fotografía, recortada con su transparencia. `zona` limita la parte de la imagen
    que se usa (fracciones x0, y0, x1, y1) y `lado` es el lado menor mínimo de una pieza, en píxeles."""
    color = Image.open(carpeta / color).convert('RGB')
    alfa = Image.open(next(carpeta.glob(alfa))).convert('L').resize(color.size, Image.LANCZOS)
    a = np.asarray(alfa)
    etiquetas, n = ndimage.label(a > 96)
    piezas = []
    W, H = color.size
    for k, lugar in enumerate(ndimage.find_objects(etiquetas), 1):
        if lugar is None:
            continue
        y, x = lugar
        if x.start < zona[0] * W or y.start < zona[1] * H or x.stop > zona[2] * W or y.stop > zona[3] * H:
            continue
        area = np.count_nonzero(etiquetas[lugar] == k)
        # `relleno`: fracción de su rectángulo que ocupa la pieza (deja fuera las franjas de corteza, que lo llenan entero)
        if area < minimo or not relleno[0] <= area / ((y.stop - y.start) * (x.stop - x.start)) <= relleno[1] or min(y.stop - y.start, x.stop - x.start) < lado:
            continue
        caja = (max(0, x.start - 3), max(0, y.start - 3), min(W, x.stop + 3), min(H, y.stop + 3))
        solo = np.where(etiquetas[caja[1]:caja[3], caja[0]:caja[2]] == k, a[caja[1]:caja[3], caja[0]:caja[2]], 0).astype(np.uint8)
        pieza = color.crop(caja).convert('RGBA')
        pieza.putalpha(Image.fromarray(solo))
        piezas.append(pieza)
    return piezas


def aclarar(pieza, luz, sat=1.0):
    """La misma pieza más clara u oscura (y más o menos saturada), sin cambiarle el tono."""
    px = np.asarray(pieza).astype(np.float32)
    rgb, a = px[..., :3], px[..., 3:]
    gris = rgb.mean(-1, keepdims=True)
    rgb = np.clip((gris + (rgb - gris) * sat) * luz, 0, 255)
    return Image.fromarray(np.concatenate([rgb, a], -1).astype(np.uint8), 'RGBA')


def tenir(pieza, tono, sat, luz):
    """Lleva la pieza hacia un tono (0-1), con saturación y claridad relativas a las de la fotografía."""
    px = np.asarray(pieza).astype(np.float32) / 255
    rgb, a = px[..., :3], px[..., 3:]
    mx, mn = rgb.max(-1), rgb.min(-1)
    v = mx
    s = np.where(mx > 1e-5, (mx - mn) / np.maximum(mx, 1e-5), 0)
    # tono de cada píxel: se conserva la variación de la foto alrededor del tono pedido
    h = np.zeros_like(v)
    d = np.maximum(mx - mn, 1e-5)
    r, g, b = rgb[..., 0], rgb[..., 1], rgb[..., 2]
    h = np.where(mx == r, ((g - b) / d) % 6, np.where(mx == g, (b - r) / d + 2, (r - g) / d + 4)) / 6
    medio = float(np.average(h, weights=a[..., 0] + 1e-6))
    h = (tono + (h - medio) * 0.8) % 1
    s = np.clip(s * sat, 0, 1)
    v = np.clip(v * luz, 0, 1)
    i = np.floor(h * 6).astype(int) % 6
    f = h * 6 - np.floor(h * 6)
    p, q, t = v * (1 - s), v * (1 - f * s), v * (1 - (1 - f) * s)
    sal = np.select([(i == k)[..., None] for k in range(6)],
                    [np.stack(c, -1) for c in ((v, t, p), (q, v, p), (p, v, t), (p, q, v), (t, p, v), (v, p, q))])
    return Image.fromarray((np.concatenate([sal, a], -1) * 255 + 0.5).astype(np.uint8), 'RGBA')


def pegar(celda, pieza, x, y, largo, ang, ancho=1.0):
    """Pega la pieza centrada en (x, y) con su eje mayor de `largo` píxeles y girada `ang` radianes."""
    k = largo / max(pieza.size)
    w, h = max(2, round(pieza.width * k * ancho)), max(2, round(pieza.height * k))
    p = pieza.convert('RGBa').resize((w, h), Image.LANCZOS).rotate(math.degrees(ang), Image.BICUBIC, expand=True).convert('RGBA')
    capa = Image.new('RGBA', celda.size, (0, 0, 0, 0))
    capa.paste(p, (round(x - p.width / 2), round(y - p.height / 2)))
    celda.alpha_composite(capa)


def racimo(hojas, rnd, n, largo, tono, sat, luz, alargado=(1, 1), ancho=1.0, ramitas=7, flores=0, fondo=1.5):
    """Racimo de hojas de contorno irregular: oscuro adentro y abajo, claro afuera y arriba, con sus ramitas."""
    celda = Image.new('RGBA', (S, S), (0, 0, 0, 0))
    cx = cy = S / 2
    R = S * 0.45
    fases = [rnd.random() * math.tau for _ in range(3)]
    forma = lambda a: 0.82 + 0.1 * math.sin(3 * a + fases[0]) + 0.07 * math.sin(5 * a + fases[1]) + 0.05 * math.sin(8 * a + fases[2])
    d = ImageDraw.Draw(celda)
    for k in range(ramitas):
        a = rnd.random() * math.tau
        l = R * forma(a) * (0.55 + 0.35 * rnd.random())
        x1, y1 = cx + math.cos(a) * l * alargado[0], cy + math.sin(a) * l * alargado[1]
        x0, y0 = cx + (rnd.random() - 0.5) * S * 0.08, S * 0.97
        xm, ym = cx + math.cos(a) * l * 0.3, cy + S * 0.15
        pts = [((1 - t) ** 2 * x0 + 2 * t * (1 - t) * xm + t * t * x1, (1 - t) ** 2 * y0 + 2 * t * (1 - t) * ym + t * t * y1) for t in [i / 14 for i in range(15)]]
        tinte = (70 + round(rnd.random() * 20), 54 + round(rnd.random() * 14), 38 + round(rnd.random() * 10), 255)
        d.line(pts, fill=tinte, width=max(1, round(3.2 - k * 0.25)), joint='curve')
    puestas = []
    intentos = 0
    while len(puestas) < n and intentos < n * 30:
        intentos += 1
        a, rr = rnd.random() * math.tau, math.sqrt(rnd.random())
        f = forma(a)
        x, y = cx + math.cos(a) * rr * R * alargado[0] * f, cy + math.sin(a) * rr * R * alargado[1] * f
        L = largo * (0.75 + 0.5 * rnd.random())
        if not (L * 0.55 < x < S - L * 0.55 and L * 0.55 < y < S - L * 0.55):
            continue
        claro = min(1.2, max(0.0, 0.35 + 0.4 * (1 - y / S) + 0.35 * rr + (rnd.random() - 0.5) * 0.35))
        puestas.append((claro, x, y, L, a + math.pi / 2 + (rnd.random() - 0.5) * 1.6))
    puestas.sort()
    # pocas variantes de color ya teñidas (teñir cada hoja sería lento) y se elige la más cercana a su claridad
    variantes = [[tenir(h, tono + (rnd.random() - 0.5) * 0.035, sat * (0.9 + 0.2 * rnd.random()), luz * (0.55 + 0.6 * c)) for h in hojas]
                 for c in (0.1, 0.35, 0.6, 0.85, 1.1)]
    # el interior de la copa: hojas en sombra que cierran los huecos, para que de lejos el racimo se vea como una masa
    # con cuerpo y no como un velo a medio transparentar; el contorno queda recortado por las hojas de encima
    sombra = [tenir(h, tono + 0.01, sat * 0.9, luz * 0.54) for h in hojas]
    for _ in range(round(n * fondo)):
        a, rr = rnd.random() * math.tau, math.sqrt(rnd.random()) * 0.9
        f = forma(a)
        x, y = cx + math.cos(a) * rr * R * alargado[0] * f, cy + math.sin(a) * rr * R * alargado[1] * f
        pegar(celda, sombra[rnd.randrange(len(sombra))], x, y, largo * (1.2 + 0.6 * rnd.random()), rnd.random() * math.tau, ancho)
    for claro, x, y, L, ang in puestas:
        v = variantes[min(4, int(claro / 1.2 * 5))]
        pegar(celda, v[rnd.randrange(len(v))], x, y, L, ang, ancho)
    d = ImageDraw.Draw(celda)
    for _ in range(flores):
        a, rr = rnd.random() * math.tau, math.sqrt(rnd.random()) * R * 0.85
        flor(d, cx + math.cos(a) * rr, cy + math.sin(a) * rr)
    return celda


def flor(d, x, y, petalos=(244, 239, 230, 255), centro=(224, 192, 64, 255), r=2.6):
    for p in range(5):
        d.ellipse([x + math.cos(p * 1.257) * r - r * 0.77, y + math.sin(p * 1.257) * r - r * 0.77, x + math.cos(p * 1.257) * r + r * 0.77, y + math.sin(p * 1.257) * r + r * 0.77], fill=petalos)
    d.ellipse([x - r * 0.46, y - r * 0.46, x + r * 0.46, y + r * 0.46], fill=centro)


def mata(rnd, W, H, capas, flores=0, color_flor=(244, 239, 230, 255)):
    """Mata de pasto que nace del borde inferior. Cada capa es (piezas, n, alto, raiz, abanico, ancho, luz): cuántas
    piezas, su alto como fracción de H, el ancho de la franja donde nacen como fracción de W, cuánto se abren hacia los
    lados, el factor de grosor y la claridad. Las de atrás van más oscuras, para que la mata tenga fondo."""
    celda = Image.new('RGBA', (W, H), (0, 0, 0, 0))
    puestas = []
    for piezas, n, alto, raiz, abanico, ancho, luz in capas:
        variantes = [[aclarar(p, luz * c) for p in piezas] for c in (0.5, 0.68, 0.86, 1.04)]
        for _ in range(n):
            u = max(-1.0, min(1.0, rnd.gauss(0, 0.48)))
            fondo = rnd.random()
            L = H * alto * (0.5 + 0.5 * rnd.random()) * (0.8 + 0.2 * fondo)
            ang = -u * abanico + rnd.gauss(0, 0.13)
            puestas.append((fondo, W / 2 + u * W * raiz / 2, ang, L, variantes, ancho))
    puestas.sort(key=lambda p: p[0])
    for fondo, x0, ang, L, variantes, ancho in puestas:
        v = variantes[min(3, int(fondo * 4))]
        pegar(celda, v[rnd.randrange(len(v))], x0 - math.sin(ang) * L / 2, H - 1 - math.cos(ang) * L / 2, L, ang, ancho)
    d = ImageDraw.Draw(celda)
    for _ in range(flores):
        flor(d, W * (0.22 + 0.56 * rnd.random()), H * (0.46 + 0.3 * rnd.random()), color_flor, r=3.2)
    return celda


def rama_de_pino(ramillas, rnd, tono, sat, luz):
    """Rama de conífera: un eje leñoso que sube desde abajo y ramillas fotografiadas a ambos lados y en la punta."""
    celda = Image.new('RGBA', (S, S), (0, 0, 0, 0))
    eje = [(S * 0.5 + math.sin(t * 2.4) * S * 0.06, S * (0.95 - t * 0.8)) for t in [k / 8 for k in range(9)]]
    ImageDraw.Draw(celda).line(eje, fill=(92, 66, 50, 255), width=4, joint='curve')
    grandes = sorted(ramillas, key=lambda p: -p.width * p.height)
    oscuras = [tenir(p, tono, sat, luz * 0.62) for p in grandes]
    claras = [tenir(p, tono + 0.012, sat * 1.05, luz) for p in grandes]
    # primero las de atrás (más oscuras), después las de adelante
    for capa, tam in ((oscuras, 0.56), (claras, 0.5)):
        for k in range(2, 9):
            for lado in (-1, 1):
                x, y = eje[k]
                ang = lado * (0.75 + rnd.random() * 0.5) + (rnd.random() - 0.5) * 0.3
                L = S * tam * (0.62 + 0.5 * rnd.random()) * (1.05 - 0.045 * k)
                pegar(celda, capa[rnd.randrange(min(4, len(capa)))], x - math.sin(ang) * L * 0.42, y - math.cos(ang) * L * 0.42, L, ang)
    pegar(celda, claras[0], eje[8][0], eje[8][1] - S * 0.02, S * 0.36, (rnd.random() - 0.5) * 0.3)
    return celda


def guardar(imagen, ruta):
    imagen.save(ruta, 'WEBP', quality=90, alpha_quality=100, method=6, exact=True)
    print(ruta, ruta.stat().st_size // 1024, 'kB')


def verticales(piezas):
    """Las piezas con su eje mayor vertical (las que vienen acostadas en la fotografía se giran)."""
    return [p if p.height >= p.width else p.rotate(90, expand=True) for p in piezas]


def main():
    if len(sys.argv) < 2:
        sys.exit('Falta la carpeta de texturas')
    carpeta, salida = Path(sys.argv[1]), Path(sys.argv[2] if len(sys.argv) > 2 else 'assets/vegetacion')
    hojas = recortes(carpeta, 'island_tree_02_leaves_diff.jpg', 'island_tree_02_leaves_alpha.*')
    ramillas = recortes(carpeta, 'fir_tree_01_twig_diff.jpg', 'fir_tree_01_twig_alpha.*', 2500, (0.05, 0.5))
    # briznas finas: su ancho medio (área / alto) no pasa de 1/26 del alto; deja fuera las vainas anchas
    ancho_medio = lambda p: np.count_nonzero(np.asarray(p.getchannel('A')) > 96) / p.height
    largas = lambda ps: [p for p in verticales(ps) if ancho_medio(p) < p.height / 26]
    briznas = largas(recortes(carpeta, 'grass_medium_02_diff.jpg', 'grass_medium_02_alpha.*', 2500, lado=8))
    secas = largas(recortes(carpeta, 'grass_medium_02_seco.jpg', 'grass_medium_02_alpha.*', 2500, lado=8))
    matas = recortes(carpeta, 'grass_medium_01_diff.jpg', 'grass_medium_01_alpha.*', 9000, zona=(0, 0.72, 1, 1))
    bermuda = recortes(carpeta, 'grass_bermuda_01_diff.jpg', 'grass_bermuda_01_alpha.*', 2500, lado=10)
    espigas = [p for p in bermuda if p.height > 8 * p.width and ancho_medio(p) > 9]
    brotes = [p for p in bermuda if p.height <= 8 * p.width]
    anchas = verticales(recortes(carpeta, 'weed_plant_02_diff.jpg', 'weed_plant_02_alpha.*', 60000))
    print(f'{len(hojas)} hojas, {len(ramillas)} ramillas, {len(briznas)} briznas, {len(matas)} matas, {len(brotes)} brotes, {len(espigas)} espigas y {len(anchas)} hojas anchas')
    rnd = random.Random(41)
    atlas = Image.new('RGBA', (1024, 1024), (0, 0, 0, 0))
    atlas.alpha_composite(racimo(hojas, rnd, 330, 29, 0.268, 1.0, 0.9, ramitas=8), (256, 0))                             # roble
    atlas.alpha_composite(racimo(hojas, rnd, 300, 28, 0.232, 1.05, 1.0, alargado=(0.78, 1.08), ancho=1.55), (640, 0))     # álamo
    atlas.alpha_composite(rama_de_pino(ramillas, rnd, 0.31, 0.95, 0.7), (256, S))                                        # pino
    atlas.alpha_composite(racimo(hojas, rnd, 380, 24, 0.29, 0.9, 0.72, ramitas=10, flores=12, fondo=1.0), (640, S))       # arbusto
    P = 256
    # pasto alto y verde; pasto seco con espigas; maleza de hoja ancha; pasto corto; pasto con flores
    atlas.alpha_composite(mata(rnd, P, P, [(matas, 6, 0.62, 0.5, 0.2, 1.0, 0.95), (briznas, 110, 0.95, 0.62, 0.62, 1.15, 1.0), (secas, 10, 0.9, 0.6, 0.6, 1.15, 1.0)]), (0, 512))
    atlas.alpha_composite(mata(rnd, P, P, [(secas, 95, 0.9, 0.62, 0.6, 1.15, 1.05), (briznas, 22, 0.8, 0.6, 0.6, 1.15, 0.95), (espigas, 12, 0.98, 0.5, 0.4, 1.0, 1.1)]), (0, 768))
    atlas.alpha_composite(mata(rnd, P, P, [(briznas, 34, 0.7, 0.6, 0.6, 1.15, 0.9), (anchas, 11, 0.6, 0.3, 1.05, 1.0, 0.8), (brotes, 6, 0.45, 0.7, 0.3, 1.0, 1.0)], flores=5), (256, 768))
    atlas.alpha_composite(mata(rnd, P, P, [(matas, 10, 0.5, 0.66, 0.25, 1.0, 1.0), (brotes, 18, 0.46, 0.72, 0.35, 1.0, 1.0), (briznas, 40, 0.55, 0.62, 0.7, 1.15, 0.95)]), (512, 768))
    atlas.alpha_composite(mata(rnd, P, P, [(matas, 5, 0.5, 0.5, 0.2, 1.0, 0.95), (briznas, 70, 0.75, 0.62, 0.65, 1.15, 1.0), (secas, 8, 0.7, 0.6, 0.6, 1.15, 1.0)], flores=13), (768, 768))
    salida.mkdir(parents=True, exist_ok=True)
    guardar(atlas, salida / 'follaje.webp')
    # juncos de la orilla: briznas largas y casi derechas, algunas secas
    juncos = mata(rnd, 256, 512, [(briznas, 120, 0.98, 0.5, 0.34, 0.9, 0.95), (secas, 18, 0.9, 0.5, 0.34, 0.95, 1.0), (espigas, 9, 0.97, 0.4, 0.22, 0.9, 1.0)])
    guardar(juncos, salida / 'juncos.webp')
    # borde del camino de la estación de los autos: mata de pasto a la izquierda y racimo de hojas a la derecha
    borde = Image.new('RGBA', (512, 256), (0, 0, 0, 0))
    borde.alpha_composite(mata(rnd, P, P, [(matas, 5, 0.6, 0.5, 0.2, 1.0, 0.95), (briznas, 90, 0.95, 0.6, 0.6, 1.15, 1.0), (secas, 28, 0.9, 0.6, 0.6, 1.15, 1.0)]), (0, 0))
    borde.alpha_composite(racimo(hojas, rnd, 330, 29, 0.27, 0.95, 0.85, ramitas=8).resize((P, P), Image.LANCZOS), (256, 0))
    guardar(borde, salida / 'borde.webp')


if __name__ == '__main__':
    main()
