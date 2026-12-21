// Cielo fotográfico: una misma fotografía de 360° (Poly Haven, CC0) hace de fondo, de luz ambiental y de reflejos.
// El sol de la foto se gira hasta el azimut del sol de la escena; su elevación (assets/hdri/cielo.json) es la que
// debe usar la luz direccional, para que las sombras caigan hacia donde las pide el cielo que se ve.
import * as THREE from 'three';
import { HDRLoader } from 'three/addons/loaders/HDRLoader.js';

const BASE = new URL('../../assets/hdri/', import.meta.url).href;
// La bóveda sigue a la cámara, así que su radio solo importa para la profundidad
const RADIO = 5000;

// Bóveda: la franja fotografiada va de 90° a eMin; de ahí hacia abajo sigue el color del horizonte
function boveda(giro, eMin) {
  const N = 96, ANILLOS = 28, pos = [], nor = [], uv = [], idx = [];
  const elev = [];
  for (let j = 0; j <= ANILLOS; j++) elev.push(90 - (90 - eMin) * (j / ANILLOS) ** 0.85);
  elev.push(-90);
  for (let j = 0; j < elev.length; j++) {
    const e = THREE.MathUtils.degToRad(elev[j]), v = Math.max(0, (elev[j] - eMin) / (90 - eMin));
    for (let i = 0; i <= N; i++) {
      const u = i / N, a = (u - 0.5) * 2 * Math.PI + giro;
      const x = Math.cos(e) * Math.cos(a), y = Math.sin(e), z = Math.cos(e) * Math.sin(a);
      // las normales miran hacia adentro: el pase de oclusión ambiental del escritorio las necesita
      pos.push(RADIO * x, RADIO * y, RADIO * z); nor.push(-x, -y, -z);
      uv.push(u, v);
    }
  }
  for (let j = 0; j < elev.length - 1; j++) for (let i = 0; i < N; i++) {
    const a = j * (N + 1) + i, b = a + N + 1;
    idx.push(a, b, a + 1, a + 1, b, b + 1);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  return g;
}

// Luz ambiental: se gira la foto, se lleva al brillo de trabajo, se recorta el sol (ya lo pone la luz direccional) y la
// mitad de abajo, que en estos cielos es un reflejo del cielo, se cambia por la luz que rebota en el suelo.
function ambiente(hdr, giro, { ganancia, tope, suelo }) {
  const d = hdr.image.data, W = hdr.image.width, H = hdr.image.height;
  const des = ((Math.round((giro / (2 * Math.PI)) * W) % W) + W) % W;
  const fila = new Float32Array(W * 4);
  for (let y = 0; y < H; y++) {
    const o = y * W * 4, e = 90 - ((y + 0.5) / H) * 180;
    let t = Math.min(1, Math.max(0, -e / 5)); t = t * t * (3 - 2 * t);
    fila.set(d.subarray(o, o + W * 4));
    for (let x = 0; x < W; x++) {
      const s = ((x - des + W) % W) * 4, q = o + x * 4;
      let r = fila[s] * ganancia, g = fila[s + 1] * ganancia, b = fila[s + 2] * ganancia;
      const m = Math.max(r, g, b);
      if (m > tope) { const k = tope / m; r *= k; g *= k; b *= k; }
      d[q] = r + (suelo[0] - r) * t; d[q + 1] = g + (suelo[1] - g) * t; d[q + 2] = b + (suelo[2] - b) * t;
    }
  }
  hdr.mapping = THREE.EquirectangularReflectionMapping; hdr.needsUpdate = true;
}

// sky: lo que devuelve createSky (su cielo calculado queda de respaldo mientras carga la foto y se oculta después).
// intensidad: scene.environmentIntensity; exposicion: la del renderizador, para que el fondo conserve los tonos de la foto.
export async function cieloFotografico({ scene, renderer, sky = null, azimut = 205, intensidad = 0.5, exposicion = 1, ligero = false,
  ganancia = 2.6, tope = 4, suelo = [0.52, 0.54, 0.32] } = {}) {
  const datos = await (await fetch(BASE + 'cielo.json')).json();
  const th = THREE.MathUtils.degToRad(azimut);
  const giro = Math.atan2(Math.cos(th), Math.sin(th)) - (datos.uSol - 0.5) * 2 * Math.PI;

  const grande = !ligero && renderer.capabilities.maxTextureSize >= 8192;
  const [foto, hdr] = await Promise.all([
    new THREE.TextureLoader().loadAsync(BASE + (grande ? 'cielo_6k.jpg' : 'cielo_4k.jpg')),
    new HDRLoader().setDataType(THREE.FloatType).loadAsync(BASE + 'cielo_1k.hdr'),
  ]);

  foto.colorSpace = THREE.SRGBColorSpace; foto.wrapS = THREE.RepeatWrapping;
  const k = 1 / exposicion;
  const fondo = new THREE.Mesh(boveda(giro, datos.eMin),
    new THREE.MeshBasicMaterial({ map: foto, color: new THREE.Color(k, k, k), side: THREE.DoubleSide, fog: false, depthWrite: false }));
  fondo.name = 'cielo-foto'; fondo.frustumCulled = false; fondo.matrixAutoUpdate = false; fondo.renderOrder = -10;
  fondo.onBeforeRender = (r, s, camara) => { const e = camara.matrixWorld.elements; fondo.matrixWorld.setPosition(e[12], e[13], e[14]); };
  scene.add(fondo);
  if (sky?.sky) sky.sky.visible = false;
  // la bruma lejana toma el color del horizonte de la foto
  const h = datos.horizonte;
  if (scene.fog) scene.fog.color.setRGB(h[0] * k, h[1] * k, h[2] * k);
  if (scene.background?.isColor) scene.background.setRGB(h[0] * k, h[1] * k, h[2] * k);

  ambiente(hdr, giro, { ganancia, tope, suelo });
  const pm = new THREE.PMREMGenerator(renderer), rt = pm.fromEquirectangular(hdr);
  hdr.dispose(); pm.dispose();
  scene.environment = rt.texture; scene.environmentIntensity = intensidad;
  return { fondo, datos, giro };
}
