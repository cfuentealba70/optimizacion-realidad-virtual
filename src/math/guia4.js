// Modelos de los problemas de la Guía 4 (optimización y razón de cambio) que se representan en VR.
// Sin dependencias: los usan las estaciones y las pruebas.

const PI = Math.PI;

// ---------------------------------------------------------------- Optimización

// Ejemplo 3. Cisterna de base y tapa cuadradas, 12.000 dm³. Base y lados $100/dm², tapa $200/dm².
// C(x, h) = 100x² + 400xh + 200x², con x²h = 12.000  =>  C(x) = 300x² + 4.800.000/x,  x > 0
export const CISTERNA = {
  V: 12000, cBase: 100, cLado: 100, cTapa: 200,
  h(x) { return this.V / (x * x); },
  costoXH(x, h) { return this.cBase * x * x + this.cLado * 4 * x * h + this.cTapa * x * x; },
  costo(x) { return this.costoXH(x, this.h(x)); },
  derivada(x) { return 600 * x - 4800000 / (x * x); },
  optimo() { const x = Math.cbrt(4800000 / 600); return { x, h: this.h(x), costo: this.costo(x) }; }, // x = 20, h = 30, C = 360.000
};

// Ejemplo 4. Caja sin tapa desde un cartón cuadrado de 24 pulgadas, cortando cuadrados de lado x.
// V(x) = (24 − 2x)² x,  0 < x < 12
export const CAJA = {
  L: 24,
  base(x) { return this.L - 2 * x; },
  volumen(x) { return this.base(x) ** 2 * x; },
  derivada(x) { return (this.L - 2 * x) * (this.L - 6 * x); }, // = 12(x − 12)(x − 4)
  optimo() { const x = this.L / 6; return { x, base: this.base(x), volumen: this.volumen(x) }; }, // x = 4, V = 1.024
};

// Ejercicio 1.5. Recipiente sin tapa para 10 m³ de arena, largo = 2·ancho. Base $30.000/m², costados $20.000/m².
// ancho w, largo 2w, alto h = 10/(2w²).  C(w, h) = 30.000·2w² + 20.000·(2·2wh + 2·wh)  =>  C(w) = 60.000w² + 600.000/w
export const ARENA = {
  V: 10, cBase: 30000, cLado: 20000,
  h(w) { return this.V / (2 * w * w); },
  costoWH(w, h) { return this.cBase * 2 * w * w + this.cLado * (2 * (2 * w * h) + 2 * (w * h)); },
  costo(w) { return this.costoWH(w, this.h(w)); },
  derivada(w) { return 120000 * w - 600000 / (w * w); },
  optimo() { const w = Math.cbrt(5); return { w, largo: 2 * w, h: this.h(w), costo: this.costo(w) }; }, // w = ∛5 ≈ 1,71
};

// Ejercicio 1.6. Postes de 12 y 28 pies separados 30 pies; estaca a x pies del poste bajo.
// W(x) = √(x² + 12²) + √((30 − x)² + 28²),  0 ≤ x ≤ 30
export const POSTES = {
  h1: 12, h2: 28, d: 30,
  y(x) { return Math.hypot(x, this.h1); },
  z(x) { return Math.hypot(this.d - x, this.h2); },
  largo(x) { return this.y(x) + this.z(x); },
  derivada(x) { return x / this.y(x) - (this.d - x) / this.z(x); },
  optimo() { const x = (this.d * this.h1) / (this.h1 + this.h2); return { x, y: this.y(x), z: this.z(x), largo: this.largo(x) }; }, // x = 9, W = 50
  extremos() { return { x0: this.largo(0), xd: this.largo(this.d) }; },
};

// ---------------------------------------------------------------- Razón de cambio

// Ejemplo 6. Ondas en un lago: dr/dt = 1 pie/s. dA/dt cuando r = 4 pies.  A = πr², dA/dt = 2πr dr/dt
export const ONDAS = {
  drdt: 1,
  r(t) { return this.drdt * t; },
  area(t) { return PI * this.r(t) ** 2; },
  dAdt(t) { return 2 * PI * this.r(t) * this.drdt; },
  instante: 4, // r = 4 pies
  respuesta() { return 8 * PI; },
};

