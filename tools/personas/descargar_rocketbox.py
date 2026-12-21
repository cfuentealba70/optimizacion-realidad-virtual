"""Descarga avatares de Microsoft Rocketbox (licencia MIT) a una carpeta de trabajo fuera del repositorio.

Uso: python tools/personas/descargar_rocketbox.py <carpeta> Professions/Construction_Male_05 Adults/Female_Adult_04 ...
Cada avatar queda en <carpeta>/<nombre>/Export/<nombre>.fbx y <carpeta>/<nombre>/Textures/*.tga
"""
import json
import sys
import urllib.request
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

API = 'https://api.github.com/repos/microsoft/Microsoft-Rocketbox/contents/Assets/Avatars/'
RAW = 'https://raw.githubusercontent.com/microsoft/Microsoft-Rocketbox/master/Assets/Avatars/'


def bajar(url, destino):
    if destino.exists() and destino.stat().st_size > 0:
        return
    destino.parent.mkdir(parents=True, exist_ok=True)
    with urllib.request.urlopen(url, timeout=120) as r:
        datos = r.read()
    destino.write_bytes(datos)


def avatar(carpeta, ruta):
    nombre = ruta.split('/')[-1]
    base = carpeta / nombre
    lista = base / 'texturas.json'
    if lista.exists():
        texturas = json.loads(lista.read_text())
    else:
        with urllib.request.urlopen(API + ruta + '/Textures', timeout=60) as r:
            texturas = [x['name'] for x in json.load(r)]
        base.mkdir(parents=True, exist_ok=True)
        lista.write_text(json.dumps(texturas))
    tareas = [(RAW + f'{ruta}/Export/{nombre}.fbx', base / 'Export' / f'{nombre}.fbx')]
    tareas += [(RAW + f'{ruta}/Textures/{t}', base / 'Textures' / t) for t in texturas]
    with ThreadPoolExecutor(6) as ex:
        list(ex.map(lambda a: bajar(*a), tareas))
    total = sum(d.stat().st_size for _, d in tareas)
    print(f'{nombre}: {len(tareas)} archivos, {total / 1e6:.1f} MB')


if __name__ == '__main__':
    carpeta = Path(sys.argv[1])
    for ruta in sys.argv[2:]:
        avatar(carpeta, ruta)
