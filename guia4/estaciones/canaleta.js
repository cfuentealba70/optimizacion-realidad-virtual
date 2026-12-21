// Problema complementario 1 (vinculado con el Ejemplo 3). Canaleta de aguas lluvias de mayor caudal.
// Una plancha galvanizada de 30 cm se dobla en tres partes de 10 cm: cada costado se abre x cm y sube h cm (x² + h² = 10²).
// La canaleta recoge el agua del techo de la bodega de faena y la lleva a la cisterna del Ejemplo 3. Un obrero dobla la
// plancha en la plegadora y un perfil ampliado 8:1 muestra la sección, que se cambia arrastrando la esfera naranja.
import { CANALETA as M } from '../../src/math/guia4.js';

const ESC = 8;          // escala del perfil ampliado
const CM = 0.01;        // metros por centímetro
const PI = Math.PI;

export default {
  id: 'canaleta',
  tipo: 'optimizacion',
  etiqueta: 'Problema complementario 1 · Optimización',
  titulo: 'Canaleta de mayor caudal',
  resumen: 'Vinculado con el Ejemplo 3: la canaleta de la bodega lleva el agua lluvia a la cisterna. Se fabrica con una plancha galvanizada de 30 cm de ancho, doblada en tres partes de 10 cm: el fondo y dos costados que se abren x cm hacia afuera y suben h cm. ¿Qué apertura x da la sección de mayor área, es decir, la canaleta que conduce más agua?',

  crear(kit, est) {
    const { THREE } = kit;
    const g = est.grupo;
    const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
    const s = { x: 2, revelar: false, cambio: true, tAsa: 0 };
    const rev = new URLSearchParams(location.search).get('rev');
    if (rev && /x:([\d.]+)/.test(rev)) s.x = Math.min(10, Math.max(0, Number(RegExp.$1)));

    // ------------------------------------------------------------ materiales
    const galv = kit.mat('metal', { repeat: [4, 1], color: 0xe4e9eb, metalness: 0.4, roughness: 0.42, normalScale: 0.2 });
    galv.side = THREE.DoubleSide;
    const zinc = kit.mat('ribbed', { repeat: [9, 1], color: 0xd3d9dc, metalness: 0.35, roughness: 0.5, normalScale: 1 });
    const muroBodega = kit.mat('ribbed', { repeat: [7, 1], color: 0x6f8b73, metalness: 0.25, roughness: 0.6, normalScale: 1 });
    const marco = kit.mat('metal', { repeat: [1, 1], color: 0x4a5a4c, metalness: 0.4, roughness: 0.55 });
    const losa = kit.mat('concrete', { repeat: [3, 2], color: 0xc9c4ba, normalScale: 0.6 });
    losa.polygonOffset = true; losa.polygonOffsetFactor = -3; losa.polygonOffsetUnits = -3;
    const madera = kit.mat('wood', { repeat: [1, 1], color: 0xb08a5c });
    const pvc = new THREE.MeshStandardMaterial({ color: 0xd8dcd9, roughness: 0.45, metalness: 0 });
    const pvcNaranjo = new THREE.MeshStandardMaterial({ color: 0xd2652a, roughness: 0.5 });
    const aceroOscuro = kit.mat('metal', { repeat: [1, 1], color: 0x3b4146, metalness: 0.6, roughness: 0.5 });
    const hormigon = kit.mat('concrete', { repeat: [1, 1], color: 0xb4afa5 });
    const blanco = new THREE.MeshStandardMaterial({ color: 0xf1f2ef, roughness: 0.85 });
    galv.side = THREE.DoubleSide;
    const azulAgua = new THREE.MeshStandardMaterial({ color: 0x3fa7d8, roughness: 0.2, transparent: true, opacity: 0.55, depthWrite: false, side: THREE.DoubleSide });
    const naranjo = new THREE.MeshBasicMaterial({ color: 0xffb347, toneMapped: false });
    const celeste = new THREE.MeshBasicMaterial({ color: 0x5cc8ff, toneMapped: false });
    const amarillo = new THREE.MeshBasicMaterial({ color: 0xffd34d, toneMapped: false, side: THREE.DoubleSide });

    // ------------------------------------------------------------ losa y bodega de faena con techo de una caída hacia adelante
    kit.malla(new THREE.PlaneGeometry(9.5, 5.2), losa, { rx: -PI / 2, x: 1.2, y: 0.012, z: -1.7, sombra: false, padre: g });
    const B = { x0: -1.8, x1: 4.2, z0: -3.4, z1: -0.6, hAtras: 2.85, hFrente: 2.55 };   // el techo cae hacia la canaleta del frente
    const PEND = (B.hAtras - B.hFrente) / (B.z1 - B.z0), ALERO = 0.45;
    const yTecho = (z) => B.hAtras - (z - B.z0) * PEND + 0.02;
    const bodega = new THREE.Group(); g.add(bodega);
    {
      const ancho = B.x1 - B.x0, fondo = B.z1 - B.z0, cx = (B.x0 + B.x1) / 2, cz = (B.z0 + B.z1) / 2;
      // muros de plancha acanalada (frente, atrás y costados) con un zócalo de hormigón
      kit.caja(ancho + 0.1, 0.18, fondo + 0.1, hormigon, { x: cx, y: 0.09, z: cz, padre: bodega });
      kit.caja(ancho, B.hFrente - 0.18, 0.05, muroBodega, { x: cx, y: 0.18 + (B.hFrente - 0.18) / 2, z: B.z1, padre: bodega });
      kit.caja(ancho, B.hAtras - 0.18, 0.05, muroBodega, { x: cx, y: 0.18 + (B.hAtras - 0.18) / 2, z: B.z0, padre: bodega });
      for (const x of [B.x0, B.x1]) {
        const lado = new THREE.Shape();
        lado.moveTo(B.z0, 0.18); lado.lineTo(B.z1, 0.18); lado.lineTo(B.z1, B.hFrente); lado.lineTo(B.z0, B.hAtras); lado.closePath();
        const geo = new THREE.ExtrudeGeometry(lado, { depth: 0.05, bevelEnabled: false });
        geo.rotateY(-PI / 2); geo.translate(x + 0.025, 0, 0);
        const uv = geo.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) / 2.5, uv.getY(i) / 2.5);
        kit.malla(geo, muroBodega, { padre: bodega });
      }
      // pilares y vigas de borde
      for (const x of [B.x0, B.x1]) for (const [z, h] of [[B.z0, B.hAtras], [B.z1, B.hFrente]]) kit.caja(0.1, h - 0.18, 0.1, marco, { x, y: 0.18 + (h - 0.18) / 2, z, padre: bodega });
      kit.caja(ancho + 0.1, 0.12, 0.1, marco, { x: cx, y: B.hFrente - 0.06, z: B.z1, padre: bodega });
      kit.caja(ancho + 0.1, 0.12, 0.1, marco, { x: cx, y: B.hAtras - 0.06, z: B.z0, padre: bodega });
      // costaneras que sostienen el techo
      for (let i = 0; i < 4; i++) { const z = B.z0 + 0.2 + (i * (fondo - 0.4)) / 3; kit.caja(ancho, 0.06, 0.05, marco, { x: cx, y: yTecho(z) - 0.05, z, padre: bodega }); }
      // puerta y ventana en el frente
      kit.caja(0.95, 2.05, 0.03, kit.mat('metal', { color: 0x8a6a3a, metalness: 0.3, roughness: 0.6 }), { x: 0.2, y: 0.18 + 1.025, z: B.z1 + 0.035, padre: bodega });
      kit.caja(0.06, 0.18, 0.06, aceroOscuro, { x: 0.58, y: 1.2, z: B.z1 + 0.07, padre: bodega });
      kit.caja(1.3, 0.85, 0.03, new THREE.MeshStandardMaterial({ color: 0x2d3d47, roughness: 0.08, metalness: 0.4, envMapIntensity: 1.5 }), { x: 2.6, y: 1.65, z: B.z1 + 0.03, padre: bodega });
      for (const [w, h, x, y] of [[1.38, 0.06, 2.6, 2.1], [1.38, 0.06, 2.6, 1.2], [0.06, 0.9, 1.93, 1.65], [0.06, 0.9, 3.27, 1.65], [0.04, 0.85, 2.6, 1.65]]) kit.caja(w, h, 0.05, marco, { x, y, z: B.z1 + 0.04, padre: bodega });
      // techo de zinc acanalado de una caída, con un alero de 25 cm sobre la canaleta
      const zc = (B.z0 - 0.15 + B.z1 + ALERO) / 2, largo = (fondo + 0.15 + ALERO) * Math.hypot(1, PEND);
      const techo = kit.caja(ancho + 0.4, 0.03, largo, zinc, { x: cx, y: yTecho(zc), z: zc, padre: bodega });
      techo.rotation.x = Math.atan(PEND);
      // letrero de la bodega
      const [c, ctx] = (() => { const c = document.createElement('canvas'); c.width = 512; c.height = 128; return [c, c.getContext('2d')]; })();
      ctx.fillStyle = '#f3f1ea'; ctx.fillRect(0, 0, 512, 128); ctx.fillStyle = '#1f3d63'; ctx.fillRect(0, 0, 512, 30);
      ctx.fillStyle = '#fff'; ctx.font = kit.font(20, 700); ctx.fillText('BODEGA DE FAENA B-2', 16, 22);
      ctx.fillStyle = '#26323e'; ctx.font = kit.font(26, 700); ctx.fillText('Aguas lluvias → cisterna C-1', 16, 72);
      ctx.font = kit.font(19, 500); ctx.fillStyle = '#4b5966'; ctx.fillText('Canaleta de plancha galvanizada de 30 cm', 16, 108);
      const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
      kit.malla(new THREE.PlaneGeometry(1.5, 0.375), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.7 }), { x: -1.0, y: 1.75, z: B.z1 + 0.03, sombra: false, padre: bodega });
    }

    // ------------------------------------------------------------ canaleta real bajo el alero y bajada hacia la cisterna
    // Perfil de la plancha doblada (en metros): fondo de 10 cm y costados de 10 cm abiertos x cm. Origen en el centro del fondo.
    const perfil = (x, esp) => {
      const h = M.h(x) * CM, a = 0.05, X = x * CM, sh = new THREE.Shape();
      const n = (px, py) => V(px, py, 0);
      // contorno exterior e interior de la lámina (con su espesor hacia afuera)
      const ext = [n(-a - X, h), n(-a, 0), n(a, 0), n(a + X, h)];
      const lado = (p, q) => { const d = q.clone().sub(p).normalize(); return V(d.y, -d.x, 0); }; // normal hacia afuera (abajo)
      const nI = lado(ext[0], ext[1]), nF = lado(ext[1], ext[2]), nD = lado(ext[2], ext[3]);
      const mid = (n1, n2) => n1.clone().add(n2).normalize().multiplyScalar(esp / Math.max(0.35, (1 + n1.dot(n2)) / 2) / 2 * 1);
      const out = [ext[0].clone().addScaledVector(nI, esp), ext[1].clone().add(mid(nI, nF).multiplyScalar(2)), ext[2].clone().add(mid(nF, nD).multiplyScalar(2)), ext[3].clone().addScaledVector(nD, esp)];
      sh.moveTo(ext[0].x, ext[0].y); sh.lineTo(ext[1].x, ext[1].y); sh.lineTo(ext[2].x, ext[2].y); sh.lineTo(ext[3].x, ext[3].y);
      sh.lineTo(out[3].x, out[3].y); sh.lineTo(out[2].x, out[2].y); sh.lineTo(out[1].x, out[1].y); sh.lineTo(out[0].x, out[0].y); sh.closePath();
      return sh;
    };
    const canaleta = kit.malla(new THREE.BufferGeometry(), galv, { padre: g });
    const tapas = kit.malla(new THREE.BufferGeometry(), galv, { padre: g });
    const LARGO = B.x1 - B.x0 + 0.5;
    const zCan = B.z1 + ALERO - 0.07, yCan = yTecho(B.z1 + ALERO) - 0.045;   // el alero vierte dentro de la canaleta
    // soportes (ganchos) cada 90 cm y bajada de PVC con codos hasta la cámara de inspección
    const ganchos = new THREE.InstancedMesh(new THREE.BoxGeometry(0.02, 0.012, zCan - B.z1 + 0.16), aceroOscuro, 8);
    for (let i = 0; i < 8; i++) { const m = new THREE.Matrix4().makeTranslation(B.x0 - 0.15 + i * 0.88, yCan + 0.004, (B.z1 + zCan + 0.16) / 2); ganchos.setMatrixAt(i, m); }
    ganchos.castShadow = true; g.add(ganchos);
    const xBaj = B.x1 + 0.05;
    kit.cilindro(0.04, 0.04, yCan - 0.35, pvc, { x: xBaj, y: (yCan - 0.35) / 2 + 0.3, z: zCan, padre: g });
    kit.cilindro(0.06, 0.06, 0.1, pvc, { x: xBaj, y: yCan - 0.04, z: zCan, padre: g });
    kit.malla(new THREE.TorusGeometry(0.16, 0.04, 8, 12, PI / 2), pvc, { x: xBaj + 0.16, y: 0.3, z: zCan, rz: PI, padre: g });
    kit.caja(0.55, 0.16, 0.55, hormigon, { x: xBaj + 0.55, y: 0.08, z: zCan, padre: g });
    kit.caja(0.5, 0.02, 0.5, aceroOscuro, { x: xBaj + 0.55, y: 0.17, z: zCan, padre: g });
    const tuboSal = kit.barra([xBaj + 0.82, 0.08, zCan], [xBaj + 3.2, 0.08, zCan - 1.4], 0.055, pvcNaranjo);
    g.add(tuboSal);
    // letrero que indica que el agua va a la cisterna del Ejemplo 3
    {
      const c = document.createElement('canvas'); c.width = 384; c.height = 160; const x = c.getContext('2d');
      x.fillStyle = '#1d5fa6'; x.fillRect(0, 0, 384, 160); x.fillStyle = '#fff'; x.font = kit.font(30, 800); x.fillText('AGUAS LLUVIAS', 22, 50);
      x.font = kit.font(25, 600); x.fillText('→ Cisterna C-1', 22, 92); x.font = kit.font(19, 500); x.fillText('(Ejemplo 3, 12.000 dm³)', 22, 130);
      const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
      kit.caja(0.04, 0.9, 0.04, aceroOscuro, { x: xBaj + 1.35, y: 0.45, z: zCan + 0.25, padre: g });
      kit.malla(new THREE.PlaneGeometry(0.62, 0.26), new THREE.MeshStandardMaterial({ map: t, roughness: 0.6 }), { x: xBaj + 1.35, y: 0.95, z: zCan + 0.27, sombra: false, padre: g });
    }

    // ------------------------------------------------------------ perfil ampliado 8:1 en un atril, frente a quien mira
    const atril = new THREE.Group(); atril.position.set(-2.55, 0, 2.7); atril.rotation.y = 0.62; g.add(atril);
    const AW = 2.9, AH = 1.42, AY = 1.22, BASE = 0.2;
    kit.caja(AW + 0.08, AH + 0.08, 0.04, kit.mat('metal', { color: 0x59636b, metalness: 0.5, roughness: 0.5 }), { y: AY, z: -0.03, padre: atril });
    kit.caja(AW, AH, 0.012, blanco, { y: AY, z: -0.004, padre: atril });
    for (const x of [-AW / 2 + 0.25, AW / 2 - 0.25]) {
      kit.caja(0.06, AY - AH / 2, 0.06, aceroOscuro, { x, y: (AY - AH / 2) / 2, z: -0.05, padre: atril });
      kit.caja(0.08, 0.04, 0.7, aceroOscuro, { x, y: 0.02, z: -0.05, padre: atril });
    }
    // cuadrícula de 1 cm (8 cm en el atril) dibujada en un lienzo
    {
      const c = document.createElement('canvas'); c.width = 1160; c.height = 568; const x = c.getContext('2d');
      x.fillStyle = '#fbfbf8'; x.fillRect(0, 0, c.width, c.height);
      const pxm = c.width / AW;
      for (let i = 0; i * 0.08 * pxm <= c.width; i++) { x.strokeStyle = i % 5 === 0 ? 'rgba(60,110,160,0.35)' : 'rgba(60,110,160,0.14)'; x.lineWidth = i % 5 === 0 ? 2 : 1; const px = (c.width / 2) % (0.08 * pxm) + i * 0.08 * pxm; x.beginPath(); x.moveTo(px, 0); x.lineTo(px, c.height); x.stroke(); }
      for (let j = 0; j * 0.08 * pxm <= c.height; j++) { x.strokeStyle = j % 5 === 0 ? 'rgba(60,110,160,0.35)' : 'rgba(60,110,160,0.14)'; x.lineWidth = j % 5 === 0 ? 2 : 1; const py = c.height - (BASE * pxm) % (0.08 * pxm) - j * 0.08 * pxm; x.beginPath(); x.moveTo(0, py); x.lineTo(c.width, py); x.stroke(); }
      x.fillStyle = '#26323e'; x.font = kit.font(30, 800); x.fillText('Sección de la canaleta · escala 8:1', 24, 46);
      x.font = kit.font(21, 500); x.fillStyle = '#4b5966'; x.fillText('Cuadrícula de 1 cm. La lámina mide 10 + 10 + 10 = 30 cm.', 24, c.height - 18);
      const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
      kit.malla(new THREE.PlaneGeometry(AW, AH), new THREE.MeshStandardMaterial({ map: t, roughness: 0.85 }), { y: AY, z: 0.003, sombra: false, padre: atril });
    }
    const base = V(0, AY - AH / 2 + BASE, 0.012); // centro del fondo del perfil en el atril
    const perfilG = new THREE.Group(); perfilG.position.copy(base); perfilG.scale.setScalar(ESC); atril.add(perfilG);
    const perfilAmpl = kit.malla(new THREE.BufferGeometry(), new THREE.MeshStandardMaterial({ color: 0x55606a, metalness: 0.3, roughness: 0.45 }), { padre: perfilG });
    const aguaAmpl = kit.malla(new THREE.BufferGeometry(), azulAgua, { padre: perfilG, sombra: false });
    aguaAmpl.renderOrder = 3;
    // cotas del perfil ampliado
    const cotaX = kit.barra([0, 0, 0], [0, 1, 0], 0.012, naranjo), cotaH = kit.barra([0, 0, 0], [0, 1, 0], 0.012, celeste);
    for (const b of [cotaX, cotaH]) { b.castShadow = false; atril.add(b); }
    const NA = 24, arcoPos = new Float32Array((NA + 1) * 6), arcoGeo = new THREE.BufferGeometry();
    arcoGeo.setAttribute('position', new THREE.BufferAttribute(arcoPos, 3));
    { const ia = []; for (let i = 0; i < NA; i++) { const a = 2 * i; ia.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } arcoGeo.setIndex(ia); }
    const arco = new THREE.Mesh(arcoGeo, amarillo); arco.frustumCulled = false; atril.add(arco);
    // rótulos impresos en el atril (fijos en su plano)
    const lx = kit.etiqueta('x', 0.13, { bg: '#ffb347', color: '#1a1206', fija: true });
    const lh = kit.etiqueta('h', 0.13, { bg: '#5cc8ff', color: '#08202c', fija: true });
    const lt = kit.etiqueta('θ', 0.12, { bg: '#ffd34d', color: '#1a1206', fija: true });
    const lA = kit.etiqueta('A', 0.14, { bg: 'rgba(12,20,32,0.86)', fija: true });
    const l10 = [0, 1].map(() => kit.etiqueta('10 cm', 0.1, { bg: 'rgba(223,230,236,0.95)', color: '#16202a', fija: true }));
    for (const l of [lx, lh, lt, lA, ...l10]) atril.add(l);
    // esfera naranja en la punta del costado derecho: se arrastra en el plano del atril
    const asa = kit.malla(new THREE.SphereGeometry(0.055, 20, 14), new THREE.MeshStandardMaterial({ color: 0xff8a1f, emissive: 0x7a3a00, emissiveIntensity: 0.6, roughness: 0.4 }), { padre: atril, sombra: false });
    kit.arrastre(asa, atril, {
      normal: [0, 0, 1], punto: [0, 0, 0.06], cursor: 'grab', habilitado: est.habilitado,
      alMover: (p) => { s.tAsa = 1.2; fijarX(((p.x - base.x) / ESC - 0.05) / CM); },
    });

    function fijarX(x) {
      const n = Math.min(10, Math.max(0, Math.round(x * 10) / 10));
      if (n !== s.x) { s.x = n; s.cambio = true; }
    }

    function construir() {
      const x = s.x, h = M.h(x), X = x * CM, H = h * CM;
      // canaleta real: perfil extruido a lo largo del alero, con tapas en los extremos
      canaleta.geometry.dispose();
      const geo = new THREE.ExtrudeGeometry(perfil(x, 0.0009 * 2), { depth: LARGO, bevelEnabled: false, steps: 1 });
      geo.rotateY(PI / 2); geo.translate(B.x0 - 0.25, yCan - H, zCan);
      canaleta.geometry = geo;
      // tapas soldadas en los dos extremos
      tapas.geometry.dispose();
      const tr0 = new THREE.Shape(); tr0.moveTo(-0.05, 0); tr0.lineTo(0.05, 0); tr0.lineTo(0.05 + X, H); tr0.lineTo(-0.05 - X, H); tr0.closePath();
      const t0 = new THREE.ShapeGeometry(tr0), t1 = t0.clone();
      t0.rotateY(PI / 2); t0.translate(B.x0 - 0.25, yCan - H, zCan);
      t1.rotateY(PI / 2); t1.translate(B.x0 - 0.25 + LARGO, yCan - H, zCan);
      tapas.geometry = kit.mergeGeometries([t0, t1]); t0.dispose(); t1.dispose();
      // perfil ampliado y agua que llena la sección hasta el borde
      perfilAmpl.geometry.dispose();
      perfilAmpl.geometry = new THREE.ExtrudeGeometry(perfil(x, 0.0035), { depth: 0.004, bevelEnabled: false });
      aguaAmpl.geometry.dispose();
      const tr = new THREE.Shape(); tr.moveTo(-0.05, 0); tr.lineTo(0.05, 0); tr.lineTo(0.05 + X, H); tr.lineTo(-0.05 - X, H); tr.closePath();
      aguaAmpl.geometry = new THREE.ShapeGeometry(tr); aguaAmpl.position.z = 0.0005;
      // cotas: x sobre el borde superior derecho, h a la derecha del costado, θ en la esquina del fondo
      const S = ESC, bx = base.x, by = base.y, z = 0.05;
      const xa = bx + 0.05 * S, xb = bx + (0.05 + X) * S, yTop = by + H * S;
      kit.moverBarra(cotaX, [xa, yTop + 0.09, z], [Math.max(xa + 0.001, xb), yTop + 0.09, z]);
      kit.moverBarra(cotaH, [xb + 0.12, by, z], [xb + 0.12, Math.max(by + 0.001, yTop), z]);
      cotaX.visible = X > 0.0005; cotaH.visible = H > 0.0005;
      const th = M.angulo(x), r0 = 0.15, r1 = 0.18;
      for (let i = 0; i <= NA; i++) {
        const a = (th * i) / NA, c = Math.cos(a), sn = Math.sin(a);
        arcoPos.set([xa + r0 * c, by + r0 * sn, z, xa + r1 * c, by + r1 * sn, z], i * 6);
      }
      arcoGeo.attributes.position.needsUpdate = true;
      kit.cambiarEtiqueta(lx, `x = ${kit.num(x, 1)} cm`);
      kit.cambiarEtiqueta(lh, `h = ${kit.num(h, 1)} cm`);
      kit.cambiarEtiqueta(lt, `θ = ${kit.num((th * 180) / PI, 1)}°`);
      kit.cambiarEtiqueta(lA, `A = ${kit.num(M.area(x), 1)} cm²`);
      lx.position.set((xa + xb) / 2 + (X < 0.02 ? 0.25 : 0), yTop + 0.2, z + 0.01);
      lh.position.set(xb + 0.5, by + Math.max(0.12, (yTop - by) / 2), z + 0.01);
      lt.position.set(xa + 0.34 * Math.cos(th / 2) + 0.12, by + 0.3 * Math.sin(th / 2) + 0.02, z + 0.01);
      lA.position.set(bx - 0.25, by + Math.max(0.1, H * S * 0.45), z + 0.02);
      // rótulos de 10 cm en el fondo y en el costado izquierdo (el derecho lleva x, h y θ)
      const cI = V(bx - (0.05 + X / 2) * S, by + (H / 2) * S);
      l10[0].position.set(cI.x - 0.22, cI.y + 0.02, z); l10[1].position.set(bx, by - 0.1, z);
      asa.position.set(xb, yTop, 0.06);
    }

    // ------------------------------------------------------------ plegadora con un obrero que dobla la plancha
    const banco = new THREE.Group(); banco.position.set(3.1, 0, 2.0); banco.rotation.y = -0.55; g.add(banco);
    const azulMaq = kit.mat('metal', { color: 0x2f5c8a, metalness: 0.45, roughness: 0.5 });
    kit.caja(2.2, 0.06, 0.75, madera, { y: 0.88, padre: banco });
    for (const x of [-1.0, 1.0]) for (const z of [-0.32, 0.32]) kit.caja(0.07, 0.85, 0.07, aceroOscuro, { x, y: 0.425, z, padre: banco });
    kit.caja(2.05, 0.05, 0.05, aceroOscuro, { y: 0.22, z: -0.32, padre: banco });
    // plegadora manual: viga de sujeción fija y hoja que gira en la bisagra, con su manilla
    kit.caja(1.6, 0.1, 0.12, azulMaq, { y: 0.99, z: -0.02, padre: banco });
    kit.caja(1.5, 0.002, 0.2, galv, { y: 0.912, z: -0.08, padre: banco });
    const hoja = new THREE.Group(); hoja.position.set(0, 0.92, 0.05); banco.add(hoja);
    kit.caja(1.6, 0.035, 0.11, azulMaq, { y: -0.018, z: 0.055, padre: hoja });
    kit.caja(1.5, 0.002, 0.1, galv, { y: 0.002, z: 0.05, padre: hoja });
    for (const x of [-0.7, 0.7]) kit.caja(0.035, 0.035, 0.26, aceroOscuro, { x, y: -0.02, z: 0.22, padre: hoja });
    hoja.add(kit.barra([-0.75, -0.02, 0.35], [0.75, -0.02, 0.35], 0.017, aceroOscuro));
    const agarreD = new THREE.Object3D(), agarreI = new THREE.Object3D();
    agarreD.position.set(0.3, -0.02, 0.35); agarreI.position.set(-0.3, -0.02, 0.35); hoja.add(agarreD, agarreI); // el obrero mira hacia −z: su derecha es +x del banco
    // canaletas ya dobladas, apiladas detrás del banco
    for (let i = 0; i < 3; i++) {
      const geo = new THREE.ExtrudeGeometry(perfil(5, 0.0018), { depth: 1.8, bevelEnabled: false });
      geo.rotateY(PI / 2); geo.translate(-0.9, 0.012 + i * 0.088, -0.72);
      kit.malla(geo, galv, { padre: banco });
    }
    const obrero = kit.persona({ avatar: 'Construction_Male_06', preset: 'obrero', semilla: 31, padre: banco, x: 0, z: 0.86, ry: PI, guantes: '#6b5a3c', barba: 'sombra', colorSuperior: '#3d4f63' });
    obrero.posar({ ...kit.POSES.reposo(), columna: [0.2, 0, 0], pecho: [0.12, 0, 0], cuello: [0.1, 0, 0], dedosD: 0.85, dedosI: 0.85 }).transicion(0.01);
    const vD = V(), vI = V();
    obrero.alcanzar('D', vD); obrero.alcanzar('I', vI);
    const ojoBanco = new THREE.Object3D(); ojoBanco.position.set(0, 0.95, 0.1); banco.add(ojoBanco);
    // capataz que revisa la canaleta del alero
    const capataz = kit.persona({ avatar: 'Construction_Male_02', preset: 'capataz', semilla: 9, padre: g, x: -0.9, z: 1.5, ry: -0.7, colorPelo: kit.PELOS.canoso });
    capataz.posar('brazosCruzados').transicion(0.01);
    const ojoCan = new THREE.Object3D(); ojoCan.position.set(0.5, yCan, zCan); g.add(ojoCan);

    // ------------------------------------------------------------ gráfico del área y panel
    const graf = kit.grafico({
      f: (x) => M.area(x), x0: 0, x1: 10, y0: 0, y1: 140, width: 1.3, height: 0.8,
      xTicks: [0, 2, 4, 6, 8, 10], yTicks: [0, 40, 80, 120], tickFmt: (v) => String(v),
      xLabel: 'apertura x (cm)', yLabel: 'área A (cm²)', curveColor: 0xffb347,
    });
    graf.group.position.set(0.6, 1.05, 5.0); graf.group.rotation.y = -0.42;
    g.add(graf.group);
    graf.addPoint('x0', 0, M.area(0), { color: 0xdfe6ec, labelY: '100' });
    graf.addPoint('x10', 10, 0, { color: 0xdfe6ec });
    const proxy = kit.malla(new THREE.PlaneGeometry(graf.width + 0.1, graf.height + 0.1), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false }), { x: graf.width / 2, y: graf.height / 2, z: 0.01, sombra: false, padre: graf.group });
    kit.arrastre(proxy, graf.group, { normal: [0, 0, 1], cursor: 'ew-resize', habilitado: est.habilitado, alMover: (p) => fijarX(graf.xFromLocal(p.x)) });

    function revelar() {
      graf.removePoint('max');
      if (s.revelar) { const o = M.optimo(); graf.addPoint('max', o.x, o.area, { color: 0x6fe3a2, labelX: 'x = 5', labelY: '129,9' }); }
      s.cambio = true;
    }
    const opt = () => fijarX(M.optimo().x);
    const panel = kit.panelEstandar({
      etiqueta: this.etiqueta, titulo: this.titulo,
      enunciado: 'Plancha de 30 cm doblada en tres partes de 10 cm. Cada costado se abre x cm y sube h cm. ¿Qué apertura da la sección de mayor área?',
      ecuaciones: ['A(x, h) = (10 + x)·h', 'x² + h² = 10²   ⇒   A(x) = (10 + x)·√(100 − x²),   0 ≤ x ≤ 10'],
      lecturas: [
        { etiqueta: 'apertura x', valor: () => `${kit.num(s.x, 1)} cm`, color: '#ffb347' },
        { etiqueta: 'altura h', valor: () => `${kit.num(M.h(s.x), 2)} cm`, color: '#5cc8ff' },
        { etiqueta: 'ángulo θ', valor: () => `${kit.num((M.angulo(s.x) * 180) / PI, 1)}°`, color: '#ffd34d' },
        { etiqueta: 'área A', valor: () => `${kit.num(M.area(s.x), 1)} cm²`, color: '#6fe3a2', escala: 0.74 },
      ],
      deslizadores: [{ etiqueta: 'Apertura de cada costado x', min: 0, max: 10, paso: 0.1, get: () => s.x, set: (v) => fijarX(v), formato: (v) => `${kit.num(v, 1)} cm` }],
      botones: [
        { etiqueta: 'Extremo x = 0', accion: () => fijarX(0) },
        { etiqueta: 'Extremo x = 10', accion: () => fijarX(10) },
        { etiqueta: 'Ir al óptimo', accion: opt },
        { etiqueta: 'Revelar solución', tipo: 'interruptor', get: () => s.revelar, set: (v) => { s.revelar = v; revelar(); } },
      ],
      botonesPorFila: 4,
      pie: () => (s.revelar
        ? 'A′(x) = (100 − 10x − 2x²)/√(100 − x²) = 0 en x = 5 cm (la otra raíz, x = −10, no sirve). Entonces h = 5√3 ≈ 8,66 cm, los costados quedan a 60° y A = 75√3 ≈ 129,9 cm². Como A(0) = 100 y A(10) = 0, es el máximo absoluto.'
        : 'Cada costado mide siempre 10 cm: al abrirlo gana ancho arriba pero pierde altura. Arrastra la esfera naranja del perfil, el gráfico o el deslizador.'),
      pieColor: () => (s.revelar ? kit.THEME.good : kit.THEME.dim),
    });
    panel.mesh.position.set(-1.35, 1.38, 5.2); panel.mesh.rotation.y = 0.5;
    g.add(panel.mesh);
    panel.register(kit.input, est.habilitado);

    construir(); graf.setMarker(s.x); s.cambio = false;
    let t = 0;
    return {
      paneles: [panel],
      radioSombra: 9,
      alturaCartel: 5.2,
      laminaVR: { angulo: 55 },
      vista: { escritorio: { camara: [-0.6, 2.6, 9.3], objetivo: [0.4, 1.35, 0.6] }, vr: { pos: [0, 0, 7.6], yaw: 0 } },
      dom: [
        { tipo: 'rango', etiqueta: 'x', min: 0, max: 10, paso: 0.1, get: () => s.x, set: (v) => fijarX(v), formato: (v) => `${kit.num(v, 1)} cm` },
        { tipo: 'boton', etiqueta: 'x = 0', accion: () => fijarX(0) },
        { tipo: 'boton', etiqueta: 'x = 10', accion: () => fijarX(10) },
        { tipo: 'boton', etiqueta: 'Ir al óptimo', accion: opt },
        { tipo: 'interruptor', etiqueta: 'Revelar solución', get: () => s.revelar, set: (v) => { s.revelar = v; revelar(); } },
      ],
      actualizar(dt) {
        t += dt;
        if (s.cambio) { s.cambio = false; construir(); graf.setMarker(s.x); panel.invalidate(); }
        s.tAsa = Math.max(0, s.tAsa - dt);
        // el obrero empuja la hoja de la plegadora con un vaivén lento; el capataz mira la canaleta o el perfil
        const k = 0.5 - 0.5 * Math.cos(t * 0.8);
        hoja.rotation.x = -0.15 - 1.05 * k;
        hoja.updateWorldMatrix(true, true);
        agarreD.getWorldPosition(vD); agarreI.getWorldPosition(vI);
        obrero.mirar(ojoBanco);
        obrero.actualizar(dt);
        capataz.mirar(s.tAsa > 0 || (t % 9) > 5 ? asa : ojoCan);
        capataz.actualizar(dt);
      },
    };
  },
};
