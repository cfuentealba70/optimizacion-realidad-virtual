// Calibra los avatares de assets/personas/*.glb contra el esqueleto de control de guia4/humano.js y escribe
// guia4/personas-datos.js. Uso: node tools/personas/calibrar.mjs
//
// El esqueleto de control tiene los huesos alineados con los ejes del mundo y los brazos colgando. Cada avatar viene en
// pose «A». Aquí se calcula, para cada hueso del avatar, cómo queda en la postura de control (posición y giro), y dónde
// van las articulaciones del esqueleto de control para que coincidan con las del avatar. Las unidades se normalizan a
// una figura de 1,75 m, que es la que usan las poses, los alcances de las manos y los accesorios de las estaciones.
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
import * as THREE from '../../vendor/three/three.core.js';

const RAIZ = fileURLToPath(new URL('../..', import.meta.url));
const DIR = join(RAIZ, 'assets', 'personas');
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const ALTO = 1.75;

// dirección de cada segmento en la postura de control (lado izquierdo, +x; el derecho es el espejo)
const DIR_CONTROL = {
  UpperArm: V(0.028, -0.287, -0.015), Forearm: V(0.010, -0.250, 0.024),
  Thigh: V(0.006, -0.425, 0.006), Calf: V(0.002, -0.417, -0.031), Foot: V(0.006, -0.061, 0.143),
  manoP: V(0, -0.097, 0.009), manoS: V(0, 0.006, -0.053),
};
const HIJO = { UpperArm: 'Forearm', Forearm: 'Hand', Thigh: 'Calf', Calf: 'Foot', Foot: 'Toe0' };
const DEDOS = { pulgar: 'Finger0', indice: 'Finger1', medio: 'Finger2', anular: 'Finger3', menique: 'Finger4' };

function leerGlb(archivo) {
  const b = readFileSync(archivo);
  const n = b.readUInt32LE(12);
  return JSON.parse(b.subarray(20, 20 + n).toString('utf8'));
}

