# Diseño, requisitos y validación

## Requisitos del prototipo

| ID | Comportamiento | Prioridad |
| --- | --- | --- |
| RF01 | Buscar y filtrar productos, mostrando solo los que tienen ofertas publicables. | Esencial |
| RF02 | Comparar variantes equivalentes y distinguir oferta online, sucursal y vendedor. | Esencial |
| RF03 | Ocultar ofertas sin precio, agotadas, ambiguas, rechazadas o sin tienda/sucursal válida. | Esencial |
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

El catálogo prioriza búsqueda, filtros laterales y tarjetas con precio mínimo. En pantallas pequeñas los filtros se ubican sobre los resultados. La ficha identifica la variante antes de mostrar ofertas por precio e historial. Las tablas anchas tienen desplazamiento horizontal propio, sin ensanchar la página.

La cotización agrupa por tienda. Las unidades aceptadas son enteros entre 1 y 99. Un precio no publicado no puede agregarse; si se retira una oferta ya guardada, se conserva la línea como no disponible, sin sumar al total ni exponer errores técnicos.

La administración tiene acceso simulado y cinco secciones: tiendas, sucursales, asociaciones, recolecciones y ofertas/historial. Confirmar una asociación exige seleccionar el producto y marcar la verificación de marca, modelo, escala y edición. Las bajas requieren confirmar y pueden revertirse restableciendo el ejemplo.

Se usan ilustraciones SVG genéricas por línea, sin representar fotografías del producto ni logotipos de tiendas. El aviso global aclara la naturaleza ficticia de los datos. Verde oscuro, superficies claras y acentos por línea permiten distinguir controles, metadatos y precios.

## Pruebas automáticas

Los archivos `src/test/domain.test.ts` y `src/test/app.test.tsx` cubren:

- Quince productos, tres por línea, cuatro tiendas y ocho sucursales; catorce productos publicados al inicio.
- Publicación de stock desconocido y exclusión de agotados, datos ausentes y asociaciones pendientes.
- Precios inválidos, pertenencia de sucursal, separación HG/RG y Grogu estándar/Flocked.
- Filtros combinados, búsquedas sin tildes y parámetros de URL inválidos.
- Subtotales, cantidades, duplicación de adiciones y retirada de una oferta guardada.
- Persistencia, almacenamiento dañado, cambios administrativos y restablecimiento.
- Recorrido de usuario desde búsqueda hasta cotización persistida; creación, edición y eliminación de sucursales.
- Aviso visible en catálogo, detalle, tiendas, cotización, administración y ruta inexistente.
- Verificación explícita de asociaciones y errores limitados a la vista administrativa.

Resultado confirmado el 6 de noviembre de 2026: **37 pruebas aprobadas** y **compilación de producción correcta**. Este resultado no equivale a una auditoría integral de accesibilidad o de seguridad.

También se construyó y arrancó la imagen con `docker compose up --build -d`. La comprobación `/health` devolvió HTTP 200 y `ok`; una ruta interna de producto devolvió HTTP 200 y el documento de la aplicación mediante el fallback de Nginx.

## Comprobación manual

1. Buscar «halcon»: debe aparecer un producto con tres ofertas publicadas.
2. Abrir su ficha: Paris muestra precio sin etiqueta «Disponible»; WePlay no aparece por falta de datos.
3. Agregar Paris y aumentar a dos unidades: el total debe ser $309.980, sin sumar el despacho ilustrativo.
4. Recargar: deben permanecer la lista y las cantidades.
5. Buscar «RX-78-2»: HG y RG deben tener fichas separadas. «Megatron» no aparece por falta de ofertas publicables.
6. Entrar a administración: revisar una asociación, consultar la ejecución fallida de Paris y desplegar el historial de una oferta oculta.
7. Editar una tienda o sucursal, comprobar el cambio en el directorio y restablecer el ejemplo.
8. Con teclado, recorrer controles y enlaces, comprobar foco y enlace «Saltar al contenido».
9. A 390 px y en escritorio, comprobar ausencia de desbordamiento de página y desplazamiento propio de las tablas.
10. En Docker, consultar `/health` y recargar una ruta interna directamente.

La revisión visual de escritorio del catálogo y la ficha se realizó durante el desarrollo. El 6 de noviembre de 2026 se registraron comprobaciones de adaptación entre 320 y 1920 px, gráficos y controles de cantidad, junto con recorridos de teclado representativos. Véase el [seguimiento de adaptación y sus evidencias](Auditoria-interfaz-2026-11-06.md#seguimiento-de-adapt--6-de-noviembre-de-2026). No se ha completado un recorrido de todos los controles con lector de pantalla ni una validación en dispositivos móviles físicos; las pruebas de componentes no sustituyen esas revisiones.

## Próximas etapas

1. Confirmar fuentes accesibles y una muestra de equivalencias antes de ampliar el alcance de recolección.
2. Implementar PostgreSQL, migraciones SQL y API NestJS manteniendo las mismas reglas de publicación.
3. Añadir autenticación real del operador y sustituir las modificaciones locales por operaciones de API.
4. Integrar un primer adaptador con pruebas de normalización y fallos, luego incorporar otras fuentes.
5. Ampliar Compose a cuatro servicios, probar persistencia y recuperación y ajustar la frecuencia de observación con datos reales.