// Ejemplo 7. Dos aviones en trayectorias perpendiculares hacia O. x(0) = 225 mi a 450 mi/h, y(0) = 300 mi a 600 mi/h.
// s² = x² + y²,  s ds/dt = x dx/dt + y dy/dt.  t en horas; el instante del problema es t = 0.
export const AVIONES = {
  x0: 225, y0: 300, vx: -450, vy: -600,
  x(t) { return this.x0 + this.vx * t; },
  y(t) { return this.y0 + this.vy * t; },
  s(t) { return Math.hypot(this.x(t), this.y(t)); },
  dsdt(t) { const s = this.s(t); return s === 0 ? 0 : (this.x(t) * this.vx + this.y(t) * this.vy) / s; },
  instante: 0,
  respuesta() { return -750; }, // mi/h
  llegada() { return this.x0 / -this.vx; }, // ambos llegan a O en t = 0,5 h
};

// Ejemplo 8. Cono de grava con diámetro = altura: V = πh³/12. dV/dt = 30 pies³/min. dh/dt cuando h = 10 pies.
export const GRAVA = {
  dVdt: 30,
  V(t) { return this.dVdt * t; },
  h(t) { return Math.cbrt((12 * this.V(t)) / PI); },
  r(t) { return this.h(t) / 2; },
  dhdt(t) { const h = this.h(t); return h === 0 ? Infinity : (4 * this.dVdt) / (PI * h * h); },
  tParaAltura(h) { return (PI * h ** 3) / 12 / this.dVdt; },
  instante: null, // se fija con tParaAltura(10)
  respuesta() { return 6 / (5 * PI); }, // ≈ 0,382 pies/min
};
GRAVA.instante = GRAVA.tParaAltura(10);

// Ejercicio 2.2. Escalera de 13 m; la base se aleja a 5 m/s. Instante: base a 12 m de la casa.
// x² + y² = 169; dy/dt = −x dx/dt / y;  área = xy/2;  cos θ = x/13, dθ/dt = −(dx/dt)/(13 sen θ)
export const ESCALERA = {
  L: 13, dxdt: 5, x0: 5,
  x(t) { return Math.min(this.L, this.x0 + this.dxdt * t); },
  y(t) { const x = this.x(t); return Math.sqrt(Math.max(0, this.L * this.L - x * x)); },
  dydt(t) { const y = this.y(t); return y === 0 ? -Infinity : (-this.x(t) * this.dxdt) / y; },
  area(t) { return (this.x(t) * this.y(t)) / 2; },
  dAdt(t) { return 0.5 * (this.dxdt * this.y(t) + this.x(t) * this.dydt(t)); },
  angulo(t) { return Math.acos(this.x(t) / this.L); },
  dthdt(t) { const s = Math.sin(this.angulo(t)); return s === 0 ? -Infinity : -this.dxdt / (this.L * s); },
  instante: (12 - 5) / 5, // t = 1,4 s
  fin: (13 - 5) / 5,
  respuesta() { return { dydt: -12, dAdt: -59.5, dthdt: -1 }; },
};

// Ejercicio 2.4. Depósito cónico con vértice abajo, altura 10 m y radio 15 m. Sale 1 m³/s y entra c.
// r = 1,5h, V = (3π/4)h³, dV/dt = (9π/4)h² dh/dt = c − 1.  dh/dt = 4 m/s cuando h = 1  =>  c = 1 + 9π
export const DEPOSITO = {
  H: 10, R: 15, salida: 1,
  radio(h) { return (this.R / this.H) * h; },
  V(h) { return (PI / 3) * this.radio(h) ** 2 * h; },
  dhdt(h, c) { return h <= 0 ? Infinity : (c - this.salida) / ((9 * PI) / 4 * h * h); },
  cPara(h, dh) { return this.salida + (9 * PI) / 4 * h * h * dh; },
  respuesta() { return 1 + 9 * PI; }, // ≈ 29,27 m³/s
};

