# Contrato de las estaciones de la Guía 4

Cada estación es un módulo `guia4/estaciones/<id>.js` con una exportación por defecto. El mundo (`guia4/world.js`) crea un `THREE.Group` por estación, lo ubica según `LAYOUT` y llama a `crear(kit, est)`. Las estaciones de referencia son `cisterna.js` (optimización) y `escalera.js` (razón de cambio): sigue su estructura.

## Forma del módulo

```js
import { CAJA as M } from '../../src/math/guia4.js';

export default {
  id: 'caja',                         // igual al nombre del archivo y al id de LAYOUT
  tipo: 'optimizacion',               // o 'razon'
  etiqueta: 'Ejemplo 4 · Optimización',
  titulo: 'Caja de volumen máximo',   // corto, va en el cartel naranja y en el menú
  resumen: 'Enunciado completo...',   // se muestra en el recuadro de la página
  crear(kit, est) {
    // est.grupo: THREE.Group ya ubicado en el mundo. Todo lo de la estación va dentro de él.
    // est.habilitado(): true si la estación está visible (pásalo a panel.register y a kit.arrastre).
    return {
      paneles: [panel],               // paneles creados con kit.panelEstandar (el mundo los redibuja)
      vista: {
        escritorio: { camara: [x, y, z], objetivo: [x, y, z] },   // coordenadas locales
        vr: { pos: [x, 0, z], yaw: 0 },                            // donde queda la persona en VR (mira hacia -z local si yaw = 0)
      },
      dom: [ /* controles de escritorio, ver abajo */ ],
      actualizar(dt, activa) { /* cada cuadro, solo si está cerca o activa */ },
      radioSombra: 15,                // radio de la zona de sombras en metros
      alturaCartel: 6,                // altura del cartel con el título
    };
  },
};
```

## Convenciones

- Unidades del mundo: metros, y hacia arriba. El suelo del mundo ya existe en y = 0 (plano dentro de la obra). No crees suelo propio salvo un parche (tierra, grava, losa) con `polygonOffset` para que no parpadee.
- La persona en VR mira la estación desde `vista.vr.pos`, normalmente en +z local, hacia -z. Coloca el panel de control a unos 1,3 m de ese punto, adelante a la izquierda, a 1,38 m de altura y girado hacia la persona (`rotation.y ≈ 0.5`). Coloca el gráfico adelante a la derecha, a 1,05 m de altura, girado `≈ -0.42`. Mira cómo lo hace `cisterna.js`. En las gafas el mundo reubica panel y gráfico a los costados de ese punto; `laminaVR: { angulo, altura, distancia }` lo ajusta. `altura` se mide desde el suelo donde está la persona: si `vista.vr.pos[1]` la sube a una plataforma, no hay que sumarla otra vez. Ningún rótulo debe quedar detrás de los tableros: `__g4.solapes(id, { vr: true })` los lista.
- Agrega una persona de referencia de 1,75 m cuando ayude a leer la escala.
- Todo el texto va en español de Chile, sobrio, con coma decimal (`kit.num(v, d)`) y pesos con punto de miles (`kit.pesos(v)`).
- No modifiques archivos compartidos (`kit.js`, `world.js`, `src/common/*`, `src/math/*`, `css/*`). Si te falta algo, resuélvelo dentro de tu archivo de estación.
- Rendimiento para Meta Quest 3: con `solo=1&vr=1&info=1`, la vista de VR de la estación (con el terreno del mundo) debe quedar bajo 180 llamadas de dibujo y 350.000 triángulos. Usa `InstancedMesh` para objetos repetidos, une con `kit.mergeGeometries` la geometría estática que comparte material, no reconstruyas geometría en cada cuadro (usa un contador de cambios como `s.cambio` o `reloj.cambio`) y libera (`dispose`) la geometría que reemplaces.
- Detalle: cada estación debe verse como un lugar real y cuidado, con objetos propios del contexto, materiales con textura, desgaste y suciedad donde corresponde, y nada facetado ni de juguete. Las personas tienen rostro y hacen algo propio de la escena.

