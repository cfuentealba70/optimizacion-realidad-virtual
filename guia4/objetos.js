// Objetos escaneados de la obra: modelos de Poly Haven (CC0) preparados con tools/objetos/preparar.py; los créditos están
// en assets/objetos/LICENCIA.txt. Llegan en metros, con el eje y hacia arriba y el origen en la base.
//
// Cada objeto tiene dos archivos: el completo para el computador y uno liviano (<objeto>.ligero.glb, con la cuarta parte de
// los triángulos y texturas a la mitad) para las gafas autónomas. Igual que con las personas, personas=ligero fuerza el
// liviano en el computador y personas=pleno lo evita en las gafas.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

const BASE = new URL('../assets/objetos/', import.meta.url).href;
const MODO = new URLSearchParams(globalThis.location?.search ?? '').get('personas');
export const LIGERO = MODO === 'ligero' || (MODO !== 'pleno' && /OculusBrowser|Quest|Pico/i.test(globalThis.navigator?.userAgent ?? ''));
const cargador = new GLTFLoader();
const cache = new Map();
const pendientes = new Set();
const puestos = new Set();   // todos los grupos de objetos, para ocultar los lejanos

// Promesa que se cumple cuando no queda ningún objeto por cargar (para capturas y pruebas).
export function objetosPendientes() { return pendientes.size; }
export function objetosListos() { return Promise.allSettled([...pendientes]).then(() => (pendientes.size ? objetosListos() : true)); }

function seguir(p) {
  pendientes.add(p);
  p.finally(() => pendientes.delete(p));
  return p;
}

function cargar(nombre) {
  if (!cache.has(nombre)) {
    cache.set(nombre, cargador.loadAsync(`${BASE}${nombre}${LIGERO ? '.ligero' : ''}.glb`).then((gltf) => {
      gltf.scene.updateMatrixWorld(true);
      gltf.scene.traverse((o) => {
        if (!o.isMesh) return;
        for (const t of [o.material.map, o.material.normalMap]) if (t) t.anisotropy = 4;
        // Vidrio con «transmisión» (el visor del generador): para refractar lo que hay detrás, three.js dibuja toda la
        // escena una vez más en cada cuadro (y en las gafas, por cada ojo). En una pieza de pocos centímetros eso no se
        // ve y cuesta un tercio del cuadro: queda como vidrio translúcido común, que refleja el cielo.
        const m = o.material;
        if (m.transmission > 0) Object.assign(m, { transmission: 0, thickness: 0, transparent: true, opacity: 0.32, depthWrite: false, roughness: Math.min(m.roughness, 0.1), envMapIntensity: 1.5 });
      });
      return { escena: gltf.scene, caja: new THREE.Box3().setFromObject(gltf.scene) };
    }));
  }
  return cache.get(nombre);
}

// Oculta los objetos que quedan a más de `radio` metros de la cámara: a esa distancia no se distinguen, y en las gafas
// cada uno cuesta varias llamadas de dibujo (una por ojo y otra en el mapa de sombras).
const _v = new THREE.Vector3();
export function ocultarLejanos(camara, radio) {
  for (const g of puestos) {
    if (!g.parent) { puestos.delete(g); continue; }
    g.visible = _v.copy(g.userData.medio).applyMatrix4(g.matrixWorld).distanceToSquared(camara) < radio * radio;
  }
}

