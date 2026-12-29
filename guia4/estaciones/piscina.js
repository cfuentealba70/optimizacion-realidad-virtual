// Problema complementario 11 (vinculado con el Ejercicio 2.4 y el Problema complementario 1). La piscina de lavado de los mixer.
// Mide 3 m de ancho y su fondo es una rampa que baja 1,5 m en 9 m (por ahí entra el minicargador a sacar el lodo). Una manguera
// la llena a 0,18 m³/min. Con h la profundidad junto al muro del fondo, el agua cubre x = 6h m de rampa y V = ½·x·h·3 = 9h²:
// dV/dt = 18h·dh/dt. Con h = 0,5 m, dh/dt = 0,02 m/min (2 cm/min) y la orilla sube por la rampa a dx/dt = 6·dh/dt = 12 cm/min.
// Escena: la piscina está excavada en un terraplén de 1,5 m (el suelo del mundo es un plano y no admite hoyos), así que quien
// mira se para sobre el terraplén, junto al borde, como en una piscina enterrada.
import { PISCINA as M } from '../../src/math/guia4.js';
import { ponerObjeto } from '../objetos.js';

const PI = Math.PI;
const OCULTO = '? (revela)';
const TOP = M.D;                 // el borde de la piscina coincide con la cara superior del terraplén
const XA = -M.L / 2, XB = M.L / 2, ZA = -M.W / 2, ZB = M.W / 2;
const TX = 8.2, TZ = 5;          // medio largo y medio ancho de la cara superior del terraplén
const T0 = 0.5;                  // la animación parte con un poco de agua (en t = 0, dh/dt no es finita)