## Kit (`kit`)

- `kit.THREE`, `kit.app`, `kit.input`, `kit.THEME`, `kit.num(v, d)`, `kit.pesos(v)`.
- Materiales PBR procedurales: `kit.mat(tipo, { repeat: [u, v], color, roughness, metalness, normalScale })`. Tipos: `concrete`, `grass`, `gravel`, `sand`, `soil`, `metal`, `ribbed`, `tiles`, `brick`, `wood`, `cardboard`, `asphalt`, `plaster`, `roof`. Para agua: `kit.makeSurface('noiseNormal', { repeat, roughness: false }).normalMap` y desplaza su `offset` en `actualizar`.
- Geometría: `kit.malla(geo, mat, { x, y, z, rx, ry, rz, sombra, recibe, padre })`, `kit.caja(w, h, d, mat, opciones)`, `kit.cilindro(r0, r1, h, mat, opciones)`, `kit.barra([x,y,z], [x,y,z], radio, mat)` y `kit.moverBarra(barra, a, b)` para cables y cotas.
- Rótulos que miran a la persona: `kit.etiqueta(texto, altoEnMetros, { bg, color })` y `kit.cambiarEtiqueta(rotulo, texto)`.
- Arrastre: `kit.arrastre(objeto, referencia, { normal: [0,1,0], punto: [0,0,0], alMover(puntoLocal), habilitado: est.habilitado, cursor })`. Corta el rayo con un plano fijo de `referencia` y entrega el punto en sus coordenadas locales.
- Reloj de las razones de cambio: `kit.reloj({ t0, t1, instante, velocidad })` con `t`, `corriendo`, `cambio`, `tick(dt)`, `fijar(t)`, `alternar()`, `reiniciar()`, `alInstante()`.
- Panel estándar: `kit.panelEstandar({ etiqueta, titulo, enunciado, ecuaciones: [texto | () => texto], lecturas: [{ etiqueta, valor: () => texto, color, escala }], deslizadores: [{ etiqueta, min, max, paso, get, set, formato, color }], botones: [{ etiqueta, accion } | { etiqueta, tipo: 'interruptor', get, set }], pie: () => texto, pieColor: () => color })`. Después: `panel.mesh` (ubícalo y agrégalo al grupo) y `panel.register(kit.input, est.habilitado)`. Llama `panel.invalidate()` cuando cambien los valores.
- Gráfico: `kit.grafico({ f, x0, x1, y0, y1, width, height, xTicks, yTicks, xLabel, yLabel, curveColor, tickFmt, yTickFmt })` devuelve `{ group, setMarker(x), addPoint(id, x, y, { color, labelX, labelY, guides, hollow, radiusP }), removePoint(id), setTangent(x, pendiente, { color, len }), xFromLocal(xLocal), width, height }`. Usa `hollow: true` para extremos excluidos del dominio y puntos llenos para extremos incluidos.

## Personas (`kit.persona`)

Las personas son modelos humanos realistas (avatares de Microsoft Rocketbox convertidos a GLB, en `assets/personas/`) que se mueven con el esqueleto de control de `guia4/humano.js`: las poses, las animaciones, la mirada, el parpadeo y el alcance de las manos se definen igual que antes, y `guia4/avatar.js` los lleva al cuerpo del modelo. `guia4/elenco.js` elige el modelo y le pone casco, lentes y audífonos. No dibujes personas con cápsulas y esferas.

```js
const h = kit.persona({ preset: 'obrero', semilla: 4, padre: grupo, x: 1, z: 2, ry: Math.PI });
h.posar('tableta');                       // pose fija (transición suave)
h.reproducir('palear', { bucle: true, eventos: { lanza: () => soltarArena() } });
h.mirar(objeto3D | Vector3 | null);       // gira cuello, cabeza y ojos hacia el objetivo
h.alcanzar('D', objeto3D | Vector3, poloMundo, peso); // lleva la muñeca derecha al objetivo (IK de dos huesos)
h.sostener(herramienta, { D: [x,y,z], I: [x,y,z], arriba: [0,0,1] }); // herramienta en las dos manos (puntos de agarre en sus coordenadas)
h.manoD.add(piedra);                      // un objeto en una mano (ancla en el centro del puño)
h.actualizar(dt);                         // llamarlo en actualizar(dt) de la estación, cada cuadro
```

