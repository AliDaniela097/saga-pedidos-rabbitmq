# AUDITORÍA SEMANA 10 — SagaPedidos (Saga de Pedidos + OpenTelemetry)

Proyecto: `saga-pedidos-rabbitmq` (semana 6) instrumentado con OpenTelemetry y Jaeger (semana 10).
Autora: Alisson Basantes · Materia: Integración de Sistemas (PUCE)
Fecha del informe: 30 de noviembre de 2026
Tipo de auditoría: **no destructiva**. No se modificó ningún archivo de tu proyecto.

---

## 0. Cómo se hizo (y qué NO se hizo)

**Qué se revisó**

| Área | Archivos |
|---|---|
| Frontend (página) | `nestjs-frontend-saga/public/index.html` (200 líneas), `styles.css` (322), `app.js` (566). Tu guía los llama `index.html`, `styles.css` y `script.js`; en tu proyecto el tercero se llama `app.js`. |
| Backend del frontend | `nestjs-frontend-saga/src/` → `main.ts`, `app.controller.ts`, `historial.ts`, `servicios.ts`, `app.module.ts` |
| Servicios | `nestjs-pedido-service`, `nestjs-inventario-service` (con `almacen.ts`), `nestjs-pago-service`, `nestjs-notificaciones-service`, `nestjs-orquestador-pedidos` |
| Semana 10 | `tracing.ts` y los cambios en `main.ts` y `app.controller.ts` de los servicios (los hicimos juntas en tu carpeta local) |

**Cómo se midió la página.** Abrí la página en Chrome real controlado con Playwright, con las mismas cabeceras de seguridad (CSP) que pone tu `main.ts`, a 320, 390, 768 y 1280 px de ancho. Usé además axe-core (reglas WCAG 2.0, 2.1 y 2.2 AA y buenas prácticas), navegación con la tecla Tab, cálculo de contraste y muestreo de píxeles.

**Límites honestos de esta auditoría**

- La página se probó contra una **API simulada** con datos parecidos a los tuyos (4 productos, 4 pedidos en distintos estados). No se probó contra RabbitMQ ni contra tu Render.
- Las fuentes de Google (Manrope) no cargaron en el entorno de prueba, así que se usó la fuente de respaldo. Los anchos de texto reales pueden variar un poco. Ese fallo de carga **no** es un defecto de tu código.
- No se probó con lector de pantalla real (NVDA, VoiceOver, TalkBack) ni en un teléfono físico. Todo lo que dependa de eso está marcado **por verificar**.
- El código de los servicios se leyó del repositorio clonado (commit `35bb59f`), que **no incluye** tus cambios locales de la semana 10 hasta que hagas el commit. Esos cambios se describen según lo que implementamos en tu carpeta.
- Ya existe un `AUDITORIA.md` en tu repositorio (fecha 25/10/2026). Este informe lo usa como referencia, no lo copia. Donde coincido o corrijo algo, lo indico.

---

## 1. Resumen ejecutivo

**Veredicto general:** la base técnica es sólida (HTML semántico, buen manejo de formularios y errores, saga con compensación e idempotencia, trazas de la semana 10 funcionando). Pero hay **dos errores visibles de CSS/HTML que afectan a cualquier usuario hoy** y que la auditoría anterior no detectó:

1. Una clase CSS repetida (`.aviso`) hace que las insignias "Rechazado" y "Poco stock" **floten fijas sobre la página** en lugar de mostrarse en su lugar.
2. El banner "En pausa por inactividad" **se ve siempre**, aunque el código intenta ocultarlo.

| Gravedad | Cantidad | Hallazgos |
|---|---|---|
| Crítico | 1 | H-01 |
| Alto | 2 | H-02, H-03 |
| Medio | 5 | H-04 a H-08 |
| Bajo | 4 | H-09 a H-12 |

**Lo que sí cumple (verificado):** sin desbordamiento horizontal en 320/390/768/1280 px, sin errores de JavaScript, foco visible en los 35 elementos tabulables, enlace "Saltar al contenido", estructura con `main`/`header`/`nav`/`footer`, contraste de texto ≥ 4,5:1 en todos los pares medidos salvo el placeholder, objetivos táctiles ≥ 44 px en pantallas táctiles, sin imágenes que necesiten texto alternativo, etiquetas en todos los campos, errores con `role="alert"`, y pausa para la actualización automática. Detalle en la sección 6.

**Cruce con la auditoría anterior:** el hallazgo A-01 de `AUDITORIA.md` (desbordamiento de 37 px a 320 px) **está resuelto**: medí `scrollWidth = 320` a 320 px y también 390, 768 y 1280.

---

## 2. Hallazgos por gravedad

### CRÍTICO

#### H-01 · La clase `.aviso` se usa para dos cosas distintas y rompe las insignias — **Crítico [UX / WCAG 1.3.1, 1.4.1]**

