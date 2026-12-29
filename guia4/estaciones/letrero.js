// Problema complementario 8 (vinculado con el Ejercicio 1.6 y el Problema complementario 4). Desde dónde se ve mejor el letrero de la obra.
// El letrero mide 3 m de alto y su borde inferior queda 2,4 m sobre los ojos de quien lo mira (ojos a 1,6 m; letrero de 4 a
// 7 m). A x m del pie: θ(x) = arctan(5,4/x) − arctan(2,4/x), máximo en x = √(2,4·5,4) = 3,6 m, con tan θ = 5/12 (θ ≈ 22,6°).
// Escena: letrero de 6 × 3 m sobre dos perfiles de acero, a la orilla del camino de acceso. Una persona se para en el camino
// a x m del pie del letrero; desde sus ojos salen las visuales a los dos bordes y el ángulo θ que encierran.
import { LETRERO as M } from '../../src/math/guia4.js';
import { materialFoto, cajaMetros } from '../texturas.js';
import { ponerObjeto } from '../objetos.js';

const PI = Math.PI;
const Y0 = M.ojo + M.a, Y1 = Y0 + M.b; // bordes del letrero: 4 y 7 m
const XP = -0.7;                       // la persona y las visuales van un poco a la izquierda del centro

export default {
  id: 'letrero',
  tipo: 'optimizacion',
  etiqueta: 'Problema complementario 8 · Optimización',
  titulo: 'Mejor vista del letrero',
  resumen: 'Vinculado con el Ejercicio 1.6 y con el Problema complementario 4: un ángulo de visión, ahora para maximizarlo. El letrero de la obra, junto al camino de acceso, mide 3 m de alto y su borde inferior queda 2,4 m sobre los ojos de quien lo mira. Muy cerca se ve de canto y muy lejos se ve pequeño. ¿A qué distancia del pie del letrero el ángulo de visión es el mayor?',

  crear(kit, est) {
    const { THREE } = kit;
    const g = est.grupo;
    const s = { x: 9, revelar: false, cambio: true, tAsa: 0 };
    const basic = (c, o = {}) => new THREE.MeshBasicMaterial({ color: c, toneMapped: false, ...o });

    // ------------------------------------------------------------ suelo, fundaciones y perfiles
    const ripio = kit.mat('gravel', { repeat: [4, 2], color: 0xb8ae9c, normalScale: 0.5 });
    ripio.polygonOffset = true; ripio.polygonOffsetFactor = -3; ripio.polygonOffsetUnits = -3;
    kit.parcheSuelo(8, 3.4, ripio, { x: 0, z: -0.3, semilla: 41, padre: g });
    const hormigon = kit.mat('concrete', { repeat: [1, 1], color: 0xc4beb3 });
    const pintura = new THREE.MeshStandardMaterial({ color: 0x2c3a46, metalness: 0.5, roughness: 0.5 });
    {
      const p = [], f = [];
      for (const sx of [-1, 1]) {
        const x = sx * 2.2;
        f.push(new THREE.BoxGeometry(0.7, 0.25, 0.7).translate(x, 0.1, -0.15));
        // perfil H: alma y dos alas
        p.push(new THREE.BoxGeometry(0.012, Y1 + 0.15, 0.2).translate(x, (Y1 + 0.15) / 2, -0.15));
        for (const dx of [-0.1, 0.1]) p.push(new THREE.BoxGeometry(0.014, Y1 + 0.15, 0.2).rotateY(PI / 2).translate(x, (Y1 + 0.15) / 2, -0.15 + dx));
        // puntal trasero
        const pu = new THREE.BoxGeometry(0.1, 4.6, 0.1); pu.rotateX(-0.42); pu.translate(x, 2.1, -1.1);
        p.push(pu);
        f.push(new THREE.BoxGeometry(0.5, 0.2, 0.5).translate(x, 0.08, -2.0));
      }
      kit.malla(kit.mergeGeometries(f), hormigon, { padre: g });
      kit.malla(kit.mergeGeometries(p), pintura, { padre: g });
      // bastidor de canales detrás del tablero
      const b = [];
      for (const y of [Y0 + 0.15, (Y0 + Y1) / 2, Y1 - 0.15]) b.push(new THREE.BoxGeometry(6.0, 0.1, 0.06).translate(0, y, -0.1));
      kit.malla(kit.mergeGeometries(b), pintura, { padre: g });
    }
    // tablero: terciado fotografiado atrás y la gráfica impresa adelante
    {
      const lienzo = document.createElement('canvas'); lienzo.width = 2048; lienzo.height = 1024;
      const x = lienzo.getContext('2d');
      x.fillStyle = '#f4f2ec'; x.fillRect(0, 0, 2048, 1024);
      x.fillStyle = '#163d6b'; x.fillRect(0, 0, 2048, 190);
      x.fillStyle = '#f2b705'; x.fillRect(0, 190, 2048, 26);
      x.fillStyle = '#ffffff'; x.font = kit.font(112, 800); x.textAlign = 'left'; x.textBaseline = 'middle';
      x.fillText('OBRA EN CONSTRUCCIÓN', 70, 98);
      x.fillStyle = '#163d6b'; x.font = kit.font(118, 800); x.fillText('Edificio de talleres', 70, 330);
      x.fillText('y laboratorios', 70, 460);
      x.fillStyle = '#33404c'; x.font = kit.font(58, 500);
      x.fillText('Superficie: 4.850 m²', 70, 600); x.fillText('Plazo: 540 días', 70, 680); x.fillText('Inicio: marzo de 2026', 70, 760);
      // pictogramas de seguridad
      const picto = (cx, cy, dibujo) => { x.fillStyle = '#1f5fae'; x.beginPath(); x.arc(cx, cy, 78, 0, 2 * PI); x.fill(); x.save(); x.translate(cx, cy); x.fillStyle = '#ffffff'; x.beginPath(); dibujo(); x.fill(); x.restore(); };
      // casco, chaleco y bota, dibujados
      picto(1320, 640, () => { x.arc(0, 14, 44, PI, 0); x.rect(-58, 10, 116, 14); });
      picto(1520, 640, () => { x.moveTo(-36, -44); x.lineTo(-14, -44); x.lineTo(0, -20); x.lineTo(14, -44); x.lineTo(36, -44); x.lineTo(40, 46); x.lineTo(-40, 46); x.closePath(); });
      picto(1720, 640, () => { x.moveTo(-26, -48); x.lineTo(10, -48); x.lineTo(10, 14); x.lineTo(46, 22); x.lineTo(46, 44); x.lineTo(-26, 44); x.closePath(); });
      x.fillStyle = '#33404c'; x.font = kit.font(44, 600); x.textAlign = 'center';
      x.fillText('Uso obligatorio de casco,', 1520, 768); x.fillText('chaleco y calzado de seguridad', 1520, 824);
      x.textAlign = 'left';
      x.fillStyle = '#163d6b'; x.fillRect(0, 880, 2048, 144);
      x.fillStyle = '#ffffff'; x.font = kit.font(54, 700); x.fillText('DeriVR · problemas de Cálculo en una variable', 70, 952);
      // desgaste: polvo en el borde inferior
      const gr = x.createLinearGradient(0, 760, 0, 1024); gr.addColorStop(0, 'rgba(120,100,70,0)'); gr.addColorStop(1, 'rgba(120,100,70,0.18)');
      x.fillStyle = gr; x.fillRect(0, 760, 2048, 264);
      const t = new THREE.CanvasTexture(lienzo); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
      const frente = new THREE.MeshStandardMaterial({ map: t, roughness: 0.6 });
      const atras = materialFoto('plywood', { color: 0xd8d0c4 });
      const tablero = new THREE.Mesh(cajaMetros(6, M.b, 0.04), [atras, atras, atras, atras, frente, atras]);
      // la cara +z lleva la gráfica completa (sus UV van de 0 a 1)
      const uv = tablero.geometry.attributes.uv; for (let i = 16; i < 20; i++) uv.setXY(i, uv.getX(i) / 6, uv.getY(i) / M.b);
      tablero.position.set(0, (Y0 + Y1) / 2, 0); tablero.castShadow = tablero.receiveShadow = true; g.add(tablero);
      // focos sobre el letrero
      ponerObjeto('security_light', [[-1.6, Y1 + 0.32, 0.05, 0, 1], [1.6, Y1 + 0.32, 0.05, 0, 1]], { padre: g });
    }

    // ------------------------------------------------------------ persona que mira el letrero
    const persona = kit.persona({ avatar: 'Male_Adult_08', preset: 'civil', semilla: 37, padre: g, x: XP, z: s.x, ry: PI });
    persona.posar('reposo').transicion(0.01);
    const centroLetrero = new THREE.Object3D(); centroLetrero.position.set(0, (Y0 + Y1) / 2, 0); g.add(centroLetrero);
    const disco = kit.malla(new THREE.RingGeometry(0.32, 0.42, 40), basic(0xff8c1a, { side: THREE.DoubleSide, transparent: true, opacity: 0.9 }), { rx: -PI / 2, y: 0.06, padre: g, sombra: false });

    // ------------------------------------------------------------ visuales, cuña y ángulo
    const visualA = kit.barra([0, 0, 0], [0, 1, 0], 0.018, basic(0xff6b6b)); visualA.castShadow = false; g.add(visualA);
    const visualB = kit.barra([0, 0, 0], [0, 1, 0], 0.018, basic(0xffd34d)); visualB.castShadow = false; g.add(visualB);
    const cotaX = kit.barra([0, 0, 0], [0, 1, 0], 0.03, basic(0xffb347)); cotaX.castShadow = false; g.add(cotaX);
    const triPos = new Float32Array(9), triGeo = new THREE.BufferGeometry(); triGeo.setAttribute('position', new THREE.BufferAttribute(triPos, 3));
    const tri = new THREE.Mesh(triGeo, new THREE.MeshBasicMaterial({ color: 0x6fe3a2, transparent: true, opacity: 0.18, depthWrite: false, side: THREE.DoubleSide, toneMapped: false }));
    tri.frustumCulled = false; tri.renderOrder = 4; g.add(tri);
    const NA = 20, arcoPos = new Float32Array((NA + 1) * 6), arcoGeo = new THREE.BufferGeometry();
    arcoGeo.setAttribute('position', new THREE.BufferAttribute(arcoPos, 3));
    { const ia = []; for (let i = 0; i < NA; i++) { const a = 2 * i; ia.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } arcoGeo.setIndex(ia); }
    const arco = new THREE.Mesh(arcoGeo, basic(0x6fe3a2, { side: THREE.DoubleSide })); arco.frustumCulled = false; g.add(arco);
    const et = (t, c, fg = '#08202c', alto = 0.42) => { const l = kit.etiqueta(t, alto, { bg: c, color: fg }); g.add(l); return l; };
    const lx = et('x', '#ffb347', '#1a1206'), lt = et('θ', '#6fe3a2', '#0b201b', 0.4);
    const la = et('2,4 m sobre los ojos', 'rgba(12,20,32,0.86)', '#ffffff', 0.32); la.position.set(-4.75, 2.15, 0.2);
    const lb = et('letrero de 3 m', 'rgba(12,20,32,0.86)', '#ffffff', 0.32); lb.position.set(-4.4, (Y0 + Y1) / 2, 0.2);
    const cotas = [];
    for (const [y0, y1, c] of [[M.ojo, Y0, 0xffd34d], [Y0, Y1, 0xff6b6b]]) { const b = kit.barra([-3.15, y0, 0.15], [-3.15, y1, 0.15], 0.025, basic(c)); b.castShadow = false; g.add(b); cotas.push(b); }
    const nivelOjo = kit.barra([-3.15, M.ojo, 0.15], [XP, M.ojo, 0.15], 0.008, basic(0xdfe6ec, { transparent: true, opacity: 0.6 })); nivelOjo.castShadow = false; g.add(nivelOjo);

    function construir() {
      const x = s.x, ojo = new THREE.Vector3(XP, M.ojo, x);
      persona.grupo.position.z = x;
      disco.position.set(XP, 0.06, x);
      const dirA = new THREE.Vector3(XP, Y1, 0).sub(ojo).normalize(), dirB = new THREE.Vector3(XP, Y0, 0).sub(ojo).normalize();
      const o0 = ojo.clone().add(new THREE.Vector3(0, 0, -0.18));
      kit.moverBarra(visualA, o0.toArray(), [XP, Y1, 0.03]);
      kit.moverBarra(visualB, o0.toArray(), [XP, Y0, 0.03]);
      triPos.set([o0.x, o0.y, o0.z, XP, Y0, 0.03, XP, Y1, 0.03]); triGeo.attributes.position.needsUpdate = true;
      const r0 = Math.min(1.4, x * 0.45), r1 = r0 + 0.08, aA = Math.atan2(dirA.y, -dirA.z), aB = Math.atan2(dirB.y, -dirB.z);
      for (let i = 0; i <= NA; i++) {
        const a = aB + ((aA - aB) * i) / NA, c = Math.cos(a), sn = Math.sin(a);
        arcoPos.set([XP, o0.y + r0 * sn, o0.z - r0 * c, XP, o0.y + r1 * sn, o0.z - r1 * c], i * 6);
      }
      arcoGeo.attributes.position.needsUpdate = true;
      kit.moverBarra(cotaX, [XP + 0.55, 0.07, 0], [XP + 0.55, 0.07, x]);
      kit.cambiarEtiqueta(lx, `x = ${kit.num(x, 2)} m`); lx.position.set(XP + 1.35, 0.45, x / 2);
      const am = (aA + aB) / 2;
      kit.cambiarEtiqueta(lt, `θ = ${kit.num((M.angulo(x) * 180) / PI, 1)}°`); lt.position.set(XP + 0.5, o0.y + (r1 + 0.5) * Math.sin(am), o0.z - (r1 + 0.5) * Math.cos(am));
    }

    const fijarX = (v) => { s.x = Math.min(15, Math.max(0.6, v)); s.cambio = true; };
    kit.arrastre(disco, g, { normal: [0, 1, 0], punto: [0, 0.06, 0], cursor: 'move', habilitado: est.habilitado, alMover: (p) => { s.tAsa = 1.2; fijarX(p.z); } });

    // ------------------------------------------------------------ gráfico y panel
    const grados = (x) => (M.angulo(x) * 180) / PI;
    const graf = kit.grafico({
      f: grados, x0: 0, x1: 15, y0: 0, y1: 25, width: 1.3, height: 0.8,
      xTicks: [0, 3, 6, 9, 12, 15], yTicks: [0, 5, 10, 15, 20, 25], tickFmt: (v) => String(v), yTickFmt: (v) => String(v),
      xLabel: 'distancia x (m)', yLabel: 'ángulo θ (°)', curveColor: 0xffb347,
    });
    graf.group.position.set(0.6, 1.05, 12); graf.group.rotation.y = -0.42;
    g.add(graf.group);
    const proxy = kit.malla(new THREE.PlaneGeometry(graf.width + 0.1, graf.height + 0.1), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false }), { x: graf.width / 2, y: graf.height / 2, z: 0.01, sombra: false, padre: graf.group });
    kit.arrastre(proxy, graf.group, { normal: [0, 0, 1], cursor: 'ew-resize', habilitado: est.habilitado, alMover: (p) => fijarX(graf.xFromLocal(p.x)) });

    function revelar() {
      graf.removePoint('max');
      if (s.revelar) { const o = M.optimo(); graf.addPoint('max', o.x, grados(o.x), { color: 0x6fe3a2, labelX: kit.num(o.x, 1), labelY: `${kit.num(grados(o.x), 1)}°` }); }
      s.cambio = true;
    }
    const opt = () => fijarX(M.optimo().x);
    const panel = kit.panelEstandar({
      etiqueta: this.etiqueta, titulo: this.titulo,
      enunciado: 'El letrero va de 4 a 7 m de altura y los ojos de la persona están a 1,6 m: el borde inferior queda 2,4 m y el superior 5,4 m sobre ellos. La persona está a x m del pie.',
      ecuaciones: ['θ(x) = arctan(5,4/x) − arctan(2,4/x),   x > 0', 'θ′(x) = 2,4/(x² + 5,76) − 5,4/(x² + 29,16)'],
      lecturas: [
        { etiqueta: 'distancia x', valor: () => `${kit.num(s.x, 2)} m`, color: '#ffb347' },
        { etiqueta: 'al borde superior', valor: () => `${kit.num((Math.atan(5.4 / s.x) * 180) / PI, 1)}°`, color: '#ff6b6b', escala: 0.8 },
        { etiqueta: 'al borde inferior', valor: () => `${kit.num((Math.atan(2.4 / s.x) * 180) / PI, 1)}°`, color: '#ffd34d', escala: 0.8 },
        { etiqueta: 'ángulo θ', valor: () => `${kit.num(grados(s.x), 2)}°`, color: '#6fe3a2' },
      ],
      deslizadores: [{ etiqueta: 'Distancia al pie del letrero x', min: 0.6, max: 15, paso: 0.05, get: () => s.x, set: (v) => fijarX(v), formato: (v) => `${kit.num(v, 2)} m` }],
      botones: [
        { etiqueta: 'Ir al óptimo', accion: opt },
        { etiqueta: 'Revelar solución', tipo: 'interruptor', get: () => s.revelar, set: (v) => { s.revelar = v; revelar(); } },
      ],
      pie: () => (s.revelar
        ? 'θ′(x) = 0 cuando 2,4(x² + 29,16) = 5,4(x² + 5,76), es decir, x² = 2,4·5,4 = 12,96 y x = 3,6 m. Ahí tan θ = (1,5 − 2/3)/(1 + 1) = 5/12 y θ ≈ 22,6°. La mejor distancia es la media geométrica de 2,4 y 5,4.'
        : 'Junto al pie, el letrero queda casi encima y se ve de canto; lejos, se ve pequeño. Arrastra el disco naranja a los pies de la persona, el gráfico o el deslizador.'),
      pieColor: () => (s.revelar ? kit.THEME.good : kit.THEME.dim),
    });
    panel.mesh.position.set(-1.35, 1.38, 12); panel.mesh.rotation.y = 0.5;
    g.add(panel.mesh);
    panel.register(kit.input, est.habilitado);

    construir(); graf.setMarker(s.x); s.cambio = false;
    let t = 0;
    return {
      paneles: [panel],
      radioSombra: 11,
      alturaCartel: 8.6,
      laminaVR: { angulo: 54, altura: 1.1 },
      vista: { escritorio: { camara: [8.6, 3.6, 15.5], objetivo: [-0.6, 3.4, 3.5] }, vr: { pos: [4.4, 0, 11.5], yaw: 0.36 } },
      dom: [
        { tipo: 'rango', etiqueta: 'x', min: 0.6, max: 15, paso: 0.05, get: () => s.x, set: (v) => fijarX(v), formato: (v) => `${kit.num(v, 2)} m` },
        { tipo: 'boton', etiqueta: 'Ir al óptimo', accion: opt },
        { tipo: 'interruptor', etiqueta: 'Revelar solución', get: () => s.revelar, set: (v) => { s.revelar = v; revelar(); } },
      ],
      actualizar(dt) {
        t += dt;
        if (s.cambio) { s.cambio = false; construir(); graf.setMarker(s.x); panel.invalidate(); }
        s.tAsa = Math.max(0, s.tAsa - dt);
        persona.mirar(centroLetrero);
        persona.actualizar(dt);
      },
    };
  },
};