- Atuendos (`preset`): `obrero`, `obrera`, `capataz`, `ingeniera`, `operador`, `controlador`, `controladora`, `civil`, `civilMujer`. Cualquier opción se puede cambiar: `mujer`, `altura`, `piel` (`kit.PIELES`), `colorPelo` (`kit.PELOS`), `pelo` (`corto`, `rapado`, `entradas`, `cola`), `barba` (`no`, `sombra`, `bigote`, `barba`), `ojos` (`kit.OJOS`), `superior` (`polera`, `camisa`, `parka`), `colorSuperior`, `manga` (`corta`, `larga`), `inferior` (`jeans`, `trabajo`, `tela`), `colorInferior`, `calzado` (`botas`, `zapatos`, `zapatillas`), `chaleco` (`amarillo`, `naranjo` o un color), `casco` (color), `guantes` (color), `lentes`, `audifonos`, `cinturon`. Varía `semilla` para que no haya dos personas iguales.
- Modelo: `avatar: 'Construction_Male_05'` fija uno de los 24 modelos de `assets/personas/` (obreros `Construction_Male_01` a `08` y `Construction_Female_01`, que traen su casco; adultos `Female_Adult_…` y `Male_Adult_…`; `Business_Male_06`, `Business_Female_01` y `Security_Female_01`). Sin `avatar`, el modelo se elige según `preset`, `mujer` y `semilla`. En una misma estación usa modelos distintos. Con modelo realista, `piel`, `pelo`, `barba`, `ojos` y la ropa vienen del modelo y esas opciones se ignoran; siguen valiendo `casco` (un color lo tiñe o se lo presta a quien no trae; `casco: null` lo quita), `lentes`, `audifonos` y `sombra: false` (personas dentro de un vehículo). `procedural: true` vuelve a la figura dibujada por código. En el computador la ropa lleva brillo de tela (material físico con `sheen`) y la cara un tinte cálido en el borde de la sombra; en las gafas queda el material estándar. Los ojos llevan brillo húmedo (los vértices que siguen a los huesos de los ojos se marcan al cargar), los párpados descansan algo entornados y, en el computador, la pelusa de tela no cae sobre la piel: manos siempre, y brazos, cuello y piernas cuando el color de la textura es de piel.
- Un objeto pegado a la cabeza que deba tapar el pelo (un gorro) se ajusta con `h.cubrirPelo?.(malla, { ala })`. `kit.tableta(h, { padre, dibujar })` pone una tableta de terreno en las dos manos de quien posa con `tableta`.
- En la dirección, `personas=dibujo` muestra las figuras dibujadas por código, `personas=ligero` usa texturas reducidas (es lo que cargan las gafas autónomas) y `personas=pleno` las deja completas también en las gafas.
- Modelos nuevos: `python tools/personas/descargar_rocketbox.py <carpeta> Professions/Construction_Male_05 …`, luego `blender -b --factory-startup --python tools/personas/convertir_rocketbox.py -- <carpeta del modelo> assets/personas/<nombre>.glb` y `node tools/personas/calibrar.mjs`, que regenera `guia4/personas-datos.js`. Agrega el nombre a `assets/personas/LICENCIA.txt`.
- Poses (`kit.POSES`): `reposo`, `firme`, `jarras`, `brazosCruzados`, `tableta`, `alarma`, `sentado(asiento)`, `conducir(asiento)`, `agachado`, `apoyado`. Animaciones (`kit.CLIPS`): `lanzar` (evento `suelta` a los 0,8 s), `caminar` (ciclo de 1,1 s, el desplazamiento lo pone la estación), `palear` (eventos `carga` y `lanza`), `saludar`.
- Una pose es un objeto `{ hueso: [x, y, z] }` en radianes. Brazos y muslos usan el orden XZY: en el brazo derecho (D, lado x < 0) x < 0 lo lleva adelante y z < 0 lo separa del cuerpo; en el codo x < 0 flexiona; en el muslo x < 0 va adelante; en la rodilla x > 0 flexiona; en columna, cuello y cabeza x > 0 inclina adelante e y > 0 gira a la izquierda. Claves especiales: `_pos` desplaza la cadera, `dedosD`/`dedosI` van de 0 (mano abierta) a 1 (puño) o `{ c, indice }` para señalar, `ikD`/`ikI` `{ p: [x,y,z] en coordenadas de la persona, polo }` llevan la mano a un punto. Puedes definir poses y animaciones propias en el archivo de la estación con el mismo formato (`{ duracion, bucle, eventos, claves: [{ t, pose }] }` o `{ duracion, bucle, fn(t) }`) y pasarlas a `h.posar` y `h.reproducir`.
- La persona mide `altura` (1,62 a 1,80 m) y su origen está entre los pies, mirando a +z. Cada una tiene unos 9.000 triángulos, de 3 a 5 llamadas de dibujo y unos 20 MB de texturas en la tarjeta de video por modelo distinto; usa pocas por estación (1 a 3).
- `tests/humano.html` muestra las personas de cerca (`?cual=0..7&cam=x,y,z&mira=x,y,z&pose=…&clip=…&t=…&pala=1`; `avatar=…` o `avatares=a,b,c` eligen modelos, `casco=color`, `lentes=1`, `audifonos=1` y `proc=1` para la figura dibujada). `tests/glb.html` muestra un GLB suelto.