// Ejercicio 2.5. Auto A hacia el este a 90 km/h, auto B hacia el sur a 60 km/h, ambos hacia el cruce.
// Instante: A a 0,2 km y B a 0,15 km del cruce. s ds/dt = x dx/dt + y dy/dt.  t en horas.
export const AUTOS = {
  x0: 0.2, y0: 0.15, vx: -90, vy: -60,
  x(t) { return this.x0 + this.vx * t; },
  y(t) { return this.y0 + this.vy * t; },
  s(t) { return Math.hypot(this.x(t), this.y(t)); },
  dsdt(t) { const s = this.s(t); return s === 0 ? 0 : (this.x(t) * this.vx + this.y(t) * this.vy) / s; },
  instante: 0,
  respuesta() { return -108; }, // km/h
};

// ---------------------------------------------------------------- Problemas complementarios (vinculados con los de la guía)

// Complementario 1 (vinculado con el Ejemplo 3). Canaleta de aguas lluvias que llena la cisterna: una plancha de 30 cm se dobla
// en tres partes de 10 cm. Cada costado se abre x cm hacia afuera y sube h cm, con x² + h² = 10². La sección es un trapecio:
// A(x, h) = (10 + x)·h  =>  A(x) = (10 + x)·√(100 − x²),  0 ≤ x ≤ 10.  Máximo en x = 5 (costados a 60°), A = 75√3 ≈ 129,9 cm².
export const CANALETA = {
  L: 10,
  h(x) { return Math.sqrt(Math.max(0, this.L * this.L - x * x)); },
  areaXH(x, h) { return (this.L + x) * h; },
  area(x) { return this.areaXH(x, this.h(x)); },
  derivada(x) { const h = this.h(x); return h === 0 ? -Infinity : h - (x * (this.L + x)) / h; }, // = (100 − 10x − 2x²)/h
  angulo(x) { return Math.acos(Math.min(1, x / this.L)); },            // ángulo del costado con la horizontal
  optimo() { const x = this.L / 2; return { x, h: this.h(x), area: this.area(x), angulo: this.angulo(x) }; },
  extremos() { return { x0: this.area(0), x10: this.area(this.L) }; },  // 100 cm² y 0 cm²
};

// Complementario 2 (vinculado con el Ejercicio 2.2). Escalera más corta que pasa sobre un muro de a = 2,7 m de alto, a b = 0,8 m
// de la fachada, y se apoya en ella. Pie de la escalera a x m del muro: u = √(x² + a²) hasta el muro y v = b·u/x desde el muro
// hasta la fachada (triángulos semejantes).  L(x, u) = u + b·u/x  =>  L(x) = (1 + b/x)·√(x² + a²),  x > 0.  Mínimo en x = ∛(a²b) = 1,8 m.
export const CERCO = {
  a: 2.7, b: 0.8,
  u(x) { return Math.hypot(x, this.a); },
  largo(x) { return (1 + this.b / x) * this.u(x); },
  derivada(x) { return (x ** 3 - this.a * this.a * this.b) / (x * x * this.u(x)); },
  altura(x) { return (this.a * (x + this.b)) / x; },                    // donde toca la fachada
  angulo(x) { return Math.atan2(this.a, x); },
  optimo() { const x = Math.cbrt(this.a * this.a * this.b); return { x, largo: this.largo(x), altura: this.altura(x), angulo: this.angulo(x) }; }, // x = 1,8, L ≈ 4,687
};

