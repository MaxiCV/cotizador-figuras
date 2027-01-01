# Despliegue

El sistema completo se publica desde un servidor Linux con Docker, mediante un [túnel de Cloudflare](https://developers.cloudflare.com/tunnel/). El servidor abre la conexión hacia Cloudflare, así que no necesita puertos abiertos ni una dirección IP fija. Cloudflare entrega el sitio por HTTPS y administra el certificado.

```mermaid
flowchart LR
    Visitante[Visitante] -->|HTTPS| Cloudflare[Cloudflare]
    subgraph Servidor
        Tunel[Túnel: cloudflared] --> Frontend[Frontend: React y Nginx]
        Frontend -->|/api| API[API: NestJS]
        API -->|SQL| DB[(PostgreSQL)]
    end
    Cloudflare <-->|Conexión que abre el servidor| Tunel
```

`compose.prod.yaml` agrega el túnel a los servicios de `compose.yaml` y exige las dos claves que se definen más abajo. En el equipo de desarrollo no se usa.

## Preparar Cloudflare

Hace falta un dominio propio. Estos pasos se hacen una sola vez, en el [panel de Cloudflare](https://dash.cloudflare.com):

1. Agregar el dominio con el plan gratuito y cambiar sus servidores de nombres, en el sitio donde se compró, por los que indique Cloudflare.
2. En **Networking > Tunnels**, crear un túnel. El comando de instalación que propone el panel no se ejecuta, porque Compose ya inicia `cloudflared`. El token se copia después desde la tarjeta **Tunnel token**, en la pestaña **Overview** del túnel.
3. En la pestaña **Routes** del túnel, agregar una **Published application** con el dominio y `http://frontend:80` como **Service URL**.
4. En **SSL/TLS > Edge Certificates**, activar **Always Use HTTPS**.

## Iniciar el servidor

Crear `Software/.env`, que Git ignora:

```ini
COMPOSE_FILE=compose.yaml:compose.prod.yaml
POSTGRES_PASSWORD=una-contraseña-larga-y-aleatoria
TUNNEL_TOKEN=el-token-del-túnel
```

La contraseña se puede generar con `openssl rand -hex 24`. Con `COMPOSE_FILE`, los comandos habituales incluyen la configuración de producción. Desde `Software`:

```bash
docker compose up --build -d --wait
docker compose exec api node db/src/cli.ts seed
```

El segundo comando carga los datos de ejemplo y se ejecuta una sola vez.

Compose no avisa si el túnel no logra conectarse, por ejemplo por un token equivocado. Cuando funciona, su registro muestra `Registered tunnel connection`:

```bash
docker compose logs tunnel
```

Para publicar una versión nueva de `main`:

```bash
git pull
docker compose up --build -d --wait
```

## La dirección anterior

El prototipo estuvo primero en `cotizador-figuras.pages.dev`, en Cloudflare Pages, que sigue conectado al repositorio y no tiene API. Por eso, al compilar `main` ahí, el sitio solo lleva a [highfig.me](https://highfig.me); la redirección está en `web/vite.config.ts`.

Cada pull request conserva su vista previa, pero sin API: el catálogo, las fichas y las tiendas muestran que no se pudieron cargar. Para revisar un cambio con datos hay que usar Docker.

## Cuidados

- **El token es un secreto.** Cualquiera que lo tenga puede conectar otro servidor al mismo dominio. Si se filtra, se reemplaza en el panel con **Rotate token**.
- **La contraseña de la base se fija al crear el volumen.** Cambiarla después solo en `.env` deja a la API sin acceso.
- **El túnel no alcanza a la API ni a la base.** Comparte una red aparte solo con Nginx, porque sus rutas se editan en el panel, fuera de Git. Así, ninguna puede publicar por error la base o `/api/v1/internal`.
- **Cloudflare ve el tráfico sin cifrar**, porque termina ahí la conexión HTTPS del visitante.
- Nginx reconoce la dirección de cada visitante solo en la red del túnel. Si se cambia su rango en `compose.prod.yaml`, hay que cambiarlo también en `web/nginx.conf`.
