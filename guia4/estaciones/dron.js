// Problema complementario 4 (vinculado con los Ejemplos 6 y 7 y el Ejercicio 2.2). Dron seguido por una estación total.
// Escena: levantamiento topográfico de un terreno. Un dron con un prisma despega en vertical a 2 m/s desde una plataforma
// a 20 m de una estación total robótica, cuyo anteojo (a 1,5 m del suelo) lo sigue. Con y = altura del prisma sobre el
// anteojo: s² = 20² + y² y tan θ = y/20. La estación está en el origen y el dron sube por x = 20. Se mira de perfil desde +z.
import { DRON as M } from '../../src/math/guia4.js';

const PI = Math.PI;
const OCULTO = '? (revela)';
const H0 = M.h0;

export default {
  id: 'dron',
  tipo: 'razon',
  etiqueta: 'Problema complementario 4 · Razón de cambio',
  titulo: 'Dron y estación total',
  resumen: 'Vinculado con los Ejemplos 6 y 7 y con el Ejercicio 2.2: una distancia y un ángulo que cambian a la vez. Un dron de topografía sube en vertical a 2 m/s desde una plataforma que está a 20 m de una estación total. El anteojo de la estación, a 1,5 m del suelo, lo sigue. ¿Con qué rapidez crece la distancia entre ambos, y con qué rapidez gira el anteojo, cuando el dron está a 16,5 m del suelo?',

  crear(kit, est) {
    const { THREE } = kit;
    const g = est.grupo;
    const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
    const s = { revelar: false, ultimo: -1, tRotulos: 0 };
    const reloj = kit.reloj({ t0: 0, t1: M.fin, instante: M.instante, velocidad: 1 });
    const rev = (() => { const r = new URLSearchParams(location.search).get('rev'); return r && /t:([\d.]+)/.test(r) ? { t: Number(RegExp.$1) } : null; })();

    // ------------------------------------------------------------ materiales
    const tierra = kit.mat('gravel', { repeat: [20, 10], color: 0xc2b8a4, normalScale: 0.5 });
    tierra.polygonOffset = true; tierra.polygonOffsetFactor = -3; tierra.polygonOffsetUnits = -3;
    const amarillo = new THREE.MeshStandardMaterial({ color: 0xf0c419, roughness: 0.5 });
    const aluTri = kit.mat('metal', { repeat: [1, 2], color: 0xd6dadc, metalness: 0.5, roughness: 0.4 });
    const carcasa = new THREE.MeshStandardMaterial({ color: 0xe9e6dc, roughness: 0.45 });
    const oscuro = new THREE.MeshStandardMaterial({ color: 0x24282c, roughness: 0.55, metalness: 0.2 });
    const vidrio = new THREE.MeshStandardMaterial({ color: 0x1b3550, roughness: 0.05, metalness: 0.6 });
    const naranjo = new THREE.MeshStandardMaterial({ color: 0xe8602c, roughness: 0.6 });
    const prismaMat = new THREE.MeshStandardMaterial({ color: 0xd9dee2, roughness: 0.1, metalness: 0.9 });
    const basic = (c, o = {}) => new THREE.MeshBasicMaterial({ color: c, toneMapped: false, ...o });

    // ------------------------------------------------------------ terreno a levantar, estacas y plataforma de despegue
    kit.parcheSuelo(33, 17, tierra, { x: 10, z: -2, semilla: 7, padre: g });
    {
      const est_ = [], cinta = [];
      for (const [x, z] of [[4, -4.5], [9, -4.5], [14, -4.5], [24, -4.5], [24, 1.5], [4, 2.2]]) {
        est_.push(new THREE.BoxGeometry(0.05, 0.7, 0.05).translate(x, 0.35, z));
        cinta.push(new THREE.BoxGeometry(0.06, 0.06, 0.06).translate(x, 0.62, z), new THREE.BoxGeometry(0.02, 0.22, 0.05).translate(x + 0.03, 0.5, z));
      }
      kit.malla(kit.mergeGeometries(est_), kit.mat('wood', { color: 0xc49a62 }), { padre: g });
      kit.malla(kit.mergeGeometries(cinta), new THREE.MeshStandardMaterial({ color: 0xff3d8b, roughness: 0.6 }), { padre: g });
      // plataforma plegable de aterrizaje con la H
      const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d');
      x.fillStyle = '#e8602c'; x.beginPath(); x.arc(128, 128, 126, 0, 2 * PI); x.fill();
      x.strokeStyle = '#ffffff'; x.lineWidth = 10; x.beginPath(); x.arc(128, 128, 104, 0, 2 * PI); x.stroke();
      x.fillStyle = '#ffffff'; x.font = kit.font(150, 900); x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('H', 128, 136);
      const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
      kit.malla(new THREE.CircleGeometry(0.75, 32), new THREE.MeshStandardMaterial({ map: t, roughness: 0.8, transparent: true }), { rx: -PI / 2, x: M.d, y: 0.02, padre: g, sombra: false });
      // maleta de la estación total
      kit.caja(0.55, 0.3, 0.35, amarillo, { x: -0.9, y: 0.15, z: -0.9, ry: 0.4, padre: g });
    }

    // ------------------------------------------------------------ estación total robótica sobre su trípode
    const anteojo = new THREE.Group();
    {
      const est3 = new THREE.Group(); g.add(est3);
      const cabeza = V(0, 1.18, 0);
      for (let i = 0; i < 3; i++) {
        const a = (i * 2 * PI) / 3 + 0.5, pie = V(Math.cos(a) * 0.62, 0, Math.sin(a) * 0.62);
        est3.add(kit.barra(cabeza.toArray(), pie.toArray(), 0.022, amarillo));
        est3.add(kit.barra(V().lerpVectors(cabeza, pie, 0.45).toArray(), pie.clone().setY(0.02).toArray(), 0.014, aluTri));
      }
      kit.cilindro(0.09, 0.09, 0.04, amarillo, { y: 1.2, padre: est3 });
      kit.caja(0.16, 0.06, 0.16, oscuro, { y: 1.25, padre: est3 });                                        // base nivelante
      kit.cilindro(0.08, 0.08, 0.05, carcasa, { y: 1.305, padre: est3 });
      for (const sg of [-1, 1]) kit.caja(0.13, 0.24, 0.04, carcasa, { y: 1.43, z: sg * 0.085, padre: est3 });   // montantes
      kit.caja(0.08, 0.1, 0.012, vidrio, { x: -0.07, y: 1.37, z: 0.108, padre: est3 });                    // pantalla
      anteojo.position.set(0, H0, 0); est3.add(anteojo);
      kit.cilindro(0.048, 0.042, 0.26, carcasa, { rz: PI / 2, padre: anteojo });
      kit.cilindro(0.045, 0.045, 0.01, vidrio, { x: 0.131, rz: PI / 2, padre: anteojo });
      kit.cilindro(0.018, 0.018, 0.05, oscuro, { x: -0.15, rz: PI / 2, padre: anteojo });
      kit.cilindro(0.03, 0.03, 0.12, oscuro, { y: 0.065, rz: PI / 2, padre: anteojo });                     // mira de puntería
    }

    // ------------------------------------------------------------ dron con prisma de 360°
    const dron = new THREE.Group(); g.add(dron);
    const helices = [];
    {
      kit.caja(0.34, 0.1, 0.22, oscuro, { y: 0.32, padre: dron });
      kit.caja(0.24, 0.05, 0.16, naranjo, { y: 0.39, padre: dron });
      for (let i = 0; i < 4; i++) {
        const a = PI / 4 + (i * PI) / 2, px = Math.cos(a) * 0.42, pz = Math.sin(a) * 0.42;
        dron.add(kit.barra([0, 0.33, 0], [px, 0.36, pz], 0.018, oscuro));
        kit.cilindro(0.035, 0.035, 0.06, oscuro, { x: px, y: 0.38, z: pz, padre: dron });
        const h = kit.caja(0.4, 0.005, 0.035, new THREE.MeshStandardMaterial({ color: 0x3a3f44, roughness: 0.4 }), { x: px, y: 0.415, z: pz, padre: dron, sombra: false });
        helices.push(h);
        kit.malla(new THREE.SphereGeometry(0.018, 8, 6), basic(i < 2 ? 0x3cff6a : 0xff3030), { x: px, y: 0.35, z: pz, padre: dron, sombra: false });
      }
      for (const sg of [-1, 1]) {
        dron.add(kit.barra([0.08, 0.28, sg * 0.1], [0.12, 0.02, sg * 0.2], 0.01, oscuro));
        dron.add(kit.barra([-0.08, 0.28, sg * 0.1], [-0.12, 0.02, sg * 0.2], 0.01, oscuro));
        dron.add(kit.barra([-0.18, 0.02, sg * 0.2], [0.18, 0.02, sg * 0.2], 0.012, oscuro));
      }
      // prisma bajo el dron: es el punto que mide la estación (a la altura z del modelo)
      dron.add(kit.barra([0, 0.28, 0], [0, 0.12, 0], 0.008, oscuro));
      kit.malla(new THREE.OctahedronGeometry(0.06, 0), prismaMat, { y: 0.1, padre: dron });
    }

    // ------------------------------------------------------------ personas
    const topografa = kit.persona({ avatar: 'Female_Adult_13', preset: 'ingeniera', semilla: 61, padre: g, x: -0.75, z: 0.85, ry: PI / 2 - 0.5, piel: kit.PIELES[3], colorPelo: kit.PELOS.castanoOscuro });
    topografa.posar('tableta').transicion(0.01);
    kit.tableta(topografa, { padre: g });
    const piloto = kit.persona({ avatar: 'Construction_Male_08', preset: 'operador', semilla: 27, padre: g, x: M.d - 2.6, z: 3.0, ry: -2.3 });
    piloto.posar('tableta').transicion(0.01);
    kit.tableta(piloto, { padre: g });
    const tableta = new THREE.Object3D(); tableta.position.set(-0.4, 1.0, 1.15); g.add(tableta);
    const prisma = new THREE.Object3D(); prisma.position.y = 0.1; dron.add(prisma);

    // ------------------------------------------------------------ visual, cotas, triángulo y ángulo
    const ZC = 0.6;
    const visual = kit.barra([0, 0, 0], [0, 1, 0], 0.02, basic(0xff4d4d)); visual.castShadow = false; g.add(visual);
    const cotaY = kit.barra([0, 0, 0], [0, 1, 0], 0.045, basic(0x5cc8ff)); cotaY.castShadow = false; g.add(cotaY);
    const base20 = kit.barra([0, H0, ZC], [M.d, H0, ZC], 0.03, basic(0xdfe6ec)); base20.castShadow = false; g.add(base20);
    const triPos = new Float32Array(9), triGeo = new THREE.BufferGeometry(); triGeo.setAttribute('position', new THREE.BufferAttribute(triPos, 3));
    const tri = new THREE.Mesh(triGeo, new THREE.MeshBasicMaterial({ color: 0x6fe3a2, transparent: true, opacity: 0.12, depthWrite: false, side: THREE.DoubleSide, toneMapped: false }));
    tri.frustumCulled = false; tri.renderOrder = 4; g.add(tri);
    const NA = 24, arcoPos = new Float32Array((NA + 1) * 6), arcoGeo = new THREE.BufferGeometry();
    arcoGeo.setAttribute('position', new THREE.BufferAttribute(arcoPos, 3));
    { const ia = []; for (let i = 0; i < NA; i++) { const a = 2 * i; ia.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } arcoGeo.setIndex(ia); }
    const arco = new THREE.Mesh(arcoGeo, basic(0xffd34d, { side: THREE.DoubleSide })); arco.frustumCulled = false; g.add(arco);
    const et = (t, c, fg = '#08202c', h = 0.6) => { const l = kit.etiqueta(t, h, { bg: c, color: fg }); g.add(l); return l; };
    const ly = et('y', '#5cc8ff'), ls = et('s', '#6fe3a2', '#0b201b'), lt = et('θ', '#ffd34d', '#1a1206', 0.5), lz = et('', 'rgba(12,20,32,0.88)', '#ffffff', 0.5);
    const l20 = et('20 m', 'rgba(223,230,236,0.94)', '#16202a', 0.5); l20.position.set(M.d / 2, H0 - 0.55, ZC);
    const l15 = et('anteojo a 1,5 m', 'rgba(12,20,32,0.86)', '#ffffff', 0.32); l15.position.set(-0.9, 2.35, ZC);

    function construir(rotulos = true) {
      const t = reloj.t, z = M.z(t), y = M.y(t), sd = M.s(t), th = M.angulo(t);
      dron.position.set(M.d, z - 0.1, 0);
      anteojo.rotation.z = th;
      const P = V(M.d, z, 0);
      kit.moverBarra(visual, [0.12 * Math.cos(th), H0 + 0.12 * Math.sin(th), 0], P.toArray());
      kit.moverBarra(cotaY, [M.d + 0.05, H0, ZC], [M.d + 0.05, Math.abs(y) < 0.02 ? H0 + 0.02 : z, ZC]);
      triPos.set([0, H0, ZC - 0.02, M.d, H0, ZC - 0.02, M.d, z, ZC - 0.02]); triGeo.attributes.position.needsUpdate = true;
      const r0 = 3.2, r1 = 3.4;
      for (let i = 0; i <= NA; i++) {
        const a = (th * i) / NA, c = Math.cos(a), sn = Math.sin(a);
        arcoPos.set([r0 * c, H0 + r0 * sn, ZC, r1 * c, H0 + r1 * sn, ZC], i * 6);
      }
      arcoGeo.attributes.position.needsUpdate = true;
      if (rotulos) {
        kit.cambiarEtiqueta(ly, `y = ${kit.num(y, 2)} m`); ly.position.set(M.d + 1.6, H0 + y / 2, ZC);
        kit.cambiarEtiqueta(ls, `s = ${kit.num(sd, 2)} m`); ls.position.set(M.d * 0.5 - 1.1 * Math.sin(th), H0 + y * 0.5 + 1.1 * Math.cos(th), ZC);
        kit.cambiarEtiqueta(lt, `θ = ${kit.num((th * 180) / PI, 1)}°`); lt.position.set(4.6 * Math.cos(th / 2), H0 + 4.6 * Math.sin(th / 2) + 0.15, ZC);
        kit.cambiarEtiqueta(lz, s.revelar ? `z = ${kit.num(z, 1)} m · ds/dt = ${kit.num(M.dsdt(t), 2)} m/s` : `dron a z = ${kit.num(z, 1)} m`);
        lz.position.set(M.d - 0.4, z + 1.2, 0.3);
      }
    }

    // ------------------------------------------------------------ gráfico y panel
    const graf = kit.grafico({
      f: (t) => M.s(t), x0: 0, x1: M.fin, y0: 18, y1: 36, width: 1.3, height: 0.8,
      xTicks: [0, 3, 6, 9, 12, 15], yTicks: [18, 22, 26, 30, 34], tickFmt: (v) => String(v), yTickFmt: (v) => String(v),
      xLabel: 'tiempo t (s)', yLabel: 'distancia s (m)', curveColor: 0x6fe3a2,
    });
    graf.group.position.set(0.6, 1.05, 5.0); graf.group.rotation.y = -0.42;
    g.add(graf.group);
    const proxy = kit.malla(new THREE.PlaneGeometry(graf.width + 0.1, graf.height + 0.1), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false }), { x: graf.width / 2, y: graf.height / 2, z: 0.01, sombra: false, padre: graf.group });
    kit.arrastre(proxy, graf.group, { normal: [0, 0, 1], cursor: 'ew-resize', habilitado: est.habilitado, alMover: (p) => reloj.fijar(graf.xFromLocal(p.x)) });

    function revelar() {
      graf.removePoint('inst');
      if (s.revelar) graf.addPoint('inst', M.instante, M.s(M.instante), { color: 0x6fe3a2, labelX: 'z = 16,5 m', labelY: 's = 25' });
      s.ultimo = -1;
    }
    const tasa = (v, u) => `${kit.num(v, 3)} ${u}`;
    const panel = kit.panelEstandar({
      etiqueta: this.etiqueta, titulo: this.titulo,
      enunciado: 'El dron sube a 2 m/s por la vertical de una plataforma a 20 m de la estación total, cuyo anteojo está a 1,5 m del suelo. Interesa el instante en que el dron está a 16,5 m del suelo.',
      ecuaciones: ['s² = 20² + y²,   y = z − 1,5   ⇒   ds/dt = (y/s)·dy/dt', 'tan θ = y/20   ⇒   dθ/dt = 20/(400 + y²)·dy/dt'],
      lecturas: [
        { etiqueta: 'altura z', valor: () => `${kit.num(M.z(reloj.t), 2)} m`, color: '#dfe6ec' },
        { etiqueta: 'sobre el anteojo y', valor: () => `${kit.num(M.y(reloj.t), 2)} m`, color: '#5cc8ff', escala: 0.8 },
        { etiqueta: 'distancia s', valor: () => `${kit.num(M.s(reloj.t), 2)} m`, color: '#6fe3a2' },
        { etiqueta: 'dy/dt', valor: () => tasa(M.v, 'm/s'), color: '#5cc8ff', escala: 0.72 },
        { etiqueta: 'ds/dt', valor: () => (s.revelar ? tasa(M.dsdt(reloj.t), 'm/s') : OCULTO), color: '#6fe3a2', escala: 0.72 },
        { etiqueta: 'dθ/dt', valor: () => (s.revelar ? tasa(M.dthdt(reloj.t), 'rad/s') : OCULTO), color: '#ffd34d', escala: 0.66 },
      ],
      deslizadores: [
        { etiqueta: 'Tiempo t', min: 0, max: M.fin, paso: 0.05, get: () => reloj.t, set: (v) => reloj.fijar(v), formato: (v) => `${kit.num(v, 2)} s` },
        { etiqueta: 'Velocidad de la animación', min: 0.25, max: 3, paso: 0.25, color: '#ffb347', get: () => reloj.velocidad, set: (v) => { reloj.velocidad = v; }, formato: (v) => `${kit.num(v, 2)}×` },
      ],
      botones: [
        { etiqueta: () => (reloj.corriendo ? '❚❚ Pausar' : '▶ Reproducir'), accion: () => reloj.alternar() },
        { etiqueta: 'Ir a z = 16,5 m', accion: () => reloj.alInstante() },
        { etiqueta: 'Revelar respuesta', tipo: 'interruptor', get: () => s.revelar, set: (v) => { s.revelar = v; revelar(); } },
      ],
      pie: () => (s.revelar
        ? 'Con z = 16,5 m: y = 15 m y s = √(20² + 15²) = 25 m. Entonces ds/dt = (15/25)·2 = 1,2 m/s y dθ/dt = 20/(400 + 225)·2 = 0,064 rad/s, unos 3,7° por segundo. A medida que sube, s crece casi a 2 m/s y el anteojo gira cada vez más lento.'
        : 'El dron sube siempre a 2 m/s, pero la distancia al anteojo crece más lento y el ángulo gira cada vez menos. La pendiente de la curva s(t) es ds/dt.'),
      pieColor: () => (s.revelar ? kit.THEME.good : kit.THEME.dim),
    });
    panel.mesh.position.set(-1.35, 1.38, 5.2); panel.mesh.rotation.y = 0.5;
    g.add(panel.mesh);
    panel.register(kit.input, est.habilitado);
    if (rev) reloj.fijar(rev.t);

    construir();
    let tt = 0;
    const vel = () => ({ tipo: 'boton', etiqueta: () => (reloj.corriendo ? '❚❚ Pausar' : '▶ Reproducir'), accion: () => reloj.alternar() });
    return {
      paneles: [panel],
      radioSombra: 16,
      alturaCartel: 4.4,
      laminaVR: { angulo: 50 },
      vista: { escritorio: { camara: [7.5, 5.5, 27], objetivo: [10.5, 8.5, 0] }, vr: { pos: [8.5, 0, 17.5], yaw: 0 } },
      dom: [
        vel(),
        { tipo: 'rango', etiqueta: 't', min: 0, max: M.fin, paso: 0.05, get: () => reloj.t, set: (v) => reloj.fijar(v), formato: (v) => `${kit.num(v, 2)} s` },
        { tipo: 'boton', etiqueta: 'Ir a z = 16,5 m', accion: () => reloj.alInstante() },
        { tipo: 'interruptor', etiqueta: 'Revelar respuesta', get: () => s.revelar, set: (v) => { s.revelar = v; revelar(); } },
      ],
      actualizar(dt, activa) {
        tt += dt;
        if (activa && !rev) reloj.tick(dt);
        s.tRotulos += dt;
        if (s.ultimo !== reloj.cambio) {
          s.ultimo = reloj.cambio;
          const rotulos = !reloj.corriendo || s.tRotulos > 0.08;
          if (rotulos) s.tRotulos = 0;
          construir(rotulos);
          graf.setMarker(reloj.t);
          graf.setTangent(reloj.t, M.dsdt(reloj.t), { color: 0xffd08a, len: 0.4 });
          panel.invalidate();
        }
        // hélices: giran en vuelo, en reposo sobre la plataforma quedan quietas
        const vuela = M.z(reloj.t) > 0.05 || reloj.corriendo;
        if (vuela) for (const h of helices) h.rotation.y += dt * 38;
        if (vuela) dron.rotation.z = 0.015 * Math.sin(tt * 2.3);
        topografa.mirar((tt % 6) < 3.5 ? prisma : tableta);
        topografa.actualizar(dt);
        piloto.mirar(prisma);
        piloto.actualizar(dt);
      },
    };
  },
};