// Complementario 3 (vinculado con el Ejercicio 1.6 y el 2.2). Un obrero sube un balde con una roldana a 7 m de altura: la cuerda
// pasa por la roldana y baja hasta sus manos, a 1 m del suelo (6 m más abajo). Camina alejándose a 0,5 m/s desde la vertical
// de la roldana. Con ℓ = √(x² + 36), el balde está a y = ℓ − 6 m del suelo:  dy/dt = (x/ℓ)·dx/dt.  Instante: x = 4,5 m (ℓ = 7,5).
export const ROLDANA = {
  P: 7, D: 6, v: 0.5,
  x(t) { return this.v * t; },
  l(t) { return Math.hypot(this.x(t), this.D); },
  y(t) { return this.l(t) - this.D; },
  dydt(t) { return (this.x(t) / this.l(t)) * this.v; },
  angulo(t) { return Math.atan2(this.x(t), this.D); },                  // de la cuerda con la vertical
  dthdt(t) { return (this.D / (this.D ** 2 + this.x(t) ** 2)) * this.v; },
  instante: 9, // x = 4,5 m
  fin: 16,     // x = 8 m: el balde llega a la losa del segundo piso (4 m)
  respuesta() { return { dydt: 0.3, y: 1.5, dthdt: 4 / 75 }; }, // dθ/dt = 6/56,25 · 0,5 ≈ 0,0533 rad/s
};

// Complementario 4 (vinculado con los Ejemplos 6 y 7 y el Ejercicio 2.2). Un dron sube en vertical a 2 m/s desde el suelo, a 20 m de
// una estación total cuyo anteojo está a 1,5 m de altura. Con y = altura del dron sobre el anteojo: s² = 20² + y², tan θ = y/20.
// ds/dt = (y/s)·dy/dt,  dθ/dt = 20/(400 + y²)·dy/dt.  Instante: dron a 16,5 m del suelo (y = 15, s = 25).
export const DRON = {
  d: 20, h0: 1.5, v: 2,
  z(t) { return this.v * t; },                       // altura del dron sobre el suelo
  y(t) { return this.z(t) - this.h0; },
  s(t) { return Math.hypot(this.d, this.y(t)); },
  dsdt(t) { return (this.y(t) / this.s(t)) * this.v; },
  angulo(t) { return Math.atan2(this.y(t), this.d); },
  dthdt(t) { return (this.d / (this.d ** 2 + this.y(t) ** 2)) * this.v; },
  instante: 8.25, // z = 16,5 m
  fin: 15,        // z = 30 m
  respuesta() { return { dsdt: 1.2, dthdt: 0.064 }; },
};

// Complementario 5 (vinculado con los Ejemplos 3 y 4). Estanque cilíndrico cerrado de agua potable de 1.000 L (1 m³), hecho de
// plancha de acero inoxidable. Con radio r y altura h: V = πr²h = 1 y A(r, h) = 2πr² + 2πrh  =>  A(r) = 2πr² + 2V/r,  r > 0.
// Mínimo en r = ∛(V/(2π)) ≈ 0,542 m, con h = 2r (la altura igual al diámetro) y A = 6πr² ≈ 5,54 m².
export const ESTANQUE = {
  V: 1, precio: 45000, // $ por m² de plancha de acero inoxidable de 1,5 mm, cortada y soldada
  h(r) { return this.V / (Math.PI * r * r); },
  area(r) { return 2 * Math.PI * r * r + (2 * this.V) / r; },
  derivada(r) { return 4 * Math.PI * r - (2 * this.V) / (r * r); },
  costo(r) { return this.precio * this.area(r); },
  optimo() { const r = Math.cbrt(this.V / (2 * Math.PI)); return { r, h: this.h(r), area: this.area(r), costo: this.costo(r) }; },
};

// Complementario 6 (vinculado con el Ejemplo 4 y el Ejercicio 1.5). De un tronco de d = 40 cm de diámetro se aserra una viga de
// sección rectangular b × h, con b² + h² = d². Su resistencia a la flexión es proporcional al módulo resistente W = b·h²/6.
// W(b) = b(d² − b²)/6,  0 < b < d.  Máximo en b = d/√3 ≈ 23,1 cm, h = d·√(2/3) ≈ 32,7 cm (h/b = √2) y W ≈ 4.106 cm³.
// La sección de mayor área es la cuadrada (b = h ≈ 28,3 cm), pero resiste un 8 % menos.
export const VIGA = {
  d: 40,
  h(b) { return Math.sqrt(Math.max(0, this.d ** 2 - b * b)); },
  modulo(b) { return (b * (this.d ** 2 - b * b)) / 6; },
  derivada(b) { return (this.d ** 2 - 3 * b * b) / 6; },
  area(b) { return b * this.h(b); },
  optimo() { const b = this.d / Math.sqrt(3); return { b, h: this.h(b), modulo: this.modulo(b) }; },
  cuadrada() { const b = this.d / Math.SQRT2; return { b, h: b, modulo: this.modulo(b) }; },
};

