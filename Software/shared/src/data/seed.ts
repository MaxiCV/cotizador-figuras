/**
 * Datos de ejemplo del prototipo.
 *
 * IMPORTANTE: los nombres de tiendas son reales, pero los precios, el stock,
 * las sucursales, los vendedores y las ejecuciones de recolección son FICTICIOS.
 * Las URL apuntan solo a la página principal de cada tienda.
 */
import { normalize } from '../domain/filters.ts';
import type {
  Availability,
  Branch,
  CatalogData,
  CollectionRun,
  MatchStatus,
  Offer,
  PriceObservation,
  Product,
  Store,
} from '../types.ts';

/** Identificador de una línea o un tipo, que aquí solo traen su nombre: «Figura de acción» → `figura-de-accion`. */
export const idFromName = (name: string): string => normalize(name).replace(/[^a-z0-9]+/g, '-');

export const stores: Store[] = [
  {
    id: 'mirax',
    name: 'Mirax',
    kind: 'especializada',
    website: 'https://www.mirax.cl',
    description: 'Tienda especializada en coleccionables, model kits y figuras.',
    sellsOnline: true,
  },
  {
    id: 'weplay',
    name: 'WePlay',
    kind: 'especializada',
    website: 'https://www.weplay.cl',
    description: 'Tienda especializada en videojuegos, figuras y juguetes.',
    sellsOnline: true,
  },
  {
    id: 'falabella',
    name: 'Falabella',
    kind: 'multitienda',
    website: 'https://www.falabella.com/falabella-cl',
    description: 'Multitienda con venta online y vendedores externos (marketplace).',
    sellsOnline: true,
  },
  {
    id: 'paris',
    name: 'Paris',
    kind: 'multitienda',
    website: 'https://www.paris.cl',
    description: 'Multitienda con venta online y vendedores externos (marketplace).',
    sellsOnline: true,
  },
];

const HOURS = 'Lunes a domingo, 10:00 a 20:00 (ilustrativo)';

export const branches: Branch[] = [
  { id: 'mirax-providencia', storeId: 'mirax', name: 'Sucursal Providencia', address: 'Dirección ilustrativa 101', commune: 'Providencia', region: 'Metropolitana', hours: HOURS },
  { id: 'mirax-santiago', storeId: 'mirax', name: 'Sucursal Santiago Centro', address: 'Dirección ilustrativa 202', commune: 'Santiago', region: 'Metropolitana', hours: HOURS },
  { id: 'weplay-las-condes', storeId: 'weplay', name: 'Sucursal Las Condes', address: 'Dirección ilustrativa 303', commune: 'Las Condes', region: 'Metropolitana', hours: HOURS },
  { id: 'weplay-maipu', storeId: 'weplay', name: 'Sucursal Maipú', address: 'Dirección ilustrativa 404', commune: 'Maipú', region: 'Metropolitana', hours: HOURS },
  { id: 'falabella-vina', storeId: 'falabella', name: 'Sucursal Viña del Mar', address: 'Dirección ilustrativa 505', commune: 'Viña del Mar', region: 'Valparaíso', hours: HOURS },
  { id: 'falabella-la-florida', storeId: 'falabella', name: 'Sucursal La Florida', address: 'Dirección ilustrativa 606', commune: 'La Florida', region: 'Metropolitana', hours: HOURS },
  { id: 'paris-puente-alto', storeId: 'paris', name: 'Sucursal Puente Alto', address: 'Dirección ilustrativa 707', commune: 'Puente Alto', region: 'Metropolitana', hours: HOURS },
  { id: 'paris-concepcion', storeId: 'paris', name: 'Sucursal Concepción', address: 'Dirección ilustrativa 808', commune: 'Concepción', region: 'Biobío', hours: HOURS },
];