- **Qué pasa:** la clase `aviso` está definida como el *toast* flotante (`position: fixed; left: 50%; bottom: 24px`), pero el mismo nombre se reutiliza para la insignia amarilla de estado. Todo elemento `<span class="insignia aviso">` hereda `position: fixed` y se va a la parte de abajo de la pantalla.
- **Medido en el navegador:** hay **3 elementos** afectados en la página con datos de ejemplo: "Poco stock" (sección Productos), "Rechazado" (un pedido) y "Rechazado" (leyenda de "Cómo funciona"). Los tres quedan **apilados en el mismo punto** (a 390 px: x=138, y=771; a 1280 px: x=583, y=727). `elementFromPoint` en el centro de la insignia devuelve otro elemento, es decir, se tapan entre sí.
- **Consecuencias:** (a) el estado "Rechazado" y "Poco stock" desaparece de su tarjeta; (b) una insignia "Rechazado" queda flotando permanentemente sobre el contenido (en la captura a 390 px tapa el campo "Stock inicial"); (c) la leyenda de estados de "Cómo funciona" pierde un elemento; (d) una persona usuaria ve el aviso flotante sin contexto.
- **Evidencia concreta:**
  - `styles.css:260-264` → `.aviso { position: fixed; left: 50%; bottom: 24px; transform: translateX(-50%); ... background: var(--oscuro); color: #fff; ... }`
  - `styles.css:207` → `.insignia.aviso { background: var(--aviso-fondo); color: var(--aviso); }`
  - `app.js:40` → `Rechazado: 'aviso'` en `CLASE_ESTADO`
  - `app.js:172` → `p.stock <= 3 ? ['Poco stock', 'aviso']`
  - `index.html:181` → `<span class="insignia aviso">Rechazado</span>`
  - `index.html:193-194` → los toasts reales (`id="aviso"` y `class="aviso mal"`)
- **Recomendación:** renombrar la variante de color de las insignias para que no choque (por ejemplo `.insignia.alerta`, o `.insignia.amarillo`) en `styles.css:207`, `app.js:40`, `app.js:172` e `index.html:181`. Alternativa mínima: acotar el toast con un selector que no afecte a las insignias (`div.aviso`, o cambiar el toast a `.toast`).
- **Cómo repetir la prueba:** ver sección 5 (P-01).

---

### ALTO

#### H-02 · El banner "En pausa por inactividad" se ve siempre y no se puede ocultar — **Alto [UX / WCAG 1.3.1]**

- **Qué pasa:** el HTML lo declara oculto (`hidden`), pero el CSS le pone `display: flex`, que **gana** sobre el `display: none` que el navegador aplica al atributo `hidden`. Resultado: el banner aparece desde que se abre la página, y al pulsar "Reanudar" el código vuelve a poner `hidden = true`, pero sigue visible.
- **Medido:** `hidden = true`, `getComputedStyle(...).display = "flex"`, alto 143 px a 390 px de ancho. axe-core lo reporta como contenido fuera de regiones (regla `region`, impacto moderado) porque está visible y no está dentro de `main`.
- **Por qué importa:** muestra un mensaje falso ("está en pausa") mientras la página sí actualiza, empuja el contenido hacia abajo y es lo que viste en Render y te confundió ("En pausa por inactividad..."). Es un error de código, no del servicio.
- **Evidencia:** `index.html:35` (`<div class="pausa" id="bannerPausa" hidden>`), `styles.css:285-289` (`.pausa { display: flex; ... }`), `app.js:366-377` (`pausar()` y `reanudar()` solo cambian `hidden`). Fíjate que el propio proyecto ya corrigió el mismo problema para el toast en `styles.css:266` (`.aviso[hidden] { display: none; }`), pero no para `.pausa`.
- **Recomendación:** añadir `.pausa[hidden] { display: none; }` en `styles.css`. Como regla general: toda clase que ponga `display` y use `hidden` necesita su regla `[hidden]`. Además, mover el banner dentro de `main` o darle `role="status"` para que lo anuncien los lectores de pantalla cuando aparezca de verdad.

#### H-03 · API pública sin autenticación ni límite de peticiones — **Alto [Seguridad, backend]**

- **Qué pasa:** `INTERNAL_TOKEN` protege solo la conversación frontend → Pedido/Orquestador. Pero el propio frontend (el que está en Internet) acepta de cualquiera: crear productos, reponer stock y crear pedidos. Tampoco hay límite de peticiones.
- **Evidencia:** `nestjs-frontend-saga/src/app.controller.ts` → `@Post('productos')`, `@Post('productos/:id/reponer')`, `@Post('pedidos')`, `@Post('servicios/despertar')` sin guardia; `main.ts` no instala ningún limitador. Coincide con el hallazgo C-01 de `AUDITORIA.md`.
- **Atenuantes reales:** hay validación de tipos y rangos (cantidad 1-1000, nombre 1-60, stock 0-100000), CSP y cabeceras de seguridad en `main.ts:14-26`, y datos de demostración. Para un taller es aceptable; para producción no.
- **Recomendación:** limitar peticiones (por ejemplo `@nestjs/throttler`), y exigir un token o inicio de sesión para las operaciones que modifican datos. Documentar que es una demo pública.

---

### MEDIO

#### H-04 · El texto de ejemplo (placeholder) no llega a 4,5:1 — **Medio [WCAG 1.4.3]**

- **Medido:** color del placeholder del navegador `rgb(117,117,117)` sobre el fondo del campo `#f2f1ee` → **4,08:1** (mínimo 4,5:1 para texto normal).
- **Evidencia:** `index.html:130` (`placeholder="Ej. Audífonos"`); `styles.css:161-164` no define `::placeholder`.
- **Recomendación:** `input::placeholder { color: var(--tinta-suave); opacity: 1; }` (`#6a6560` sobre `#f2f1ee` da 5,1:1).

#### H-05 · Botón de alternancia con `aria-pressed` y texto que cambia — **Medio [WCAG 4.1.2]**