// Complementario 7 (vinculado con los Ejemplos 3 y 4). Con 24 m de malla se cierra un patio rectangular de acopio junto a la
// fila de contenedores de la bodega, que hace de cuarto lado. Con x el fondo (los dos lados perpendiculares a los contenedores)
// e y el frente: 2x + y = 24 y A(x, y) = x·y  =>  A(x) = x(24 − 2x),  0 < x < 12.  Máximo en x = 6 m, y = 12 m, A = 72 m².
export const ACOPIO = {
  L: 24,
  y(x) { return this.L - 2 * x; },
  area(x) { return x * this.y(x); },
  derivada(x) { return this.L - 4 * x; },
  optimo() { const x = this.L / 4; return { x, y: this.y(x), area: this.area(x) }; },
};

// Complementario 8 (vinculado con el Ejercicio 1.6 y el Problema complementario 4). Letrero de obra de 3 m de alto cuyo borde inferior queda
// 2,4 m sobre los ojos de quien lo mira (ojos a 1,6 m del suelo; el letrero va de 4 a 7 m). A x m del pie del letrero,
// θ(x) = arctan(5,4/x) − arctan(2,4/x),  x > 0.  θ′(x) = 2,4/(x² + 2,4²) − 5,4/(x² + 5,4²) = 0 en x = √(2,4·5,4) = 3,6 m,
// donde tan θ = 5/12 y θ ≈ 22,6°.
export const LETRERO = {
  a: 2.4, b: 3, ojo: 1.6,
  angulo(x) { return Math.atan((this.a + this.b) / x) - Math.atan(this.a / x); },
  derivada(x) { const c = this.a + this.b; return this.a / (x * x + this.a ** 2) - c / (x * x + c * c); },
  optimo() { const x = Math.sqrt(this.a * (this.a + this.b)); return { x, angulo: this.angulo(x) }; },
};

// Complementario 9 (vinculado con el Ejercicio 2.2 y el Ejemplo 8). En el galpón, un foco cuelga a 6 m del suelo. Un obrero de
// 1,8 m se aleja de la vertical del foco a 1,4 m/s. Con x su distancia a esa vertical y s el largo de su sombra, por triángulos
// semejantes s/1,8 = (x + s)/6  =>  s = 3x/7. Entonces ds/dt = (3/7)·dx/dt = 0,6 m/s, y la punta de la sombra, a x + s = 10x/7,
// avanza a 2 m/s, esté donde esté el obrero.
export const SOMBRA = {
  H: 6, h: 1.8, v: 1.4,
  x(t) { return this.v * t; },
  s(t) { return (this.h * this.x(t)) / (this.H - this.h); },
  punta(t) { return this.x(t) + this.s(t); },
  dsdt() { return (this.h / (this.H - this.h)) * this.v; },
  dpdt() { return (this.H / (this.H - this.h)) * this.v; },
  instante: 5,  // x = 7 m, s = 3 m
  fin: 7.5,     // x = 10,5 m, la punta a 15 m
  respuesta() { return { dsdt: 0.6, dpdt: 2 }; },
};

// Complementario 10 (vinculado con el Ejercicio 2.3 y el Ejemplo 6). Un globo sonda se infla con helio a 2 L/s (2.000 cm³/s). Con r en cm,
// V = (4/3)πr³  =>  dV/dt = 4πr²·dr/dt. Con r = 50 cm: dr/dt = 2.000/(4π·50²) = 1/(5π) ≈ 0,064 cm/s, y la superficie del látex,
// S = 4πr², crece a dS/dt = 8πr·dr/dt = 2Q/r = 80 cm²/s. El globo sale con unos 90 cm de radio.
export const GLOBO = {
  Q: 2000,
  tDeR(r) { return ((4 / 3) * Math.PI * r ** 3) / this.Q; },
  V(t) { return this.Q * t; },
  r(t) { return Math.cbrt((3 * this.V(t)) / (4 * Math.PI)); },
  drdt(t) { const r = this.r(t); return this.Q / (4 * Math.PI * r * r); },
  S(t) { return 4 * Math.PI * this.r(t) ** 2; },
  dSdt(t) { return (2 * this.Q) / this.r(t); },
  get t0() { return this.tDeR(15); },
  get instante() { return this.tDeR(50); },  // ≈ 261,8 s
  get fin() { return this.tDeR(90); },       // ≈ 1.527 s
  respuesta() { return { drdt: 1 / (5 * Math.PI), dSdt: 80 }; },
};

