// Cuerpos realistas para las personas de la Guía 4: avatares de Microsoft Rocketbox (licencia MIT) convertidos a GLB
// con tools/personas/convertir_rocketbox.py. Cada cuerpo sigue al esqueleto de control de humano.js: las poses, las
// animaciones, la mirada y el alcance de las manos se calculan allí, y aquí se copian al esqueleto del avatar con la
// calibración de personas-datos.js (tools/personas/calibrar.mjs).
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { clone as clonarConEsqueleto } from 'three/addons/utils/SkeletonUtils.js';
import { PERSONAS } from './personas-datos.js';

export { PERSONAS };

const BASE = new URL('../assets/personas/', import.meta.url).href;
const cargador = new GLTFLoader();
const cache = new Map();
const pendientes = new Set();
let anisotropia = 4;

export function configurarAvatares({ renderer = null } = {}) {
  if (renderer) anisotropia = Math.min(8, renderer.capabilities.getMaxAnisotropy());
}

// Promesa que se cumple cuando no queda ningún avatar por cargar (para capturas y pruebas).
export function avataresPendientes() { return pendientes.size; }
export function avataresListos() { return Promise.allSettled([...pendientes]).then(() => (pendientes.size ? avataresListos() : true)); }

const AJUSTE = {
  body: { envMapIntensity: 0.9 },
  head: { envMapIntensity: 0.8 },
  helmet: { envMapIntensity: 1.4, roughness: 0.5 },   // plástico satinado: refleja el cielo
  tools: { envMapIntensity: 1.1 },
  opacity: { envMapIntensity: 0.6, alphaTest: 0.45, side: THREE.DoubleSide, transparent: false },
};

// personas=ligero reduce las texturas del cuerpo (es lo que usan las gafas autónomas, que tienen menos memoria de video);
// personas=pleno las deja completas también en las gafas.
const MODO = new URLSearchParams(globalThis.location?.search ?? '').get('personas');
const LIGERO = MODO === 'ligero' || (MODO !== 'pleno' && /OculusBrowser|Quest|Pico/i.test(globalThis.navigator?.userAgent ?? ''));
const LADO_LIGERO = { body: [512, 256], head: [1024, 256], helmet: [256, 256], tools: [256, 256] }; // [color, relieve y rugosidad]

function reducir(t, lado) {
  const im = t?.image;
  if (!im || Math.max(im.width, im.height) <= lado) return;
  const k = lado / Math.max(im.width, im.height);
  const c = document.createElement('canvas');
  c.width = Math.max(4, Math.round(im.width * k)); c.height = Math.max(4, Math.round(im.height * k));
  const x = c.getContext('2d');
  x.imageSmoothingQuality = 'high';
  x.drawImage(im, 0, 0, c.width, c.height);
  im.close?.();
  t.image = c; t.needsUpdate = true;
}

// Normales suaves: en cada vértice se promedian las caras que comparten esa posición y forman con la propia un ángulo
// menor que el de quiebre (el borde del ala de un casco sigue marcado; la copa deja de verse facetada).
function suavizarNormales(geo, grados = 50) {
  const pos = geo.attributes.position, idx = geo.index, n = pos.count;
  const caras = (idx ? idx.count : n) / 3, iv = (k) => (idx ? idx.getX(k) : k);
  geo.computeBoundingBox();
  const paso = Math.max(1e-7, geo.boundingBox.getSize(new THREE.Vector3()).length() * 2e-5);
  const claves = new Array(n);
  for (let i = 0; i < n; i++) claves[i] = `${Math.round(pos.getX(i) / paso)},${Math.round(pos.getY(i) / paso)},${Math.round(pos.getZ(i) / paso)}`;
  const A = new THREE.Vector3(), B = new THREE.Vector3(), C = new THREE.Vector3();
  const nc = new Float32Array(caras * 3), porPos = new Map();
  for (let f = 0; f < caras; f++) {
    const a = iv(f * 3), b = iv(f * 3 + 1), c = iv(f * 3 + 2);
    A.fromBufferAttribute(pos, a); B.fromBufferAttribute(pos, b); C.fromBufferAttribute(pos, c);
    B.sub(A).cross(C.sub(A)); // el largo es el doble del área: las caras grandes pesan más
    nc[f * 3] = B.x; nc[f * 3 + 1] = B.y; nc[f * 3 + 2] = B.z;
    for (const v of [a, b, c]) { let l = porPos.get(claves[v]); if (!l) porPos.set(claves[v], l = []); if (!l.includes(f)) l.push(f); }
  }
  const cosMax = Math.cos(THREE.MathUtils.degToRad(grados)), suma = new Float32Array(n * 3);
  for (let f = 0; f < caras; f++) {
    const fx = nc[f * 3], fy = nc[f * 3 + 1], fz = nc[f * 3 + 2], fl = Math.hypot(fx, fy, fz) || 1;
    for (let k = 0; k < 3; k++) {
      const v = iv(f * 3 + k);
      for (const g of porPos.get(claves[v])) {
        const gx = nc[g * 3], gy = nc[g * 3 + 1], gz = nc[g * 3 + 2], gl = Math.hypot(gx, gy, gz) || 1;
        if ((fx * gx + fy * gy + fz * gz) / (fl * gl) >= cosMax) { suma[v * 3] += gx; suma[v * 3 + 1] += gy; suma[v * 3 + 2] += gz; }
      }
    }
  }
  const nor = geo.attributes.normal ?? new THREE.BufferAttribute(new Float32Array(n * 3), 3);
  for (let i = 0; i < n; i++) {
    const x = suma[i * 3], y = suma[i * 3 + 1], z = suma[i * 3 + 2], l = Math.hypot(x, y, z);
    if (l > 0) nor.setXYZ(i, x / l, y / l, z / l);
  }
  geo.setAttribute('normal', nor); nor.needsUpdate = true;
  if (geo.attributes.tangent) geo.deleteAttribute('tangent');
}