- **Qué pasa:** `#btnAuto` cambia su texto entre "Pausar actualización" y "Reanudar actualización" **y además** alterna `aria-pressed`. Un lector de pantalla dirá "Reanudar actualización, presionado", que es contradictorio.
- **Medido:** tras pulsarlo, texto = "Reanudar actualización", `aria-pressed = "true"`.
- **Evidencia:** `index.html:147` y `app.js:491-497`.
- **Recomendación:** o bien dejar el texto fijo ("Actualización automática") y usar solo `aria-pressed`, o bien cambiar el texto y **quitar** `aria-pressed`.

#### H-06 · Barra de navegación pegajosa sin fondo y más alta que el margen de desplazamiento — **Medio [UX / WCAG 2.4.11 relacionado]**

- **Medido (≤ 960 px):** la barra mide **119 px** de alto y su borde inferior queda en y=129; `scroll-padding-top` es **96 px**. Al ir a "Hacer pedido", el título `h2` queda en y=123, es decir **6 px por debajo del borde de la barra**. Además la barra `.nav` no tiene fondo propio: al desplazarse, el logo y el botón "Nuevo pedido" se pintan encima del contenido (en la captura a 390 px el texto "SagaPedidos" se superpone con la etiqueta "Producto").
- **Foco tapado:** al recorrer los 35 elementos con Tab (320 y 1280 px) **ningún** control quedó detrás de la barra. Eso **cumple** 2.4.11 en lo medido; el riesgo es en el salto de anclas.
- **Evidencia:** `styles.css:26` (`scroll-padding-top: 96px`), `styles.css:53-57` (`.nav` sticky sin `background`), `styles.css:300-305` (tres filas en móvil).
- **Recomendación:** darle fondo a `.nav` (por ejemplo `background: var(--fondo)` con un poco de borde o sombra) y subir `scroll-padding-top` a ≥ 140 px en móvil.

#### H-07 · Entrega de mensajes sin garantías y reserva no idempotente tras compensar — **Medio [Backend]**

- **Qué pasa:** las colas son `durable: false` y los consumidores no confirman manualmente (ACK). Si RabbitMQ o un servicio se reinicia, se pierden eventos en vuelo. Además, `reservar()` es idempotente solo mientras existe la reserva; `liberar()` la borra, así que un `pedido_creado` repetido **después** de compensar volvería a descontar stock.
- **Evidencia:** `nestjs-inventario-service/src/app.controller.ts:54` (`if (datos.reservas[...]) return { ok: true }`) y `:76-83` (`delete datos.reservas[correlationId]`); `queueOptions: { durable: false }` en los `main.ts` y `app.module.ts`.
- **Atenuante:** es el comportamiento esperado de un taller (semana 6 lo explica); el escenario del duplicado es un caso límite.
- **Recomendación:** colas `durable: true`, `noAck: false` con DLQ, y guardar un registro de pedidos ya procesados (incluso los compensados). Coincide con A-03 de `AUDITORIA.md`.

#### H-08 · Semana 10: cobertura de trazas incompleta y dependencia de `localhost:4318` — **Medio [Observabilidad]**

- **Qué pasa:** instrumentaste Pedido, Inventario, Pago y Notificaciones. **No** el Orquestador (`nestjs-orquestador-pedidos`) ni el frontend, así que los pedidos "Orquestada" no aparecen como un recorrido completo en Jaeger. Además, `tracing.ts` envía por defecto a `http://localhost:4318/v1/traces`: en Render ese destino no existe y el exportador intentará conectarse y fallará de forma repetida (ruido en los logs; el efecto exacto es **por verificar**).
- **Evidencia:** `tracing.ts` en cada servicio (`process.env.OTEL_EXPORTER_OTLP_TRACES_ENDPOINT ?? 'http://localhost:4318/v1/traces'`); falta `tracing.ts` en `nestjs-orquestador-pedidos`.
- **Recomendación:** si tu docente lo pide, añadir el mismo `tracing.ts` al orquestador. Para Render, no desplegar los cambios de tracing o definir `OTEL_SDK_DISABLED=true` (opción **sin probar** en tu proyecto).

---

### BAJO

#### H-09 · `aria-label` en un `div` sin rol — **Bajo [ARIA]**
- `index.html:80` → `<div class="cifras" aria-label="Resumen">`. axe-core lo marca como `aria-prohibited-attr` (a revisar). Un `div` sin rol no admite nombre accesible.
- **Recomendación:** darle `role="group"` junto con el `aria-label`, o quitar el `aria-label`.

#### H-10 · Tarjetas de pedido sin título propio — **Bajo [Estructura]**
- `app.js:311` crea `<article class="tarjeta pedido">` sin encabezado ni `aria-label`. Con lector de pantalla se oye "artículo" repetido. **Por verificar** con lector real.
- **Recomendación:** `aria-labelledby` apuntando al texto del pedido, o un `h3` oculto visualmente.

#### H-11 · Pedido sin protección en lectura por id — **Bajo [Backend]**
- `nestjs-pedido-service/src/app.controller.ts` → `@Get(':id')` no llama a `exigirToken`. Los ids son aleatorios de 8 hex (`cid-xxxxxxxx`), así que el riesgo es bajo, pero es inconsistente con el POST.

#### H-12 · Escritura síncrona de JSON en cada evento — **Bajo [Rendimiento / Backend]**
- `historial.ts:62-76` y `almacen.ts:34-45` usan `writeFileSync` + `renameSync` (correcto para no dejar el JSON a medias) pero bloquean el hilo en cada traza o cambio de stock. Con tope de 200 pedidos es aceptable en el taller.

---

## 3. Evidencia concreta (índice archivo → elemento)

