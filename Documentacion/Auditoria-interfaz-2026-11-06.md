# Auditoría técnica de la interfaz

Fecha: 6 de noviembre de 2026 · Alcance: `Software/` · Código base: `481b854`.

**Actualización posterior:** la pasada `adapt` corrigió A01, A02, A05 y A06. Las cifras y la puntuación del informe inicial se conservan como línea base; las nuevas comprobaciones están en [Seguimiento de adapt](#seguimiento-de-adapt--6-de-noviembre-de-2026).

**7 de noviembre:** `colorize` corrigió A03, A04 y A08. Los 49 pares de color analizados estáticamente y los nueve pares comprobados con estilos computados cumplen sus umbrales. La revisión visual de escritorio y móvil está completada en las vistas y estados documentados en [color y contraste](Color-y-contraste-2026-11-07.md). A07 continúa pendiente.

**24 de diciembre:** se corrigió A07. Si el navegador no puede guardar, la aplicación lo avisa y el pie deja de prometerlo; el detalle está en [Seguimiento de A07](#seguimiento-de-a07--24-de-diciembre-de-2026).

## Veredicto de integridad

**Aprobado con reservas.** La implementación expresa el producto acordado: comparación de variantes, separación entre tienda y sucursal, cotización referencial y operación simulada. Los datos ficticios están identificados; no se presentan integraciones o autenticación como funciones reales.

Las reservas iniciales son técnicas: desbordamientos, contraste insuficiente y ausencia de aviso cuando falla la persistencia. La auditoría inicial no modificó el diseño ni corrigió el código; las correcciones posteriores se registran por separado al final.

El detector de Impeccable emitió una advertencia `overused-font` por `Inter` en `src/styles.css:2`. Se verificó la declaración, pero **no se cuenta como incidencia técnica**: la popularidad de una fuente no demuestra un problema de accesibilidad o rendimiento. No hay una descarga de Inter declarada en la aplicación; la fuente efectiva depende de la disponibilidad local y de sus alternativas. La advertencia no justifica cambiar la identidad visual.

## Resumen y puntuación

**12/20 — Aceptable; requiere mejoras significativas.** Es una valoración de esta revisión, no una certificación WCAG ni una medición de experiencia de usuarios reales.

| Dimensión | Nota | Evidencia principal |
| --- | ---: | --- |
| Accesibilidad | 2/4 | Etiquetas, estructura y foco presentes; contrastes del pie, del foco y de bordes insuficientes. |
| Rendimiento | 3/4 | Compilación ligera para el alcance actual; sin mediciones de campo o carga ampliada. |
| Temas y tokens | 2/4 | Tokens básicos, pero numerosas superficies y estados usan colores literales. |
| Adaptación responsive | 2/4 | Funciona en varias anchuras; hay desbordamiento global en detalle y cotización, y navegación que no cabe a 320 px. |
| Integridad de implementación | 3/4 | Reglas coherentes y pruebas aprobadas; fallo de almacenamiento silenciado pese a la promesa de guardado. |
| **Total** | **12/20** | **Aceptable** |

Se registran **8 incidencias: 0 P0, 4 P1, 4 P2 y 0 P3**. Las prioridades inmediatas son contener los textos ocultos de las tablas, adaptar el menú y corregir los contrastes.

## Método y límites

- Lectura de `PRODUCT.md`, documentación técnica, componentes, páginas, estilos y persistencia.
- Ejecución del detector local: `impeccable detect --json src index.html`, desde `Software/`. Devolvió la advertencia tipográfica descrita arriba y código de salida 2 por hallazgos; produjo un JSON válido.
- Revisión visual y mediciones DOM en el navegador integrado de Codex, sobre `http://127.0.0.1:5180/`. Se probaron tamaños de viewport de 320 × 800, 390 × 844, 768 × 1024 y 1280 × 900, además del tamaño inicial.
- Vistas revisadas: catálogo, detalle del Halcón Milenario, cotización existente con una unidad de Mirax, directorio de tiendas y administración: tiendas, formulario de nueva tienda, recolecciones y asociaciones. No se guardaron registros ni se modificaron cantidades. Se restauraron el acceso administrativo simulado, la ruta inicial y el tamaño normal del navegador.
- Interacción mediante puntero y Tab en controles representativos; inspección del árbol de accesibilidad, foco, etiquetas y estilos computados. No equivale a recorrer todos los controles con un lector de pantalla.
- Las pruebas móviles fueron **emulación de tamaño de viewport**, sin gestos táctiles sintetizados ni dispositivo físico. Tampoco se verificaron Safari/Firefox, zoom de texto al 200 %, todos los estados de error o métricas Core Web Vitals. No se identifica una versión exacta del motor del navegador en estas evidencias.
- Contraste calculado con luminancia relativa sRGB a partir de colores CSS y estilos computados, sin muestrear píxeles suavizados. Se muestran cifras redondeadas para lectura; los umbrales se evalúan sin redondear.

## Hallazgos P1 — corregir antes de una entrega pública

### A01. Los textos ocultos de las tablas provocan desplazamiento de toda la página

- **Categoría:** responsive y accesibilidad.
- **Ubicación:** `src/styles.css:97` (`.visually-hidden`) y `src/styles.css:539` (`.table-wrap`); usos en `src/pages/ProductPage.tsx:103` y `src/pages/QuotePage.tsx:124`.
- **Evidencia:** a 390 px de viewport, con 375 px de área cliente, el documento del detalle mide 848 px y el de cotización 502 px. El texto oculto «Acciones» termina respectivamente en x ≈ 847,98 y x ≈ 502,03. El contenedor visible de la tabla sí tiene ancho acotado y desplazamiento propio. A 768 px, el detalle todavía ensancha el documento a 856 px frente a 753 px de área cliente.
- **Causa:** el elemento oculto usa posición absoluta y su bloque de referencia queda fuera del contenedor desplazable, que no establece posicionamiento. Su caja de un píxel contribuye al desbordamiento global.
- **Impacto:** aparece una segunda barra horizontal y se puede desplazar la página hacia espacio vacío; dificulta seguir la comparación y la cotización en móvil.
- **Criterio:** reflow, [WCAG 1.4.10](https://www.w3.org/WAI/WCAG22/Understanding/reflow.html). La excepción para una tabla bidimensional permite desplazar su contenedor, no justifica ensanchar el resto de la página.
- **Recomendación:** contener el posicionamiento de los elementos ocultos dentro de la tabla o adoptar una utilidad de ocultación que no genere desbordamiento. Preservar sus nombres accesibles y el desplazamiento de la tabla. Verificar que `scrollWidth` del documento no supere `clientWidth`, con foco en ambos extremos de la tabla.
- **Comando sugerido:** `$impeccable adapt Software`.

### A02. La navegación principal no cabe a 320 px

- **Categoría:** responsive y accesibilidad.
- **Ubicación:** `src/styles.css:169`, `src/styles.css:177` y `src/styles.css:1022`.
- **Evidencia:** en el catálogo a 320 px, el área cliente mide 305 px y el documento 350 px. El enlace «Administración» termina en x = 349,5 px. Los enlaces conservan `white-space: nowrap` y la fila no permite redistribuirlos.
- **Impacto:** parte de la navegación queda fuera de pantalla y exige desplazamiento horizontal para verla completa.
- **Criterio:** [WCAG 1.4.10, reflow a una anchura equivalente a 320 CSS px](https://www.w3.org/WAI/WCAG22/Understanding/reflow.html).
- **Recomendación:** permitir distribución en más de una fila o una navegación compacta accesible. Mantener visibles los nombres y el contador de la cotización; no resolverlo recortando la página con `overflow-x: hidden`.
- **Comando sugerido:** `$impeccable adapt Software`.

### A03. El texto informativo del pie no alcanza el contraste mínimo

- **Categoría:** accesibilidad.
- **Ubicación:** `src/styles.css:762` y `src/styles.css:773`.
- **Evidencia:** texto `#60736f` sobre fondo `#ecefe7`, tamaño computado de 12,32 px, contraste **4,323:1**.
- **Impacto:** reduce la legibilidad de información sobre moneda, fechas y guardado local, especialmente para personas con baja visión.
- **Criterio:** [WCAG 1.4.3](https://www.w3.org/WAI/WCAG22/Understanding/contrast-minimum.html): este texto de tamaño normal necesita al menos 4,5:1.
- **Recomendación:** ajustar el color de texto o la superficie del pie mediante tokens, conservando la paleta y dejando margen sobre el umbral.
- **Comando sugerido:** `$impeccable colorize Software`.

### A04. El indicador de foco y los límites de campos tienen contraste insuficiente

- **Categoría:** accesibilidad.
- **Ubicación:** `src/styles.css:41`, `src/styles.css:53` y `src/styles.css:220`; el foco de tarjetas reutiliza el mismo color.
- **Evidencia:** el foco `#d38535` tiene **2,926:1** sobre blanco y **2,681:1** sobre el fondo `#f6f5f0`. Se comprobó con Tab en «Filtros». El borde del buscador `#c8d5c9` tiene **1,520:1** sobre blanco; el borde general `#b8c8c0`, **1,741:1**. Los campos tienen apariencia personalizada.
- **Impacto:** cuesta identificar el control activo y delimitar los campos editables. Un contorno ancho sigue siendo insuficiente si su contraste es bajo.
- **Criterio:** [WCAG 1.4.11](https://www.w3.org/WAI/WCAG22/Understanding/non-text-contrast.html), contraste de al menos 3:1 para la información visual necesaria para identificar controles y estados. No se aplica indiscriminadamente a todo borde decorativo o control deshabilitado.
- **Recomendación:** definir un token de foco con contraste suficiente en todas las superficies usadas y reforzar el límite necesario de los campos. Comprobar estados normal, foco y deshabilitado por separado.
- **Comando sugerido:** `$impeccable colorize Software`.

## Hallazgos P2 — siguiente pasada

### A05. Las etiquetas del gráfico se reducen demasiado en móvil

- **Categoría:** responsive.
- **Ubicación:** `src/components/PriceHistoryChart.tsx:10`, `src/components/PriceHistoryChart.tsx:38` y `src/styles.css:1180`.
- **Evidencia:** a 390 px, el SVG de 640 unidades se muestra con 315 px de ancho. El texto de 12 unidades se escala a aproximadamente **5,9 CSS px**; se midieron cajas de texto de unos 7 px de alto y se comprobó visualmente la dificultad de lectura.
- **Impacto:** fechas y valores del historial dejan de ser prácticos para una comparación rápida. La tabla desplegable ofrece una alternativa, por lo que no bloquea el acceso a los datos.
- **Estándar:** problema de legibilidad; no se atribuye una infracción WCAG solo por el tamaño de letra.
- **Recomendación:** adaptar dimensiones y número de marcas al ancho disponible, conservar una tipografía legible o priorizar la tabla en móvil. Mantener una alternativa textual completa.
- **Comando sugerido:** `$impeccable adapt Software`.

### A06. Los controles de cantidad son pequeños para uso táctil

- **Categoría:** responsive.
- **Ubicación:** `src/styles.css:465` y `src/styles.css:713`.
- **Evidencia:** los botones −/+ miden **34 × 36 px** y el campo **46 × 36 px**; los enlaces de navegación móviles tienen aproximadamente 38–42 px de alto.
- **Impacto:** mayor precisión necesaria para ajustar cantidades con el dedo, en una tabla que además requiere desplazamiento horizontal.
- **Estándar:** mejora de usabilidad respecto a un objetivo de 44 × 44 px. **No se registra como incumplimiento de WCAG 2.5.8**: los controles citados superan 24 × 24 px, mínimo AA sujeto a excepciones. [Referencia W3C](https://www.w3.org/WAI/WCAG22/Understanding/target-size-minimum.html).
- **Recomendación:** ampliar los objetivos de cantidad a 44 × 44 px o más sin introducir un nuevo desbordamiento. Los enlaces de tarjetas usan un pseudo-elemento que extiende su área activa; no deben clasificarse solo por la caja del texto. El checkbox administrativo también dispone de una etiqueta pulsable mayor que el cuadrado visual.
- **Comando sugerido:** `$impeccable adapt Software`.

### A07. El fallo de guardado queda oculto al usuario

- **Categoría:** integridad de implementación.
- **Ubicación:** `src/state/AppContext.tsx:39` y `src/components/Layout.tsx:72`.
- **Evidencia de código:** si `localStorage.setItem` falla, el `catch` conserva únicamente el estado en memoria y no comunica el fallo. El pie sigue afirmando «Tu lista se guarda en este navegador». No se forzó una cuota agotada ni se bloqueó el almacenamiento durante la revisión del navegador.
- **Impacto:** quien siga trabajando puede perder cambios al recargar creyendo que se guardaron. El funcionamiento en memoria evita una caída de la aplicación, pero no informa esa limitación.
- **Estándar:** coherencia entre estado real y mensaje al usuario; sin atribuir una infracción WCAG no verificada.
- **Recomendación:** exponer el estado de persistencia y mostrar un aviso accesible cuando el guardado falle; ajustar la promesa del pie mientras el almacenamiento no funcione y permitir reintento cuando sea viable.
- **Comando sugerido:** `$impeccable harden Software`.

### A08. La aplicación parcial de tokens dificulta cambios consistentes de color

- **Categoría:** temas y tokens.
- **Ubicación:** `src/styles.css:1`, superficies de cabecera, filtros, tablas y pie; paletas en `src/components/ui.tsx:4` y `src/components/PriceHistoryChart.tsx:9`.
- **Evidencia:** análisis con PostCSS: **53 declaraciones fuera de `:root` contienen colores literales, con 36 valores distintos**. La tarjeta usa `--paper`, mientras cabecera, filtros y tablas siguen fijados a blanco. Hay colores repetidos para foco y estados.
- **Impacto:** ajustar una superficie o corregir contrastes obliga a localizar varios valores y puede dejar estados inconsistentes. Los colores de categorías y series tienen significado propio; no es necesario convertirlos todos en un único acento.
- **Estándar:** mantenimiento y coherencia del sistema. El modo oscuro no es un requisito confirmado y su ausencia **no se cuenta como defecto**.
- **Recomendación:** completar tokens semánticos para superficies, texto secundario, límites de controles, foco y estados; conservar la distinción entre categorías y series del historial.
- **Comando sugerido:** `$impeccable colorize Software`.

## Evidencias de anchura

Los tamaños se expresan en CSS px. El área cliente puede ser menor que el viewport por la barra de desplazamiento vertical. Una tabla con desplazamiento interno no es por sí sola un desbordamiento global.

| Vista | Viewport | Área cliente | Ancho del documento | Resultado |
| --- | ---: | ---: | ---: | --- |
| Catálogo | 320 | 305 | 350 | Desborda por la navegación. |
| Catálogo | 390 | 375 | 375 | Sin desbordamiento global. |
| Catálogo | 1280 | 1265 | 1265 | Sin desbordamiento global. |
| Detalle Halcón Milenario | 390 | 375 | 848 | Desborda por texto oculto de tabla. |
| Detalle Halcón Milenario | 768 | 753 | 856 | Mismo problema. |
| Detalle Halcón Milenario | 1280 | 1265 | 1265 | Sin desbordamiento global. |
| Cotización con una oferta | 390 | 375 | 502 | Desborda por texto oculto de tabla. |
| Cotización con una oferta | 768 | 753 | 753 | Sin desbordamiento global. |
| Cotización con una oferta | 1280 | 1280 | 1280 | Sin desbordamiento global. |
| Tiendas | 390 | 375 | 375 | Sin desbordamiento global. |
| Administración: tiendas, formulario, asociaciones y recolecciones | 390 | 375 | 375 | Sin desbordamiento global en estas vistas. |

## Pruebas y rendimiento

Ejecutados desde `Software/` durante esta auditoría:

```text
npm test       → 2 archivos, 37 pruebas aprobadas
npm run build → TypeScript y Vite correctos; 110 módulos
```

| Artefacto de producción | Tamaño | Gzip |
| --- | ---: | ---: |
| JavaScript | 319,37 kB | 97,66 kB |
| CSS | 15,69 kB | 4,23 kB |
| HTML | 0,63 kB | 0,39 kB |

No se observaron patrones de lectura/escritura de layout en bucles, importaciones de una biblioteca gráfica pesada ni uso generalizado de `will-change`. Las ilustraciones son SVG y no requieren descargar fotografías. Las rutas se incluyen en un único bundle; con 15 productos no se demostró un problema que justifique dividirlo o añadir memoización por rutina. Esta revisión no mide tiempos reales en redes lentas ni asegura el rendimiento de un catálogo futuro más grande.

## Patrones y aspectos positivos

Los problemas más repetidos están en utilidades compartidas: ocultación accesible, navegación, foco y colores. Corregir esas piezas es más útil que aplicar ajustes aislados por página.

Conviene conservar:

- Etiquetas de búsqueda, filtros, cantidades y formularios; `scope` en cabeceras de tabla, regiones y jerarquía de títulos en las vistas principales.
- Enlace para saltar al contenido, traslado de foco al contenido al cambiar de ruta y estados anunciables en comparación, resultados y administración.
- Tabla alternativa para el historial, imágenes ilustrativas identificadas y aviso global de datos ficticios.
- Diferenciación de variantes y ámbito online/físico; exclusión de ofertas no publicables y de sus importes en la cotización.
- Validación del almacenamiento al cargarlo, límites de cantidades, pruebas de recorridos y compilación reproducible.
- Movimiento limitado a un hover decorativo, con eliminación de transiciones bajo `prefers-reduced-motion`. Se inspeccionó el código; no se emuló esa preferencia en el navegador.

## Acciones recomendadas

1. **P1/P2 — `$impeccable adapt Software`:** resolver A01 y A02 primero; después A05 y A06. Verificar nuevamente detalle, cotización y navegación entre 320 y 1280 px.
2. **P1/P2 — `$impeccable colorize Software`:** corregir A03 y A04, completando los tokens de A08 y conservando la paleta existente.
3. **P2 — `$impeccable harden Software`:** resolver A07 y comprobar el fallo de persistencia en una prueba controlada.
4. **Cierre — `$impeccable polish Software`:** revisar conjuntamente las correcciones, los estados de interacción y su consistencia entre páginas.

Los comandos pueden ejecutarse de uno en uno, juntos o en el orden elegido. Después de corregir, repetir `$impeccable audit Software` para verificar los hallazgos y actualizar la puntuación con nueva evidencia.

## Seguimiento de adapt — 6 de noviembre de 2026

Se aplicó `impeccable adapt` a `Software/`, conservando la identidad visual y las funciones del prototipo. Esta comprobación está centrada en adaptación de pantalla; no sustituye una nueva auditoría integral ni recalcula la puntuación anterior.

| Incidencia | Estado | Cambio y evidencia |
| --- | --- | --- |
| A01 | Corregida en las vistas probadas | `.table-wrap` establece posición relativa y contiene el texto oculto. Detalle y cotización mantienen el ancho del documento igual al área cliente, incluso al llevar el foco a acciones fuera de la parte visible de la tabla. |
| A02 | Corregida | La navegación se distribuye en dos columnas hasta 480 px. A 320 px, los cuatro enlaces caben y tienen 44 px de alto. Se comprobó también el paso a una fila a 481 px. |
| A05 | Corregida | El SVG ajusta su sistema de coordenadas con `ResizeObserver`. Las etiquetas conservan 14 CSS px; se muestran dos fechas a 320 px, tres a 390 px y hasta seis en anchos mayores. Las 27 observaciones y las 27 filas del detalle del Halcón Milenario permanecen completas. |
| A06 | Corregida | Botones de cantidad de 44 × 44 px, campo de 52 × 44 px con texto de 16 px y navegación con altura mínima de 44 px. Los campos de formulario, búsqueda y ordenación móviles usan 16 px. |
| A03, A04, A08 | Pendientes | Contraste y tokens: siguiente pasada `colorize`. |
| A07 | Pendiente | Aviso de fallo de persistencia: siguiente pasada `harden`. |

### Comprobaciones renderizadas

Se usó el navegador integrado sobre `http://127.0.0.1:5180/`. Los tamaños indicados son de viewport y las medidas del documento se expresan en CSS px.

| Vista | Tamaños comprobados | Resultado |
| --- | --- | --- |
| Catálogo | 320 × 800, 390 × 844, 481 × 800, 768 × 1024, 1280 × 900, 1920 × 1080 | Sin desbordamiento global. En cada tamaño, `scrollWidth` del documento coincide con `clientWidth`. |
| Detalle Halcón Milenario | 320 × 800, 390 × 844, 768 × 1024, 844 × 390, 1280 × 900 | Sin desbordamiento global, tabla de ofertas con desplazamiento propio y gráfico legible. |
| Cotización con una oferta | 320 × 800, 390 × 844, 768 × 1024, 1280 × 900 | Sin desbordamiento global; controles con las dimensiones indicadas. |
| Administración: historial desplegado de Mirax | 320 × 800 | El gráfico aparece con ancho real y `viewBox` de 231 px, incluso después de estar oculto en un desplegable; documento y área cliente de 305 px. |
| Directorio de tiendas | 320 × 800 | Documento y área cliente de 305 px. |

A 390 px, el detalle pasó de **848 a 375 px** de ancho de documento y la cotización de **502 a 375 px**, con área cliente de 375 px. A 320 px, el catálogo pasó de **350 a 305 px**, con área cliente de 305 px. No se oculta el desbordamiento de la página: las tablas conservan su desplazamiento interno.

Se comprobó Tab desde el enlace de Mirax hasta su botón de agregar y desde el campo de cantidad hasta el botón de aumentar. El navegador desplazó los contenedores internos para mostrar el foco sin ensanchar el documento. Al aumentar temporalmente la cantidad a dos, el total cambió a $299.980; al volver a una, quedó en $149.990. Se conservó la cotización original, se cerró la sesión administrativa simulada y se restauraron el catálogo y el tamaño normal del navegador.

La tabla alternativa del historial se desplegó correctamente. No se observaron errores ni advertencias en el registro de la pestaña durante esta validación. Son pruebas con tamaños emulados y controles de puntero/teclado: quedan pendientes dispositivos físicos, gestos táctiles, Safari/Firefox y ampliación de texto al 200 %.

### Pruebas y evidencias

- `npm test`: **37 pruebas aprobadas** en dos archivos.
- `npm run build`: TypeScript y Vite correctos, 110 módulos. JavaScript: 319,91 kB / 97,88 kB gzip; CSS: 15,95 kB / 4,26 kB gzip.
- La imagen Docker no se reconstruyó en esta pasada; las comprobaciones visuales corresponden al servidor Vite actualizado.
- [Mediciones de catálogo, detalle y cotización](evidencias/adapt-mediciones-2026-11-06.json).
- [Catálogo en 320 px](evidencias/adapt-catalogo-320.jpg), [catálogo en 1280 px](evidencias/adapt-catalogo-1280.jpg) e [historial en 390 px](evidencias/adapt-historial-390.jpg).

Tras resolver contraste y persistencia, ejecutar `polish` para revisar el conjunto y repetir `audit` para actualizar la evaluación.

## Seguimiento de A07 — 24 de diciembre de 2026

| Incidencia | Estado | Cambio y evidencia |
| --- | --- | --- |
| A07 | Corregida | Si falla el guardado aparece un aviso con `role="alert"`, visible aunque la página esté desplazada. Cada cambio posterior vuelve a intentarlo y, cuando funciona, el aviso desaparece. |

La cotización, el catálogo modificado y la sesión simulada se guardan ahora en claves separadas. El pie cambia a «Tu lista no se está guardando en este navegador» solo cuando lo que falla es la lista.

Se usó el navegador integrado (Chromium) sobre la compilación servida en local, llenando el almacenamiento hasta obtener un `QuotaExceededError` real:

- A 1280, 390 y 320 px, el aviso no desborda el documento.
- Con 15 pulsaciones de Tab a 390 × 700 px, ningún elemento enfocado queda bajo el aviso.
- Al liberar espacio y hacer otro cambio, la lista completa se guarda y el aviso desaparece.
- El texto del aviso tiene un contraste de 5,68:1.

`npm test` registra 52 pruebas aprobadas y `npm run build` termina correctamente. El almacenamiento bloqueado por configuración del navegador se cubre solo con pruebas simuladas. Queda pendiente comprobar el anuncio con un lector de pantalla.