function calibrar(archivo) {
  const g = leerGlb(archivo);
  const nodos = g.nodes.map((nd) => {
    const o = new THREE.Object3D();
    o.name = nd.name;
    if (nd.translation) o.position.fromArray(nd.translation);
    if (nd.rotation) o.quaternion.fromArray(nd.rotation);
    if (nd.scale) o.scale.fromArray(nd.scale);
    return o;
  });
  g.nodes.forEach((nd, i) => { for (const c of nd.children || []) nodos[i].add(nodos[c]); });
  const raiz = new THREE.Object3D();
  for (const i of g.scenes[g.scene || 0].nodes) raiz.add(nodos[i]);
  raiz.updateMatrixWorld(true);
  const articulaciones = g.skins[0].joints.map((i) => nodos[i]);
  const por = new Map(articulaciones.map((o) => [o.name, o]));
  const H = (n) => { const o = por.get(n); if (!o) throw new Error(`Falta el hueso ${n} en ${archivo}`); return o; };
  const pos = (n) => H(n).getWorldPosition(V());
  const quat = (n) => H(n).getWorldQuaternion(new THREE.Quaternion());

  // estatura: tope de la pieza de la cabeza (sin casco)
  const prims = g.meshes.flatMap((m) => m.primitives);
  const caja = (nombre) => {
    const p = prims.find((q) => g.materials[q.material].name === nombre);
    if (!p) return null;
    const a = g.accessors[p.attributes.POSITION];
    return { min: a.min, max: a.max };
  };
  const cajaCabeza = caja('head') || caja('body');
  const estatura = cajaCabeza.max[1];
  const esc = ALTO / estatura;

  // ---- giro de calibración de cada hueso (en el mundo, sobre la pose de origen)
  const R = new Map(); // nombre del avatar → cuaternión
  const arco = (a, b) => new THREE.Quaternion().setFromUnitVectors(a.clone().normalize(), b.clone().normalize());
  const giroSobre = (eje, q) => { // parte de q que gira alrededor del eje (descomposición giro-torsión)
    const v = V(q.x, q.y, q.z), p = eje.clone().multiplyScalar(v.dot(eje));
    const t = new THREE.Quaternion(p.x, p.y, p.z, q.w);
    if (t.lengthSq() < 1e-12) return new THREE.Quaternion();
    return t.normalize();
  };
  for (const [L, s] of [['L', 1], ['R', -1]]) {
    const b = (n) => `Bip01 ${L} ${n}`;
    const esp = (v) => V(v.x * s, v.y, v.z);
    for (const seg of ['UpperArm', 'Forearm', 'Thigh', 'Calf']) {
      const d = pos(b(HIJO[seg])).sub(pos(b(seg)));
      R.set(b(seg), arco(d, esp(DIR_CONTROL[seg])));
    }
    // pie: solo gira sobre la vertical, para que la planta siga apoyada
    {
      const d = pos(b('Toe0')).sub(pos(b('Foot'))), o = esp(DIR_CONTROL.Foot);
      const ang = Math.atan2(o.x, o.z) - Math.atan2(d.x, d.z);
      const q = new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), ang);
      R.set(b('Foot'), q); R.set(b('Toe0'), q);
    }
    // mano: dos ejes (hacia los dedos y del índice al meñique)
    {
      const base = (p, sec) => {
        const x = p.clone().normalize();
        const y = sec.clone().addScaledVector(x, -sec.dot(x)).normalize();
        const z = V().crossVectors(x, y);
        return new THREE.Matrix4().makeBasis(x, y, z);
      };
      const mA = base(pos(b('Finger2')).sub(pos(b('Hand'))), pos(b('Finger4')).sub(pos(b('Finger1'))));
      const mC = base(esp(DIR_CONTROL.manoP), esp(DIR_CONTROL.manoS));
      const q = new THREE.Quaternion().setFromRotationMatrix(mC.multiply(mA.transpose()));
      // la torsión que le falta al antebrazo para acompañar a la mano se reparte: 65 % al antebrazo
      const rAnte = R.get(b('Forearm'));
      const resto = q.clone().multiply(rAnte.clone().invert());
      const eje = esp(DIR_CONTROL.Forearm).normalize();
      const tor = giroSobre(eje, resto);
      const parcial = new THREE.Quaternion().slerp(tor, 0.65);
      R.set(b('Forearm'), parcial.multiply(rAnte));
      R.set(b('Hand'), q);
      for (const o of articulaciones) if (o.name.startsWith(b('Finger'))) R.set(o.name, q);
    }
  }
  // los demás heredan el giro del padre; el tronco, el cuello y la cabeza quedan como vienen
  const ident = new THREE.Quaternion();
  const giro = (o) => {
    if (R.has(o.name)) return R.get(o.name);
    if (/Pelvis|Spine|Neck|Head|Clavicle/.test(o.name)) return ident;
    return o.parent && por.has(o.parent.name) ? giro(o.parent) : ident;
  };
  // ---- posiciones en la postura de control (cinemática directa)
  const posCal = new Map();
  const calcular = (o) => {
    if (posCal.has(o.name)) return posCal.get(o.name);
    const padre = o.parent && por.has(o.parent.name) ? o.parent : null;
    let p;
    if (!padre) p = o.getWorldPosition(V());
    else {
      const d = o.getWorldPosition(V()).sub(padre.getWorldPosition(V()));
      p = calcular(padre).clone().add(d.applyQuaternion(giro(padre)));
    }
    posCal.set(o.name, p);
    return p;
  };
  for (const o of articulaciones) calcular(o);
  const qCal = (n) => giro(H(n)).clone().multiply(quat(n));
  const pc = (n) => posCal.get(n).clone().multiplyScalar(esc);

  // ---- articulaciones del esqueleto de control
  const control = { raiz: V(), cadera: pc('Bip01 Pelvis'), columna: pc('Bip01 Spine1'), pecho: pc('Bip01 Spine2'), cuello: pc('Bip01 Neck'), cabeza: pc('Bip01 Head') };
  const mapa = [['Bip01 Pelvis', 'cadera'], ['Bip01 Spine1', 'columna'], ['Bip01 Spine2', 'pecho'], ['Bip01 Neck', 'cuello'], ['Bip01 Head', 'cabeza']];
  const puntas = []; // [hueso del avatar, hueso de control cuyo giro repite]
  for (const [L, l] of [['R', 'D'], ['L', 'I']]) {
    const b = (n) => `Bip01 ${L} ${n}`;
    const par = (av, c) => { control[c] = pc(av); mapa.push([av, c]); };
    par(b('Clavicle'), 'clavicula' + l); par(b('UpperArm'), 'brazo' + l); par(b('Forearm'), 'antebrazo' + l); par(b('Hand'), 'mano' + l);
    for (const [d, f] of Object.entries(DEDOS)) {
      par(b(f), d + l + '1'); par(b(f + '1'), d + l + '2');
      puntas.push([b(f + '2'), d + l + '2']);
    }
    par(b('Thigh'), 'muslo' + l); par(b('Calf'), 'pierna' + l); par(b('Foot'), 'pie' + l); par(b('Toe0'), 'punta' + l);
    par(`Bip01 ${L}Eye`, 'ojo' + l);
    control['parpado' + l] = control['ojo' + l].clone();
    mapa.push([`Bip01 ${L}EyeBlinkTop`, 'parpado' + l]);
  }
  // La articulación de control de la cabeza se ubica respecto de los ojos igual que en la figura de referencia
  // (ojos 7,2 cm arriba y 10,2 cm adelante): así lo que las estaciones cuelgan de la cabeza queda en su sitio.
  control.cabeza.set(0, (control.ojoD.y + control.ojoI.y) / 2 - 0.072, (control.ojoD.z + control.ojoI.z) / 2 - 0.102);
  const r5 = (v) => Math.round(v * 1e5) / 1e5;
  const huesos = {};
  for (const [av, c] of mapa) {
    const p = pc(av).sub(control[c]), q = qCal(av);
    huesos[av] = { c, o: [p.x, p.y, p.z, q.x, q.y, q.z, q.w].map(r5) };
  }
  for (const [av, c] of puntas) { const q = qCal(av); huesos[av] = { p: c, q: [q.x, q.y, q.z, q.w].map(r5) }; }
  { const q = qCal('Bip01 Spine'); huesos['Bip01 Spine'] = { m: ['cadera', 'columna', 0.5], q: [q.x, q.y, q.z, q.w].map(r5) }; }

  const art = {};
  for (const [k, v] of Object.entries(control)) art[k] = [r5(v.x), r5(v.y), r5(v.z)];
  const largoMano = control.medioI1.distanceTo(control.manoI);
  const cajaCasco = caja('helmet');
  return {
    esc: r5(esc), estatura: r5(estatura), gMano: r5(largoMano / 0.0974), art, huesos,
    cabeza: { min: cajaCabeza.min.map((v) => r5(v * esc)), max: cajaCabeza.max.map((v) => r5(v * esc)) },
    casco: cajaCasco ? { min: cajaCasco.min.map((v) => r5(v * esc)), max: cajaCasco.max.map((v) => r5(v * esc)) } : null,
    piezas: prims.map((p) => g.materials[p.material].name),
  };
}

const salida = {};
for (const f of readdirSync(DIR).filter((x) => x.endsWith('.glb')).sort()) {
  salida[f.replace(/\.glb$/, '')] = calibrar(join(DIR, f));
}
const texto = '// Generado por tools/personas/calibrar.mjs a partir de assets/personas/*.glb. No se edita a mano.\n'
  + '// Avatares de Microsoft Rocketbox (licencia MIT). Unidades normalizadas a una figura de 1,75 m.\n'
  + 'export const PERSONAS = ' + JSON.stringify(salida) + ';\n';
writeFileSync(join(RAIZ, 'guia4', 'personas-datos.js'), texto);
for (const [k, v] of Object.entries(salida)) {
  console.log(k, 'estatura', v.estatura, 'esc', v.esc, 'gMano', v.gMano, 'piezas', v.piezas.join(','), 'cadera', v.art.cadera, 'hombroI', v.art.brazoI, 'manoI', v.art.manoI, 'pieI', v.art.pieI, 'ojoI', v.art.ojoI);
}
console.log('personas-datos.js:', (texto.length / 1024).toFixed(1), 'KB');