| ID | Archivo : línea | Elemento / regla |
|---|---|---|
| H-01 | `styles.css:260-267`, `styles.css:207` | `.aviso` (toast) vs `.insignia.aviso` |
| H-01 | `app.js:40`, `app.js:172`; `index.html:181` | Valores `'aviso'` y `<span class="insignia aviso">` |
| H-02 | `index.html:35`; `styles.css:285-289`; `app.js:366-377` | `#bannerPausa` con `hidden` y `display:flex` |
| H-03 | `app.controller.ts` (frontend) | `@Post` sin guardia |
| H-04 | `index.html:130`; `styles.css:161-164` | `#inpNombre` placeholder |
| H-05 | `index.html:147`; `app.js:491-497` | `#btnAuto` |
| H-06 | `styles.css:26`, `53-57`, `300-305` | `.nav` sticky, `scroll-padding-top` |
| H-07 | `inventario/app.controller.ts:54, 76-83` | `reservar()` y `liberar()` |
| H-08 | `*/src/tracing.ts` | Falta en orquestador; endpoint por defecto |
| H-09 | `index.html:80` | `.cifras` |
| H-10 | `app.js:311` | `article.pedido` |

---

## 4. Recomendaciones (resumen por prioridad)

1. **H-01** renombrar la clase de la insignia amarilla (30 minutos, mayor impacto).
2. **H-02** añadir `.pausa[hidden] { display: none; }` (1 línea).
3. **H-04** color de `::placeholder` (1 línea).
4. **H-05** decidir entre texto fijo + `aria-pressed` o texto cambiante sin `aria-pressed`.
5. **H-06** fondo para `.nav` y más `scroll-padding-top` en móvil.
6. **H-03 y H-07** son mejoras de arquitectura: anótalas como "trabajo futuro" en tu informe.
7. **H-08** solo si el docente exige que la saga orquestada también aparezca en Jaeger.

---

## 5. Pruebas que deben repetirse después de corregir

| ID | Prueba | Resultado esperado |
|---|---|---|
| P-01 | Abrir la página con al menos 1 producto de stock ≤ 3 y 1 pedido "Rechazado". En la consola: `[...document.querySelectorAll('.insignia')].filter(e=>getComputedStyle(e).position==='fixed').length` | `0` |
| P-02 | Cargar la página y ejecutar `getComputedStyle(document.getElementById('bannerPausa')).display` | `"none"` al inicio; `"flex"` solo después de 20 min sin actividad; "Reanudar" lo vuelve a `"none"` |
| P-03 | `getComputedStyle(document.getElementById('inpNombre'),'::placeholder').color` y calcular el contraste con `#f2f1ee` | ≥ 4,5:1 |
| P-04 | Pulsar "Pausar actualización" con un lector de pantalla (NVDA/VoiceOver) | Se anuncia un solo estado, sin contradicción |
| P-05 | A 320 y 390 px, ir a "Hacer pedido" con el menú y comprobar que el título queda visible; desplazarse y ver que el logo no se superpone con el contenido | Sin superposición |
| P-06 | Recorrer la página con Tab (320 y 1280 px) | Todos los controles con contorno visible y ninguno detrás de la barra |
| P-07 | Desbordamiento: `document.documentElement.scrollWidth <= innerWidth` a 320, 390, 768 y 1280 px | Verdadero en los cuatro |
| P-08 | Ejecutar axe-core (wcag2a, wcag2aa, wcag21aa, wcag22aa) | 0 violaciones; H-09 revisado |
| P-09 | Espaciado de texto WCAG 1.4.12 (interlineado 1,5; letras 0,12 em; palabras 0,16 em) a 320 px | Sin recortes ni desbordamiento |
| P-10 | Con Chrome en un teléfono real (390 px): tocar todos los botones | Objetivos ≥ 44 px, sin tocar uno por otro |
| P-11 | `docker compose`/RabbitMQ: crear 5 pedidos y confirmar en Jaeger que cada uno tiene trazas de 4 servicios | Recorrido completo; si añades el orquestador, también los orquestados |
| P-12 | Con `reservar` ya compensado, reenviar el mismo `pedido_creado` | No debe descontar stock otra vez (tras corregir H-07) |

---

## 6. Criterios que sí cumplen (verificados)

