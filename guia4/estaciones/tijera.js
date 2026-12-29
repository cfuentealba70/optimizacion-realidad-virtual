// Problema complementario 12 (vinculado con el Ejercicio 2.2). La plataforma de tijera frente a la fachada en obra gruesa.
// Cuatro tramos con brazos de 2,5 m. En cada tramo los pasadores de abajo están a x m y el tramo mide h = √(2,5² − x²): es la
// escalera del Ejercicio 2.2, repetida cuatro veces. La plataforma queda a H = 4h sobre los pasadores del chasis. El cilindro
// acerca los pasadores a 0,06 m/s. Con x = 2 m: h = 1,5 m, H = 6 m y dH/dt = 4·(x/h)·0,06 = 0,32 m/s.
// Escena: plataforma elevadora junto al edificio de talleres, con un instalador de ventanas arriba y su compañero abajo.
import { TIJERA as M } from '../../src/math/guia4.js';
import { materialFoto, cajaMetros } from '../texturas.js';
import { ponerObjeto } from '../objetos.js';

const PI = Math.PI;
const OCULTO = '? (revela)';
const XF = -1.3, Y0 = 0.78, ZS = 0.52; // pasador fijo, altura de los pasadores del chasis y separación de los dos costados

export default {
  id: 'tijera',
  tipo: 'razon',
  etiqueta: 'Problema complementario 12 · Razón de cambio',
  titulo: 'Plataforma de tijera',
  resumen: 'Vinculado con el Ejercicio 2.2: la escalera que resbala, repetida cuatro veces. Una plataforma elevadora tiene cuatro tramos de tijera con brazos de 2,5 m. El cilindro hidráulico acerca los pasadores inferiores de cada tramo a 0,06 m/s. ¿Con qué rapidez sube la plataforma cuando los pasadores están a 2 m? ¿A qué altura va en ese momento?',

  crear(kit, est) {
    const { THREE } = kit;
    const g = est.grupo;
    const s = { revelar: false, ultimo: -1 };
    const reloj = kit.reloj({ t0: 0, t1: M.fin, instante: M.instante, velocidad: 1 });
    const basic = (c, o = {}) => new THREE.MeshBasicMaterial({ color: c, toneMapped: false, ...o });

    // ------------------------------------------------------------ suelo y fachada en obra gruesa
    const radier = kit.mat('concrete', { repeat: [4, 2], color: 0xc9c3b7, normalScale: 0.6 });
    radier.polygonOffset = true; radier.polygonOffsetFactor = -3; radier.polygonOffsetUnits = -3;
    kit.parcheSuelo(12, 6.5, radier, { x: 0.3, z: -0.6, semilla: 64, padre: g });
    {
      const horm = materialFoto('brushed_concrete', { color: 0xe8e4dc });
      const bruto = kit.mat('concrete', { repeat: [3, 1], color: 0xc9c3b8 });
      const ZF = -1.4, pisos = [0, 3.4, 6.8, 10.2];
      const f = new THREE.Group(); f.position.z = ZF; g.add(f);
      // pilares, vigas y losas
      for (const x of [-6, -2, 2, 6]) kit.malla(cajaMetros(0.4, 10.5, 0.4), horm, { x, y: 5.25, padre: f });
      for (const y of pisos.slice(1)) {
        kit.malla(cajaMetros(12.4, 0.5, 0.45), horm, { y: y - 0.05, padre: f });
        kit.malla(cajaMetros(12.4, 0.18, 4), bruto, { y: y + 0.11, z: -2, padre: f });
      }
      kit.malla(cajaMetros(12.4, 0.18, 4), bruto, { y: 0.09, z: -2, padre: f });
      // tabiques de ladrillo a medio levantar y vanos de ventana
      const ladrillo = kit.mat('brick', { repeat: [1, 1], color: 0xc58a68 });
      const tab = [];
      for (const [x0, x1] of [[-5.8, -2.2], [2.2, 5.8]]) for (const y of [0.2, 3.6]) {
        tab.push(new THREE.BoxGeometry(x1 - x0, 1.0, 0.15).translate((x0 + x1) / 2, y + 0.5, 0.05));
        tab.push(new THREE.BoxGeometry(x1 - x0, 0.6, 0.15).translate((x0 + x1) / 2, y + 2.55, 0.05));
        tab.push(new THREE.BoxGeometry(0.6, 1.4, 0.15).translate(x0 + 0.3, y + 1.7, 0.05), new THREE.BoxGeometry(0.6, 1.4, 0.15).translate(x1 - 0.3, y + 1.7, 0.05));
      }
      tab.push(new THREE.BoxGeometry(3.6, 1.0, 0.15).translate(0, 7.5, 0.05));
      const tg = kit.mergeGeometries(tab);
      { const p = tg.attributes.position, n = tg.attributes.normal, uv = tg.attributes.uv; for (let i = 0; i < p.count; i++) { const ax = Math.abs(n.getX(i)) > 0.5; uv.setXY(i, (ax ? p.getZ(i) : p.getX(i)) / 1.2, p.getY(i) / 1.2); } }
      kit.malla(tg, ladrillo, { padre: f });
      // ventanas ya instaladas en el primer piso (marco de aluminio y vidrio)
      const alu = new THREE.MeshStandardMaterial({ color: 0xbfc5cb, metalness: 0.85, roughness: 0.3 });
      const vidrio = new THREE.MeshStandardMaterial({ color: 0x9fb8c4, metalness: 0.1, roughness: 0.05, transparent: true, opacity: 0.45, envMapIntensity: 2 });
      for (const xc of [-4, 4]) {
        const m = [];
        m.push(new THREE.BoxGeometry(2.4, 0.06, 0.08).translate(xc, 1.2, 0.06), new THREE.BoxGeometry(2.4, 0.06, 0.08).translate(xc, 2.22, 0.06));
        for (const dx of [-1.17, 0, 1.17]) m.push(new THREE.BoxGeometry(0.06, 1.08, 0.08).translate(xc + dx, 1.71, 0.06));
        kit.malla(kit.mergeGeometries(m), alu, { padre: f });
        kit.malla(new THREE.PlaneGeometry(2.34, 1.0), vidrio, { x: xc, y: 1.71, z: 0.05, padre: f, sombra: false });
      }
    }

    // ------------------------------------------------------------ chasis de la plataforma
    const naranjo = new THREE.MeshStandardMaterial({ color: 0xd9601e, metalness: 0.35, roughness: 0.5 });
    const gris = new THREE.MeshStandardMaterial({ color: 0x33404a, metalness: 0.5, roughness: 0.5 });
    const goma = new THREE.MeshStandardMaterial({ color: 0x1b1d20, roughness: 0.85 });
    const acero = new THREE.MeshStandardMaterial({ color: 0xbfc4c8, metalness: 0.9, roughness: 0.25 });
    {
      kit.malla(new THREE.BoxGeometry(2.75, 0.42, 1.2), gris, { x: 0.05, y: 0.42, padre: g });
      kit.malla(new THREE.BoxGeometry(2.8, 0.1, 1.24), naranjo, { x: 0.05, y: 0.66, padre: g });
      for (const x of [-0.95, 1.05]) for (const z of [-0.6, 0.6]) kit.malla(new THREE.CylinderGeometry(0.21, 0.21, 0.16, 24), goma, { x, y: 0.21, z, rx: PI / 2, padre: g });
      // guías de los pasadores deslizantes y caja de baterías
      kit.malla(new THREE.BoxGeometry(2.6, 0.06, 0.08), acero, { x: 0.05, y: Y0 - 0.06, z: ZS, padre: g });
      kit.malla(new THREE.BoxGeometry(2.6, 0.06, 0.08), acero, { x: 0.05, y: Y0 - 0.06, z: -ZS, padre: g });
      // rótulo de carga máxima
      const l = document.createElement('canvas'); l.width = 256; l.height = 64; const x = l.getContext('2d');
      x.fillStyle = '#f4d21f'; x.fillRect(0, 0, 256, 64); x.fillStyle = '#1b1d20'; x.font = kit.font(30, 800); x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('MÁX. 320 kg · 2 PERSONAS', 128, 34);
      const t = new THREE.CanvasTexture(l); t.colorSpace = THREE.SRGBColorSpace;
      kit.malla(new THREE.PlaneGeometry(0.8, 0.2), new THREE.MeshStandardMaterial({ map: t, roughness: 0.5 }), { x: 0.6, y: 0.42, z: 0.605, padre: g, sombra: false });
    }

    // ------------------------------------------------------------ brazos de tijera (4 tramos × 2 brazos × 2 costados)
    const brazoGeo = new THREE.BoxGeometry(M.L + 0.14, 0.1, 0.05);
    const brazos = new THREE.InstancedMesh(brazoGeo, naranjo, 16); brazos.castShadow = brazos.receiveShadow = true; g.add(brazos);
    const pasGeo = new THREE.CylinderGeometry(0.035, 0.035, 2 * ZS + 0.12, 10); pasGeo.rotateX(PI / 2);
    const pasadores = new THREE.InstancedMesh(pasGeo, acero, 13); g.add(pasadores);
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), v = new THREE.Vector3(), uno = new THREE.Vector3(1, 1, 1), eje = new THREE.Vector3(0, 0, 1);
    // plataforma: piso de plancha diamantada, barandas y portezuela
    const plat = new THREE.Group(); g.add(plat);
    {
      const diam = kit.mat('metal', { repeat: [2, 1], color: 0xa9aeb2 });
      kit.malla(new THREE.BoxGeometry(2.85, 0.1, 1.2), diam, { x: 0.05 - XF, y: 0.05, padre: plat });
      kit.malla(new THREE.BoxGeometry(2.85, 0.14, 1.22), naranjo, { x: 0.05 - XF, y: -0.06, padre: plat });
      const b = [];
      const X0p = 0.05 - XF - 1.4, X1p = 0.05 - XF + 1.4;
      for (const x of [X0p, (X0p + X1p) / 2, X1p]) for (const z of [-0.58, 0.58]) b.push(new THREE.CylinderGeometry(0.022, 0.022, 1.1).translate(x, 0.65, z));
      for (const y of [0.6, 1.15]) {
        for (const z of [-0.58, 0.58]) { const m = new THREE.CylinderGeometry(0.022, 0.022, 2.8); m.rotateZ(PI / 2); m.translate((X0p + X1p) / 2, y, z); b.push(m); }
        for (const x of [X0p, X1p]) { const m = new THREE.CylinderGeometry(0.022, 0.022, 1.16); m.rotateX(PI / 2); m.translate(x, y, 0); b.push(m); }
      }
      kit.malla(kit.mergeGeometries(b), new THREE.MeshStandardMaterial({ color: 0xe9c21b, metalness: 0.4, roughness: 0.5 }), { padre: plat });
      // zócalo y caja de mandos
      kit.malla(new THREE.BoxGeometry(0.3, 0.25, 0.12), gris, { x: X1p - 0.25, y: 1.0, z: 0.5, padre: plat });
      // ventana nueva, apoyada en la baranda
      const alu = new THREE.MeshStandardMaterial({ color: 0xbfc5cb, metalness: 0.85, roughness: 0.3 });
      const vg = new THREE.Group(); vg.position.set(X0p + 0.75, 0.1, -0.42); vg.rotation.x = -0.12; plat.add(vg);
      kit.malla(new THREE.BoxGeometry(1.15, 0.05, 0.06), alu, { y: 0.03, padre: vg }); kit.malla(new THREE.BoxGeometry(1.15, 0.05, 0.06), alu, { y: 1.0, padre: vg });
      kit.malla(new THREE.BoxGeometry(0.05, 1.0, 0.06), alu, { x: -0.55, y: 0.51, padre: vg }); kit.malla(new THREE.BoxGeometry(0.05, 1.0, 0.06), alu, { x: 0.55, y: 0.51, padre: vg });
      kit.malla(new THREE.PlaneGeometry(1.06, 0.94), new THREE.MeshStandardMaterial({ color: 0x9fb8c4, roughness: 0.05, transparent: true, opacity: 0.45 }), { y: 0.51, padre: vg, sombra: false });
    }
    plat.position.x = XF;
    // cilindro hidráulico: del chasis al centro del primer tramo
    const camisa = kit.barra([0, 0, 0], [1, 0, 0], 0.06, gris); g.add(camisa);
    const vastago = kit.barra([0, 0, 0], [1, 0, 0], 0.032, acero); g.add(vastago);

    // ------------------------------------------------------------ personas
    const instalador = kit.persona({ avatar: 'Construction_Male_04', preset: 'obrero', semilla: 81, padre: plat, x: 0.75 - XF + 0.3, z: 0.1, ry: PI - 0.3 });
    instalador.posar('reposo').transicion(0.01);
    const ayudante = kit.persona({ avatar: 'Construction_Male_02', preset: 'capataz', semilla: 14, padre: g, x: 2.9, z: 1.1, ry: -0.9 });
    ayudante.posar('jarras').transicion(0.01);
    ponerObjeto('ladder_sectioned_01', [[6.7, 0, -0.95, 0.05, 1]], { padre: g });
    ponerObjeto('metal_toolbox', [[-2.9, 0, 0.9, 0.7, 1]], { padre: g });
    ponerObjeto('cardboard_box_01', [[-3.5, 0, -0.55, 0.2, 1.1], [-3.2, 0, 0.15, 0.9, 0.9]], { padre: g });
    const cabezaInst = new THREE.Object3D(); instalador.grupo.add(cabezaInst); cabezaInst.position.y = 1.6;
    const ventana = new THREE.Object3D(); ventana.position.set(0, 7.6, -1.4); g.add(ventana);

    // ------------------------------------------------------------ cotas
    const cotaH = kit.barra([0, 0, 0], [0, 1, 0], 0.035, basic(0x5cc8ff)); cotaH.castShadow = false; g.add(cotaH);
    const cotaX = kit.barra([0, 0, 0], [1, 0, 0], 0.035, basic(0xffb347)); cotaX.castShadow = false; g.add(cotaX);
    const cotaT = kit.barra([0, 0, 0], [0, 1, 0], 0.03, basic(0x6fe3a2)); cotaT.castShadow = false; g.add(cotaT);
    const et = (t, c, fg = '#08202c', alto = 0.36) => { const l = kit.etiqueta(t, alto, { bg: c, color: fg }); g.add(l); return l; };
    const lH = et('H', '#5cc8ff'), lx = et('x', '#ffb347', '#1a1206'), lh = et('h', '#6fe3a2', '#0b201b', 0.32);

    function construir() {
      const t = reloj.t, x = M.x(t), h = M.h(t), H = M.H(t), a = Math.atan2(h, x);
      let i = 0, j = 0;
      for (let k = 0; k < M.n; k++) {
        const yb = Y0 + k * h, yc = yb + h / 2;
        for (const z of [-ZS, ZS]) for (const sg of [1, -1]) {
          q.setFromAxisAngle(eje, sg * a); v.set(XF + x / 2, yc, z + (sg > 0 ? 0.03 : -0.03) * Math.sign(z));
          brazos.setMatrixAt(i++, m4.compose(v, q, uno));
        }
        // pasadores: centro del tramo y extremos inferiores
        pasadores.setMatrixAt(j++, m4.compose(v.set(XF + x / 2, yc, 0), q.identity(), uno));
        pasadores.setMatrixAt(j++, m4.compose(v.set(XF, yb, 0), q, uno));
        pasadores.setMatrixAt(j++, m4.compose(v.set(XF + x, yb, 0), q, uno));
      }
      pasadores.setMatrixAt(j++, m4.compose(v.set(XF, Y0 + H, 0), q, uno));
      brazos.instanceMatrix.needsUpdate = true; pasadores.instanceMatrix.needsUpdate = true;
      brazos.computeBoundingSphere(); pasadores.computeBoundingSphere();
      plat.position.y = Y0 + H + 0.08;
      // cilindro hidráulico del chasis al centro del primer tramo
      const ca = [XF + 1.95, Y0 - 0.02, 0], cb = [XF + x / 2, Y0 + h / 2, 0];
      const mid = [ca[0] + (cb[0] - ca[0]) * 0.55, ca[1] + (cb[1] - ca[1]) * 0.55, 0];
      kit.moverBarra(camisa, ca, mid); kit.moverBarra(vastago, mid, cb);
      kit.moverBarra(cotaH, [XF - 0.55, Y0, ZS + 0.25], [XF - 0.55, Y0 + H, ZS + 0.25]);
      kit.moverBarra(cotaX, [XF, Y0 - 0.12, ZS + 0.32], [XF + x, Y0 - 0.12, ZS + 0.32]);
      kit.moverBarra(cotaT, [XF + x + 0.3, Y0, ZS + 0.2], [XF + x + 0.3, Y0 + h, ZS + 0.2]);
      kit.cambiarEtiqueta(lH, `H = ${kit.num(H, 2)} m`); lH.position.set(XF - 1.25, Y0 + H / 2, ZS + 0.3);
      kit.cambiarEtiqueta(lx, `x = ${kit.num(x, 2)} m`); lx.position.set(XF + x / 2, 0.3, ZS + 0.95);
      kit.cambiarEtiqueta(lh, `h = ${kit.num(h, 2)} m`); lh.position.set(XF + x + 0.95, Y0 + h / 2, ZS + 0.25);
    }

    // ------------------------------------------------------------ gráfico y panel
    const graf = kit.grafico({
      f: (t) => M.H(t), x0: 0, x1: 16, y0: 0, y1: 10, width: 1.3, height: 0.8,
      xTicks: [0, 4, 8, 12, 16], yTicks: [0, 2, 4, 6, 8, 10], tickFmt: (v) => String(v), yTickFmt: (v) => String(v),
      xLabel: 'tiempo t (s)', yLabel: 'altura H (m)', curveColor: 0x5cc8ff,
    });
    graf.group.position.set(1.4, 1.05, 6.0); graf.group.rotation.y = -0.42;
    g.add(graf.group);
    const proxy = kit.malla(new THREE.PlaneGeometry(graf.width + 0.1, graf.height + 0.1), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false }), { x: graf.width / 2, y: graf.height / 2, z: 0.01, sombra: false, padre: graf.group });
    kit.arrastre(proxy, graf.group, { normal: [0, 0, 1], cursor: 'ew-resize', habilitado: est.habilitado, alMover: (p) => reloj.fijar(graf.xFromLocal(p.x)) });

    function revelar() {
      graf.removePoint('inst');
      if (s.revelar) graf.addPoint('inst', M.instante, 6, { color: 0x6fe3a2, labelX: 'x = 2 m', labelY: 'H = 6' });
      s.ultimo = -1;
    }
    const panel = kit.panelEstandar({
      etiqueta: this.etiqueta, titulo: this.titulo,
      enunciado: 'Cuatro tramos de tijera con brazos de 2,5 m. Los pasadores inferiores de cada tramo están a x m y se acercan a 0,06 m/s. Cada tramo mide h y la plataforma sube a H = 4h.',
      ecuaciones: ['x² + h² = 2,5²,   H = 4h', '2x·dx/dt + 2h·dh/dt = 0   ⇒   dH/dt = −4·(x/h)·dx/dt'],
      lecturas: [
        { etiqueta: 'pasadores x', valor: () => `${kit.num(M.x(reloj.t), 2)} m`, color: '#ffb347' },
        { etiqueta: 'tramo h', valor: () => `${kit.num(M.h(reloj.t), 2)} m`, color: '#6fe3a2', escala: 0.8 },
        { etiqueta: 'altura H', valor: () => `${kit.num(M.H(reloj.t), 2)} m`, color: '#5cc8ff' },
        { etiqueta: 'dx/dt', valor: () => `${kit.num(-M.v, 2)} m/s`, color: '#ffb347', escala: 0.72 },
        { etiqueta: 'dH/dt', valor: () => (s.revelar ? `${kit.num(M.dHdt(reloj.t), 3)} m/s` : OCULTO), color: '#5cc8ff', escala: 0.72 },
      ],
      deslizadores: [
        { etiqueta: 'Tiempo t', min: 0, max: M.fin, paso: 0.05, get: () => reloj.t, set: (v) => reloj.fijar(v), formato: (v) => `${kit.num(v, 2)} s` },
        { etiqueta: 'Velocidad de la animación', min: 0.25, max: 2, paso: 0.25, color: '#ffb347', get: () => reloj.velocidad, set: (v) => { reloj.velocidad = v; }, formato: (v) => `${kit.num(v, 2)}×` },
      ],
      botones: [
        { etiqueta: () => (reloj.corriendo ? '❚❚ Pausar' : '▶ Reproducir'), accion: () => reloj.alternar() },
        { etiqueta: 'Ir a x = 2 m', accion: () => reloj.alInstante() },
        { etiqueta: 'Revelar respuesta', tipo: 'interruptor', get: () => s.revelar, set: (v) => { s.revelar = v; revelar(); } },
      ],
      pie: () => (s.revelar
        ? 'Con x = 2 m, cada tramo mide h = √(6,25 − 4) = 1,5 m y la plataforma está a H = 6 m. Derivando x² + h² = 6,25: dh/dt = −(x/h)·dx/dt = (2/1,5)·0,06 = 0,08 m/s, y dH/dt = 4·0,08 = 0,32 m/s. Al cerrarse la tijera, x/h baja y la plataforma sube cada vez más lento.'
        : 'Cada tramo es una escalera de 2,5 m cuyo pie se acerca a la pared. Al principio, con la tijera casi plana, la plataforma sube rápido; después, más lento. La pendiente de H(t) es dH/dt.'),
      pieColor: () => (s.revelar ? kit.THEME.good : kit.THEME.dim),
    });
    panel.mesh.position.set(-0.9, 1.38, 6.2); panel.mesh.rotation.y = 0.5;
    g.add(panel.mesh);
    panel.register(kit.input, est.habilitado);

    construir();
    let tt = 0;
    return {
      paneles: [panel],
      radioSombra: 12,
      alturaCartel: 11.6,
      laminaVR: { angulo: 50 },
      vista: { escritorio: { camara: [4.2, 3.6, 11.2], objetivo: [0.2, 3.9, -0.8] }, vr: { pos: [0.6, 0, 7.6], yaw: 0.05 } },
      dom: [
        { tipo: 'boton', etiqueta: () => (reloj.corriendo ? '❚❚ Pausar' : '▶ Reproducir'), accion: () => reloj.alternar() },
        { tipo: 'rango', etiqueta: 't', min: 0, max: M.fin, paso: 0.05, get: () => reloj.t, set: (v) => reloj.fijar(v), formato: (v) => `${kit.num(v, 2)} s` },
        { tipo: 'boton', etiqueta: 'Ir a x = 2 m', accion: () => reloj.alInstante() },
        { tipo: 'interruptor', etiqueta: 'Revelar respuesta', get: () => s.revelar, set: (v) => { s.revelar = v; revelar(); } },
      ],
      actualizar(dt, activa) {
        tt += dt;
        if (activa) reloj.tick(dt);
        if (s.ultimo !== reloj.cambio) {
          s.ultimo = reloj.cambio;
          construir();
          graf.setMarker(reloj.t);
          graf.setTangent(reloj.t, M.dHdt(reloj.t), { color: 0xffd08a, len: 0.4 });
          panel.invalidate();
        }
        instalador.mirar(ventana);
        ayudante.mirar((tt % 6) < 4 ? cabezaInst : null);
        instalador.actualizar(dt); ayudante.actualizar(dt);
      },
    };
  },
};
