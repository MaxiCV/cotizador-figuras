# Recolector

Lee las tiendas y entrega sus precios, códigos de barras y stock por sucursal. Está en `Software/collector` y por ahora conoce una tienda, [Hangar 019](https://www.hangar019.cl). Funciona en seco: muestra lo que leyó y no guarda nada. Faltan la asociación con productos, el envío a la [API](Api.md) y la ejecución diaria, descritos en [Arquitectura](Arquitectura.md).

## Usarlo

Con las dependencias instaladas, desde `Software`:

```powershell
npm run collect -w collector -- --source hangar019 --category 149-real-grade-rg
```

Muestra cada página que pide, los datos en JSON y un resumen. Esa categoría toma cerca de 45 segundos. Termina con error si alguna página no se pudo leer, pero conserva lo demás.

| Opción | Uso |
| --- | --- |
| `--source` | Tienda. |
| `--category` | Categoría, como aparece en su dirección. Se puede repetir. |
| `--limit` | Máximo de fichas que se abren, para probar sin recorrer todo. Con `0` lee solo el listado. |

Para guardar solo los datos, agrega `-s` después de `npm run` y `> lectura.json` al final.

`npm run test -w collector` ejecuta sus pruebas, que no usan la red.

## Límites con la tienda

- Pide las páginas de a una, con 2 segundos de pausa entre ellas y hasta 15 de espera. Reintenta dos veces, solo si falla la red o la tienda responde un error 5xx.
- Ante 401, 403, 429 o un desafío de Cloudflare se detiene y lo informa. También después de tres páginas seguidas con fallas.
- Se presenta como `recolector-de-precios/0.1`. `COLLECTOR_USER_AGENT`, en `Software/.env`, cambia ese nombre; no pongas ahí correos ni datos personales.
- De Hangar 019 pide solo categorías y fichas. Su `robots.txt` no permite el buscador ni los parámetros de orden y cantidad.

## Estructura

Las dependencias apuntan hacia adentro: `infrastructure` conoce a `application`, y esta a `domain`. Nunca al revés.

| En `src/` | Papel |
| --- | --- |
| `domain` | Publicación, oferta y reglas para validar un EAN o un precio. No sabe de dónde vienen los datos. |
| `application/collect-source.ts` | Caso de uso: recorre los listados, abre cada ficha y decide cuándo detenerse. |
| `application/ports.ts` | Lo que el caso de uso necesita de afuera: `SourceAdapter`, `PageFetcher` y `Clock`. |
| `infrastructure/hangar019` | `adapter.ts` sabe qué páginas pedir; `parser.ts`, cómo leerlas. |
| `infrastructure/html.ts` | Busca en una página con selectores CSS. Es el único que conoce el intérprete de HTML. |
| `infrastructure/http` | Cliente HTTP con la pausa, la espera y los reintentos. |
| `main.ts` | Une las piezas y lee los argumentos y las variables de entorno. |

## Qué conviene saber de Hangar 019

- «Agotado» en un listado se refiere solo a la venta en línea. El 1 de enero de 2027, 7 de las 13 figuras Real Grade agotadas tenían stock en alguna sucursal, y eso solo lo dice la ficha.
- **Un EAN igual no asegura que sea el mismo producto:** la tienda usa `842197103337` en cuatro figuras distintas.
- No publica cuántas unidades tiene. La variable `quantityAvailable` de la ficha vale 0 aunque haya stock.

## Agregar una tienda

1. Revisa su `robots.txt` y sus condiciones de uso. Si bloquea el acceso, necesitas su permiso: un bloqueo no se sortea.
2. Crea `src/infrastructure/<tienda>/` con una función que reciba un `PageFetcher` y entregue un `SourceAdapter`. `scan` recorre un listado con todas sus páginas y `read` abre una ficha.
3. Si falta algo que siempre está, lanza un `PageError` que diga qué falta. Una lista vacía o un precio ausente se confundirían con productos que la tienda dejó de vender.
4. Súmala a `adapters`, en `main.ts`.
5. Pruébala con fragmentos de HTML recortados, como en `test/hangar019.test.ts`. Después haz una lectura real corta, con `--limit 3`.