// Pone copias de un objeto bajo `padre`. Cada lugar es [x, y, z, giro, escala, tumbado]: `giro` en torno a la vertical y
// `tumbado` para acostarlo sobre su cara (un neumático apilado, un barril volcado). El grupo se devuelve de inmediato y
// las copias aparecen al terminar la descarga, en una sola llamada de dibujo por malla del modelo.
export function ponerObjeto(nombre, lugares, { padre = null, sombra = true } = {}) {
  const grupo = new THREE.Group();
  grupo.name = `objeto-${nombre}`;
  if (padre) padre.add(grupo);
  // punto medio de las copias, para medir la distancia a la cámara
  const medio = new THREE.Vector3();
  for (const [x, y, z] of lugares) medio.add(_v.set(x, y, z));
  grupo.userData.medio = medio.multiplyScalar(1 / Math.max(1, lugares.length));
  puestos.add(grupo);
  grupo.userData.listo = seguir(cargar(nombre).then(({ escena, caja }) => {
    const m = new THREE.Matrix4(), base = new THREE.Matrix4(), q = new THREE.Quaternion(), Y = new THREE.Vector3(0, 1, 0);
    const centro = caja.getCenter(new THREE.Vector3()), tam = caja.getSize(new THREE.Vector3());
    // de pie: la base del modelo queda en la altura pedida, aunque su origen venga en el centro. Si el origen queda fuera
    // de la planta del modelo (hay escaneos que lo traen a varios metros), además se centra.
    const fuera = caja.min.x > 0 || caja.max.x < 0 || caja.min.z > 0 || caja.max.z < 0;
    const apoyar = new THREE.Matrix4().makeTranslation(fuera ? -centro.x : 0, -caja.min.y, fuera ? -centro.z : 0);
    // acostado: el centro del modelo va al origen, gira un cuarto de vuelta y queda apoyado sobre lo que era su frente
    const acostar = new THREE.Matrix4().makeTranslation(0, tam.z / 2, 0)
      .multiply(new THREE.Matrix4().makeRotationX(Math.PI / 2)).multiply(new THREE.Matrix4().makeTranslation(-centro.x, -centro.y, -centro.z));
    escena.traverse((o) => {
      if (!o.isMesh) return;
      const inst = new THREE.InstancedMesh(o.geometry, o.material, lugares.length);
      lugares.forEach(([x, y, z, giro = 0, escala = 1, tumbado = false], i) => {
        base.compose(new THREE.Vector3(x, y, z), q.setFromAxisAngle(Y, giro), new THREE.Vector3(escala, escala, escala));
        m.copy(base).multiply(tumbado ? acostar : apoyar);
        inst.setMatrixAt(i, m.multiply(o.matrixWorld));
      });
      inst.castShadow = sombra; inst.receiveShadow = true;
      grupo.add(inst);
    });
    return grupo;
  }).catch((e) => { console.warn(`No se pudo cargar el objeto ${nombre}`, e); return grupo; }));
  return grupo;
}

// Sacos apilados sobre un pallet de 1,2 × 1,0 m, trabados como en obra: cada capa lleva tres sacos a lo ancho y dos a lo
// largo, y la capa siguiente va al revés. Devuelve los lugares para `ponerObjeto('cement_bag_pila', …)` en el marco donde
// está el pallet: (x, z) y `giro` son los del pallet, `base` la altura de su cubierta y `encima` los sacos sueltos de arriba.
const ruido = (i, k) => { const s = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return s - Math.floor(s) - 0.5; };
export function pilaDeSacos(x, z, giro, capas, base = 0.122, { escala = 0.86, paso = 0.128, encima = 0 } = {}) {
  const c = Math.cos(giro), s = Math.sin(giro), lugares = [];
  let i = 0;
  const poner = (lx, y, lz, g) => {
    lx += ruido(i, 1) * 0.03; lz += ruido(i, 2) * 0.03;
    lugares.push([x + lx * c + lz * s, y, z - lx * s + lz * c, giro + g + ruido(i, 3) * 0.08, escala]);
    i++;
  };
  for (let capa = 0; capa < capas; capa++) {
    const lado = capa % 2 ? -1 : 1, y = base + capa * paso;
    for (const lx of [-0.4, 0, 0.4]) poner(lx, y, -0.2 * lado, capa % 2 ? Math.PI : 0);
    for (const lx of [-0.3, 0.3]) poner(lx, y, 0.3 * lado, lx < 0 ? Math.PI / 2 : -Math.PI / 2);
  }
  for (let e = 0; e < encima; e++) poner(-0.2 + e * 0.45, base + capas * paso, 0.08 - e * 0.2, Math.PI / 2 + 0.3 - e * 0.55);
  return lugares;
}

