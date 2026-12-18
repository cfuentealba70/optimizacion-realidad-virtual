// Problema complementario 3 (vinculado con el Ejercicio 1.6 y el Ejercicio 2.2). Balde de mortero subido con una roldana.
// Escena: obra gruesa de dos pisos. Sobre la losa (4 m) hay un pescante con una roldana a 7 m de altura. Un obrero toma la
// cuerda a 1 m del suelo y camina hacia atrás, alejándose de la vertical de la roldana a 0,5 m/s; en la losa otro obrero
// recibe el balde. Con ℓ = √(x² + 6²) (de las manos a la roldana), el balde está a y = ℓ − 6 m del suelo.
// La vertical de la roldana es x = 0 y el obrero camina hacia +x. Se mira de perfil desde +z.
import { ROLDANA as M } from '../../src/math/guia4.js';

const PI = Math.PI;
const OCULTO = '? (revela)';
const PR = 0.16;          // radio de la roldana
const YR = M.P + PR;      // centro de la roldana: la cuerda sale por debajo, a 7 m
const XB = -PR;           // vertical por la que cuelga el balde
const LOSA = 4;           // nivel de la losa del segundo piso

export default {
  id: 'roldana',
  tipo: 'razon',
  etiqueta: 'Problema complementario 3 · Razón de cambio',
  titulo: 'Balde con roldana',
  resumen: 'Vinculado con el Ejercicio 1.6 y con el Ejercicio 2.2: otra vez un triángulo rectángulo cuyo cateto horizontal crece con el tiempo. Un obrero sube un balde de mortero con una roldana amarrada a 7 m de altura. Toma la cuerda a 1 m del suelo y camina alejándose a 0,5 m/s. ¿Con qué rapidez sube el balde cuando el obrero está a 4,5 m de la vertical de la roldana?',

  crear(kit, est) {
    const { THREE } = kit;
    const g = est.grupo;
    const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
    const s = { revelar: false, ultimo: -1, tRotulos: 0, mueve: false };
    const reloj = kit.reloj({ t0: 0, t1: M.fin, instante: M.instante, velocidad: 1 });
    const rev = (() => { const r = new URLSearchParams(location.search).get('rev'); return r && /t:([\d.]+)/.test(r) ? { t: Number(RegExp.$1) } : null; })();

    // ------------------------------------------------------------ materiales
    const hormigon = kit.mat('concrete', { repeat: [2, 2], color: 0xc4bfb5, normalScale: 0.8 });
    const suelo = kit.mat('soil', { repeat: [6, 4], color: 0x8f7a5c });
    suelo.polygonOffset = true; suelo.polygonOffsetFactor = -3; suelo.polygonOffsetUnits = -3;
    const fierro = new THREE.MeshStandardMaterial({ color: 0x6b4a35, roughness: 0.7, metalness: 0.4 });
    const acero = kit.mat('metal', { repeat: [1, 2], color: 0x3f6f9e, metalness: 0.45, roughness: 0.45 });
    const galv = kit.mat('metal', { repeat: [1, 1], color: 0xb9c0c4, metalness: 0.7, roughness: 0.35 });
    const madera = kit.mat('wood', { repeat: [1, 1], color: 0xb48a58 });
    const cuerdaMat = new THREE.MeshStandardMaterial({ color: 0xd9c27a, roughness: 0.9 });
    const goma = new THREE.MeshStandardMaterial({ color: 0x1f2124, roughness: 0.8 });
    const mortero = new THREE.MeshStandardMaterial({ color: 0x8e8b84, roughness: 0.95 });
    const amarillo = new THREE.MeshStandardMaterial({ color: 0xf2c230, roughness: 0.55 });
    const basic = (c, o = {}) => new THREE.MeshBasicMaterial({ color: c, toneMapped: false, ...o });

    // ------------------------------------------------------------ suelo de la obra
    kit.malla(new THREE.PlaneGeometry(18, 10), suelo, { rx: -PI / 2, x: 2.5, y: 0.012, z: -1.2, sombra: false, padre: g });

    // ------------------------------------------------------------ obra gruesa: pilares, vigas y losa del segundo piso
    const XL = -0.62;         // borde de la losa
    {
      const pil = [], vig = [], ferr = [];
      for (const x of [XL - 0.2, XL - 4.4]) for (const z of [-2.7, 2.7]) {
        pil.push(new THREE.BoxGeometry(0.3, LOSA - 0.2, 0.3).translate(x, (LOSA - 0.2) / 2, z));
        pil.push(new THREE.BoxGeometry(0.3, 0.9, 0.3).translate(x, LOSA + 0.45, z));                        // arranque del piso siguiente
        for (const dx of [-0.1, 0.1]) for (const dz of [-0.1, 0.1]) ferr.push(new THREE.CylinderGeometry(0.008, 0.008, 0.9, 5).translate(x + dx, LOSA + 1.35, z + dz));
      }
      for (const z of [-2.7, 2.7]) vig.push(new THREE.BoxGeometry(4.6, 0.4, 0.25).translate(XL - 2.3, LOSA - 0.4, z));
      vig.push(new THREE.BoxGeometry(0.25, 0.4, 5.7).translate(XL - 0.2, LOSA - 0.4, 0));
      kit.malla(kit.mergeGeometries([...pil, ...vig]), hormigon, { padre: g });
      kit.malla(new THREE.BoxGeometry(5.0, 0.2, 6.2), hormigon, { x: XL - 2.5, y: LOSA - 0.1, padre: g });
      kit.malla(kit.mergeGeometries(ferr), fierro, { padre: g });
      // baranda de seguridad en el borde de la losa, abierta frente a la roldana
      const bar = [];
      for (const [z0, z1] of [[-3.05, -0.75], [0.75, 3.05]]) {
        for (const z of [z0, (z0 + z1) / 2, z1]) bar.push(new THREE.BoxGeometry(0.05, 1.0, 0.05).translate(XL + 0.05, LOSA + 0.5, z));
        for (const y of [0.5, 1.0]) bar.push(new THREE.BoxGeometry(0.04, 0.05, z1 - z0).translate(XL + 0.05, LOSA + y, (z0 + z1) / 2));
      }
      kit.malla(kit.mergeGeometries(bar), amarillo, { padre: g });
      kit.caja(0.04, 0.15, 6.1, madera, { x: XL + 0.03, y: LOSA + 0.075, padre: g });                            // rodapié
    }

    // ------------------------------------------------------------ pescante de acero con la roldana
    {
      const XP = XL - 0.75;
      kit.caja(0.16, 3.55, 0.16, acero, { x: XP, y: LOSA + 1.775, padre: g });
      kit.caja(XP > 0 ? 1 : -XP + 0.3, 0.14, 0.12, acero, { x: (XP + 0.3) / 2, y: YR + 0.42, padre: g });
      g.add(kit.barra([XP + 0.05, LOSA + 2.2, 0], [XP + 0.85, YR + 0.36, 0], 0.035, acero));
      kit.caja(0.7, 0.04, 0.7, acero, { x: XP, y: LOSA + 0.02, padre: g });
      // sacos de contrapeso sobre la placa base
      const saco = new THREE.MeshStandardMaterial({ color: 0xd8d0bd, roughness: 0.95 });
      for (const [dx, dz, y] of [[-0.18, -0.2, 0.1], [-0.18, 0.2, 0.1], [0.18, 0, 0.1], [0, 0, 0.27]]) {
        const m = kit.malla(new THREE.SphereGeometry(0.22, 10, 7), saco, { x: XP + dx, y: LOSA + y, z: dz, padre: g }); m.scale.set(1.2, 0.45, 0.8);
      }
    }
    const roldana = new THREE.Group(); roldana.position.set(0, YR, 0); g.add(roldana);
    const rueda = new THREE.Group(); roldana.add(rueda);
    {
      // rueda con garganta, horquilla y gancho colgado del brazo
      const perfil = [V(0.02, -0.03), V(PR + 0.035, -0.03), V(PR + 0.035, -0.012), V(PR - 0.012, 0), V(PR + 0.035, 0.012), V(PR + 0.035, 0.03), V(0.02, 0.03)];
      kit.malla(new THREE.LatheGeometry(perfil.map((p) => new THREE.Vector2(p.x, p.y)), 28), galv, { rx: PI / 2, padre: rueda });
      for (let i = 0; i < 3; i++) kit.caja(0.025, PR * 1.6, 0.02, galv, { rz: (i * PI) / 3, padre: rueda });
      for (const sg of [-1, 1]) kit.caja(0.05, 0.42, 0.012, acero, { y: 0.14, z: sg * 0.05, padre: roldana });
      kit.cilindro(0.02, 0.02, 0.14, galv, { rx: PI / 2, padre: roldana });
      kit.malla(new THREE.TorusGeometry(0.05, 0.012, 6, 14), galv, { y: 0.39, ry: PI / 2, padre: roldana });
    }

    // ------------------------------------------------------------ balde de mortero con gancho
    const balde = new THREE.Group(); g.add(balde);
    {
      const perfil = [V(0, 0.005), V(0.15, 0.005), V(0.16, 0.012), V(0.19, 0.3), V(0.2, 0.31), V(0.185, 0.31), V(0.175, 0.3), V(0.14, 0.02), V(0, 0.02)];
      kit.malla(new THREE.LatheGeometry(perfil.map((p) => new THREE.Vector2(p.x, p.y)), 24), goma, { padre: balde });
      kit.malla(new THREE.CircleGeometry(0.178, 20), mortero, { rx: -PI / 2, y: 0.26, padre: balde });
      kit.malla(new THREE.TorusGeometry(0.19, 0.007, 5, 20, PI), galv, { y: 0.3, padre: balde });
      kit.malla(new THREE.TorusGeometry(0.03, 0.007, 5, 12), galv, { y: 0.5, padre: balde });
    }

    // ------------------------------------------------------------ cuerdas: hacia el balde, hacia las manos y la cola suelta
    const tramo = () => { const b = kit.barra([0, 0, 0], [0, 1, 0], 0.011, cuerdaMat, 6); g.add(b); return b; };
    const cuerdaBalde = tramo(), cuerdaMano = tramo(), cola1 = tramo(), cola2 = tramo();
    const rollo = kit.malla(new THREE.TorusGeometry(0.16, 0.022, 6, 18), cuerdaMat, { rx: -PI / 2, y: 0.03, padre: g });

    // ------------------------------------------------------------ betonera, carretilla y arena junto al inicio del recorrido
    {
      const naranjo = new THREE.MeshStandardMaterial({ color: 0xe0662a, roughness: 0.55, metalness: 0.2 });
      const tambor = kit.malla(new THREE.CylinderGeometry(0.28, 0.42, 0.75, 18, 1, true), naranjo, { x: -2.4, y: 0.95, z: -1.6, rz: 0.9, padre: g });
      tambor.material.side = THREE.DoubleSide;
      kit.caja(0.08, 0.8, 0.08, acero, { x: -2.15, y: 0.4, z: -1.6, padre: g });
      kit.caja(0.9, 0.06, 0.5, acero, { x: -2.3, y: 0.2, z: -1.6, padre: g });
      for (const sg of [-1, 1]) kit.cilindro(0.2, 0.2, 0.08, goma, { x: -2.7, y: 0.2, z: -1.6 + sg * 0.3, rx: PI / 2, padre: g });
      const arena = kit.malla(new THREE.ConeGeometry(1.0, 0.7, 20), kit.mat('sand', { repeat: [1, 1], color: 0xc9b38a }), { x: -1.7, y: 0.35, z: -3.3, padre: g });
      arena.scale.set(1, 1, 0.8);
    }

    // ------------------------------------------------------------ cotas, triángulo y rótulos
    const ZC = 0.5;
    const cotaX = kit.barra([0, 0, 0], [0, 1, 0], 0.02, basic(0xffb347)), cotaY = kit.barra([0, 0, 0], [0, 1, 0], 0.02, basic(0x5cc8ff));
    for (const b of [cotaX, cotaY]) { b.castShadow = false; g.add(b); }
    const seis = kit.barra([0, 1, ZC], [0, M.P, ZC], 0.014, basic(0xdfe6ec)); seis.castShadow = false; g.add(seis);
    const triPos = new Float32Array(9), triGeo = new THREE.BufferGeometry(); triGeo.setAttribute('position', new THREE.BufferAttribute(triPos, 3));
    const tri = new THREE.Mesh(triGeo, new THREE.MeshBasicMaterial({ color: 0x6fe3a2, transparent: true, opacity: 0.14, depthWrite: false, side: THREE.DoubleSide, toneMapped: false }));
    tri.frustumCulled = false; tri.renderOrder = 4; g.add(tri);
    const et = (t, c, fg = '#08202c', h = 0.3) => { const l = kit.etiqueta(t, h, { bg: c, color: fg }); g.add(l); return l; };
    const lx = et('x', '#ffb347', '#1a1206'), ly = et('y', '#5cc8ff'), ll = et('ℓ', '#6fe3a2', '#0b201b'), lv = et('', 'rgba(12,20,32,0.88)', '#ffffff', 0.26);
    const l6 = et('6 m', 'rgba(223,230,236,0.94)', '#16202a', 0.26); l6.position.set(0.4, 5.6, ZC);
    const l7 = et('roldana a 7 m', 'rgba(12,20,32,0.86)', '#ffffff', 0.24); l7.position.set(-1.0, YR + 0.75, 0.3);

    // ------------------------------------------------------------ personas
    const ATRAS = { duracion: 1.6, bucle: true, fn: (t) => ({ ...kit.CLIPS.caminar.fn(1.1 - ((t / 1.6) * 1.1) % 1.1), columna: [-0.1, 0, 0], pecho: [-0.06, 0, 0], cuello: [0.12, 0, 0], cabeza: [0.08, 0, 0], dedosD: 0.9, dedosI: 0.9 }) };
    const TIRAR = { ...kit.POSES.reposo(), columna: [-0.08, 0, 0], musloD: [0.25, 0, -0.05], piernaD: [0.15, 0, 0], musloI: [-0.2, 0, 0.05], piernaI: [0.05, 0, 0], dedosD: 0.9, dedosI: 0.9 };
    const obrero = kit.persona({ preset: 'obrero', semilla: 52, guantes: '#8a6a3e', colorSuperior: '#5a3b2e', barba: 'sombra', padre: g, ry: -PI / 2 });
    obrero.posar(TIRAR).transicion(0.01);
    const manoD = V(), manoI = V();
    obrero.alcanzar('D', manoD); obrero.alcanzar('I', manoI);
    const receptor = kit.persona({ preset: 'obrera', semilla: 18, padre: g, x: XL - 0.5, y: LOSA, z: 0.5, ry: PI / 2 + 0.45 });
    receptor.posar('reposo').transicion(0.01);
    const vRec = V();
    const ojoBalde = new THREE.Object3D(); balde.add(ojoBalde); ojoBalde.position.y = 0.3;

    function construir(rotulos = true) {
      const t = reloj.t, x = M.x(t), l = M.l(t), y = M.y(t), th = M.angulo(t);
      // balde y su cuerda
      balde.position.set(XB, y, 0);
      kit.moverBarra(cuerdaBalde, [XB, YR, 0], [XB, y + 0.5, 0]);
      // cuerda hacia las manos: sale tangente por la derecha de la roldana
      const H = V(x, 1, 0), d = V(x, 1 - YR, 0), n = Math.hypot(d.x, d.y);
      const T = V(PR * (-d.y / n), YR + PR * (d.x / n), 0);
      kit.moverBarra(cuerdaMano, T.toArray(), H.toArray());
      // la rueda gira lo que avanza la cuerda
      rueda.rotation.z = -(l - M.D) / PR;
      // manos sobre la cuerda y cola suelta detrás del obrero
      const u = V(-x, M.P - 1, 0).normalize();
      manoI.copy(H).applyMatrix4(g.matrixWorld); manoD.copy(H).addScaledVector(u, 0.28).applyMatrix4(g.matrixWorld);
      obrero.grupo.position.set(x + 0.42, 0, 0.0);
      const c1 = V(x + 0.3, 0.55, 0.22), c2 = V(x + 0.85, 0.04, 0.3);
      kit.moverBarra(cola1, H.toArray(), c1.toArray()); kit.moverBarra(cola2, c1.toArray(), c2.toArray());
      rollo.position.set(x + 1.0, 0.03, 0.32);
      // cotas y triángulo ℓ² = x² + 6²
      kit.moverBarra(cotaX, [0, 1, ZC], [Math.max(0.001, x), 1, ZC]); cotaX.visible = x > 0.02;
      kit.moverBarra(cotaY, [XB + 0.42, 0.02, ZC], [XB + 0.42, Math.max(0.03, y), ZC]); cotaY.visible = y > 0.02;
      triPos.set([0, 1, ZC - 0.02, x, 1, ZC - 0.02, 0, M.P, ZC - 0.02]); triGeo.attributes.position.needsUpdate = true;
      if (rotulos) {
        kit.cambiarEtiqueta(lx, `x = ${kit.num(x, 2)} m`); lx.position.set(Math.max(0.9, x / 2), 0.62, ZC + 0.1);
        kit.cambiarEtiqueta(ly, `y = ${kit.num(y, 2)} m`); ly.position.set(XB + 1.0, Math.max(0.3, y / 2), ZC);
        kit.cambiarEtiqueta(ll, `ℓ = ${kit.num(l, 2)} m`); ll.position.set(x * 0.5 + 0.55 * Math.cos(th), (1 + M.P) / 2 + 0.45 * Math.sin(th) + 0.1, ZC);
        kit.cambiarEtiqueta(lv, s.revelar ? `sube a ${kit.num(M.dydt(t), 2)} m/s` : 'dy/dt = ?');
        lv.position.set(XB - 0.95, y + 0.4, 0.3);
      }
    }

    // ------------------------------------------------------------ gráfico y panel
    const graf = kit.grafico({
      f: (t) => M.y(t), x0: 0, x1: M.fin, y0: 0, y1: 4.5, width: 1.3, height: 0.8,
      xTicks: [0, 4, 8, 12, 16], yTicks: [0, 1, 2, 3, 4], tickFmt: (v) => String(v), yTickFmt: (v) => String(v),
      xLabel: 'tiempo t (s)', yLabel: 'altura del balde y (m)', curveColor: 0x5cc8ff,
    });
    graf.group.position.set(0.6, 1.05, 5.0); graf.group.rotation.y = -0.42;
    g.add(graf.group);
    const proxy = kit.malla(new THREE.PlaneGeometry(graf.width + 0.1, graf.height + 0.1), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false }), { x: graf.width / 2, y: graf.height / 2, z: 0.01, sombra: false, padre: graf.group });
    kit.arrastre(proxy, graf.group, { normal: [0, 0, 1], cursor: 'ew-resize', habilitado: est.habilitado, alMover: (p) => reloj.fijar(graf.xFromLocal(p.x)) });

    function revelar() {
      graf.removePoint('inst');
      if (s.revelar) graf.addPoint('inst', M.instante, M.y(M.instante), { color: 0x6fe3a2, labelX: 'x = 4,5 m', labelY: 'y = 1,5' });
      s.ultimo = -1;
    }
    const tasa = (v, u) => `${kit.num(v, 3)} ${u}`;
    const panel = kit.panelEstandar({
      etiqueta: this.etiqueta, titulo: this.titulo,
      enunciado: 'Roldana a 7 m. El obrero sostiene la cuerda a 1 m del suelo y se aleja a 0,5 m/s. Interesa el instante en que está a 4,5 m de la vertical de la roldana.',
      ecuaciones: ['ℓ² = x² + 6²,   y = ℓ − 6', 'dy/dt = dℓ/dt = (x/ℓ)·dx/dt,   tan θ = x/6'],
      lecturas: [
        { etiqueta: 'distancia x', valor: () => `${kit.num(M.x(reloj.t), 2)} m`, color: '#ffb347' },
        { etiqueta: 'cuerda ℓ', valor: () => `${kit.num(M.l(reloj.t), 2)} m`, color: '#6fe3a2' },
        { etiqueta: 'altura y', valor: () => `${kit.num(M.y(reloj.t), 2)} m`, color: '#5cc8ff' },
        { etiqueta: 'dx/dt', valor: () => tasa(M.v, 'm/s'), color: '#ffb347', escala: 0.72 },
        { etiqueta: 'dy/dt', valor: () => (s.revelar ? tasa(M.dydt(reloj.t), 'm/s') : OCULTO), color: '#5cc8ff', escala: 0.72 },
        { etiqueta: 'dθ/dt', valor: () => (s.revelar ? tasa(M.dthdt(reloj.t), 'rad/s') : OCULTO), color: '#ffd34d', escala: 0.66 },
      ],
      deslizadores: [
        { etiqueta: 'Tiempo t', min: 0, max: M.fin, paso: 0.05, get: () => reloj.t, set: (v) => reloj.fijar(v), formato: (v) => `${kit.num(v, 2)} s` },
        { etiqueta: 'Velocidad de la animación', min: 0.25, max: 3, paso: 0.25, color: '#ffb347', get: () => reloj.velocidad, set: (v) => { reloj.velocidad = v; }, formato: (v) => `${kit.num(v, 2)}×` },
      ],
      botones: [
        { etiqueta: () => (reloj.corriendo ? '❚❚ Pausar' : '▶ Reproducir'), accion: () => reloj.alternar() },
        { etiqueta: 'Ir a x = 4,5 m', accion: () => reloj.alInstante() },
        { etiqueta: 'Revelar respuesta', tipo: 'interruptor', get: () => s.revelar, set: (v) => { s.revelar = v; revelar(); } },
      ],
      pie: () => (s.revelar
        ? 'Con x = 4,5 m: ℓ = √(4,5² + 36) = 7,5 m, el balde está a y = 1,5 m y sube a dy/dt = (4,5/7,5)·0,5 = 0,3 m/s. La cuerda gira a dθ/dt = 6/(36 + 4,5²)·0,5 ≈ 0,053 rad/s. En x = 8 m el balde llega a la losa (y = 4 m).'
        : 'El obrero camina siempre a 0,5 m/s, pero el balde parte casi quieto y se acerca de a poco a esa rapidez. La pendiente de la curva y(t) es dy/dt.'),
      pieColor: () => (s.revelar ? kit.THEME.good : kit.THEME.dim),
    });
    panel.mesh.position.set(-1.35, 1.38, 5.2); panel.mesh.rotation.y = 0.5;
    g.add(panel.mesh);
    panel.register(kit.input, est.habilitado);
    if (rev) reloj.fijar(rev.t);

    g.updateWorldMatrix(true, true);
    construir();
    const vel = () => ({ tipo: 'boton', etiqueta: () => (reloj.corriendo ? '❚❚ Pausar' : '▶ Reproducir'), accion: () => reloj.alternar() });
    return {
      paneles: [panel],
      radioSombra: 12,
      alturaCartel: 9.2,
      laminaVR: { angulo: 50 },
      vista: { escritorio: { camara: [4.6, 3.1, 12.8], objetivo: [3.0, 3.3, 0] }, vr: { pos: [3.6, 0, 9.4], yaw: 0 } },
      dom: [
        vel(),
        { tipo: 'rango', etiqueta: 't', min: 0, max: M.fin, paso: 0.05, get: () => reloj.t, set: (v) => reloj.fijar(v), formato: (v) => `${kit.num(v, 2)} s` },
        { tipo: 'boton', etiqueta: 'Ir a x = 4,5 m', accion: () => reloj.alInstante() },
        { tipo: 'interruptor', etiqueta: 'Revelar respuesta', get: () => s.revelar, set: (v) => { s.revelar = v; revelar(); } },
      ],
      actualizar(dt, activa) {
        if (activa && !rev) reloj.tick(dt);
        s.tRotulos += dt;
        if (s.ultimo !== reloj.cambio) {
          s.ultimo = reloj.cambio;
          const rotulos = !reloj.corriendo || s.tRotulos > 0.08;
          if (rotulos) s.tRotulos = 0;
          g.updateWorldMatrix(true, false);
          construir(rotulos);
          graf.setMarker(reloj.t);
          graf.setTangent(reloj.t, M.dydt(reloj.t), { color: 0xffd08a, len: 0.4 });
          panel.invalidate();
        }
        // el obrero camina hacia atrás mientras corre el reloj; quieto, se planta tirando de la cuerda
        const mueve = reloj.corriendo && reloj.t < M.fin;
        if (mueve) obrero.fijarClip(ATRAS, ((M.x(reloj.t) / 0.85) % 1) * ATRAS.duracion);
        else if (s.mueve) { obrero.detener(); obrero.posar(TIRAR).transicion(0.4); }
        s.mueve = mueve;
        obrero.mirar(balde.position.y > 0.6 ? ojoBalde : roldana);
        obrero.actualizar(dt);
        // la obrera de la losa estira el brazo cuando el balde se acerca
        const cerca = Math.min(1, Math.max(0, (M.y(reloj.t) - 3.0) / 0.9));
        balde.getWorldPosition(vRec); vRec.y += 0.42;
        receptor.alcanzar('D', cerca > 0.01 ? vRec : null, null, cerca);
        receptor.mirar(ojoBalde);
        receptor.actualizar(dt);
      },
    };
  },
};
