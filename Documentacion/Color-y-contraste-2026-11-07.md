# Color y contraste de la interfaz

Fecha: 7 de noviembre de 2026 · Alcance: `Software/` · Pasada: `impeccable colorize`.

## Dirección conservada

La interfaz mantiene el verde oscuro para acciones, las superficies claras ligeramente cálidas y los colores de cada línea de juguetes. El color ayuda a comparar, reconocer estados y encontrar controles. No se introduce una identidad nueva ni un tema oscuro, que no forma parte del alcance confirmado.

Los cambios corrigen A03, A04 y A08 de la [auditoría inicial](Auditoria-interfaz-2026-11-06.md). Se verificaron los tokens, los estilos computados y los estados representativos en el navegador. Esta pasada no recalcula la puntuación de la auditoría ni constituye una certificación de accesibilidad.

## Roles de color

Los valores se concentran en `src/styles.css`, dentro de `:root`. Las categorías y series de los componentes consumen esos tokens en lugar de repetir valores hexadecimales.

| Rol | Token principal | Decisión |
| --- | --- | --- |
| Página y tarjetas | `--canvas`, `--paper` | Fondo cálido y superficies blancas existentes. |
| Superficies secundarias | `--surface-subtle`, `--surface-selected`, `--surface-footer` | Cabeceras y detalles comparten una superficie; selección y pie conservan sus matices. |
| Texto | `--ink`, `--muted` | El texto secundario pasa de `#60736f` a `#52655f`, con margen de contraste sobre el pie. |
| Acción | `--accent`, `--accent-hover`, `--on-accent` | Verde para acciones; hover más oscuro con texto blanco. |
| Foco | `--focus` | Ámbar oscuro `#a45c1a`, con el contorno de 3 px y separación existente. |
| Campos y botones secundarios | `--control-border` | Borde `#76867c`, separado del borde decorativo `--border`. |
| Deshabilitado | `--disabled-ink`, `--disabled-surface` | Texto legible y fondo suave; se elimina la reducción global de opacidad. El atributo `disabled` se conserva. |
| Éxito, advertencia y error | `--success-*`, `--warning-*`, `--danger-*` | Se conservan las etiquetas textuales. Las acciones destructivas mantienen el rojo también en hover. |
| Tipo de tienda | `--info-*`, `--multistore-*` | Azul y violeta acompañan los nombres «Especializada» y «Multitienda». |
| Aviso de prototipo | `--disclaimer-*` | Se conserva el aviso cálido permanente y su contenido. |
| Categorías y datos | `--line-*`, `--chart-series-*` | Roles separados sobre una paleta compartida. El naranja se oscurece a `#b64b00`; las etiquetas usan fondo blanco opaco. |

También se centralizan sombras, rejilla del gráfico y superficies de ilustración. La selección de texto, el cursor de edición y las barras de desplazamiento de tablas utilizan colores del sistema. Los trazos blancos internos de las ilustraciones SVG siguen siendo detalles decorativos locales.

## Señales que no dependen del color

- La navegación activa y la sección administrativa seleccionada incorporan subrayado; conservan sus estados accesibles existentes.
- Las series del historial usan trazos continuos o discontinuos, reproducidos en la leyenda junto a su nombre. La tabla de datos completa se conserva.
- Disponibilidad, avisos, errores y tipos de tienda mantienen su texto; el color acompaña la información.

## Contraste comprobado

Se resolvieron las referencias de tokens y se calculó luminancia relativa sRGB para **49 combinaciones de colores opacos**. Todas alcanzan el umbral asignado. Se usa 4,5:1 para texto normal y 3:1 para límites de controles, foco y trazos de datos. El estado deshabilitado se comprueba voluntariamente con 4,5:1 por legibilidad, sin afirmar que ese umbral sea obligatorio para controles inactivos.

| Caso | Antes | Después |
| --- | ---: | ---: |
| Texto secundario del pie | 4,323:1 | 5,337:1 |
| Foco sobre blanco | 2,926:1 | 5,092:1 |
| Foco sobre fondo de página | 2,681:1 | 4,665:1 |
| Borde de búsqueda sobre blanco | 1,520:1 | 3,838:1 |
| Borde general de campos sobre blanco | 1,741:1 | 3,838:1 |
| Placeholder sobre blanco | Dependía del navegador | 6,203:1 |
| Texto de control deshabilitado | Dependía de la opacidad y del fondo | 5,626:1 |