## Cielo y luz

- El fondo, la luz ambiental y los reflejos salen de una misma fotografía de 360° (`src/common/cielo-foto.js`, archivos en `assets/hdri/`). El sol direccional usa la elevación de esa foto (47,9°) y el azimut 205°; si cambias el cielo, regenera los archivos con `tools/cielo/preparar.py` y copia la elevación de `cielo.json` a `SOL` en `world.js`.
- Relación de luz: sol 4,6, ambiente 0,6 (`amb=` en la dirección) y exposición 1,05 (`exp=`). Lo que queda a la sombra es bastante más oscuro que lo asoleado; no lo compenses con luces propias de la estación. La curva de tono mezcla el mapeo neutro con el fílmico (contraste de fotografía sin desteñir los materiales): elige los colores de una estación mirándolos en la escena, y usa `tono=neutro` en la dirección solo para comparar.
- Un suelo de tierra o ripio se pone con `kit.parcheSuelo(ancho, fondo, material, { x, z, semilla, padre })`: su borde es irregular y se funde con el pasto. El material debe ser propio del parche.
- Fuera del terreno detallado (760 m de lado) sigue una malla gruesa de cerros que se pierde en la bruma (`terreno-lejano` en `world.js`): desde lo alto ya no se ve dónde termina el suelo. Es un disco de 1,4 km de radio; debajo hay un llano a -25 m que llega al horizonte (`llano-lejano`). Una estación que ponga algo lejos de la obra, como el valle del río a 2,4 km, debe quedar fuera de ese disco y llevar su propio suelo.
- Las copas de los árboles dejan pasar la luz del sol: a contraluz se ven verde claro en el contorno en vez de siluetas oscuras (`HOJAS_A_CONTRALUZ` en `entorno.js`, para el modelo cercano y para el lejano).
- En el computador, el pase de oclusión ambiental deja fuera el cielo, los rótulos y lo translúcido que no escribe profundidad. Una malla opaca sin normales también queda fuera. El pase se apaga solo si el equipo no sostiene 30 cuadros por segundo (la carga inicial no cuenta).
- Nada de materiales con `transmission` (vidrio que refracta): por uno solo, three.js dibuja toda la escena una vez más en cada cuadro. El vidrio va translúcido (`transparent`, `opacity`, `depthWrite: false`); `objetos.js` lo convierte así en los modelos escaneados que lo traen.
- Las láminas de los gráficos y la oclusión ambiental dibujan la misma escena más de una vez por cuadro y reutilizan las matrices del mundo calculadas al dibujar la vista principal: mueve los objetos en `update`, que corre antes.
- Las luces de la escena están también en la capa de los gráficos. Si una estación agrega una luz propia, `world.js` la pone en esa capa al terminar de construirla: con las luces en capas distintas, three.js vuelve a resolver el programa de todos los materiales en cada cuadro. Por lo mismo, en la capa de los gráficos van solo materiales sin luz (`MeshBasicMaterial` o sombreadores propios).
- Ahorros por cuadro en `world.js` (cada uno se apaga desde la dirección para comparar: `quieto=0`, `huesos=0`, `reparto=0`). Una estación que no se anima conserva sus matrices del mundo en vez de recalcularlas; las ramas hechas solo de huesos se marcan como no visibles, para que el motor no las recorra en cada pasada (si les cuelgas algo, vuelven a ser visibles en ese momento); y en el computador la estación que queda fuera del encuadre no se anima, y la que se ve a más de 28 m se anima cuadro por medio con el tiempo acumulado. Consecuencias: no muevas objetos de una estación fuera de su `actualizar`, y no uses `visible` de un hueso para decidir nada.