export const products: Product[] = [
  // LEGO
  { id: 'lego-halcon-milenario-75257', name: 'LEGO Star Wars Halcón Milenario 75257', line: 'LEGO', type: 'Set de construcción', brand: 'LEGO', franchise: 'Star Wars', model: '75257', description: 'Set de construcción de la nave de Han Solo.' },
  { id: 'lego-hulkbuster-76210', name: 'LEGO Marvel Hulkbuster 76210', line: 'LEGO', type: 'Set de construcción', brand: 'LEGO', franchise: 'Marvel', model: '76210', description: 'Set de construcción de la armadura Hulkbuster de Iron Man.' },
  { id: 'lego-mighty-bowser-71411', name: 'LEGO Super Mario Mighty Bowser 71411', line: 'LEGO', type: 'Set de construcción', brand: 'LEGO', franchise: 'Super Mario', model: '71411', description: 'Figura articulada de Bowser para construir.' },
  // Gundam: RG y HG del mismo modelo son variantes distintas y no se comparan entre sí.
  { id: 'gundam-rg-rx-78-2-v2', name: 'RG 1/144 RX-78-2 Gundam Ver. 2.0', line: 'Gundam', type: 'Model kit', brand: 'Bandai Spirits', franchise: 'Mobile Suit Gundam', model: 'RX-78-2', scale: '1/144', edition: 'Real Grade (RG) Ver. 2.0', description: 'Model kit de alto detalle a escala 1/144.' },
  { id: 'gundam-hg-rx-78-2-revive', name: 'HG 1/144 RX-78-2 Gundam (Revive)', line: 'Gundam', type: 'Model kit', brand: 'Bandai Spirits', franchise: 'Mobile Suit Gundam', model: 'RX-78-2', scale: '1/144', edition: 'High Grade (HG) Revive', description: 'Model kit de nivel inicial a escala 1/144.' },
  { id: 'gundam-mg-barbatos', name: 'MG 1/100 Gundam Barbatos', line: 'Gundam', type: 'Model kit', brand: 'Bandai Spirits', franchise: 'Mobile Suit Gundam: Iron-Blooded Orphans', model: 'ASW-G-08', scale: '1/100', edition: 'Master Grade (MG)', description: 'Model kit con estructura interna a escala 1/100.' },
  // Anime
  { id: 'anime-nendoroid-gojo', name: 'Nendoroid Satoru Gojo', line: 'Anime', type: 'Figura de colección', brand: 'Good Smile Company', franchise: 'Jujutsu Kaisen', model: 'Nendoroid', scale: 'Aprox. 10 cm', description: 'Figura articulada estilo chibi con piezas intercambiables.' },
  { id: 'anime-shf-goku-ui', name: 'S.H.Figuarts Son Goku Ultra Instinto', line: 'Anime', type: 'Figura de acción', brand: 'Bandai Spirits', franchise: 'Dragon Ball Super', model: 'S.H.Figuarts', scale: 'Aprox. 14 cm', description: 'Figura de acción articulada con efectos.' },
  { id: 'anime-popup-frieren', name: 'POP UP PARADE Frieren', line: 'Anime', type: 'Figura de colección', brand: 'Good Smile Company', franchise: 'Frieren', model: 'POP UP PARADE', scale: 'Aprox. 16 cm', description: 'Figura estática de colección.' },
  // Funko: la edición Flocked es una variante distinta de la estándar.
  { id: 'funko-spider-man', name: 'Funko Pop! Marvel Spider-Man', line: 'Funko', type: 'Figura de vinilo', brand: 'Funko', franchise: 'Marvel', model: 'Pop! Spider-Man', edition: 'Estándar', description: 'Figura de vinilo coleccionable.' },
  { id: 'funko-grogu', name: 'Funko Pop! Star Wars Grogu', line: 'Funko', type: 'Figura de vinilo', brand: 'Funko', franchise: 'Star Wars', model: 'Pop! Grogu', edition: 'Estándar', description: 'Figura de vinilo coleccionable.' },
  { id: 'funko-grogu-flocked', name: 'Funko Pop! Star Wars Grogu (Flocked)', line: 'Funko', type: 'Figura de vinilo', brand: 'Funko', franchise: 'Star Wars', model: 'Pop! Grogu', edition: 'Flocked (edición especial)', description: 'Variante con textura aterciopelada.' },
  // Transformers
  { id: 'tf-ss-optimus-prime', name: 'Transformers Studio Series Optimus Prime', line: 'Transformers', type: 'Figura de acción', brand: 'Hasbro', franchise: 'Transformers', model: 'Studio Series Optimus Prime', scale: 'Clase Voyager', description: 'Figura convertible de robot a camión.' },
  { id: 'tf-legacy-bumblebee', name: 'Transformers Legacy Bumblebee', line: 'Transformers', type: 'Figura de acción', brand: 'Hasbro', franchise: 'Transformers', model: 'Legacy Bumblebee', scale: 'Clase Deluxe', description: 'Figura convertible de robot a vehículo.' },
  { id: 'tf-mp-megatron', name: 'Transformers Masterpiece Megatron', line: 'Transformers', type: 'Figura de acción', brand: 'Hasbro', franchise: 'Transformers', model: 'Masterpiece Megatron', scale: 'Masterpiece', description: 'Figura convertible de alto detalle.' },
];