// Utilería de cada estación: objetos escaneados que acompañan a lo que se mide, en lugares despejados y fuera del paso.
// Cada entrada es [objeto, x, z, giro, tumbado, alto] en las coordenadas de la estación; `alto` es la altura sobre el
// terreno (0 por omisión; el espesor de una losa o lo que haya debajo si va apilado).
export const UTILERIA = {
  cisterna: [['portable_generator', -8.75, -4.35, 0.6], ['metal_jerrycan_green', -9.4, -5.15, 1.9], ['metal_toolbox', -3.6, 3.4, -0.4, false, 0.02], ['old_military_compressor', -10.6, -3.4, 0.5]],
  arena: [['hand_truck', 7.09, 0.07, 2.2], ['metal_jerrycan_green', 5.75, 2.13, 0.8],
    ['rusted_spade_01', 8.15, 0.51, 0.7, true, 0.025], ['picke_dirty_01', 6.9, 2.13, 2.4, true, 0.025]],
  caja: [['cardboard_box_01', 1.85, 1.0, 0.3], ['cardboard_box_01', 2.42, 1.06, -0.5], ['cardboard_box_01', 1.88, 1.02, 0.9, false, 0.34], ['hand_truck', -2.24, 1.0, -0.6],
    ['industrial_storage_cart', -4.0, 1.6, 0.25]],
  grava: [['metal_toolbox', -7.42, 0.2, 0.5], ['old_tyre', -7.75, -2.11, 0.2, true], ['old_tyre', -7.72, -2.08, 1.3, true, 0.165], ['sledgehammer_01', -8.98, 0.59, 1.1, true],
    ['cement_bag', -8.7, 1.5, 0.3], ['cement_bag', -8.66, 1.53, 0.55, false, 0.17], ['rusted_spade_01', -7.42, 1.35, 1.9, true, 0.018]],
  escalera: [['wooden_ladder_02', -9.76, 3.98, 0.4], ['metal_toolbox', -7.94, 4.58, -0.7], ['trashbag', -2.5, 6.38, 0], ['trashbag', -3.05, 6.6, 1.7],
    ['cement_bag', -3.34, -4.7, 0.2, false, 0.015], ['cement_bag', -2.8, -4.62, -0.1, false, 0.015], ['cement_bag', -3.07, -4.66, 0.5, false, 0.175],
    ['metal_trash_can', -1.07, 6.97, 0.1, false, 0.015], ['carretilla', -3.3, 5.35, -2.12, false, 0.015]],
  postes: [['metal_toolbox', 9.69, 1.3, 0.9], ['wooden_ladder_02', 8.9, 3.94, -0.5], ['utility_box_02', 10.84, 1.3, -1.57]],
  ondas: [['painted_wooden_bench', -9.5, 13.8, 2.3]],
  aviones: [['portable_generator', 4.24, -2.65, 1.2], ['metal_jerrycan_green', 5.05, -3.2, 0.4], ['plastic_crate_02', 4.13, -1.62, 0.2], ['plastic_crate_02', 4.15, -1.6, 0.32, false, 0.254],
    ['utility_box_01', 5.24, -2.65, 1.2, false, 0.012]],
  canaleta: [['metal_toolbox', 6.2, -0.29, -0.3], ['hand_truck', 9.03, 0.04, 2.6], ['trashbag', 8.25, 0.3, 0.5], ['portable_welding_cart', 7.3, 1.4, -0.7], ['tool_cart', 7.55, -0.29, 1.2]],
  cerco: [['metal_toolbox', -1.2, 2.84, 0.7], ['wooden_crate_02', 3.65, 2.64, 0.15], ['propane_tank', 5.73, 3.29, 0],
    ['cement_bag', 2.4, 3.2, 1.2], ['cement_bag', 2.43, 3.17, 1.5, false, 0.17], ['rusted_spade_01', 3.21, 4.01, 0.4, true],
    ['picke_dirty_01', -0.14, 3.28, 2.0, true, 0.012], ['drill_01', 3.6, 2.62, 0.8, false, 0.464]],
  roldana: [['metal_toolbox', 4.67, 3.49, 0.4], ['barrel_03', 8.42, 3.02, 0], ['hand_truck', 10.91, 2.71, -1.0], ['lifebuoy', 7.3, 4.0, 0.4, true], ['life_jacket', 8.45, 4.0, 0.9, true, 0.012],
    ['betonera', -2.55, -1.6, 1.15], ['carretilla', -3.3, -3.1, 0.5]],
  dron: [['plastic_crate_02', -2.0, 1.6, 0.3], ['metal_toolbox', 0.51, 2.94, 1.0], ['tool_cart', -1.05, 2.55, -0.5, false, 0.012]],
  deposito: [['metal_tool_chest', -0.16, 26.78, 0.5, false, 0.12], ['barrel_01', -5.11, 29.12, 0, false, 0.12], ['plastic_crate_02', 0.33, 29.72, 0.9],
    ['industrial_storage_cart', 1.9, 27.6, -0.3, false, 0.12], ['utility_box_02', 0.28, 27.84, 3.14, false, 0.025], ['tool_cart', 1.68, 29.72, 0.4, false, 0.025]],
  autos: [['old_tyre', 13.2, -7.6, 0.3, true], ['old_tyre', 13.22, -7.57, 1.5, true, 0.165], ['metal_jerrycan_green', 14.1, -8.0, 0.8], ['metal_toolbox', 11.57, 11.2, -0.4],
    ['concrete_road_barrier_02', 15.0, -9.3, 0.15], ['concrete_road_barrier_02', 12.0, -9.6, -0.1], ['utility_box_01', 12.71, -8.89, 0.3]],
  viga: [['dead_tree_trunk_02', -3.4, -0.6, 1.57], ['dead_tree_trunk', -2.35, 0.1, 1.52], ['dead_tree_trunk', -2.7, 0.55, 1.63], ['tree_stump_01', 3.6, -1.7, 0.4],
    ['wooden_axe', 3.1, -0.85, 2.2], ['handsaw_wood', 2.6, 2.95, 0.7]],
  sombra: [['worn_metal_rack', 3.4, -5.72, 0], ['worn_metal_rack', 4.35, -5.72, 0], ['worn_metal_rack', 5.3, -5.72, 0], ['worn_metal_rack', -10.65, 3.0, 1.57],
    ['flood_lights', 9.7, 3.9, -0.7], ['cardboard_box_01', 4.2, -4.9, 0.4], ['industrial_storage_cart', 8.2, -4.6, 0.2]],
  letrero: [['binoculars', -4.1, 1.1, 0.6, false, 0.9]],
};

// Pone la utilería de una estación dentro de su grupo. `suelo(x, z)` da la altura del terreno en coordenadas del mundo.
// Devuelve el grupo que la reúne (o null si la estación no tiene).
export function ambientar(id, grupo, suelo = null) {
  const lista = UTILERIA[id];
  if (!lista || !lista.length) return null;
  const raiz = new THREE.Group();
  raiz.name = 'utileria';
  grupo.updateMatrixWorld(true);
  const p = new THREE.Vector3(), porObjeto = new Map();
  for (const [nombre, x, z, giro = 0, tumbado = false, alto = 0] of lista) {
    p.set(x, 0, z).applyMatrix4(grupo.matrixWorld);
    const y = (suelo ? suelo(p.x, p.z) - grupo.position.y : 0) + alto;
    if (!porObjeto.has(nombre)) porObjeto.set(nombre, []);
    porObjeto.get(nombre).push([x, y, z, giro, 1, tumbado]);
  }
  for (const [nombre, lugares] of porObjeto) ponerObjeto(nombre, lugares, { padre: raiz });
  grupo.add(raiz);
  return raiz;
}
