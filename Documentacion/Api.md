# API

API REST en NestJS, en `Software/api`. Ya responde las consultas públicas: catálogo, fichas, ofertas, historial y tiendas, que son [las que usa el sitio](Arquitectura.md#cómo-consulta-el-sitio-a-la-api). El contrato completo está en [Arquitectura](Arquitectura.md#contrato-de-la-api).

## Usarla en tu equipo

Con Docker Desktop iniciado y las dependencias instaladas, desde `Software`:

```powershell
npm run db:up
npm run db:migrate
npm run db:seed
npm run dev:api
```

Atiende en <http://127.0.0.1:3000/api/v1/products>, solo desde tu equipo, y se recarga al guardar un archivo. La conexión a PostgreSQL usa las mismas variables que [los comandos de la base](Base-de-datos.md#usarla-en-tu-equipo).

El sitio que inicia `npm run dev` usa la API de Docker. Para que use esta, agrega `API_PORT=3000` a `Software/.env` y vuelve a iniciarlo. Con otro número cambia también el puerto de la API. Sirve si el 3000 está ocupado o si Windows lo tiene reservado, lo que se reconoce por el error `EACCES`.

`npm run test:api` ejecuta sus pruebas. Necesita la base iniciada con `npm run db:up` y crea bases desechables, sin tocar tus datos.

## Estructura

Cada módulo tiene su carpeta y separa las reglas de la tecnología. Este es el de tiendas, que sirve de modelo para los demás:

| Archivo | Papel |
| --- | --- |
| `stores.controller.ts` | Recibe la petición HTTP y llama al caso de uso. No decide nada. |
| `stores.service.ts` | Casos de uso. No sabe de HTTP ni de SQL, así que se prueba sin servidor ni base. |
| `store.repository.ts` | Lo que los casos de uso necesitan del almacenamiento, sin decir cuál es. |
| `postgres-store.repository.ts` | Lo implementa con SQL. |
| `stores.module.ts` | Une las piezas y las entrega a NestJS. |

Las entidades y las reglas de negocio vienen de `shared`, las mismas que usa el sitio. También los tipos de las respuestas, en `shared/src/api.ts`, para que la API y el sitio no puedan quedar distintos.

Un módulo usa a otro solo a través de su servicio. Por ejemplo, ofertas pregunta a `CatalogService` si un producto existe; para eso, `catalog.module.ts` lo exporta. Si una operación recibe parámetros, un archivo aparte los valida, como `catalog-query.ts`.

`configure-app.ts` reúne los ajustes comunes al servidor y a las pruebas.

Para agregar un módulo, crea esos cinco archivos en su carpeta, súmalo a `imports` en `app.module.ts` y prueba sus rutas contra los datos de ejemplo, como en `test/stores.test.ts`. Si el sitio las va a consultar, agrega su respuesta a `shared/src/testing.ts`: las pruebas del sitio la usan en lugar del servidor.

## Errores

Un caso de uso avisa de un problema previsto con `throw new AppError('no-encontrado', 'Esa tienda ya no está registrada.')`. El código sale del contrato y el mensaje se muestra tal cual en pantalla. `ERROR_STATUS`, en `http/app-error.ts`, relaciona cada código con su estado HTTP: cada módulo agrega ahí los suyos.

Lo demás se traduce solo:

- Si PostgreSQL no responde, la API contesta 503 con `servicio-no-disponible` y se recupera cuando vuelve.
- Cualquier otra falla responde 500 con `error-interno`, sin detalles. El detalle queda en el registro: `docker compose logs api`.

## Detrás de Nginx

En Compose la API no publica su puerto. Nginx le reenvía `/api/`, con la dirección real del visitante, y responde 503 con el mismo formato si no está disponible. Las rutas `/api/v1/internal`, reservadas para el recolector, no se alcanzan desde fuera.

Al iniciar, el contenedor aplica las migraciones pendientes antes de atender.
