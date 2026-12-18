// Entrada unificada: ratón o dedo en el escritorio y mandos/manos en realidad virtual.
// Todo funciona con rayos. Los objetos interactivos se registran con manejadores.
import * as THREE from 'three';

const _o = new THREE.Vector3();
const _d = new THREE.Vector3();
const _q = new THREE.Quaternion();
const _ndc = new THREE.Vector2();

export function createInput({ renderer, camera, rig, domElement, orbit }) {
  const raycaster = new THREE.Raycaster();
  raycaster.far = 20000;
  const items = [];
  const pointers = [];
  let onCursor = null;
  // Vistas de escritorio: si se definen, el lienzo se reparte en rectángulos con su propia cámara y sus capas
  // ([{ rect: { left, top, width, height } en píxeles de la ventana, camera, mascara }]).
  let vistas = null;
  let mascaraXR = 0xffffffff;

  function itemOf(obj) {
    let o = obj;
    while (o) {
      const it = items.find((i) => i.object === o);
      if (it) return it;
      o = o.parent;
    }
    return null;
  }

  function pick(p) {
    const targets = [];
    for (const it of items) if (it.enabled === undefined || (typeof it.enabled === 'function' ? it.enabled() : it.enabled)) targets.push(it.object);
    if (!targets.length) return null;
    raycaster.layers.mask = p.kind === 'mouse' ? (p.vista?.mascara ?? 0xffffffff) : mascaraXR;
    raycaster.set(p.origin, p.dir);
    const hits = raycaster.intersectObjects(targets, true);
    for (const h of hits) {
      const it = itemOf(h.object);
      if (it) return { item: it, hit: h };
    }
    return null;
  }

  function makePointer(kind, extra = {}) {
    const p = {
      kind, origin: new THREE.Vector3(), dir: new THREE.Vector3(0, 0, -1), ray: new THREE.Ray(),
      hover: null, hit: null, captured: null, down: false, active: kind === 'mouse', ...extra,
    };
    pointers.push(p);
    return p;
  }

  function pressStart(p) {
    p.down = true;
    const r = pick(p);
    if (r) {
      p.captured = r.item;
      p.hit = r.hit;
      if (orbit && p.kind === 'mouse' && r.item.h.blockOrbit !== false) orbit.enabled = false;
      r.item.h.onDown?.(r.hit, p);
    }
  }
  function pressEnd(p) {
    p.down = false;
    if (p.captured) {
      const it = p.captured;
      p.captured = null;
      const r = pick(p);
      it.h.onUp?.(r && r.item === it ? r.hit : null, p);
    }
    if (orbit && p.kind === 'mouse') orbit.enabled = true;
  }

  // ---- Ratón y táctil ----
  const mouse = makePointer('mouse');
  mouse.ndcValid = false;
  function setNdc(e) {
    let r = domElement.getBoundingClientRect();
    if (vistas) {
      // durante un arrastre se mantiene la vista donde empezó
      const v = mouse.down && mouse.vista ? mouse.vista
        : vistas().find((q) => e.clientX >= q.rect.left && e.clientX <= q.rect.left + q.rect.width && e.clientY >= q.rect.top && e.clientY <= q.rect.top + q.rect.height);
      if (!v) { mouse.vista = null; mouse.ndcValid = false; return; }
      mouse.vista = v; r = v.rect;
    } else mouse.vista = null;
    _ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    mouse.ndcValid = true;
  }
  domElement.addEventListener('pointermove', (e) => { setNdc(e); });
  domElement.addEventListener('pointerdown', (e) => {
    if (renderer.xr.isPresenting) return;
    setNdc(e); if (!mouse.ndcValid) return; updateMouseRay(); pressStart(mouse);
    if (mouse.captured) { try { domElement.setPointerCapture(e.pointerId); } catch { /* sin captura */ } }
  });
  const up = () => { if (mouse.down) pressEnd(mouse); };
  domElement.addEventListener('pointerup', up);
  domElement.addEventListener('pointercancel', up);
  domElement.addEventListener('pointerleave', () => { mouse.ndcValid = false; });

  function updateMouseRay() {
    if (!mouse.ndcValid) return;
    raycaster.setFromCamera(_ndc, mouse.vista?.camera || camera);
    mouse.origin.copy(raycaster.ray.origin);
    mouse.dir.copy(raycaster.ray.direction);
    mouse.ray.set(mouse.origin, mouse.dir);
  }

  // ---- Mandos de realidad virtual ----
  const controllers = [];
  for (let i = 0; i < 2; i++) {
    const c = renderer.xr.getController(i);
    rig.add(c);
    const p = makePointer('xr', { index: i, controller: c, active: false, source: null, ndcValid: true });
    // Rayo visible
    const g = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, 0, -1)]);
    const line = new THREE.Line(g, new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.8, depthTest: false }));
    line.renderOrder = 999;
    line.scale.z = 1.2;
    c.add(line);
    const dot = new THREE.Mesh(new THREE.SphereGeometry(0.012, 12, 8), new THREE.MeshBasicMaterial({ color: 0xffd34d, depthTest: false }));
    dot.renderOrder = 1000; dot.visible = false;
    rig.add(dot);
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.018, 0.1, 12), new THREE.MeshStandardMaterial({ color: 0x20262e, roughness: 0.5, metalness: 0.3 }));
    body.rotation.x = Math.PI / 2; body.position.z = 0.03;
    c.add(body);
    p.line = line; p.dot = dot;
    c.addEventListener('connected', (e) => { p.source = e.data; p.active = true; p.handedness = e.data.handedness; });
    c.addEventListener('disconnected', () => { soltar(p); p.source = null; p.active = false; });
    c.addEventListener('selectstart', () => pressStart(p));
    c.addEventListener('selectend', () => pressEnd(p));
    // botón lateral (agarre): toma el tablero al que apunta el rayo y lo suelta al dejar de apretar
    c.addEventListener('squeezestart', () => agarrarConRayo(p));
    c.addEventListener('squeezeend', () => { if (p.agarre?.modo === 'lateral') soltar(p); });
    controllers.push(p);
  }

  // ---- Tableros que se pueden tomar y mover con los mandos ----
  // Un tablero (panel, gráfico o menú) se toma apuntándolo y apretando el botón lateral, o con el gatillo sobre su asa.
  // Mientras se sostiene sigue al rayo a la misma distancia y queda de frente a los ojos, sin inclinarse de lado.
  // Con el joystick del mismo mando se acerca o aleja (adelante y atrás) y cambia de tamaño (izquierda y derecha).
  const agarrables = [];
  const _ojo = new THREE.Vector3(), _anc = new THREE.Vector3(), _m = new THREE.Matrix4(), _qObj = new THREE.Quaternion();
  const _pos = new THREE.Vector3(), _esc = new THREE.Vector3(), _arriba = new THREE.Vector3(0, 1, 0), _mira = new THREE.Matrix4();
  const habil = (e) => (e === undefined || (typeof e === 'function' ? e() : e));

  function vibrar(p, fuerza = 0.35, ms = 35) {
    try { p.source?.gamepad?.hapticActuators?.[0]?.pulse?.(fuerza, ms); } catch { /* sin vibración */ }
  }
  function empezarAgarre(p, ag, punto, modo) {
    if (!p.controller || p.agarre) return;
    for (const q of controllers) if (q.agarre?.ag === ag) soltar(q); // un tablero lo sostiene una sola mano
    const obj = ag.objetivo;
    obj.updateWorldMatrix(true, false);
    p.controller.getWorldPosition(_o);
    obj.getWorldPosition(_pos); obj.getWorldQuaternion(_qObj); obj.getWorldScale(_esc);
    // desplazamiento del centro del tablero respecto del punto tomado, en los ejes del propio tablero
    const desp = _pos.clone().sub(punto).applyQuaternion(_qObj.clone().invert()).divide(_esc);
    p.agarre = { ag, modo, distancia: Math.max(0.2, _o.distanceTo(punto)), desp, escala: _esc.x, escala0: ag.escala0 ?? _esc.x };
    ag.sostenido = true;
    ag.alAgarrar?.();
    vibrar(p);
  }
  function soltar(p) {
    if (!p.agarre) return;
    const ag = p.agarre.ag;
    p.agarre = null; ag.sostenido = false;
    ag.alSoltar?.();
    vibrar(p, 0.2, 20);
  }
  function agarrarConRayo(p) {
    if (!renderer.xr.isPresenting || p.agarre) return;
    updateXrRay(p);
    const zonas = [];
    for (const ag of agarrables) if (habil(ag.enabled) && visibleArbol(ag.objetivo)) zonas.push(...ag.zonas);
    if (!zonas.length) return;
    raycaster.layers.mask = mascaraXR;
    raycaster.set(p.origin, p.dir);
    for (const h of raycaster.intersectObjects(zonas, true)) {
      const ag = agarrables.find((a) => a.zonas.some((z) => esDe(h.object, z)));
      if (ag) { empezarAgarre(p, ag, h.point, 'lateral'); return; }
    }
  }
  const esDe = (o, raiz) => { for (let q = o; q; q = q.parent) if (q === raiz) return true; return false; };
  const visibleArbol = (o) => { for (let q = o; q; q = q.parent) if (!q.visible) return false; return true; };

  function moverAgarres(dt) {
    for (const p of controllers) {
      const a = p.agarre;
      if (!a) continue;
      if (!p.active || !renderer.xr.isPresenting || !habil(a.ag.enabled)) { soltar(p); continue; }
      // joystick del mismo mando: adelante aleja, atrás acerca; derecha agranda, izquierda achica
      const ax = p.source?.gamepad?.axes || [];
      const jx = ax.length >= 4 ? ax[2] : ax[0] || 0, jy = ax.length >= 4 ? ax[3] : ax[1] || 0;
      if (Math.abs(jy) > 0.2) a.distancia = Math.min(6, Math.max(0.25, a.distancia * (1 - jy * dt * 1.2)));
      if (Math.abs(jx) > 0.2) a.escala = Math.min(a.escala0 * 2.5, Math.max(a.escala0 * 0.45, a.escala * (1 + jx * dt * 0.9)));
      updateXrRay(p);
      _anc.copy(p.origin).addScaledVector(p.dir, a.distancia);
      camera.getWorldPosition(_ojo);
      // de frente a los ojos: el eje +z del tablero apunta a la cabeza y su borde superior queda horizontal
      _mira.lookAt(_ojo, _anc, _arriba);
      _qObj.setFromRotationMatrix(_mira);
      _pos.copy(a.desp).multiplyScalar(a.escala).applyQuaternion(_qObj).add(_anc);
      const obj = a.ag.objetivo, padre = obj.parent;
      _m.compose(_pos, _qObj, _esc.setScalar(a.escala));
      if (padre) { padre.updateWorldMatrix(true, false); _m.premultiply(_mira.copy(padre.matrixWorld).invert()); }
      _m.decompose(obj.position, obj.quaternion, obj.scale);
    }
  }

  function updateXrRay(p) {
    const c = p.controller;
    c.getWorldPosition(_o);
    c.getWorldQuaternion(_q);
    _d.set(0, 0, -1).applyQuaternion(_q).normalize();
    p.origin.copy(_o); p.dir.copy(_d); p.ray.set(p.origin, p.dir);
  }

  let tPrev = performance.now();
  function update() {
    const ahora = performance.now(), dt = Math.min(0.1, (ahora - tPrev) / 1000);
    tPrev = ahora;
    moverAgarres(dt);
    updateMouseRay();
    const present = renderer.xr.isPresenting;
    let cursor = '';
    for (const p of pointers) {
      if (p.kind === 'mouse' && present) continue;
      if (p.kind === 'xr') {
        if (!present || !p.active) { p.dot.visible = false; continue; }
        updateXrRay(p);
      } else if (!mouse.ndcValid && !p.captured) {
        if (p.hover) { p.hover.h.onLeave?.(p); p.hover = null; }
        continue;
      }
      p.ray.set(p.origin, p.dir);
      if (p.captured) {
        const r = pick(p);
        p.hit = r && r.item === p.captured ? r.hit : null;
        p.captured.h.onMove?.(p.hit, p);
        if (p.kind === 'xr') { p.dot.visible = !!p.hit; if (p.hit) p.dot.position.copy(p.hit.point); p.line.scale.z = p.hit ? p.hit.distance : 1.2; }
        continue;
      }
      const r = pick(p);
      const it = r ? r.item : null;
      if (it !== p.hover) {
        p.hover?.h.onLeave?.(p);
        p.hover = it;
        it?.h.onEnter?.(r.hit, p);
      }
      if (it) { it.h.onHover?.(r.hit, p); if (p.kind === 'mouse') cursor = it.h.cursor || 'pointer'; }
      p.hit = r ? r.hit : null;
      if (p.kind === 'xr') {
        p.dot.visible = !!r;
        if (r) p.dot.position.copy(r.hit.point);
        p.line.scale.z = r ? r.hit.distance : 1.2;
      }
    }
    if (cursor !== onCursor) { domElement.style.cursor = cursor; onCursor = cursor; }
  }

  return {
    pointers, controllers, raycaster,
    setVistas(fn) { vistas = fn; },
    setMascaraXR(m) { mascaraXR = m; },
    // h: { onEnter(hit,p), onHover(hit,p), onLeave(p), onDown(hit,p), onMove(hit|null,p), onUp(hit|null,p), cursor, blockOrbit }
    add(object, h, enabled) {
      const it = { object, h, enabled };
      items.push(it);
      return it;
    },
    remove(it) { const i = items.indexOf(it); if (i >= 0) items.splice(i, 1); },
    // Tablero que se puede tomar con el botón lateral: objetivo es lo que se mueve; zonas, las mallas donde se apunta
    agarrable(objetivo, { zonas = [objetivo], enabled, alAgarrar, alSoltar } = {}) {
      const ag = { objetivo, zonas, enabled, alAgarrar, alSoltar, sostenido: false };
      agarrables.push(ag);
      return ag;
    },
    // Asa de un tablero: con el gatillo (o el pellizco de la mano) se toma y se suelta al soltar el gatillo
    asa(malla, ag, { alEntrar, alSalir } = {}) {
      return this.add(malla, {
        onEnter: () => alEntrar?.(), onLeave: () => alSalir?.(),
        onDown: (hit, p) => { if (p.kind === 'xr') empezarAgarre(p, ag, hit.point, 'asa'); },
        onUp: (hit, p) => { if (p.agarre?.modo === 'asa') soltar(p); },
      }, () => habil(ag.enabled));
    },
    sosteniendo: () => controllers.some((p) => !!p.agarre),
    update,
    // Punto donde un rayo corta un plano dado en coordenadas del mundo
    rayPlane(p, plane, target = new THREE.Vector3()) { return p.ray.intersectPlane(plane, target); },
    // Ejes del joystick del mando (izquierdo o derecho)
    axes(handedness) {
      for (const p of controllers) {
        if (p.active && p.source && p.source.handedness === handedness && p.source.gamepad) {
          if (p.agarre) return [0, 0]; // el joystick de la mano que sostiene un tablero lo acerca o agranda
          const a = p.source.gamepad.axes;
          return a.length >= 4 ? [a[2], a[3]] : [a[0] || 0, a[1] || 0];
        }
      }
      return [0, 0];
    },
    buttons(handedness) {
      for (const p of controllers) {
        if (p.active && p.source && p.source.handedness === handedness && p.source.gamepad) return p.source.gamepad.buttons;
      }
      return [];
    },
  };
}
