# Diseño, requisitos y validación

## Requisitos del prototipo

| ID | Comportamiento | Prioridad |
| --- | --- | --- |
| RF01 | Buscar y filtrar productos, mostrando solo los que tienen ofertas publicables. | Esencial |
| RF02 | Comparar variantes equivalentes y distinguir oferta online, sucursal y vendedor. | Esencial |
| RF03 | Ocultar ofertas sin precio, agotadas, ambiguas, rechazadas o sin tienda/sucursal válida, y las ofertas online de tiendas que no venden online. | Esencial |
| RF04 | Mostrar solo el precio cuando la fuente no informa stock, sin afirmar disponibilidad. | Esencial |
| RF05 | Armar una cotización, editar cantidades y calcular subtotales por tienda sin despacho. | Esencial |
| RF06 | Persistir cotización y modificaciones demostrativas, con restablecimiento completo. | Esencial |
| RF07 | Administrar tiendas y sucursales, revisar asociaciones y consultar errores simulados. | Esencial |
| RF08 | Conservar y consultar historial, incluso de ofertas retiradas. | Esencial |
| RF09 | Mostrar un aviso permanente de datos ficticios, sin logotipos de tiendas. | Esencial |
| RNF01 | Interfaz en español, CLP sin decimales y fechas en America/Santiago. | Esencial |
| RNF02 | Navegación por teclado, foco visible, formularios etiquetados y diseño adaptable. | Esencial |
| RNF03 | Construcción reproducible con npm y contenedor con comprobación de salud. | Esencial |

## Pantallas y decisiones

El catálogo prioriza búsqueda, filtros laterales y tarjetas con precio mínimo. En pantallas pequeñas los filtros se ubican sobre los resultados. Los filtros y la página se conservan en la URL; un valor que ya no existe, como una tienda eliminada, se ignora. La búsqueda espera una breve pausa al escribir, y mientras llegan los resultados nuevos siguen a la vista los anteriores. Con más de 24 resultados aparecen enlaces a la página anterior y la siguiente, que llevan al inicio de la lista. La ficha identifica la variante antes de mostrar ofertas por precio e historial. Las tablas anchas tienen desplazamiento horizontal propio, sin ensanchar la página.

Si algo no se puede cargar, la pantalla dice qué fue, por qué, y ofrece reintentar. El resto sigue disponible: si falla solo el historial, las ofertas se ven igual.

El gráfico del historial ubica cada observación en su fecha y hora. Su tabla agrupa por día calendario en America/Santiago: las tiendas recolectadas el mismo día comparten fila y los días distintos nunca se juntan. Así, si una recolección falla y se conserva el dato anterior, ese precio aparece en el día en que se observó.

La cotización agrupa por tienda e identifica en cada línea el ámbito, el vendedor cuando corresponde y la fecha del precio. Las unidades aceptadas son enteros entre 1 y 99. Un precio no publicado no puede agregarse; si se retira una oferta ya guardada, se conserva la línea como no disponible, sin sumar al total ni exponer errores técnicos.

La administración tiene acceso simulado y cinco secciones: tiendas, sucursales, asociaciones, recolecciones y ofertas/historial. Confirmar una asociación exige seleccionar el producto y marcar la verificación de marca, modelo, escala y edición. Las bajas requieren confirmar y pueden revertirse restableciendo el ejemplo. Si un cambio no se puede aplicar, se muestra el motivo y no se anuncia como guardado. Mientras esta sección no use la API, sus cambios quedan en el navegador y solo afectan a la cotización; la pantalla lo advierte.

Desmarcar «Vende online» en una tienda oculta sus ofertas online y conserva su historial, igual que la baja de una sucursal o tienda. Las ofertas de sus sucursales siguen publicadas y las online vuelven si la tienda retoma esa venta.

Se usan ilustraciones SVG genéricas por línea, sin representar fotografías del producto ni logotipos de tiendas. El aviso global aclara la naturaleza ficticia de los datos. Verde oscuro, superficies claras y acentos por línea permiten distinguir controles, metadatos y precios.

## Pruebas automáticas

Los archivos de `web/src/test/` cubren:

- Quince productos, tres por línea, cuatro tiendas y ocho sucursales; catorce productos publicados al inicio.
- Publicación de stock desconocido y exclusión de agotados, datos ausentes y asociaciones pendientes.
- Precios inválidos, pertenencia de sucursal, separación HG/RG y Grogu estándar/Flocked.
- Filtros combinados, búsquedas sin tildes y parámetros de URL inválidos o que ya no existen.
- Corrección en medio de la búsqueda y del rango de precio, limpieza de filtros y navegación hacia atrás.
- Consultas a la API: parámetros enviados, una por pausa al escribir, respuestas que llegan tarde y datos que no se vuelven a pedir.
- Páginas del catálogo, catálogo vacío y páginas que ya no existen.
- Fallas de la API o de la red en cada pantalla, reintento y recuperación.
- Historial por día calendario en horario de verano e invierno, etiquetas del eje y fecha de las ofertas sin precio actual.
- Subtotales, cantidades, duplicación de adiciones y retirada de una oferta guardada.
- Ofertas rechazadas, bajas de tienda y tiendas que dejan de vender online: dejan de publicarse y conservan su historial.
- Cambios del operador rechazados con su motivo, y coincidencia entre lo que aceptan los formularios y lo que se puede volver a leer.
- Persistencia, lista guardada por la versión anterior, almacenamiento dañado, cambios administrativos y restablecimiento.
- Recorrido de usuario desde búsqueda hasta cotización persistida; creación, edición y eliminación de sucursales.
- Aviso visible en catálogo, detalle, tiendas, cotización, administración y ruta inexistente.
- Verificación explícita de asociaciones y errores limitados a la vista administrativa.

Resultado confirmado el 6 de noviembre de 2026: **37 pruebas aprobadas** y **compilación de producción correcta**. El 1 de enero de 2027, con las ampliaciones descritas, son **158 pruebas aprobadas** y la compilación sigue siendo correcta. Este resultado no equivale a una auditoría integral de accesibilidad o de seguridad.

También se construyó y arrancó la imagen con `docker compose up --build -d`. La comprobación `/health` devolvió HTTP 200 y `ok`; una ruta interna de producto devolvió HTTP 200 y el documento de la aplicación mediante el fallback de Nginx.

## Comprobación manual

1. Buscar «halcon»: debe aparecer un producto con tres ofertas publicadas.
2. Abrir su ficha: Paris muestra precio sin etiqueta «Disponible»; WePlay no aparece por falta de datos.
3. Agregar Paris y aumentar a dos unidades: el total debe ser $309.980, sin sumar el despacho ilustrativo.
4. Recargar: deben permanecer la lista y las cantidades.
5. Buscar «RX-78-2»: HG y RG deben tener fichas separadas. «Megatron» no aparece por falta de ofertas publicables.
6. Entrar a administración: revisar una asociación, consultar la ejecución fallida de Paris y desplegar el historial de una oferta oculta.
7. Editar una tienda o sucursal, comprobar el cambio en la lista del panel y restablecer el ejemplo.
8. Con teclado, recorrer controles y enlaces, comprobar foco y enlace «Saltar al contenido».
9. A 390 px y en escritorio, comprobar ausencia de desbordamiento de página y desplazamiento propio de las tablas.
10. En Docker, consultar `/health` y recargar una ruta interna directamente.
11. Detener la API con `docker compose stop api` y abrir el catálogo: debe explicar que no está disponible. Iniciarla con `docker compose start api` y presionar «Reintentar».

La revisión visual de escritorio del catálogo y la ficha se realizó durante el desarrollo. El 6 de noviembre de 2026 se registraron comprobaciones de adaptación entre 320 y 1920 px, gráficos y controles de cantidad, junto con recorridos de teclado representativos. Véase el [seguimiento de adaptación y sus evidencias](Auditoria-interfaz-2026-11-06.md#seguimiento-de-adapt--6-de-noviembre-de-2026). No se ha completado un recorrido de todos los controles con lector de pantalla ni una validación en dispositivos móviles físicos; las pruebas de componentes no sustituyen esas revisiones.

## Próximas etapas

1. Confirmar fuentes accesibles y una muestra de equivalencias antes de ampliar el alcance de recolección.
2. Resolver la cotización con la API, para que reconozca cualquier oferta publicada y avise de las retiradas.
3. Añadir autenticación real del operador y sustituir las modificaciones locales por operaciones de API.
4. Integrar un primer adaptador con pruebas de normalización y fallos, luego incorporar otras fuentes.
5. Ampliar Compose a cuatro servicios, probar persistencia y recuperación y ajustar la frecuencia de observación con datos reales.