// Complementario 11 (vinculado con el Ejercicio 2.4 y el Problema complementario 1). La piscina de lavado de los camiones mixer
// mide 3 m de ancho y su fondo es una rampa que baja 1,5 m en 9 m de largo. Una manguera la llena a 0,18 m³/min. Con h la
// profundidad junto al muro del fondo, el agua cubre x = 6h m de rampa y su volumen es V = ½·x·h·3 = 9h², así que
// dV/dt = 18h·dh/dt. Con h = 0,5 m: dh/dt = 0,02 m/min (2 cm/min) y la orilla sube por la rampa a dx/dt = 6·dh/dt = 12 cm/min.
export const PISCINA = {
  W: 3, L: 9, D: 1.5, Q: 0.18,
  get k() { return this.L / this.D; },
  vol(h) { return 0.5 * this.k * h * h * this.W; },
  h(t) { return Math.sqrt(Math.max(0, this.Q * t) / (0.5 * this.k * this.W)); },
  x(t) { return this.k * this.h(t); },
  dhdt(t) { const h = this.h(t); return h === 0 ? Infinity : this.Q / (this.k * this.W * h); },
  dxdt(t) { return this.k * this.dhdt(t); },
  instante: 12.5, // min: h = 0,5 m
  fin: 112.5,     // min: h = 1,5 m, llena
  respuesta() { return { dhdt: 0.02, dxdt: 0.12 }; },
};

// Complementario 12 (vinculado con el Ejercicio 2.2). Plataforma de tijera de 4 tramos con brazos de 2,5 m. En cada tramo los
// pasadores de abajo están a x m y el tramo mide h = √(2,5² − x²) de alto: es la escalera del Ejercicio 2.2. La plataforma
// queda a H = 4h sobre el chasis. El cilindro acerca los pasadores a 0,06 m/s. Con x = 2 m: h = 1,5 m, H = 6 m y
// dH/dt = 4·(x/h)·0,06 = 0,32 m/s.
export const TIJERA = {
  n: 4, L: 2.5, v: 0.06, x0: 2.48,
  x(t) { return this.x0 - this.v * t; },
  h(t) { const x = this.x(t); return Math.sqrt(Math.max(0, this.L ** 2 - x * x)); },
  H(t) { return this.n * this.h(t); },
  dHdt(t) { return (this.n * this.x(t) * this.v) / this.h(t); },
  angulo(t) { return Math.atan2(this.h(t), this.x(t)); },
  instante: 8, // x = 2 m
  fin: 16,     // x = 1,52 m, H ≈ 7,94 m
  respuesta() { return { dHdt: 0.32, H: 6 }; },
};

// Cifras con el formato del idioma de la interfaz (es-CL: 1.024,5 · en-US: 1,024.5 · pt-BR: 1.024,5).
// src/common/i18n.js deja el código regional en globalThis.__g4Locale; sin él (pruebas), se usa es-CL.
const locale = () => globalThis.__g4Locale || 'es-CL';
export function num(n, d = 2) {
  if (!Number.isFinite(n)) return n > 0 ? '∞' : '−∞';
  const s = Math.abs(n).toLocaleString(locale(), { minimumFractionDigits: d, maximumFractionDigits: d });
  return (n < 0 && Number(Math.abs(n).toFixed(d)) !== 0 ? '−' : '') + s;
}
export function pesos(n) { return '$' + Math.round(n).toLocaleString(locale()); }
