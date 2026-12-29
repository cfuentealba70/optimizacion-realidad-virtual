// Problema complementario 9 (vinculado con el Ejercicio 2.2 y el Ejemplo 8). La sombra de un obrero bajo el foco del galpón.
// Un foco cuelga a 6 m del suelo y un obrero de 1,8 m se aleja de su vertical a 1,4 m/s. Por triángulos semejantes
// s/1,8 = (x + s)/6, así que s = 3x/7: ds/dt = 0,6 m/s y la punta de la sombra avanza a 2 m/s, esté donde esté.
// Escena: galpón de bodega cerrado atrás y a la izquierda (el sol no entra al piso). La sombra que proyecta el foco se dibuja
// en cada cuadro proyectando desde el foco las articulaciones del obrero sobre el piso, así sigue sus pasos sin agregar
// luces a la escena (una luz nueva obligaría a recompilar todos los materiales del mundo).
import { SOMBRA as M } from '../../src/math/guia4.js';
import { materialFoto, uvEnMetros } from '../texturas.js';
import { ponerObjeto } from '../objetos.js';

const PI = Math.PI;
const OCULTO = '? (revela)';
const XL = -7, ZL = -1;                  // vertical del foco y línea por donde camina el obrero
const X0 = -8.5, X1 = 9.5, Z0 = -3.25, Z1 = 1.25; // zona del piso donde se dibuja la sombra
const W = 22, D = 11, ZF = -6, H = 7.5;  // galpón: largo, fondo, muro trasero y altura de los pilares

