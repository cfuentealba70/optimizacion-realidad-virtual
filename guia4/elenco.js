// Reparto: qué avatar realista representa a cada persona de las estaciones, y qué accesorios lleva.
// Las estaciones pueden fijar el avatar con la opción `avatar`; sin ella se elige por el atuendo pedido y la semilla.
import * as THREE from 'three';
import { PERSONAS, cargarAvatar } from './avatar.js';

const tiene = (n) => !!PERSONAS[n];
// ?personas=dibujo vuelve a las figuras dibujadas por código (para comparar y para equipos muy limitados)
const DIBUJO = typeof location !== 'undefined' && new URLSearchParams(location.search).get('personas') === 'dibujo';
const OBREROS = ['Construction_Male_05', 'Construction_Male_06', 'Construction_Male_03', 'Construction_Male_04', 'Construction_Male_02', 'Construction_Male_08', 'Construction_Male_07'];
const INGENIERAS = ['Female_Adult_04', 'Construction_Female_01', 'Female_Adult_07', 'Female_Adult_13'];
const VECINAS = ['Female_Adult_01', 'Female_Adult_08', 'Female_Adult_17'];
const VECINOS = ['Male_Adult_07', 'Male_Adult_08', 'Male_Adult_12', 'Male_Adult_14', 'Male_Adult_05'];

// Devuelve el nombre del avatar para las opciones de kit.persona, o null si la persona se dibuja por código.
export function elegirAvatar(o, semilla = 1) {
  if (DIBUJO) return null;
  if (o.avatar) return tiene(o.avatar) ? o.avatar : null;
  const de = (lista) => {
    const ok = lista.filter(tiene);
    return ok.length ? ok[Math.abs(Math.round(semilla) * 7 + 3) % ok.length] : null;
  };
  const pre = o.preset;
  if (o.mujer) {
    if (pre === 'obrera') return de(['Construction_Female_01']);
    if (pre === 'ingeniera') return de(INGENIERAS);
    if (pre === 'controladora') return de(['Female_Adult_15']);
    return de(VECINAS);
  }
  if (pre === 'controlador') return de(['Business_Male_06']);
  if (pre === 'capataz') return de(['Construction_Male_02']);
  if (pre === 'civil' || (!o.casco && !o.chaleco)) return de(VECINOS);
  if (o.chaleco === 'naranjo') return de(['Construction_Male_07']) ?? de(OBREROS);
  return de(OBREROS);
}

// ------------------------------------------------------------------ accesorios
const CASCO_DONANTE = 'Construction_Male_05';
const BLANCO = new THREE.Color('#f3f2ec');
const CASCO_DE_COLOR = new Set(['Construction_Male_07']); // su casco ya viene pintado: no se tiñe
let geoCasco = null; // geometría del casco del donante, en unidades normalizadas y relativa a la articulación de la cabeza

function cascoPrestado() {
  if (!geoCasco) {
    geoCasco = cargarAvatar(CASCO_DONANTE).then((escena) => {
      let malla = null;
      escena.traverse((o) => { if (o.isMesh && o.name === 'persona-helmet') malla = o; });
      const D = PERSONAS[CASCO_DONANTE];
      const g = malla.geometry.clone();
      g.deleteAttribute('skinIndex'); g.deleteAttribute('skinWeight');
      g.scale(D.esc, D.esc, D.esc);
      g.translate(-D.art.cabeza[0], -D.art.cabeza[1], -D.art.cabeza[2]);
      g.computeBoundingBox(); g.computeBoundingSphere();
      return { geo: g, mat: malla.material, datos: D };
    });
  }
  return geoCasco;
}

const matOscuro = new THREE.MeshStandardMaterial({ color: 0x17181a, roughness: 0.55, metalness: 0.1 });
const matEspuma = new THREE.MeshStandardMaterial({ color: 0x0c0c0d, roughness: 0.95 });
const matMetal = new THREE.MeshStandardMaterial({ color: 0xb9bcc0, roughness: 0.3, metalness: 0.9 });
const matLente = new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.05, metalness: 0, transparent: true, opacity: 0.16, envMapIntensity: 1.6, depthWrite: false });

