import assert from 'node:assert/strict';
import { CISTERNA, CAJA, ARENA, POSTES, ONDAS, AVIONES, GRAVA, ESCALERA, DEPOSITO, AUTOS, CANALETA, CERCO, ROLDANA, DRON, ESTANQUE, VIGA, ACOPIO, LETRERO, SOMBRA, GLOBO, PISCINA, TIJERA, num } from '../src/math/guia4.js';

const casi = (a, b, tol = 1e-9, msg = '') => assert.ok(Math.abs(a - b) <= tol, `${msg}: esperado ${b}, obtenido ${a}`);
const dnum = (f, x, h = 1e-6) => (f(x + h) - f(x - h)) / (2 * h);

// Cisterna
let o = CISTERNA.optimo();
casi(o.x, 20, 1e-9, 'cisterna x'); casi(o.h, 30, 1e-9, 'cisterna h'); casi(o.costo, 360000, 1e-6, 'cisterna costo');
for (const x of [5, 15, 20, 33]) casi(dnum((v) => CISTERNA.costo(v), x), CISTERNA.derivada(x), 1e-3, 'cisterna derivada');

// Caja
o = CAJA.optimo();
casi(o.x, 4, 1e-12, 'caja x'); casi(o.volumen, 1024, 1e-9, 'caja V');
for (const x of [1, 4, 7, 11]) casi(dnum((v) => CAJA.volumen(v), x), CAJA.derivada(x), 1e-4, 'caja derivada');
assert.ok(CAJA.volumen(3.9) < 1024 && CAJA.volumen(4.1) < 1024);

// Recipiente de arena
o = ARENA.optimo();
casi(o.w, Math.cbrt(5), 1e-12, 'arena w'); casi(o.h, Math.cbrt(5), 1e-9, 'arena h'); casi(o.costo, 526323.192878316, 1e-4, 'arena costo');
casi(2 * o.w * o.w * o.h, 10, 1e-9, 'arena volumen');
for (const w of [1, 1.71, 2.5]) casi(dnum((v) => ARENA.costo(v), w), ARENA.derivada(w), 1e-2, 'arena derivada');

// Postes
o = POSTES.optimo();
casi(o.x, 9, 1e-12, 'postes x'); casi(o.largo, 50, 1e-9, 'postes W'); casi(o.y, 15, 1e-9); casi(o.z, 35, 1e-9);
casi(POSTES.extremos().x0, 53.0365690573664, 1e-9); casi(POSTES.extremos().xd, 60.310988842807, 1e-9);
casi(POSTES.derivada(9), 0, 1e-12, 'postes derivada nula');

// Ondas
casi(ONDAS.dAdt(ONDAS.instante), 8 * Math.PI, 1e-12, 'ondas');
casi(dnum((t) => ONDAS.area(t), 4), 8 * Math.PI, 1e-6);

// Aviones
casi(AVIONES.s(0), 375, 1e-12); casi(AVIONES.dsdt(0), -750, 1e-9, 'aviones');
casi(dnum((t) => AVIONES.s(t), 0.1), -750, 1e-5);
casi(AVIONES.llegada(), 0.5, 1e-12);

// Grava
const tg = GRAVA.instante;
casi(GRAVA.h(tg), 10, 1e-9, 'grava h'); casi(GRAVA.dhdt(tg), 6 / (5 * Math.PI), 1e-12, 'grava dh/dt');
casi(dnum((t) => GRAVA.h(t), tg), 6 / (5 * Math.PI), 1e-6);

// Escalera
const te = ESCALERA.instante;
casi(ESCALERA.x(te), 12, 1e-12); casi(ESCALERA.y(te), 5, 1e-12);
casi(ESCALERA.dydt(te), -12, 1e-12, 'escalera dy/dt'); casi(ESCALERA.dAdt(te), -59.5, 1e-12, 'escalera dA/dt'); casi(ESCALERA.dthdt(te), -1, 1e-12, 'escalera dθ/dt');
casi(dnum((t) => ESCALERA.y(t), te), -12, 1e-5);
casi(dnum((t) => ESCALERA.area(t), te), -59.5, 1e-5);

// Depósito
casi(DEPOSITO.respuesta(), 1 + 9 * Math.PI, 1e-12);
casi(DEPOSITO.dhdt(1, DEPOSITO.respuesta()), 4, 1e-12, 'depósito dh/dt');
casi(DEPOSITO.V(10), (Math.PI / 3) * 225 * 10, 1e-9);