export default {
  id: 'piscina',
  tipo: 'razon',
  etiqueta: 'Problema complementario 11 · Razón de cambio',
  titulo: 'Piscina de lavado',
  resumen: 'Vinculado con el Ejercicio 2.4 y con el Problema complementario 1: un recipiente que se llena y cuya forma cambia con la altura. La piscina donde se lavan los camiones mixer mide 3 m de ancho; su fondo es una rampa que baja 1,5 m en 9 m de largo. Una manguera la llena a 0,18 m³/min. ¿Con qué rapidez sube el agua cuando tiene 0,5 m de profundidad junto al muro del fondo? ¿Y con qué rapidez avanza la orilla por la rampa?',

  crear(kit, est) {
    const { THREE } = kit;
    const g = est.grupo;
    const s = { revelar: false, ultimo: -1 };
    const reloj = kit.reloj({ t0: T0, t1: M.fin, instante: M.instante, velocidad: 4 });
    const basic = (c, o = {}) => new THREE.MeshBasicMaterial({ color: c, toneMapped: false, ...o });
    const fondoY = (x) => TOP - (x - XA) / M.k;

    // ------------------------------------------------------------ terraplén: cara superior de ripio con el hueco y taludes de tierra
    const ripio = kit.mat('gravel', { repeat: [0.4, 0.4], color: 0xb9b09f, normalScale: 0.6 });
    const tierra = kit.mat('soil', { repeat: [0.35, 0.35], color: 0x9a8670 });
    {
      const sh = new THREE.Shape([new THREE.Vector2(-TX, -TZ), new THREE.Vector2(TX, -TZ), new THREE.Vector2(TX, TZ), new THREE.Vector2(-TX, TZ)]);
      const H0 = 0.18; // vereda de hormigón alrededor del borde
      sh.holes.push(new THREE.Path([new THREE.Vector2(XA - H0, ZA - H0), new THREE.Vector2(XA - H0, ZB + H0), new THREE.Vector2(XB + H0, ZB + H0), new THREE.Vector2(XB + H0, ZA - H0)]));
      const sup = new THREE.ShapeGeometry(sh); sup.rotateX(-PI / 2);
      kit.malla(sup, ripio, { y: TOP, padre: g });
      // taludes 1:1,5 con la cara superior; en el extremo de la rampa, una rampa de acceso más tendida para el minicargador
      const E = 2.25, R = 7.5, pos = [], uv = [];
      const T = [[-TX, -TZ], [TX, -TZ], [TX, TZ], [-TX, TZ]], B = [[-TX - R, -TZ - E], [TX + E, -TZ - E], [TX + E, TZ + E], [-TX - R, TZ + E]];
      for (let i = 0; i < 4; i++) {
        const j = (i + 1) % 4, a = T[i], b = T[j], c = B[j], d = B[i], L = Math.hypot(b[0] - a[0], b[1] - a[1]), Ls = Math.hypot(Math.hypot(c[0] - b[0], c[1] - b[1]), TOP);
        pos.push(a[0], TOP, a[1], c[0], 0, c[1], d[0], 0, d[1], a[0], TOP, a[1], b[0], TOP, b[1], c[0], 0, c[1]);
        uv.push(0, 0, L, Ls, 0, Ls, 0, 0, L, 0, L, Ls);
      }
      const tal = new THREE.BufferGeometry(); tal.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); tal.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); tal.computeVertexNormals();
      kit.malla(tal, tierra, { padre: g });
      const borde = kit.mat('concrete', { repeat: [0.6, 0.6], color: 0xd3cdc1 });
      const v = [];
      v.push(new THREE.BoxGeometry(M.L + 2 * H0, 0.1, H0).translate(0, TOP + 0.03, ZA - H0 / 2), new THREE.BoxGeometry(M.L + 2 * H0, 0.1, H0).translate(0, TOP + 0.03, ZB + H0 / 2));
      v.push(new THREE.BoxGeometry(H0, 0.1, M.W).translate(XB + H0 / 2, TOP + 0.03, 0), new THREE.BoxGeometry(H0, 0.1, M.W).translate(XA - H0 / 2, TOP + 0.03, 0));
      kit.malla(kit.mergeGeometries(v), borde, { padre: g });
    }
    // ------------------------------------------------------------ interior de hormigón: rampa, muro del fondo y muros laterales
    {
      const horm = kit.mat('concrete', { repeat: [0.45, 0.45], color: 0xb9b4a9, normalScale: 0.8 });
      const pos = [], uv = [];
      const q = (a, b, c, d, ua, ub, uc, ud) => { pos.push(...a, ...b, ...c, ...a, ...c, ...d); uv.push(...ua, ...ub, ...uc, ...ua, ...uc, ...ud); };
      const Lr = Math.hypot(M.L, M.D);
      q([XA, TOP, ZB], [XB, 0, ZB], [XB, 0, ZA], [XA, TOP, ZA], [0, 0], [Lr, 0], [Lr, M.W], [0, M.W]);       // rampa
      q([XB, 0, ZB], [XB, TOP, ZB], [XB, TOP, ZA], [XB, 0, ZA], [0, 0], [0, TOP], [M.W, TOP], [M.W, 0]);      // muro del fondo
      pos.push(XA, TOP, ZA, XB, 0, ZA, XB, TOP, ZA, XA, TOP, ZB, XB, TOP, ZB, XB, 0, ZB);                        // muros laterales
      uv.push(0, TOP, M.L, 0, M.L, TOP, 0, TOP, M.L, TOP, M.L, 0);
      const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); geo.computeVertexNormals();
      horm.side = THREE.DoubleSide;
      kit.malla(geo, horm, { padre: g });
      // lodo de cemento seco en la rampa: franjas grises más claras donde el agua bajó otras veces
      const l = document.createElement('canvas'); l.width = 512; l.height = 64; const x = l.getContext('2d');
      const rnd = kit.mulberry32(77);
      for (let i = 0; i < 9; i++) { const px = 240 + i * 30 + rnd() * 20; x.strokeStyle = `rgba(235,232,222,${0.18 + rnd() * 0.2})`; x.lineWidth = 2 + rnd() * 5; x.beginPath(); x.moveTo(px, 0); for (let y = 0; y <= 64; y += 8) x.lineTo(px + Math.sin(y * 0.2 + i) * 6, y); x.stroke(); }
      const gr = x.createLinearGradient(300, 0, 512, 0); gr.addColorStop(0, 'rgba(120,116,104,0)'); gr.addColorStop(1, 'rgba(120,116,104,0.55)'); x.fillStyle = gr; x.fillRect(0, 0, 512, 64);
      const t = new THREE.CanvasTexture(l); t.colorSpace = THREE.SRGBColorSpace;
      const manchas = new THREE.PlaneGeometry(Lr, M.W); manchas.rotateX(-PI / 2); manchas.rotateZ(-Math.atan2(M.D, M.L));
      const mm = new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, toneMapped: false, color: 0xbab6aa });
      kit.malla(manchas, mm, { y: TOP / 2, padre: g, sombra: false });
    }
    // baranda en el borde del muro del fondo y escala de gato
    {
      const amarillo = new THREE.MeshStandardMaterial({ color: 0xe8b21c, metalness: 0.4, roughness: 0.5 });
      const p = [];
      for (const z of [ZA - 0.1, 0, ZB + 0.1]) p.push(new THREE.CylinderGeometry(0.025, 0.025, 1.0).translate(XB + 0.3, TOP + 0.5, z));
      for (const y of [0.5, 1.0]) { const m = new THREE.CylinderGeometry(0.022, 0.022, M.W + 0.2); m.rotateX(PI / 2); m.translate(XB + 0.3, TOP + y, 0); p.push(m); }
      for (let i = 0; i < 6; i++) { const m = new THREE.CylinderGeometry(0.014, 0.014, 0.4); m.rotateX(PI / 2); m.translate(XB - 0.08, 0.2 + i * 0.26, ZA + 0.55); p.push(m); }
      for (const dz of [-0.2, 0.2]) p.push(new THREE.CylinderGeometry(0.018, 0.018, TOP + 0.9).translate(XB - 0.08, (TOP + 0.9) / 2, ZA + 0.55 + dz));
      kit.malla(kit.mergeGeometries(p), amarillo, { padre: g });
    }

    // ------------------------------------------------------------ agua: superficie con ondas y el chorro de la manguera
    const nrm = kit.makeSurface('noiseNormal', { size: 256, seed: 51, repeat: [2, 1], roughness: false }).normalMap;
    const aguaMat = new THREE.MeshStandardMaterial({ color: 0x7d857b, roughness: 0.08, metalness: 0, normalMap: nrm, normalScale: new THREE.Vector2(0.35, 0.35), transparent: true, opacity: 0.9, envMapIntensity: 1.8 });
    const agua = kit.malla(new THREE.PlaneGeometry(1, M.W - 0.004), aguaMat, { rx: -PI / 2, padre: g, sombra: false });
    agua.receiveShadow = true;
    // frente del agua contra la rampa (franja de espuma) y cuerpo del agua visto a través de la superficie
    const espuma = kit.malla(new THREE.PlaneGeometry(0.12, M.W - 0.02), basic(0xe6e4dc, { transparent: true, opacity: 0.55, depthWrite: false }), { rx: -PI / 2, padre: g, sombra: false });
    // manguera: carrete escaneado en un poste, tubo que cruza el borde y el chorro que cae al agua
    kit.cilindro(0.06, 0.06, 1.3, kit.mat('wood', { repeat: [1, 1], color: 0x8c6a48 }), { x: XB + 1.4, y: TOP + 0.65, z: ZB + 1.3, padre: g });
    ponerObjeto('garden_hose_wall_mounted_01', [[XB + 1.4, TOP + 0.8, ZB + 1.36, 0, 0.8]], { padre: g });
    const negro = new THREE.MeshStandardMaterial({ color: 0x1d2a22, roughness: 0.55 });
    const curva = new THREE.CatmullRomCurve3([new THREE.Vector3(XB + 1.4, TOP + 0.8, ZB + 1.45), new THREE.Vector3(XB + 1.1, TOP + 0.05, ZB + 1.2), new THREE.Vector3(XB + 0.2, TOP + 0.08, ZB + 0.3), new THREE.Vector3(XB - 0.25, TOP + 0.16, ZB - 0.45), new THREE.Vector3(XB - 0.42, TOP + 0.08, ZB - 0.6)]);
    kit.malla(new THREE.TubeGeometry(curva, 40, 0.025, 8, false), negro, { padre: g });
    const chorroMat = new THREE.MeshStandardMaterial({ color: 0xdfe8ea, roughness: 0.1, transparent: true, opacity: 0.55, depthWrite: false });
    const chorro = kit.cilindro(0.022, 0.034, 1, chorroMat, { x: XB - 0.45, z: ZB - 0.62, padre: g, sombra: false });
    const salpicado = kit.malla(new THREE.RingGeometry(0.06, 0.3, 32), basic(0xffffff, { transparent: true, opacity: 0.5, depthWrite: false, side: THREE.DoubleSide }), { rx: -PI / 2, x: XB - 0.45, z: ZB - 0.62, padre: g, sombra: false });

    // ------------------------------------------------------------ cotas
    const cotaH = kit.barra([0, 0, 0], [0, 1, 0], 0.03, basic(0x5cc8ff)); cotaH.castShadow = false; g.add(cotaH);
    const cotaX = kit.barra([0, 0, 0], [1, 0, 0], 0.03, basic(0xffb347)); cotaX.castShadow = false; g.add(cotaX);
    const orilla = kit.barra([0, 0, 0], [0, 0, 1], 0.02, basic(0xff8c1a)); orilla.castShadow = false; g.add(orilla);
    const et = (t, c, fg = '#08202c', alto = 0.36) => { const l = kit.etiqueta(t, alto, { bg: c, color: fg }); g.add(l); return l; };
    const lh = et('h', '#5cc8ff'), lx = et('x', '#ffb347', '#1a1206');
    const l9 = et('rampa: baja 1,5 m en 9 m', 'rgba(12,20,32,0.86)', '#ffffff', 0.3); l9.position.set(XA + 3.4, TOP + 1.0, ZA - 0.6);

    // ------------------------------------------------------------ personas y utilería
    const operario = kit.persona({ avatar: 'Construction_Male_08', preset: 'operador', semilla: 63, padre: g, x: XB + 0.9, z: ZB + 0.75, ry: -2.4 });
    operario.grupo.position.y = TOP;
    operario.posar('jarras').transicion(0.01);
    const ingeniera = kit.persona({ avatar: 'Female_Adult_17', preset: 'ingeniera', semilla: 28, padre: g, x: -1.6, z: ZB + 1.6, ry: 2.8 });
    ingeniera.grupo.position.y = TOP;
    ingeniera.posar('tableta').transicion(0.01);
    kit.tableta(ingeniera, { padre: g });
    ponerObjeto('betonera', [[XA - 3.6, TOP, ZA - 2.2, 0.8, 1]], { padre: g });
    ponerObjeto('rusted_spade_01', [[XA - 1.2, TOP, ZB + 1.2, 1.2, 1, true]], { padre: g });
    ponerObjeto('barrel_01', [[TX - 0.8, TOP, -TZ + 0.9, 0, 1], [TX - 1.5, TOP, -TZ + 0.7, 0.6, 1]], { padre: g });
    const mira = new THREE.Object3D(); g.add(mira);

    function construir() {
      const t = reloj.t, h = M.h(t), x = M.x(t), xo = XB - x;
      agua.visible = espuma.visible = h > 0.003;
      agua.scale.x = Math.max(0.001, x); agua.position.set(XB - x / 2, h, 0);
      espuma.position.set(xo + 0.05, h + 0.002, 0);
      nrm.repeat.set(Math.max(0.3, x / 3), 1);
      const caida = TOP + 0.08 - h;
      chorro.scale.y = caida; chorro.position.y = h + caida / 2;
      salpicado.position.y = h + 0.004;
      mira.position.set(XB - x / 2, h, 0);
      kit.moverBarra(cotaH, [XB - 0.12, 0.01, ZA + 0.15], [XB - 0.12, Math.max(0.011, h), ZA + 0.15]);
      kit.moverBarra(cotaX, [Math.min(XB - 0.01, xo), h + 0.03, ZA + 0.15], [XB, h + 0.03, ZA + 0.15]);
      kit.moverBarra(orilla, [xo, h + 0.012, ZA], [xo, h + 0.012, ZB]);
      kit.cambiarEtiqueta(lh, `h = ${kit.num(h, 2)} m`); lh.position.set(XB - 0.65, TOP + 0.3, ZA + 0.1);
      kit.cambiarEtiqueta(lx, `x = ${kit.num(x, 2)} m`); lx.position.set(XB - Math.min(3.4, Math.max(x / 2, 2.5)), h + 0.42, ZA + 0.35);
    }

    // ------------------------------------------------------------ gráfico y panel
    const graf = kit.grafico({
      f: (t) => M.h(t), x0: 0, x1: 112.5, y0: 0, y1: 1.6, width: 1.3, height: 0.8,
      xTicks: [0, 25, 50, 75, 100], yTicks: [0, 0.4, 0.8, 1.2, 1.6], tickFmt: (v) => String(v), yTickFmt: (v) => kit.num(v, 1),
      xLabel: 'tiempo t (min)', yLabel: 'profundidad h (m)', curveColor: 0x5cc8ff,
    });
    graf.group.position.set(1.0, TOP + 1.05, TZ - 1.0); graf.group.rotation.y = -0.42;
    g.add(graf.group);
    const proxy = kit.malla(new THREE.PlaneGeometry(graf.width + 0.1, graf.height + 0.1), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false }), { x: graf.width / 2, y: graf.height / 2, z: 0.01, sombra: false, padre: graf.group });
    kit.arrastre(proxy, graf.group, { normal: [0, 0, 1], cursor: 'ew-resize', habilitado: est.habilitado, alMover: (p) => reloj.fijar(Math.max(T0, graf.xFromLocal(p.x))) });

    function revelar() {
      graf.removePoint('inst');
      if (s.revelar) graf.addPoint('inst', M.instante, 0.5, { color: 0x6fe3a2, labelX: `${kit.num(12.5, 1)} min`, labelY: `h = ${kit.num(0.5, 1)}` });
      s.ultimo = -1;
    }
    const cm = (v) => `${kit.num(v * 100, 2)} cm/min`;
    const panel = kit.panelEstandar({
      etiqueta: this.etiqueta, titulo: this.titulo,
      enunciado: 'La piscina mide 3 m de ancho y su fondo baja 1,5 m en 9 m. Entra agua a 0,18 m³/min. h es la profundidad junto al muro del fondo y x lo que el agua cubre de rampa.',
      ecuaciones: ['x = 6h,   V = ½·x·h·3 = 9h²', 'dV/dt = 18h·dh/dt,   dx/dt = 6·dh/dt'],
      lecturas: [
        { etiqueta: 'profundidad h', valor: () => `${kit.num(M.h(reloj.t), 3)} m`, color: '#5cc8ff' },
        { etiqueta: 'orilla x', valor: () => `${kit.num(M.x(reloj.t), 2)} m`, color: '#ffb347' },
        { etiqueta: 'volumen V', valor: () => `${kit.num(M.Q * reloj.t, 2)} m³`, color: '#dfe6ec', escala: 0.8 },
        { etiqueta: 'dh/dt', valor: () => (s.revelar ? cm(M.dhdt(reloj.t)) : OCULTO), color: '#5cc8ff', escala: 0.72 },
        { etiqueta: 'dx/dt', valor: () => (s.revelar ? cm(M.dxdt(reloj.t)) : OCULTO), color: '#ffb347', escala: 0.72 },
      ],
      deslizadores: [
        { etiqueta: 'Tiempo t', min: T0, max: M.fin, paso: 0.25, get: () => reloj.t, set: (v) => reloj.fijar(v), formato: (v) => `${kit.num(v, 1)} min` },
        { etiqueta: 'Velocidad de la animación', min: 1, max: 12, paso: 1, color: '#ffb347', get: () => reloj.velocidad, set: (v) => { reloj.velocidad = v; }, formato: (v) => `${kit.num(v, 0)} min/s` },
      ],
      botones: [
        { etiqueta: () => (reloj.corriendo ? '❚❚ Pausar' : '▶ Reproducir'), accion: () => reloj.alternar() },
        { etiqueta: 'Ir a h = 0,5 m', accion: () => reloj.alInstante() },
        { etiqueta: 'Revelar respuesta', tipo: 'interruptor', get: () => s.revelar, set: (v) => { s.revelar = v; revelar(); } },
      ],
      pie: () => (s.revelar
        ? 'Con h = 0,5 m: 0,18 = 18·0,5·dh/dt, así que dh/dt = 0,02 m/min = 2 cm/min, y la orilla avanza por la rampa a dx/dt = 6·0,02 = 0,12 m/min = 12 cm/min. Al principio el agua sube rápido; a medida que cubre más rampa, sube cada vez más lento.'
        : 'La manguera entrega siempre lo mismo, pero el espejo de agua se agranda: el nivel sube cada vez más lento. La pendiente de h(t) es dh/dt.'),
      pieColor: () => (s.revelar ? kit.THEME.good : kit.THEME.dim),
    });
    panel.mesh.position.set(-1.25, TOP + 1.38, TZ - 0.8); panel.mesh.rotation.y = 0.5;
    g.add(panel.mesh);
    panel.register(kit.input, est.habilitado);

    construir();
    let tt = 0;
    return {
      paneles: [panel],
      radioSombra: 15,
      alturaCartel: 6.2,
      laminaVR: { angulo: 52 },
      vista: { escritorio: { camara: [2.4, TOP + 4.4, 6.4], objetivo: [1.4, 0.2, -0.4] }, vr: { pos: [2.7, TOP, 3.5], yaw: 0 } },
      dom: [
        { tipo: 'boton', etiqueta: () => (reloj.corriendo ? '❚❚ Pausar' : '▶ Reproducir'), accion: () => reloj.alternar() },
        { tipo: 'rango', etiqueta: 't', min: T0, max: M.fin, paso: 0.25, get: () => reloj.t, set: (v) => reloj.fijar(v), formato: (v) => `${kit.num(v, 1)} min` },
        { tipo: 'boton', etiqueta: 'Ir a h = 0,5 m', accion: () => reloj.alInstante() },
        { tipo: 'interruptor', etiqueta: 'Revelar respuesta', get: () => s.revelar, set: (v) => { s.revelar = v; revelar(); } },
      ],
      actualizar(dt, activa) {
        tt += dt;
        if (activa) {
          reloj.tick(dt);
          nrm.offset.set((tt * 0.03) % 1, (tt * 0.017) % 1);
          salpicado.scale.setScalar(1 + 0.12 * Math.sin(tt * 9));
        }
        if (s.ultimo !== reloj.cambio) {
          s.ultimo = reloj.cambio;
          construir();
          graf.setMarker(reloj.t);
          graf.setTangent(reloj.t, M.dhdt(reloj.t), { color: 0xffd08a, len: 0.4 });
          panel.invalidate();
        }
        operario.mirar(mira); ingeniera.mirar((tt % 6) < 4 ? mira : null);
        operario.actualizar(dt); ingeniera.actualizar(dt);
      },
    };
  },
};
