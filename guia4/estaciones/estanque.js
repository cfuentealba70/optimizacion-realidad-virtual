// Problema complementario 5 (vinculado con los Ejemplos 3 y 4). Estanque cilíndrico de agua potable de 1.000 L, de plancha
// de acero inoxidable, con el menor gasto de plancha. Con radio r: h = 1/(πr²) y A(r) = 2πr² + 2/r. Óptimo en r ≈ 0,542 m,
// h = 2r. Escena: patio del taller de soldadura de la faena. El estanque está sobre un pedestal de hormigón y al lado, sobre
// durmientes, la plancha que se necesita: el manto desplegado (2πr × h) y las dos tapas de radio r.
import { ESTANQUE as M } from '../../src/math/guia4.js';

const PI = Math.PI;

export default {
  id: 'estanque',
  tipo: 'optimizacion',
  etiqueta: 'Problema complementario 5 · Optimización',
  titulo: 'Estanque de menor material',
  resumen: 'Vinculado con los Ejemplos 3 y 4: el volumen está fijo y se busca el menor material. El taller de la faena debe fabricar un estanque cilíndrico cerrado de 1.000 L (1 m³) para el agua potable, con plancha de acero inoxidable a $45.000 el m². ¿Qué radio y qué altura usan la menor cantidad de plancha?',

  crear(kit, est) {
    const { THREE } = kit;
    const g = est.grupo;
    const s = { r: 0.8, revelar: false, plancha: true, cambio: true };

    // ------------------------------------------------------------ materiales
    const losa = kit.mat('concrete', { repeat: [6, 4], color: 0xd2cdc3, normalScale: 0.6 });
    losa.polygonOffset = true; losa.polygonOffsetFactor = -3; losa.polygonOffsetUnits = -3;
    // acero inoxidable: metal pulido que refleja el cielo fotográfico de la escena
    const inox = new THREE.MeshStandardMaterial({ color: 0xc3ced9, metalness: 1, roughness: 0.32, envMapIntensity: 1.3 });
    const inoxPlancha = new THREE.MeshStandardMaterial({ color: 0xb4bfca, metalness: 1, roughness: 0.42, envMapIntensity: 1.0 });
    const hormigon = kit.mat('concrete', { repeat: [2, 1], color: 0xbdb7ac });
    const madera = kit.mat('wood', { repeat: [1, 4], color: 0x9c7a55 });
    const rojo = new THREE.MeshStandardMaterial({ color: 0xc0392b, roughness: 0.5 });
    const bronce = new THREE.MeshStandardMaterial({ color: 0xb08a4a, metalness: 0.8, roughness: 0.35 });
    const vidrio = new THREE.MeshStandardMaterial({ color: 0xbfd8e6, roughness: 0.05, metalness: 0.1, transparent: true, opacity: 0.45, depthWrite: false });
    const basic = (c, o = {}) => new THREE.MeshBasicMaterial({ color: c, toneMapped: false, ...o });

    // ------------------------------------------------------------ patio del taller: losa, durmientes y mesa de soldar
    kit.parcheSuelo(13, 9.5, losa, { x: 3.2, z: -0.2, semilla: 11, padre: g });
    {
      const d = [];
      for (const z of [0.4, 1.75, 3.1]) d.push(new THREE.BoxGeometry(8, 0.08, 0.14).translate(5.7, 0.04, z));
      kit.malla(kit.mergeGeometries(d), madera, { padre: g });
      // mesa de soldar: cubierta de plancha gruesa sobre patas de perfil
      const mesa = new THREE.Group(); mesa.position.set(-2.6, 0, -2.4); mesa.rotation.y = 0.25; g.add(mesa);
      kit.caja(1.8, 0.03, 0.9, kit.mat('metal', { repeat: [2, 1], color: 0x55595d, metalness: 0.7, roughness: 0.6 }), { y: 0.86, padre: mesa });
      for (const [x, z] of [[-0.82, -0.38], [0.82, -0.38], [-0.82, 0.38], [0.82, 0.38]]) kit.caja(0.05, 0.85, 0.05, kit.mat('metal', { color: 0x3c4044 }), { x, y: 0.425, z, padre: mesa });
      // un trozo de plancha y un tubo sobre la mesa
      kit.caja(0.6, 0.004, 0.4, inoxPlancha, { x: -0.3, y: 0.877, padre: mesa });
      kit.cilindro(0.03, 0.03, 0.9, inox, { x: 0.45, y: 0.905, z: 0.1, rx: PI / 2, rz: 0.2, padre: mesa });
    }

    // ------------------------------------------------------------ estanque (se rearma al cambiar r)
    const estanque = new THREE.Group(); g.add(estanque);
    const desplegado = new THREE.Group(); g.add(desplegado);
    // las tapas recortadas quedan sobre la losa: se adelantan a ella, que también lleva desplazamiento de profundidad
    const inoxTapa = inoxPlancha.clone(); Object.assign(inoxTapa, { polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -6 });
    const PED = 0.18; // altura del pedestal
    const placa = (() => {
      const c = document.createElement('canvas'); c.width = 256; c.height = 128; const x = c.getContext('2d');
      x.fillStyle = '#e9ecee'; x.fillRect(0, 0, 256, 128); x.strokeStyle = '#5b6369'; x.lineWidth = 6; x.strokeRect(5, 5, 246, 118);
      x.fillStyle = '#1f2a33'; x.textAlign = 'center'; x.font = kit.font(46, 800); x.fillText('1.000 L', 128, 58);
      x.font = kit.font(22, 600); x.fillText('AGUA POTABLE', 128, 88); x.font = kit.font(17, 500); x.fillText('ACERO INOXIDABLE 1,5 mm', 128, 112);
      const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
      return new THREE.MeshStandardMaterial({ map: t, roughness: 0.4, metalness: 0.2 });
    })();
    function limpiar(gr) { for (const o of [...gr.children]) { gr.remove(o); o.traverse((m) => { if (m.isMesh && m.geometry) m.geometry.dispose(); }); } }
    function rearmar() {
      limpiar(estanque); limpiar(desplegado);
      const r = s.r, h = M.h(r);
      // pedestal de hormigón y anillo de apoyo
      kit.cilindro(r + 0.12, r + 0.1, PED, hormigon, { y: PED / 2, padre: estanque, seg: 48 });
      // manto con UV en metros (la textura no se estira al cambiar r)
      const manto = new THREE.CylinderGeometry(r, r, h, 72, 1, true);
      const uv = manto.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 2 * PI * r, uv.getY(i) * h);
      kit.malla(manto, inox, { y: PED + h / 2, padre: estanque });
      // tapas con un leve abombado y cordones de soldadura
      const R = r / Math.sin(0.2), tapa = new THREE.SphereGeometry(R, 64, 4, 0, 2 * PI, 0, 0.2);
      kit.malla(tapa, inox, { y: PED + h - R * Math.cos(0.2), padre: estanque });
      kit.malla(new THREE.CircleGeometry(r, 64), inox, { y: PED + 0.002, rx: PI / 2, padre: estanque });
      for (const y of [PED + 0.01, PED + h]) kit.malla(new THREE.TorusGeometry(r, 0.012, 6, 72), inox, { y, rx: PI / 2, padre: estanque });
      kit.caja(0.016, h, 0.01, inox, { x: Math.sin(-2.4) * r, y: PED + h / 2, z: Math.cos(-2.4) * r, ry: -2.4, padre: estanque });
      // escotilla de inspección, ventilación y salida con llave de bola
      const yTop = PED + h + r * 0.09;
      kit.cilindro(Math.min(0.2, r * 0.4), Math.min(0.2, r * 0.4), 0.06, inox, { x: -r * 0.35, y: yTop + 0.02, padre: estanque, seg: 32 });
      kit.cilindro(0.03, 0.03, 0.16, inox, { x: r * 0.45, y: yTop + 0.06, padre: estanque });
      kit.malla(new THREE.SphereGeometry(0.045, 12, 6, 0, 2 * PI, 0, PI / 2), inox, { x: r * 0.45, y: yTop + 0.14, rx: PI, padre: estanque });
      const ang = 0.55, sx = Math.sin(ang), cz = Math.cos(ang);
      kit.cilindro(0.025, 0.025, 0.28, inox, { x: sx * (r + 0.12), y: PED + 0.12, z: cz * (r + 0.12), rx: PI / 2, ry: ang, padre: estanque });
      kit.malla(new THREE.SphereGeometry(0.045, 14, 10), bronce, { x: sx * (r + 0.24), y: PED + 0.12, z: cz * (r + 0.24), padre: estanque });
      kit.caja(0.14, 0.02, 0.03, rojo, { x: sx * (r + 0.24), y: PED + 0.18, z: cz * (r + 0.24), ry: ang + PI / 2, padre: estanque });
      // nivel de vidrio
      const ag = -0.35, gx = Math.sin(ag) * (r + 0.05), gz = Math.cos(ag) * (r + 0.05);
      if (h > 0.4) {
        kit.cilindro(0.014, 0.014, h - 0.2, vidrio, { x: gx, y: PED + h / 2, z: gz, padre: estanque, sombra: false });
        kit.cilindro(0.008, 0.008, (h - 0.2) * 0.62, basic(0x7fb3cf), { x: gx, y: PED + 0.1 + (h - 0.2) * 0.31, z: gz, padre: estanque, sombra: false });
        for (const y of [PED + 0.1, PED + h - 0.1]) kit.cilindro(0.02, 0.02, 0.07, inox, { x: Math.sin(ag) * (r + 0.02), y, z: Math.cos(ag) * (r + 0.02), rx: PI / 2, ry: ag, padre: estanque });
      }
      // placa
      if (h > 0.5) kit.malla(new THREE.PlaneGeometry(0.34, 0.17), placa, { x: Math.sin(0.12) * (r + 0.004), y: PED + Math.min(h * 0.62, 1.2), z: Math.cos(0.12) * (r + 0.004), ry: 0.12, padre: estanque, sombra: false });
      // plancha que hace falta: el manto desplegado (2πr × h) y las dos tapas, sobre los durmientes
      if (s.plancha) {
        const L = 2 * PI * r, x0 = 1.7, z0 = 0.25;
        const rect = new THREE.PlaneGeometry(L, h); const u2 = rect.attributes.uv; for (let i = 0; i < u2.count; i++) u2.setXY(i, u2.getX(i) * L, u2.getY(i) * h);
        kit.malla(rect, inoxPlancha, { x: x0 + L / 2, y: 0.085, z: z0 + h / 2, rx: -PI / 2, padre: desplegado });
        for (const k of [0, 1]) kit.malla(new THREE.CircleGeometry(r, 48), inoxTapa, { x: x0 + r + k * (2 * r + 0.15), y: 0.04, z: z0 - r - 0.18, rx: -PI / 2, padre: desplegado });
      }
    }

    // ------------------------------------------------------------ personas
    const soldador = kit.persona({ avatar: 'Construction_Male_03', preset: 'obrero', semilla: 81, padre: g, x: -2.0, z: -1.25, ry: 2.6 });
    soldador.posar('brazosCruzados').transicion(0.01);
    const ingeniera = kit.persona({ avatar: 'Female_Adult_07', preset: 'ingeniera', semilla: 44, padre: g, x: -2.9, z: 0.75, ry: 1.75 });
    ingeniera.posar('tableta').transicion(0.01);
    kit.tableta(ingeniera, { padre: g });
    const cima = new THREE.Object3D(); g.add(cima);
    const plancha = new THREE.Object3D(); plancha.position.set(4, 0.1, 1.2); g.add(plancha);

    // ------------------------------------------------------------ cotas
    const ZC = 0;
    const cotaR = kit.barra([0, 0, 0], [1, 0, 0], 0.018, basic(0xffb347)); cotaR.castShadow = false; g.add(cotaR);
    const cotaH = kit.barra([0, 0, 0], [0, 1, 0], 0.018, basic(0x5cc8ff)); cotaH.castShadow = false; g.add(cotaH);
    const et = (t, c, fg = '#08202c', alto = 0.34) => { const l = kit.etiqueta(t, alto, { bg: c, color: fg }); g.add(l); return l; };
    const lr = et('r', '#ffb347', '#1a1206'), lh = et('h', '#5cc8ff');
    const lManto = et('', 'rgba(12,20,32,0.86)', '#ffffff', 0.26), lTapas = et('', 'rgba(12,20,32,0.86)', '#ffffff', 0.26);

    function construir() {
      rearmar();
      const r = s.r, h = M.h(r), yTop = PED + h;
      kit.moverBarra(cotaR, [0, yTop + 0.16, ZC + 0.02], [r, yTop + 0.16, ZC + 0.02]);
      kit.moverBarra(cotaH, [-r - 0.25, PED, 0.25], [-r - 0.25, yTop, 0.25]);
      kit.cambiarEtiqueta(lr, `r = ${kit.num(r, 3)} m`); lr.position.set(r / 2, yTop + 0.46, 0.1);
      kit.cambiarEtiqueta(lh, `h = ${kit.num(h, 3)} m`); lh.position.set(-r - 0.72, Math.max(PED + h / 2, 0.75), 0.3);
      cima.position.set(0, yTop, 0);
      const L = 2 * PI * r;
      lManto.visible = lTapas.visible = s.plancha;
      kit.cambiarEtiqueta(lManto, `manto 2πr·h = ${kit.num(L * h, 2)} m²`); lManto.position.set(1.7 + Math.min(L, 2.8) / 2, 0.5, 0.25 + Math.min(h, 1.2) + 0.3);
      kit.cambiarEtiqueta(lTapas, `tapas 2πr² = ${kit.num(2 * PI * r * r, 2)} m²`); lTapas.position.set(1.7 + 2 * r + 0.07, 0.5, 0.25 - 2 * r - 0.45);
    }

    // ------------------------------------------------------------ gráfico y panel
    const fijarR = (v) => { s.r = Math.min(1.2, Math.max(0.3, v)); s.cambio = true; };
    const graf = kit.grafico({
      f: (r) => M.area(r), x0: 0.3, x1: 1.2, y0: 5, y1: 11, width: 1.3, height: 0.8,
      xTicks: [0.3, 0.45, 0.6, 0.75, 0.9, 1.05, 1.2], yTicks: [5, 6, 7, 8, 9, 10, 11], tickFmt: (v) => kit.num(v, 2), yTickFmt: (v) => String(v),
      xLabel: 'radio r (m)', yLabel: 'plancha A (m²)', curveColor: 0xffb347,
    });
    graf.group.position.set(0.6, 1.05, 4.6); graf.group.rotation.y = -0.42;
    g.add(graf.group);
    const proxy = kit.malla(new THREE.PlaneGeometry(graf.width + 0.1, graf.height + 0.1), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false }), { x: graf.width / 2, y: graf.height / 2, z: 0.01, sombra: false, padre: graf.group });
    kit.arrastre(proxy, graf.group, { normal: [0, 0, 1], cursor: 'ew-resize', habilitado: est.habilitado, alMover: (p) => fijarR(graf.xFromLocal(p.x)) });

    function revelar() {
      graf.removePoint('min');
      if (s.revelar) { const o = M.optimo(); graf.addPoint('min', o.r, o.area, { color: 0x6fe3a2, labelX: kit.num(o.r, 3), labelY: kit.num(o.area, 2) }); }
      s.cambio = true;
    }
    const opt = () => fijarR(M.optimo().r);
    const verPlancha = (v) => { s.plancha = v; s.cambio = true; };
    const panel = kit.panelEstandar({
      etiqueta: this.etiqueta, titulo: this.titulo,
      enunciado: 'Estanque cilíndrico cerrado de 1 m³ (1.000 L), de plancha de acero inoxidable a $45.000 el m². Se elige el radio r; la altura queda fija por el volumen.',
      ecuaciones: ['V = πr²h = 1   ⇒   h = 1/(πr²)', 'A(r) = 2πr² + 2πr·h = 2πr² + 2/r,   r > 0'],
      lecturas: [
        { etiqueta: 'radio r', valor: () => `${kit.num(s.r, 3)} m`, color: '#ffb347' },
        { etiqueta: 'altura h', valor: () => `${kit.num(M.h(s.r), 3)} m`, color: '#5cc8ff' },
        { etiqueta: 'plancha A', valor: () => `${kit.num(M.area(s.r), 3)} m²`, color: '#6fe3a2', escala: 0.8 },
        { etiqueta: 'costo', valor: () => kit.pesos(M.costo(s.r)), color: '#dfe6ec', escala: 0.8 },
      ],
      deslizadores: [{ etiqueta: 'Radio del estanque r', min: 0.3, max: 1.2, paso: 0.005, get: () => s.r, set: (v) => fijarR(v), formato: (v) => `${kit.num(v, 3)} m` }],
      botones: [
        { etiqueta: 'Ir al óptimo', accion: opt },
        { etiqueta: 'Plancha desplegada', tipo: 'interruptor', get: () => s.plancha, set: verPlancha },
        { etiqueta: 'Revelar solución', tipo: 'interruptor', get: () => s.revelar, set: (v) => { s.revelar = v; revelar(); } },
      ],
      pie: () => (s.revelar
        ? 'A′(r) = 4πr − 2/r² = 0 en r = ∛(1/(2π)) ≈ 0,542 m. Entonces h = 1/(πr²) ≈ 1,084 m = 2r: el estanque más económico es tan alto como ancho. Usa A = 6πr² ≈ 5,54 m² de plancha, unos $249.000. A′ < 0 antes y A′ > 0 después: es el mínimo absoluto.'
        : 'Un estanque angosto necesita un manto muy alto; uno ancho y bajo gasta en las tapas. Sobre los durmientes está la plancha que se corta: el manto desplegado mide 2πr × h y cada tapa es un círculo de radio r.'),
      pieColor: () => (s.revelar ? kit.THEME.good : kit.THEME.dim),
    });
    panel.mesh.position.set(-1.35, 1.38, 4.8); panel.mesh.rotation.y = 0.5;
    g.add(panel.mesh);
    panel.register(kit.input, est.habilitado);

    construir(); graf.setMarker(s.r); s.cambio = false;
    let t = 0;
    return {
      paneles: [panel],
      radioSombra: 10,
      alturaCartel: 4.6,
      laminaVR: { angulo: 52 },
      vista: { escritorio: { camara: [-1.4, 2.8, 8.2], objetivo: [1.4, 1.0, -1.2] }, vr: { pos: [2.0, 0, 6.8], yaw: 0 } },
      dom: [
        { tipo: 'rango', etiqueta: 'r', min: 0.3, max: 1.2, paso: 0.005, get: () => s.r, set: (v) => fijarR(v), formato: (v) => `${kit.num(v, 3)} m` },
        { tipo: 'boton', etiqueta: 'Ir al óptimo', accion: opt },
        { tipo: 'interruptor', etiqueta: 'Plancha desplegada', get: () => s.plancha, set: verPlancha },
        { tipo: 'interruptor', etiqueta: 'Revelar solución', get: () => s.revelar, set: (v) => { s.revelar = v; revelar(); } },
      ],
      actualizar(dt) {
        t += dt;
        if (s.cambio) { s.cambio = false; construir(); graf.setMarker(s.r); panel.invalidate(); }
        soldador.mirar((t % 9) < 5 ? cima : plancha);
        soldador.actualizar(dt);
        ingeniera.mirar((t % 7) < 4 ? cima : null);
        ingeniera.actualizar(dt);
      },
    };
  },
};