| Criterio | Resultado | Cómo se comprobó |
|---|---|---|
| Idioma de la página (WCAG 3.1.1) | **Cumple** | `<html lang="es">` |
| Título, viewport y zoom (1.4.4) | **Cumple** | Sin `user-scalable=no` |
| Estructura semántica | **Cumple** | `header`, `nav aria-label="Secciones"`, `main#contenido`, `section aria-labelledby`, `footer` |
| Jerarquía de encabezados | **Cumple** | Un `h1`; `h2` por sección; `h3` bajo `h2` (Nuevo producto, Coreografía, Orquestación, Trazabilidad, Qué verás en los estados). No hay saltos de nivel |
| Saltar al contenido (2.4.1) | **Cumple** | `a.saltar` es el primer elemento con Tab y lleva a `main#contenido` |
| Nombres accesibles (4.1.2) | **Cumple** | Campos con `label` envolvente; botones "Reponer" con `aria-label` que incluye el texto visible (2.5.3); cerrar aviso con `aria-label` |
| Textos alternativos (1.1.1) | **Cumple** | No hay `<img>`; el favicon y los fondos son decorativos; los iconos usan `aria-hidden="true"` |
| Contraste de texto (1.4.3) | **Cumple, salvo H-04** | Pares medidos: insignias 4,79–6,78:1; texto suave 5,14–5,76:1; pills 4,70:1; aviso de error 8,33:1; texto de tarjeta oscura 8,63–12,67:1; chips sobre el degradado 4,66–7,62:1 (muestreo de píxeles) |
| Contraste de componentes (1.4.11) | **Cumple** | Borde de campos 5,1:1. Los botones claros y filtros tienen borde de 1,29:1, pero la etiqueta de texto los identifica; el estado activo del filtro se marca con una barra inferior de 18:1 y `aria-pressed` |
| Navegación con teclado (2.1.1) | **Cumple** | 35 paradas con Tab en orden lógico; todo se maneja con botones y enlaces reales |
| Foco visible (2.4.7) | **Cumple** | `:focus-visible` de 3 px; en superficies oscuras se invierte a blanco (medido `rgb(255,255,255)`); 0 elementos sin contorno |
| Foco no oculto (2.4.11) | **Cumple en lo medido** | Ningún control quedó tapado por la barra; ver riesgo en H-06 |
| Botones y enlaces correctos | **Cumple** | Navegación con `<a href="#...">`, acciones con `<button type="button">`, formularios con `type="submit"` |
| ARIA | **Cumple, salvo H-05 y H-09** | `aria-pressed`, `aria-expanded`, `aria-current="location"`, `role="alert"` y `role="status"` bien usados |
| Objetivos táctiles (2.5.8 AA, ≥ 24 px) | **Cumple** | Todos ≥ 24 px; el único menor (enlace "Pedidos" dentro de una frase, 17 px) es una excepción de WCAG para enlaces en línea. Con puntero táctil (`pointer: coarse`) todos los controles miden ≥ 44 px salvo el logo (27 px) y ese enlace en línea |
| Navegación móvil | **Cumple** | La barra pasa a una segunda fila con desplazamiento horizontal propio; los enlaces siguen siendo tabulables |
| Desbordamiento horizontal / Reflow (1.4.10) | **Cumple** | `scrollWidth` = ancho de ventana a 320, 390, 768 y 1280 px |
| Espaciado de texto (1.4.12) | **Cumple** | Con las reglas de WCAG aplicadas a 320 px: sin desbordamiento; solo se recortó el chip "Conectado", que es visualmente oculto a propósito |
| Pausar contenido que se actualiza (2.2.2) | **Cumple** | Botón "Pausar actualización" y pausa automática por inactividad |
| Errores de formulario (3.3.1) | **Cumple** | `errorForm()` escribe "Error: ...", lo enlaza con `aria-describedby` y está en `role="alert"` |
| Movimiento reducido | **Cumple** | `prefers-reduced-motion` desactiva el desplazamiento suave y la animación |
| Errores de JavaScript | **Cumple** | Sin `pageerror` en los cuatro anchos; hay manejadores globales (`error`, `unhandledrejection`) |
| Seguridad del frontend | **Cumple** | Todo el texto se inserta con `textContent`; CSP restrictiva; sin `innerHTML` |
| Backend: validación de entradas | **Cumple** | Rangos y tipos en frontend, pedido, orquestador e inventario |
| Backend: persistencia segura | **Cumple** | Escritura en archivo temporal y `rename`; copia `.corrupto` si el JSON está dañado |
| Backend: resiliencia | **Cumple** | Timeouts, compensación con 3 reintentos en el orquestador, trazas sin romper el flujo (`try/catch`) |

---

## 7. Arquitectura del proyecto

### 7.1 Vista general

```
                           Navegador (public/: index.html + styles.css + app.js)
                                          │  HTTP /api  (cada 2 s o 8 s)
                                          ▼
                 ┌────────────────────────────────────────────┐
                 │ FrontendSaga  (NestJS, puerto 3003)        │
                 │  - sirve la página                         │
                 │  - /api/productos, /api/pedidos ...        │
                 │  - escucha trazas_queue → data/pedidos.json│
                 └───────┬──────────────────────┬─────────────┘
          send (RPC)     │                      │ HTTP POST
          listar/crear   ▼                      ▼
        ┌───────────────────────┐   ┌───────────────────────────┐
        │ Inventario (RMQ)      │   │ Pedido :3000  (coreografía)│
        │ data/inventario.json  │   │ Orquestador :3002         │
        └───────────────────────┘   └───────────────────────────┘

   COREOGRAFÍA (eventos, nadie dirige)
   Pedido ─pedido_creado→ Inventario ─inventario_reservado→ Pago
        Pago ─pago_procesado→ Notificaciones           (camino feliz)
        Pago ─pago_fallido→ Inventario ─inventario_liberado→ Pedido  (compensación)

   ORQUESTACIÓN (un director llama y espera)
   Orquestador ─send→ Inventario, Pago, Notificaciones (en orden);
   si el pago falla, el Orquestador ordena liberar el inventario.

   TRAZABILIDAD
   Todos publican {correlation_id, event, service, status} en trazas_queue
   → el frontend reconstruye el recorrido y deduce el estado del pedido.

   SEMANA 10 (observabilidad)
   Cada servicio: tracing.ts (OpenTelemetry) ─OTLP/HTTP :4318→ Jaeger (UI :16686)
   El trace_id viaja dentro de los mensajes de RabbitMQ (W3C traceparent).
```

### 7.2 Responsabilidades

