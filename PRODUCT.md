# HighFig: cotizador de figuras y juguetes de Chile

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

- **Público principal confirmado:** compradores en general en Chile, incluidos coleccionistas. Buscan figuras o juguetes, comparan ofertas de la misma variante y preparan una lista con cantidades y un total referencial. El uso no debe exigir conocimientos propios de un coleccionista especializado.
- **Usuario secundario:** operador de la plataforma. Gestiona tiendas y sucursales, revisa asociaciones de productos y supervisa la recolección de ofertas. El acceso del operador es simulado en el prototipo; las tiendas no tienen cuentas propias.

## Product Purpose

Ayudar a encontrar y comparar figuras y juguetes ofrecidos por tiendas especializadas y multitiendas de Chile, identificando correctamente la variante y el origen de cada oferta.

La versión actual es un prototipo funcional para validar el recorrido búsqueda → comparación → lista de cotización → modificación de cantidades → total. El éxito de esta etapa consiste en completar ese recorrido y comprender sus límites con datos de ejemplo. No constituye todavía un servicio operativo con ofertas vigentes.

## Positioning

SoloTodo es la referencia funcional acordada para búsqueda, comparación e historial de precios. La especialización del proyecto está en figuras y juguetes: distinguir marca, franquicia, modelo, escala y edición antes de comparar precios, y separar ofertas online, de sucursal y de vendedores de marketplace.

Este enfoque describe el propósito del producto; no acredita exclusividad, cobertura del mercado ni mejores precios garantizados.

## Operating Context

- Aplicación web en español, utilizable desde escritorio y móvil, orientada a Chile. Precios enteros en CLP y fechas presentadas en `America/Santiago`.
- El comprador busca y filtra productos, abre una variante, revisa ofertas e historial y agrega ofertas a su cotización. También puede consultar tiendas y sucursales.
- Una cotización es una lista referencial, no una compra, reserva ni compromiso comercial. El total no incluye despacho.
- El prototipo se ejecuta localmente con npm o con el contenedor frontend. Su lista y sus modificaciones demostrativas se guardan en el navegador mediante `localStorage`; pueden restablecerse. No se sincronizan entre dispositivos.
- La implementación existente está en `Software/`, dividida en el frontend (`Software/web/`) y el código que compartirá con la API (`Software/shared/`); la documentación técnica, en `Documentacion/`. El material académico de `Entregas/` permanece fuera de Git.

## Capabilities and Constraints

### Prototipo implementado

- Catálogo con búsqueda y filtros por tipo de producto, marca, franquicia, tienda y precio; fichas de variantes con comparación de ofertas e historial ilustrativo.
- Directorio de tiendas y sucursales, y cotizaciones con cantidades de 1 a 99, subtotales por tienda y total general.
- Administración demostrativa de tiendas y sucursales, revisión de asociaciones y consulta de ejecuciones de recolección e historial de ofertas ocultas.
- Datos de ejemplo: 15 productos, tres por línea entre LEGO, Gundam, anime, Funko y Transformers; cuatro nombres reales de tiendas —Mirax, WePlay, Falabella y Paris— y ocho sucursales ilustrativas.
- Precios, disponibilidad, sucursales, vendedores e historiales ficticios. Un aviso visible en todas las pantallas debe dejar clara esta condición.

### Reglas que deben preservarse

- Comparar únicamente variantes equivalentes. Las asociaciones ambiguas quedan pendientes de revisión del operador y no se publican.
- Una oferta sin precio válido, agotada o sin datos de producto se oculta; se conserva su historial. Si un producto queda sin ofertas publicables, se oculta del catálogo.
- Si una tienda deja de vender online, sus ofertas online se ocultan y conservan su historial, igual que al dar de baja una sucursal o tienda.
- Cuando la fuente no informa stock, puede mostrarse el precio sin afirmar disponibilidad. El stock online nunca se atribuye a una sucursal.
- Identificar tienda, ámbito online o físico, vendedor cuando corresponda y fecha de observación. Una oferta física debe pertenecer a una sucursal de su misma tienda.
- Una oferta retirada de una cotización guardada deja de sumar al total. Las condiciones de envío y retiro son informativas y no alteran los cálculos.
- Los errores de recolección pertenecen a la vista del operador. En la integración futura, un fallo técnico conserva el último dato válido con su fecha; no equivale a una respuesta válida sin datos del producto.