// Audífonos con micrófono (torre de control): banda sobre la cabeza, copas en las orejas y brazo hacia la boca.
function audifonos(h) {
  const D = h.datos, c = D.art.cabeza, caja = D.cabeza;
  const g = new THREE.Group(); g.name = 'audifonos';
  const yOreja = D.art.ojoI[1] - 0.012 - c[1], zOreja = (caja.min[2] + caja.max[2]) / 2 - 0.012 - c[2];
  const medio = Math.min(caja.max[0], 0.098) - 0.004, tope = caja.max[1] - c[1] + 0.008;
  const banda = new THREE.Mesh(new THREE.TorusGeometry(medio + 0.012, 0.0065, 8, 28, Math.PI), matOscuro);
  banda.scale.set(1, (tope - yOreja) / (medio + 0.012), 1.6);
  banda.position.set(0, yOreja, zOreja);
  g.add(banda);
  for (const s of [-1, 1]) {
    const copa = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.04, 0.026, 20), matOscuro);
    copa.rotation.z = Math.PI / 2; copa.position.set(s * (medio + 0.012), yOreja - 0.004, zOreja);
    const almohada = new THREE.Mesh(new THREE.TorusGeometry(0.03, 0.011, 8, 18), matEspuma);
    almohada.rotation.y = Math.PI / 2; almohada.position.set(s * (medio + 0.001), yOreja - 0.004, zOreja);
    g.add(copa, almohada);
  }
  const boca = new THREE.Vector3(0.028, D.art.ojoI[1] - 0.075 - c[1], caja.max[2] - c[2] + 0.012);
  const curva = new THREE.CatmullRomCurve3([
    new THREE.Vector3(medio + 0.02, yOreja - 0.012, zOreja + 0.01), new THREE.Vector3(medio + 0.018, yOreja - 0.05, zOreja + 0.05),
    new THREE.Vector3(medio - 0.012, boca.y - 0.004, boca.z - 0.035), boca,
  ]);
  g.add(new THREE.Mesh(new THREE.TubeGeometry(curva, 18, 0.0028, 6), matOscuro));
  const micro = new THREE.Mesh(new THREE.CapsuleGeometry(0.0075, 0.014, 4, 10), matEspuma);
  micro.position.copy(boca); micro.rotation.z = Math.PI / 2; micro.rotation.y = 0.5;
  g.add(micro);
  g.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  h.huesos.cabeza.add(g);
}

// Lentes de seguridad o de aumento: dos aros, puente y patillas a la altura de los ojos.
function lentes(h) {
  const D = h.datos, c = D.art.cabeza, caja = D.cabeza;
  const oI = D.art.ojoI, g = new THREE.Group(); g.name = 'lentes';
  const y = oI[1] - c[1] - 0.002, z = oI[2] - c[2] + 0.021, x = oI[0];
  for (const s of [-1, 1]) {
    const aro = new THREE.Mesh(new THREE.TorusGeometry(0.0235, 0.0016, 6, 22), matOscuro);
    aro.scale.set(1.12, 0.84, 1); aro.position.set(s * x, y, z); aro.rotation.y = -s * 0.1;
    const vidrio = new THREE.Mesh(new THREE.CircleGeometry(0.0235, 20), matLente);
    vidrio.scale.set(1.12, 0.84, 1); vidrio.position.copy(aro.position); vidrio.rotation.y = aro.rotation.y; vidrio.renderOrder = 3;
    const patilla = new THREE.Mesh(new THREE.CylinderGeometry(0.0013, 0.0013, 0.1, 5), matOscuro);
    const xP = s * (x + 0.028), zFin = (caja.min[2] + caja.max[2]) / 2 - 0.01 - c[2];
    patilla.rotation.x = Math.PI / 2; patilla.scale.y = Math.max(0.5, (z - zFin) / 0.1);
    patilla.position.set(xP + s * 0.012, y + 0.004, (z + zFin) / 2); patilla.rotation.z = s * 0.16;
    g.add(aro, vidrio, patilla);
  }
  const puente = new THREE.Mesh(new THREE.CylinderGeometry(0.0014, 0.0014, Math.max(0.008, 2 * x - 0.05), 5), matMetal.clone());
  puente.material = matOscuro; puente.rotation.z = Math.PI / 2; puente.position.set(0, y + 0.004, z + 0.001);
  g.add(puente);
  g.traverse((o) => { if (o.isMesh) o.castShadow = false; });
  h.huesos.cabeza.add(g);
}

