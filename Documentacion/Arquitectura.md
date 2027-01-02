# Arquitectura y modelo

## Estado actual y arquitectura objetivo

La versión actual es una SPA React/TypeScript servida por Vite en desarrollo y Nginx en Docker. Las funciones de publicación y cotización se utilizan tanto en las pantallas como en las pruebas.

La evolución prevista es un backend modular NestJS, una base PostgreSQL con SQL y un recolector independiente en Node.js/TypeScript. Se conserva una API única para evitar complejidad de microservicios en un equipo de cuatro personas. Separar el recolector permite que una fuente lenta no bloquee las consultas públicas.

### Paquetes

`Software/` es la raíz de npm workspaces. Cada paquete declara su propia versión de TypeScript: el frontend usa la 7 y `@nestjs/cli` 12 depende de la ~6.0.2.

| Paquete | Contenido |
| --- | --- |
| `web` | `pages`, `components` y `state`: pantallas, elementos comunes y estado guardado en el navegador. Incluye Vite, Nginx y las pruebas. |
| `shared` | `types`, `domain`, `validation` y `data`: modelo, reglas de negocio, validación y datos de ejemplo. No contiene React ni usa el navegador. |
| `api` | API en NestJS: controladores, casos de uso y repositorios PostgreSQL. Véase [su guía](Api.md). |
| `db` | Migraciones SQL, carga de los datos de ejemplo y pruebas sobre PostgreSQL. Véase [la base de datos](Base-de-datos.md). |

El recolector se agregará como otro paquete en la lista `workspaces` de `Software/package.json`, con su Dockerfile.

`shared` se consume como TypeScript, sin compilarlo antes: `import { computeQuote } from '@cotizador/shared/domain/quote'`. Vite y Vitest lo procesan como código propio, y Node.js 24 elimina los tipos al cargarlo. Así no hay una copia compilada que pueda quedar desactualizada ni un paso previo a `npm run dev` o `npm test`. A cambio, el paquete debe cumplir tres condiciones, que `npm run build` comprueba:

- Las importaciones internas llevan la extensión `.ts`.
- Solo se usa sintaxis de tipos que se pueda borrar: sin `enum`, `namespace` ni propiedades declaradas en el constructor.
- No se usan tipos del DOM.

Quien lo use desde Node.js necesita `module` y `moduleResolution` en `nodenext`. Las imágenes incluyen `shared/` y `db/` como carpetas enlazadas por npm: Node.js no elimina tipos en archivos ubicados dentro de `node_modules`.

## Contexto

```mermaid
flowchart LR
    Cliente[Persona que busca coleccionables] -->|Busca y cotiza| Plataforma[Comparador de figuras]
    Operador[Operador de la plataforma] -->|Gestiona y revisa| Plataforma
    Fuentes[Tiendas especializadas y multitiendas] -. Datos publicados: integración futura .-> Plataforma
    Plataforma -->|Enlace a la tienda| Fuentes
```

## Contenedores previstos

```mermaid
flowchart LR
    Navegador[Navegador] --> Frontend[Frontend: React y Nginx]
    Frontend -->|/api| API[API: NestJS]
    API -->|SQL| DB[(PostgreSQL)]
    Worker[Recolector: Node.js y TypeScript] -. Ingesta interna autenticada .-> API
    Tiendas[Fuentes externas] -. Consultas limitadas .-> Worker
    Worker -. Textos públicos .-> IA[Proveedores de IA]
```

El Compose actual inicia `frontend`, `api` y `db`; falta `collector`. Solo `frontend` publica un puerto: Nginx sirve el sitio y reenvía `/api` a la API bajo el mismo origen. El sitio todavía no consulta la API. `compose.dev.yaml` abre además el puerto de la base, solo dentro del equipo de desarrollo.

