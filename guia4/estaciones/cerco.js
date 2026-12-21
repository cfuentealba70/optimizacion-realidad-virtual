// Problema complementario 2 (vinculado con el Ejercicio 2.2). Escalera más corta que pasa sobre un muro.
// Escena: patio de una casa de dos pisos con un muro de ladrillo de 2,7 m a 0,8 m de la fachada (un antejardín angosto).
// Para cambiar el vidrio de la ventana del segundo piso, la cuadrilla apoya una escalera extensible sobre el muro hasta
// la fachada. La fachada es el plano x = 0 (mira a −x); el borde del muro está en (−0,8; 2,7) y el pie de la escalera,
// a x metros del muro, en (−0,8 − x; 0). Se mira de perfil desde +z.
import { CERCO as M } from '../../src/math/guia4.js';

const PI = Math.PI;

export default {
  id: 'cerco',
  tipo: 'optimizacion',
  etiqueta: 'Problema complementario 2 · Optimización',
  titulo: 'Escalera sobre el muro',
  resumen: 'Vinculado con el Ejercicio 2.2: otra vez una escalera apoyada en una fachada, pero ahora debe pasar sobre un muro de 2,7 m de alto que está a 0,8 m de la casa. ¿A qué distancia del muro conviene poner el pie para que la escalera sea lo más corta posible? ¿Cuánto mide esa escalera y a qué altura toca la fachada?',

  crear(kit, est) {
    const { THREE } = kit;
    const g = est.grupo;
    const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
    const A = M.a, B = M.b;
    const s = { x: 3.2, revelar: false, triangulos: true, cambio: true, tAsa: 0 };
    const rev = new URLSearchParams(location.search).get('rev');
    if (rev && /x:([\d.]+)/.test(rev)) s.x = Math.min(4, Math.max(0.4, Number(RegExp.$1)));

    // ------------------------------------------------------------ materiales
    const estuco = kit.mat('plaster', { repeat: [3, 3], color: 0xeadfca, normalScale: 0.5 });
    const ladrillo = kit.mat('brick', { repeat: [4, 1.4], color: 0xd8b9a4, normalScale: 0.8 });
    const hormigon = kit.mat('concrete', { repeat: [2, 1], color: 0xcfcac0 });
    const baldosa = kit.mat('concrete', { repeat: [5, 5], color: 0xbab3a6, normalScale: 0.7 });
    baldosa.polygonOffset = true; baldosa.polygonOffsetFactor = -3; baldosa.polygonOffsetUnits = -3;
    const tierra = kit.mat('soil', { repeat: [3, 1], color: 0x8a7457 });
    tierra.polygonOffset = true; tierra.polygonOffsetFactor = -3; tierra.polygonOffsetUnits = -3;
    const tejas = kit.mat('ribbed', { repeat: [6, 1], color: 0x8e4a37, metalness: 0.1, roughness: 0.7 });
    const marcoMat = new THREE.MeshStandardMaterial({ color: 0xf4f4f0, roughness: 0.5 });
    const vidrio = new THREE.MeshStandardMaterial({ color: 0x2c3e4a, roughness: 0.06, metalness: 0.5, envMapIntensity: 1.6 });
    const alu = kit.mat('metal', { repeat: [1, 4], color: 0xeef1f3, metalness: 0.3, roughness: 0.38, normalScale: 0.15 });
    const goma = new THREE.MeshStandardMaterial({ color: 0x24272a, roughness: 0.85 });
    const hoja = new THREE.MeshStandardMaterial({ color: 0x4d7a3a, roughness: 0.85 });
    const basic = (c, o = {}) => new THREE.MeshBasicMaterial({ color: c, toneMapped: false, ...o });

    // ------------------------------------------------------------ suelo: patio embaldosado afuera, antejardín de tierra adentro
    kit.malla(new THREE.PlaneGeometry(11, 10), baldosa, { rx: -PI / 2, x: -B - 5.5, y: 0.01, z: -1, sombra: false, padre: g });
    kit.malla(new THREE.PlaneGeometry(B - 0.14, 9), tierra, { rx: -PI / 2, x: -(B - 0.14) / 2, y: 0.012, z: -1.5, sombra: false, padre: g });
    {
      // arbustos bajos del antejardín (no llegan a la escalera)
      const geo = new THREE.IcosahedronGeometry(0.32, 1), rnd = kit.mulberry32(7);
      const n = 7, arbustos = new THREE.InstancedMesh(geo, hoja, n), m = new THREE.Matrix4(), q = new THREE.Quaternion();
      for (let i = 0; i < n; i++) {
        const z = -5.6 + i * 1.25 + (rnd() - 0.5) * 0.3, e = 0.75 + rnd() * 0.5;
        if (Math.abs(z) < 0.6) { m.makeScale(0, 0, 0); arbustos.setMatrixAt(i, m); continue; }
        m.compose(V(-0.32, 0.24 * e, z), q.setFromEuler(new THREE.Euler(0, rnd() * 6, 0)), V(e, e * 0.85, e));
        arbustos.setMatrixAt(i, m);
      }
      arbustos.castShadow = true; arbustos.receiveShadow = true; g.add(arbustos);
    }

    // ------------------------------------------------------------ casa de dos pisos: fachada en x = 0
    const Z0 = -7, Z1 = 1.5, H_CASA = 6.4;
    {
      const casa = new THREE.Group(); g.add(casa);
      // Cada cara tiene su grupo, con el muro en x = 0 mirando a −x y z a lo largo del muro: así las ventanas y la puerta
      // se arman igual en las cuatro. En la lateral que da a quien mira (z = Z1), z local es x de la casa.
      const cara = (x, z, ry) => { const c = new THREE.Group(); c.position.set(x, 0, z); c.rotation.y = ry; casa.add(c); return c; };
      const frente = casa, lateral = cara(0, Z1, PI / 2), fondo = cara(7, 0, PI), costado = cara(0, Z0, -PI / 2);
      kit.caja(7, H_CASA, Z1 - Z0, estuco, { x: 3.5, y: H_CASA / 2, z: (Z0 + Z1) / 2, padre: casa });
      kit.caja(7.4, 0.12, Z1 - Z0 + 0.4, hormigon, { x: 3.5, y: 3.32, z: (Z0 + Z1) / 2, padre: casa });            // losa del segundo piso
      kit.caja(7.6, 0.18, Z1 - Z0 + 0.6, hormigon, { x: 3.4, y: H_CASA + 0.09, z: (Z0 + Z1) / 2, padre: casa });  // alero
      const techo = kit.caja(7.8, 0.08, Z1 - Z0 + 0.6, tejas, { x: 3.4, y: H_CASA + 0.75, z: (Z0 + Z1) / 2, padre: casa });
      techo.rotation.z = 0.2;
      kit.caja(0.05, 0.3, Z1 - Z0, hormigon, { x: -0.02, y: 0.15, z: (Z0 + Z1) / 2, padre: casa });                // zócalo
      // ventanas: dos por piso; la del segundo piso junto a la escalera tiene el vidrio trizado
      const ventana = (zc, y0, ancho, alto, trizado = false, casa = frente) => {
        kit.caja(0.04, alto, ancho, vidrio, { x: -0.005, y: y0 + alto / 2, z: zc, padre: casa });
        for (const [w, h, dz, dy] of [[0.07, alto + 0.07, -ancho / 2, 0], [0.07, alto + 0.07, ancho / 2, 0], [ancho + 0.07, 0.07, 0, -alto / 2], [ancho + 0.07, 0.07, 0, alto / 2], [0.04, alto, 0, 0]])
          kit.caja(0.07, h, w, marcoMat, { x: -0.03, y: y0 + alto / 2 + dy, z: zc + dz, padre: casa });
        kit.caja(0.12, 0.05, ancho + 0.2, hormigon, { x: -0.06, y: y0 - 0.05, z: zc, padre: casa });                // alféizar
        if (trizado) {
          const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d');
          x.strokeStyle = 'rgba(235,245,250,0.85)'; x.lineWidth = 2.2; const rnd = kit.mulberry32(5);
          for (let i = 0; i < 9; i++) { x.beginPath(); x.moveTo(150, 110); let px = 150, py = 110; const a = (i / 9) * 2 * PI + rnd(); for (let k = 0; k < 5; k++) { px += Math.cos(a + (rnd() - 0.5) * 0.6) * 26; py += Math.sin(a + (rnd() - 0.5) * 0.6) * 26; x.lineTo(px, py); } x.stroke(); }
          const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
          kit.malla(new THREE.PlaneGeometry(ancho / 2 - 0.03, alto - 0.04), new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false }), { x: -0.03, y: y0 + alto / 2, z: zc - ancho / 4, ry: -PI / 2, sombra: false, padre: casa });
        }
      };
      ventana(-1.05, 1.0, 1.3, 1.2); ventana(-4.6, 1.0, 1.3, 1.2);
      ventana(-1.05, 3.95, 1.3, 1.3, true); ventana(-4.6, 3.95, 1.3, 1.3);
      // las otras tres caras: ventanas, zócalo, puerta de servicio con su peldaño y su luz, y el equipo de aire
      for (const [c, largo, z0] of [[lateral, 7, 0], [fondo, Z1 - Z0, -Z1], [costado, 7, -7]])
        kit.caja(0.05, 0.3, largo, hormigon, { x: -0.02, y: 0.15, z: z0 + largo / 2, padre: c });
      ventana(2.0, 1.0, 1.3, 1.2, false, lateral); ventana(2.0, 3.95, 1.3, 1.3, false, lateral); ventana(5.3, 3.95, 1.3, 1.3, false, lateral);
      for (const zc of [1.05, 4.6]) { ventana(zc, 1.0, 1.3, 1.2, false, fondo); ventana(zc, 3.95, 1.3, 1.3, false, fondo); }
      ventana(-3.5, 1.3, 0.9, 0.8, false, costado); ventana(-3.5, 4.2, 0.9, 0.8, false, costado);
      {
        const zp = 5.3, hoja = kit.mat('wood', { repeat: [1, 2], color: 0x8a5a3c, roughness: 0.6 });
        kit.caja(0.05, 2.08, 0.9, hoja, { x: -0.01, y: 1.19, z: zp, padre: lateral });
        for (const dy of [0.62, 1.18, 1.74]) kit.caja(0.02, 0.4, 0.62, hoja, { x: -0.04, y: dy, z: zp, padre: lateral });        // tableros
        for (const [w, h, dz, dy] of [[0.08, 2.2, -0.49, 1.25], [0.08, 2.2, 0.49, 1.25], [1.06, 0.08, 0, 2.31]])
          kit.caja(0.09, h, w, marcoMat, { x: -0.03, y: dy, z: zp + dz, padre: lateral });
        kit.caja(0.06, 0.03, 0.13, alu, { x: -0.07, y: 1.12, z: zp + 0.33, padre: lateral });                                // manilla
        kit.caja(0.5, 0.15, 1.3, hormigon, { x: -0.25, y: 0.075, z: zp, padre: lateral });                                   // peldaño
        kit.caja(0.14, 0.1, 0.2, goma, { x: -0.09, y: 2.62, z: zp, padre: lateral });                                        // farol
        kit.caja(0.1, 0.16, 0.16, new THREE.MeshStandardMaterial({ color: 0xfff3d0, roughness: 0.4, emissive: 0xffe2a0, emissiveIntensity: 0.25 }), { x: -0.1, y: 2.5, z: zp, padre: lateral });
        // equipo exterior del aire acondicionado sobre sus escuadras, con la rejilla del ventilador
        const blanco = new THREE.MeshStandardMaterial({ color: 0xe6e6e0, roughness: 0.45, metalness: 0.2 });
        kit.caja(0.32, 0.56, 0.82, blanco, { x: -0.3, y: 0.62, z: -5.6, padre: costado });
        kit.cilindro(0.21, 0.21, 0.02, goma, { x: -0.47, y: 0.62, z: -5.7, rz: PI / 2, padre: costado, seg: 24 });
        for (const dz of [-0.3, 0.3]) kit.caja(0.4, 0.04, 0.04, alu, { x: -0.24, y: 0.32, z: -5.6 + dz, padre: costado });
        kit.cilindro(0.012, 0.012, 2.4, goma, { x: -0.03, y: 2.0, z: -5.25, padre: costado, seg: 8 });                       // cañería al segundo piso
      }
      // bajada de aguas lluvias en la esquina
      kit.cilindro(0.045, 0.045, H_CASA, new THREE.MeshStandardMaterial({ color: 0xdcdcd6, roughness: 0.5 }), { x: -0.07, y: H_CASA / 2, z: Z1 - 0.12, padre: casa });
    }

    // ------------------------------------------------------------ muro de ladrillo con albardilla: su borde exterior es (−B, A)
    {
      const e = 0.14, L = Z1 - Z0;
      kit.caja(e, A - 0.06, L, ladrillo, { x: -B + e / 2, y: (A - 0.06) / 2, z: (Z0 + Z1) / 2, padre: g });
      kit.caja(e, 0.06, L, hormigon, { x: -B + e / 2, y: A - 0.03, z: (Z0 + Z1) / 2, padre: g });
      for (const z of [Z0 + 0.15, -3.4, Z1 - 0.15]) {
        kit.caja(0.28, A + 0.12, 0.3, ladrillo, { x: -B + 0.14, y: (A + 0.12) / 2, z, padre: g });
        kit.caja(0.34, 0.06, 0.36, hormigon, { x: -B + 0.14, y: A + 0.15, z, padre: g });
      }
      // reja con candado que cierra el antejardín junto al último pilar: por eso la escalera debe pasar sobre el muro
      const fierro = new THREE.MeshStandardMaterial({ color: 0x2b3034, roughness: 0.55, metalness: 0.5 });
      const zr = Z1 - 0.08, x0 = -B + 0.28, x1 = -0.02, barras = [];
      for (let i = 0; i <= 7; i++) barras.push(new THREE.BoxGeometry(0.018, 2.0, 0.018).translate(x0 + ((x1 - x0) * i) / 7, 1.06, zr));
      for (const y of [0.12, 1.0, 2.02]) barras.push(new THREE.BoxGeometry(x1 - x0, 0.035, 0.03).translate((x0 + x1) / 2, y, zr));
      kit.malla(kit.mergeGeometries(barras), fierro, { padre: g });
      kit.caja(0.05, 0.08, 0.03, new THREE.MeshStandardMaterial({ color: 0xc9a227, metalness: 0.7, roughness: 0.35 }), { x: x0 + 0.06, y: 1.0, z: zr + 0.03, padre: g });
    }

    // ------------------------------------------------------------ escalera extensible de aluminio
    // Coordenadas propias: origen en el pie, +y a lo largo de la escalera, la cara inferior en x = 0 (toca el borde del muro)
    // y la escalera hacia −x. Tramo base apoyado en el muro; el tramo móvil corre por encima.
    const escalera = new THREE.Group(); g.add(escalera);
    const unitaria = new THREE.BoxGeometry(1, 1, 1); unitaria.translate(0, 0.5, 0);
    const largueros = [0, 1, 2, 3].map(() => kit.malla(unitaria, alu, { padre: escalera }));
    const MAXP = 64, peldanos = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.016, 0.016, 1, 8), alu, MAXP);
    peldanos.castShadow = true; escalera.add(peldanos);
    const zapatas = [-1, 1].map((sg) => kit.caja(0.09, 0.05, 0.07, goma, { x: -0.03, y: 0.0, z: sg * 0.23, padre: escalera }));
    const topes = [-1, 1].map(() => kit.caja(0.06, 0.06, 0.05, goma, { padre: escalera }));
    const manoD = new THREE.Object3D(), manoI = new THREE.Object3D(); escalera.add(manoD, manoI);
    const mP = new THREE.Matrix4(), qP = new THREE.Quaternion().setFromEuler(new THREE.Euler(PI / 2, 0, 0)), sP = V();
    function armarEscalera(L, u) {
      const S1 = Math.min(L, Math.max((L + 1) / 2, u + 0.45)), F0 = Math.max(0, S1 - 1.1);
      const secciones = [{ y0: 0, y1: S1, x: -0.0275, ancho: 0.46 }, { y0: F0, y1: L - 0.03, x: -0.085, ancho: 0.39 }];
      let n = 0;
      secciones.forEach((sc, i) => {
        for (let k = 0; k < 2; k++) {
          const m = largueros[2 * i + k], sg = k ? 1 : -1;
          m.position.set(sc.x, sc.y0, sg * sc.ancho / 2); m.scale.set(0.055, sc.y1 - sc.y0, 0.026);
          m.visible = L - F0 > 0.4 || i === 0;
        }
        for (let y = sc.y0 + 0.24; y < sc.y1 - 0.08 && n < MAXP; y += 0.28) {
          mP.compose(sP.set(sc.x, y, 0), qP, V(1, sc.ancho, 1)); peldanos.setMatrixAt(n++, mP);
        }
      });
      peldanos.count = n; peldanos.instanceMatrix.needsUpdate = true;
      topes.forEach((t, k) => t.position.set(-0.085, L - 0.03, (k ? 1 : -1) * 0.195));
      // manos del obrero: a la altura del pecho sobre los largueros del tramo base
      return S1;
    }

    // ------------------------------------------------------------ cotas, rótulos y triángulos semejantes
    const naranjo = basic(0xffb347), celeste = basic(0x5cc8ff), gris = basic(0xdfe6ec), verde = basic(0x6fe3a2), amarillo = basic(0xffd34d, { side: THREE.DoubleSide });
    const ZC = 0.55;
    const cotaX = kit.barra([0, 0, 0], [0, 1, 0], 0.022, naranjo), cotaY = kit.barra([0, 0, 0], [0, 1, 0], 0.022, celeste);
    const cotaU = kit.barra([0, 0, 0], [0, 1, 0], 0.02, verde), cotaV = kit.barra([0, 0, 0], [0, 1, 0], 0.02, basic(0xc9a7ff));
    for (const b of [cotaX, cotaY, cotaU, cotaV]) { b.castShadow = false; g.add(b); }
    const fija = (a, b) => { const m = kit.barra(a, b, 0.016, gris); m.castShadow = false; g.add(m); };
    fija([-B - 0.06, 0.02, ZC], [-B - 0.06, A, ZC]);
    fija([-B, A + 0.3, ZC], [0, A + 0.3, ZC]);
    const triMat = (c, o) => new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: o, depthWrite: false, side: THREE.DoubleSide, toneMapped: false });
    const triPos = new Float32Array(18), triGeo = new THREE.BufferGeometry();
    triGeo.setAttribute('position', new THREE.BufferAttribute(triPos, 3));
    triGeo.addGroup(0, 3, 0); triGeo.addGroup(3, 3, 1);
    const triangulos = new THREE.Mesh(triGeo, [triMat(0xffb347, 0.22), triMat(0x5cc8ff, 0.12)]);
    triangulos.frustumCulled = false; triangulos.renderOrder = 4; g.add(triangulos);
    const NA = 20, arcoPos = new Float32Array((NA + 1) * 6), arcoGeo = new THREE.BufferGeometry();
    arcoGeo.setAttribute('position', new THREE.BufferAttribute(arcoPos, 3));
    { const ia = []; for (let i = 0; i < NA; i++) { const a = 2 * i; ia.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } arcoGeo.setIndex(ia); }
    const arco = new THREE.Mesh(arcoGeo, amarillo); arco.frustumCulled = false; g.add(arco);
    const et = (t, c, fg = '#08202c', h = 0.3) => { const l = kit.etiqueta(t, h, { bg: c, color: fg }); g.add(l); return l; };
    const lx = et('x', '#ffb347', '#1a1206'), ly = et('y', '#5cc8ff'), lL = et('L', 'rgba(12,20,32,0.88)', '#ffffff', 0.34);
    const lu = et('u', '#6fe3a2', '#0b201b', 0.26), lv = et('v', '#c9a7ff', '#1b1030', 0.26), lt = et('θ', '#ffd34d', '#1a1206', 0.26);
    const la = et('a = 2,7 m', 'rgba(223,230,236,0.94)', '#16202a', 0.26), lb = et('b = 0,8 m', 'rgba(223,230,236,0.94)', '#16202a', 0.26);
    la.position.set(-B - 0.42, A * 0.82, ZC); lb.position.set(-B / 2, A + 0.52, ZC + 0.1);

    // esfera naranja en el pie: se arrastra por el patio
    const asa = kit.malla(new THREE.SphereGeometry(0.1, 20, 14), new THREE.MeshStandardMaterial({ color: 0xff8a1f, emissive: 0x7a3a00, emissiveIntensity: 0.6, roughness: 0.4 }), { padre: g, sombra: false });
    kit.arrastre(asa, g, {
      normal: [0, 1, 0], punto: [0, 0.1, 0], cursor: 'ew-resize', habilitado: est.habilitado,
      alMover: (p) => { s.tAsa = 1.2; fijarX(-B - p.x); },
    });
    function fijarX(x) {
      const n = Math.min(4, Math.max(0.4, Math.round(x * 100) / 100));
      if (n !== s.x) { s.x = n; s.cambio = true; }
    }

    // ------------------------------------------------------------ personas
    const obrero = kit.persona({ avatar: 'Construction_Male_03', preset: 'obrero', semilla: 44, barba: 'bigote', guantes: '#7a5f3c', colorSuperior: '#45563f', padre: g });
    obrero.posar({ ...kit.POSES.reposo(), dedosD: 0.9, dedosI: 0.9 }).transicion(0.01);
    const vD = V(), vI = V();
    obrero.alcanzar('D', vD); obrero.alcanzar('I', vI);
    const ingeniera = kit.persona({ avatar: 'Female_Adult_04', preset: 'ingeniera', semilla: 12, padre: g, x: -4.9, z: 2.3, ry: 2.2, piel: kit.PIELES[2] });
    ingeniera.posar('tableta').transicion(0.01);
    kit.tableta(ingeniera, { padre: g });
    const ojoCima = new THREE.Object3D(); g.add(ojoCima);

    function construir() {
      const x = s.x, Y = M.altura(x), L = M.largo(x), u = M.u(x), th = M.angulo(x), xp = -B - x;
      escalera.position.set(xp, 0, 0);
      escalera.rotation.set(0, 0, -Math.atan2(B + x, Y));
      armarEscalera(L, u);
      // el obrero sujeta el larguero de atrás del tramo base, parado al costado del pie
      manoD.position.set(-0.03, 1.32 / Math.sin(th), -0.25); manoI.position.set(-0.03, 0.98 / Math.sin(th), -0.25);
      obrero.grupo.position.set(xp + 1.1 / Math.tan(th) - 0.12, 0, -0.66); obrero.grupo.rotation.y = 0.45;
      ojoCima.position.set(-0.05, Y, 0);
      // cotas
      kit.moverBarra(cotaX, [xp, 0.03, ZC], [-B, 0.03, ZC]);
      kit.moverBarra(cotaY, [-0.05, 0.02, ZC], [-0.05, Y, ZC]);
      const dx = (B + x) / L, dy = Y / L, off = 0.16;   // cotas de u y v paralelas a la escalera, un poco por debajo
      kit.moverBarra(cotaU, [xp + off * dy, -off * dx + 0.02, ZC], [-B + off * dy, A - off * dx, ZC]);
      kit.moverBarra(cotaV, [-B + off * dy, A - off * dx, ZC], [off * dy - 0.03, Y - off * dx, ZC]);
      triPos.set([xp, 0, 0.3, -B, 0, 0.3, -B, A, 0.3, xp, 0, 0.28, 0, 0, 0.28, 0, Y, 0.28]);
      triGeo.attributes.position.needsUpdate = true;
      triangulos.visible = s.triangulos;
      for (let i = 0; i <= NA; i++) {
        const a = (th * i) / NA, c = Math.cos(a), sn = Math.sin(a);
        arcoPos.set([xp + 0.55 * c, 0.55 * sn, ZC, xp + 0.62 * c, 0.62 * sn, ZC], i * 6);
      }
      arcoGeo.attributes.position.needsUpdate = true;
      kit.cambiarEtiqueta(lx, `x = ${kit.num(x, 2)} m`); lx.position.set((xp - B) / 2, 0.2, ZC + 0.4);
      kit.cambiarEtiqueta(ly, `y = ${kit.num(Y, 2)} m`); ly.position.set(-0.3, Y + 0.38, ZC);
      kit.cambiarEtiqueta(lL, `L = ${kit.num(L, 2)} m`); lL.position.set(xp + (B + x) * 0.62 - 0.62 * dy, Y * 0.62 + 0.62 * dx, ZC);
      kit.cambiarEtiqueta(lu, `u = ${kit.num(u, 2)}`); lu.position.set((xp - B) / 2 - 0.5 * dy, A / 2 + 0.5 * dx, ZC + 0.05);
      kit.cambiarEtiqueta(lv, `v = ${kit.num(L - u, 2)}`); lv.position.set(-B / 2 - 0.5 * dy, (A + Y) / 2 + 0.5 * dx, ZC + 0.05);
      lv.visible = Y - A > 0.4;
      kit.cambiarEtiqueta(lt, `θ = ${kit.num((th * 180) / PI, 1)}°`); lt.position.set(xp + 1.25 * Math.cos(th / 2) + 0.2, 1.0 * Math.sin(th / 2) + 0.12, ZC);
      asa.position.set(xp - 0.02, 0.1, 0.36);
    }

    // ------------------------------------------------------------ gráfico y panel
    const graf = kit.grafico({
      f: (x) => M.largo(x), x0: 0.4, x1: 4, y0: 4, y1: 9, width: 1.3, height: 0.8,
      xTicks: [0.5, 1, 1.5, 2, 2.5, 3, 3.5, 4], yTicks: [4, 5, 6, 7, 8, 9], tickFmt: (v) => kit.num(v, 1), yTickFmt: (v) => String(v),
      xLabel: 'distancia x del pie al muro (m)', yLabel: 'largo L (m)', curveColor: 0xffb347,
    });
    graf.group.position.set(0.6, 1.05, 5.0); graf.group.rotation.y = -0.42;
    g.add(graf.group);
    {
      const guia = kit.dashedLine(graf.toLocal(0.4, 5, 0.002), graf.toLocal(4, 5, 0.002), { color: 0x9fb3c8, radius: 0.0028, dash: 0.03, gap: 0.016 });
      guia.renderOrder = 6; graf.group.add(guia);
      const l = kit.createLabel('escalera de 5 m', { size: 0.032, color: '#16202a', bg: '#dfe6ec', weight: 700 });
      l.position.copy(graf.toLocal(3.35, 5, 0.004)).add(V(0, 0.032, 0)); graf.group.add(l);
    }
    const proxy = kit.malla(new THREE.PlaneGeometry(graf.width + 0.1, graf.height + 0.1), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false }), { x: graf.width / 2, y: graf.height / 2, z: 0.01, sombra: false, padre: graf.group });
    kit.arrastre(proxy, graf.group, { normal: [0, 0, 1], cursor: 'ew-resize', habilitado: est.habilitado, alMover: (p) => fijarX(graf.xFromLocal(p.x)) });

    function revelar() {
      graf.removePoint('min');
      if (s.revelar) { const o = M.optimo(); graf.addPoint('min', o.x, o.largo, { color: 0x6fe3a2, labelX: '1,8', labelY: '4,69' }); }
      s.cambio = true;
    }
    const opt = () => fijarX(M.optimo().x);
    const triang = () => { s.triangulos = !s.triangulos; s.cambio = true; };
    const panel = kit.panelEstandar({
      etiqueta: this.etiqueta, titulo: this.titulo,
      enunciado: 'Muro de 2,7 m a 0,8 m de la fachada. La escalera pasa sobre el borde del muro y se apoya en la casa. El pie queda a x m del muro.',
      ecuaciones: ['L(x, u) = u + v,   u = √(x² + 2,7²),   v/0,8 = u/x', 'L(x) = (1 + 0,8/x)·√(x² + 7,29),   x > 0'],
      lecturas: [
        { etiqueta: 'distancia x', valor: () => `${kit.num(s.x, 2)} m`, color: '#ffb347' },
        { etiqueta: 'altura en la fachada', valor: () => `${kit.num(M.altura(s.x), 2)} m`, color: '#5cc8ff', escala: 0.8 },
        { etiqueta: 'ángulo θ', valor: () => `${kit.num((M.angulo(s.x) * 180) / PI, 1)}°`, color: '#ffd34d' },
        { etiqueta: 'largo L', valor: () => `${kit.num(M.largo(s.x), 2)} m`, color: '#6fe3a2', escala: 0.74 },
      ],
      deslizadores: [{ etiqueta: 'Distancia del pie al muro x', min: 0.4, max: 4, paso: 0.01, get: () => s.x, set: (v) => fijarX(v), formato: (v) => `${kit.num(v, 2)} m` }],
      botones: [
        { etiqueta: 'Ir al óptimo', accion: opt },
        { etiqueta: 'Triángulos semejantes', tipo: 'interruptor', get: () => s.triangulos, set: triang },
        { etiqueta: 'Revelar solución', tipo: 'interruptor', get: () => s.revelar, set: (v) => { s.revelar = v; revelar(); } },
      ],
      pie: () => (s.revelar
        ? 'L′(x) = (x³ − 5,832)/(x²·√(x² + 7,29)) = 0 en x = ∛(2,7²·0,8) = 1,8 m. Entonces L ≈ 4,69 m, la escalera toca la fachada a 3,9 m y forma 56,3° con el suelo (tan θ = 1,5). L′ < 0 antes y L′ > 0 después: es el mínimo absoluto. Una escalera de 4,5 m no alcanza.'
        : 'Cerca del muro la escalera queda casi vertical y muy alta; lejos, casi tendida. Por triángulos semejantes v/0,8 = u/x. Arrastra la esfera naranja del pie, el gráfico o el deslizador.'),
      pieColor: () => (s.revelar ? kit.THEME.good : kit.THEME.dim),
    });
    panel.mesh.position.set(-1.35, 1.38, 5.2); panel.mesh.rotation.y = 0.5;
    g.add(panel.mesh);
    panel.register(kit.input, est.habilitado);

    construir(); graf.setMarker(s.x); s.cambio = false;
    let t = 0;
    return {
      paneles: [panel],
      radioSombra: 10,
      alturaCartel: 8.2,
      laminaVR: { angulo: 52 },
      vista: { escritorio: { camara: [-3.9, 2.7, 8.6], objetivo: [-1.2, 2.2, 0] }, vr: { pos: [-1.7, 0, 7.2], yaw: 0 } },
      dom: [
        { tipo: 'rango', etiqueta: 'x', min: 0.4, max: 4, paso: 0.01, get: () => s.x, set: (v) => fijarX(v), formato: (v) => `${kit.num(v, 2)} m` },
        { tipo: 'boton', etiqueta: 'Ir al óptimo', accion: opt },
        { tipo: 'interruptor', etiqueta: 'Triángulos semejantes', get: () => s.triangulos, set: triang },
        { tipo: 'interruptor', etiqueta: 'Revelar solución', get: () => s.revelar, set: (v) => { s.revelar = v; revelar(); } },
      ],
      actualizar(dt) {
        t += dt;
        if (s.cambio) { s.cambio = false; construir(); graf.setMarker(s.x); panel.invalidate(); }
        s.tAsa = Math.max(0, s.tAsa - dt);
        escalera.updateWorldMatrix(true, true);
        manoD.getWorldPosition(vD); manoI.getWorldPosition(vI);
        obrero.mirar(s.tAsa > 0 ? asa : (t % 8) < 5 ? ojoCima : ingeniera.huesos.cabeza);
        obrero.actualizar(dt);
        ingeniera.mirar((t % 7) < 4 ? ojoCima : obrero.huesos.cabeza);
        ingeniera.actualizar(dt);
      },
    };
  },
};