- Las hojas de los árboles, las matas de pasto y los juncos son fotografías: `tools/follaje/preparar.py` recorta hojas, ramillas y briznas reales y compone `assets/vegetacion/follaje.webp` (los racimos de roble, álamo, pino y arbusto y las cinco matas de pasto), que `entorno.js` dibuja sobre el atlas de vegetación al cargar; también `juncos.webp` (matas de 1,5 a 2,8 m en la orilla del río a escala real) y `borde.webp` (borde del camino de la estación de los autos). Con `foto=0`, o si la imagen tarda más de 12 s, queda la vegetación dibujada.
- Los robles, álamos y pinos son árboles escaneados (`arbolesFotografiados` en `entorno.js`; modelos y guiones en `tools/arboles/`). A más de 30 m (22 m en gafas) cada árbol es un cuadrilátero con la vista del modelo completo que corresponde al rumbo desde el que se mira; las ocho vistas de cada variante se dibujan de antemano en Blender con el sol y el cielo de la escena (`SOL` en `world.js`, `cielo-foto.js`), así que ya traen su luz y sus sombras y no se vuelven a iluminar. Por eso estos árboles no giran: una variante es un modelo con un giro fijo. Más cerca se usa la malla del mismo modelo (`assets/vegetacion/arbol_<modelo>.glb`, que se descarga recién cuando un árbol queda cerca) y en el suelo va la sombra que ese árbol proyecta con ese sol (`arboles_sombra.webp`). La malla cercana no proyecta sombra sobre sí misma: su material oscurece lo que queda del lado contrario al sol y lo de adentro de la copa (`COPA_EN_SOMBRA`), y un tinte por modelo (`cerca.tinte` en `tools/arboles/arboles.json`) iguala su color con el de la vista horneada, para que el cambio entre una y otra pase inadvertido. Con malla quedan a lo más los 10 árboles más próximos (4 en gafas); el resto sigue con su vista. Un modelo marcado `pesado` no tiene malla liviana: en las gafas solo se planta a más de 70 m de las estaciones. Quien planta árboles con `crearBosque` pasa `altura(x, z)` para que las sombras sigan la pendiente. Si se cambia el sol o el cielo de la escena hay que volver a hornear. Mientras las imágenes cargan, y siempre con `foto=0`, quedan los árboles dibujados de `geometriaArbol`.
- Los arbustos y los árboles dibujados arman cada racimo de hojas con dos láminas cruzadas (`tarjeta` en `entorno.js`), para que la copa tenga cuerpo de cerca; la lámina que queda de canto se desvanece en el sombreado.
- En la oclusión ambiental del escritorio, lo recortado por transparencia (hojas, pasto, juncos, mallas de cerco) no entra en la pasada común de normales, que lo vería como láminas macizas: se dibuja en una segunda pasada con un material gemelo del suyo, que conserva el recorte y escribe la normal de la cara (`prepararAO` en `world.js`). Así las copas se sombrean por dentro y lo que hay detrás del follaje no se trasluce sobre él.