// El pelo que quedaría atravesando el casco se recoge dentro de la copa: los vértices de la cabeza y del pelo que
// están sobre el ala y fuera de un elipsoide algo menor que el casco se llevan a ese elipsoide.
const aplastadas = new Map();
function aplastarPelo(h, casco, cajaGeo, { ala: alaRel = null, mx = 0.02, my = 0.006, mz = 0.03, dz = -0.012 } = {}) {
  const D = h.datos, c = D.art.cabeza, k = casco.scale.x, pc = casco.position;
  const min = cajaGeo.min, max = cajaGeo.max;
  const ala = alaRel ?? pc.y + (min.y + 0.03) * k;
  const cx = 0, cz = pc.z + ((min.z + max.z) / 2 + dz) * k; // la copa del casco queda algo más atrás que su caja
  const rx = ((max.x - min.x) / 2 - mx) * k, ry = (pc.y + max.y * k - ala) - my * k, rz = ((max.z - min.z) / 2 - mz) * k;
  for (const m of h.mallas) {
    if (m.name !== 'persona-head' && m.name !== 'persona-opacity') continue;
    const clave = h.avatar + '|' + m.name + '|' + [k, pc.y, cz, ala, rx, ry, rz].map((v) => v.toFixed(3)).join(',');
    if (!aplastadas.has(clave)) {
      const g = m.geometry.clone(), P = g.attributes.position.clone(), e = D.esc;
      for (let i = 0; i < P.count; i++) {
        const x = P.getX(i) * e - c[0], y = P.getY(i) * e - c[1], z = P.getZ(i) * e - c[2];
        if (y < ala) continue;
        const dx = (x - cx) / rx, dy = (y - ala) / ry, dz = (z - cz) / rz;
        const r = Math.hypot(dx, dy, dz);
        if (r <= 1) continue;
        P.setXYZ(i, (cx + (x - cx) / r + c[0]) / e, (ala + (y - ala) / r + c[1]) / e, (cz + (z - cz) / r + c[2]) / e);
      }
      g.setAttribute('position', P);
      aplastadas.set(clave, g);
    }
    m.geometry = aplastadas.get(clave);
  }
}

// Accesorios rígidos que van en los huesos de control (casco, audífonos, lentes) y ajustes de las piezas del avatar.
export function accesorios(h, o) {
  const D = h.datos;
  const propio = D.piezas.includes('helmet');
  if (propio) {
    h.listo.then(() => {
      for (const m of h.mallas) {
        if (m.name !== 'persona-helmet') continue;
        if (o.casco === null || o.casco === false) { m.visible = false; continue; }
        if (typeof o.casco === 'string' && !CASCO_DE_COLOR.has(h.avatar)) {
          const col = new THREE.Color(o.casco);
          if (col.getHSL({}).s > 0.25) { m.material = m.material.clone(); m.material.color.copy(col).lerp(BLANCO, 0.12); }
        }
      }
    });
  } else if (o.casco) {
    Promise.all([cascoPrestado(), h.listo]).then(([{ geo, mat, datos: Dd }]) => {
      const kW = D.art.cabeza, kD = Dd.art.cabeza, oW = D.art.ojoI, oD = Dd.art.ojoI;
      // el casco se ubica respecto de los ojos, como en el donante, y se ajusta al ancho de la cara
      const k = THREE.MathUtils.clamp(oW[0] / oD[0], 0.95, 1.05) * (o.escalaCasco ?? 1.03);
      const m = new THREE.Mesh(geo, mat.clone());
      m.name = 'casco';
      if (typeof o.casco === 'string') { const col = new THREE.Color(o.casco); if (col.getHSL({}).s > 0.25) m.material.color.copy(col).lerp(BLANCO, 0.12); }
      m.scale.setScalar(k);
      const ojoD = [0, oD[1] - kD[1], oD[2] - kD[2]], ojoW = [0, oW[1] - kW[1], oW[2] - kW[2]];
      m.position.set(0, ojoW[1] - ojoD[1] * k + (o.subeCasco ?? 0.004), ojoW[2] - ojoD[2] * k + (o.avanzaCasco ?? 0));
      m.castShadow = o.sombra !== false; m.receiveShadow = true;
      m.renderOrder = h.testigo.renderOrder; m.layers.mask = h.testigo.layers.mask;
      h.huesos.cabeza.add(m);
      h.casco = m;
      aplastarPelo(h, m, geo.boundingBox);
    });
  }
  // para gorros y otros tocados que pone la estación: recoge bajo la prenda el pelo que la atravesaría
  h.cubrirPelo = (malla, opc = {}) => h.listo.then(() => {
    if (!malla.geometry.boundingBox) malla.geometry.computeBoundingBox();
    aplastarPelo(h, malla, malla.geometry.boundingBox, { mx: 0.008, my: 0.008, mz: 0.008, dz: 0, ...opc });
  });
  if (o.audifonos && !/Construction_Male_01/.test(h.avatar)) audifonos(h);
  if (o.lentes && !/Construction_Male_01/.test(h.avatar)) lentes(h);
  if (o.sombra === false) h.listo.then(() => { for (const m of h.mallas) m.castShadow = false; });
}