// Autos
casi(AUTOS.s(0), 0.25, 1e-12); casi(AUTOS.dsdt(0), -108, 1e-9, 'autos');
casi(dnum((t) => AUTOS.s(t), 0, 1e-8), -108, 1e-4);

// Canaleta (complementario 1)
o = CANALETA.optimo();
casi(o.x, 5, 1e-12, 'canaleta x'); casi(o.h, 5 * Math.sqrt(3), 1e-12, 'canaleta h'); casi(o.area, 75 * Math.sqrt(3), 1e-9, 'canaleta A');
casi((o.angulo * 180) / Math.PI, 60, 1e-9, 'canaleta ángulo');
casi(CANALETA.extremos().x0, 100, 1e-12); casi(CANALETA.extremos().x10, 0, 1e-12);
for (const x of [1, 3, 5, 8.5]) casi(dnum((v) => CANALETA.area(v), x), CANALETA.derivada(x), 1e-5, 'canaleta derivada');
casi(CANALETA.derivada(5), 0, 1e-12, 'canaleta derivada nula');
for (const x of [0, 2, 4.9, 5.1, 7, 10]) assert.ok(CANALETA.area(x) <= o.area + 1e-12);

// Escalera sobre el muro (complementario 2)
o = CERCO.optimo();
casi(o.x, 1.8, 1e-12, 'cerco x'); casi(o.largo, 2.6 * Math.hypot(1.8, 2.7) / 1.8, 1e-12, 'cerco L');
casi(Math.tan(o.angulo), 1.5, 1e-12, 'cerco tan θ'); casi(o.altura, 2.7 * 2.6 / 1.8, 1e-12, 'cerco altura');
for (const x of [0.6, 1.2, 1.8, 3.5]) casi(dnum((v) => CERCO.largo(v), x), CERCO.derivada(x), 1e-5, 'cerco derivada');
for (const x of [0.5, 1.7, 1.9, 4]) assert.ok(CERCO.largo(x) > o.largo);
// la escalera toca el borde del muro: el punto a x del pie sobre la recta pie–fachada está a la altura a
casi((o.altura * o.x) / (o.x + CERCO.b), CERCO.a, 1e-12, 'cerco toca el muro');

// Roldana (complementario 3)
const tr0 = ROLDANA.instante;
casi(ROLDANA.x(tr0), 4.5, 1e-12); casi(ROLDANA.l(tr0), 7.5, 1e-12); casi(ROLDANA.y(tr0), 1.5, 1e-12);
casi(ROLDANA.dydt(tr0), 0.3, 1e-12, 'roldana dy/dt'); casi(dnum((t) => ROLDANA.y(t), tr0), 0.3, 1e-6);
casi(ROLDANA.dthdt(tr0), 4 / 75, 1e-12, 'roldana dθ/dt'); casi(dnum((t) => ROLDANA.angulo(t), tr0), 4 / 75, 1e-6);
casi(ROLDANA.y(ROLDANA.fin), 4, 1e-12, 'roldana llega a la losa');
casi(ROLDANA.y(0), 0, 1e-12);

// Dron (complementario 4)
const td = DRON.instante;
casi(DRON.z(td), 16.5, 1e-12); casi(DRON.y(td), 15, 1e-12); casi(DRON.s(td), 25, 1e-12);
casi(DRON.dsdt(td), 1.2, 1e-12, 'dron ds/dt'); casi(dnum((t) => DRON.s(t), td), 1.2, 1e-6);
casi(DRON.dthdt(td), 0.064, 1e-12, 'dron dθ/dt'); casi(dnum((t) => DRON.angulo(t), td), 0.064, 1e-6);

// Estanque cilíndrico (complementario 5)
o = ESTANQUE.optimo();
casi(o.r, Math.cbrt(1 / (2 * Math.PI)), 1e-12, 'estanque r'); casi(o.h, 2 * o.r, 1e-12, 'estanque h = 2r');
casi(o.area, 6 * Math.PI * o.r ** 2, 1e-12, 'estanque A'); casi(o.area, 5.5358, 1e-4);
for (const r of [0.3, 0.5, 0.8, 1.1]) casi(dnum((v) => ESTANQUE.area(v), r), ESTANQUE.derivada(r), 1e-5, 'estanque derivada');
for (const r of [0.3, 0.53, 0.55, 1.2]) assert.ok(ESTANQUE.area(r) > o.area);