## Objetos escaneados (`objetos.js`)

La mesa con bancas, las sillas, los tambores, cajones y neumáticos de la faena, y la utilería de los acopios y de las estaciones (cajas de herramientas, generador, bidones, carros de carga, escaleras de tijera, cajas plásticas y de cartón, cilindro de gas, combo, bolsas, una banca, sacos de cemento, compresor, carro de soldar, carro de bodega, barreras de hormigón, un salvavidas, gabinetes eléctricos, carro de herramientas, pala, picota, taladro, chaleco salvavidas, basureros, carretilla, betonera, troncos y un tocón, serrucho, hacha, foco colgante, focos de faena, foco de muro, carrete de manguera, estanterías, escalera de tramos y binoculares) son modelos escaneados (GLB, licencia CC0; créditos en `assets/objetos/LICENCIA.txt`), preparados con `tools/objetos/preparar.py`, que además une las piezas de un mismo material y simplifica con gltfpack las mallas de más de 6.000 triángulos. De cada objeto hay también una versión liviana (`<objeto>.ligero.glb`, unos 1.500 triángulos y texturas de 256 px), que es la que se carga en las gafas autónomas (o con `personas=ligero`), y los objetos que quedan a más de 45 m de la cámara en realidad virtual (260 m en el computador) se ocultan (`ocultarLejanos`): medido en la sesión de gafas emulada, sin esas dos medidas la utilería duplicaba las llamadas de dibujo y los triángulos por cuadro. Se piden con `import { ponerObjeto } from '../objetos.js'` y `ponerObjeto(nombre, lugares, { padre })`, donde cada lugar es `[x, y, z, giro, escala, tumbado]`; todas las copias de un modelo salen en una sola llamada de dibujo y aparecen al terminar la descarga. Para sumar un objeto se agrega su nombre a `LISTA` en la herramienta y se vuelve a ejecutar.

La utilería de cada estación está en la tabla `UTILERIA` de `objetos.js`, en coordenadas de la estación (`[objeto, x, z, giro, tumbado, alto]`); `world.js` la coloca con `ambientar` al armar la estación, apoyada en el terreno. Va en lugares despejados, fuera del paso y lejos de lo que se mide o se arrastra. Un modelo cuyo origen queda fuera de su planta se centra al colocarlo. Los sacos de cemento sobre pallet salen de `pilaDeSacos` (trabados por capas, con una malla de pocos triángulos, `cement_bag_pila`); las carretillas de las estaciones y de los acopios son el mismo modelo escaneado (rueda hacia +x) y la carga que llevan (hormigón, arena, tierra, escombros) la dibuja cada estación encima. Un modelo que no viene de Poly Haven se prepara con `tools/objetos/preparar_glb.py` y, si es un escaneo por fotogrametría, antes se reduce con `tools/objetos/rehornear.py` (Blender).

Texturas fotográficas con su tamaño real: `import { materialFoto, uvEnMetros, cajaMetros } from '../texturas.js'`. `materialFoto(nombre, { color, escala, normalScale, metalness, ... })` devuelve un material con color, relieve y un mapa de oclusión, rugosidad y metal (`assets/texturas/fotos/`, de Poly Haven), que supone las UV en metros: `cajaMetros(ancho, alto, fondo)` es una caja con esas UV y `uvEnMetros(geo, ancho, alto)` las ajusta en un plano. Con `foto=0` se usa el color medio de cada foto. Fotos disponibles: `pine_bark`, `corrugated_iron_02`, `container_side`, `plywood`, `brushed_concrete` y `raw_plank_wall`; para sumar otra, agrégala a `LISTA` en `tools/texturas/preparar.py` y a `INDICE` en `guia4/texturas.js`.

