// Mundo de la Guía 4: una obra con sus alrededores y una estación por problema.
// Cada estación vive en guia4/estaciones/<id>.js y se construye con el kit común (guia4/kit.js).
import * as THREE from 'three';
import { ImprovedNoise } from 'three/addons/math/ImprovedNoise.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { createApp, loading } from '../src/common/app.js';
import { createSky } from '../src/common/sky.js';
import { cieloFotografico } from '../src/common/cielo-foto.js';
import { surfaceMaterial, makeSurface, fbm, mulberry32, fotoTex, fotosActivas } from '../src/common/textures.js';
import { createPanel, THEME, font } from '../src/common/panel.js';
import { crearKit } from './kit.js';
import { configurarAvatares, avataresListos, avataresPendientes } from './avatar.js';
import { configurarVehiculos, vehiculosListos, vehiculosPendientes } from './vehiculos.js';
import { objetosListos, objetosPendientes, ambientar } from './objetos.js';
import { crearNarrador } from './narrador.js';
import { tr, IDIOMA, selectorIdioma, traducirPagina } from '../src/common/i18n.js';

// textos fijos de la página y selector de idioma en la barra (cambiar de idioma recarga la página)
document.title = tr(document.title);
traducirPagina();
document.getElementById('info')?.before(selectorIdioma());

loading('Preparando la obra…');
// cede el turno al navegador para que muestre el aviso de carga (con un mensaje: los temporizadores se retrasan en pestañas ocultas)
const ceder = () => new Promise((r) => { const c = new MessageChannel(); c.port1.onmessage = () => r(); c.port2.postMessage(0); });
await ceder();

// Posición (x, z) y orientación de cada estación. El usuario mira cada estación desde su lado +z local.
const LAYOUT = [
  { id: 'cisterna', pos: [-34, -22], yaw: 0.35 },
  { id: 'arena', pos: [-14, -38], yaw: 0.1 },
  { id: 'caja', pos: [8, -20], yaw: 0 },
  { id: 'grava', pos: [30, -42], yaw: -0.25 },
  { id: 'escalera', pos: [54, -16], yaw: -0.6 },
  { id: 'postes', pos: [40, 16], yaw: -1.2 },
  { id: 'ondas', pos: [-22, 42], yaw: Math.PI - 0.2 },
  { id: 'aviones', pos: [10, 30], yaw: Math.PI },
  { id: 'deposito', pos: [-68, 22], yaw: 1.35 },
  { id: 'autos', pos: [150, 110], yaw: 0 },
  { id: 'rio', pos: [-58, -44], yaw: 0.92 },
  // problemas complementarios, vinculados con los de la guía
  { id: 'canaleta', pos: [-56, -12], yaw: 1.36 },
  { id: 'cerco', pos: [74, -46], yaw: -1.015 },
  { id: 'roldana', pos: [32, 64], yaw: -2.678 },
  { id: 'dron', pos: [84, 28], yaw: -1.893 },
  { id: 'estanque', pos: [-88, 2], yaw: Math.PI / 2 },
  { id: 'viga', pos: [-110, 30], yaw: Math.PI / 2 },
  { id: 'acopio', pos: [-80, -30], yaw: Math.PI / 2 },
  { id: 'letrero', pos: [106.8, 87.2], yaw: 1.25 * Math.PI },
  { id: 'sombra', pos: [70, 6], yaw: 0 },
  { id: 'globo', pos: [-66, 54], yaw: 2.6 },
  { id: 'piscina', pos: [-38, -62], yaw: 0 },
  { id: 'tijera', pos: [-6, 79], yaw: Math.PI },
];
const PLAZA = { pos: [0, 0], yaw: Math.PI };
const PARAMS0 = new URLSearchParams(location.search);
const AMBIENTE_HDR = Number(PARAMS0.get('amb') || 0.6);

// ------------------------------------------------------------------ aplicación
const app = createApp({
  camera: { position: [0, 1.7, 8], target: [0, 1.4, -6] },
  orbit: { minDistance: 0.5, maxDistance: 600, maxPolarAngle: Math.PI * 0.49 },
  xrStart: { position: [0, 0, 3], yaw: 0 },
  exposure: 0.82, background: 0x9fb8d0, far: 30000, near: 0.05,
});
const { scene, renderer, camera, orbit, rig, input } = app;
configurarAvatares({ renderer });
configurarVehiculos({ renderer });
// Curva de tono con la iluminación fotográfica. El mapeo neutro de Khronos conserva el tono y la saturación de las texturas,
// pero deja la imagen plana; el fílmico (ACES) da el contraste de una fotografía (sombras densas, luces que se apagan de a
// poco) y destiñe los colores vivos. Se usa una mezcla de los dos: contraste fílmico sin perder el color de los materiales.
// tono=neutro deja solo el mapeo neutro, para comparar. (ACES de three.js multiplica la exposición por 1/0,6; el neutro no.)
if (fotosActivas) {
  renderer.toneMappingExposure = Number(PARAMS0.get('exp') || 1.05);
  if (PARAMS0.get('tono') === 'neutro') renderer.toneMapping = THREE.NeutralToneMapping;
  else {
    const propia = /vec3 CustomToneMapping\( vec3 color \) \{[^}]*\}/;
    if (propia.test(THREE.ShaderChunk.tonemapping_pars_fragment)) {
      THREE.ShaderChunk.tonemapping_pars_fragment = THREE.ShaderChunk.tonemapping_pars_fragment.replace(propia,
        'vec3 CustomToneMapping( vec3 color ) { return mix( NeutralToneMapping( color ), ACESFilmicToneMapping( color * 0.78 ), 0.6 ); }');
      renderer.toneMapping = THREE.CustomToneMapping;
    } else renderer.toneMapping = THREE.NeutralToneMapping;
  }
}
app.locomotion.enabled = true; app.locomotion.speed = 4; app.locomotion.fly = false;
// El sol va a la altura que tiene en la fotografía del cielo (assets/hdri/cielo.json), para que las sombras coincidan con él
const SOL = { elevacion: 47.9, azimut: 205 };
const sky = createSky(scene, renderer, { elevation: SOL.elevacion, azimuth: SOL.azimut, turbidity: 3.2, rayleigh: 1.2, sunIntensity: 4.6, fogDensity: 0.0016 });
// Relleno mínimo: con cielo despejado la sombra es bastante más oscura que lo asoleado, y eso da el volumen
scene.add(new THREE.HemisphereLight(0xcfe0f5, 0x6d6a55, 0.08));
// El cielo físico es muy brillante como luz ambiental: se atenúa para que los materiales conserven su color
scene.environmentIntensity = 0.28;
// Con texturas fotográficas, el fondo, la luz ambiental y los reflejos vienen de una misma fotografía de 360° de un cielo
// despejado con cúmulos (Poly Haven, CC0). El cielo calculado queda de respaldo mientras la foto carga.
const GAFAS = /OculusBrowser|Quest|Pico/i.test(navigator.userAgent);
if (fotosActivas) {
  cieloFotografico({ scene, renderer, sky, azimut: SOL.azimut, intensidad: AMBIENTE_HDR, exposicion: renderer.toneMappingExposure, ligero: GAFAS })
    .catch((e) => console.warn('Sin cielo fotográfico:', e));
}

// Sombras del sol: en el computador el mapa tiene el doble de resolución (sombras nítidas de personas y herramientas); las
// gafas autónomas conservan el tamaño que les permite mantener los cuadros por segundo. sombra=N fuerza un tamaño.
const LADO_SOMBRA = Math.min(renderer.capabilities.maxTextureSize, Number(PARAMS0.get('sombra')) || (GAFAS ? 2048 : 4096));