export default {
  id: 'sombra',
  tipo: 'razon',
  etiqueta: 'Problema complementario 9 · Razón de cambio',
  titulo: 'Sombra bajo el foco',
  resumen: 'Vinculado con el Ejercicio 2.2 y con el Ejemplo 8: triángulos semejantes que cambian con el tiempo. En el galpón de la bodega, un foco cuelga a 6 m del suelo. Un obrero de 1,8 m de estatura se aleja de la vertical del foco caminando a 1,4 m/s. ¿Con qué rapidez se alarga su sombra y con qué rapidez avanza la punta de la sombra?',

  crear(kit, est) {
    const { THREE } = kit;
    const g = est.grupo;
    const s = { revelar: false, triangulos: false, ultimo: -1 };
    const reloj = kit.reloj({ t0: 0, t1: M.fin, instante: M.instante, velocidad: 1 });
    const basic = (c, o = {}) => new THREE.MeshBasicMaterial({ color: c, toneMapped: false, ...o });
    const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

    // ------------------------------------------------------------ galpón: radier, pilares, cerchas, techo y muros de zinc
    const piso = kit.mat('concrete', { repeat: [(W + 1) / 2.5, (D + 1) / 2.5], color: 0xd6d1c6, normalScale: 0.6 });
    piso.polygonOffset = true; piso.polygonOffsetFactor = -3; piso.polygonOffsetUnits = -3;
    kit.malla(new THREE.PlaneGeometry(W + 1, D + 1), piso, { rx: -PI / 2, y: 0.015, z: ZF + D / 2, padre: g, sombra: false });
    const zinc = materialFoto('corrugated_iron_02', { color: new THREE.Color(1.5, 1.5, 1.45), metalness: 0.6, side: THREE.DoubleSide });
    const perfil = new THREE.MeshStandardMaterial({ color: 0x3b4a57, metalness: 0.55, roughness: 0.5 });
    {
      const p = [];
      for (const x of [-11, -5.5, 0, 5.5, 11]) p.push(new THREE.BoxGeometry(0.22, H, 0.22).translate(x, H / 2, ZF));
      for (const x of [-11, 11]) p.push(new THREE.BoxGeometry(0.3, H, 0.3).translate(x, H / 2, ZF + D));
      // cerchas a dos aguas, costaneras y la viga de borde
      const cumbre = H + 0.9, zc = ZF + D / 2;
      const viga = (a, b, w = 0.12) => { const L = a.distanceTo(b), m = new THREE.BoxGeometry(w, w, L); m.lookAt(b.clone().sub(a)); m.translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2); return m; };
      for (const x of [-11, -5.5, 0, 5.5, 11]) {
        const a = V(x, H, ZF - 0.2), c = V(x, cumbre, zc), b = V(x, H, ZF + D + 0.2);
        p.push(viga(a, c, 0.16), viga(c, b, 0.16), viga(V(x, H, ZF), V(x, H, ZF + D), 0.1));
        for (let k = 1; k < 5; k++) { const t = k / 5; p.push(viga(V(x, H, ZF + D * t), V(x, H + 0.9 * (1 - Math.abs(2 * t - 1)), ZF + D * t), 0.06)); }
      }
      for (let k = 0; k <= 6; k++) { const t = k / 6; for (const lado of [0, 1]) { const z = lado ? zc + (ZF + D - zc) * t : zc + (ZF - zc) * t; p.push(viga(V(-11, cumbre - 0.9 * t + 0.08, z), V(11, cumbre - 0.9 * t + 0.08, z), 0.07)); } }
      // frente abierto: una viga reticulada salva los 22 m y recibe las cerchas, sin pilares que tapen la vista
      const zf = ZF + D, yb = H - 1.05, paso = 1.1;
      p.push(viga(V(-11, H, zf), V(11, H, zf), 0.16), viga(V(-11, yb, zf), V(11, yb, zf), 0.16));
      for (let i = 0; i < 20; i++) { const xa = -11 + i * paso, sube = i % 2 === 0; p.push(viga(V(xa, sube ? yb : H, zf), V(xa + paso, sube ? H : yb, zf), 0.075)); if (i) p.push(viga(V(xa, yb, zf), V(xa, H, zf), 0.055)); }
      kit.malla(kit.mergeGeometries(p), perfil, { padre: g });
      // planchas del techo (dos aguas) y muros trasero e izquierdo
      for (const lado of [-1, 1]) {
        const L = Math.hypot(D / 2 + 0.4, 0.9);
        const t = kit.malla(uvEnMetros(new THREE.PlaneGeometry(W + 0.6, L), W + 0.6, L), zinc, { x: 0, y: H + 0.45 + 0.12, z: zc + lado * (D / 4 + 0.1), padre: g });
        t.rotation.x = -PI / 2 + lado * Math.atan2(0.9, D / 2 + 0.4);
      }
      kit.malla(uvEnMetros(new THREE.PlaneGeometry(W, H), W, H), zinc, { y: H / 2, z: ZF - 0.12, padre: g });
      kit.malla(uvEnMetros(new THREE.PlaneGeometry(D, H), D, H), zinc, { x: -11.12, y: H / 2, z: zc, ry: PI / 2, padre: g });
      // hastial sobre el muro izquierdo
      const hg = new THREE.BufferGeometry(); hg.setAttribute('position', new THREE.Float32BufferAttribute([-11.12, H, ZF, -11.12, H, ZF + D, -11.12, cumbre, zc], 3));
      hg.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, D, 0, D / 2, 0.9], 2)); hg.computeVertexNormals();
      kit.malla(hg, zinc, { padre: g });
    }
    // foco colgante escaneado, con la ampolleta encendida (a 6 m justos), el cable que lo cuelga de la cumbrera y la luz que
    // deja en el piso. El modelo mide 1,36 m con su propio cable y la rejilla ocupa los 30 cm de abajo.
    const BASE = M.H - 0.15;
    ponerObjeto('hanging_industrial_lamp', [[XL, BASE, ZL, 0, 1]], { padre: g, sombra: false });
    { const y0 = BASE + 1.33, y1 = H + 0.9 * (1 - Math.abs(ZL - (ZF + D / 2)) / (D / 2 + 0.2)); kit.cilindro(0.012, 0.012, y1 - y0, new THREE.MeshStandardMaterial({ color: 0x1b1f23, roughness: 0.8 }), { x: XL, y: (y0 + y1) / 2, z: ZL, padre: g, sombra: false }); }
    kit.malla(new THREE.SphereGeometry(0.07, 16, 10), basic(0xfff3cf), { x: XL, y: M.H, z: ZL, padre: g, sombra: false });
    const halo = (() => {
      const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d');
      const gr = x.createRadialGradient(64, 64, 0, 64, 64, 64); gr.addColorStop(0, 'rgba(255,240,200,1)'); gr.addColorStop(0.25, 'rgba(255,225,170,0.45)'); gr.addColorStop(1, 'rgba(255,220,160,0)');
      x.fillStyle = gr; x.fillRect(0, 0, 128, 128);
      return new THREE.CanvasTexture(c);
    })();
    const brillo = new THREE.Sprite(new THREE.SpriteMaterial({ map: halo, color: 0xfff0d0, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }));
    brillo.scale.setScalar(0.9); brillo.position.set(XL, M.H, ZL); g.add(brillo);
    const pozo = (() => {
      const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d');
      const gr = x.createRadialGradient(128, 128, 0, 128, 128, 128);
      for (let i = 0; i <= 10; i++) { const r = i / 10, d = Math.hypot(r * 12, M.H) / M.H; gr.addColorStop(r, `rgba(255,236,200,${(1 / (d * d * d)) * (1 - r * r)})`); }
      x.fillStyle = gr; x.fillRect(0, 0, 256, 256);
      return new THREE.CanvasTexture(c);
    })();
    const charco = kit.malla(new THREE.CircleGeometry(12, 64), new THREE.MeshBasicMaterial({ map: pozo, color: 0x8a7650, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }), { rx: -PI / 2, x: XL, y: 0.025, z: ZL, padre: g, sombra: false });
    charco.renderOrder = 2;
    Object.assign(charco.material, { polygonOffset: true, polygonOffsetFactor: -5, polygonOffsetUnits: -5 });

    // ------------------------------------------------------------ sombra del obrero (lienzo proyectado sobre el piso)
    const CW = 512, CH = 128, lienzo = document.createElement('canvas'); lienzo.width = CW; lienzo.height = CH;
    const cx = lienzo.getContext('2d');
    const texSombra = new THREE.CanvasTexture(lienzo);
    const sombra = kit.malla(new THREE.PlaneGeometry(X1 - X0, Z1 - Z0), new THREE.MeshBasicMaterial({ map: texSombra, color: 0x000000, transparent: true, opacity: 0.82, depthWrite: false, toneMapped: false }),
      { rx: -PI / 2, x: (X0 + X1) / 2, y: 0.03, z: (Z0 + Z1) / 2, padre: g, sombra: false });
    sombra.renderOrder = 3;
    Object.assign(sombra.material, { polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -6 });

    // ------------------------------------------------------------ personas
    const obrero = kit.persona({ avatar: 'Construction_Male_06', preset: 'obrero', semilla: 55, padre: g, x: XL, z: ZL, ry: PI / 2, altura: M.h });
    const CICLO = kit.CLIPS.caminar;
    const capataz = kit.persona({ avatar: 'Female_Adult_04', preset: 'ingeniera', semilla: 72, padre: g, x: 5.8, z: -3.6, ry: -1.1 });
    capataz.posar('tableta').transicion(0.01);
    kit.tableta(capataz, { padre: g });
    const L = V(XL, M.H, ZL), pL = V(), tmp = V();
    const SEG = [['cuello', 'cadera', 0.34], ['claviculaD', 'claviculaI', 0.16], ['brazoD', 'antebrazoD', 0.11], ['antebrazoD', 'manoD', 0.09], ['brazoI', 'antebrazoI', 0.11],
      ['antebrazoI', 'manoI', 0.09], ['musloD', 'musloI', 0.2], ['musloD', 'piernaD', 0.16], ['piernaD', 'pieD', 0.12], ['pieD', 'puntaD', 0.1],
      ['musloI', 'piernaI', 0.16], ['piernaI', 'pieI', 0.12], ['pieI', 'puntaI', 0.1]];
    const aLienzo = (p) => [((p.x - X0) / (X1 - X0)) * CW, ((p.z - Z0) / (Z1 - Z0)) * CH];
    const proyectar = (hueso) => {
      obrero.huesos[hueso].getWorldPosition(tmp); g.worldToLocal(tmp);
      const k = L.y / Math.max(0.05, L.y - tmp.y);
      return { p: V(L.x + (tmp.x - L.x) * k, 0, L.z + (tmp.z - L.z) * k), k };
    };
    const escala = CW / (X1 - X0);
    function dibujarSombra() {
      obrero.grupo.updateMatrixWorld(true);
      cx.clearRect(0, 0, CW, CH);
      cx.filter = 'blur(1.4px)'; cx.fillStyle = cx.strokeStyle = '#ffffff'; cx.lineCap = 'round';
      for (const [a, b, w] of SEG) {
        const A = proyectar(a), B = proyectar(b), [ax, ay] = aLienzo(A.p), [bx, by] = aLienzo(B.p);
        cx.lineWidth = w * escala * (A.k + B.k) / 2; cx.beginPath(); cx.moveTo(ax, ay); cx.lineTo(bx, by); cx.stroke();
      }
      // cabeza con el casco: un círculo sobre el cuello, proyectado
      obrero.huesos.cabeza.getWorldPosition(tmp); g.worldToLocal(tmp); tmp.y += 0.1;
      const k = L.y / Math.max(0.05, L.y - tmp.y);
      pL.set(L.x + (tmp.x - L.x) * k, 0, L.z + (tmp.z - L.z) * k);
      const [hx, hy] = aLienzo(pL); cx.beginPath(); cx.ellipse(hx, hy, 0.15 * k * escala, 0.13 * k * escala, 0, 0, 2 * PI); cx.fill();
      cx.filter = 'none';
      texSombra.needsUpdate = true;
    }

    // ------------------------------------------------------------ rayo, cotas y triángulos semejantes
    const ZC = ZL + 0.75;
    const rayo = kit.barra([0, 0, 0], [0, 1, 0], 0.012, basic(0xffd34d)); rayo.castShadow = false; g.add(rayo);
    const vertical = kit.dashedLine(V(XL, M.H - 0.08, ZL), V(XL, 0.03, ZL), { color: 0xdfe6ec, radius: 0.012, dash: 0.18, gap: 0.12 }); g.add(vertical);
    const cotaX = kit.barra([0, 0, 0], [1, 0, 0], 0.035, basic(0xffb347)); cotaX.castShadow = false; g.add(cotaX);
    const cotaS = kit.barra([0, 0, 0], [1, 0, 0], 0.035, basic(0x6fe3a2)); cotaS.castShadow = false; g.add(cotaS);
    const cotaH = kit.barra([0, 0, 0], [0, 1, 0], 0.03, basic(0x5cc8ff)); cotaH.castShadow = false; g.add(cotaH);
    const triG = new THREE.BufferGeometry(), triP = new Float32Array(18); triG.setAttribute('position', new THREE.BufferAttribute(triP, 3));
    const tris = new THREE.Mesh(triG, new THREE.MeshBasicMaterial({ color: 0xffd34d, transparent: true, opacity: 0.13, depthWrite: false, side: THREE.DoubleSide, toneMapped: false }));
    tris.frustumCulled = false; tris.renderOrder = 4; g.add(tris);
    const et = (t, c, fg = '#08202c', alto = 0.42) => { const l = kit.etiqueta(t, alto, { bg: c, color: fg }); g.add(l); return l; };
    const lx = et('x', '#ffb347', '#1a1206'), ls = et('s', '#6fe3a2', '#0b201b'), lv = et('', 'rgba(12,20,32,0.88)', '#ffffff', 0.36);
    const lH = et('foco a 6 m', 'rgba(12,20,32,0.86)', '#ffffff', 0.34); lH.position.set(XL - 1.15, 3.2, ZL + 0.3);
    const lh = et(`${kit.num(M.h, 1)} m`, '#5cc8ff', '#08202c', 0.32);
    const cabeza = new THREE.Object3D(); obrero.grupo.add(cabeza); cabeza.position.y = M.h;

    function construir(rotulos = true) {
      const t = reloj.t, x = M.x(t), sl = M.s(t), xp = XL + x, xs = xp + sl;
      obrero.grupo.position.set(xp, 0, ZL);
      if (t > 0.001 || reloj.corriendo) obrero.fijarClip(CICLO, ((x * 1.1) / 1.4) % 1.1); else { obrero.posar('reposo'); obrero.actualizar(0.5); }
      kit.moverBarra(rayo, [XL, M.H - 0.05, ZL], [xs, 0.03, ZL]);
      kit.moverBarra(cotaX, [XL, 0.14, ZC], [Math.max(XL + 0.01, xp), 0.14, ZC]);
      kit.moverBarra(cotaS, [xp, 0.14, ZC], [Math.max(xp + 0.01, xs), 0.14, ZC]);
      kit.moverBarra(cotaH, [xp + 0.32, 0.02, ZL + 0.3], [xp + 0.32, M.h, ZL + 0.3]);
      tris.visible = s.triangulos;
      if (s.triangulos) { triP.set([XL, M.H, ZL, XL, 0.03, ZL, xs, 0.03, ZL, xp, M.h, ZL - 0.01, xp, 0.03, ZL - 0.01, xs, 0.03, ZL - 0.01]); triG.attributes.position.needsUpdate = true; }
      if (rotulos) {
        kit.cambiarEtiqueta(lx, `x = ${kit.num(x, 2)} m`); lx.position.set(Math.min((XL + xp) / 2, xp - 1.15), 0.55, ZC + 0.6);
        kit.cambiarEtiqueta(ls, `s = ${kit.num(sl, 2)} m`); ls.position.set(Math.max((xp + xs) / 2, xp + 1.0), 0.55, ZC + 0.6); ls.visible = sl > 0.15;
        lh.position.set(xp + 0.32, M.h + 0.3, ZL + 0.3);
        kit.cambiarEtiqueta(lv, s.revelar ? `punta a ${kit.num(x + sl, 2)} m · avanza a 2 m/s` : `punta de la sombra a ${kit.num(x + sl, 2)} m`);
        lv.position.set(Math.min(xs + 2.1, 8.4), 1.3, ZL);
      }
      dibujarSombra();
    }

    // ------------------------------------------------------------ gráfico y panel
    const graf = kit.grafico({
      f: (t) => M.s(t), x0: 0, x1: M.fin, y0: 0, y1: 5, width: 1.3, height: 0.8,
      xTicks: [0, 1.5, 3, 4.5, 6, 7.5], yTicks: [0, 1, 2, 3, 4, 5], tickFmt: (v) => kit.num(v, 1), yTickFmt: (v) => String(v),
      xLabel: 'tiempo t (s)', yLabel: 'sombra s (m)', curveColor: 0x6fe3a2,
    });
    graf.group.position.set(3.3, 1.05, 6.4); graf.group.rotation.y = -0.42;
    g.add(graf.group);
    const proxy = kit.malla(new THREE.PlaneGeometry(graf.width + 0.1, graf.height + 0.1), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false }), { x: graf.width / 2, y: graf.height / 2, z: 0.01, sombra: false, padre: graf.group });
    kit.arrastre(proxy, graf.group, { normal: [0, 0, 1], cursor: 'ew-resize', habilitado: est.habilitado, alMover: (p) => reloj.fijar(graf.xFromLocal(p.x)) });

    function revelar() {
      graf.removePoint('inst');
      if (s.revelar) graf.addPoint('inst', M.instante, M.s(M.instante), { color: 0x6fe3a2, labelX: '5 s', labelY: 's = 3' });
      s.ultimo = -1;
    }
    const tasa = (v, u) => `${kit.num(v, 2)} ${u}`;
    const triang = () => { s.triangulos = !s.triangulos; s.ultimo = -1; };
    const panel = kit.panelEstandar({
      etiqueta: this.etiqueta, titulo: this.titulo,
      enunciado: 'El foco está a 6 m del suelo. El obrero mide 1,8 m y se aleja de la vertical del foco a 1,4 m/s. x es su distancia a esa vertical y s el largo de su sombra.',
      ecuaciones: ['s/1,8 = (x + s)/6   ⇒   s = 3x/7', 'ds/dt = (3/7)·dx/dt,   d(x + s)/dt = (10/7)·dx/dt'],
      lecturas: [
        { etiqueta: 'distancia x', valor: () => `${kit.num(M.x(reloj.t), 2)} m`, color: '#ffb347' },
        { etiqueta: 'sombra s', valor: () => `${kit.num(M.s(reloj.t), 2)} m`, color: '#6fe3a2' },
        { etiqueta: 'dx/dt', valor: () => tasa(M.v, 'm/s'), color: '#ffb347', escala: 0.72 },
        { etiqueta: 'ds/dt', valor: () => (s.revelar ? tasa(M.dsdt(), 'm/s') : OCULTO), color: '#6fe3a2', escala: 0.72 },
        { etiqueta: 'punta d(x + s)/dt', valor: () => (s.revelar ? tasa(M.dpdt(), 'm/s') : OCULTO), color: '#ffd34d', escala: 0.66 },
      ],
      deslizadores: [
        { etiqueta: 'Tiempo t', min: 0, max: M.fin, paso: 0.05, get: () => reloj.t, set: (v) => reloj.fijar(v), formato: (v) => `${kit.num(v, 2)} s` },
        { etiqueta: 'Velocidad de la animación', min: 0.25, max: 2, paso: 0.25, color: '#ffb347', get: () => reloj.velocidad, set: (v) => { reloj.velocidad = v; }, formato: (v) => `${kit.num(v, 2)}×` },
      ],
      botones: [
        { etiqueta: () => (reloj.corriendo ? '❚❚ Pausar' : '▶ Reproducir'), accion: () => reloj.alternar() },
        { etiqueta: 'Ir a x = 7 m', accion: () => reloj.alInstante() },
        { etiqueta: 'Triángulos semejantes', tipo: 'interruptor', get: () => s.triangulos, set: triang },
        { etiqueta: 'Revelar respuesta', tipo: 'interruptor', get: () => s.revelar, set: (v) => { s.revelar = v; revelar(); } },
      ],
      botonesPorFila: 2,
      pie: () => (s.revelar
        ? 'Por triángulos semejantes, 6s = 1,8(x + s), así que s = 3x/7. Entonces ds/dt = (3/7)·1,4 = 0,6 m/s y la punta de la sombra avanza a (10/7)·1,4 = 2 m/s. Ninguna de las dos tasas depende de x: con x = 7 m la sombra mide 3 m y crece igual que en cualquier otro momento.'
        : 'El obrero camina a 1,4 m/s alejándose del foco. Su sombra se alarga y la punta corre más rápido que él. La pendiente de la recta s(t) es ds/dt.'),
      pieColor: () => (s.revelar ? kit.THEME.good : kit.THEME.dim),
    });
    panel.mesh.position.set(1.3, 1.38, 6.6); panel.mesh.rotation.y = 0.5;
    g.add(panel.mesh);
    panel.register(kit.input, est.habilitado);

    construir();
    // el modelo de la persona llega después: al llegar, se vuelve a posar y a dibujar su sombra
    obrero.listo?.then?.(() => { s.ultimo = -1; });
    let tt = 0;
    const vel = () => ({ tipo: 'boton', etiqueta: () => (reloj.corriendo ? '❚❚ Pausar' : '▶ Reproducir'), accion: () => reloj.alternar() });
    return {
      paneles: [panel],
      radioSombra: 15,
      alturaCartel: 9.6,
      laminaVR: { angulo: 52 },
      vista: { escritorio: { camara: [0.6, 4.7, 13.6], objetivo: [0.45, 2.35, -1] }, vr: { pos: [0.6, 0, 9.6], yaw: 0 } },
      dom: [
        vel(),
        { tipo: 'rango', etiqueta: 't', min: 0, max: M.fin, paso: 0.05, get: () => reloj.t, set: (v) => reloj.fijar(v), formato: (v) => `${kit.num(v, 2)} s` },
        { tipo: 'boton', etiqueta: 'Ir a x = 7 m', accion: () => reloj.alInstante() },
        { tipo: 'interruptor', etiqueta: 'Triángulos semejantes', get: () => s.triangulos, set: triang },
        { tipo: 'interruptor', etiqueta: 'Revelar respuesta', get: () => s.revelar, set: (v) => { s.revelar = v; revelar(); } },
      ],
      actualizar(dt, activa) {
        tt += dt;
        if (activa) reloj.tick(dt);
        if (s.ultimo !== reloj.cambio) {
          s.ultimo = reloj.cambio;
          construir(true);
          graf.setMarker(reloj.t);
          graf.setTangent(reloj.t, M.dsdt(), { color: 0xffd08a, len: 0.4 });
          panel.invalidate();
        }
        capataz.mirar((tt % 6) < 4 ? cabeza : null);
        capataz.actualizar(dt);
      },
    };
  },
};
