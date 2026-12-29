// Problema complementario 6 (vinculado con el Ejemplo 4 y el Ejercicio 1.5). Viga más resistente que se saca de un tronco.
// De un tronco de 40 cm de diámetro se aserra una viga b × h con b² + h² = 40². Su resistencia a la flexión es proporcional
// al módulo resistente W = b·h²/6. Óptimo en b = 40/√3 ≈ 23,1 cm y h ≈ 32,7 cm (h/b = √2).
// Escena: aserradero portátil en el bosque junto a la obra. El tronco descansa en la bancada con su cara cortada hacia la
// persona, que ve en ella el rectángulo de la viga; al lado, sobre dos caballetes, la viga ya aserrada con esas medidas.
import { VIGA as M } from '../../src/math/guia4.js';
import { materialFoto, uvEnMetros } from '../texturas.js';

const PI = Math.PI;
const R = M.d / 200; // radio del tronco en metros
const CY = 0.79;     // altura del eje del tronco
const ZC = 2.1;      // cara cortada del tronco

export default {
  id: 'viga',
  tipo: 'optimizacion',
  etiqueta: 'Problema complementario 6 · Optimización',
  titulo: 'Viga más resistente',
  resumen: 'Vinculado con el Ejemplo 4 y con el Ejercicio 1.5: se maximiza un producto con una restricción. Del bosque vecino llega un tronco de pino de 40 cm de diámetro y en el aserradero portátil se saca una viga de sección rectangular. La resistencia de una viga a la flexión es proporcional al ancho b por el cuadrado de la altura h. ¿Qué medidas debe tener la viga más resistente?',

  crear(kit, est) {
    const { THREE } = kit;
    const g = est.grupo;
    const s = { b: 30, revelar: false, cambio: true, tAsa: 0 };
    const basic = (c, o = {}) => new THREE.MeshBasicMaterial({ color: c, toneMapped: false, ...o });

    // ------------------------------------------------------------ materiales
    const corteza = materialFoto('pine_bark', { normalScale: 1.2 });
    const aserrin = kit.mat('sand', { repeat: [6, 6], color: 0xf0d6a6, normalScale: 0.4 });
    aserrin.polygonOffset = true; aserrin.polygonOffsetFactor = -3; aserrin.polygonOffsetUnits = -3;
    const tierra = kit.mat('soil', { repeat: [8, 8], color: 0xb39a7c });
    tierra.polygonOffset = true; tierra.polygonOffsetFactor = -2; tierra.polygonOffsetUnits = -2;
    const acero = kit.mat('metal', { repeat: [4, 1], color: 0x8a9096, metalness: 0.55, roughness: 0.5 });
    const naranjo = new THREE.MeshStandardMaterial({ color: 0xe0761c, roughness: 0.45, metalness: 0.15 });
    const negro = new THREE.MeshStandardMaterial({ color: 0x1f2124, roughness: 0.6 });
    const hoja = new THREE.MeshStandardMaterial({ color: 0xc9ccd0, metalness: 0.9, roughness: 0.25 });
    const pinoFresco = kit.mat('wood', { repeat: [1, 3], color: 0xf2d9ae, normalScale: 0.5 });
    const caballete = kit.mat('wood', { repeat: [1, 2], color: 0x8a6a46 });

    // cara de la troza: anillos de crecimiento, duramen más oscuro, grietas de secado y la corteza
    const caraTex = (() => {
      const S = 512, c = document.createElement('canvas'); c.width = c.height = S; const x = c.getContext('2d');
      const rnd = kit.mulberry32(7);
      x.fillStyle = '#4a3726'; x.fillRect(0, 0, S, S);
      const ctr = [S / 2 + 6, S / 2 - 4];
      for (let i = 60; i > 0; i--) {
        const rr = (i / 60) * (S / 2 - 16), duramen = i < 26;
        x.beginPath();
        for (let k = 0; k <= 72; k++) {
          const a = (k / 72) * 2 * PI, w = rr * (1 + 0.018 * Math.sin(a * 3 + i) + 0.012 * Math.sin(a * 7 - i * 0.3));
          const px = ctr[0] + Math.cos(a) * w, py = ctr[1] + Math.sin(a) * w;
          k ? x.lineTo(px, py) : x.moveTo(px, py);
        }
        const tono = duramen ? 178 + (i % 2) * 14 : 214 + (i % 2) * 16;
        x.fillStyle = `rgb(${tono}, ${tono * 0.8}, ${tono * 0.55})`; x.fill();
        x.strokeStyle = `rgba(120,80,40,${0.35 + rnd() * 0.25})`; x.lineWidth = 1.2; x.stroke();
      }
      x.strokeStyle = 'rgba(60,38,20,0.7)'; x.lineWidth = 2;
      for (let k = 0; k < 5; k++) { const a = rnd() * 2 * PI, r0 = 20 + rnd() * 60, r1 = r0 + 40 + rnd() * 120; x.beginPath(); x.moveTo(ctr[0] + Math.cos(a) * r0, ctr[1] + Math.sin(a) * r0); x.lineTo(ctr[0] + Math.cos(a + 0.03) * r1, ctr[1] + Math.sin(a + 0.03) * r1); x.stroke(); }
      x.fillStyle = 'rgba(80,50,25,0.8)'; x.beginPath(); x.arc(ctr[0], ctr[1], 5, 0, 2 * PI); x.fill();
      // marcas de la motosierra
      x.strokeStyle = 'rgba(255,255,255,0.06)'; x.lineWidth = 3;
      for (let k = 0; k < 40; k++) { const yy = k * 13 + rnd() * 6; x.beginPath(); x.moveTo(0, yy); x.quadraticCurveTo(S / 2, yy + 18, S, yy + 4); x.stroke(); }
      const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
      return t;
    })();
    const caraMat = new THREE.MeshStandardMaterial({ map: caraTex, roughness: 0.85 });

    // ------------------------------------------------------------ suelo del aserradero
    kit.parcheSuelo(14, 12, tierra, { x: 0.4, z: -1.2, semilla: 17, padre: g });
    kit.parcheSuelo(5.5, 7.5, aserrin, { x: 0.2, z: -0.4, semilla: 23, padre: g });

    // ------------------------------------------------------------ bancada del aserradero portátil
    {
      const piezas = [];
      for (const x of [-0.52, 0.52]) {
        piezas.push(new THREE.BoxGeometry(0.08, 0.12, 5.6).translate(x, 0.44, -0.4));
        for (const z of [-3.0, -1.0, 1.0, 2.4]) piezas.push(new THREE.BoxGeometry(0.06, 0.38, 0.06).translate(x, 0.19, z), new THREE.BoxGeometry(0.22, 0.02, 0.22).translate(x, 0.01, z));
      }
      for (const z of [-1.7, -0.1, 1.5]) piezas.push(new THREE.BoxGeometry(1.24, 0.09, 0.12).translate(0, CY - R - 0.045, z));
      kit.malla(kit.mergeGeometries(piezas), acero, { padre: g });
      // garras que sujetan la troza
      const garras = [];
      for (const z of [-1.7, 1.5]) for (const sx of [-1, 1]) garras.push(new THREE.BoxGeometry(0.04, 0.24, 0.08).translate(sx * (R + 0.03), CY - 0.08, z));
      kit.malla(kit.mergeGeometries(garras), naranjo, { padre: g });
    }
    // troza: corteza fotografiada con UV en metros, cara cortada hacia +z y la otra cara aserrada
    {
      const manto = uvEnMetros(new THREE.CylinderGeometry(R, R * 0.985, 4.4, 48, 1, true), 2 * PI * R, 4.4);
      kit.malla(manto, corteza, { y: CY, z: ZC - 2.2, rx: PI / 2, padre: g });
      kit.malla(new THREE.CircleGeometry(R * 0.999, 64), caraMat, { y: CY, z: ZC + 0.001, padre: g });
      kit.malla(new THREE.CircleGeometry(R * 0.98, 48), caraMat, { y: CY, z: ZC - 4.4, ry: PI, padre: g });
    }
    // cabezal de sierra de cinta, montado en un pórtico que corre sobre los rieles
    const cabezal = new THREE.Group(); cabezal.position.set(0, 0, -0.9); g.add(cabezal);
    const carro = new THREE.Group(); cabezal.add(carro);
    {
      for (const sx of [-1, 1]) {
        kit.caja(0.08, 1.45, 0.12, naranjo, { x: sx * 0.86, y: 0.5 + 0.72, padre: cabezal });
        kit.cilindro(0.06, 0.06, 0.05, negro, { x: sx * 0.52, y: 0.53, rz: PI / 2, padre: cabezal });
      }
      kit.caja(1.84, 0.1, 0.14, naranjo, { y: 1.98, padre: cabezal });
      // en el carro que sube y baja: volantes de la cinta, carcasa, hoja y motor
      for (const sx of [-1, 1]) kit.cilindro(0.26, 0.26, 0.16, naranjo, { x: sx * 0.5, y: 0.2, rx: PI / 2, padre: carro, seg: 28 });
      kit.caja(1.0, 0.18, 0.16, naranjo, { y: 0.28, padre: carro });
      kit.caja(1.3, 0.004, 0.036, hoja, { padre: carro, sombra: false });
      kit.caja(0.46, 0.34, 0.3, negro, { x: 0.62, y: 0.6, z: 0.05, padre: carro });
      kit.cilindro(0.05, 0.05, 0.42, negro, { x: 0.62, y: 0.48, z: 0.25, rx: PI / 2, padre: carro });
      kit.caja(0.04, 0.04, 0.55, negro, { x: 0.95, y: 0.3, z: 0.25, padre: carro });
    }
    // caballetes y viga ya aserrada
    const XV = 1.75, YV = 0.78;
    {
      const p = [];
      for (const z of [-0.8, 0.8]) {
        p.push(new THREE.BoxGeometry(0.5, 0.08, 0.09).translate(XV, YV - 0.04, z));
        for (const sx of [-1, 1]) for (const sz of [-1, 1]) p.push(new THREE.BoxGeometry(0.05, 0.82, 0.05).rotateZ(sx * 0.16).rotateX(sz * 0.12).translate(XV + sx * 0.2, (YV - 0.08) / 2, z + sz * 0.05));
      }
      kit.malla(kit.mergeGeometries(p), caballete, { padre: g });
    }
    const viga = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 2.4), pinoFresco);
    const caraViga = (sg) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), caraMat); m.position.z = sg * 1.2005; m.rotation.y = sg > 0 ? 0 : PI; return m; };
    const vigaG = new THREE.Group(); vigaG.position.set(XV, YV, 0); g.add(vigaG);
    vigaG.add(viga); viga.castShadow = viga.receiveShadow = true;
    const cv1 = caraViga(1), cv2 = caraViga(-1); vigaG.add(cv1, cv2);

    // ------------------------------------------------------------ personas
    const operador = kit.persona({ avatar: 'Construction_Male_05', preset: 'operador', semilla: 12, padre: g, x: 1.2, z: -0.95, ry: -PI / 2 - 0.15, audifonos: true, lentes: true });
    operador.posar('reposo').transicion(0.01);
    const forestal = kit.persona({ avatar: 'Male_Adult_12', preset: 'capataz', semilla: 63, padre: g, x: -1.35, z: 2.85, ry: 2.35 });
    forestal.posar('tableta').transicion(0.01);
    kit.tableta(forestal, { padre: g });
    const ojoCara = new THREE.Object3D(); ojoCara.position.set(0, CY, ZC); g.add(ojoCara);
    const ojoViga = new THREE.Object3D(); ojoViga.position.set(XV, YV + 0.2, 1.2); g.add(ojoViga);

    // ------------------------------------------------------------ rectángulo de la viga sobre la cara de la troza
    const Z = ZC + 0.006;
    const amarillo = basic(0xffb347), celeste = basic(0x5cc8ff), blanco = basic(0xdfe6ec);
    const lados = [0, 1, 2, 3].map((i) => { const b = kit.barra([0, 0, 0], [1, 0, 0], 0.005, i % 2 ? celeste : amarillo); b.castShadow = false; g.add(b); return b; });
    const diag = kit.barra([0, 0, 0], [1, 0, 0], 0.0035, blanco); diag.castShadow = false; g.add(diag);
    const sombreado = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ color: 0xffb347, transparent: true, opacity: 0.16, depthWrite: false, toneMapped: false }));
    sombreado.position.z = Z - 0.002; g.add(sombreado);
    const asa = kit.malla(new THREE.SphereGeometry(0.018, 16, 12), basic(0xff8c1a), { padre: g, sombra: false });
    const et = (t, c, fg = '#08202c', alto = 0.13, fija = false) => { const l = kit.etiqueta(t, alto, { bg: c, color: fg, fija }); g.add(l); return l; };
    const lb = et('b', '#ffb347', '#1a1206', 0.085), lh = et('h', '#5cc8ff', '#08202c', 0.085), ld = et('d = 40 cm', 'rgba(223,230,236,0.95)', '#16202a', 0.075);
    const lW = et('', 'rgba(12,20,32,0.88)', '#ffffff', 0.15);

    function construir() {
      const b = s.b / 100, h = M.h(s.b) / 100, x0 = -b / 2, x1 = b / 2, y0 = CY - h / 2, y1 = CY + h / 2;
      kit.moverBarra(lados[0], [x0, y0, Z], [x1, y0, Z]); kit.moverBarra(lados[2], [x0, y1, Z], [x1, y1, Z]);
      kit.moverBarra(lados[1], [x1, y0, Z], [x1, y1, Z]); kit.moverBarra(lados[3], [x0, y0, Z], [x0, y1, Z]);
      kit.moverBarra(diag, [x0, y0, Z + 0.001], [x1, y1, Z + 0.001]);
      sombreado.scale.set(b, h, 1); sombreado.position.set(0, CY, Z - 0.002);
      asa.position.set(x1, y1, Z + 0.01);
      kit.cambiarEtiqueta(lb, `b = ${kit.num(s.b, 1)} cm`); lb.position.set(0, CY - R - 0.085, Z + 0.05);
      kit.cambiarEtiqueta(lh, `h = ${kit.num(M.h(s.b), 1)} cm`); lh.position.set(-R - 0.19, CY, Z + 0.05);
      ld.position.set(R + 0.16, CY + R * 0.78, Z + 0.05);
      // viga aserrada con las mismas medidas; sus cabezas muestran el trozo de la cara que le corresponde
      viga.scale.set(b, h, 1); vigaG.position.y = YV + h / 2;
      for (const cv of [cv1, cv2]) {
        cv.scale.set(b, h, 1);
        const uv = cv.geometry.attributes.uv, u0 = 0.5 - b / (4 * R), u1 = 0.5 + b / (4 * R), v0 = 0.5 - h / (4 * R), v1 = 0.5 + h / (4 * R);
        uv.setXY(0, u0, v1); uv.setXY(1, u1, v1); uv.setXY(2, u0, v0); uv.setXY(3, u1, v0); uv.needsUpdate = true;
      }
      kit.cambiarEtiqueta(lW, `W = ${kit.num(M.modulo(s.b), 0)} cm³`); lW.position.set(XV, YV + h + 0.32, 0.2);
      carro.position.y = y1;
    }

    const fijarB = (v) => { s.b = Math.min(38, Math.max(4, v)); s.cambio = true; };
    kit.arrastre(asa, g, { normal: [0, 0, 1], punto: [0, 0, Z], cursor: 'move', habilitado: est.habilitado, alMover: (p) => { s.tAsa = 1.2; fijarB(Math.abs(p.x) * 200); } });

    // ------------------------------------------------------------ gráfico y panel
    const graf = kit.grafico({
      f: (b) => M.modulo(b), x0: 0, x1: 40, y0: 0, y1: 4500, width: 1.3, height: 0.8,
      xTicks: [0, 5, 10, 15, 20, 25, 30, 35, 40], yTicks: [0, 1000, 2000, 3000, 4000], tickFmt: (v) => String(v), yTickFmt: (v) => kit.num(v, 0),
      xLabel: 'ancho b (cm)', yLabel: 'módulo W (cm³)', curveColor: 0xffb347,
    });
    graf.group.position.set(0.6, 1.05, 4.0); graf.group.rotation.y = -0.42;
    g.add(graf.group);
    const proxy = kit.malla(new THREE.PlaneGeometry(graf.width + 0.1, graf.height + 0.1), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false }), { x: graf.width / 2, y: graf.height / 2, z: 0.01, sombra: false, padre: graf.group });
    kit.arrastre(proxy, graf.group, { normal: [0, 0, 1], cursor: 'ew-resize', habilitado: est.habilitado, alMover: (p) => fijarB(graf.xFromLocal(p.x)) });

    function revelar() {
      graf.removePoint('max'); graf.removePoint('cuad');
      if (s.revelar) {
        const o = M.optimo(), c = M.cuadrada();
        graf.addPoint('max', o.b, o.modulo, { color: 0x6fe3a2, labelX: kit.num(o.b, 1), labelY: kit.num(o.modulo, 0) });
        graf.addPoint('cuad', c.b, c.modulo, { color: 0xdfe6ec, hollow: true });
      }
      s.cambio = true;
    }
    const opt = () => fijarB(M.optimo().b);
    const cuad = () => fijarB(M.cuadrada().b);
    const Wc = M.cuadrada().modulo;
    const panel = kit.panelEstandar({
      etiqueta: this.etiqueta, titulo: this.titulo,
      enunciado: 'Tronco de 40 cm de diámetro. La viga tiene ancho b y alto h, con su diagonal igual al diámetro. Su resistencia a la flexión es proporcional a W = b·h²/6.',
      ecuaciones: ['b² + h² = 40²   ⇒   h² = 1.600 − b²', 'W(b) = b·h²/6 = b(1.600 − b²)/6,   0 < b < 40'],
      lecturas: [
        { etiqueta: 'ancho b', valor: () => `${kit.num(s.b, 1)} cm`, color: '#ffb347' },
        { etiqueta: 'alto h', valor: () => `${kit.num(M.h(s.b), 1)} cm`, color: '#5cc8ff' },
        { etiqueta: 'módulo W', valor: () => `${kit.num(M.modulo(s.b), 0)} cm³`, color: '#6fe3a2', escala: 0.8 },
        { etiqueta: 'frente a la cuadrada', valor: () => `${kit.num((100 * M.modulo(s.b)) / Wc, 1)} %`, color: '#dfe6ec', escala: 0.8 },
      ],
      deslizadores: [{ etiqueta: 'Ancho de la viga b', min: 4, max: 38, paso: 0.1, get: () => s.b, set: (v) => fijarB(v), formato: (v) => `${kit.num(v, 1)} cm` }],
      botones: [
        { etiqueta: 'Ir al óptimo', accion: opt },
        { etiqueta: 'Escuadría cuadrada', accion: cuad },
        { etiqueta: 'Revelar solución', tipo: 'interruptor', get: () => s.revelar, set: (v) => { s.revelar = v; revelar(); } },
      ],
      pie: () => (s.revelar
        ? 'W′(b) = (1.600 − 3b²)/6 = 0 en b = 40/√3 ≈ 23,1 cm. Entonces h = 40·√(2/3) ≈ 32,7 cm, h/b = √2 y W ≈ 4.106 cm³. La escuadría cuadrada (28,3 × 28,3 cm) tiene más madera, pero resiste un 8 % menos: por eso las vigas se montan de canto.'
        : 'Una viga muy angosta o muy baja resiste poco. La resistencia crece con el ancho y con el cuadrado del alto, y la diagonal de la sección no puede pasar de 40 cm. Arrastra el punto naranja de la esquina, el gráfico o el deslizador.'),
      pieColor: () => (s.revelar ? kit.THEME.good : kit.THEME.dim),
    });
    panel.mesh.position.set(-1.35, 1.38, 4.2); panel.mesh.rotation.y = 0.5;
    g.add(panel.mesh);
    panel.register(kit.input, est.habilitado);

    construir(); graf.setMarker(s.b); s.cambio = false;
    let t = 0;
    return {
      paneles: [panel],
      radioSombra: 9,
      alturaCartel: 3.4,
      laminaVR: { angulo: 52 },
      vista: { escritorio: { camara: [1.35, 1.55, 4.4], objetivo: [0.15, 0.82, 1.5] }, vr: { pos: [0.45, 0, 3.75], yaw: 0 } },
      dom: [
        { tipo: 'rango', etiqueta: 'b', min: 4, max: 38, paso: 0.1, get: () => s.b, set: (v) => fijarB(v), formato: (v) => `${kit.num(v, 1)} cm` },
        { tipo: 'boton', etiqueta: 'Ir al óptimo', accion: opt },
        { tipo: 'boton', etiqueta: 'Escuadría cuadrada', accion: cuad },
        { tipo: 'interruptor', etiqueta: 'Revelar solución', get: () => s.revelar, set: (v) => { s.revelar = v; revelar(); } },
      ],
      actualizar(dt) {
        t += dt;
        if (s.cambio) { s.cambio = false; construir(); graf.setMarker(s.b); panel.invalidate(); }
        s.tAsa = Math.max(0, s.tAsa - dt);
        operador.mirar((t % 10) < 6 ? carro : ojoCara);
        operador.actualizar(dt);
        forestal.mirar(s.tAsa > 0 ? asa : (t % 8) < 5 ? ojoCara : ojoViga);
        forestal.actualizar(dt);
      },
    };
  },
};
