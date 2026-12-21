// Vehículos realistas de la Guía 4: modelos con licencia CC BY 4.0 preparados con tools/vehiculos/preparar.py (los
// créditos están en assets/vehiculos/LICENCIA.txt). Todos llegan en el marco de la escena: x hacia adelante, y hacia
// arriba, z a la derecha, con el origen en el suelo y al centro de los ejes.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

const BASE = new URL('../assets/vehiculos/', import.meta.url).href;
const cargador = new GLTFLoader();
const cache = new Map();
const pendientes = new Set();
let anisotropia = 4;

export function configurarVehiculos({ renderer = null } = {}) {
  if (renderer) anisotropia = Math.min(8, renderer.capabilities.getMaxAnisotropy());
}

// Promesa que se cumple cuando no queda ningún vehículo por cargar (para capturas y pruebas).
export function vehiculosPendientes() { return pendientes.size; }
export function vehiculosListos() { return Promise.allSettled([...pendientes]).then(() => (pendientes.size ? vehiculosListos() : true)); }

function seguir(p) {
  pendientes.add(p);
  p.finally(() => pendientes.delete(p));
  return p;
}

// En las gafas autónomas, que tienen menos memoria de video, el relieve y la rugosidad van a la mitad de tamaño
// (igual que las personas: personas=ligero lo fuerza en el escritorio y personas=pleno lo evita en las gafas).
const MODO = new URLSearchParams(globalThis.location?.search ?? '').get('personas');
const LIGERO = MODO === 'ligero' || (MODO !== 'pleno' && /OculusBrowser|Quest|Pico/i.test(globalThis.navigator?.userAgent ?? ''));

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

const vidrioAuto = new THREE.MeshStandardMaterial({ name: 'glass', color: 0x1b2429, transparent: true, opacity: 0.5, roughness: 0.04, metalness: 0.25, envMapIntensity: 2.4, depthWrite: false });

// Ajustes por material: lo que el modelo no trae resuelto para esta escena (reflejos del cielo, vidrios y sombras).
const AJUSTE = {
  body: (m) => { m.envMapIntensity = 1.15; },
  wheel: (m) => { m.metalness = 0.5; m.envMapIntensity = 1.1; },
  glass: (m, o) => { o.material = vidrioAuto; o.castShadow = false; o.renderOrder = 2; },
  optics: (m) => { m.roughness = 0.12; m.envMapIntensity = 1.6; m.emissiveMap = m.map; m.emissive.set(0xffffff); m.emissiveIntensity = 0.28; },
  carroceria: (m) => { m.envMapIntensity = 1.0; },
  ruedas: (m) => { m.envMapIntensity = 0.85; },
  detalles: (m) => { m.envMapIntensity = 1.2; m.emissiveIntensity = 0.7; },
  vidrios: (m, o) => { m.depthWrite = false; m.roughness = 0.05; m.metalness = 0.3; m.envMapIntensity = 2.2; m.side = THREE.FrontSide; o.castShadow = false; o.renderOrder = 2; },
};

function cargar(nombre) {
  if (!cache.has(nombre)) {
    cache.set(nombre, seguir(cargador.loadAsync(`${BASE}${nombre}.glb`).then((gltf) => {
      gltf.scene.traverse((o) => {
        if (!o.isMesh) return;
        o.castShadow = true; o.receiveShadow = true;
        const m = o.material;
        for (const t of [m.map, m.roughnessMap, m.normalMap, m.emissiveMap]) if (t) t.anisotropy = anisotropia;
        if (LIGERO) for (const t of new Set([m.roughnessMap, m.metalnessMap, m.aoMap, m.normalMap])) reducir(t, 512);
        AJUSTE[m.name]?.(m, o);
      });
      return gltf.scene;
    })));
  }
  return cache.get(nombre);
}

function crear(nombre, escala, alCargar, armar) {
  const grupo = new THREE.Group();
  grupo.name = `vehiculo-${nombre}`;
  grupo.userData.listo = seguir(cargar(nombre).then((escena) => {
    const copia = escena.clone(true);
    copia.scale.setScalar(escala);
    const modelo = copia.getObjectByName('modelo') ?? copia;
    grupo.userData.datos = modelo.userData;
    armar?.(modelo);
    grupo.add(copia);
    alCargar?.(grupo);
    return grupo;
  }).catch((e) => { console.warn(`No se pudo cargar el vehículo ${nombre}`, e); return grupo; }));
  return grupo;
}

// Auto ('sedan' o 'hatchback'). El grupo se devuelve de inmediato y el modelo aparece al terminar la descarga.
// userData.girar(recorrido) hace rodar las ruedas según la distancia recorrida, en metros.
export function crearAuto(nombre, { escala = 1, alCargar = null } = {}) {
  const pivotes = [];
  let radio = 0.3 * escala;
  const auto = crear(nombre, escala, alCargar, (modelo) => {
    radio = (modelo.userData.ruedas?.[0]?.[3] ?? 0.3) * escala;
    for (const r of modelo.children.filter((o) => o.name.startsWith('rueda_'))) {
      const p = new THREE.Group();
      p.position.copy(r.position); r.position.set(0, 0, 0);
      modelo.add(p); p.add(r); pivotes.push(p);
    }
    auto.userData.girar(auto.userData.recorrido ?? 0);
  });
  auto.userData.girar = (recorrido) => { const a = -recorrido / radio; for (const p of pivotes) p.rotation.z = a; };
  return auto;
}

// Cargador frontal estacionado con el balde apoyado en el suelo (hacia +x); mide 2,9 m de alto por 6 m de largo.
export function crearCargador({ escala = 1, alCargar = null } = {}) { return crear('cargador', escala, alCargar); }
