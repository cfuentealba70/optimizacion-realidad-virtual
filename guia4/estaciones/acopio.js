// Problema complementario 7 (vinculado con los Ejemplos 3 y 4). Patio de acopio de área máxima cercado con 24 m de malla
// junto a la fila de contenedores de la bodega, que hace de cuarto lado: A(x) = x(24 − 2x), máximo en x = 6 m, y = 12 m.
// Escena: cuatro contenedores en línea (el muro, en z = 0) y el cerco de malla de tres lados que se rearma al cambiar el
// fondo x. Adentro, los pallets de ladrillos que caben en la cuadrícula del patio.
import { ACOPIO as M } from '../../src/math/guia4.js';
import { materialFoto, cajaMetros } from '../texturas.js';
import { pilaDeSacos, ponerObjeto } from '../objetos.js';

const PI = Math.PI;
const ALTO = 1.8;      // altura del cerco
const LC = 6.06, AC = 2.44, HC = 2.59; // contenedor de 20 pies

export default {
  id: 'acopio',
  tipo: 'optimizacion',
  etiqueta: 'Problema complementario 7 · Optimización',
  titulo: 'Patio de acopio cercado',
  resumen: 'Vinculado con los Ejemplos 3 y 4: una restricción de largo y un área que se maximiza. Con 24 m de malla hay que cercar un patio rectangular para guardar materiales junto a la fila de contenedores de la bodega, que hace de cuarto lado. ¿Qué medidas dan el patio de mayor área?',

  crear(kit, est) {
    const { THREE } = kit;
    const g = est.grupo;
    const s = { x: 3, revelar: false, cambio: true, tAsa: 0 };
    const basic = (c, o = {}) => new THREE.MeshBasicMaterial({ color: c, toneMapped: false, ...o });

    // ------------------------------------------------------------ suelo y contenedores
    const ripio = kit.mat('gravel', { repeat: [10, 6], color: 0xc9bfae, normalScale: 0.5 });
    ripio.polygonOffset = true; ripio.polygonOffsetFactor = -3; ripio.polygonOffsetUnits = -3;
    kit.parcheSuelo(27, 15, ripio, { x: 0, z: 5.2, semilla: 31, padre: g });
    {
      const tonos = [0xffffff, 0xd8e2d8, 0xffffff, 0xc9d3c6];
      const marco = kit.mat('metal', { repeat: [1, 1], color: 0x4e6a4a, metalness: 0.4, roughness: 0.6 });
      const barras = new THREE.MeshStandardMaterial({ color: 0x9aa0a4, metalness: 0.8, roughness: 0.4 });
      for (let i = 0; i < 4; i++) {
        const cx = -1.5 * LC + i * LC + (i - 1.5) * 0.02;
        const c = new THREE.Group(); c.position.set(cx, 0, -AC / 2); g.add(c);
        kit.malla(cajaMetros(LC - 0.1, HC - 0.1, AC - 0.08), materialFoto('container_side', { color: tonos[i], normalScale: 1.2 }), { y: HC / 2, padre: c });
        // esquineros y largueros del marco
        const m = [];
        for (const sx of [-1, 1]) for (const sz of [-1, 1]) m.push(new THREE.BoxGeometry(0.16, HC, 0.16).translate(sx * (LC / 2 - 0.08), HC / 2, sz * (AC / 2 - 0.08)));
        for (const y of [0.08, HC - 0.08]) for (const sz of [-1, 1]) m.push(new THREE.BoxGeometry(LC, 0.16, 0.12).translate(0, y, sz * (AC / 2 - 0.06)));
        kit.malla(kit.mergeGeometries(m), marco, { padre: c });
        // puertas en el extremo con sus barras de cierre
        if (i === 3) for (const k of [-1, 1]) for (const z of [-0.75, -0.3, 0.3, 0.75]) kit.cilindro(0.018, 0.018, HC - 0.3, barras, { x: LC / 2 + 0.01, y: HC / 2, z: z + k * 0.02, padre: c });
        // rótulo
        const cv = document.createElement('canvas'); cv.width = 256; cv.height = 96; const x = cv.getContext('2d');
        x.fillStyle = '#f4f1e8'; x.fillRect(0, 0, 256, 96); x.fillStyle = '#20343a'; x.font = kit.font(46, 800); x.textAlign = 'center'; x.fillText(`BODEGA ${i + 1}`, 128, 64);
        const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace;
        kit.malla(new THREE.PlaneGeometry(0.9, 0.34), new THREE.MeshStandardMaterial({ map: t, roughness: 0.7 }), { x: -1.6, y: 1.9, z: AC / 2 + 0.002, padre: c, sombra: false });
      }
    }

    // ------------------------------------------------------------ malla de cerco (textura recortada) y postes
    const mallaTex = (() => {
      const S = 128, c = document.createElement('canvas'); c.width = c.height = S; const x = c.getContext('2d');
      x.clearRect(0, 0, S, S); x.strokeStyle = '#c9ced2'; x.lineWidth = 5; x.lineCap = 'round';
      for (const [a, b, cc, d] of [[0, 0, S, S], [S, 0, 0, S], [-S / 2, S / 2, S / 2, 3 * S / 2], [S / 2, -S / 2, 3 * S / 2, S / 2], [S / 2, -S / 2, -S / 2, S / 2], [3 * S / 2, S / 2, S / 2, 3 * S / 2]]) { x.beginPath(); x.moveTo(a, b); x.lineTo(cc, d); x.stroke(); }
      const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8;
      return t;
    })();
    const mallaMat = new THREE.MeshStandardMaterial({ color: 0xffffff, map: mallaTex, alphaMap: null, transparent: true, alphaTest: 0.05, metalness: 0.6, roughness: 0.45, side: THREE.DoubleSide, depthWrite: false });
    mallaMat.map.colorSpace = THREE.SRGBColorSpace;
    const tubo = new THREE.MeshStandardMaterial({ color: 0xb8bec3, metalness: 0.85, roughness: 0.35 });
    const cerco = new THREE.Group(); g.add(cerco);
    const PASO = 0.12; // lado del rombo de la malla
    function limpiar(gr) { for (const o of [...gr.children]) { gr.remove(o); if (o.geometry) o.geometry.dispose(); } }
    function lado(a, b) {
      const L = Math.hypot(b[0] - a[0], b[1] - a[1]);
      if (L < 0.01) return;
      const geo = new THREE.PlaneGeometry(L, ALTO - 0.1);
      const uv = geo.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * L / PASO, uv.getY(i) * (ALTO - 0.1) / PASO);
      const m = new THREE.Mesh(geo, mallaMat);
      m.position.set((a[0] + b[0]) / 2, 0.05 + (ALTO - 0.1) / 2, (a[1] + b[1]) / 2); m.rotation.y = -Math.atan2(b[1] - a[1], b[0] - a[0]);
      m.castShadow = true; m.renderOrder = 2; cerco.add(m);
      const n = Math.max(1, Math.ceil(L / 2.5)), postes = [], riel = [];
      for (let k = 0; k <= n; k++) { const t = k / n; postes.push(new THREE.CylinderGeometry(0.03, 0.03, ALTO + 0.05, 10).translate(a[0] + (b[0] - a[0]) * t, (ALTO + 0.05) / 2, a[1] + (b[1] - a[1]) * t)); }
      const r = new THREE.CylinderGeometry(0.02, 0.02, L, 8).rotateZ(PI / 2).rotateY(-Math.atan2(b[1] - a[1], b[0] - a[0])).translate((a[0] + b[0]) / 2, ALTO, (a[1] + b[1]) / 2);
      riel.push(r);
      const p = new THREE.Mesh(kit.mergeGeometries([...postes, ...riel]), tubo); p.castShadow = true; cerco.add(p);
    }

    // ------------------------------------------------------------ pallets de ladrillos que caben en el patio
    const NI = 7, NJ = 14, celdas = [];
    for (let i = 0; i < NI; i++) for (let j = 0; j < NJ; j++) { const sx = j % 2 ? 1 : -1, k = Math.floor(j / 2); celdas.push([sx * (0.8 + 1.55 * k), 0.85 + 1.4 * i]); }
    const pallet = new THREE.InstancedMesh(new THREE.BoxGeometry(1.2, 0.14, 1.0).translate(0, 0.07, 0), kit.mat('wood', { repeat: [2, 1], color: 0xa98b62 }), celdas.length);
    const ladrillos = new THREE.InstancedMesh(new THREE.BoxGeometry(1.08, 0.68, 0.9).translate(0, 0.14 + 0.34, 0), kit.mat('brick', { repeat: [3, 2], color: 0xffffff }), celdas.length);
    for (const im of [pallet, ladrillos]) { im.castShadow = true; im.receiveShadow = true; im.frustumCulled = false; g.add(im); }
    const mm = new THREE.Matrix4();
    // sacos de cemento escaneados sobre un pallet, junto al contenedor del extremo y fuera del cerco
    kit.caja(1.2, 0.12, 1.0, kit.mat('wood', { repeat: [2, 1], color: 0x9c7f58 }), { x: -11.35, y: 0.06, z: 1.05, padre: g });
    ponerObjeto('cement_bag_pila', pilaDeSacos(-11.35, 1.05, 0, 5), { padre: g });

    // ------------------------------------------------------------ personas
    const bodeguero = kit.persona({ avatar: 'Male_Adult_14', preset: 'capataz', semilla: 92, padre: g, x: -4.2, z: 12.2, ry: 2.6 });
    bodeguero.posar('tableta').transicion(0.01);
    kit.tableta(bodeguero, { padre: g });
    const obrera = kit.persona({ avatar: 'Construction_Female_01', preset: 'obrera', semilla: 15, padre: g, x: 4.6, z: 12.0, ry: -2.7 });
    obrera.posar('jarras').transicion(0.01);
    const centro = new THREE.Object3D(); g.add(centro);

    // ------------------------------------------------------------ cotas y rótulos
    const cotaX = kit.barra([0, 0, 0], [1, 0, 0], 0.035, basic(0xffb347)); cotaX.castShadow = false; g.add(cotaX);
    const cotaY = kit.barra([0, 0, 0], [1, 0, 0], 0.035, basic(0x5cc8ff)); cotaY.castShadow = false; g.add(cotaY);
    const piso = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ color: 0x6fe3a2, transparent: true, opacity: 0.14, depthWrite: false, toneMapped: false }));
    piso.rotation.x = -PI / 2; piso.position.y = 0.05; piso.renderOrder = 3; g.add(piso);
    const asa = kit.malla(new THREE.SphereGeometry(0.12, 18, 12), basic(0xff8c1a), { padre: g, sombra: false });
    const et = (t, c, fg = '#08202c', alto = 0.5) => { const l = kit.etiqueta(t, alto, { bg: c, color: fg }); g.add(l); return l; };
    const lx = et('x', '#ffb347', '#1a1206'), ly = et('y', '#5cc8ff'), lA = et('', '#6fe3a2', '#0b201b', 0.6);
    const lMuro = et('contenedores: el cuarto lado', 'rgba(12,20,32,0.86)', '#ffffff', 0.4); lMuro.position.set(-7.4, HC + 0.55, -AC / 2);

    function construir() {
      const x = s.x, y = M.y(x), A = [-y / 2, 0.05], B = [-y / 2, x], C = [y / 2, x], D = [y / 2, 0.05];
      limpiar(cerco); lado(A, B); lado(B, C); lado(C, D);
      let n = 0;
      for (const [cx, cz] of celdas) {
        if (cz + 0.6 > x - 0.15 || Math.abs(cx) + 0.68 > y / 2 - 0.15) continue;
        mm.makeRotationY(((cx * 7 + cz * 3) % 1) * 0.08).setPosition(cx, 0, cz);
        pallet.setMatrixAt(n, mm); ladrillos.setMatrixAt(n, mm); n++;
      }
      pallet.count = ladrillos.count = n; pallet.instanceMatrix.needsUpdate = ladrillos.instanceMatrix.needsUpdate = true;
      kit.moverBarra(cotaX, [y / 2 + 0.45, 0.08, 0.05], [y / 2 + 0.45, 0.08, x]);
      kit.moverBarra(cotaY, [-y / 2, 0.08, x + 0.45], [y / 2, 0.08, x + 0.45]);
      piso.scale.set(y, x, 1); piso.position.set(0, 0.05, x / 2);
      asa.position.set(y / 2, ALTO + 0.25, x);
      kit.cambiarEtiqueta(lx, `x = ${kit.num(x, 2)} m`); lx.position.set(y / 2 + 1.1, 0.6, x / 2);
      kit.cambiarEtiqueta(ly, `y = ${kit.num(y, 2)} m`); ly.position.set(0, 0.6, x + 1.0);
      kit.cambiarEtiqueta(lA, `A = ${kit.num(M.area(x), 2)} m²`); lA.position.set(0, ALTO + 1.0, x / 2);
      centro.position.set(0, 1, x / 2);
    }

    const fijarX = (v) => { s.x = Math.min(10.5, Math.max(1.5, v)); s.cambio = true; };
    kit.arrastre(asa, g, { normal: [0, 1, 0], punto: [0, ALTO + 0.25, 0], cursor: 'move', habilitado: est.habilitado, alMover: (p) => { s.tAsa = 1.2; fijarX(p.z); } });

    // ------------------------------------------------------------ gráfico y panel
    const graf = kit.grafico({
      f: (x) => M.area(x), x0: 0, x1: 12, y0: 0, y1: 80, width: 1.3, height: 0.8,
      xTicks: [0, 2, 4, 6, 8, 10, 12], yTicks: [0, 20, 40, 60, 80], tickFmt: (v) => String(v), yTickFmt: (v) => String(v),
      xLabel: 'fondo x (m)', yLabel: 'área A (m²)', curveColor: 0xffb347,
    });
    graf.group.position.set(0.6, 1.05, 11.6); graf.group.rotation.y = -0.42;
    g.add(graf.group);
    const proxy = kit.malla(new THREE.PlaneGeometry(graf.width + 0.1, graf.height + 0.1), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false }), { x: graf.width / 2, y: graf.height / 2, z: 0.01, sombra: false, padre: graf.group });
    kit.arrastre(proxy, graf.group, { normal: [0, 0, 1], cursor: 'ew-resize', habilitado: est.habilitado, alMover: (p) => fijarX(graf.xFromLocal(p.x)) });

    function revelar() {
      graf.removePoint('max');
      if (s.revelar) graf.addPoint('max', 6, 72, { color: 0x6fe3a2, labelX: '6', labelY: '72' });
      s.cambio = true;
    }
    const opt = () => fijarX(M.optimo().x);
    const panel = kit.panelEstandar({
      etiqueta: this.etiqueta, titulo: this.titulo,
      enunciado: 'Hay 24 m de malla para tres lados del patio: dos de fondo x, perpendiculares a los contenedores, y un frente y paralelo a ellos.',
      ecuaciones: ['2x + y = 24   ⇒   y = 24 − 2x', 'A(x) = x·y = x(24 − 2x),   0 < x < 12'],
      lecturas: [
        { etiqueta: 'fondo x', valor: () => `${kit.num(s.x, 2)} m`, color: '#ffb347' },
        { etiqueta: 'frente y', valor: () => `${kit.num(M.y(s.x), 2)} m`, color: '#5cc8ff' },
        { etiqueta: 'área A', valor: () => `${kit.num(M.area(s.x), 2)} m²`, color: '#6fe3a2' },
        { etiqueta: 'malla 2x + y', valor: () => `${kit.num(2 * s.x + M.y(s.x), 2)} m`, color: '#dfe6ec', escala: 0.8 },
      ],
      deslizadores: [{ etiqueta: 'Fondo del patio x', min: 1.5, max: 10.5, paso: 0.05, get: () => s.x, set: (v) => fijarX(v), formato: (v) => `${kit.num(v, 2)} m` }],
      botones: [
        { etiqueta: 'Ir al óptimo', accion: opt },
        { etiqueta: 'Revelar solución', tipo: 'interruptor', get: () => s.revelar, set: (v) => { s.revelar = v; revelar(); } },
      ],
      pie: () => (s.revelar
        ? 'A′(x) = 24 − 4x = 0 en x = 6 m. Entonces y = 12 m y A = 72 m²: el frente mide el doble que el fondo. A″(x) = −4 < 0, así que es el máximo. Sin los contenedores, con la misma malla el mejor patio sería un cuadrado de 6 × 6 m, de solo 36 m².'
        : 'Un patio muy angosto o muy profundo encierra poca área. Los contenedores ahorran un lado de malla. Arrastra la esfera naranja de la esquina del cerco, el gráfico o el deslizador.'),
      pieColor: () => (s.revelar ? kit.THEME.good : kit.THEME.dim),
    });
    panel.mesh.position.set(-1.35, 1.38, 11.8); panel.mesh.rotation.y = 0.5;
    g.add(panel.mesh);
    panel.register(kit.input, est.habilitado);

    construir(); graf.setMarker(s.x); s.cambio = false;
    let t = 0;
    return {
      paneles: [panel],
      radioSombra: 17,
      alturaCartel: 5.2,
      laminaVR: { angulo: 52 },
      vista: { escritorio: { camara: [2.5, 10.5, 21], objetivo: [0, 0, 3.5] }, vr: { pos: [0.4, 0, 15.6], yaw: 0 } },
      dom: [
        { tipo: 'rango', etiqueta: 'x', min: 1.5, max: 10.5, paso: 0.05, get: () => s.x, set: (v) => fijarX(v), formato: (v) => `${kit.num(v, 2)} m` },
        { tipo: 'boton', etiqueta: 'Ir al óptimo', accion: opt },
        { tipo: 'interruptor', etiqueta: 'Revelar solución', get: () => s.revelar, set: (v) => { s.revelar = v; revelar(); } },
      ],
      actualizar(dt) {
        t += dt;
        if (s.cambio) { s.cambio = false; construir(); graf.setMarker(s.x); panel.invalidate(); }
        s.tAsa = Math.max(0, s.tAsa - dt);
        bodeguero.mirar(s.tAsa > 0 ? asa : (t % 9) < 5 ? centro : null);
        bodeguero.actualizar(dt);
        obrera.mirar((t % 7) < 4 ? centro : bodeguero.huesos.cabeza);
        obrera.actualizar(dt);
      },
    };
  },
};
