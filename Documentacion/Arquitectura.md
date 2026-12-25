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
| `db` | Migraciones SQL, carga de los datos de ejemplo y pruebas sobre PostgreSQL. Véase [la base de datos](Base-de-datos.md). |

La API y el recolector se agregarán como paquetes nuevos en la lista `workspaces` de `Software/package.json`, cada uno con su Dockerfile.

`shared` se consume como TypeScript, sin compilarlo antes: `import { computeQuote } from '@cotizador/shared/domain/quote'`. Vite y Vitest lo procesan como código propio, y Node.js 24 elimina los tipos al cargarlo. Así no hay una copia compilada que pueda quedar desactualizada ni un paso previo a `npm run dev` o `npm test`. A cambio, el paquete debe cumplir tres condiciones, que `npm run build` comprueba:

- Las importaciones internas llevan la extensión `.ts`.
- Solo se usa sintaxis de tipos que se pueda borrar: sin `enum`, `namespace` ni propiedades declaradas en el constructor.
- No se usan tipos del DOM.

La API necesita `module` y `moduleResolution` en `nodenext`. Su imagen debe incluir `shared/` como carpeta enlazada por npm: Node.js no elimina tipos en archivos ubicados dentro de `node_modules`.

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
    Frontend -. REST: etapa siguiente .-> API[API: NestJS]
    API -. SQL .-> DB[(PostgreSQL)]
    Worker[Recolector: Node.js y TypeScript] -. Ingesta interna autenticada .-> API
    Tiendas[Fuentes externas] -. Consultas limitadas .-> Worker
```

El Compose actual inicia solo `frontend`. También declara `db`, con su volumen y su comprobación de salud, que arranca con `npm run db:up` hasta que la API la use. En la siguiente etapa se incorporarán `api`, `collector` y la red privada. `compose.yaml` no publica el puerto de la base; `compose.dev.yaml` lo abre solo dentro del equipo de desarrollo. El frontend publicará la API bajo el mismo origen mediante proxy de Nginx.

El inicio de API dependerá de `db` saludable y el recolector de API saludable. `depends_on` por sí solo no garantiza que una base esté lista; se utilizará `condition: service_healthy`. [Docker Compose](https://docs.docker.com/compose/how-tos/startup-order/).

## Modelo conceptual

```mermaid
erDiagram
    TIENDA ||--o{ SUCURSAL : tiene
    TIENDA ||--o{ OFERTA : publica
    SUCURSAL o|--o{ OFERTA : ambito_fisico
    PRODUCTO ||--o{ OFERTA : variante_asociada
    OFERTA ||--o{ OBSERVACION_PRECIO : conserva
    TIENDA ||--o{ EJECUCION_RECOLECCION : registra
```

| Entidad | Campos principales y reglas |
| --- | --- |
| Producto | Identificador, nombre, línea, tipo, marca, franquicia, modelo, escala y edición. Cada variante tiene un identificador distinto. |
| Tienda | Identificador, nombre, tipo especializada/multitienda, sitio web, descripción y venta online. |
| Sucursal | Identificador, tienda, nombre, dirección, comuna, región y horario. Su tienda no cambia al editar. |
| Oferta | Identificador, producto asociado, tienda, sucursal opcional, título original, precio entero CLP, URL, fecha, disponibilidad, estado de asociación, vendedor y envío informativo. |
| Observación de precio | Oferta, fecha y precio positivo. No se elimina al ocultar una oferta. |
| Ejecución de recolección | Tienda, inicio, término, estado, ofertas leídas, errores y mensaje para el operador. |
| Ítem de cotización | Oferta y cantidad. Se guarda en el navegador; no es una orden ni una reserva. |

`branchId = null` identifica una oferta online. Una oferta física debe apuntar a una sucursal de su misma tienda. Si una tienda deja de vender online, sus ofertas online dejan de publicarse y conservan su historial; las de sus sucursales no cambian. En SQL, usar claves foráneas y una relación compuesta sucursal/tienda para garantizar esa pertenencia. Los precios se almacenarán como enteros positivos; `null` en la oferta representa ausencia de datos actuales y no un precio cero. Fechas en `timestamptz`, presentación en `America/Santiago`.

Las ofertas marketplace deben diferenciar vendedor y publicación de origen; dos vendedores no comparten automáticamente precio, stock o historial. En la integración real, la clave de origen incluirá fuente, identificador de publicación, vendedor y ámbito. La eliminación futura de tiendas/sucursales será lógica para preservar relaciones históricas. En el prototipo sus ofertas quedan conservadas pero no publicables.

## API prevista, aún no implementada

| Operación | Contrato mínimo |
| --- | --- |
| `GET /api/v1/products` | Búsqueda, tipo, marca, franquicia, tienda, límites de precio y orden; solo productos con ofertas publicables. |
| `GET /api/v1/products/:id` | Características de una variante. |
| `GET /api/v1/products/:id/offers` | Ofertas publicables por precio, con vendedor, ámbito y fecha de observación. |
| `GET /api/v1/offers?ids=…` | Resuelve las ofertas guardadas en una cotización: una respuesta por identificador, publicada o no disponible. Véase [el detalle](#resolver-una-cotización-guardada). |
| `GET /api/v1/offers/:id/history` | Observaciones ordenadas de una oferta, con su fecha y hora; acceso administrativo para ofertas ocultas. El frontend las agrupa por día calendario. |
| `GET /api/v1/stores` y `GET /api/v1/stores/:id/branches` | Directorio y sucursales, sin inferir inventario. |
| `/api/v1/admin/stores` y `/api/v1/admin/branches` | Alta, edición y baja lógica; acceso exclusivo del operador. |
| `/api/v1/admin/matches` y `/api/v1/admin/collection-runs` | Revisión de asociaciones y seguimiento de ejecuciones. |
| `POST /api/v1/internal/observations` | Ingesta idempotente del recolector; validación y persistencia transaccional. |

El control de permisos se realizará en el backend con guards, nunca mediante el indicador local `operator`. Autenticación y manejo de sesiones serán parte de la etapa de backend. [Autorización en NestJS](https://docs.nestjs.com/security/authorization).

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
- Responde 200 aunque ninguna oferta siga publicada. Responde 400 si falta `ids`, si algún identificador está mal formado o si se superan 100 por petición (límite propuesto).
- Es una lectura: la API no recibe cantidades ni guarda cotizaciones. El frontend calcula subtotales y total, sin despacho.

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

Mirax, WePlay, Falabella y Paris son candidatas, no integraciones aprobadas o terminadas. La revisión exploratoria de Paris devolvió HTTP 403; esto queda como riesgo pendiente, no como una autorización para sortear el bloqueo. Las condiciones de envío se guardarán como texto informativo y no alterarán el total.
