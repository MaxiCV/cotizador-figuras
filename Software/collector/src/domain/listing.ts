import type { Availability } from '@cotizador/shared/types';

/** Una publicación tal como aparece en un listado de la tienda. */
export interface Listing {
  /** Identificador que le da la tienda. */
  publicationId: string;
  /** Título tal como lo escribe la tienda, con sus errores. */
  title: string;
  /** Precio entero en CLP; `null` si la tienda no lo muestra o no se entiende. */
  price: number | null;
  url: string;
  /** Código de barras de 13 dígitos. Lo escribe la tienda, que a veces lo repite en productos distintos. */
  ean: string | null;
  /** Código interno de la tienda. */
  reference: string | null;
  /** Sin stock en línea. Puede quedar en alguna sucursal, que solo informa la ficha. */
  soldOut: boolean;
  description: string | null;
}

/** Una publicación en uno de los lugares donde se vende. */
export interface SourceOffer {
  publicationId: string;
  /** Sucursal, con el nombre que le da la tienda; `null` es la venta en línea. */
  branchName: string | null;
  /** Vendedor externo, en las tiendas que los tienen. */
  seller: string | null;
  title: string;
  /** Precio entero en CLP; `null` si la tienda no lo muestra. */
  price: number | null;
  availability: Availability;
  url: string;
  /** Condiciones de envío que publica la tienda. */
  shippingInfo: string | null;
}