const SHIPPING: Record<string, string> = {
  mirax: 'Despacho a todo Chile y retiro en sucursal, según informa la tienda.',
  weplay: 'Retiro en tienda y despacho con costo variable, según informa la tienda.',
  falabella: 'Despacho a domicilio y retiro en tienda, según informa la tienda.',
  paris: 'Despacho a domicilio desde $3.990, según informa la tienda.',
};

interface OfferSpec {
  id: string;
  productId: string;
  storeId: string;
  branchId?: string;
  price: number | null;
  /** Precio usado para generar el historial cuando no hay precio actual. */
  lastKnownPrice?: number;
  availability: Availability;
  seller?: string;
  sourceTitle?: string;
  matchStatus?: MatchStatus;
}

const specs: OfferSpec[] = [
  // Halcón Milenario
  { id: 'o01', productId: 'lego-halcon-milenario-75257', storeId: 'mirax', price: 149990, availability: 'in_stock' },
  { id: 'o02', productId: 'lego-halcon-milenario-75257', storeId: 'falabella', price: 159990, availability: 'in_stock', seller: 'Falabella' },
  { id: 'o03', productId: 'lego-halcon-milenario-75257', storeId: 'paris', price: 154990, availability: 'unknown', seller: 'Paris' },
  { id: 'o04', productId: 'lego-halcon-milenario-75257', storeId: 'weplay', price: null, lastKnownPrice: 152990, availability: 'unknown' },
  // Hulkbuster
  { id: 'o05', productId: 'lego-hulkbuster-76210', storeId: 'weplay', price: 79990, availability: 'in_stock' },
  { id: 'o06', productId: 'lego-hulkbuster-76210', storeId: 'falabella', price: 84990, availability: 'unknown', seller: 'Juguetería Andes SpA (vendedor ficticio)' },
  { id: 'o07', productId: 'lego-hulkbuster-76210', storeId: 'mirax', branchId: 'mirax-providencia', price: 82990, availability: 'in_stock' },
  // Mighty Bowser
  { id: 'o08', productId: 'lego-mighty-bowser-71411', storeId: 'paris', price: 249990, availability: 'in_stock', seller: 'Paris' },
  { id: 'o09', productId: 'lego-mighty-bowser-71411', storeId: 'falabella', price: 259990, availability: 'out_of_stock', seller: 'Falabella' },
  { id: 'o10', productId: 'lego-mighty-bowser-71411', storeId: 'mirax', price: 244990, availability: 'unknown' },
  // RG RX-78-2
  { id: 'o11', productId: 'gundam-rg-rx-78-2-v2', storeId: 'mirax', price: 34990, availability: 'in_stock' },
  { id: 'o12', productId: 'gundam-rg-rx-78-2-v2', storeId: 'weplay', price: 36990, availability: 'in_stock' },
  { id: 'o13', productId: 'gundam-rg-rx-78-2-v2', storeId: 'mirax', branchId: 'mirax-santiago', price: 33990, availability: 'in_stock' },
  // HG RX-78-2
  { id: 'o14', productId: 'gundam-hg-rx-78-2-revive', storeId: 'weplay', price: 17990, availability: 'in_stock' },
  { id: 'o15', productId: 'gundam-hg-rx-78-2-revive', storeId: 'mirax', price: 18990, availability: 'unknown' },
  { id: 'o16', productId: 'gundam-hg-rx-78-2-revive', storeId: 'weplay', branchId: 'weplay-maipu', price: 16990, availability: 'out_of_stock' },
  { id: 'o17', productId: 'gundam-hg-rx-78-2-revive', storeId: 'falabella', price: 21990, availability: 'in_stock', seller: 'Hobby Import Ltda. (vendedor ficticio)', sourceTitle: 'Gundam RX-78-2 1/144 Bandai Model Kit', matchStatus: 'pending' },
  // MG Barbatos
  { id: 'o18', productId: 'gundam-mg-barbatos', storeId: 'mirax', price: 54990, availability: 'in_stock' },
  { id: 'o19', productId: 'gundam-mg-barbatos', storeId: 'weplay', price: 57990, availability: 'unknown' },
  // Nendoroid Gojo
  { id: 'o20', productId: 'anime-nendoroid-gojo', storeId: 'weplay', price: 62990, availability: 'in_stock' },
  { id: 'o21', productId: 'anime-nendoroid-gojo', storeId: 'mirax', price: 59990, availability: 'out_of_stock' },
  { id: 'o22', productId: 'anime-nendoroid-gojo', storeId: 'paris', price: 65990, availability: 'unknown', seller: 'Otaku Store Chile (vendedor ficticio)' },
  // S.H.Figuarts Goku
  { id: 'o23', productId: 'anime-shf-goku-ui', storeId: 'mirax', price: 69990, availability: 'in_stock' },
  { id: 'o24', productId: 'anime-shf-goku-ui', storeId: 'falabella', price: 74990, availability: 'in_stock', seller: 'Falabella' },
  { id: 'o25', productId: 'anime-shf-goku-ui', storeId: 'weplay', branchId: 'weplay-las-condes', price: 68990, availability: 'in_stock' },
  // Frieren
  { id: 'o26', productId: 'anime-popup-frieren', storeId: 'weplay', price: 44990, availability: 'in_stock' },
  { id: 'o27', productId: 'anime-popup-frieren', storeId: 'mirax', price: 46990, availability: 'in_stock' },
  // Spider-Man
  { id: 'o28', productId: 'funko-spider-man', storeId: 'falabella', price: 14990, availability: 'in_stock', seller: 'Falabella' },
  { id: 'o29', productId: 'funko-spider-man', storeId: 'paris', price: 13990, availability: 'in_stock', seller: 'Paris' },
  { id: 'o30', productId: 'funko-spider-man', storeId: 'paris', branchId: 'paris-puente-alto', price: 13990, availability: 'unknown' },
  { id: 'o31', productId: 'funko-spider-man', storeId: 'weplay', price: 15990, availability: 'in_stock' },
  // Grogu estándar
  { id: 'o32', productId: 'funko-grogu', storeId: 'falabella', price: 13990, availability: 'in_stock', seller: 'Falabella' },
  { id: 'o33', productId: 'funko-grogu', storeId: 'weplay', price: 14490, availability: 'unknown' },
  { id: 'o34', productId: 'funko-grogu', storeId: 'paris', price: 12990, availability: 'in_stock', seller: 'Coleccionables Sur (vendedor ficticio)', sourceTitle: 'Funko Pop Grogu The Mandalorian', matchStatus: 'pending' },
  // Grogu Flocked
  { id: 'o35', productId: 'funko-grogu-flocked', storeId: 'mirax', price: 21990, availability: 'in_stock' },
  { id: 'o36', productId: 'funko-grogu-flocked', storeId: 'weplay', price: null, lastKnownPrice: 22990, availability: 'unknown' },
  // Optimus Prime
  { id: 'o37', productId: 'tf-ss-optimus-prime', storeId: 'falabella', price: 49990, availability: 'in_stock', seller: 'Falabella' },
  { id: 'o38', productId: 'tf-ss-optimus-prime', storeId: 'paris', price: 47990, availability: 'in_stock', seller: 'Paris' },
  { id: 'o39', productId: 'tf-ss-optimus-prime', storeId: 'mirax', price: 52990, availability: 'unknown' },
  // Bumblebee
  { id: 'o40', productId: 'tf-legacy-bumblebee', storeId: 'paris', price: 24990, availability: 'in_stock', seller: 'Paris' },
  { id: 'o41', productId: 'tf-legacy-bumblebee', storeId: 'falabella', branchId: 'falabella-vina', price: 23990, availability: 'in_stock' },
  { id: 'o42', productId: 'tf-legacy-bumblebee', storeId: 'weplay', price: 26990, availability: 'out_of_stock' },
  // Megatron: ninguna oferta publicable, por lo que el producto queda oculto del catálogo.
  { id: 'o43', productId: 'tf-mp-megatron', storeId: 'mirax', price: 199990, availability: 'out_of_stock' },
  { id: 'o44', productId: 'tf-mp-megatron', storeId: 'weplay', price: null, lastKnownPrice: 205990, availability: 'unknown' },
];