// ------------------------------------------------------------------ terreno
const noise = new ImprovedNoise();
const sstep = (a, b, v) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
const SITE = { x: 10, z: 10, r: 150 };
function sueloH(x, z) {
  const d = Math.hypot(x - SITE.x, z - SITE.z);
  const k = sstep(SITE.r, SITE.r + 120, d) * (1 - sstep(0, 1, roadMask(x, z)));
  const n = noise.noise(x / 90, 0.3, z / 90) * 0.6 + noise.noise(x / 35, 2.1, z / 35) * 0.25;
  return k * (6 + n * 14) + (1 - k) * n * 0.25 * sstep(SITE.r - 40, SITE.r, d);
}
// Corredores de los caminos de la estación de autos (para no poner árboles ni cerros encima)
function roadMask(x, z) {
  const a = LAYOUT.find((l) => l.id === 'autos').pos;
  const enX = Math.abs(z - a[1]) < 14 && x < a[0] + 40 && x > a[0] - 300;
  const enZ = Math.abs(x - a[0]) < 14 && z > a[1] - 260 && z < a[1] + 40;
  return enX || enZ ? 1 : 0;
}
// Perímetro del cerco de la obra (x, z). El portón queda en el tramo noreste, hacia el cruce de los caminos.
const CERCO = [[-96, -24], [-84, -58], [-58, -76], [-10, -80], [40, -80], [76, -68], [96, -36], [100, 20], [94, 56], [76, 80], [36, 92], [-20, 92], [-62, 80], [-90, 52], [-100, 14]];
// Distancia con signo al cerco: negativa dentro de la obra
function distCerco(x, z) {
  let dmin = Infinity, dentro = false;
  for (let i = 0, j = CERCO.length - 1; i < CERCO.length; j = i++) {
    const [xi, zi] = CERCO[i], [xj, zj] = CERCO[j];
    if ((zi > z) !== (zj > z) && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) dentro = !dentro;
    const dx = xj - xi, dz = zj - zi, t = Math.min(1, Math.max(0, ((x - xi) * dx + (z - zi) * dz) / (dx * dx + dz * dz)));
    dmin = Math.min(dmin, Math.hypot(x - xi - t * dx, z - zi - t * dz));
  }
  return dentro ? -dmin : dmin;
}
const G = 760, GS = 160;
const gGeo = new THREE.PlaneGeometry(G, G, GS, GS);
gGeo.rotateX(-Math.PI / 2); gGeo.translate(SITE.x + 40, 0, SITE.z);
{
  const pos = gGeo.attributes.position, col = new Float32Array(pos.count * 3), mezcla = new Float32Array(pos.count);
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), z = pos.getZ(i), h = sueloH(x, z);
    pos.setY(i, h);
    const n = noise.noise(x / 25, 5.1, z / 25) * 0.5 + 0.5, dry = sstep(0.55, 0.85, noise.noise(x / 60, 9.3, z / 60) * 0.5 + 0.5);
    const obra = (1 - sstep(-16, -3, distCerco(x, z))) * (0.86 + 0.14 * n); // la obra tiene tierra apisonada y pasto ralo junto al cerco
    mezcla[i] = obra;
    if (fotosActivas) {
      // con texturas fotográficas el color de vértice solo matiza: pasto más seco en algunas zonas
      col[i * 3] = 0.95 + 0.1 * n + dry * 0.04; col[i * 3 + 1] = 0.96 + 0.08 * n; col[i * 3 + 2] = 0.94 + 0.06 * n - dry * 0.04;
    } else {
      let r = 0.2 + 0.1 * n + dry * 0.12, g = 0.31 + 0.13 * n + dry * 0.04, b = 0.1 + 0.05 * n;
      r = r * (1 - obra * 0.55) + 0.42 * obra * 0.55; g = g * (1 - obra * 0.55) + 0.38 * obra * 0.55; b = b * (1 - obra * 0.55) + 0.3 * obra * 0.55;
      col[i * 3] = r * 0.9; col[i * 3 + 1] = g * 0.95; col[i * 3 + 2] = b * 0.85;
    }
  }
  gGeo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  gGeo.setAttribute('aObra', new THREE.BufferAttribute(mezcla, 1));
  gGeo.computeVertexNormals();
}
const gravelN = makeSurface('gravel', { size: 256, seed: 3, repeat: [G / 4, G / 4], roughness: false }).normalMap;
function grayDetail(rep) {
  const size = 256, f = fbm(size, 6, 5, 4);
  const c = document.createElement('canvas'); c.width = c.height = size;
  const g = c.getContext('2d'), img = g.createImageData(size, size);
  for (let i = 0; i < f.length; i++) { const v = 150 + f[i] * 105; img.data[i * 4] = img.data[i * 4 + 1] = img.data[i * 4 + 2] = v; img.data[i * 4 + 3] = 255; }
  g.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.repeat.set(rep, rep); t.anisotropy = 4;
  return t;
}
// Terreno con texturas fotográficas: pasto fuera de la obra y tierra apisonada dentro, muestreadas en coordenadas del mundo a
// dos escalas que se mezclan con la distancia, con variación de tono a gran escala para que no se note la repetición.
function materialTerreno() {
  const mat = new THREE.MeshStandardMaterial({
    vertexColors: true, roughness: 1, map: fotoTex('grass', 'color', true), normalMap: fotoTex('grass', 'normal', false),
    roughnessMap: fotoTex('grass', 'orm', false), aoMap: fotoTex('grass', 'orm', false), aoMapIntensity: 0.7, normalScale: new THREE.Vector2(0.9, 0.9),
  });
  const macro = (() => {
    const S = 256, a = fbm(S, 4, 5, 71), b = fbm(S, 9, 4, 72);
    const c = document.createElement('canvas'); c.width = c.height = S;
    const g = c.getContext('2d'), img = g.createImageData(S, S);
    for (let i = 0; i < a.length; i++) { img.data[i * 4] = a[i] * 255; img.data[i * 4 + 1] = b[i] * 255; img.data[i * 4 + 2] = 0; img.data[i * 4 + 3] = 255; }
    g.putImageData(img, 0, 0);
    const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.NoColorSpace;
    return t;
  })();
  const U = {
    tPastoC: { value: mat.map }, tPastoN: { value: mat.normalMap }, tPastoO: { value: mat.roughnessMap },
    tTierraC: { value: fotoTex('obra', 'color', true) }, tTierraN: { value: fotoTex('obra', 'normal', false) }, tTierraO: { value: fotoTex('obra', 'orm', false) },
    tMacro: { value: macro },
  };
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, U);
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float aObra;\nvarying float vObra;\nvarying vec2 vMundo;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvObra = aObra;\nvMundo = (modelMatrix * vec4(transformed, 1.0)).xz;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>
uniform sampler2D tPastoC, tPastoN, tPastoO, tTierraC, tTierraN, tTierraO, tMacro;
varying float vObra;
varying vec2 vMundo;
vec4 dosEscalas(sampler2D t, vec2 a, vec2 b, float k) { return mix(texture2D(t, a), texture2D(t, b), k); }`)
      .replace('#include <map_fragment>', `
vec2 pm = vec2(vMundo.x, -vMundo.y);
float dist = length(vMundo - cameraPosition.xz);
vec4 mac = texture2D(tMacro, pm / 160.0), mac2 = texture2D(tMacro, pm / 41.0 + 0.37);
float lejos = clamp(smoothstep(10.0, 48.0, dist) + (mac2.g - 0.5) * 0.5, 0.0, 1.0);
vec2 uA = pm / 2.4, uB = mat2(0.8, -0.6, 0.6, 0.8) * pm / 8.5 + 0.21;
float ob = smoothstep(0.32, 0.68, vObra + (mac2.r - 0.5) * 0.55);
// dentro de la obra hay pasto pisado y manchones de tierra apisonada; afuera, pasto con zonas algo más secas
float mz = ob * smoothstep(0.5, 0.72, mac2.r * 0.55 + mac.g * 0.45);
vec3 cP = dosEscalas(tPastoC, uA, uB, lejos).rgb, cT = dosEscalas(tTierraC, uA * 1.1, uB * 1.1, lejos).rgb;
vec4 oP = dosEscalas(tPastoO, uA, uB, lejos), oT = dosEscalas(tTierraO, uA * 1.1, uB * 1.1, lejos);
vec3 pasto = cP * mix(vec3(1.0, 0.97, 0.8), vec3(0.84, 0.83, 0.74), ob);
vec3 alb = mix(pasto, cT * vec3(0.62, 0.58, 0.6), mz);
alb *= 0.8 + 0.4 * mac.r;
alb = mix(alb, alb * vec3(1.1, 1.03, 0.8), smoothstep(0.6, 0.9, mac.g) * (1.0 - mz) * 0.3);
diffuseColor.rgb *= alb;
vec4 ormMezcla = mix(oP, oT, mz);`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = clamp(roughness * mix(ormMezcla.g * 2.8, ormMezcla.g * 1.7, mz), 0.55, 1.0);')
      .replace('#include <normal_fragment_maps>', `
