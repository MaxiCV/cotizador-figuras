# Cotizador de figuras y juguetes de Chile

Prototipo local para comparar variantes equivalentes y crear una lista de cotización. El catálogo contiene 15 productos (LEGO, Gundam, anime, Funko y Transformers), cuatro tiendas y ocho sucursales ilustrativas. Se publican 14 productos inicialmente: Megatron no tiene ofertas publicables.

Los nombres Mirax, WePlay, Falabella y Paris son reales. Los precios, disponibilidad, vendedores, condiciones de envío, direcciones y observaciones históricas son ficticios. El aviso se mantiene en todas las pantallas. No se utilizan logotipos de las tiendas.

## Ejecutar

Requisitos: Node.js 24 y npm. Desde la raíz del proyecto:

```powershell
cd Software
npm ci
npm run dev
```

`Software` reúne varios paquetes con npm workspaces: todos los comandos se ejecutan desde esa carpeta y una sola instalación los cubre. Vite informa la URL disponible; el puerto predeterminado es 5173. Si está ocupado:

```powershell
npm run dev -- --host 127.0.0.1 --port 5180 --strictPort
```

Pruebas y compilación:

```powershell
npm test
npm run build
```

`npm run build` comprueba los tipos de `shared` y `web` y genera el sitio en `Software/dist`. Esa ruta no debe cambiar sin ajustar antes la configuración de Cloudflare Pages, que está en su panel. Dependencias, artefactos, cachés y variables de entorno locales están excluidos de Git.

## Ejecutar en Docker

Con Docker Desktop y su motor Linux iniciados, desde `Software`:

```powershell
docker compose up --build -d
docker compose ps
```

Inicia tres servicios: el sitio con Nginx, la API y PostgreSQL. Abrir [el prototipo local](http://127.0.0.1:8080). El sitio todavía usa los datos de ejemplo del navegador; la API se puede probar en [`/api/v1/stores`](http://127.0.0.1:8080/api/v1/stores). Su base empieza vacía y los datos de ejemplo se cargan con:

```powershell
docker compose exec api node db/src/cli.ts seed
```

La comprobación de salud del sitio está en `/health` y la de la API, en `/api/v1/health`. Las imágenes se definen en `web/Dockerfile` y `api/Dockerfile`, y se construyen con `Software` como contexto, porque comparten paquetes. Nginx permite recargar directamente rutas como `/cotizacion` o `/producto/gundam-rg-rx-78-2-v2`.

El puerto se puede cambiar con la variable `FRONTEND_PORT`. Para detener los servicios:

```powershell
docker compose down
```

La lista de cotización se guarda en el navegador y la base, en un volumen que se conserva al detener los servicios. Cambiar de puerto cambia el origen web y, por tanto, la lista local guardada.

## Funciones implementadas

- Catálogo con búsqueda sin distinguir mayúsculas/tildes y filtros por tipo, marca, franquicia, tienda y precio mínimo publicado. Filtros conservados en la URL.
- Ficha por variante, comparación de ofertas, vendedor marketplace, ámbito online/físico, envío informativo e historial con tabla accesible por día.
- Cotización con cantidades de 1 a 99, ámbito, vendedor y fecha de cada precio, subtotales por tienda y total referencial sin despacho. Las ofertas retiradas dejan de sumar.
- Tiendas y sucursales, con direcciones explícitamente ilustrativas.
- Administración demostrativa: crear, editar y eliminar tiendas/sucursales, revisar asociaciones, consultar errores y ver historiales de ofertas ocultas.
- Persistencia en `localStorage`, con sincronía entre pestañas, aviso si el guardado falla, recuperación de datos dañados y restablecimiento del ejemplo.

## Límites de esta versión

El sitio trabaja solo con los datos de ejemplo del navegador. La API ya funciona sobre PostgreSQL, pero por ahora entrega únicamente el directorio de tiendas. El [recolector](Recolector.md) ya lee una tienda, pero solo muestra lo que encontró: no guarda nada ni se ejecuta por su cuenta. No hay autenticación real. La administración se habilita con «Entrar a la demostración» y no representa una barrera de seguridad. Las URLs de ofertas llevan a la portada de cada tienda y no a una oferta comercial real. No hay pagos, reservas ni cálculo de despacho.

## Organización y colaboración

- `Documentacion`: documentación técnica del proyecto.
- `Software`: raíz de npm workspaces, con `compose.yaml` y un único `package-lock.json`.
  - `Software/web`: frontend React, sus pruebas y su configuración de Vite, TypeScript y Nginx.
  - `Software/shared`: tipos, reglas de dominio, validación y datos de ejemplo, sin React ni navegador. Véase [cómo se consume](Arquitectura.md#paquetes).
  - `Software/api`: API en NestJS y sus pruebas. Véase [cómo usarla y ampliarla](Api.md).
  - `Software/collector`: recolector de precios de las tiendas, con sus pruebas. Véase [cómo usarlo y agregar una tienda](Recolector.md).
  - `Software/db`: migraciones SQL, carga de los datos de ejemplo y sus pruebas. Véase [cómo usarla](Base-de-datos.md).
- `Entregas`: material académico local, excluido de Git.
- `.github/workflows/checks.yml`: pruebas del frontend, la API, el recolector y la base de datos, compilación y arranque de los tres servicios con Docker Compose en cada pull request y actualización de `main`.

Se adopta GitHub Flow: ramas breves `feat/...`, `fix/...` o `docs/...`, pull request y revisión de otro integrante antes de integrar a `main`. Los títulos de commit siguen la plantilla existente: `<tipo>: <asunto>`, máximo 50 caracteres; el cuerpo explica qué cambió y por qué. La protección de `main` y las revisiones requeridas deben configurarse en el remoto cuando comience la colaboración.

## Referencias internas

- [Arquitectura y modelo previsto](Arquitectura.md).
- [API: uso, estructura y errores](Api.md).
- [Recolector: uso, límites y cómo agregar una tienda](Recolector.md).
- [Base de datos: comandos, tablas y migraciones](Base-de-datos.md).
- [Reglas, diseño y validación](Diseno-y-validacion.md).
- [Auditoría técnica de interfaz del 6 de noviembre de 2026](Auditoria-interfaz-2026-11-06.md).
- [Colores, tokens y contraste del 7 de noviembre de 2026](Color-y-contraste-2026-11-07.md).
