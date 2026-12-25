-- Esquema inicial: catálogo, tiendas, ofertas, historial de precios y recolecciones.
-- Las restricciones con nombre propio son las que la API traduce a errores del contrato.

-- Compara sin distinguir mayúsculas ni tildes, igual que normalize() en shared.
CREATE COLLATION ci_ai (provider = icu, locale = 'und-u-ks-level1', deterministic = false);

CREATE DOMAIN entity_id AS text CHECK (VALUE ~ '^[a-z0-9-]{1,64}$');
CREATE DOMAIN nonblank_text AS text CHECK (btrim(VALUE) <> '');
CREATE DOMAIN text_80 AS text CHECK (btrim(VALUE) <> '' AND char_length(VALUE) <= 80);
CREATE DOMAIN text_160 AS text CHECK (btrim(VALUE) <> '' AND char_length(VALUE) <= 160);
CREATE DOMAIN text_300 AS text CHECK (btrim(VALUE) <> '' AND char_length(VALUE) <= 300);
CREATE DOMAIN http_url AS text CHECK (VALUE ~* '^https?://[^[:space:]]+$');
-- Pesos chilenos, sin decimales. Un precio desconocido es NULL, nunca cero.
CREATE DOMAIN clp AS integer CHECK (VALUE > 0);

-- created_order guarda el orden de creación: es el orden predeterminado de las listas y el desempate de las demás.

CREATE TABLE stores (
  id            entity_id PRIMARY KEY,
  name          text_80 NOT NULL,
  kind          text NOT NULL,
  website       http_url NOT NULL,
  description   text_300 NOT NULL,
  sells_online  boolean NOT NULL,
  -- Baja lógica: sus ofertas y su historial se conservan.
  deleted_at    timestamptz,
  created_order bigint GENERATED ALWAYS AS IDENTITY,
  CONSTRAINT stores_kind_check CHECK (kind IN ('especializada', 'multitienda'))
);

CREATE TABLE branches (
  id            entity_id PRIMARY KEY,
  store_id      entity_id NOT NULL REFERENCES stores,
  name          text_80 NOT NULL,
  address       text_160 NOT NULL,
  commune       text_80 NOT NULL,
  region        text_80 NOT NULL,
  hours         text_160 NOT NULL,
  deleted_at    timestamptz,
  created_order bigint GENERATED ALWAYS AS IDENTITY,
  -- La usa offers para exigir que la sucursal sea de la misma tienda.
  CONSTRAINT branches_id_store_key UNIQUE (id, store_id)
);

CREATE TABLE product_lines (
  id   entity_id PRIMARY KEY,
  name text_80 NOT NULL
);
CREATE UNIQUE INDEX product_lines_name_key ON product_lines (name COLLATE ci_ai);

CREATE TABLE product_types (
  id   entity_id PRIMARY KEY,
  name text_80 NOT NULL
);
CREATE UNIQUE INDEX product_types_name_key ON product_types (name COLLATE ci_ai);

-- Cada fila es una variante concreta. No tiene baja: sin ofertas publicadas ya queda fuera del catálogo.
CREATE TABLE products (
  id            entity_id PRIMARY KEY,
  name          text_160 NOT NULL,
  line_id       entity_id NOT NULL REFERENCES product_lines,
  type_id       entity_id NOT NULL REFERENCES product_types,
  brand         text_80 NOT NULL,
  franchise     text_80 NOT NULL,
  model         text_80 NOT NULL,
  scale         text_80,
  edition       text_80,
  description   text_300 NOT NULL,
  -- Resultado de searchText() en shared. Incluye el nombre de la línea: cambiarlo obliga a actualizarlo.
  search_text   text NOT NULL,
  created_order bigint GENERATED ALWAYS AS IDENTITY
);
-- Sin NULLS NOT DISTINCT, dos productos iguales sin escala o sin edición no contarían como repetidos.
CREATE UNIQUE INDEX products_variant_key ON products (
  name COLLATE ci_ai, brand COLLATE ci_ai, franchise COLLATE ci_ai,
  model COLLATE ci_ai, scale COLLATE ci_ai, edition COLLATE ci_ai
) NULLS NOT DISTINCT;