La API espera a que `db` esté saludable y aplica las migraciones pendientes antes de atender; el recolector esperará a la API. `depends_on` por sí solo no garantiza que una base esté lista, así que se usa `condition: service_healthy`. El sitio no espera a la API: si falta, sigue en pie y Nginx responde 503 en `/api`. [Docker Compose](https://docs.docker.com/compose/how-tos/startup-order/).

## Modelo conceptual

```mermaid
erDiagram
    TIENDA ||--o{ SUCURSAL : tiene
    TIENDA ||--o{ OFERTA : publica
    SUCURSAL o|--o{ OFERTA : ambito_fisico
    LINEA ||--o{ PRODUCTO : agrupa
    TIPO_PRODUCTO ||--o{ PRODUCTO : clasifica
    PRODUCTO o|--o{ OFERTA : variante_asociada
    OFERTA ||--o{ OBSERVACION_PRECIO : conserva
    TIENDA ||--o{ EJECUCION_RECOLECCION : registra
    OPERADOR ||--o{ SESION : inicia
```

| Entidad | Campos principales y reglas |
| --- | --- |
| Producto | Identificador, nombre, línea, tipo, marca, franquicia, modelo, escala, edición, código de barras (EAN) y número de set o de figura. Cada variante tiene un identificador distinto. |
| Línea y tipo de producto | Identificador y nombre, que no se repite. Los edita el operador; no se elimina uno que tenga productos. |
| Tienda | Identificador, nombre, tipo especializada/multitienda, sitio web, descripción y venta online. |
| Sucursal | Identificador, tienda, nombre, dirección, comuna, región y horario. Su tienda no cambia al editar. |
| Fuente | Sitio que lee un adaptador: identificador, tienda y ruta, que son las páginas que se recorren cada día. |
| Oferta | Identificador, fuente, identificador de la publicación en la tienda, producto asociado (opcional mientras no esté confirmada), tienda, sucursal opcional, título original, precio entero CLP, URL, fecha, disponibilidad, estado de asociación, quién la propuso y por qué, vendedor, envío informativo y motivo de ocultamiento calculado. |
| Observación de precio | Oferta, fecha, precio positivo y disponibilidad. No se elimina al ocultar una oferta. |
| Ejecución de recolección | Identificador que genera el recolector, fuente, tienda, inicio, término, estado, ofertas leídas, errores y mensaje para el operador. |
| Operador y sesión | Nombre de usuario y hash de la contraseña; la sesión guarda su operador y su vencimiento. |
| Ítem de cotización | Oferta y cantidad. Se guarda en el navegador; no es una orden ni una reserva. |

`branchId = null` identifica una oferta online. Una oferta física debe apuntar a una sucursal de su misma tienda. Si una tienda deja de vender online, sus ofertas online dejan de publicarse y conservan su historial; las de sus sucursales no cambian. En SQL, usar claves foráneas y una relación compuesta sucursal/tienda para garantizar esa pertenencia. Los precios se almacenarán como enteros positivos; `null` en la oferta representa ausencia de datos actuales y no un precio cero. Fechas en `timestamptz`, presentación en `America/Santiago`.

Las ofertas marketplace deben diferenciar vendedor y publicación de origen; dos vendedores no comparten automáticamente precio, stock o historial. La clave de origen de una oferta es única y reúne cuatro datos: fuente (`source`, el sitio que lee un adaptador), identificador de la publicación (`publicationId`), vendedor y ámbito (`branchId`). Como vendedor y sucursal pueden ser `null`, la restricción usará `UNIQUE NULLS NOT DISTINCT`, disponible desde PostgreSQL 15; sin ella, dos ofertas online sin vendedor no se considerarían repetidas. Una tienda puede tener varias fuentes y cada fuente pertenece a una sola tienda. Los datos de ejemplo no traen estos campos: al cargarlos, `source` será el identificador de la tienda y `publicationId`, el de la oferta.

Una publicación sin producto candidato queda pendiente con `productId = null`. Una restricción impide confirmar una oferta sin producto, por lo que nunca se publica y la regla actual no cambia. En `GET /api/v1/offers?ids=…` responde igual que un identificador desconocido. En `Software/shared/src/types.ts`, `productId` pasará a admitir `null` cuando se conecte la API.

Las líneas y los tipos de producto son registros que edita el operador, no listas fijas del código. Cada producto los referencia por identificador y la API los entrega como `{ "id": "gundam", "name": "Gundam" }`, para que cambiar un nombre no rompa esa relación. Los cinco de cada lista actual se cargan con los datos de ejemplo. En `Software/shared/src/types.ts`, `line` y `type` pasarán a tener esa forma cuando se conecte la API.

La eliminación futura de tiendas/sucursales será lógica, para preservar relaciones históricas y poder revertirla. En el prototipo sus ofertas quedan conservadas pero no publicables.

## Contrato de la API

Implementado hasta ahora: `GET /api/v1/health` y las dos consultas públicas de tiendas. El resto es el diseño acordado.

| Operación | Contrato mínimo |
| --- | --- |
| `GET /api/v1/health` | Responde 200 si la API y PostgreSQL pueden atender, o 503. La usa Docker Compose. |
| `GET /api/v1/products` | Búsqueda, tipo, marca, franquicia, tienda, límites de precio, orden y página; solo productos con ofertas publicables. Incluye el resumen de cada tarjeta, el total y las opciones de los filtros. Véase [el detalle](#buscar-en-el-catálogo). |
| `GET /api/v1/products/:id` | Características de una variante, aunque hoy no tenga ofertas publicables. |
| `GET /api/v1/products/:id/offers` | Ofertas publicables por precio, con vendedor, ámbito y fecha de observación. |
| `GET /api/v1/offers?ids=…` | Resuelve las ofertas guardadas en una cotización: una respuesta por identificador, publicada o no disponible. Véase [el detalle](#resolver-una-cotización-guardada). |
| `GET /api/v1/offers/:id/history` | Observaciones ordenadas de una oferta, con su fecha y hora, precio y disponibilidad; acceso administrativo para ofertas ocultas. El frontend las agrupa por día calendario. |
| `GET /api/v1/stores` y `GET /api/v1/stores/:id/branches` | Directorio y sucursales, sin inferir inventario. |
| `POST`, `GET` y `DELETE /api/v1/session` | Inicio de sesión del operador, consulta de la sesión actual y cierre. Véase [el detalle](#sesión-del-operador). |
| `GET /api/v1/admin/summary` | Conteos del encabezado de administración. |
| `GET` y `POST /api/v1/admin/stores`; `PUT` y `DELETE /api/v1/admin/stores/:id` | Lista, alta, edición y baja lógica de tiendas; acceso exclusivo del operador. Véase [el detalle](#tiendas-sucursales-y-productos). |
| `GET` y `POST /api/v1/admin/branches`; `PUT` y `DELETE /api/v1/admin/branches/:id` | Lo mismo para las sucursales de todas las tiendas. |
| `POST /api/v1/admin/stores/:id/restore` y `POST /api/v1/admin/branches/:id/restore` | Revertir la baja de una tienda o de una sucursal. |
| `GET` y `POST /api/v1/admin/products`; `PUT /api/v1/admin/products/:id` | Lista de todos los productos, publicados o no, alta y edición. Sin baja: un producto sin ofertas publicables ya queda oculto. |
| `GET` y `POST /api/v1/admin/product-lines`; `PUT` y `DELETE /api/v1/admin/product-lines/:id` | Lista, alta, cambio de nombre y eliminación de líneas de producto. Véase [el detalle](#líneas-y-tipos-de-producto). |
| `GET` y `POST /api/v1/admin/product-types`; `PUT` y `DELETE /api/v1/admin/product-types/:id` | Lo mismo para los tipos de producto. |
| `GET /api/v1/admin/offers` | Todas las ofertas, también las ocultas, con su motivo. Véase [el detalle](#ofertas-y-asociaciones-del-operador). |
| `GET /api/v1/admin/matches` y `PUT /api/v1/admin/matches/:offerId` | Asociaciones pendientes; confirmar o rechazar una. |
| `GET /api/v1/admin/collection-runs` | Seguimiento de ejecuciones, de la más reciente a la más antigua. |
| `GET /api/v1/admin/sources` y `PUT /api/v1/admin/sources/:source/route` | Fuentes con su ruta; corregirla o vaciarla para que se explore de nuevo. Véase [el detalle](#ruta-de-una-fuente). |
| `POST /api/v1/internal/observations` | Ingesta idempotente del recolector; validación y persistencia transaccional. Véase [el detalle](#registrar-una-recolección). |
| `GET /api/v1/internal/catalog?source=…` | Lo que el recolector necesita leer: la ruta de una fuente, los productos para proponer una asociación y las publicaciones ya conocidas. |
| `PUT /api/v1/internal/sources/:source/route` | Guardar la ruta que encontró el recolector. Véase [el detalle](#ruta-de-una-fuente). |

El control de permisos se realizará en el backend con guards, nunca mediante el indicador local `operator`. Las rutas `/admin` exigen la sesión del operador y las rutas `/internal`, la credencial del recolector; ninguna de las dos sirve para las rutas de la otra. [Autorización en NestJS](https://docs.nestjs.com/security/authorization).

### Convenciones

- JSON en UTF-8 con los nombres de campo de `Software/shared/src/types.ts`. Un dato opcional ausente se envía como `null`. Las fechas son ISO 8601 en UTC y los precios, enteros en CLP.
- Los identificadores son texto opaco de hasta 64 caracteres: minúsculas, dígitos y guiones. Los crea la API (`tienda-…`, `sucursal-…`, `producto-…`, `linea-…`, `tipo-…`, `oferta-…`, con un UUID) y los de ejemplo se conservan.
- Las listas van dentro de un objeto, con el nombre del recurso: `{ "stores": […] }`. Las de `products`, `admin/products`, `admin/offers`, `admin/matches` y `admin/collection-runs` están paginadas: reciben `page`, desde 1, y `pageSize`, y agregan `page`, `pageSize` y `total`. El tamaño predeterminado es 24 y el máximo, 100. Una página posterior a la última responde 200 con la lista vacía y el total correcto.
- Toda lista paginada tiene un orden completo, con un desempate fijo, para que un elemento no se repita ni falte entre páginas. Salvo que se indique otro, es el orden en que se crearon los elementos.
- Un alta responde 201 y una edición 200, ambas con el recurso guardado. Una baja, una eliminación o un cierre de sesión responden 204, sin cuerpo.
- `PUT` recibe todos los campos editables, como los envían los formularios. Si dos operadores editan lo mismo, queda la última escritura, sin aviso a quien guardó primero.

### Errores

Todas las operaciones usan el mismo formato. `code` es estable y sirve para decidir en el código; `message` es un texto en español que la pantalla muestra tal cual, como hoy muestra el motivo que devuelve `checkEdit`.

```json
{
  "error": {
    "code": "sucursal-cambia-tienda",
    "message": "Una sucursal no puede cambiar de tienda."
  }
}
```

| HTTP | `code` | Cuándo | Motivo equivalente en el prototipo |
| --- | --- | --- | --- |
| 400 | `solicitud-invalida` | JSON o parámetro mal formado, como `page=0` o `minPrice=abc`. | No aplica |
| 400 | `datos-invalidos` | El contenido no cumple las reglas del recurso. | Los de `validateStore` y `validateBranch`, por ejemplo «Completa el nombre y la descripción.» |
| 401 | `sesion-requerida` | Falta la sesión del operador o venció. | «Entra a la demostración para modificar el catálogo.», que pasa a ser «Inicia sesión para continuar.» |
| 401 | `credenciales-invalidas` | Usuario o contraseña incorrectos, sin decir cuál. | No aplica |
| 401 | `servicio-no-autorizado` | Falta la credencial del recolector o no es válida. | No aplica |
| 403 | `origen-no-permitido` | Una escritura con sesión llega desde otro origen web. | No aplica |
| 404 | `no-encontrado` | No existe lo que identifica la ruta, o está dado de baja. Al revertir una baja, solo lo primero. | «Esa tienda ya no está registrada.», «Esa sucursal ya no está registrada.» y «Esa oferta ya no está en el catálogo.» |
| 409 | `referencia-inexistente` | El cuerpo menciona algo que no existe o está dado de baja. | «La tienda de esta sucursal ya no está registrada.» y «Ese producto ya no está en el catálogo.» |
| 409 | `sucursal-cambia-tienda` | Se edita una sucursal con otra tienda. | «Una sucursal no puede cambiar de tienda.» |
| 409 | `producto-duplicado` | Ya existe esa variante o ese EAN. | No aplica |
| 409 | `nombre-duplicado` | Ya existe una línea o un tipo de producto con ese nombre. | No aplica |
| 409 | `en-uso` | Se elimina una línea o un tipo que tiene productos. | No aplica |
| 409 | `ejecucion-distinta` | Se repite `runId` con otro contenido. | No aplica |
| 409 | `fuente-de-otra-tienda` | La fuente ya registró ejecuciones de otra tienda. | No aplica |
| 413 | `cuerpo-demasiado-grande` | El cuerpo supera el límite de la ruta. | No aplica |
| 429 | `demasiados-intentos` | Demasiados inicios de sesión fallidos. | No aplica |
| 500 | `error-interno` | Falla no prevista. El detalle queda en el registro del servidor. | No aplica |
| 503 | `servicio-no-disponible` | La base de datos no responde. | No aplica |

Los permisos se comprueban primero, luego los datos, después que exista lo que indica la ruta y al final los conflictos. Una ruta pública nunca revela un motivo de ocultamiento ni un error de recolección: una oferta oculta y una desconocida responden igual.

### Buscar en el catálogo

`GET /api/v1/products?q=rx-78-2&sort=precio-asc` responde:

```json
{
  "products": [
    {
      "id": "gundam-hg-rx-78-2-revive",
      "name": "HG 1/144 RX-78-2 Gundam (Revive)",
      "line": { "id": "gundam", "name": "Gundam" },
      "brand": "Bandai Spirits",
      "franchise": "Mobile Suit Gundam",
      "lowestPrice": 17990,
      "offerCount": 2,
      "storeCount": 2
    },
    {
      "id": "gundam-rg-rx-78-2-v2",
      "name": "RG 1/144 RX-78-2 Gundam Ver. 2.0",
      "line": { "id": "gundam", "name": "Gundam" },
      "brand": "Bandai Spirits",
      "franchise": "Mobile Suit Gundam",
      "lowestPrice": 33990,
      "offerCount": 3,
      "storeCount": 2
    }
  ],
  "page": 1,
  "pageSize": 24,
  "total": 2,
  "filters": {
    "types": [
      { "id": "figura-de-accion", "name": "Figura de acción" },
      { "id": "figura-de-coleccion", "name": "Figura de colección" },
      { "id": "figura-de-vinilo", "name": "Figura de vinilo" },
      { "id": "model-kit", "name": "Model kit" },
      { "id": "set-de-construccion", "name": "Set de construcción" }
    ],
    "brands": ["Bandai Spirits", "Funko", "Good Smile Company", "Hasbro", "LEGO"],
    "franchises": [
      "Dragon Ball Super",
      "Frieren",
      "Jujutsu Kaisen",
      "Marvel",
      "Mobile Suit Gundam",
      "Mobile Suit Gundam: Iron-Blooded Orphans",
      "Star Wars",
      "Super Mario",
      "Transformers"
    ],
    "stores": [
      { "id": "mirax", "name": "Mirax" },
      { "id": "weplay", "name": "WePlay" },
      { "id": "falabella", "name": "Falabella" },
      { "id": "paris", "name": "Paris" }
    ]
  }
}
```

Las reglas son las de `Software/shared/src/domain/filters.ts`, salvo que `type` recibe un identificador:

| Parámetro | Regla |
| --- | --- |
| `q` | Separa el texto por espacios y exige todos los términos, en cualquier orden. Cada uno puede ser parte de una palabra del nombre, marca, franquicia, modelo, línea, edición o escala. No distingue mayúsculas ni tildes. |
| `type` | Identificador del tipo de producto. |
| `brand`, `franchise` | Valor exacto. |
| `store` | Identificador de la tienda. Deja solo sus ofertas: `lowestPrice`, `offerCount`, `storeCount`, los límites de precio y el orden se calculan con ellas. |
| `minPrice`, `maxPrice` | Enteros desde 0, ambos inclusive, comparados con `lowestPrice`. Si el mínimo supera al máximo, no hay resultados. |
| `sort` | `relevancia` (predeterminado), `precio-asc`, `precio-desc` o `nombre`, en orden alfabético español. |

- Los filtros se combinan: un producto debe cumplirlos todos. `total` cuenta los resultados de todas las páginas.
- `relevancia` es hoy el orden del catálogo, sin puntaje por coincidencia. La base necesita guardar ese orden, que también desempata los demás.
- `filters` se calcula sobre todo el catálogo, sin aplicar la búsqueda ni los filtros. Tipos, marcas y franquicias salen de los productos con ofertas publicables, en orden alfabético; `stores` trae todas las tiendas activas.
- Un tipo, marca, franquicia o tienda que ya no es una opción se ignora, como hace `dropUnknownFilters` con los enlaces antiguos. Un número o un orden mal formado responde 400; el frontend ya los corrige al leer su propia URL.
- La URL del navegador conserva sus parámetros en español (`tipo`, `marca`, `orden`) y el frontend los traduce. `tipo` pasa a llevar el identificador, así que un enlace antiguo con el nombre pierde ese filtro. Al cambiar la búsqueda, un filtro o el orden, vuelve a la página 1.
- Para buscar igual en SQL, cada producto guarda su texto ya normalizado con la misma función `normalize`. Ese texto incluye el nombre de la línea: cambiarlo actualiza sus productos en la misma transacción. Los caracteres `%` y `_` de la búsqueda se tratan como texto.

La ficha usa tres operaciones más. `GET /api/v1/products/:id` devuelve el producto completo y responde 404 solo si no existe: así funcionan los enlaces de una cotización con ofertas retiradas. `GET /api/v1/products/:id/offers` devuelve `{ "offers": […] }`, vacía si ninguna es publicable; cada oferta trae los campos del ejemplo siguiente salvo `status` y `product`. `GET /api/v1/offers/:id/history` devuelve las observaciones de la más antigua a la más reciente:

```json
{
  "offerId": "o13",
  "observations": [
    { "observedAt": "2026-10-27T12:12:00Z", "price": 34990, "availability": "unknown" },
    { "observedAt": "2026-11-03T12:12:00Z", "price": 33990, "availability": "in_stock" }
  ]
}
```

El ejemplo muestra las dos últimas. Sin sesión de operador, el historial de una oferta oculta responde 404.

Cada observación guarda la disponibilidad que informó la tienda en ese momento: `in_stock`, `out_of_stock` o `unknown`, que incluye las observaciones anteriores a este dato. Así la ficha puede distinguir el precio de un día en que la oferta estaba agotada y mostrar cuándo volvió. No revela un motivo de ocultamiento: describe el pasado de una oferta que hoy está publicada.

### Resolver una cotización guardada

La lista vive en el navegador y solo contiene identificadores y cantidades. Al abrirla, algunas ofertas pueden haberse retirado. `GET /api/v1/offers?ids=o13,o09,o99` responde qué pasó con cada una:

```json
{
  "offers": [
    {
      "id": "o13",
      "status": "published",
      "product": { "id": "gundam-rg-rx-78-2-v2", "name": "RG 1/144 RX-78-2 Gundam Ver. 2.0" },
      "store": { "id": "mirax", "name": "Mirax", "kind": "especializada" },
      "branch": { "id": "mirax-santiago", "name": "Sucursal Santiago Centro", "commune": "Santiago" },
      "price": 33990,
      "availability": "in_stock",
      "seller": null,
      "shippingInfo": "Compra presencial en sucursal.",
      "url": "https://www.mirax.cl",
      "observedAt": "2026-11-03T12:12:00Z"
    },
    {
      "id": "o09",
      "status": "unavailable",
      "product": { "id": "lego-mighty-bowser-71411", "name": "LEGO Super Mario Mighty Bowser 71411" },
      "store": { "id": "falabella", "name": "Falabella", "kind": "multitienda" }
    },
    { "id": "o99", "status": "unavailable", "product": null, "store": null }
  ]
}
```

- Hay una entrada por identificador, en el orden pedido. Las publicadas traen los mismos datos que `GET /api/v1/products/:id/offers`, además del producto y sin historial.
- `unavailable` no explica el motivo: es igual para una oferta agotada, sin datos, rechazada, de una tienda o sucursal dada de baja, de una tienda sin venta online o con un identificador desconocido. Los motivos y los errores de recolección quedan en la vista del operador.
- `product` y `store` permiten nombrar la línea retirada y volver a la ficha. Son `null` si la API no conoce la oferta.
- Responde 200 aunque ninguna oferta siga publicada. Responde 400 si falta `ids`, si algún identificador está mal formado o si se superan 100 por petición.
- Es una lectura: la API no recibe cantidades ni guarda cotizaciones. El frontend calcula subtotales y total, sin despacho.

### Sesión del operador

`POST /api/v1/session` recibe las credenciales y `GET /api/v1/session` consulta la sesión actual. Las dos responden 200 con el mismo cuerpo:

```json
{ "username": "operador", "password": "contraseña-de-ejemplo" }
```

```json
{
  "operator": { "username": "operador" },
  "expiresAt": "2026-11-03T20:00:00Z"
}
```

- Sin sesión, o si venció, `GET` responde 200 con `operator` y `expiresAt` en `null`: es la respuesta que decide si se muestra el acceso o el panel, no un error.
- `DELETE /api/v1/session` responde 204 aunque no haya sesión.
- La sesión se guarda en PostgreSQL y el navegador recibe solo un identificador aleatorio en una cookie `HttpOnly`, `SameSite=Strict`, con `Path=/api/v1` y `Secure` fuera del entorno local. No se guarda nada en `localStorage`. Cerrar la sesión la invalida en el servidor.
- La sesión dura 8 horas desde el inicio, sin renovación automática.
- Se admiten cinco intentos fallidos por usuario y dirección IP del visitante en 15 minutos; después responde 429.
- Las escrituras con sesión comprueban además el encabezado `Origin`.
- Las cuentas se crean con un comando del servidor, que guarda solo el hash de la contraseña; otro comando la cambia si se olvida. La API no ofrece registro ni recuperación, y hay un único rol.

**Dirección del visitante.** Todas las peticiones llegan a la API desde Nginx, con su misma dirección. Si el límite usara esa, cinco contraseñas erróneas de cualquier persona bloquearían también al operador. Por eso:

- Nginx escribe la dirección real en `X-Forwarded-For` y reemplaza lo que traiga la petición: `proxy_set_header X-Forwarded-For $remote_addr;`. Se evita `$proxy_add_x_forwarded_for`, que conserva lo que haya escrito el visitante.
- La API confía en un solo salto, con `app.set('trust proxy', 1)`, y lee la dirección en `req.ip`. [Express detrás de un proxy](https://expressjs.com/en/guide/behind-proxies).
- La API no publica su puerto fuera de Compose. Si se pudiera llegar a ella sin pasar por Nginx, bastaría inventar una dirección en cada intento para evitar el límite.
- Si se agrega otro intermediario delante de Nginx, como Cloudflare, Nginx debe reconocerlo con [`set_real_ip_from`](https://nginx.org/en/docs/http/ngx_http_realip_module.html). De lo contrario, los visitantes volverían a compartir direcciones.

### Tiendas, sucursales y productos

Los cuerpos de `POST` y `PUT` tienen los campos de los formularios, sin `id`:

| Recurso | Campos y límites |
| --- | --- |
| Tienda | `name` (80 caracteres), `kind`, `website` (URL completa, http o https), `description` (300) y `sellsOnline`. |
| Sucursal | `storeId`, `name` (80), `address` (160), `commune` (80), `region` (80) y `hours` (160). |
| Producto | `name` (160), `lineId`, `typeId`, `brand` (80), `franchise` (80), `model` (80), `scale` (80, opcional), `edition` (80, opcional), `ean` (opcional), `number` (20, opcional) y `description` (300). |

- Se quitan los espacios sobrantes y se aplican las reglas de `validateStore` y `validateBranch`. Todo campo no opcional es obligatorio.
- Crear y editar son operaciones distintas: editar una tienda que ya se dio de baja responde 404 en vez de crearla de nuevo.
- `GET /api/v1/admin/stores` y `GET /api/v1/admin/branches` traen solo lo vigente. Con `deleted=true` traen solo lo dado de baja y agregan `deletedAt`. Las sucursales incluyen `store`, con `id` y `name`.
- Dar de baja una tienda da de baja también sus sucursales vigentes, con la misma fecha. Sus ofertas dejan de publicarse y conservan el historial.
- `POST /api/v1/admin/stores/:id/restore`, sin cuerpo, revierte la baja y responde 200 con la tienda. Recupera también las sucursales que comparten su `deletedAt`, no las que ya estaban dadas de baja. Repetirlo no cambia nada.
- Crear la tienda otra vez no revierte la baja: su fuente sigue ligada a la tienda original y la recolección responde 409 con `fuente-de-otra-tienda`.
- Una sucursal se recupera igual, con su propia ruta, pero solo si su tienda está vigente. Si no, responde 409 con `referencia-inexistente`.

Un producto creado por el operador no aparece en el catálogo hasta que tenga una oferta publicable. Este es el cuerpo con que se crearía la variante Flocked de Grogu:

```json
{
  "name": "Funko Pop! Star Wars Grogu (Flocked)",
  "lineId": "funko",
  "typeId": "figura-de-vinilo",
  "brand": "Funko",
  "franchise": "Star Wars",
  "model": "Pop! Grogu",
  "scale": null,
  "edition": "Flocked (edición especial)",
  "ean": null,
  "number": null,
  "description": "Variante con textura aterciopelada."
}
```

- `lineId` y `typeId` deben existir; si no, responde 409 con `referencia-inexistente`. La respuesta trae `line` y `type`, con `id` y `name`.
- Hay duplicado si coinciden nombre, marca, franquicia, modelo, escala y edición, sin distinguir mayúsculas ni tildes. El nombre participa porque dos Nendoroid de una misma franquicia pueden compartir lo demás.
- Editar sirve para corregir datos de la misma variante. Otra escala o edición es un producto nuevo.
- `ean` es el código de barras. Se comprueba su dígito de control, se guarda con 13 dígitos (a un UPC de 12 se le antepone un cero) y no se repite entre productos.
- `number` es el número que imprime el fabricante, como `75257` en un set de LEGO o `368` en un Funko Pop. Puede repetirse, porque algunas ediciones especiales comparten el de la figura estándar.
- `GET /api/v1/admin/products` acepta `q`, con las reglas del catálogo, y agrega a cada producto `publishedOfferCount`. Sirve para elegir el producto de una asociación, incluso uno oculto como `tf-mp-megatron`.

`GET /api/v1/admin/summary` alimenta el encabezado del panel. Con los datos de ejemplo:

```json
{
  "stores": 4,
  "branches": 8,
  "products": { "published": 14, "total": 15 },
  "pendingMatches": 2
}
```

### Líneas y tipos de producto

Las dos listas funcionan igual. `GET /api/v1/admin/product-lines` responde en orden alfabético y sin paginar:

```json
{
  "productLines": [
    { "id": "anime", "name": "Anime", "productCount": 3 },
    { "id": "funko", "name": "Funko", "productCount": 3 },
    { "id": "gundam", "name": "Gundam", "productCount": 3 },
    { "id": "lego", "name": "LEGO", "productCount": 3 },
    { "id": "transformers", "name": "Transformers", "productCount": 3 }
  ]
}
```

`GET /api/v1/admin/product-types` responde lo mismo en `productTypes`. Para crear o cambiar un registro se envía solo `name`, de hasta 80 caracteres.

- El nombre no se repite dentro de su lista, sin distinguir mayúsculas ni tildes. Si ya existe, responde 409 con `nombre-duplicado`.
- Cambiar el nombre conserva el identificador y los productos.
- Solo se elimina un registro sin productos, publicados o no. Si tiene alguno, responde 409 con `en-uso`; el panel usa `productCount` para deshabilitar esa acción.
- La aplicación elige la ilustración y el color por el identificador de la línea. Las cinco actuales conservan los suyos; una línea nueva usa una ilustración genérica y un color neutro.
- Un tipo nuevo aparece entre los filtros del catálogo cuando tiene un producto con ofertas publicables.

### Ofertas y asociaciones del operador

`GET /api/v1/admin/offers` lista las 44 ofertas del ejemplo. Admite los filtros opcionales `store` y `hiddenReason`, para encontrar una oferta cuando haya varias páginas. `GET /api/v1/admin/offers?hiddenReason=sin-datos&pageSize=1` responde:

```json
{
  "offers": [
    {
      "id": "o04",
      "product": { "id": "lego-halcon-milenario-75257", "name": "LEGO Star Wars Halcón Milenario 75257" },
      "store": { "id": "weplay", "name": "WePlay", "active": true },
      "branch": null,
      "source": "weplay",
      "publicationId": "o04",
      "sourceTitle": "LEGO Star Wars Halcón Milenario 75257",
      "price": null,
      "availability": "unknown",
      "seller": null,
      "shippingInfo": "Retiro en tienda y despacho con costo variable, según informa la tienda.",
      "url": "https://www.weplay.cl",
      "observedAt": "2026-10-20T12:25:00Z",
      "matchStatus": "confirmed",
      "matchMethod": "rule",
      "matchReason": null,
      "hiddenReason": "sin-datos"
    }
  ],
  "page": 1,
  "pageSize": 1,
  "total": 3
}
```

- `hiddenReason` es `null` si la oferta está publicada. Si no, es el primer motivo que se cumple, en este orden: `asociacion-pendiente`, `asociacion-rechazada`, `tienda-inexistente`, `sucursal-inexistente`, `sin-venta-online`, `sin-datos` y `agotado`. El frontend conserva los textos de cada motivo.
- `active` es `false` si la tienda o la sucursal se dio de baja. Como la baja es lógica, el operador sigue viendo su nombre. En una oferta física, `branch` trae `id`, `name`, `commune` y `active`.
- `matchMethod` dice quién asoció la oferta: `rule`, una regla del recolector; `ai`, un modelo de IA; u `operator`, desde que decide el operador. `matchReason` es un motivo breve para el operador, o `null`.
- El historial se pide aparte, al abrir una oferta, con `GET /api/v1/offers/:id/history`.

`GET /api/v1/admin/matches` devuelve en `offers`, con el mismo formato, solo las pendientes: `o17` y `o34` en el ejemplo. `product` es la sugerencia del recolector, o `null` si no hay candidato; `matchMethod` y `matchReason` explican de dónde salió. Para confirmar `o17` se envía `PUT /api/v1/admin/matches/o17`:

```json
{ "status": "confirmed", "productId": "gundam-hg-rx-78-2-revive" }
```

- Para rechazar se envía solo `{ "status": "rejected" }`. La oferta se conserva oculta, con su sugerencia.
- La respuesta es la oferta actualizada. Confirmar no garantiza que se publique: si está agotada, trae `hiddenReason: "agotado"`.
- Se puede volver a decidir sobre una oferta ya revisada, para corregir un error. Repetir la misma decisión no cambia nada.
- La casilla «Verifiqué marca, modelo, escala y edición» sigue siendo una comprobación de la pantalla y no viaja a la API.

`GET /api/v1/admin/collection-runs` devuelve en `runs` los campos de `CollectionRun`, con `store` (`id`, `name` y `active`) en lugar de `storeId`. Es el mismo formato que responde la ingesta.

### Registrar una recolección

El recolector envía una petición por ejecución y fuente, al terminar. Este ejemplo corresponde a la ejecución `r03` y muestra dos de sus nueve publicaciones:

```json
{
  "runId": "r03",
  "source": "falabella",
  "storeId": "falabella",
  "startedAt": "2026-11-03T12:30:00Z",
  "finishedAt": "2026-11-03T12:40:00Z",
  "status": "ok",
  "errors": 0,
  "message": "Recolección completa. 1 asociación ambigua enviada a revisión.",
  "items": [
    {
      "publicationId": "o02",
      "seller": "Falabella",
      "branchId": null,
      "observedAt": "2026-11-03T12:40:00Z",
      "sourceTitle": "LEGO Star Wars Halcón Milenario 75257",
      "price": 159990,
      "availability": "in_stock",
      "url": "https://www.falabella.com/falabella-cl",
      "shippingInfo": "Despacho a domicilio y retiro en tienda, según informa la tienda.",
      "match": {
        "status": "confirmed",
        "productId": "lego-halcon-milenario-75257",
        "method": "rule",
        "reason": "Mismo número de set"
      }
    },
    {
      "publicationId": "o17",
      "seller": "Hobby Import Ltda. (vendedor ficticio)",
      "branchId": null,
      "observedAt": "2026-11-03T12:40:00Z",
      "sourceTitle": "Gundam RX-78-2 1/144 Bandai Model Kit",
      "price": 21990,
      "availability": "in_stock",
      "url": "https://www.falabella.com/falabella-cl",
      "shippingInfo": "Despacho a domicilio y retiro en tienda, según informa la tienda.",
      "match": {
        "status": "pending",
        "productId": "gundam-hg-rx-78-2-revive",
        "method": "ai",
        "reason": "87 % de probabilidad"
      }
    }
  ]
}
```

La respuesta es la ejecución tal como la verá el operador. `offersRead` lo calcula la API: es la cantidad de elementos de `items`.

```json
{
  "id": "r03",
  "store": { "id": "falabella", "name": "Falabella", "active": true },
  "startedAt": "2026-11-03T12:30:00Z",
  "finishedAt": "2026-11-03T12:40:00Z",
  "status": "ok",
  "offersRead": 9,
  "errors": 0,
  "message": "Recolección completa. 1 asociación ambigua enviada a revisión."
}
```

**Autenticación.** El recolector envía `Authorization: Bearer <credencial>`. Es un secreto propio, distinto de la sesión del operador, que `api` y `collector` reciben por variable de entorno y que no se guarda en Git. Nginx no publica `/api/v1/internal`: esas rutas solo se alcanzan desde la red de Compose.

**Resultado de la ejecución.** `ok` exige `errors: 0`; `parcial`, al menos un error. `fallida` exige al menos un error e `items` vacío: registra la ejecución y no modifica ninguna oferta. Así se informa, por ejemplo, el tiempo de espera agotado de Paris en `r04`.

**Qué hace cada elemento.**

- La clave de origen `source`, `publicationId`, `seller` y `branchId` identifica la oferta. Si no existe, se crea; si existe, se actualizan sus datos.
- Un precio válido agrega una observación al historial, con su disponibilidad, también si la oferta está agotada o pendiente de revisión.
- `price: null` significa que la fuente respondió bien, pero sin datos del producto. Solo exige la clave y `observedAt`. No agrega una observación, tampoco si la tienda informa agotado sin mostrar un precio. La oferta queda sin precio y con disponibilidad `unknown`, y conserva sus demás datos y la fecha de su última observación válida. Si la publicación no era conocida, no se crea.
- Una oferta conocida que no viene en `items` no cambia: la omisión no demuestra que haya desaparecido.
- `match` se aplica a ofertas nuevas o aún pendientes. `confirmed` exige `productId`; `pending` admite `null`. Si falta, la oferta conserva su asociación, y una nueva queda pendiente sin producto. Una decisión del operador nunca se reemplaza, aunque cambie el título de la publicación: la oferta conserva su asociación y guarda el título nuevo.

**Qué se publica sin revisión.** Solo una asociación exacta llega como `confirmed`. Es exacta en tres casos, siempre que el título no indique otra edición:

- Coincide el número de set o de figura, junto con la marca y la franquicia.
- Coincide el EAN y el título nombra el mismo personaje o modelo. El código lo escribe la tienda y puede estar mal: Hangar 019 usa `842197103337` en cuatro figuras distintas. Por eso, un código que la tienda repite en varias publicaciones no se considera.
- El título contiene todos los datos que distinguen la variante y no le sobra ninguna palabra, salvo las genéricas, como «figura» o «model kit». «Barbatos Lupus MG» contiene todo «MG Barbatos», pero es otro modelo: sobra una palabra y queda pendiente.

Una sugerencia de IA llega siempre como `pending`. La API lo exige: `confirmed` con `method: "ai"` responde 400 con `datos-invalidos`. Así, ningún modelo puede publicar una oferta, aunque el recolector tenga un error.

El recolector no envía las publicaciones que no se parecen a ningún producto. Las cuenta en `message`, para no llenar la lista del operador con artículos ajenos al catálogo.

**Validación.** Todo se guarda en una transacción: si un elemento no es válido, no se guarda nada y `message` indica cuál fue. Se rechazan claves repetidas dentro de la petición, observaciones fuera del intervalo de la ejecución y fechas futuras. Una sucursal debe pertenecer a la tienda. Una tienda o sucursal dada de baja se acepta: sus ofertas siguen ocultas y conservan el historial. Cada petición admite hasta 1.000 elementos y 2 MB.

**Idempotencia.** `runId` lo genera el recolector y se conserva en los reintentos. La primera vez responde 201. Si se repite con el mismo contenido, responde 200 con la misma ejecución y no cambia nada; con otro contenido, responde 409. Además, una oferta no puede tener dos observaciones con la misma fecha y hora. La API procesa de a una las ejecuciones de una fuente. Si llega una con `startedAt` anterior al de la última aplicada, la registra y agrega sus observaciones, pero no modifica las ofertas. El recolector reintenta ante un error de red, 500 o 503, y no ante 400 o 409.

**Lectura previa.** `GET /api/v1/internal/catalog?source=falabella` responde `route`, con las páginas que debe recorrer; `products`, con todos los productos completos; y `publications`, con `publicationId`, `seller`, `branchId`, `url`, `matchStatus` y `productId` de las ofertas conocidas de esa fuente. Si la fuente aún no existe, `route` y `publications` vienen vacías. Con los productos propone asociaciones. Con las publicaciones sabe cuáles volver a consultar y cuáles ya están decididas, así que solo pregunta a la IA por las nuevas y por las pendientes sin producto. Usa la misma credencial: el recolector no se conecta a la base de datos.

### Ruta de una fuente

La ruta es la lista ordenada de páginas que el recolector abre cada día. La guarda la API porque el recolector no usa la base de datos y para que el operador pueda verla y corregirla. `PUT /api/v1/internal/sources/paris/route` recibe:

```json
{
  "storeId": "paris",
  "pages": ["/search?q=funko%20grogu", "/search?q=lego%20star%20wars"]
}
```

- Reemplaza la ruta completa y responde 200 con ella. Si la fuente no existe, la registra para esa tienda; si es de otra, responde 409 con `fuente-de-otra-tienda`, y si la tienda no existe, con `referencia-inexistente`.
- Admite de 1 a 50 páginas de hasta 300 caracteres. Cada una empieza con `/`, porque es relativa al sitio de la tienda; una dirección completa responde 400.
- `GET /api/v1/admin/sources` devuelve en `sources` cada fuente con `id`, `store`, `route`, `routeUpdatedAt` y `routeUpdatedBy`, que es `collector` u `operator`.
- El operador corrige la ruta con `PUT /api/v1/admin/sources/:source/route`, que recibe solo `pages`. Puede enviar una lista vacía, que pide explorar la tienda de nuevo en la próxima ejecución. El panel necesita una sección nueva para esto.
- El recolector explora y guarda una ruta solo cuando está vacía, por lo que nunca reemplaza una corrección del operador.

### Dónde se evalúa la publicación

La regla se evalúa en TypeScript, con la función actual de `Software/shared/src/domain/publication.ts`, y su resultado se guarda con la oferta en `hiddenReason`; `null` significa publicada. SQL filtra, cuenta y pagina con esa columna, sin repetir la regla. La función recibe solo tiendas y sucursales vigentes, por lo que la baja lógica no la modifica.

El resultado se recalcula en la misma transacción que lo afecta:

| Cambio | Ofertas que se recalculan |
| --- | --- |
| Ingesta | Las que crea o modifica. |
| Confirmar o rechazar una asociación | Esa oferta. |
| Editar, dar de baja o recuperar una tienda | Todas las de la tienda. |
| Dar de baja o recuperar una sucursal | Las de esa sucursal. |

Cada una de esas transacciones bloquea primero la fila de la tienda, para que una ingesta y una edición simultáneas no guarden un resultado basado en datos antiguos. Si cambia la regla, la migración que acompaña al cambio recalcula todas las ofertas.

Alternativa considerada: una vista SQL siempre estaría al día, pero obligaría a mantener la misma regla en SQL y en TypeScript.

### Pantallas y operaciones

Cada pantalla y acción del prototipo tiene su operación. Las rutas omiten `/api/v1`.

| Pantalla | Acción actual | Operación |
| --- | --- | --- |
| Todas | Contador de unidades y aviso de ofertas no disponibles | `GET /offers?ids=…`, en grupos de hasta 100; las unidades se suman en el navegador |
| Todas | Restablecer datos de ejemplo | Ninguna: el botón se retira. La lista se vacía desde «Mi cotización» y el catálogo de ejemplo se repone con un comando de desarrollo |
| Catálogo | Buscar, filtrar, ordenar y limpiar filtros | `GET /products` |
| Catálogo | Opciones de los filtros, total y datos de las tarjetas | `GET /products`, en la misma respuesta |
| Ficha | Ver la variante | `GET /products/:id` |
| Ficha | Comparar ofertas | `GET /products/:id/offers` |
| Ficha | Ver gráfico y tabla de historial | `GET /offers/:id/history`, una por oferta publicada |
| Ficha | Agregar a la cotización | Ninguna: guarda el identificador y la cantidad en el navegador |
| Tiendas | Ver el directorio y filtrar por tipo de tienda | `GET /stores`; el filtro se aplica en el navegador |
| Tiendas | Ver las sucursales de cada tienda | `GET /stores/:id/branches`, una por tienda |
| Mi cotización | Ver líneas, subtotales, total y ofertas retiradas | `GET /offers?ids=…`; el cálculo se hace en el navegador |
| Mi cotización | Cambiar cantidad, quitar y vaciar | Ninguna |
| Administración | Decidir si se muestra el acceso o el panel | `GET /session` |
| Administración | Entrar | `POST /session`; el botón actual pasa a ser un formulario |
| Administración | Salir | `DELETE /session` |
| Administración | Ver los conteos del encabezado | `GET /admin/summary` |
| Admin: Tiendas | Listar, crear, editar y eliminar | `GET` y `POST /admin/stores`; `PUT` y `DELETE /admin/stores/:id` |
| Admin: Sucursales | Listar, crear, editar y eliminar | `GET` y `POST /admin/branches`; `PUT` y `DELETE /admin/branches/:id` |
| Admin: Sucursales | Elegir la tienda de una sucursal nueva | `GET /admin/stores` |
| Admin: Asociaciones | Listar las pendientes | `GET /admin/matches` |
| Admin: Asociaciones | Elegir el producto y ver los datos de la variante | `GET /admin/products` |
| Admin: Asociaciones | Confirmar o rechazar | `PUT /admin/matches/:offerId` |
| Admin: Recolecciones | Ver ejecuciones y errores | `GET /admin/collection-runs` |
| Admin: Ofertas e historial | Listar todas con su estado | `GET /admin/offers` |
| Admin: Ofertas e historial | Abrir el historial de una oferta | `GET /offers/:id/history`, con sesión |

Operaciones sin pantalla en el prototipo: crear y editar productos, administrar líneas y tipos, y recuperar tiendas y sucursales, que necesitan secciones nuevas en el panel; y las dos rutas `/internal`, que usa el recolector. La paginación también requiere controles nuevos en el catálogo y en las listas del operador.

## Flujo previsto de recolección y publicación

```mermaid
flowchart TD
    Inicio[Ejecutar adaptador de una fuente] --> Resultado{Resultado de consulta}
    Resultado -->|Error técnico| Error[Registrar error interno y conservar último dato válido]
    Resultado -->|Respuesta válida sin producto| Ocultar[Ocultar oferta y preservar historial]
    Resultado -->|Producto encontrado| Asociar{Variante inequívoca}
    Asociar -->|No| Revisar[Enviar a revisión y no publicar]
    Asociar -->|Sí| Stock{Agotado informado}
    Stock -->|Sí| Ocultar
    Stock -->|No o stock no informado| Publicar[Guardar precio y publicar]
    Ocultar --> Catalogo[Ocultar producto si no tiene ofertas publicables]
```

Un error de transporte no demuestra que el producto haya desaparecido. Se conserva la última observación válida con su fecha y se registra el error para el operador. Si una consulta válida confirma que no hay datos de producto, o informa agotado, se oculta la oferta. No se generan observaciones nuevas a partir de errores.

Frecuencia inicial propuesta: una ejecución por fuente cada 24 horas, configurable; sin ejecuciones simultáneas de la misma fuente. Antes de implementar cada adaptador se evaluarán acceso, condiciones publicadas, estructura, identificación de variantes y cobertura por sucursal. Habrá límites de concurrencia, tiempo de espera, reintentos acotados y suspensión de una fuente que rechace el acceso. No se eluden controles de acceso.

Las fuentes son candidatas, no integraciones aprobadas o terminadas. El 1 de enero de 2027, desde un equipo personal, Hangar 019 y Paris respondieron con normalidad. Mirax y WePlay respondieron con un desafío de Cloudflare, y Falabella pidió un CAPTCHA tras cuatro páginas: esas tres necesitan permiso de la tienda, porque un bloqueo no se sortea. Falta comprobar el acceso desde el servidor y revisar las condiciones de uso. Las condiciones de envío se guardarán como texto informativo y no alterarán el total.

## Recolector

Es un proceso aparte, en `Software/collector`. Lee las tiendas con código y usa IA solo donde el código no alcanza: para explorar una tienda nueva y para sugerir a qué producto corresponde una publicación dudosa. Sin claves de IA sigue funcionando, con menos ayuda para el operador.

### Capas

Sigue Clean Architecture: las dependencias apuntan hacia adentro y las reglas no conocen la tecnología.

```mermaid
flowchart LR
    Entrada[main.ts] --> Infra[infrastructure]
    Infra --> App[application]
    App --> Dominio[domain]
    Dominio --> Shared[shared]
```

| Capa | Contenido | No conoce |
| --- | --- | --- |
| `domain` | Publicación leída, asociación exacta y armado de la ruta. Usa las entidades de `shared`. | HTTP, HTML, modelos de IA, la API ni el reloj |
| `application` | Casos de uso: `collectSource`, el recorrido diario, y `exploreStore`, la exploración. También define los puertos que necesitan. | Qué tienda, proveedor o cliente hay detrás de cada puerto |
| `infrastructure` | Las implementaciones de los puertos. | Las reglas que deciden qué se publica |
| `main.ts` | Une las piezas y es el único que lee variables de entorno. | No aplica |

| Puerto | Para qué | Implementaciones |
| --- | --- | --- |
| `SourceAdapter` | Recorrer los listados de una tienda y leer una ficha | Una por tienda |
| `PageFetcher` | Pedir una página respetando los límites | Cliente HTTP con ritmo, espera y reintentos |
| `CatalogGateway` | Leer el catálogo y la ruta; enviar la recolección | Cliente de `/api/v1/internal` |
| `MatchAdvisor` | Sugerir un producto para una duda | Gemini Decision 2, y una que no sugiere nada |
| `ExplorerModel` | Elegir el siguiente paso al explorar | Cliente con el formato de OpenAI, para varios proveedores |
| `Clock` | Fecha y esperas | Reloj del sistema |

Agregar una tienda es escribir su `SourceAdapter`; cambiar de proveedor de IA, implementar de nuevo su puerto. Ninguno de los dos modifica un caso de uso. Los casos de uso se prueban con dobles de los puertos, sin red.

### Recorrido diario

1. Lee de la API los productos, las publicaciones conocidas y la ruta de la fuente.
2. Abre las páginas de la ruta: una petición cada 2 segundos, 15 de espera y hasta dos reintentos. Ante 401, 403, 429 o un CAPTCHA se detiene y lo informa.
3. Separa las publicaciones en exactas, dudosas y ajenas, según [las reglas de asociación](#registrar-una-recolección).
4. Lee la ficha de las exactas y las dudosas. Ahí está lo que el listado no trae, como el stock por sucursal o el vendedor real.
5. Pide a `MatchAdvisor` una sugerencia para cada duda nueva, con hasta diez productos parecidos y la opción «ninguno». Solo la usa si su probabilidad es de 0,8 o más.
6. Envía todo en una petición a la ingesta.

Si la IA falla o no tiene cuota, la ejecución continúa y la duda llega sin sugerencia. No cuenta como error de recolección.

### Exploración de una tienda

Cuando la ruta está vacía, un agente busca en la tienda los productos que faltan. El modelo elige qué páginas abrir, qué buscar y qué proponer. El código ejecuta cada acción y aplica estos límites, que no dependen de que el modelo obedezca:

- Solo abre páginas del sitio de la fuente, al ritmo del recorrido diario, y nunca las de cuenta, carro o pago.
- Tiene un máximo de páginas, de llamadas y de tiempo.
- Nombra publicaciones y productos por su identificador. El precio, el stock y el vendedor los lee el adaptador.
- Una publicación sirve para un solo producto. Cada propuesta pasa por la asociación exacta o por `MatchAdvisor`, y si no es exacta queda pendiente.
- Los textos de la tienda son datos escritos por terceros. Un título con instrucciones logra, a lo más, una propuesta pendiente.

El código detecta el buscador de la tienda y no acepta que el agente termine mientras queden páginas disponibles y productos sin buscar. Con las páginas donde hubo aciertos arma la ruta y la envía a la API. Las publicaciones que el agente vio y no propuso pasan por la misma asociación del recorrido diario.

### Proveedores de IA

- Los modelos para explorar son una lista ordenada en la configuración, porque los gratuitos se saturan y se retiran. La inicial es OpenRouter, Gemini y Cloudflare Workers AI, con una sola cuenta en cada uno.
- Ante un límite, una falla o una espera agotada se pasa al siguiente. Parte con una conversación nueva y solo con los productos que faltan: lo avanzado lo guarda el código.
- Si ninguno responde, se usa la ruta inicial del adaptador, si la tiene. Si no, la fuente queda sin recorrer y la ejecución lo informa.
- Las claves `GEMINI_API_KEY`, `OPENROUTER_API_KEY`, `CLOUDFLARE_API_TOKEN` y `CLOUDFLARE_ACCOUNT_ID` son opcionales y van en `Software/.env`, fuera de Git.
- En los planes gratuitos, el proveedor puede guardar los textos y usarlos para mejorar sus modelos. Solo se envían títulos y descripciones públicas, y nunca los de una tienda que lo prohíba en su `robots.txt`.

### Pruebas que respaldan el diseño

Se hicieron el 1 y el 2 de enero de 2027 con un prototipo desechable, sobre títulos reales de Hangar 019 y Paris. Son pocos casos, etiquetados por quien hizo la prueba:

- La asociación por título confirmó 48 de 72 títulos, sin errores en 147 casos.
- Al sumar el EAN con el nombre del personaje o modelo confirmó 60 de 72, sin errores entre 155 publicaciones de Hangar 019. Con el EAN solo, un producto con el código repetido recibía tres figuras ajenas. El código de cada producto se tomó de la misma tienda, así que falta probarlo entre tiendas distintas.
- Gemini Decision 2 acertó 158 de 167 casos. Con probabilidad desde 0,8 hizo 72 sugerencias y erró 2.
- En Paris, que no conocía, el agente encontró 10 de 12 productos, igual que un recorrido escrito a mano, y dejó una ruta de 9 páginas que repite ese resultado. Con modelos más simples y sin el buscador detectado, no encontró ninguno.
- Un agente que obedecía por completo a un título malicioso logró una sola propuesta pendiente en 17 intentos.