| Componente | Puerto | Responsabilidad | Cómo se comunica |
|---|---|---|---|
| FrontendSaga | 3003 | Página, API para el navegador, historial de pedidos | HTTP, `send` a Inventario, escucha `trazas_queue` |
| PedidoService | 3000 | Crear pedido (coreografía), recibir rechazo y liberación | HTTP + RabbitMQ (`pedido_queue`) |
| InventarioService | — | Productos, reservar y liberar stock (transacción local y compensación) | RabbitMQ (`inventario_queue`) |
| PagoService | — | Simular pago (~40 % falla a propósito) | RabbitMQ (`pago_queue`) |
| NotificacionesService | — | Confirmar al cliente | RabbitMQ (`notificaciones_queue`) |
| Orquestador | 3002 | Dirigir la saga paso a paso y decidir compensaciones | HTTP + `send` por RabbitMQ |
| RabbitMQ | 5672 | Bus de mensajes (colas no durables) | AMQP |
| Jaeger (semana 10) | 16686 / 4318 | Recibir y mostrar trazas | OTLP/HTTP |

### 7.3 Dónde vive el estado

- Inventario: `data/inventario.json` (productos y reservas).
- Frontend: `data/pedidos.json` (hasta 200 pedidos, estado **deducido** de las trazas).
- Pedido y Orquestador: en memoria (hasta 1000 pedidos).
- Trazas OpenTelemetry: en memoria de Jaeger all-in-one (se pierden al reiniciar el contenedor).

---

## 8. Patrones de diseño usados (y dónde ver cada uno)

| Patrón | Qué es | Dónde está en tu proyecto |
|---|---|---|
| **Arquitectura dirigida por eventos (EDA)** | Los servicios se avisan con eventos en vez de llamarse directamente | `emit('pedido_creado')`, `inventario_reservado`, `pago_fallido`... en los `app.controller.ts` |
| **Saga coreografiada** | Cada servicio reacciona al evento anterior; nadie dirige | Pedido → Inventario → Pago → Notificaciones |
| **Saga orquestada** | Un director llama a cada paso y decide qué hacer si falla | `nestjs-orquestador-pedidos/src/app.controller.ts` (`crearPedidoOrquestado`) |
| **Transacción compensatoria** | Para deshacer un paso ya hecho se ejecuta la acción inversa | `liberar()` en Inventario, disparada por `pago_fallido` u `orq_liberar_inventario` |
| **Consistencia eventual** | El resultado final no es instantáneo | El pedido nace "En proceso" y la página lo actualiza después |
| **Idempotencia** | Repetir una operación no cambia el resultado | `reservar()` y `liberar()` en Inventario; el orquestador repite la compensación hasta 3 veces |
| **Correlation ID** | Un identificador único que viaja en todos los pasos | `cid-xxxxxxxx` (`randomUUID().slice(0,8)`) |
| **Request / Response sobre mensajería** | Preguntar y esperar respuesta | `@MessagePattern` + `client.send(...)` con `timeout` |
| **Event Sourcing ligero (derivar estado)** | El estado se calcula a partir de lo que ocurrió | `estadoDe()` en `historial.ts` |
| **Aplicación híbrida (HTTP + microservicio)** | Un mismo proceso atiende HTTP y mensajes | `app.connectMicroservice(...)` en Pedido y Frontend |
| **Fire-and-forget para trazas** | Publicar sin esperar ni romper el negocio | `traza()` con `try/catch` en todos los controladores |
| **Health check** | Una ruta que dice "estoy vivo" | `GET /health` en cada servicio (despierta Render) |
| **Configuración por entorno (12-factor)** | Direcciones y tiempos en variables | `RABBITMQ_URL`, `PEDIDO_URL`, `INTERNAL_TOKEN`, `TIMEOUT_*` |
| **Caché de corta duración** | Evitar consultas repetidas | `cacheProductos` de 3 s en el frontend |
| **Escritura atómica** | No dejar archivos a medias | `.tmp` + `renameSync` |
| **Observador / sondeo (polling)** | El navegador consulta periódicamente | `ciclo()` en `app.js` con 2 s o 8 s |
| **Instrumentación automática + manual (semana 10)** | Spans automáticos de HTTP/AMQP y spans propios para la lógica | `tracing.ts` + spans `procesar pago` y `reservar inventario` |

**Principios SOLID visibles:** responsabilidad única por servicio (cada uno hace una cosa); inversión de dependencias mediante `@Inject('NOMBRE_SERVICE')` de NestJS. **Deuda de diseño señalada:** la función `traza()` está copiada en 5 controladores (la auditoría anterior lo marcó como B-01).

---

## 9. Conceptos de la semana 6 (para estudiar)

Fuente: `teoria semana 6.pdf` del proyecto.