/** Última recolección válida por tienda (Paris falló el 03-11, por eso conserva el dato del 02-11). */
const LAST_VALID: Record<string, string> = {
  mirax: '2026-11-03T09:12:00-03:00',
  weplay: '2026-11-03T09:25:00-03:00',
  falabella: '2026-11-03T09:40:00-03:00',
  paris: '2026-11-02T09:55:00-03:00',
};

const WEEK = 7 * 24 * 60 * 60 * 1000;

/** Última observación válida de una oferta. Las que hoy no tienen datos se observaron por última vez dos semanas antes. */
function lastObservedAt(s: OfferSpec): string {
  const last = LAST_VALID[s.storeId];
  return s.price === null ? new Date(Date.parse(last) - 2 * WEEK).toISOString() : last;
}

function productName(id: string): string {
  return products.find((p) => p.id === id)?.name ?? id;
}

export const offers: Offer[] = specs.map((s) => {
  const store = stores.find((st) => st.id === s.storeId)!;
  return {
    id: s.id,
    productId: s.productId,
    storeId: s.storeId,
    branchId: s.branchId ?? null,
    sourceTitle: s.sourceTitle ?? productName(s.productId),
    price: s.price,
    url: store.website,
    observedAt: lastObservedAt(s),
    availability: s.availability,
    seller: s.seller,
    shippingInfo: s.branchId ? 'Compra presencial en sucursal.' : SHIPPING[s.storeId],
    matchStatus: s.matchStatus ?? 'confirmed',
  };
});

