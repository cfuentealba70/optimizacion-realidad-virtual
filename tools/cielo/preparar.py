"""Prepara el cielo fotográfico de DeriVR a partir de un cielo de Poly Haven (CC0).

Uso: python tools/cielo/preparar.py <carpeta> [nombre] [assets/hdri]

La carpeta debe traer <nombre>.jpg (la versión «Tonemapped JPG» de 8192 × 4096) y <nombre>_1k.hdr. Deja en assets/hdri:
  cielo_6k.jpg y cielo_4k.jpg  la franja del cielo, de 90° a -2° de elevación, para el fondo (computador y gafas)
  cielo_1k.hdr                 la misma fotografía en alto rango, para la luz ambiental y los reflejos
  cielo.json                   elevación del sol, columna del sol y color del horizonte (lineal)
"""
import json, re, shutil, sys
from pathlib import Path
import numpy as np
from PIL import Image

Image.MAX_IMAGE_PIXELS = None
E_MIN = -2.0          # elevación del borde inferior de la franja
FUNDIDO = 2.5         # grados sobre el borde en que la foto se funde con el color del horizonte


def leer_hdr(ruta):
    f = open(ruta, 'rb')
    while f.readline().strip():
        pass
    alto, ancho = map(int, re.match(rb'-Y (\d+) \+X (\d+)', f.readline()).groups())
    d = f.read(); img = np.zeros((alto, ancho, 4), np.uint8); p = 0
    for y in range(alto):
        p += 4
        for c in range(4):
            x = 0
            while x < ancho:
                n = d[p]; p += 1
                if n > 128:
                    n -= 128; img[y, x:x + n, c] = d[p]; p += 1
                else:
                    img[y, x:x + n, c] = np.frombuffer(d, np.uint8, n, p); p += n
                x += n
    e = img[..., 3].astype(np.int32)
    return img[..., :3].astype(np.float32) * np.where(e > 0, np.ldexp(1.0, e - 136), 0).astype(np.float32)[..., None]


def lineal(c):
    c = np.asarray(c, np.float64) / 255
    return np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)


def main():
    carpeta = Path(sys.argv[1])
    nombre = sys.argv[2] if len(sys.argv) > 2 else 'kloofendal_48d_partly_cloudy_puresky'
    salida = Path(sys.argv[3] if len(sys.argv) > 3 else 'assets/hdri'); salida.mkdir(parents=True, exist_ok=True)

    hdr = leer_hdr(carpeta / f'{nombre}_1k.hdr'); alto, ancho, _ = hdr.shape
    lum = hdr @ np.array([0.2126, 0.7152, 0.0722], np.float32)
    m = lum > lum.max() * 0.2; ys, xs = np.nonzero(m); w = lum[m]
    u_sol = float(((xs * w).sum() / w.sum() + 0.5) / ancho)
    elevacion = float(90 - ((ys * w).sum() / w.sum() + 0.5) / alto * 180)

    foto = np.asarray(Image.open(carpeta / f'{nombre}.jpg').convert('RGB'), np.float32)
    H, W, _ = foto.shape
    filas = round((90 - E_MIN) / 180 * H)
    franja = foto[:filas].copy()
    elev = 90 - (np.arange(filas) + 0.5) / H * 180
    horizonte = franja[(elev > 0.2) & (elev < 1.2)].reshape(-1, 3).mean(0)
    k = np.clip((elev - E_MIN) / FUNDIDO, 0, 1)[:, None, None]; k = k * k * (3 - 2 * k)
    franja = franja * k + horizonte * (1 - k)
    img = Image.fromarray(np.clip(franja + 0.5, 0, 255).astype(np.uint8))
    for lado, arch in ((6144, 'cielo_6k.jpg'), (4096, 'cielo_4k.jpg')):
        img.resize((lado, lado // 4), Image.LANCZOS).save(salida / arch, quality=90, subsampling=0, optimize=True, progressive=True)
    shutil.copyfile(carpeta / f'{nombre}_1k.hdr', salida / 'cielo_1k.hdr')
    datos = {'nombre': nombre, 'elevacion': round(elevacion, 2), 'uSol': round(u_sol, 4), 'eMin': E_MIN,
             'horizonte': [round(float(v), 4) for v in lineal(horizonte)]}
    (salida / 'cielo.json').write_text(json.dumps(datos, indent=1) + '\n', encoding='utf-8')
    print(datos)
    for a in ('cielo_6k.jpg', 'cielo_4k.jpg', 'cielo_1k.hdr'):
        print(a, round((salida / a).stat().st_size / 1e6, 2), 'MB')


if __name__ == '__main__':
    main()