vec3 nP = dosEscalas(tPastoN, uA, uB, lejos).xyz * 2.0 - 1.0, nT = dosEscalas(tTierraN, uA * 1.1, uB * 1.1, lejos).xyz * 2.0 - 1.0;
vec3 mapN = normalize(mix(nP, nT, mz));
mapN.xy *= normalScale * (1.0 - 0.6 * lejos);
normal = normalize(tbn * mapN);`)
      .replace('texture2D( aoMap, vAoMapUv ).r', 'ormMezcla.r');
  };
  mat.customProgramCacheKey = () => 'terreno-v2';
  return mat;
}
const ground = new THREE.Mesh(gGeo, fotosActivas ? materialTerreno()
  : new THREE.MeshStandardMaterial({ vertexColors: true, map: grayDetail(G / 7), normalMap: gravelN, normalScale: new THREE.Vector2(0.45, 0.45), roughness: 1 }));
ground.receiveShadow = true;
scene.add(ground);
// Más allá del terreno detallado los cerros siguen hasta perderse en la bruma: una malla gruesa cuyas líneas calzan con el
// borde del terreno (por dentro queda hundida, para no asomar entre las lomas). Sin ella, desde lo alto se vería dónde termina.
// Es un disco de 1,4 km de radio: a esa distancia la bruma ya lo oculta, y así queda lejos del valle del río a escala real,
// que está a 2,4 km de la obra y tiene su propio suelo.
{
  const CELDA = G / 12, N = 44, RADIO = 1380, geo = new THREE.PlaneGeometry(CELDA * N, CELDA * N, N, N);
  geo.rotateX(-Math.PI / 2); geo.translate(SITE.x + 40, 0, SITE.z);
  const pos = geo.attributes.position, col = new Float32Array(pos.count * 3);
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), z = pos.getZ(i);
    pos.setY(i, sueloH(x, z));
    const n = noise.noise(x / 260, 3.3, z / 260) * 0.5 + 0.5, m = noise.noise(x / 90, 7.7, z / 90) * 0.5 + 0.5;
    col[i * 3] = 0.105 + 0.06 * n + 0.02 * m; col[i * 3 + 1] = 0.15 + 0.035 * n + 0.02 * m; col[i * 3 + 2] = 0.04 + 0.012 * n;
  }
  geo.computeVertexNormals();
  for (let i = 0; i < pos.count; i++) {
    const dx = Math.abs(pos.getX(i) - (SITE.x + 40)), dz = Math.abs(pos.getZ(i) - SITE.z), d = Math.max(dx, dz) - G / 2;
    if (d < -1) pos.setY(i, pos.getY(i) - 30); else if (d < 1) pos.setY(i, pos.getY(i) - 0.4);
  }
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const indices = [];
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    if (Math.hypot((i + 0.5 - N / 2) * CELDA, (j + 0.5 - N / 2) * CELDA) > RADIO) continue;
    const a = j * (N + 1) + i, b = a + 1, c = a + N + 1, d = c + 1;
    indices.push(a, c, b, b, c, d);
  }
  geo.setIndex(indices);
  const lejano = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 0 }));
  lejano.name = 'terreno-lejano'; lejano.matrixAutoUpdate = false;
  scene.add(lejano);
  // Bajo todo, un llano que llega al horizonte: al volar sobre el valle del río no queda un vacío entre el valle y la obra
  const llano = new THREE.Mesh(new THREE.PlaneGeometry(40000, 40000), new THREE.MeshStandardMaterial({ color: new THREE.Color(0.125, 0.165, 0.045), roughness: 1, metalness: 0 }));
  llano.rotation.x = -Math.PI / 2; llano.position.set(SITE.x + 40, -25, SITE.z);
  llano.name = 'llano-lejano'; llano.updateMatrix(); llano.matrixAutoUpdate = false;
  scene.add(llano);
}

// Senderos de grava desde la plaza a cada estación cercana: una sola malla con bordes irregulares. Nacen en el borde de la
// losa (si partieran del centro, con tantas estaciones la taparían entera) y ahí los reúne un anillo de la misma grava
const SENDEROS = [];
{
  const partes = [], S0 = 6.7;
  {
    const N = 96, pos = [], uv = [], idx = [];
    for (let i = 0; i <= N; i++) {
      const a = (i / N) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a);
      for (const r of [S0, 9.3 + noise.noise(c * 2.1, s * 2.1, 4.4) * 0.7 + noise.noise(c * 9, s * 9, 1.4) * 0.2]) { pos.push(c * r, 0.02, s * r); uv.push((c * r) / 2.4, (s * r) / 3); }
      if (i) { const b = (i - 1) * 2; idx.push(b, b + 2, b + 1, b + 1, b + 2, b + 3); }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(pos.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3)); g.setIndex(idx);
    partes.push(g);
  }
  for (const l of LAYOUT) {
    if (l.id === 'autos') continue;
    const L = Math.hypot(l.pos[0], l.pos[1]);
    if (L - 6 < 4) continue;
    const ux = l.pos[0] / L, uz = l.pos[1] / L, n = Math.ceil(L - 3 - S0);
    SENDEROS.push({ id: l.id, ux, uz, s0: 3, s1: L - 3, L });
    const pos = [], uv = [], idx = [];
    for (let k = 0; k <= n; k++) {
      const s = S0 + ((L - 3 - S0) * k) / n;
      for (const lado of [-1, 1]) {
        const w = 1.2 + noise.noise(s / 2.3, lado * 3.7, L) * 0.3 + noise.noise(s / 0.7, lado * 5.1, L) * 0.08;
        pos.push(ux * s - uz * w * lado, 0.02, uz * s + ux * w * lado);
        uv.push((lado * w) / 2.4 + 0.5, s / 3);
      }
      if (k) { const a = (k - 1) * 2; idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(idx); g.computeVertexNormals();
    if (g.attributes.normal.getY(0) < 0) { const ix = g.index; for (let i = 0; i < ix.count; i += 3) { const t = ix.getX(i + 1); ix.setX(i + 1, ix.getX(i + 2)); ix.setX(i + 2, t); } g.computeVertexNormals(); }
    partes.push(g);
  }
  const pathMat = surfaceMaterial('gravel', { size: 256, seed: 8, repeat: [1, 1], color: 0x9a907f, roughness: 1, normalScale: 0.6 });
  pathMat.polygonOffset = true; pathMat.polygonOffsetFactor = -2;
  const senderos = new THREE.Mesh(mergeGeometries(partes), pathMat);
  senderos.receiveShadow = true;
  scene.add(senderos);
}
// Plaza de inicio: losa de hormigón con juntas de dilatación y manchas
{
  const S = 1024, c = document.createElement('canvas'); c.width = c.height = S;
  const g = c.getContext('2d'), f = fbm(S, 6, 5, 12), img = g.createImageData(S, S);
  for (let i = 0; i < f.length; i++) { const v = 182 + (f[i] - 0.5) * 60; img.data[i * 4] = v; img.data[i * 4 + 1] = v * 0.985; img.data[i * 4 + 2] = v * 0.95; img.data[i * 4 + 3] = 255; }
  g.putImageData(img, 0, 0);
  const rng = mulberry32(14);
  for (let i = 0; i < 9; i++) {
    const x = S * (0.15 + 0.7 * rng()), y = S * (0.15 + 0.7 * rng()), r = 36 + rng() * 100, gr = g.createRadialGradient(x, y, 0, x, y, r);
    gr.addColorStop(0, `rgba(70,62,52,${0.08 + rng() * 0.1})`); gr.addColorStop(1, 'rgba(70,62,52,0)'); g.fillStyle = gr; g.fillRect(x - r, y - r, 2 * r, 2 * r);
  }
  g.strokeStyle = 'rgba(55,52,48,0.75)'; g.lineWidth = 2.6;
  for (const r of [0.18, 0.36]) { g.beginPath(); g.arc(S / 2, S / 2, S * r, 0, Math.PI * 2); g.stroke(); }
  for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2 + 0.13; g.beginPath(); g.moveTo(S / 2 + Math.cos(a) * S * 0.18, S / 2 + Math.sin(a) * S * 0.18); g.lineTo(S / 2 + Math.cos(a) * S * 0.5, S / 2 + Math.sin(a) * S * 0.5); g.stroke(); }
  g.strokeStyle = 'rgba(60,56,50,0.5)'; g.lineWidth = 12; g.beginPath(); g.arc(S / 2, S / 2, S * 0.493, 0, Math.PI * 2); g.stroke();
  const mapa = new THREE.CanvasTexture(c); mapa.colorSpace = THREE.SRGBColorSpace; mapa.anisotropy = 4;
  const mat = surfaceMaterial('concrete', { size: 256, seed: 5, repeat: [4, 4], color: 0xffffff, roughness: 1, normalScale: 0.5 });
  mat.map = mapa; mat.color.setRGB(0.5, 0.49, 0.47);
  mat.polygonOffset = true; mat.polygonOffsetFactor = -4; mat.polygonOffsetUnits = -4; // siempre sobre la grava
  if (fotosActivas) {
    // grano del hormigón fotografiado, mezclado con las juntas y las manchas
    const foto = new Image();
    foto.onload = () => { const p = S / 5; g.globalCompositeOperation = 'overlay'; for (let i = 0; i < 5; i++) for (let j = 0; j < 5; j++) g.drawImage(foto, i * p, j * p, p + 0.5, p + 0.5); g.globalCompositeOperation = 'source-over'; mapa.needsUpdate = true; };
    foto.src = new URL('../assets/texturas/concrete/color.jpg', import.meta.url).href;
  }
  const plaza = new THREE.Mesh(new THREE.CircleGeometry(7, 72), mat);
  plaza.rotation.x = -Math.PI / 2; plaza.position.y = 0.03; plaza.receiveShadow = true; scene.add(plaza);
}

// ------------------------------------------------------------------ estaciones
const kit = crearKit(app);
kit.sueloH = sueloH;
const estaciones = [];
const grupoDe = new Map();

function aMundo(est, v) { return new THREE.Vector3(...v).applyMatrix4(est.grupo.matrixWorld); }

// Parámetros de la dirección para revisar una estación: solo=1 carga únicamente la estación pedida (sin estación, ninguna),
// ui=0 oculta la interfaz, cam=x,y,z y mira=x,y,z ubican la cámara en coordenadas de la estación (sin estación, del mundo),
// vr=1 pone la cámara donde queda la persona en VR y aplica las distancias de visibilidad de VR, info=1 muestra las llamadas
// de dibujo y los triángulos del último cuadro y rev=caminar:t deja a las personas que caminan detenidas en el instante t.
const PARAMS = new URLSearchParams(location.search);
const VR_REVISION = PARAMS.get('vr') === '1';
const enVR = () => renderer.xr.isPresenting || VR_REVISION;

const SOLO = PARAMS.get('solo') === '1';
// En las gafas autónomas la página se abre primero en un navegador plano: ahí las estaciones se construyen al ir a ellas,
// sin adelantar trabajo en segundo plano, para ahorrar memoria y batería.
const EN_GAFAS = /OculusBrowser|Quest|Pico/i.test(navigator.userAgent);
const esperar = (ms) => new Promise((r) => setTimeout(r, ms));

// 1) Se importan los módulos de todas las estaciones (es rápido): con ellos ya hay títulos para los menús y carteles.
async function importarEstaciones() {
  const lista = LAYOUT.filter((l) => !SOLO || l.id === PARAMS.get('estacion'));
  const modulos = await Promise.all(lista.map((l) => import(`./estaciones/${l.id}.js`).then((m) => m.default, (err) => ({ error: err }))));
  lista.forEach((l, n) => {
    const grupo = new THREE.Group();
    grupo.position.set(l.pos[0], 0, l.pos[1]);
    grupo.rotation.y = l.yaw;
    scene.add(grupo);
    grupo.updateMatrixWorld(true);
    const est = { id: l.id, layout: l, grupo, def: null, api: null, error: null, construida: false, graficos: [] };
    est.habilitado = () => grupo.visible;
    est.activa = () => activa === est;
    const mod = modulos[n];
    if (!mod || mod.error) { console.error('Estación', l.id, mod?.error); est.error = mod?.error || new Error('sin módulo'); est.def = { id: l.id, titulo: l.id, etiqueta: '', resumen: '' }; }
    else est.def = mod;
    // cartel con el nombre, visible desde lejos (se oculta mientras hay una estación abierta)
    const nombre = kit.etiqueta(est.def.titulo || l.id, 0.55, { bg: 'rgba(255,179,71,0.92)', color: '#1a1206' });
    nombre.position.set(0, 4.2, 0).applyMatrix4(grupo.matrixWorld);
    nombre.userData.cartel = true;
    scene.add(nombre);
    est.cartel = nombre;
    estaciones.push(est);
    grupoDe.set(l.id, est);
  });
}

// 2) Cada estación se construye cuando hace falta: la pedida en la dirección antes de mostrar la obra, las demás de a una
// en segundo plano (la más cercana primero) y, en realidad virtual, al acercarse o al elegirla en el menú.
function construirEstacion(est) {
  if (!est || est.construida) return est;
  est.construida = true;
  lucesEnLaminas(est.grupo);
  const t0 = performance.now();
  if (!est.error) {
    try {
      est.api = est.def.crear(kit, est) || {};
      for (const p of est.api.paneles || []) p.update(performance.now());
      ambientar(est.id, est.grupo, sueloH);
    } catch (err) {
      console.error('Estación', est.id, err);
      est.error = err;
    }
  }
  if (est.error) {
    const cartel = kit.etiqueta(`Estación «${est.id}» en construcción`, 0.5);
    cartel.position.set(0, 2, 0); est.grupo.add(cartel);
    est.api = { vista: { escritorio: { camara: [0, 4, 10], objetivo: [0, 1, 0] }, vr: { pos: [0, 0, 6], yaw: 0 } } };
  }
  est.cartel.position.set(0, est.api.alturaCartel ?? 4.2, 0).applyMatrix4(est.grupo.matrixWorld);
  est.cartel.visible = !activa;
  // gráficos de la estación: en el escritorio se dibujan en su propio recuadro, junto al panel
  est.graficos = [];
  est.grupo.traverse((o) => { if (o.userData.tipo === 'grafico') est.graficos.push(o); });
  if (!est.error) { acomodarVR(est); est.acomodarVR = (v) => acomodarVR(est, v); prepararTableros(est); }
  // Las mallas sin normales (cotas, arcos y triángulos dibujados a mano) reciben una normal fija: la oclusión ambiental
  // dibuja las normales de toda la escena y una normal ausente la vuelve negra.
  est.grupo.traverse((o) => {
    const geo = o.isMesh && o.geometry, pos = geo && geo.attributes.position;
    if (!pos || geo.attributes.normal) return;
    const n = new Float32Array(pos.count * 3);
    for (let i = 2; i < n.length; i += 3) n[i] = 1;
    geo.setAttribute('normal', new THREE.BufferAttribute(n, 3));
  });
  // los objetos pequeños no proyectan sombra (ahorra llamadas de dibujo en el paso de sombras)
  const esfera = new THREE.Sphere(), escala = new THREE.Vector3();
  est.grupo.updateMatrixWorld(true);
  est.grupo.traverse((o) => {
    if (!o.isMesh || !o.castShadow || o.isInstancedMesh || !o.geometry) return;
    if (!o.geometry.boundingSphere) o.geometry.computeBoundingSphere();
    o.getWorldScale(escala);
    if (o.geometry.boundingSphere.radius * Math.max(escala.x, escala.y, escala.z) < 0.12) o.castShadow = false;
  });
  void esfera;
  sincronizarCapas(est);
  est.msConstruccion = Math.round(performance.now() - t0);
  return est;
}
// en el escritorio, antes de ir a una estación aún sin construir se muestra el aviso de carga un instante
async function asegurar(est) {
  if (!est || est.construida) return est;
  if (!renderer.xr.isPresenting) { loading(`${tr('Construyendo')} «${tr(est.def.titulo)}»…`); await ceder(); }
  construirEstacion(est);
  if (!renderer.xr.isPresenting) loading(null);
  return est;
}
// avance de la construcción en segundo plano, en una ficha discreta sobre la escena
function mostrarAvance() {
  let el = $('avance');
  const total = estaciones.length, listas = estaciones.filter((e) => e.construida).length;
  if (listas >= total) { el?.remove(); return; }
  if (!el) { el = document.createElement('p'); el.id = 'avance'; el.setAttribute('aria-live', 'polite'); $('escena').appendChild(el); }
  el.textContent = tr('Preparando las estaciones') + ` · ${listas}/${total}`;
}
let enSegundoPlano = false;
async function construirEnSegundoPlano() {
  if (enSegundoPlano) return;
  enSegundoPlano = true;
  for (;;) {
    const pend = estaciones.filter((e) => !e.construida);
    if (!pend.length) break;
    if (EN_GAFAS || renderer.xr.isPresenting) { $('avance')?.remove(); await esperar(1500); continue; }
    camera.getWorldPosition(tmp);
    pend.sort((a, b) => a.grupo.position.distanceToSquared(tmp) - b.grupo.position.distanceToSquared(tmp));
    mostrarAvance();
    await esperar(80);
    if (!pend[0].construida) construirEstacion(pend[0]);
  }
  mostrarAvance();
  enSegundoPlano = false;
}

// ------------------------------------------------------------------ tableros que se mueven con los mandos
// Bajo cada panel, gráfico y menú hay un asa (como las ventanas de las gafas). Se toma con el gatillo sobre el asa o con
// el botón lateral apuntando a cualquier parte del tablero; mientras se sostiene, el joystick lo acerca o agranda.
const asas = [];
function ponerAsa(tablero, ag, x, yBorde, ancho, capa) {
  const w = Math.min(0.34, Math.max(0.14, ancho * 0.3)), h = 0.022, r = h / 2;
  const forma = new THREE.Shape();
  forma.moveTo(-w / 2 + r, -r); forma.lineTo(w / 2 - r, -r); forma.absarc(w / 2 - r, 0, r, -Math.PI / 2, Math.PI / 2, false);
  forma.lineTo(-w / 2 + r, r); forma.absarc(-w / 2 + r, 0, r, Math.PI / 2, (3 * Math.PI) / 2, false);
  const mat = new THREE.MeshBasicMaterial({ color: 0xdfe8f2, transparent: true, opacity: 0.6, toneMapped: false, depthWrite: false, side: THREE.DoubleSide });
  const pastilla = new THREE.Mesh(new THREE.ShapeGeometry(forma, 6), mat);
  pastilla.position.set(x, yBorde - 0.04, 0.004);
  pastilla.renderOrder = 14;
  pastilla.layers.set(capa);
  pastilla.visible = renderer.xr.isPresenting || VR_REVISION;
  // zona de toque más grande que la pastilla: no se dibuja, solo recibe el rayo
  const zona = new THREE.Mesh(new THREE.PlaneGeometry(w + 0.08, 0.075), mat);
  zona.position.copy(pastilla.position);
  zona.visible = false;
  zona.layers.set(capa);
  tablero.add(pastilla, zona);
  const marcar = (on) => { mat.opacity = on ? 0.98 : 0.6; mat.color.set(on ? 0xffb347 : 0xdfe8f2); };
  ag.alAgarrar = () => marcar(true);
  ag.alSoltar = () => marcar(false);
  input.asa(zona, ag, { alEntrar: () => marcar(true), alSalir: () => { if (!ag.sostenido) marcar(false); } });
  asas.push(pastilla);
}
function prepararTableros(est) {
  const enXR = () => renderer.xr.isPresenting && est.grupo.visible;
  for (const pn of est.api.paneles || []) {
    const ag = input.agarrable(pn.mesh, { zonas: [pn.mesh], enabled: enXR });
    ponerAsa(pn.mesh, ag, 0, -pn.height / 2, pn.width, CAPA_PANEL);
  }
  for (const g of est.graficos) {
    const f = g.userData.fondo, prm = f.geometry.parameters;
    const ag = input.agarrable(g, { zonas: [f], enabled: enXR });
    ponerAsa(g, ag, f.position.x, f.position.y - prm.height / 2, prm.width, CAPA_GRAF);
  }
}
// vuelve a dejar los tableros de la estación abierta y el menú donde estaban al comienzo
function recolocarTableros() {
  if (activa?.acomodarVR) activa.acomodarVR(activa.api.vistaVR?.() || null);
  if (menuVR) { menuVR.mesh.position.copy(MENU_POS); menuVR.mesh.rotation.copy(MENU_ROT); menuVR.mesh.scale.setScalar(1); }
}

// En realidad virtual, el panel queda abajo a la izquierda y el gráfico abajo a la derecha de quien mira, inclinados hacia
// sus ojos, a unos 42° del centro. Así el centro de la vista queda libre para la escena y sus rótulos en todas las estaciones.
function acomodarVR(est, vista = null) {
  const v = vista || est.api.vista.vr;
  const yaw = v.yaw || 0, base = new THREE.Vector3(v.pos[0], (v.pos[1] || 0), v.pos[2]);
  const adelante = new THREE.Vector3(-Math.sin(yaw), 0, -Math.cos(yaw)), izquierda = new THREE.Vector3(-Math.cos(yaw), 0, Math.sin(yaw));
  // una estación puede abrir más el ángulo o subir la altura si su escena ocupa los costados bajos (api.laminaVR)
  const L = { angulo: 47, distancia: 1.3, escala: 0.78, altura: 1.02, ...(est.api.laminaVR || {}) };
  const poner = (obj, lado, ancho, alto, centro) => {
    est.grupo.attach(obj);
    const a = THREE.MathUtils.degToRad(L.angulo), d = L.distancia, k = L.escala;
    const p = base.clone().addScaledVector(adelante, d * Math.cos(a)).addScaledVector(izquierda, lado * d * Math.sin(a));
    const giro = yaw + lado * a;           // de frente a la persona
    obj.rotation.set(0, 0, 0); obj.quaternion.setFromEuler(new THREE.Euler(-0.38, giro, 0, 'YXZ'));
    obj.scale.setScalar(k);
    // la posición indicada es la del centro del objeto, que queda bajo la línea de los ojos
    const c = centro.clone().multiplyScalar(k).applyQuaternion(obj.quaternion);
    obj.position.copy(p).add(new THREE.Vector3(0, L.altura, 0)).sub(c);
    void ancho; void alto;
  };
  const paneles = est.api.paneles || [];
  paneles.forEach((pn, i) => poner(pn.mesh, 1, pn.width, pn.height, new THREE.Vector3(0, i * -(pn.height + 0.05), 0)));
  est.graficos.forEach((g, i) => {
    const f = g.userData.fondo;
    poner(g, -1, f.geometry.parameters.width, f.geometry.parameters.height, f.position.clone().add(new THREE.Vector3(0, i * (f.geometry.parameters.height + 0.05), 0)));
  });
}

// ------------------------------------------------------------------ navegación
let activa = null;
let vuelo = null; // animación de cámara en escritorio
async function irA(est) {
  if (est && !est.construida) await asegurar(est);
  if (activa && activa !== est) { try { activa.api?.alSalir?.(); } catch (err) { console.error(activa.id, err); } }
  activa = est;
  const v = est ? est.api.vista : null;
  if (renderer.xr.isPresenting) {
    if (est) {
      const p = aMundo(est, v.vr.pos);
      app.teleportRig([p.x, sueloH(p.x, p.z) + (v.vr.pos[1] || 0), p.z], est.layout.yaw + (v.vr.yaw || 0));
    } else app.teleportRig([PLAZA.pos[0], 0, PLAZA.pos[1] + 3], 0);
  } else {
    const cam = est ? aMundo(est, v.escritorio.camara) : new THREE.Vector3(0, 1.7, 8);
    const obj = est ? aMundo(est, v.escritorio.objetivo) : new THREE.Vector3(0, 1.4, -6);
    vuelo = { t: 0, dur: 1.1, c0: camera.position.clone(), o0: orbit.target.clone(), c1: cam, o1: obj };
  }
  construirControles();
  actualizarHud();
  marcarMenu();
  montarLamina();
  for (const e of estaciones) if (e.cartel) e.cartel.visible = !est;
  menuVR?.invalidate();
  narrar(est);
  const url = new URL(location.href);
  if (est) url.searchParams.set('estacion', est.id); else url.searchParams.delete('estacion');
  history.replaceState(null, '', url);
}

// ------------------------------------------------------------------ narración en audio de cada escena
const SIN_NARRACION = PARAMS0.get('ui') === '0' || PARAMS0.get('narracion') === '0';
const narrador = crearNarrador({
  // la narración en español está en assets/audio; las de inglés y portugués, en assets/audio/en y assets/audio/pt
  base: new URL(`../assets/audio/${IDIOMA === 'es' ? '' : IDIOMA + '/'}`, import.meta.url).href,
  alTexto: (t) => { const el = $('subtitulo'); if (el) { el.textContent = t; el.hidden = !t || !subtitulosVisibles(); } },
  alEstado: () => { actualizarBotonesNarracion(); menuVR?.invalidate?.(); },
});
const subtitulosVisibles = () => !renderer.xr.isPresenting;
function narrar(est) { if (!SIN_NARRACION) narrador.reproducir(est ? est.api?.narracion?.() || est.id : 'obra'); }
function actualizarBotonesNarracion() {
  const b = $('btn-narracion');
  if (b) { b.textContent = tr(narrador.activo() ? 'Narración: sí' : 'Narración: no'); b.setAttribute('aria-pressed', String(narrador.activo())); }
}
kit.narrar = (id) => { if (!SIN_NARRACION) narrador.reproducir(id); };

// ------------------------------------------------------------------ menú en VR (sujeto al usuario)
// Dos columnas (optimización y razón de cambio) en el orden de la guía, la plaza arriba y, abajo, la narración y el botón
// que devuelve los tableros a su lugar. El menú también se puede tomar y mover con los mandos.
let menuVR = null;
// El menú va a la izquierda, a 112° de la vista y a 1 m, bajo la línea de los ojos e inclinado hacia ellos. Los paneles de
// las estaciones llegan hasta unos 92° a la izquierda (autos y río), así que el menú no tapa ninguno al entrar.
const MENU_ANG = THREE.MathUtils.degToRad(112);
const MENU_POS = new THREE.Vector3(-Math.sin(MENU_ANG), 0.7, -Math.cos(MENU_ANG)), MENU_ROT = new THREE.Euler(-0.62, MENU_ANG, 0.0, 'YXZ');
function crearMenuVR() {
  const PPM = 760, W = Math.round(0.84 * PPM);
  const col = { optimizacion: [], razon: [] };
  for (const est of [...estaciones].sort((a, b) => ordenGuia(a) - ordenGuia(b))) (col[est.def.tipo] || col.optimizacion).push(est);
  const filas = Math.max(1, col.optimizacion.length, col.razon.length);
  // con muchas estaciones las filas se juntan, para que el menú no pase de un metro de alto
  const m = 30, gap = 18, cw = (W - 2 * m - gap) / 2, bh = filas > 9 ? 34 : 40, paso = filas > 9 ? 39 : 47, y0 = 178;
  const yb = y0 + filas * paso + 12, H = Math.round(yb + bh + 86);
  const widgets = [{ type: 'toggle', id: 'plaza', x: m, y: 92, w: W - 2 * m, h: bh, fontScale: 0.42, label: 'Plaza de inicio', get: () => activa === null, set: () => irA(null) }];
  ['optimizacion', 'razon'].forEach((tipo, c) => col[tipo].forEach((est, i) => widgets.push({
    type: 'toggle', id: 'e-' + est.id, x: m + c * (cw + gap), y: y0 + i * paso, w: cw, h: bh, fontScale: 0.38,
    label: () => est.def.titulo || est.id, get: () => activa === est, set: () => irA(est),
  })));
  const bw = (W - 2 * m - 2 * gap) / 3;
  widgets.push(
    { type: 'toggle', id: 'narr', x: m, y: yb, w: bw, h: bh, fontScale: 0.38, label: () => (narrador.activo() ? 'Narración: sí' : 'Narración: no'), get: () => narrador.activo(), set: () => narrador.setActivo(!narrador.activo()) },
    { type: 'button', id: 'rep', x: m + bw + gap, y: yb, w: bw, h: bh, fontScale: 0.38, label: 'Repetir', onClick: () => narrador.repetir() },
    { type: 'button', id: 'tab', x: m + 2 * (bw + gap), y: yb, w: bw, h: bh, fontScale: 0.38, label: 'Recolocar tableros', onClick: () => recolocarTableros() },
  );
  menuVR = createPanel({
    width: W / PPM, height: H / PPM, ppm: PPM, widgets,
    draw(ctx) {
      ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
      ctx.fillStyle = THEME.text; ctx.font = font(30, 700); ctx.fillText(tr('Estaciones'), m, 52);
      ctx.fillStyle = THEME.dim; ctx.font = font(18, 400); ctx.fillText(tr('Apunta y aprieta el gatillo para ir'), m, 78);
      ctx.fillStyle = THEME.accent; ctx.font = font(17, 700);
      ctx.fillText(tr('Optimización').toUpperCase(), m, y0 - 12);
      ctx.fillText(tr('Razón de cambio').toUpperCase(), m + cw + gap, y0 - 12);
      ctx.fillStyle = THEME.dim; ctx.font = font(17, 400);
      ctx.fillText(tr('Botón lateral sobre un tablero: tomarlo y moverlo.'), m, yb + bh + 34);
      ctx.fillText(tr('Joystick mientras lo sostienes: acercar, alejar y cambiar el tamaño.'), m, yb + bh + 60);
    },
  });
  menuVR.mesh.position.copy(MENU_POS);
  menuVR.mesh.rotation.copy(MENU_ROT);
  rig.add(menuVR.mesh);
  menuVR.register(input, () => renderer.xr.isPresenting);
  menuVR.mesh.visible = renderer.xr.isPresenting;
  const ag = input.agarrable(menuVR.mesh, { zonas: [menuVR.mesh], enabled: () => renderer.xr.isPresenting });
  ponerAsa(menuVR.mesh, ag, 0, -menuVR.height / 2, menuVR.width, 0);
}

// ------------------------------------------------------------------ DOM
const $ = (id) => document.getElementById(id);

// orden de la guía: primero los ejemplos y después los ejercicios, por número («Ejemplo 3», «Ejercicio 1.7»)
function ordenGuia(est) {
  const m = /^(Ejemplo|Ejercicio|Problema complementario)\s+(\d+)(?:\.(\d+))?/.exec(est.def?.etiqueta || '');
  return m ? (({ Ejemplo: 0, Ejercicio: 1000 })[m[1]] ?? 2000) + Number(m[2]) * 10 + Number(m[3] || 0) : 9999;
}
function construirMenuDom() {
  const ul = $('menu-lista');
  ul.innerHTML = '';
  const li0 = document.createElement('li');
  li0.innerHTML = `<button class="btn" data-id="">${tr('Plaza de inicio')}</button>`;
  ul.appendChild(li0);
  const grupos = [['optimizacion', 'Optimización'], ['razon', 'Razón de cambio']];
  for (const [tipo, nombre] of grupos) {
    const h = document.createElement('li'); h.className = 'grupo'; h.textContent = tr(nombre); ul.appendChild(h);
    for (const est of estaciones.filter((e) => (e.def.tipo || 'optimizacion') === tipo).sort((a, b) => ordenGuia(a) - ordenGuia(b))) {
      const li = document.createElement('li');
      li.innerHTML = `<button class="btn" data-id="${est.id}"><span>${tr(est.def.titulo)}</span><small>${tr(est.def.etiqueta || '')}</small></button>`;
      ul.appendChild(li);
    }
  }
  ul.querySelectorAll('button').forEach((b) => { b.onclick = () => irA(b.dataset.id ? grupoDe.get(b.dataset.id) : null); });
}
function marcarMenu() {
  document.querySelectorAll('#menu-lista button').forEach((b) => b.classList.toggle('on', (b.dataset.id || null) === (activa ? activa.id : null)));
}
function actualizarHud() {
  $('hud-etiqueta').textContent = tr(activa ? activa.def.etiqueta || '' : 'Guía 4 · Optimización y razón de cambio');
  $('hud-titulo').textContent = tr(activa ? activa.def.titulo : 'DeriVR');
  $('hud-texto').textContent = tr(activa ? activa.def.resumen || '' : 'Elige una estación en el menú. Cada una modela un problema de la guía con su función objetivo o con las razones de cambio relacionadas.');
}
let controlesDom = [];
function construirControles() {
  const bar = $('controls');
  bar.innerHTML = '';
  controlesDom = [];
  const defs = activa?.api?.dom || [];
  bar.style.display = defs.length && !renderer.xr.isPresenting ? '' : 'none';
  for (const d of defs) {
    if (d.tipo === 'rango') {
      const lab = document.createElement('label');
      lab.innerHTML = `${tr(d.etiqueta)} <input type="range" min="${d.min}" max="${d.max}" step="${d.paso}"><output></output>`;
      const inp = lab.querySelector('input'), out = lab.querySelector('output');
      inp.oninput = () => d.set(parseFloat(inp.value));
      controlesDom.push(() => { if (document.activeElement !== inp) inp.value = String(d.get()); out.textContent = tr(d.formato ? d.formato(d.get()) : String(d.get())); });
      bar.appendChild(lab);
    } else {
      const b = document.createElement('button');
      b.className = 'btn';
      b.onclick = () => (d.tipo === 'interruptor' ? d.set(!d.get()) : d.accion());
      controlesDom.push(() => {
        b.textContent = tr(typeof d.etiqueta === 'function' ? d.etiqueta() : d.etiqueta);
        if (d.tipo === 'interruptor') b.classList.toggle('on', !!d.get());
      });
      bar.appendChild(b);
    }
  }
}
$('menu-toggle').onclick = () => { const c = document.body.classList.toggle('menu-cerrado'); $('menu-toggle').setAttribute('aria-expanded', String(!c)); };
$('btn-enunciado').onclick = () => { const s = $('enunciado'); s.hidden = !s.hidden; $('btn-enunciado').setAttribute('aria-expanded', String(!s.hidden)); };
$('vr-slot').appendChild(app.vrButton);

// ------------------------------------------------------------------ vistas de escritorio
// El lienzo cubre la ventana y se dibuja en rectángulos que no se superponen: la escena en #escena y cada gráfico de la
// estación abierta en su recuadro de la lámina. El panel de la estación se muestra en la lámina con su propio lienzo.
// En realidad virtual el panel y los gráficos vuelven a estar en el espacio, frente a la persona.
const CAPA_GRAF = 6, CAPA_PANEL = 7;
// Las láminas dibujan la escena con una cámara que solo ve la capa de los gráficos. Con las luces fuera de esa capa, el
// estado de luces cambiaba entre la vista principal y cada lámina, y three.js volvía a resolver el programa de todos los
// materiales en cada cuadro. Los gráficos usan materiales sin luz: tener las luces en su capa no les cambia nada.
function lucesEnLaminas(raiz) { raiz.traverse((o) => { if (o.isLight) o.layers.enable(CAPA_GRAF); }); }
lucesEnLaminas(scene);
const $esc = $('escena'), $pan = $('paneles'), $lam = $('lamina');
const rectDe = (el) => { const r = el.getBoundingClientRect(); return { left: r.left, top: r.top, width: r.width, height: r.height }; };
let insets = []; // [{ grafico, div, cam }]
// Los gráficos crean rótulos y puntos nuevos al cambiar: sus hijos se pasan a la capa del gráfico cada vez que se actualizan
function sincronizarCapas(est) {
  for (const g of est.graficos || []) g.traverse((o) => { if (!o.layers.isEnabled(CAPA_GRAF)) o.layers.set(CAPA_GRAF); });
  for (const p of est.api?.paneles || []) p.mesh.layers.set(CAPA_PANEL);
}
function encuadrarGrafico(ins, r) {
  const f = ins.grafico.userData.fondo;
  f.updateWorldMatrix(true, false);
  const c = new THREE.Vector3().setFromMatrixPosition(f.matrixWorld);
  const q = f.getWorldQuaternion(new THREE.Quaternion()), s = f.getWorldScale(new THREE.Vector3());
  const pw = f.geometry.parameters.width * s.x, ph = f.geometry.parameters.height * s.y;
  const cam = ins.cam;
  cam.position.copy(c).addScaledVector(new THREE.Vector3(0, 0, 1).applyQuaternion(q), 1);
  cam.up.copy(new THREE.Vector3(0, 1, 0).applyQuaternion(q)); cam.lookAt(c);
  const A = r.width / Math.max(1, r.height);
  let hw = (pw / 2) * 1.02, hh = (ph / 2) * 1.02;
  if (hw / hh > A) hh = hw / A; else hw = hh * A;
  cam.left = -hw; cam.right = hw; cam.top = hh; cam.bottom = -hh; cam.near = 0.5; cam.far = 1.6;
  cam.updateProjectionMatrix(); cam.updateMatrixWorld();
}
const colorLamina = new THREE.Color(0x0e1724);

// ------------------------------------------------------------------ estaciones quietas
// three.js recalcula en cada cuadro la matriz de todos los objetos de la escena, se vean o no. `aquietar` deja en suspenso
// ese recálculo para un grupo que no va a cambiar (quieto=0 en la dirección lo desactiva, para comparar).
const ahorro = { quietud: PARAMS0.get('quieto') !== '0', poda: PARAMS0.get('huesos') !== '0', reparto: PARAMS0.get('reparto') !== '0' };
const MATRICES_DEL_MUNDO = THREE.Object3D.prototype.updateMatrixWorld;
const SIN_RECALCULO = function () {};
let ultimoRepaso = 0, turnoRepaso = 0, turnoPoda = 0;

// ------------------------------------------------------------------ reparto de la animación
// Esfera que envuelve lo construido en una estación (sin las personas, que quedan dentro de ese espacio; se suma un
// margen). Con ella se sabe si la estación entra en el encuadre. reparto=0 en la dirección lo desactiva, para comparar.
const encuadre = new THREE.Frustum(), mEncuadre = new THREE.Matrix4();
let cuadro = 0;
function esferaDe(est) {
  if (est.esfera && est.esferaPiezas === est.grupo.children.length) return est.esfera;
  const caja = new THREE.Box3(), c = new THREE.Box3();
  MATRICES_DEL_MUNDO.call(est.grupo, true);
  est.grupo.traverse((o) => {
    if (!o.isMesh || o.isSkinnedMesh || !o.geometry) return;
    if (o.isInstancedMesh) { if (!o.boundingBox) o.computeBoundingBox(); } else if (!o.geometry.boundingBox) o.geometry.computeBoundingBox();
    const b = o.isInstancedMesh ? o.boundingBox : o.geometry.boundingBox;
    if (!b || b.isEmpty()) return;
    caja.union(c.copy(b).applyMatrix4(o.matrixWorld));
  });
  est.esfera = caja.isEmpty() ? new THREE.Sphere(est.grupo.position.clone(), 30) : caja.getBoundingSphere(new THREE.Sphere());
  est.esfera.radius += 4;
  est.esferaPiezas = est.grupo.children.length;
  return est.esfera;
}

// ------------------------------------------------------------------ huesos fuera de los recorridos
// Dos de cada tres objetos de la escena son huesos de las personas. No se dibujan, pero three.js los visita uno por uno
// en cada pasada (vista, sombras y láminas). Una rama hecha solo de huesos se marca como no visible: el motor la salta,
// sus matrices se siguen calculando y la malla se deforma igual. Si más tarde se le cuelga algo (una herramienta en la
// mano), la rama vuelve a ser visible en ese mismo momento. huesos=0 en la dirección lo desactiva, para comparar.
const AGREGAR = THREE.Object3D.prototype.add;
function agregarYMostrar(...objs) {
  AGREGAR.apply(this, objs);
  if (objs.some((o) => o && !o.isBone)) for (let p = this; p; p = p.parent) if (p.userData.soloHuesos) { p.visible = true; p.userData.soloHuesos = false; }
  return this;
}
function podarHuesos(raiz) {
  if (!ahorro.poda) return;
  const rec = (o) => {
    const hijos = o.children, puros = [];
    let todos = true;
    for (let i = 0; i < hijos.length; i++) { if (rec(hijos[i])) puros.push(hijos[i]); else todos = false; }
    if (o.isBone && todos) return true;   // rama solo de huesos: la oculta quien esté más arriba
    for (const h of puros) {
      if (!h.visible) continue;
      h.visible = false; h.userData.soloHuesos = true;
      h.traverse((b) => { b.add = agregarYMostrar; });
    }
    return false;
  };
  rec(raiz);
}
function aquietar(g, quieta) {
  if (quieta === (g.updateMatrixWorld === SIN_RECALCULO)) return;
  if (quieta) { MATRICES_DEL_MUNDO.call(g, true); g.updateMatrixWorld = SIN_RECALCULO; }
  else delete g.updateMatrixWorld;
}

// ------------------------------------------------------------------ oclusión ambiental en el escritorio (GTAO)
// Oscurece con suavidad los rincones, las uniones y la base de los objetos, lo que asienta la escena. Solo en el escritorio: en
// realidad virtual la imagen se dibuja directo. Con ao=0 no se usa, con ao=1 se fuerza; si no, se apaga sola cuando el equipo no
// alcanza unos 30 cuadros por segundo. Los módulos se cargan después de la obra, para no retrasar la primera imagen.
const AO_PARAM = PARAMS0.get('ao');
const SIN_UI_AO = () => renderer.xr.isPresenting;
const ao = { listo: false, activo: AO_PARAM !== '0', forzado: AO_PARAM === '1', w: 0, h: 0, compositor: null, gtao: null, lento: 0, previo: 0, desde: 0, cargando: true };
async function prepararAO() {
  if (!ao.activo || ao.listo) return;
  // en gafas autónomas (Quest, Pico) la página se abre primero en un navegador plano: ahí no se usa, salvo con ao=1
  if (!ao.forzado) {
    if (/OculusBrowser|Quest|Pico/i.test(navigator.userAgent)) { ao.activo = false; return; }
    try { if (await navigator.xr?.isSessionSupported('immersive-vr')) { ao.activo = false; return; } } catch { /* sin WebXR */ }
  }
  try {
    const [{ EffectComposer }, { RenderPass }, { GTAOPass }, { OutputPass }] = await Promise.all([
      import('three/addons/postprocessing/EffectComposer.js'), import('three/addons/postprocessing/RenderPass.js'),
      import('three/addons/postprocessing/GTAOPass.js'), import('three/addons/postprocessing/OutputPass.js'),
    ]);
    const rt = new THREE.WebGLRenderTarget(2, 2, { type: THREE.HalfFloatType, samples: 4 });
    const comp = new EffectComposer(renderer, rt);
    comp.addPass(new RenderPass(scene, camera));
    const g = new GTAOPass(scene, camera, 2, 2);
    g.blendIntensity = 1;
    g.updateGtaoMaterial({ radius: 1.3, distanceExponent: 1.1, thickness: 1.8, scale: 1.45, samples: 16, distanceFallOff: 1.0 });
    g.updatePdMaterial({ lumaPhi: 10, depthPhi: 2, normalPhi: 3, radius: 7, radiusExponent: 1, rings: 2, samples: 16 });
    // Ni el fondo del cielo ni lo translúcido que no escribe profundidad (láminas, rótulos, vidrios) dan o reciben oclusión;
    // tampoco las mallas sin normales, que el pase dejaría en negro. Lo recortado por transparencia (hojas, pasto, juncos,
    // mallas de cerco) se aparta de la pasada de normales, que lo vería como láminas macizas y dejaría cuadros oscuros
    // alrededor de cada racimo, y entra en una segunda pasada con un material gemelo del suyo: conserva el recorte y escribe
    // la normal de la cara. Así las copas se sombrean por dentro y lo que queda detrás del follaje no se trasluce sobre él.
    // (Sumarlo solo con su profundidad, sin normales propias, deja las copas casi negras.)
    const CAPA_RECORTE = 7, recortes = [], gemelos = new Map();
    const gemeloDe = (m) => {
      let t = gemelos.get(m);
      if (t === undefined) {
        t = null;
        if (m.isMeshStandardMaterial) {
          t = m.clone();
          t.alphaToCoverage = false; t.envMap = null; t.envMapIntensity = 0;
          t.onBeforeCompile = (sh, r) => {
            m.onBeforeCompile?.(sh, r);
            const fin = sh.fragmentShader.lastIndexOf('}');
            sh.fragmentShader = `${sh.fragmentShader.slice(0, fin)}
              gl_FragColor = vec4(normalize(cross(dFdx(vViewPosition), dFdy(vViewPosition))) * 0.5 + 0.5, 1.0);
            }`;
          };
          t.customProgramCacheKey = () => `ao-gemelo|${m.customProgramCacheKey?.() ?? ''}`;
        }
        gemelos.set(m, t);
      }
      // el mapa puede llegar después (fotografías que reemplazan a lo dibujado)
      if (t && t.map !== m.map) { t.map = m.map; t.needsUpdate = true; }
      return t;
    };
    g._overrideVisibility = function () {
      const cache = this._visibilityCache;
      recortes.length = 0;
      this.scene.traverse((o) => {
        if (!o.visible) return;
        const m = o.material;
        const simple = o.isMesh && m && !Array.isArray(m);
        if (simple && m.alphaTest > 0 && m.depthWrite && o.geometry.attributes.normal && gemeloDe(m)) recortes.push(o);
        const fuera = o.isPoints || o.isLine || o.isLine2 || o.isSprite || o.name === 'cielo-foto'
          || (simple && ((m.transparent && m.depthWrite === false) || m.alphaTest > 0 || !o.geometry.attributes.normal));
        if (fuera) { o.visible = false; cache.push(o); }
      });
    };
    const dibujarNormales = g._renderOverride;
    g._renderOverride = function (r, material, destino, color, alfa) {
      dibujarNormales.call(this, r, material, destino, color, alfa);
      if (destino !== this.normalRenderTarget || !recortes.length) return;
      const capas = this.camera.layers.mask, fondo = this.scene.background, limpia = r.autoClear, sombras = r.shadowMap.autoUpdate;
      const propios = recortes.map((o) => o.material);
      for (const o of recortes) { o.material = gemeloDe(o.material); o.layers.enable(CAPA_RECORTE); o.visible = true; }
      // solo la capa de lo recortado: sin luces ni sombras, que esta pasada no usa
      this.camera.layers.set(CAPA_RECORTE); this.scene.background = null; r.autoClear = false; r.shadowMap.autoUpdate = false;
      r.setRenderTarget(destino);
      try { r.render(this.scene, this.camera); } finally {
        r.autoClear = limpia; r.shadowMap.autoUpdate = sombras; this.scene.background = fondo; this.camera.layers.mask = capas;
        recortes.forEach((o, i) => { o.material = propios[i]; o.layers.disable(CAPA_RECORTE); o.visible = false; });   // el pase las devuelve al terminar
      }
    };
    comp.addPass(g);
    comp.addPass(new OutputPass());
    Object.assign(ao, { compositor: comp, gtao: g, listo: true, desde: performance.now() });
  } catch (err) { console.warn('Oclusión ambiental no disponible', err); ao.activo = false; }
}
function dibujarConAO(r, re) {
  const w = Math.max(2, Math.round(re.width)), h = Math.max(2, Math.round(re.height));
  if (w !== ao.w || h !== ao.h) { ao.compositor.setSize(w, h); ao.w = w; ao.h = h; }
  // las sombras se calculan una vez por cuadro (el pase de normales de la oclusión no las repite)
  const auto = r.shadowMap.autoUpdate;
  r.shadowMap.autoUpdate = false; r.shadowMap.needsUpdate = auto;
  // las matrices del mundo se calculan una vez: la pasada de color y la de normales dibujan la misma escena
  const autoM = scene.matrixWorldAutoUpdate;
  if (autoM) { scene.updateMatrixWorld(); scene.matrixWorldAutoUpdate = false; }
  ao.compositor.render();
  scene.matrixWorldAutoUpdate = autoM;
  r.shadowMap.autoUpdate = auto;
  // si el equipo no alcanza ~30 cuadros por segundo durante unos segundos, se vuelve a la imagen directa
  const ahora = performance.now(), dtc = ahora - ao.previo; ao.previo = ahora;
  // (mientras se arman las estaciones los cuadros lentos no cuentan: es la carga, no el equipo)
  if (ao.cargando) { ao.cargando = estaciones.some((e) => !e.construida); if (!ao.cargando) ao.desde = ahora; }
  if (!ao.forzado && !ao.cargando && !document.hidden && dtc < 1000 && ahora - ao.desde > 6000) {
    ao.lento = dtc > 36 ? ao.lento + 1 : Math.max(0, ao.lento - 2);
    if (ao.lento > 90) { ao.activo = false; console.info('Oclusión ambiental desactivada: el equipo no alcanza 30 cuadros por segundo.'); }
  }
}
const ASPECTO_MIN = 1.12; // ancho sobre alto con que se encuadraron las estaciones
app.renderizar = (r, sc, cam) => {
  const H = window.innerHeight, re = rectDe($esc);
  const aj = (q) => { const y = H - q.top - q.height; r.setViewport(q.left, y, q.width, q.height); r.setScissor(q.left, y, q.width, q.height); };
  r.setScissorTest(true);
  let frescas = false;
  if (re.width > 2 && re.height > 2) {
    aj(re);
    const asp = re.width / re.height;
    if (Math.abs(cam.aspect - asp) > 1e-3) {
      // en una ventana angosta se abre el ángulo vertical, para que quepa el mismo ancho de escena que en una pantalla normal
      const base = cam.userData.fovBase ??= cam.fov, k = Math.max(1, ASPECTO_MIN / asp);
      cam.fov = Math.min(Math.max(base, 84), 2 * THREE.MathUtils.radToDeg(Math.atan(Math.tan(THREE.MathUtils.degToRad(base / 2)) * k)));
      cam.aspect = asp; cam.updateProjectionMatrix();
    }
    if (ao.listo && ao.activo) dibujarConAO(r, re); else r.render(sc, cam);
    frescas = true;
  }
  // Las láminas de los gráficos dibujan la misma escena con otra cámara. Las matrices del mundo ya quedaron calculadas al
  // dibujar la vista principal de este cuadro: no se recalculan (son miles de objetos) por cada lámina.
  const autoM = sc.matrixWorldAutoUpdate;
  if (frescas) sc.matrixWorldAutoUpdate = false;
  for (const ins of insets) {
    const rg = rectDe(ins.div);
    if (rg.width < 2 || rg.height < 2 || rg.top > H || rg.top + rg.height < 0) continue;
    encuadrarGrafico(ins, rg); aj(rg);
    if (frescas) ins.cam.updateWorldMatrix(true, false);
    const fondo = sc.background, auto = r.shadowMap.autoUpdate;
    sc.background = colorLamina; r.shadowMap.autoUpdate = false;
    r.render(sc, ins.cam);
    sc.background = fondo; r.shadowMap.autoUpdate = auto;
  }
  sc.matrixWorldAutoUpdate = autoM;
  r.setScissorTest(false);
  r.setViewport(0, 0, window.innerWidth, H);
};
input.setVistas(() => [{ rect: rectDe($esc), camera, mascara: 1 }, ...insets.map((i) => ({ rect: rectDe(i.div), camera: i.cam, mascara: 1 << CAPA_GRAF }))]);
input.setMascaraXR(1 | (1 << CAPA_GRAF) | (1 << CAPA_PANEL));
// arrastrar sobre un gráfico no gira la escena
renderer.domElement.addEventListener('pointerdown', (e) => {
  if (insets.some((i) => { const r = rectDe(i.div); return e.clientX >= r.left && e.clientX <= r.left + r.width && e.clientY >= r.top && e.clientY <= r.top + r.height; })) orbit.enabled = false;
}, true);
window.addEventListener('pointerup', () => { if (!renderer.xr.isPresenting) orbit.enabled = true; });

function montarLamina() {
  $pan.replaceChildren();
  for (const i of insets) i.div.remove();
  insets = [];
  if (!activa) {
    const p = document.createElement('p');
    p.textContent = tr('Elige una estación en el menú. Cada una modela un problema de optimización o de razón de cambio con su función objetivo o con la relación entre las razones, un panel y un gráfico.');
    $pan.appendChild(p);
    return;
  }
  if (renderer.xr.isPresenting) return;
  for (const p of activa.api?.paneles || []) {
    const c = p.canvas;
    c.setAttribute('role', 'application'); c.setAttribute('aria-label', tr('Panel de la estación'));
    const hit = (e) => { const r = c.getBoundingClientRect(); return { uv: { x: (e.clientX - r.left) / r.width, y: 1 - (e.clientY - r.top) / r.height } }; };
    c.onpointerdown = (e) => { p.handlers.onDown(hit(e), null); try { c.setPointerCapture(e.pointerId); } catch { /* sin captura */ } };
    c.onpointermove = (e) => { if (p.activeId) p.handlers.onMove(hit(e), null); else p.handlers.onHover(hit(e)); };
    c.onpointerup = () => p.handlers.onUp();
    c.onpointerleave = () => { if (!p.activeId) p.handlers.onLeave(); };
    $pan.appendChild(c);
  }
  for (const g of activa.graficos || []) {
    const div = document.createElement('div');
    div.className = 'grafico';
    div.setAttribute('aria-label', tr('Gráfico de la estación'));
    const prm = g.userData.fondo.geometry.parameters;
    div.style.aspectRatio = String((prm.width / prm.height).toFixed(3));
    $lam.appendChild(div);
    const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.5, 1.6);
    cam.layers.set(CAPA_GRAF);
    insets.push({ grafico: g, div, cam });
  }
}

app.onXR((on) => {
  if (menuVR) menuVR.mesh.visible = on;
  for (const a of asas) a.visible = on || VR_REVISION;
  for (const id of ['barra', 'enunciado', 'menu', 'lamina', 'controls']) $(id).style.visibility = on ? 'hidden' : '';
  if (on) { camera.layers.enable(CAPA_GRAF); camera.layers.enable(CAPA_PANEL); } else { camera.layers.disable(CAPA_GRAF); camera.layers.disable(CAPA_PANEL); }
  if (on) { narrador.liberar(); irA(activa); } else { construirControles(); montarLamina(); }
  const sub = $('subtitulo'); if (sub && on) sub.hidden = true;
});

// ------------------------------------------------------------------ bucle
const tmp = new THREE.Vector3();
let ultimaVisibilidad = 0, ultimaSombra = 0, ultimoDom = 0;
app.onUpdate((dt) => {
  const now = performance.now();
  // vuelo de cámara
  if (vuelo && !renderer.xr.isPresenting) {
    vuelo.t += dt / vuelo.dur;
    const k = vuelo.t >= 1 ? 1 : 1 - Math.pow(1 - vuelo.t, 3);
    camera.position.lerpVectors(vuelo.c0, vuelo.c1, k);
    orbit.target.lerpVectors(vuelo.o0, vuelo.o1, k);
    if (vuelo.t >= 1) vuelo = null;
  }
  camera.getWorldPosition(tmp);
  // visibilidad por distancia y estación activa por cercanía (en VR al caminar)
  if (now - ultimaVisibilidad > 400) {
    ultimaVisibilidad = now;
    let cercana = null, dmin = Infinity;
    let porConstruir = null;
    for (const est of estaciones) {
      const d = Math.hypot(tmp.x - est.grupo.position.x, tmp.z - est.grupo.position.z);
      est.distancia = d;
      const radio = enVR() ? 16 : (est.api?.radioVisible ?? 190); // en VR, solo la estación donde está la persona y las muy cercanas
      est.grupo.visible = d < radio + (est.api?.radioSombra ?? 10) || est === activa;
      if (d < dmin) { dmin = d; cercana = est; }
      if (!est.construida && d < 45 && (!porConstruir || d < porConstruir.distancia)) porConstruir = est;
    }
    // en VR, la estación a la que alguien se acerca caminando se construye antes de que llegue a verse
    if (renderer.xr.isPresenting && porConstruir) construirEstacion(porConstruir);
    if (renderer.xr.isPresenting && cercana && cercana.construida && dmin < 16 && cercana !== activa) { activa = cercana; menuVR?.invalidate(); narrar(activa); }
  }
  // Solo se animan las estaciones visibles y cercanas (o la abierta): las ocultas conservan su estado sin gastar tiempo.
  // De esas, en el computador, la que queda fuera del encuadre tampoco se anima (nadie la ve) y la que se ve de lejos lo
  // hace cuadro por medio, con el tiempo acumulado para que nada vaya más lento.
  cuadro++;
  const conEncuadre = ahorro.reparto && !renderer.xr.isPresenting;
  if (conEncuadre) { camera.updateMatrixWorld(); encuadre.setFromProjectionMatrix(mEncuadre.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)); }
  for (let i = 0; i < estaciones.length; i++) {
    const est = estaciones[i];
    est.enVista = false;
    if (!est.api || est.error) continue;
    if (est === activa || (est.grupo.visible && (est.distancia ?? 999) < 70)) {
      if (est !== activa && conEncuadre) {
        if (est.construida && !encuadre.intersectsSphere(esferaDe(est))) { est.dtPendiente = 0; continue; }
        est.dtPendiente = (est.dtPendiente || 0) + dt;
        if (est.distancia > 28 && (cuadro + i) % 2) { est.enVista = true; continue; }
      } else est.dtPendiente = (est.dtPendiente || 0) + dt;
      est.enVista = true;
      const paso = Math.min(est.dtPendiente, 0.1); est.dtPendiente = 0;
      try { est.api.actualizar?.(paso, est === activa); } catch (err) { console.error(est.id, err); est.error = err; }
      for (const p of est.api.paneles || []) p.update(now);
      sincronizarCapas(est);
    }
  }
  // Una estación que no se anima (oculta, lejos y sin abrir, o fuera del encuadre) no cambia de un cuadro a otro: sus matrices del mundo se
  // conservan, en vez de recalcular sus cientos de objetos en cada cuadro. Mientras llegan modelos no se aquieta ninguna,
  // para que lo que se agrega tarde quede en su lugar.
  const cargando = avataresPendientes() + vehiculosPendientes() + objetosPendientes() > 0;
  for (const est of estaciones) aquietar(est.grupo, ahorro.quietud && !!est.construida && !est.enVista && est !== activa && !cargando);
  // cada cuarto de segundo se repasa una de las quietas, por si algo le llegó o se le movió mientras tanto
  if (now - ultimoRepaso > 250) {
    ultimoRepaso = now;
    for (let k = 0; k < estaciones.length; k++) {
      const est = estaciones[turnoRepaso = (turnoRepaso + 1) % estaciones.length];
      if (est.grupo.updateMatrixWorld === SIN_RECALCULO) { MATRICES_DEL_MUNDO.call(est.grupo, true); break; }
    }
    // y en la misma ronda, una estación por vez (y el entorno), se apartan las ramas de huesos que hayan aparecido
    const k = turnoPoda = (turnoPoda + 1) % (estaciones.length + 1);
    if (k < estaciones.length) { if (estaciones[k].construida) podarHuesos(estaciones[k].grupo); } else if (entorno) podarHuesos(entorno.raiz);
  }
  // sombras alrededor de la estación activa o de la cámara
  if (now - ultimaSombra > 700) {
    ultimaSombra = now;
    const so = activa?.api?.sombra?.();
    const c = so ? so.centro : activa ? activa.grupo.position : tmp;
    const half = so ? so.half : activa?.api?.radioSombra ?? 30;
    sky.setShadow(new THREE.Vector3(c.x, 0, c.z), half, { size: LADO_SOMBRA, bias: -0.0004, normalBias: LADO_SOMBRA > 2048 ? 0.035 : 0.05 });
    const sc = sky.light.shadow.camera; sc.near = 600 - half * 2 - 60; sc.far = 600 + half * 2 + 60; sc.updateProjectionMatrix();
  }
  if (now - ultimoDom > 120) { ultimoDom = now; for (const f of controlesDom) f(); }
  if (menuVR && renderer.xr.isPresenting) menuVR.update(now);
  if (entorno) { try { entorno.actualizar(dt); } catch (err) { console.error('Entorno', err); errorEntorno = err; entorno = null; } }
});

// ------------------------------------------------------------------ entorno: vegetación, cerco, faena, acopios y personas
let entorno = null, errorEntorno = null;
async function cargarEntorno() {
  try {
    loading('Preparando el entorno…', 0.9);
    await ceder();
    const { crearEntorno } = await import('./entorno.js');
    entorno = crearEntorno({ app, kit, sueloH, roadMask, LAYOUT, SITE, CERCO, distCerco, SENDEROS, estaciones, enVR, rev: PARAMS.get('rev') });
  } catch (err) {
    console.error('Entorno', err);
    errorEntorno = err; entorno = null;
  }
}

// ------------------------------------------------------------------ arranque
loading('Preparando las estaciones…', 0.08);
await importarEstaciones();
const pedida = new URLSearchParams(location.search).get('estacion');
const inicial = pedida ? grupoDe.get(pedida) : null;
// con todas=1 (o solo=1) se construye todo antes de mostrar la obra, como para revisar o capturar imágenes
if (SOLO || PARAMS.get('todas') === '1') {
  for (const [n, est] of estaciones.entries()) {
    loading(`Construyendo la estación ${n + 1}/${estaciones.length}…`, 0.1 + 0.75 * (n / Math.max(1, estaciones.length)));
    await ceder();
    construirEstacion(est);
  }
} else if (inicial) {
  loading(`${tr('Construyendo')} «${tr(inicial.def.titulo)}»…`, 0.4);
  await ceder();
  construirEstacion(inicial);
}
await cargarEntorno();
construirMenuDom();
crearMenuVR();
if (inicial) {
  activa = inicial;
  const v = inicial.api.vista;
  camera.position.copy(aMundo(inicial, v.escritorio.camara));
  orbit.target.copy(aMundo(inicial, v.escritorio.objetivo)); orbit.update();
}
construirControles(); actualizarHud(); marcarMenu(); montarLamina();
for (const e of estaciones) if (e.cartel) e.cartel.visible = !activa;
loading(null);
construirEnSegundoPlano();
if (!SIN_UI_AO()) prepararAO();
$('btn-narracion').onclick = () => narrador.setActivo(!narrador.activo());
$('btn-repetir').onclick = () => narrador.repetir();
actualizarBotonesNarracion();
narrar(inicial);
if (inicial && PARAMS.has('cam')) {
  const n = (k, d) => (PARAMS.has(k) ? PARAMS.get(k).split(',').map(Number) : d);
  camera.position.copy(aMundo(inicial, n('cam', [0, 3, 8])));
  orbit.target.copy(aMundo(inicial, n('mira', [0, 1, 0]))); orbit.update();
} else if (inicial && PARAMS.get('vr') === '1') {
  const v = inicial.api.vista.vr, p = aMundo(inicial, v.pos), yaw = inicial.layout.yaw + (v.yaw || 0);
  camera.position.set(p.x, sueloH(p.x, p.z) + (v.pos[1] || 0) + 1.6, p.z);
  orbit.target.set(p.x - Math.sin(yaw) * 3, camera.position.y - 0.7, p.z - Math.cos(yaw) * 3); orbit.update();
  camera.fov = camera.userData.fovBase = 90; camera.updateProjectionMatrix();
  // en la revisión de VR el panel y el gráfico se ven en el espacio, como en las gafas
  camera.layers.enable(CAPA_GRAF); camera.layers.enable(CAPA_PANEL);
} else if (!inicial && PARAMS.has('cam')) {
  const n = (k, d) => (PARAMS.has(k) ? PARAMS.get(k).split(',').map(Number) : d);
  camera.position.set(...n('cam', [0, 1.7, 8]));
  orbit.target.set(...n('mira', [0, 1.4, -6])); orbit.update();
  if (VR_REVISION) { camera.fov = camera.userData.fovBase = 90; camera.updateProjectionMatrix(); }
} else if (!inicial && VR_REVISION) {
  // desde la plaza, donde empieza la sesión de VR
  camera.position.set(app.xrStart.position[0], 1.6, app.xrStart.position[2]);
  orbit.target.set(app.xrStart.position[0], 0.9, app.xrStart.position[2] - 3); orbit.update();
  camera.fov = camera.userData.fovBase = 90; camera.updateProjectionMatrix();
}
if (PARAMS.get('ui') === '0') document.body.classList.add('sin-ui');
if (PARAMS.get('info') === '1') {
  const div = $('info');
  renderer.info.autoReset = false;
  app.onUpdate(() => {
    const errores = estaciones.filter((e) => e.error).map((e) => `${e.id}: ${e.error?.message || e.error}`).concat(errorEntorno ? [`entorno: ${errorEntorno.message || errorEntorno}`] : []).join(' | ');
    div.textContent = `llamadas ${renderer.info.render.calls} · triángulos ${renderer.info.render.triangles} · geometrías ${renderer.info.memory.geometries} · texturas ${renderer.info.memory.textures}` + (errores ? ` · ERROR ${errores}` : ' · sin errores');
    renderer.info.reset();
  });
}
// ------------------------------------------------------------------ revisión de solapamientos (desarrollo)
// Proyecta en la pantalla los rótulos, paneles y gráficos visibles de una estación y lista los pares que se superponen,
// desde la cámara de escritorio o desde el lugar donde queda la persona en realidad virtual.
function visibleEnArbol(o) { for (let p = o; p; p = p.parent) if (!p.visible) return false; return true; }
function dentroDeGrafico(o) { for (let p = o.parent; p; p = p.parent) if (p.userData.tipo === 'grafico') return true; return false; }
function camaraVR(est, pitch = -0.28) {
  const v = est.api.vistaVR?.() || est.api.vista.vr, p = aMundo(est, v.pos), yaw = est.layout.yaw + (v.yaw || 0);
  const cam = new THREE.PerspectiveCamera(98, 1.0, 0.05, 5000);
  cam.position.set(p.x, sueloH(p.x, p.z) + (v.pos[1] || 0) + 1.6, p.z);
  cam.rotation.set(pitch, yaw, 0, 'YXZ'); cam.updateMatrixWorld(); cam.updateProjectionMatrix();
  return cam;
}
function rectPantalla(obj, cam) {
  obj.updateWorldMatrix(true, true);
  const caja = new THREE.Box3().setFromObject(obj);
  if (caja.isEmpty()) return null;
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity, delante = 0;
  const v = new THREE.Vector3();
  for (let i = 0; i < 8; i++) {
    v.set(i & 1 ? caja.max.x : caja.min.x, i & 2 ? caja.max.y : caja.min.y, i & 4 ? caja.max.z : caja.min.z).project(cam);
    if (v.z < 1 && v.z > -1) delante++;
    x0 = Math.min(x0, v.x); x1 = Math.max(x1, v.x); y0 = Math.min(y0, v.y); y1 = Math.max(y1, v.y);
  }
  if (delante < 8 || x1 < -1 || x0 > 1 || y1 < -1 || y0 > 1) return null;
  return [Math.max(-1, x0), Math.max(-1, y0), Math.min(1, x1), Math.min(1, y1)];
}
function solapes(id, { vr = false, umbral = 0.04 } = {}) {
  const est = construirEstacion(grupoDe.get(id));
  const cam = vr ? camaraVR(est) : camera;
  const items = [];
  const raiz = [est.grupo, ...scene.children.filter((o) => o.userData.cartel)];
  for (const r of raiz) r.traverse((o) => {
    if (!visibleEnArbol(o)) return;
    if (o.userData.tipo === 'etiqueta' && !dentroDeGrafico(o)) items.push({ o, tipo: 'rótulo', nombre: o.userData.texto || '' });
    else if (vr && o.userData.tipo === 'panel') items.push({ o, tipo: 'panel', nombre: 'panel' });
    else if (vr && o.userData.tipo === 'grafico') items.push({ o: o.userData.fondo, tipo: 'gráfico', nombre: 'gráfico' });
  });
  for (const it of items) it.r = rectPantalla(it.o, cam);
  const vis = items.filter((i) => i.r);
  const area = (r) => (r[2] - r[0]) * (r[3] - r[1]);
  const pares = [];
  for (let i = 0; i < vis.length; i++) for (let j = i + 1; j < vis.length; j++) {
    const a = vis[i].r, b = vis[j].r;
    const w = Math.min(a[2], b[2]) - Math.max(a[0], b[0]), h = Math.min(a[3], b[3]) - Math.max(a[1], b[1]);
    if (w <= 0 || h <= 0) continue;
    const f = (w * h) / Math.min(area(a), area(b));
    if (f > umbral) pares.push(`${vis[i].tipo} «${vis[i].nombre}» / ${vis[j].tipo} «${vis[j].nombre}» (${Math.round(f * 100)} %)`);
  }
  return { vistos: vis.map((i) => `${i.tipo} «${i.nombre}»`), pares };
}

// construye de inmediato todas las estaciones que faltan (pruebas y capturas)
function construirTodas() { for (const e of estaciones) construirEstacion(e); return estaciones.map((e) => `${e.id}: ${e.msConstruccion ?? '–'} ms`); }
window.__g4 = { app, kit, estaciones, irA, grupoDe, sueloH, entorno, distCerco, solapes, ao, ahorro, construirEstacion, construirTodas, recolocarTableros, input, avataresListos, vehiculosListos, objetosListos };
