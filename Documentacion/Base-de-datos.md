# Base de datos

PostgreSQL 16 guarda el catálogo, las ofertas, su historial y las recolecciones. El esquema está escrito en migraciones SQL, en `Software/db/migrations`. Solo la usa la [API](Api.md), que en Docker Compose aplica las migraciones al iniciar. El sitio todavía trabaja con los datos de ejemplo del navegador.

## Usarla en tu equipo

Con Docker Desktop iniciado y las dependencias instaladas, desde `Software`:

```powershell
npm run db:up
npm run db:migrate
npm run db:seed
```

| Comando | Qué hace |
| --- | --- |
| `npm run db:up` | Inicia PostgreSQL en Docker y espera a que acepte conexiones. |
| `npm run db:migrate` | Aplica las migraciones que falten. Si una falla, no queda aplicada ninguna de esa ejecución. |
| `npm run db:seed` | Carga los datos de ejemplo. Si la base ya tiene datos, no la modifica. |
| `npm run db:reset` | Borra todo y vuelve a crear la base con el ejemplo. Solo funciona con una base local. |
| `npm run test:db` | Prueba el esquema y la carga. Usa bases desechables, sin tocar tus datos. |
| `docker compose stop db` | Detiene PostgreSQL. Los datos se conservan en un volumen. |

Para revisarla con un cliente SQL: servidor `127.0.0.1`, puerto `5433`, y `cotizador` como base, usuario y contraseña.

Si el puerto está ocupado, define otro en `Software/.env`, por ejemplo `DB_PORT=5440`. Git ignora ese archivo, y lo leen tanto Docker Compose como los demás comandos; una variable definida en la terminal tiene prioridad. `POSTGRES_PASSWORD` cambia la contraseña, pero solo al crear la base por primera vez. `DATABASE_URL` apunta a otro servidor todos los comandos, salvo `db:up`.

## Tablas

```mermaid
erDiagram
    stores ||--o{ branches : tiene
    stores ||--o{ sources : "se lee desde"
    sources ||--o{ offers : publica
    sources ||--o{ collection_runs : registra
    branches o|--o{ offers : "venta en sucursal"
    product_lines ||--o{ products : agrupa
    product_types ||--o{ products : clasifica
    products o|--o{ offers : "variante asociada"
    offers ||--o{ price_observations : conserva
```

El detalle de cada columna está comentado en la migración. Estas son las decisiones que conviene conocer antes de usarla:

- **Regla de publicación:** `offers.hidden_reason` guarda el resultado de `hiddenReason()`, de `shared`. Una oferta está publicada si es `NULL`, y así SQL filtra sin repetir la regla. Quien cambie una oferta, su tienda o su sucursal debe recalcularlo en la misma transacción. La base solo impide publicar sin precio o sin una asociación confirmada.
- **Fuentes:** `sources` no estaba en el modelo conceptual. Existe para que PostgreSQL garantice que cada fuente sea de una sola tienda.
- **Sucursales:** una clave compuesta exige que la sucursal de una oferta sea de su misma tienda. `branch_id` en `NULL` significa venta online.
- **Duplicados:** los nombres de líneas y tipos, y las variantes de producto, se comparan con la colación `ci_ai`, que no distingue mayúsculas ni tildes.
- **Búsqueda:** `products.search_text` guarda el resultado de `searchText()`, de `shared`. Incluye el nombre de la línea, así que renombrarla obliga a actualizar sus productos.
- **Orden:** `created_order` guarda el orden de creación, que es el del catálogo. Para ordenar nombres en español se usa `COLLATE "es-x-icu"`.
- **Bajas:** tiendas y sucursales usan `deleted_at` y conservan sus ofertas. Las líneas y los tipos se borran, pero solo si no tienen productos.

Las cuentas y sesiones del operador se agregarán en otra migración, junto con la autenticación.

## Cambios que pide el recolector

Forman parte del [contrato de la ingesta](Arquitectura.md#registrar-una-recolección) y todavía no están en el esquema. Se agregarán en una migración junto con ella.

| Tabla | Columnas | Para qué |
| --- | --- | --- |
| `products` | `ean`, que no se repite, y `number` | Reconocer una publicación, junto con su título. |
| `offers` | `match_method` y `match_reason` | Mostrar quién asoció la oferta y por qué. Una restricción impedirá confirmar una oferta con `ai`. |
| `price_observations` | `availability` | Historial de disponibilidad. Las observaciones existentes quedan en `unknown`. |
| `sources` | `route`, `route_updated_at` y `route_updated_by` | Repetir cada día las páginas encontradas al explorar. |

## Errores que debe traducir la API

PostgreSQL informa el nombre de la restricción que rechazó un cambio. Estas corresponden a errores del contrato de la API:

| Restricción | `code` del contrato |
| --- | --- |
| `products_variant_key` | `producto-duplicado` |
| `product_lines_name_key`, `product_types_name_key` | `nombre-duplicado` |
| `products_line_id_fkey`, `products_type_id_fkey` | `referencia-inexistente` al guardar un producto; `en-uso` al eliminar una línea o un tipo |
| `offers_source_store_fkey` | `fuente-de-otra-tienda` |

## Agregar una migración

1. Crea `Software/db/migrations/NNNN_descripcion.sql` con el número siguiente. Escribe solo SQL, sin `BEGIN` ni `COMMIT`.
2. Agrega a `Software/db/test` una prueba de lo que ahora debe aceptar o rechazar la base.
3. Ejecuta `npm run db:migrate` y `npm run test:db`.

No edites una migración que ya está en `main`: las bases que la aplicaron no la repiten. Para corregirla, agrega otra. Si todavía está en tu rama, puedes editarla y ejecutar `npm run db:reset`.