-- Sitio que lee un adaptador del recolector. Una tienda puede tener varios; cada uno es de una sola tienda.
CREATE TABLE sources (
  id       entity_id PRIMARY KEY,
  store_id entity_id NOT NULL REFERENCES stores,
  CONSTRAINT sources_id_store_key UNIQUE (id, store_id)
);

CREATE TABLE offers (
  id             entity_id PRIMARY KEY,
  source         entity_id NOT NULL,
  -- Identificador de la publicación en el sitio de la tienda.
  publication_id nonblank_text NOT NULL,
  seller         nonblank_text,
  store_id       entity_id NOT NULL,
  -- NULL = oferta online.
  branch_id      entity_id,
  -- NULL solo mientras la asociación no esté confirmada.
  product_id     entity_id REFERENCES products,
  source_title   nonblank_text NOT NULL,
  -- NULL = la última respuesta de la fuente no trajo datos del producto.
  price          clp,
  url            http_url NOT NULL,
  -- Última observación válida.
  observed_at    timestamptz NOT NULL,
  availability   text NOT NULL,
  shipping_info  nonblank_text,
  match_status   text NOT NULL,
  -- Resultado de hiddenReason() en shared; NULL = publicada. SQL filtra con esta columna y no repite la regla.
  hidden_reason  text,
  created_order  bigint GENERATED ALWAYS AS IDENTITY,

  CONSTRAINT offers_source_store_fkey FOREIGN KEY (source, store_id) REFERENCES sources (id, store_id),
  CONSTRAINT offers_branch_store_fkey FOREIGN KEY (branch_id, store_id) REFERENCES branches (id, store_id),
  CONSTRAINT offers_origin_key UNIQUE NULLS NOT DISTINCT (source, publication_id, seller, branch_id),
  CONSTRAINT offers_availability_check CHECK (availability IN ('in_stock', 'out_of_stock', 'unknown')),
  CONSTRAINT offers_match_status_check CHECK (match_status IN ('confirmed', 'pending', 'rejected')),
  CONSTRAINT offers_hidden_reason_check CHECK (hidden_reason IN (
    'asociacion-pendiente', 'asociacion-rechazada', 'tienda-inexistente', 'sucursal-inexistente',
    'sin-venta-online', 'sin-datos', 'agotado'
  )),
  CONSTRAINT offers_confirmed_product_check CHECK (match_status <> 'confirmed' OR product_id IS NOT NULL),
  -- Lo mínimo que necesita quien lee una oferta publicada, aunque el motivo se haya calculado mal.
  CONSTRAINT offers_published_check CHECK (
    hidden_reason IS NOT NULL OR (match_status = 'confirmed' AND price IS NOT NULL)
  )
);
-- Catálogo y ficha: ofertas publicadas de un producto, de menor a mayor precio.
CREATE INDEX offers_published_idx ON offers (product_id, price) WHERE hidden_reason IS NULL;
-- Editar o dar de baja una tienda recalcula todas sus ofertas.
CREATE INDEX offers_store_idx ON offers (store_id);

-- Historial. La clave foránea impide borrar una oferta que tenga observaciones.
CREATE TABLE price_observations (
  offer_id    entity_id NOT NULL REFERENCES offers,
  observed_at timestamptz NOT NULL,
  price       clp NOT NULL,
  PRIMARY KEY (offer_id, observed_at)
);

CREATE TABLE collection_runs (
  -- Lo genera el recolector y lo conserva en los reintentos.
  id          entity_id PRIMARY KEY,
  source      entity_id NOT NULL REFERENCES sources,
  started_at  timestamptz NOT NULL,
  finished_at timestamptz NOT NULL,
  status      text NOT NULL,
  offers_read integer NOT NULL,
  errors      integer NOT NULL,
  message     nonblank_text NOT NULL,

  CONSTRAINT collection_runs_period_check CHECK (finished_at >= started_at),
  CONSTRAINT collection_runs_counts_check CHECK (offers_read >= 0 AND errors >= 0),
  CONSTRAINT collection_runs_status_check CHECK (
    (status = 'ok' AND errors = 0)
    OR (status = 'parcial' AND errors > 0)
    OR (status = 'fallida' AND errors > 0 AND offers_read = 0)
  )
);