// Viga del tronco (complementario 6)
o = VIGA.optimo();
casi(o.b, 40 / Math.sqrt(3), 1e-12, 'viga b'); casi(o.h / o.b, Math.SQRT2, 1e-12, 'viga h/b'); casi(o.modulo, 4105.6, 0.1, 'viga W');
for (const b of [5, 15, 23, 35]) casi(dnum((v) => VIGA.modulo(v), b), VIGA.derivada(b), 1e-4, 'viga derivada');
casi(VIGA.cuadrada().modulo / o.modulo, 0.9186, 1e-4, 'cuadrada resiste 8 % menos');
for (const b of [10, 22, 24, 38]) assert.ok(VIGA.modulo(b) < o.modulo);

// Patio de acopio (complementario 7)
o = ACOPIO.optimo();
casi(o.x, 6, 1e-12); casi(o.y, 12, 1e-12); casi(o.area, 72, 1e-12, 'acopio A');
for (const x of [2, 5, 9]) casi(dnum((v) => ACOPIO.area(v), x), ACOPIO.derivada(x), 1e-6);

// Letrero (complementario 8)
o = LETRERO.optimo();
casi(o.x, 3.6, 1e-12, 'letrero x'); casi(Math.tan(o.angulo), 5 / 12, 1e-12, 'letrero tan θ'); casi((o.angulo * 180) / Math.PI, 22.62, 0.01);
for (const x of [1, 3, 5, 10]) casi(dnum((v) => LETRERO.angulo(v), x), LETRERO.derivada(x), 1e-6, 'letrero derivada');
for (const x of [1, 3.5, 3.7, 12]) assert.ok(LETRERO.angulo(x) < o.angulo);

// Sombra bajo el foco (complementario 9)
casi(SOMBRA.x(SOMBRA.instante), 7, 1e-12); casi(SOMBRA.s(SOMBRA.instante), 3, 1e-12, 'sombra s');
casi(SOMBRA.dsdt(), 0.6, 1e-12, 'sombra ds/dt'); casi(SOMBRA.dpdt(), 2, 1e-12, 'punta');
casi(dnum((t) => SOMBRA.s(t), 3), 0.6, 1e-6); casi(dnum((t) => SOMBRA.punta(t), 6), 2, 1e-6);
// la punta de la sombra está sobre la recta del foco a la cabeza
{ const t = 4, x = SOMBRA.x(t), p = SOMBRA.punta(t); casi(SOMBRA.H * (1 - x / p), SOMBRA.h, 1e-12, 'sombra semejanza'); }

// Globo sonda (complementario 10)
{ const t = GLOBO.instante; casi(GLOBO.r(t), 50, 1e-9, 'globo r'); casi(GLOBO.drdt(t), 1 / (5 * Math.PI), 1e-12, 'globo dr/dt');
  casi(GLOBO.dSdt(t), 80, 1e-9, 'globo dS/dt'); casi(dnum((v) => GLOBO.r(v), t), GLOBO.drdt(t), 1e-7); casi(dnum((v) => GLOBO.S(v), t), 80, 1e-5);
  casi(GLOBO.r(GLOBO.fin), 90, 1e-9); }

// Piscina de lavado (complementario 11)
{ const t = PISCINA.instante; casi(PISCINA.h(t), 0.5, 1e-12, 'piscina h'); casi(PISCINA.x(t), 3, 1e-12);
  casi(PISCINA.dhdt(t), 0.02, 1e-12, 'piscina dh/dt'); casi(PISCINA.dxdt(t), 0.12, 1e-12, 'piscina dx/dt');
  casi(dnum((v) => PISCINA.h(v), t), 0.02, 1e-7); casi(PISCINA.vol(PISCINA.h(t)), PISCINA.Q * t, 1e-12);
  casi(PISCINA.h(PISCINA.fin), 1.5, 1e-12, 'piscina llena'); }

// Plataforma de tijera (complementario 12)
{ const t = TIJERA.instante; casi(TIJERA.x(t), 2, 1e-12); casi(TIJERA.h(t), 1.5, 1e-12); casi(TIJERA.H(t), 6, 1e-12, 'tijera H');
  casi(TIJERA.dHdt(t), 0.32, 1e-12, 'tijera dH/dt'); casi(dnum((v) => TIJERA.H(v), t), 0.32, 1e-6); }

assert.equal(num(-0.0001, 2), '0,00');
console.log('Pruebas de la Guía 4: todas correctas');