// Piel: la luz del sol entra un poco en la piel y sale teñida de rojo junto al borde de la sombra propia. Se aproxima
// sumando, donde la cara empieza a dar la espalda al sol, una fracción rojiza de esa luz (ya atenuada por las sombras
// que recibe, porque `directLight` conserva la última luz direccional calculada).
function pielTraslucida(m) {
  m.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float ojo;\nvarying float vOjo;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvOjo = ojo;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float vOjo;')
      // los ojos son húmedos: lisos y algo más reflectantes que la piel, así el sol y el cielo dejan su destello
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix( roughnessFactor, 0.11, vOjo );')
      .replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\nmaterial.specularColor = mix( material.specularColor, vec3( 0.05 ), vOjo );')
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
      #if NUM_DIR_LIGHTS > 0
        float nlPiel = dot( normal, directLight.direction );
        float bordePiel = smoothstep( -0.5, 0.08, nlPiel ) * ( 1.0 - smoothstep( 0.08, 0.6, nlPiel ) ) * ( 1.0 - vOjo );
        reflectedLight.directDiffuse += diffuseColor.rgb * directLight.color * vec3( 0.34, 0.10, 0.055 ) * bordePiel * RECIPROCAL_PI;
      #endif`);
  };
  m.customProgramCacheKey = () => 'piel-y-ojos';
}

// Marca los vértices de los globos oculares (los que siguen a los huesos de los ojos) para darles brillo húmedo.
function marcarOjos(o) {
  const g = o.geometry, sk = o.skeleton;
  if (!sk || !g.attributes.skinIndex || g.attributes.ojo) return;
  const esOjo = sk.bones.map((h) => /[LR]Eye$/.test(h.name));   // «Bip01 LEye» y «Bip01 REye», no los párpados
  const si = g.attributes.skinIndex, sw = g.attributes.skinWeight, a = new Float32Array(si.count);
  for (let i = 0; i < si.count; i++) {
    let w = 0;
    for (let k = 0; k < 4; k++) if (esOjo[si.getComponent(i, k)]) w += sw.getComponent(i, k);
    a[i] = w > 0.5 ? 1 : 0;
  }
  g.setAttribute('ojo', new THREE.BufferAttribute(a, 1));
}

// La ropa con brillo de tela: una pelusa clara en los bordes, como el algodón o la lana a contraluz, y los pliegues algo
// más marcados. Sin eso el overol y la chaqueta se ven como plástico pintado. Solo en el computador: en las gafas queda el
// material estándar, que cuesta menos.
function tela(m) {
  const f = new THREE.MeshPhysicalMaterial();
  THREE.MeshStandardMaterial.prototype.copy.call(f, m);
  f.defines = { STANDARD: '', PHYSICAL: '' };
  f.sheen = 0.75; f.sheenRoughness = 0.5; f.sheenColor.setRGB(0.52, 0.52, 0.55);
  f.normalScale.multiplyScalar(1.3);
  // El mismo material viste las manos y, según la ropa, antebrazos, cuello y piernas: ahí va piel, sin pelusa de tela (que
  // la deja pálida al lado de la cara) y con el mismo borde cálido de la cabeza.
  f.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float piel;\nvarying float vPiel;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvPiel = piel;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float vPiel;')
      .replace('#include <lights_physical_fragment>', `#include <lights_physical_fragment>
      float rgPiel = diffuseColor.g / max( diffuseColor.r, 0.001 ), rbPiel = diffuseColor.b / max( diffuseColor.r, 0.001 );
      float tonoPiel = smoothstep( 0.24, 0.34, rgPiel ) * ( 1.0 - smoothstep( 0.6, 0.72, rgPiel ) ) * ( 1.0 - smoothstep( 0.42, 0.55, rbPiel ) )
        * step( rbPiel, rgPiel ) * smoothstep( 0.04, 0.1, diffuseColor.r );
      float esPiel = max( smoothstep( 0.72, 0.95, vPiel ), smoothstep( 0.2, 0.45, vPiel ) * tonoPiel );
      #ifdef USE_SHEEN
        material.sheenColor *= 1.0 - esPiel;
      #endif`)
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
      #if NUM_DIR_LIGHTS > 0
        float nlMano = dot( normal, directLight.direction );
        float bordeMano = smoothstep( -0.5, 0.08, nlMano ) * ( 1.0 - smoothstep( 0.08, 0.6, nlMano ) ) * esPiel;
        reflectedLight.directDiffuse += diffuseColor.rgb * directLight.color * vec3( 0.34, 0.10, 0.055 ) * bordeMano * RECIPROCAL_PI;
      #endif`);
  };
  f.customProgramCacheKey = () => 'tela-y-piel';
  return f;
}