## Vehículos (`vehiculos.js`)

Los autos y el cargador frontal son modelos realistas (GLB con texturas WebP, licencia CC BY 4.0; créditos en `assets/vehiculos/LICENCIA.txt`). Una estación los pide con `import { crearAuto, crearCargador } from '../vehiculos.js'`.

- `crearAuto('sedan' | 'hatchback', { escala })` y `crearCargador({ escala })` devuelven un grupo de inmediato; el modelo aparece cuando termina la descarga (`grupo.userData.listo` es la promesa). El marco es x hacia adelante, y hacia arriba, z a la derecha, con el origen en el suelo y al centro de los ejes.
- Un auto rueda con `auto.userData.girar(recorrido)`, con el recorrido en metros. El modelo trae carrocería, vidrios, luces y ruedas; el habitáculo, el conductor y las patentes los pone la estación (ver `autos.js`).
- Cada auto tiene unos 7.000 triángulos y 5 texturas; el cargador, 94.500 triángulos y 11 texturas de 1024 px (en las gafas el relieve y la rugosidad bajan a 512 px). Usa un solo cargador por estación.
- Modelos nuevos: agrégalos en `tools/vehiculos/preparar.py` (extrae el modelo, lo deja en el marco de la escena, lleva las texturas a WebP y borra marcas comerciales) y regenera con `python tools/vehiculos/preparar.py <carpeta con los GLB originales>`. Anota autor, fuente y cambios en `assets/vehiculos/LICENCIA.txt`.

## Revisar una estación sin el navegador

Con el servidor local corriendo (`npm start`), `node tests/captura.mjs "<ruta>" salida.png [ancho] [alto] [segundos]` guarda una imagen hecha con Chrome sin ventana. Parámetros útiles de `guia4/index.html`: `estacion=<id>`, `solo=1` (carga solo esa estación, mucho más rápido), `ui=0` (sin interfaz), `vr=1` (cámara en `vista.vr.pos`, a 1,6 m de altura), `cam=x,y,z&mira=x,y,z` (cámara en coordenadas de la estación) e `info=1` (llamadas de dibujo, triángulos y errores de carga en la esquina). Una captura tarda alrededor de un minuto.

## Controles de escritorio (`dom`)

```js
dom: [
  { tipo: 'rango', etiqueta: 'x', min, max, paso, get, set, formato: (v) => texto },
  { tipo: 'boton', etiqueta: 'Ir al óptimo' | () => texto, accion },
  { tipo: 'interruptor', etiqueta: 'Revelar solución', get, set },
]
```

## Pedagogía común

- Optimización: muestra la función objetivo con dos variables, la ecuación que liga las variables y la función de una variable con su dominio. Ofrece «Ir al óptimo» y «Revelar solución». La solución (valor crítico, criterio y respuesta con unidades) aparece solo al revelar. Señala los extremos del dominio en el gráfico.
- Razón de cambio: anima el fenómeno con el reloj. Muestra la ecuación que relaciona las variables y su derivada respecto del tiempo, las lecturas de las variables y sus razones, y el instante del problema con un botón «Ir al instante». La tangente del gráfico en el instante actual muestra la razón. La respuesta aparece solo al revelar.

## Cómo probar

1. `npm test` y `node --check guia4/estaciones/<id>.js` desde la carpeta del repositorio.
2. `npm start` y abre `http://localhost:8123/guia4/index.html?estacion=<id>`. La estación debe cargar sin errores en la consola; si falla, el mundo muestra un cartel «en construcción» en su lugar. `window.__g4.estaciones` indica qué estación tuvo error.
3. Revisa la vista de escritorio y la vista desde `vista.vr.pos`, a 1,6 m de altura y mirando hacia -z local. Comprueba que la escena se vea realista, que los paneles se lean y que no haya objetos atravesados ni flotando.
4. Para la sesión de realidad virtual sin casco, abre `tests/xr-guia4.html` después de `npm install`: emula unas Meta Quest 3.