1. **Arquitectura dirigida por eventos (EDA).** Los componentes se comunican con **eventos** (hechos que ya ocurrieron: "PedidoCreado") en lugar de pedirse cosas directamente.
2. **Evento vs. comando.** Un evento dice "esto pasó" y quien lo recibe decide qué hacer. Un comando dice "haz esto".
3. **Bus de eventos / broker.** Intermediario que recibe y entrega los mensajes. Aquí, RabbitMQ.
4. **RabbitMQ (AMQP).** Productor → *exchange* → *cola* → consumidor. Conceptos clave: **ACK** (el consumidor confirma que procesó el mensaje), **DLQ** (cola de mensajes que fallaron), colas durables o no durables.
5. **Kafka (comparación).** Es un **registro** (log) en particiones con *offsets*; permite releer eventos. RabbitMQ entrega y borra; Kafka conserva.
6. **Los cuatro desacoplamientos.** Espacial (no sé dónde está el otro), temporal (no tiene que estar activo ahora), semántico (no conozco su lógica interna) y evolutivo (puedo cambiarlo sin romper al otro).
7. **Coreografía.** Cada servicio reacciona a eventos; no hay director. Ventaja: bajo acoplamiento. Costo: es difícil ver el flujo completo.
8. **Orquestación.** Un director llama a los servicios en orden. Ventaja: el flujo está en un solo lugar. Costo: el director es un punto central.
9. **Patrón Saga.** Una operación larga se divide en **transacciones locales**; si una falla, se ejecutan **compensaciones** de los pasos ya hechos. Evita el **commit en dos fases (2PC)**, que bloquea recursos y no escala.
10. **Compensación.** Acción inversa de un paso previo (ejemplo: liberar el stock cuando el pago falla). No siempre borra el pasado: lo contrarresta.
11. **Consistencia eventual.** El sistema llega a un estado correcto, pero no de inmediato.
12. **Idempotencia.** Procesar el mismo mensaje dos veces produce el mismo resultado (necesaria porque los mensajes pueden repetirse).
13. **Correlation ID.** Identificador creado una sola vez que acompaña a todos los eventos de un pedido; permite reconstruir su recorrido.
14. **Logs estructurados (JSON).** Cada línea es un objeto con `timestamp`, `service`, `event`, `correlation_id`, `status`, para poder buscarlos con herramientas.
15. **Contrapresión (backpressure).** Mecanismo para que un consumidor lento no sea ahogado por un productor rápido.

**Cómo se ve en tu proyecto:** `PedidoCreado → InventarioReservado → PagoProcesado/PagoFallido → InventarioLiberado → PedidoCancelado`, con el mismo `cid-...` en cada paso y con la página `Cómo funciona` explicando justo esto.

---

## 10. Conceptos de la semana 10 (para estudiar)

Fuente: `Semana 10 - Libro de la clase 1.pdf` del proyecto.

1. **Observabilidad.** Capacidad de entender qué pasa dentro de un sistema mirando lo que emite. Tiene tres señales: **logs** (qué pasó), **métricas** (cuánto y con qué frecuencia) y **trazas** (por dónde viajó una petición).
2. **Traza (trace).** Recorrido completo de una petición por varios servicios. Tiene un **trace_id**.
3. **Span.** Cada tramo de la traza (una llamada, un procesamiento). Tiene **span_id**, **parent** (quién lo originó), duración y atributos. En Jaeger se ve como una barra en un diagrama de Gantt.
4. **SpanKind.** Rol del span: `SERVER` (recibe una llamada), `CLIENT` (hace una llamada), `PRODUCER` (publica un mensaje), `CONSUMER` (consume un mensaje), `INTERNAL`.
5. **OpenTelemetry (OTel).** Estándar abierto para generar telemetría. Se divide en **API** (lo que usa tu código), **SDK** (la implementación), **exporter** (envía los datos; aquí **OTLP/HTTP**) y opcionalmente el **Collector** (intermediario).
6. **Instrumentación automática vs. manual.** La automática (`getNodeAutoInstrumentations`) crea spans de HTTP, amqplib, etc. sin tocar la lógica. La manual (`tracer.startSpan`) crea spans con significado de negocio.
7. **Propagación de contexto.** Para que varios servicios compartan el mismo `trace_id`, el contexto se **inyecta** (inject) en los mensajes salientes y se **extrae** (extract) en los entrantes. El formato estándar es **W3C `traceparent`**.
8. **Jaeger.** Herramienta para guardar y visualizar trazas. En *all-in-one*: interfaz en el puerto **16686**, recepción OTLP/HTTP en el **4318**.
9. **Otras herramientas.** ELK (logs), Prometheus + Grafana (métricas).
10. **Muestreo (sampling).** No se guardan todas las trazas. *Head sampling* decide al inicio; *tail sampling* decide al final (puede quedarse con las lentas o con error).
11. **SLI / SLO / SLA.** **SLI** es lo que se mide (por ejemplo, el p95 de la duración). **SLO** es la meta interna (95 % de pedidos bajo 200 ms). **SLA** es el compromiso contractual con consecuencias.
12. **Presupuesto de error (error budget).** Lo que el SLO permite fallar: con 95 %, el 5 % restante.
13. **Burn rate.** Qué tan rápido se gasta ese presupuesto.
14. **Percentiles (p50, p95, p99).** El p95 es el valor bajo el cual está el 95 % de las mediciones; muestra la cola lenta que el promedio esconde.
15. **Cuello de botella.** En el diagrama de Gantt, el span más largo que explica la lentitud.
16. **Falla en cascada.** Un servicio lento o caído que arrastra a los demás.
17. **`trace_id` en los logs.** Permite pasar de un log a su traza y viceversa.

---

## 11. Qué se hizo en la semana 10 y por qué

| Paso | Qué hicimos | Por qué |
|---|---|---|
| 0-1 | Docker + RabbitMQ y Jaeger all-in-one en contenedores | Necesitas un lugar donde recibir las trazas |
| 2 | `tracing.ts` en cada servicio (SDK + auto-instrumentaciones + exportador OTLP/HTTP + `service.name`) | Para que cada servicio aparezca con su nombre en Jaeger |
| 3 | `import './tracing.js'` como **primera línea** de `main.ts` | OpenTelemetry debe cargarse antes que HTTP y amqplib para poder envolverlos |
| 4 | Instalar paquetes `@opentelemetry/*` en los 4 servicios | Dependencias del SDK |
| 5 | Ver que la propagación por RabbitMQ era **automática** | La instrumentación de `amqplib` inyecta y extrae `traceparent` |
| 6 | Un pedido normal con los 4 servicios en el mismo trace | Demostrar la propagación de extremo a extremo |
| 7 | Span manual `procesar pago` con estado de error | El span del consumidor termina **antes** de que corra el manejador de Nest; por eso el fallo del pago no se marcaba como error |
| 8 | Span manual `reservar inventario` y retraso temporal de 800 ms (luego revertido) | Provocar un cuello de botella y encontrarlo en el Gantt |
| 9 | SLI/SLO y bitácora | Convertir las mediciones en una meta de calidad |