// Zonas del cuerpo donde puede haber piel: 1 en las manos; 0,5 en brazos, cuello y piernas, donde solo la hay si la ropa
// la deja a la vista (eso lo decide el color, en el sombreador); 0 en el tronco.
function marcarPiel(o) {
  const g = o.geometry, sk = o.skeleton;
  if (!sk || !g.attributes.skinIndex || g.attributes.piel) return;
  const zona = sk.bones.map((h) => (/Hand$|Finger/.test(h.name) ? 1 : /Forearm$|UpperArm$|Neck$|Head$|Calf$|Foot$|Toe/.test(h.name) ? 0.5 : 0));
  const si = g.attributes.skinIndex, sw = g.attributes.skinWeight, a = new Float32Array(si.count);
  for (let i = 0; i < si.count; i++) {
    let z = 0, w = 0;
    for (let k = 0; k < 4; k++) { const peso = sw.getComponent(i, k); z += zona[si.getComponent(i, k)] * peso; w += peso; }
    a[i] = w > 0 ? z / w : 0;
  }
  g.setAttribute('piel', new THREE.BufferAttribute(a, 1));
}

function preparar(gltf) {
  const escena = gltf.scene, telas = new Map();
  escena.traverse((o) => {
    if (!o.isMesh) return;
    let m = o.material;
    if (m.name === 'body' && !LIGERO) {
      marcarPiel(o);
      if (!telas.has(m)) telas.set(m, tela(m));
      m = o.material = telas.get(m);
    }
    if (m.name === 'helmet') suavizarNormales(o.geometry);
    const lados = LIGERO && LADO_LIGERO[m.name];
    if (lados) { reducir(m.map, lados[0]); reducir(m.normalMap, lados[1]); if (m.roughnessMap !== m.map) reducir(m.roughnessMap, lados[1]); }
    for (const t of [m.map, m.normalMap, m.roughnessMap]) if (t) t.anisotropy = anisotropia;
    Object.assign(m, AJUSTE[m.name] || {});
    m.metalness = 0; m.metalnessMap = null;
    if (m.name === 'opacity') m.alphaToCoverage = true;
    if (m.name === 'head') { marcarOjos(o); pielTraslucida(m); }
    o.name = 'persona-' + m.name;
  });
  return escena;
}

export function cargarAvatar(nombre) {
  if (!cache.has(nombre)) {
    const p = cargador.loadAsync(BASE + nombre + '.glb').then(preparar);
    cache.set(nombre, p);
    pendientes.add(p);
    p.finally(() => pendientes.delete(p));
  }
  return cache.get(nombre);
}

const _q1 = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _q3 = new THREE.Quaternion();
const _v1 = new THREE.Vector3(), _v2 = new THREE.Vector3(), _s = new THREE.Vector3();
const _m = new THREE.Matrix4();
const UNO = new THREE.Vector3(1, 1, 1);

// Crea el cuerpo de un avatar y lo ata a los huesos de control. Devuelve el contenedor (va dentro del grupo de la
// persona, después del esqueleto de control) y una promesa que se cumple cuando el modelo ya se ve.
const GEO_VACIA = new THREE.BufferGeometry(), MAT_TESTIGO = new THREE.MeshBasicMaterial({ visible: false });