### Evolución prevista y exclusiones

La base existente usa React, TypeScript y Vite. La arquitectura prevista incorpora una API NestJS, PostgreSQL con SQL para la capa de datos y un recolector Node.js/TypeScript, coordinados con el frontend mediante Docker Compose. La API y PostgreSQL ya funcionan en Docker Compose, con el directorio de tiendas como primera consulta, pero el sitio todavía no las usa. La autenticación real y la recolección automática aún no están implementadas.

Quedan fuera del alcance acordado los pagos, ventas, reservas, gestión o cálculo de despacho, inventario interno de comercios, cuentas para tiendas y cotizaciones comerciales vinculantes. Las fuentes mencionadas son candidatas a integración, no conexiones operativas ni acuerdos con los comercios.

### Decisiones abiertas

- Viabilidad y cobertura de cada fuente real, especialmente disponibilidad por sucursal.
- Frecuencia efectiva de recolección; 24 horas es una propuesta inicial, pendiente de validar con las fuentes.
- Despliegue público, autenticación y operación del servicio real, fuera de esta etapa local.

## Brand Commitments

- La interfaz debe comunicarse en español y usar las convenciones chilenas de moneda y fechas.
- El nombre es HighFig, decidido el 1 de enero de 2027. En la cabecera va solo, sin una descripción debajo.
- El símbolo es una H que también es una figura con los brazos en alto, sobre el verde de la interfaz. La cabecera y la pestaña usan el mismo archivo, `Software/web/public/favicon.svg`.
- Los nombres reales de las tiendas pueden identificar los ejemplos, pero no se usan sus logotipos ni se sugiere afiliación comercial.
- Debe distinguirse con claridad lo implementado, lo simulado y lo previsto. SoloTodo es una referencia funcional, no una instrucción para copiar su identidad visual.

## Evidence on Hand

- [Descripción y alcance técnico](Documentacion/README.md), [arquitectura prevista](Documentacion/Arquitectura.md) y [requisitos y validación](Documentacion/Diseno-y-validacion.md).
- Prototipo navegable en `Software/web/src/`, con datos ficticios definidos en `Software/shared/src/data/` e ilustraciones SVG genéricas. Estas ilustraciones no son fotografías de productos reales.
- Pruebas de reglas de negocio y recorridos en `Software/web/src/test/`. La documentación registra 37 pruebas aprobadas, compilación correcta y validación del contenedor el 6 de noviembre de 2026; no constituye una auditoría integral ni investigación con compradores reales.
- No se dispone de ofertas comerciales verificadas, integraciones activas, testimonios, estudios de usuarios ni métricas de uso que justifiquen promesas de ahorro, cobertura o disponibilidad.

## Product Principles

1. Comparar la misma variante antes de comparar su precio.
2. Mostrar el origen y la antigüedad del dato sin inventar disponibilidad ni cobertura.
3. Facilitar la cotización a compradores generales, manteniendo los detalles que necesita un coleccionista.
4. Conservar el historial y separar la información útil al comprador de los errores internos del operador.
5. Mantener explícitos el carácter referencial de la cotización y las limitaciones del prototipo.

## Accessibility & Inclusion

El alcance exige navegación por teclado, foco visible, formularios etiquetados y adaptación a escritorio y móvil. La información de precios, disponibilidad e historial debe poder comprenderse sin depender únicamente del color o de una representación gráfica.

Hay una revisión visual de escritorio registrada. La comprobación manual completa en móvil y con teclado sigue pendiente en la documentación; no se afirma conformidad certificada con un estándar de accesibilidad.