---

## 12. Bitácora de la semana 10 (Paso 9)

> Los números salen de tus propias trazas en tu Jaeger local. Revisa los identificadores y completa lo que falte antes de entregarla.

**Entorno.** Docker Desktop; contenedores `rabbitmq-integracion` y `jaeger`; Node v24.21.0; cuatro servicios de la Saga de la semana 6 (Pedido, Inventario, Pago, Notificaciones) con OpenTelemetry. Jaeger en `http://localhost:16686`.

**Evidencia 1: propagación de contexto (Paso 5-6).**
Las trazas `0b47173` y `1b24467` muestran los cuatro servicios en el mismo `trace_id`, en este orden: Pedido → Inventario → Pago → Notificaciones. Los spans `inventario_queue process` y `pago_queue process` aparecen anidados bajo el span de publicación de Pedido. **Conclusión:** el contexto viajó por RabbitMQ sin código adicional, gracias a la instrumentación automática de `amqplib` (cabecera `traceparent`).

**Evidencia 2: falla y compensación (Paso 7).**
Las trazas `ce7d459`, `85be0da` y `ece50b2` contienen el span `procesar pago` con estado de **error** (`error=true`). En `ce7d459` el pago falló y se disparó la compensación: Inventario devolvió el stock y Pedido quedó "Cancelado". **Conclusión:** una falla del pago es visible en Jaeger como un icono rojo, y se puede seguir la cadena de compensación completa.

**Evidencia 3: cuello de botella (Paso 8).**
Se añadió temporalmente un retraso de 800 ms en Inventario. Las trazas `1b24467` (959,96 ms) y `ece50b2` (1,05 s) contrastan con las trazas normales de 20 a 155 ms. El span más largo del Gantt fue `reservar inventario`. El registro del terminal de Inventario lo confirma: `duration_ms` de 806 y 819 durante el retraso. **Conclusión:** el cuello de botella se identifica como el span más largo. Después se **revirtió** el retraso y se reinició Inventario.

**Evidencia 4: SLI, SLO y presupuesto de error (Paso 9).**

| Elemento | Definición | Valor |
|---|---|---|
| SLI | p95 de la duración total de la traza de `POST /pedidos` (Crear Pedido) | **104,55 ms** (p50 = 24,24 ms) |
| SLO | 95 % de los pedidos en menos de 200 ms, en 30 días | Cumplido en la muestra: 19 de 20 bajo 200 ms; 18 de 20 bajo 100 ms |
| Presupuesto de error | 5 % de los pedidos | 500 de cada 10 000 pedidos pueden superar 200 ms |
| Excepción observada | Primera petición tras arrancar (arranque en frío) | 647,58 ms |

**Interpretación.** El promedio esconde el arranque en frío; el p95 lo muestra. La meta de 200 ms es razonable para esta saga simulada. El retraso provocado de ~960 ms habría gastado el presupuesto si hubiera ocurrido en producción.

**Dificultades y soluciones.**

| Problema | Solución |
|---|---|
| Docker no estaba corriendo | Abrir Docker Desktop y arrancar los contenedores |
| El `\` de la guía no sirve en PowerShell | Escribir el `docker run` en una sola línea |
| "Cannot GET /pedidos" | Esa ruta es solo POST; se usó `Invoke-RestMethod` |
| Trazas con solo 2 servicios | El producto 1 tenía stock 0 (rechazo); se usó el producto 2 |
| El fallo del pago no salía como error | El span automático ya había terminado; se creó un span propio con `tracer.startSpan` |
| El retraso no se veía | Inventario no se había reiniciado, y un `setTimeout` simple no crea un span largo; se creó el span manual `reservar inventario` |
| Confusión con Render ("En pausa por inactividad") | Jaeger es local; Render no puede enviar trazas a tu localhost. El banner visible era el error H-02 de este informe |

**Declaración de uso de IA** *(la completas tú)*: _Indica qué herramienta de IA usaste, para qué (explicación de conceptos, apoyo con la instrumentación, revisión) y qué verificaste tú misma._

**Commit sugerido** (lo ejecutas tú): `git add .` → `git commit -m "feat(semana10): instrumentación OpenTelemetry + Jaeger"` → `git push`. Ten en cuenta que Render puede redesplegar al recibir el push; los `tracing.ts` buscarán `localhost:4318` en la nube (ver H-08).

---

## 13. Fuentes

- Código de tu proyecto: repositorio `AliDaniela097/saga-pedidos-rabbitmq` (commit `35bb59f`) y tu carpeta local `semana 6`.
- `teoria semana 6.pdf` y `Semana 10 - Libro de la clase 1.pdf` (archivos del proyecto Integración de Sistemas).
- Pautas WCAG 2.2 AA (W3C): criterios 1.1.1, 1.3.1, 1.4.1, 1.4.3, 1.4.4, 1.4.10, 1.4.11, 1.4.12, 2.1.1, 2.2.2, 2.4.1, 2.4.7, 2.4.11, 2.5.3, 2.5.8, 3.1.1, 3.3.1, 4.1.2.
- Herramienta: axe-core (reglas WCAG 2.x AA y buenas prácticas), Playwright con Chrome.