export function crearCuerpo(nombre, huesos, { sombra = true, alCargar = null } = {}) {
  const D = PERSONAS[nombre];
  if (!D) throw new Error('No hay avatar ' + nombre);
  const cont = new THREE.Group();
  cont.name = 'avatar-' + nombre;
  const mallas = [];
  let lista = null; // entradas en orden jerárquico
  // Testigo: una malla vacía e invisible que existe desde el primer momento. Las estaciones ajustan sus objetos al
  // construirse (orden de dibujo, capas); lo que pongan en el testigo pasa a las mallas del avatar cuando llegan.
  const testigo = new THREE.Mesh(GEO_VACIA, MAT_TESTIGO);
  testigo.name = 'persona-testigo'; testigo.visible = false; testigo.frustumCulled = false;
  cont.add(testigo);
  let ordenVisto = 0, capasVistas = testigo.layers.mask;
  const heredar = () => {
    ordenVisto = testigo.renderOrder; capasVistas = testigo.layers.mask;
    for (const m of mallas) { m.renderOrder = ordenVisto; m.layers.mask = capasVistas; }
  };

  function sincronizar() {
    for (const e of lista) {
      const b = e.hueso;
      if (e.tipo === 0) b.matrixWorld.multiplyMatrices(e.control.matrixWorld, e.off);
      else if (e.tipo === 1) b.matrixWorld.multiplyMatrices(b.parent.matrixWorld, e.local);
      else if (e.tipo === 2) {
        // punta de un dedo: repite, atenuado, el giro de la falange anterior
        _q1.identity().slerp(e.control.quaternion, 0.8);
        _q2.copy(e.qInv).multiply(_q1).multiply(e.q);
        _m.makeRotationFromQuaternion(_q2);
        b.matrix.multiplyMatrices(e.local, _m);
        b.matrixWorld.multiplyMatrices(b.parent.matrixWorld, b.matrix);
      } else {
        // hueso intermedio del tronco: a medio camino entre dos huesos de control
        e.control.matrixWorld.decompose(_v1, _q1, _s);
        e.control2.matrixWorld.decompose(_v2, _q2, _s);
        _q3.copy(_q1).slerp(_q2, e.t).multiply(e.q);
        _v1.setFromMatrixPosition(e.local).applyMatrix4(b.parent.matrixWorld);
        b.matrixWorld.compose(_v1, _q3, _s.multiplyScalar(D.esc));
      }
    }
  }

  cont.updateMatrixWorld = function actualizarMundo() {
    if (this.matrixAutoUpdate) this.updateMatrix();
    if (this.parent) this.matrixWorld.multiplyMatrices(this.parent.matrixWorld, this.matrix); else this.matrixWorld.copy(this.matrix);
    if (lista) {
      let o = this, visible = true;
      while (o) { if (!o.visible) { visible = false; break; } o = o.parent; }
      if (visible) sincronizar();
      if (testigo.renderOrder !== ordenVisto || testigo.layers.mask !== capasVistas) heredar();
    }
    const hijos = this.children;
    for (let i = 0; i < hijos.length; i++) hijos[i].updateMatrixWorld(true);
  };

  const listo = cargarAvatar(nombre).then((original) => {
    const copia = clonarConEsqueleto(original);
    const entradas = [];
    copia.traverse((o) => {
      if (o.isSkinnedMesh) {
        o.castShadow = sombra; o.receiveShadow = true;
        o.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.9, 0), 1.4);
        o.boundingBox = new THREE.Box3(new THREE.Vector3(-1.2, -0.3, -1.2), new THREE.Vector3(1.2, 2.2, 1.2));
        mallas.push(o);
        return;
      }
      if (!o.isBone) return;
      o.updateMatrix();
      o.matrixAutoUpdate = false; o.matrixWorldAutoUpdate = false;
      const d = D.huesos[o.userData.name ?? o.name] ?? D.huesos[o.name.replace(/_/g, ' ')]; // el cargador cambia los espacios por «_»
      const e = { hueso: o, tipo: 1, local: o.matrix.clone() };
      if (d && d.c) {
        e.tipo = 0; e.control = huesos[d.c];
        e.off = new THREE.Matrix4().compose(new THREE.Vector3(d.o[0], d.o[1], d.o[2]), new THREE.Quaternion(d.o[3], d.o[4], d.o[5], d.o[6]), UNO.clone().multiplyScalar(D.esc));
      } else if (d && d.p) {
        e.tipo = 2; e.control = huesos[d.p];
        e.q = new THREE.Quaternion(...d.q); e.qInv = e.q.clone().invert();
      } else if (d && d.m) {
        e.tipo = 3; e.control = huesos[d.m[0]]; e.control2 = huesos[d.m[1]]; e.t = d.m[2];
        e.q = new THREE.Quaternion(...d.q);
      }
      entradas.push(e);
    });
    cont.add(copia);
    lista = entradas;
    heredar();
    alCargar?.(copia, mallas);
    return cont;
  });
  pendientes.add(listo);
  listo.finally(() => pendientes.delete(listo));
  listo.catch((err) => console.warn('No se pudo cargar el avatar', nombre, err));

  return { contenedor: cont, mallas, listo, datos: D, testigo };
}
