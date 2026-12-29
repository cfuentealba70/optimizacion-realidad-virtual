// Problema complementario 10 (vinculado con el Ejercicio 2.3 y el Ejemplo 6). El globo sonda de la estación meteorológica.
// El helio entra a 2.000 cm³/s. Como V = (4/3)πr³, dV/dt = 4πr²·dr/dt: con r = 50 cm, dr/dt = 2.000/(4π·2.500) = 1/(5π) cm/s
// ≈ 0,064 cm/s. La superficie S = 4πr² cambia a dS/dt = 8πr·dr/dt = 2·2.000/r = 80 cm²/s. El radio crece cada vez más lento.
// Escena: rincón de la estación meteorológica de la obra (caseta de instrumentos, mástil con anemómetro). La meteoróloga infla el
// globo desde un cilindro de helio; el globo, atado a la boquilla, crece sobre su soporte.
import { GLOBO as M } from '../../src/math/guia4.js';
import { ponerObjeto } from '../objetos.js';
import { materialFoto, cajaMetros } from '../texturas.js';

const PI = Math.PI;
const OCULTO = '? (revela)';
const BX = 0, BZ = 0, BY = 1.12; // boquilla de llenado sobre el soporte

export default {
  id: 'globo',
  tipo: 'razon',
  etiqueta: 'Problema complementario 10 · Razón de cambio',
  titulo: 'Globo sonda',
  resumen: 'Vinculado con el Ejercicio 2.3 (la bola de nieve) y con el Ejemplo 6: volumen, radio y superficie de una esfera que crece a la vista. En la estación meteorológica de la obra se infla un globo sonda con helio a razón de 2.000 cm³/s. ¿Con qué rapidez crece el radio cuando mide 50 cm? ¿Y con qué rapidez crece la superficie del globo en ese instante?',

  crear(kit, est) {
    const { THREE } = kit;
    const g = est.grupo;
    const s = { revelar: false, ultimo: -1 };
    const reloj = kit.reloj({ t0: M.t0, t1: M.fin, instante: M.instante, velocidad: 40 });
    const basic = (c, o = {}) => new THREE.MeshBasicMaterial({ color: c, toneMapped: false, ...o });

    // ------------------------------------------------------------ suelo: losa de hormigón y pasto corto
    const losa = kit.mat('concrete', { repeat: [3, 2], color: 0xcfc9bd, normalScale: 0.6 });
    losa.polygonOffset = true; losa.polygonOffsetFactor = -3; losa.polygonOffsetUnits = -3;
    kit.parcheSuelo(7.5, 5.5, losa, { x: 0.2, z: -0.4, semilla: 23, padre: g });

    // ------------------------------------------------------------ caseta de instrumentos (abrigo meteorológico) y mástil
    const blanco = new THREE.MeshStandardMaterial({ color: 0xeeeeea, roughness: 0.55 });
    const madera = materialFoto('raw_plank_wall', { color: 0xf2f0ea });
    {
      const c = new THREE.Group(); c.position.set(-2.6, 0, -1.4); c.rotation.y = 0.35; g.add(c);
      const p = [];
      for (const [x, z] of [[-0.32, -0.25], [0.32, -0.25], [-0.32, 0.25], [0.32, 0.25]]) p.push(new THREE.BoxGeometry(0.06, 1.15, 0.06).translate(x, 0.575, z));
      kit.malla(kit.mergeGeometries(p), blanco, { padre: c });
      kit.malla(cajaMetros(0.82, 0.62, 0.62), madera, { y: 1.46, padre: c });
      // celosías del frente
      const l = [];
      for (let i = 0; i < 9; i++) { const m = new THREE.BoxGeometry(0.76, 0.012, 0.06); m.rotateX(-0.6); m.translate(0, 1.2 + i * 0.06, 0.33); l.push(m); }
      kit.malla(kit.mergeGeometries(l), blanco, { padre: c });
      const techo = new THREE.BoxGeometry(0.98, 0.05, 0.8); techo.rotateX(0.12);
      kit.malla(techo, blanco, { y: 1.82, padre: c });
      // mástil con anemómetro y veleta
      const acero = new THREE.MeshStandardMaterial({ color: 0xb9bec3, metalness: 0.85, roughness: 0.35 });
      kit.cilindro(0.035, 0.03, 4.2, acero, { x: -3.6, y: 2.1, z: 0.6, padre: g });
      const cabezal = new THREE.Group(); cabezal.position.set(-3.6, 4.25, 0.6); g.add(cabezal);
      kit.cilindro(0.012, 0.012, 0.2, acero, { y: 0.08, padre: cabezal });
      const copas = new THREE.Group(); copas.position.y = 0.19; cabezal.add(copas);
      for (let i = 0; i < 3; i++) {
        const a = (i * 2 * PI) / 3, brazo = kit.barra([0, 0, 0], [0.16 * Math.cos(a), 0, 0.16 * Math.sin(a)], 0.006, acero); copas.add(brazo);
        kit.malla(new THREE.SphereGeometry(0.045, 12, 8, 0, PI), acero, { x: 0.16 * Math.cos(a), z: 0.16 * Math.sin(a), ry: -a, padre: copas });
      }
      s.copas = copas;
      const veleta = new THREE.Group(); veleta.position.set(-3.6, 3.75, 0.6); g.add(veleta);
      veleta.add(kit.barra([-0.3, 0, 0], [0.25, 0, 0], 0.008, acero));
      kit.malla(new THREE.BoxGeometry(0.14, 0.12, 0.006), acero, { x: -0.3, padre: veleta });
      kit.cilindro(0.02, 0.0, 0.07, acero, { x: 0.27, rz: -PI / 2, padre: veleta });
      s.veleta = veleta;
    }

    // ------------------------------------------------------------ cilindro de helio, manguera y soporte de la boquilla
    {
      const verde = new THREE.MeshStandardMaterial({ color: 0x8b8d84, metalness: 0.55, roughness: 0.42 });
      const cuello = new THREE.MeshStandardMaterial({ color: 0x5f6a6f, metalness: 0.7, roughness: 0.35 });
      const bronce = new THREE.MeshStandardMaterial({ color: 0xb08d57, metalness: 0.9, roughness: 0.3 });
      const cil = new THREE.Group(); cil.position.set(-1.3, 0, 0.35); g.add(cil);
      kit.cilindro(0.115, 0.115, 1.35, verde, { y: 0.69, padre: cil });
      kit.malla(new THREE.SphereGeometry(0.115, 24, 12, 0, 2 * PI, 0, PI / 2), cuello, { y: 1.365, padre: cil });
      kit.cilindro(0.03, 0.03, 0.12, bronce, { y: 1.5, padre: cil });
      kit.cilindro(0.045, 0.045, 0.06, bronce, { y: 1.56, rz: PI / 2, padre: cil });
      // regulador con manómetro
      kit.cilindro(0.04, 0.04, 0.025, new THREE.MeshStandardMaterial({ color: 0xf2f2ee, roughness: 0.3 }), { x: 0.07, y: 1.6, rz: PI / 2, padre: cil });
      // rótulo de helio
      const l = document.createElement('canvas'); l.width = 256; l.height = 64; const x = l.getContext('2d');
      x.fillStyle = '#7a4a1f'; x.fillRect(0, 0, 256, 64); x.fillStyle = '#ffffff'; x.font = kit.font(40, 800); x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('HELIO  He', 128, 34);
      const t = new THREE.CanvasTexture(l); t.colorSpace = THREE.SRGBColorSpace;
      kit.malla(new THREE.CylinderGeometry(0.117, 0.117, 0.12, 24, 1, true, -0.9, 1.8), new THREE.MeshStandardMaterial({ map: t, roughness: 0.5 }), { y: 1.05, padre: cil });
      // carro del cilindro y cadena
      kit.malla(new THREE.TorusGeometry(0.125, 0.008, 6, 24), cuello, { y: 1.0, rx: PI / 2, padre: cil });
      // soporte de la boquilla (trípode)
      for (let i = 0; i < 3; i++) { const a = (i * 2 * PI) / 3 + 0.5; g.add(kit.barra([BX + 0.35 * Math.cos(a), 0, BZ + 0.35 * Math.sin(a)], [BX, BY - 0.12, BZ], 0.016, cuello)); }
      kit.cilindro(0.018, 0.022, 0.16, bronce, { x: BX, y: BY - 0.05, z: BZ, padre: g });
      // manguera: curva suave del regulador a la boquilla
      const curva = new THREE.CatmullRomCurve3([new THREE.Vector3(-1.21, 1.6, 0.35), new THREE.Vector3(-1.0, 1.1, 0.5), new THREE.Vector3(-0.6, 0.12, 0.45), new THREE.Vector3(-0.2, 0.4, 0.2), new THREE.Vector3(BX - 0.02, BY - 0.1, BZ)]);
      kit.malla(new THREE.TubeGeometry(curva, 48, 0.012, 8, false), new THREE.MeshStandardMaterial({ color: 0x2b2f33, roughness: 0.6 }), { padre: g });
    }
    // utilería escaneada: caja de herramientas, banco y bidones
    ponerObjeto('metal_toolbox', [[1.55, 0, -0.9, 0.4, 1]], { padre: g });
    ponerObjeto('painted_wooden_bench', [[1.9, 0, -1.9, 0.1, 1]], { padre: g });
    ponerObjeto('cardboard_box_01', [[1.4, 0.45, -1.95, 0.3, 0.9]], { padre: g });

    // ------------------------------------------------------------ globo de látex
    const latex = new THREE.MeshPhysicalMaterial({ color: 0xf6f1e6, roughness: 0.32, transmission: 0, sheen: 0.4, sheenColor: 0xffffff, clearcoat: 0.35, clearcoatRoughness: 0.4, transparent: true, opacity: 0.93 });
    const geoGlobo = new THREE.SphereGeometry(1, 48, 32);
    {
      // el látex se estira más en el ecuador que en el cuello: una leve gota hacia la boquilla
      const p = geoGlobo.attributes.position;
      for (let i = 0; i < p.count; i++) { const y = p.getY(i); if (y < 0) { const k = 1 + 0.18 * y * y; p.setX(i, p.getX(i) / k); p.setZ(i, p.getZ(i) / k); p.setY(i, y * 1.08); } }
      geoGlobo.computeVertexNormals();
    }
    const globo = kit.malla(geoGlobo, latex, { x: BX, z: BZ, padre: g });
    const cuelloG = kit.cilindro(0.05, 0.028, 0.14, latex, { x: BX, z: BZ, padre: g });
    const radio = kit.barra([0, 0, 0], [1, 0, 0], 0.012, basic(0xff8c1a, { depthTest: false, transparent: true })); radio.castShadow = false; radio.renderOrder = 6; g.add(radio);
    const centroP = kit.malla(new THREE.SphereGeometry(0.025, 12, 8), basic(0xff8c1a, { depthTest: false, transparent: true }), { padre: g, sombra: false }); centroP.renderOrder = 6;
    const ecuador = kit.malla(new THREE.TorusGeometry(1, 0.008, 6, 80), basic(0x5cc8ff, { transparent: true, opacity: 0.85 }), { rx: PI / 2, padre: g, sombra: false });
    const et = (t, c, fg = '#08202c', alto = 0.3) => { const l = kit.etiqueta(t, alto, { bg: c, color: fg }); g.add(l); return l; };
    const lr = et('r', '#ffb347', '#1a1206'), lv = et('', 'rgba(12,20,32,0.88)', '#ffffff', 0.26);

    // ------------------------------------------------------------ meteoróloga y ayudante
    const meteo = kit.persona({ avatar: 'Female_Adult_13', preset: 'civilMujer', semilla: 91, padre: g, x: -0.75, z: 1.05, ry: 2.4, lentes: true });
    meteo.posar('tableta').transicion(0.01);
    kit.tableta(meteo, { padre: g });
    const ayudante = kit.persona({ avatar: 'Male_Adult_05', preset: 'civil', semilla: 19, padre: g, x: 1.05, z: 0.9, ry: -2.3 });
    ayudante.posar('brazosCruzados').transicion(0.01);
    const centro = new THREE.Object3D(); g.add(centro);

    function construir() {
      const t = reloj.t, r = M.r(t) / 100, y = BY + 0.12 + r * 1.08;
      globo.scale.setScalar(r); globo.position.y = y;
      cuelloG.position.y = BY + 0.08;
      centro.position.set(BX, y, BZ);
      ecuador.scale.setScalar(r * 1.002); ecuador.position.set(BX, y, BZ);
      kit.moverBarra(radio, [BX, y, BZ + 0.002], [BX + r * 0.94, y + r * 0.34, BZ + 0.002]);
      centroP.position.set(BX, y, BZ);
      kit.cambiarEtiqueta(lr, `r = ${kit.num(M.r(t), 1)} cm`); lr.position.set(BX + r + 0.5, y + r * 0.34, BZ + 0.1);
      kit.cambiarEtiqueta(lv, `V = ${kit.num(M.V(t) / 1000, 0)} L`); lv.position.set(BX, y + Math.max(r, 0.2) + 0.32, BZ);
    }

    // ------------------------------------------------------------ gráfico y panel
    const graf = kit.grafico({
      f: (t) => M.r(t), x0: 0, x1: 1500, y0: 0, y1: 100, width: 1.3, height: 0.8,
      xTicks: [0, 300, 600, 900, 1200, 1500], yTicks: [0, 20, 40, 60, 80, 100], tickFmt: (v) => kit.num(v, 0), yTickFmt: (v) => String(v),
      xLabel: 'tiempo t (s)', yLabel: 'radio r (cm)', curveColor: 0xffb347,
    });
    graf.group.position.set(1.05, 1.05, 3.3); graf.group.rotation.y = -0.42;
    g.add(graf.group);
    const proxy = kit.malla(new THREE.PlaneGeometry(graf.width + 0.1, graf.height + 0.1), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false }), { x: graf.width / 2, y: graf.height / 2, z: 0.01, sombra: false, padre: graf.group });
    kit.arrastre(proxy, graf.group, { normal: [0, 0, 1], cursor: 'ew-resize', habilitado: est.habilitado, alMover: (p) => reloj.fijar(Math.min(M.fin, Math.max(M.t0, graf.xFromLocal(p.x)))) });

    function revelar() {
      graf.removePoint('inst');
      if (s.revelar) graf.addPoint('inst', M.instante, 50, { color: 0x6fe3a2, labelX: '262 s', labelY: 'r = 50' });
      s.ultimo = -1;
    }
    const tasa = (v, u, d = 3) => `${kit.num(v, d)} ${u}`;
    const panel = kit.panelEstandar({
      etiqueta: this.etiqueta, titulo: this.titulo,
      enunciado: 'El helio entra al globo a 2.000 cm³/s. El globo es una esfera de radio r (cm), con volumen V y superficie S.',
      ecuaciones: ['V = (4/3)πr³   ⇒   dV/dt = 4πr²·dr/dt', 'S = 4πr²   ⇒   dS/dt = 8πr·dr/dt'],
      lecturas: [
        { etiqueta: 'radio r', valor: () => `${kit.num(M.r(reloj.t), 1)} cm`, color: '#ffb347' },
        { etiqueta: 'volumen V', valor: () => `${kit.num(M.V(reloj.t) / 1000, 1)} L`, color: '#5cc8ff' },
        { etiqueta: 'dV/dt', valor: () => `${kit.num(M.Q, 0)} cm³/s`, color: '#5cc8ff', escala: 0.72 },
        { etiqueta: 'dr/dt', valor: () => (s.revelar ? tasa(M.drdt(reloj.t), 'cm/s') : OCULTO), color: '#ffb347', escala: 0.72 },
        { etiqueta: 'dS/dt', valor: () => (s.revelar ? tasa(M.dSdt(reloj.t), 'cm²/s', 1) : OCULTO), color: '#6fe3a2', escala: 0.72 },
      ],
      deslizadores: [
        { etiqueta: 'Tiempo t', min: M.t0, max: M.fin, paso: 1, get: () => reloj.t, set: (v) => reloj.fijar(v), formato: (v) => `${kit.num(v, 0)} s` },
        { etiqueta: 'Velocidad de la animación', min: 10, max: 120, paso: 10, color: '#ffb347', get: () => reloj.velocidad, set: (v) => { reloj.velocidad = v; }, formato: (v) => `${kit.num(v, 0)}×` },
      ],
      botones: [
        { etiqueta: () => (reloj.corriendo ? '❚❚ Pausar' : '▶ Reproducir'), accion: () => reloj.alternar() },
        { etiqueta: 'Ir a r = 50 cm', accion: () => reloj.alInstante() },
        { etiqueta: 'Revelar respuesta', tipo: 'interruptor', get: () => s.revelar, set: (v) => { s.revelar = v; revelar(); } },
      ],
      pie: () => (s.revelar
        ? 'Derivando V = (4/3)πr³: 2.000 = 4π·50²·dr/dt, así que dr/dt = 1/(5π) ≈ 0,064 cm/s. La superficie cambia a dS/dt = 8π·50·(1/(5π)) = 80 cm²/s. Como dr/dt = 2.000/(4πr²), el radio crece cada vez más lento mientras el globo se agranda.'
        : 'El volumen crece a ritmo constante, pero el radio no: la curva r(t) se aplana. La pendiente del gráfico en cada instante es dr/dt.'),
      pieColor: () => (s.revelar ? kit.THEME.good : kit.THEME.dim),
    });
    panel.mesh.position.set(-0.9, 1.38, 3.5); panel.mesh.rotation.y = 0.5;
    g.add(panel.mesh);
    panel.register(kit.input, est.habilitado);

    construir();
    let tt = 0;
    return {
      paneles: [panel],
      radioSombra: 8,
      alturaCartel: 5.6,
      laminaVR: { angulo: 52 },
      vista: { escritorio: { camara: [0.9, 2.3, 5.6], objetivo: [-0.4, 1.4, -0.2] }, vr: { pos: [0.3, 0, 4.0], yaw: 0.05 } },
      dom: [
        { tipo: 'boton', etiqueta: () => (reloj.corriendo ? '❚❚ Pausar' : '▶ Reproducir'), accion: () => reloj.alternar() },
        { tipo: 'rango', etiqueta: 't', min: M.t0, max: M.fin, paso: 1, get: () => reloj.t, set: (v) => reloj.fijar(v), formato: (v) => `${kit.num(v, 0)} s` },
        { tipo: 'boton', etiqueta: 'Ir a r = 50 cm', accion: () => reloj.alInstante() },
        { tipo: 'interruptor', etiqueta: 'Revelar respuesta', get: () => s.revelar, set: (v) => { s.revelar = v; revelar(); } },
      ],
      actualizar(dt, activa) {
        tt += dt;
        if (activa) reloj.tick(dt);
        if (s.ultimo !== reloj.cambio) {
          s.ultimo = reloj.cambio;
          construir();
          graf.setMarker(reloj.t);
          graf.setTangent(reloj.t, M.drdt(reloj.t), { color: 0xffd08a, len: 0.4 });
          panel.invalidate();
        }
        if (activa) { s.copas.rotation.y += dt * 5.5; s.veleta.rotation.y = 0.6 + 0.12 * Math.sin(tt * 0.7); }
        meteo.mirar((tt % 7) < 5 ? centro : null);
        ayudante.mirar(centro);
        meteo.actualizar(dt); ayudante.actualizar(dt);
      },
    };
  },
};