Las cifras «antes» proceden de la auditoría inicial. Las cifras «después» se calcularon inicialmente del CSS; la revisión posterior confirmó los valores renderizados del pie, placeholder, bordes, foco sobre blanco y estado deshabilitado. El foco sobre el fondo de página sigue expresándose como combinación de tokens. Se redondea para presentación; las comparaciones con umbrales usan los valores completos.

El análisis con PostCSS detecta **0 declaraciones con colores literales fuera de `:root`** en `styles.css`, frente a 53 en la auditoría, y no encuentra referencias CSS a tokens ausentes. Los bordes decorativos y la rejilla del gráfico no se evalúan como límites necesarios de controles.

Evidencias: [49 pares de color y análisis de tokens](evidencias/colorize-contraste-2026-11-07.json) y [estilos computados y mediciones del navegador](evidencias/colorize-renderizado-2026-11-07.json).

## Revisión visual completada

Después de que el usuario confirmó que el catálogo estaba disponible, se recuperó el acceso con una pestaña HTTP nueva en el mismo navegador integrado. La pestaña anterior conservaba una página de error de conexión. La revisión se realizó sobre la aplicación actual en Vite.

- **Catálogo:** inspección de foco de teclado en el buscador, sección activa subrayada, bordes, placeholder y botón deshabilitado. Se revisaron 320 × 800, 390 × 844, 768 × 1024 y 1280 × 900 px sin desbordamiento global.
- **Estado vacío y pie:** búsqueda sin coincidencias en móvil, texto secundario legible y recuperación del catálogo con «Limpiar búsqueda y filtros».
- **Detalle en 390 px:** trazos continuo, discontinuo y punteado coincidentes con la leyenda; etiquetas del historial de 14 px y tabla de ofertas con desplazamiento interno.
- **Cotización en 390 px:** botón de disminución deshabilitado con texto legible y opacidad 1, campo delimitado y documento de 375 px igual al área cliente. Se conservó una unidad de Mirax con total de $149.990.
- **Administración en 1280 px:** validación de nombre compuesto solo por espacios, mensaje de error rojo sobre blanco y acción primaria en estado normal y hover. Se canceló el formulario sin guardar. También se inspeccionaron las etiquetas «Completa», «Parcial» y «Fallida», y la sección activa subrayada.

Los nueve pares calculados a partir de estilos computados cumplieron sus umbrales. Además de los valores de la tabla anterior, el error alcanzó 6,579:1, la acción primaria 6,625:1 y su hover 9,514:1. No se observaron advertencias ni errores en el registro de la pestaña.

Se restauraron el catálogo sin filtros y el tamaño normal del navegador. El acceso administrativo simulado ya estaba habilitado al abrir esa vista y se conservó; no se guardaron cambios en tiendas ni cantidades.

Capturas: [catálogo y foco en escritorio](evidencias/colorize-catalogo-foco-1280.jpg), [estado vacío y pie móvil](evidencias/colorize-vacio-pie-390.jpg), [historial móvil](evidencias/colorize-historial-390.jpg) y [validación administrativa](evidencias/colorize-admin-error-1280.jpg).

## Validación y límites

- `npm test`: **37 pruebas aprobadas** en dos archivos.
- `npm run build`: TypeScript y Vite correctos; 110 módulos. JavaScript: 320,17 kB / 97,95 kB gzip. CSS: 18,54 kB / 4,80 kB gzip.
- `git diff --check`: sin errores de espacios; Git informa su conversión habitual de finales de línea a CRLF.
- `impeccable detect --json src index.html`: conserva únicamente la advertencia `overused-font` por Inter. Es una observación estética ya registrada, sin nuevos hallazgos del detector y fuera del alcance de color.
- Se consultaron las capturas de la pasada `adapt` para conservar el diseño existente. Esas capturas preceden estos cambios y no constituyen evidencia visual de `colorize`.
- El bloqueo inicial de la pestaña se resolvió y la inspección renderizada está registrada arriba. Las comprobaciones de la interfaz usan exclusivamente las herramientas del navegador integrado.
- Límites: tamaños de viewport emulados, sin dispositivos físicos ni gestos táctiles. No se verificaron Safari/Firefox, todos los estados posibles ni simulaciones de deficiencias de visión del color. La revisión de trazos, subrayados y etiquetas comprueba señales adicionales al color, pero no sustituye esas simulaciones.
- No se reconstruyó la imagen Docker. Vite se inició en `http://127.0.0.1:5180/` para revisar el código actualizado.

El fallo silencioso de persistencia A07 sigue pendiente de `harden`. Después de esa corrección corresponde `polish` y una nueva auditoría del conjunto.
