// Texturas fotográficas de las estaciones nuevas: materiales de Poly Haven (CC0) preparados con tools/texturas/preparar.py
// en assets/texturas/fotos (color, relieve y el mapa ARM de oclusión, rugosidad y metal, a 512 px). Las que usa kit.mat
// para suelos, hormigón, madera y metal son otras (ambientCG, src/common/textures.js).
//
// materialFoto(nombre, opciones) supone UV en metros: la foto se repite según su tamaño real (INDICE), multiplicado por
// `escala`. Con `repeat` se fija la repetición a mano. Con ?foto=0 en la dirección queda solo el color medio de la foto.
import * as THREE from 'three';
import { fotosActivas } from '../src/common/textures.js';

const BASE = new URL('../assets/texturas/fotos/', import.meta.url).href;
// tamaño real en metros y color medio de cada foto (de assets/texturas/fotos/indice.json)
export const INDICE = {
  pine_bark: { metros: 2, media: 0x675340 },
  corrugated_iron_02: { metros: 2.7, media: 0x595851 },
  container_side: { metros: 1.94, media: 0x5d8851 },
  plywood: { metros: 0.5, media: 0x7e6140 },
  brushed_concrete: { metros: 2.5, media: 0x6a6358 },
  raw_plank_wall: { metros: 1.87, media: 0xa58156 },
};

const cargador = new THREE.TextureLoader();
const base = new Map();
// Una textura por foto y mapa; cada material recibe un clon con su propia repetición (comparten la imagen en la tarjeta)
function tex(nombre, mapa, srgb, rep) {
  const key = `${nombre}_${mapa}`;
  let b = base.get(key);
  if (!b) {
    b = { clones: [], listo: false };
    b.tex = cargador.load(`${BASE}${key}.webp`, () => { b.listo = true; for (const c of b.clones) c.needsUpdate = true; b.clones.length = 0; },
      undefined, (e) => console.warn('No se pudo cargar la textura', key, e));
    b.tex.wrapS = b.tex.wrapT = THREE.RepeatWrapping;
    b.tex.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
    b.tex.anisotropy = 8;
    base.set(key, b);
  }
  const t = b.tex.clone();
  t.repeat.set(rep[0], rep[1]);
  if (b.listo) t.needsUpdate = true; else { t.version = 0; b.clones.push(t); }
  return t;
}

export function materialFoto(nombre, { escala = 1, repeat = null, color = 0xffffff, normalScale = 1, roughness = 1, metalness = 0, aoMapIntensity = 0.9, ...extra } = {}) {
  const d = INDICE[nombre];
  const rep = repeat || [1 / (d.metros * escala), 1 / (d.metros * escala)];
  if (!fotosActivas) return new THREE.MeshStandardMaterial({ color: new THREE.Color(d.media).multiply(new THREE.Color(color)), roughness: 0.85 * roughness, metalness, ...extra });
  const arm = tex(nombre, 'arm', false, rep);
  return new THREE.MeshStandardMaterial({
    color, map: tex(nombre, 'diff', true, rep), normalMap: tex(nombre, 'nor', false, rep), normalScale: new THREE.Vector2(normalScale, normalScale),
    roughnessMap: arm, roughness, aoMap: arm, aoMapIntensity, metalnessMap: metalness > 0 ? arm : null, metalness, ...extra,
  });
}

// Pasa las UV de una geometría a metros: u por `ancho` y v por `alto` (lo que mide la cara en cada sentido)
export function uvEnMetros(geo, ancho, alto) {
  const uv = geo.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * ancho, uv.getY(i) * alto);
  return geo;
}
// Caja con UV en metros en sus seis caras
export function cajaMetros(w, h, d) {
  const g = new THREE.BoxGeometry(w, h, d), uv = g.attributes.uv;
  const caras = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
  for (let c = 0; c < 6; c++) for (let i = 0; i < 4; i++) { const k = c * 4 + i; uv.setXY(k, uv.getX(k) * caras[c][0], uv.getY(k) * caras[c][1]); }
  return g;
}