/** Variaciones semanales ilustrativas, de la más antigua a la más reciente. */
const VARIATIONS = [1.08, 1.06, 1.06, 1.03, 1.0, 1.02, 0.98, 1.0, 1.0];

function roundClp(value: number): number {
  return Math.max(990, Math.round(value / 1000) * 1000 - 10);
}

function buildObservations(): PriceObservation[] {
  const result: PriceObservation[] = [];
  specs.forEach((s, index) => {
    const end = Date.parse(lastObservedAt(s));
    const base = s.price ?? s.lastKnownPrice;
    if (base == null || s.matchStatus === 'pending') return;
    // Las ofertas sin datos actuales tienen dos observaciones menos: su historial termina antes.
    const points = s.price === null ? VARIATIONS.length - 2 : VARIATIONS.length;
    for (let i = 0; i < points; i++) {
      // Desfase por oferta para que las curvas no sean idénticas.
      const variation = VARIATIONS[(i + index) % (VARIATIONS.length - 1)];
      const isLast = i === VARIATIONS.length - 1;
      result.push({
        offerId: s.id,
        observedAt: new Date(end - (points - 1 - i) * WEEK).toISOString(),
        price: isLast ? base : roundClp(base * variation),
      });
    }
  });
  return result;
}

export const observations: PriceObservation[] = buildObservations();

export const runs: CollectionRun[] = [
  { id: 'r01', storeId: 'mirax', startedAt: '2026-11-03T09:00:00-03:00', finishedAt: '2026-11-03T09:12:00-03:00', status: 'ok', offersRead: 14, errors: 0, message: 'Recolección completa.' },
  { id: 'r02', storeId: 'weplay', startedAt: '2026-11-03T09:15:00-03:00', finishedAt: '2026-11-03T09:25:00-03:00', status: 'parcial', offersRead: 13, errors: 2, message: '2 publicaciones sin datos del producto: ofertas ocultas, historial conservado.' },
  { id: 'r03', storeId: 'falabella', startedAt: '2026-11-03T09:30:00-03:00', finishedAt: '2026-11-03T09:40:00-03:00', status: 'ok', offersRead: 9, errors: 0, message: 'Recolección completa. 1 asociación ambigua enviada a revisión.' },
  { id: 'r04', storeId: 'paris', startedAt: '2026-11-03T09:45:00-03:00', finishedAt: '2026-11-03T09:50:00-03:00', status: 'fallida', offersRead: 0, errors: 1, message: 'Tiempo de espera agotado. Se conservan las ofertas del 02-11-2026.' },
  { id: 'r05', storeId: 'paris', startedAt: '2026-11-02T09:45:00-03:00', finishedAt: '2026-11-02T09:55:00-03:00', status: 'ok', offersRead: 8, errors: 0, message: 'Recolección completa. 1 asociación ambigua enviada a revisión.' },
  { id: 'r06', storeId: 'mirax', startedAt: '2026-11-02T09:00:00-03:00', finishedAt: '2026-11-02T09:11:00-03:00', status: 'ok', offersRead: 14, errors: 0, message: 'Recolección completa.' },
];

export function createSeedData(): CatalogData {
  // Copia profunda para que las modificaciones demostrativas no alteren la semilla.
  return structuredClone({ stores, branches, products, offers, observations, runs });
}
