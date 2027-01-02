/** Precio entero en CLP, o `null` si el valor no puede ser un precio. */
export function toPrice(value: number): number | null {
  const price = Math.round(value);
  return Number.isSafeInteger(price) && price > 0 ? price : null;
}

/** Lee un precio escrito a la chilena, como `$ 42.990`. Un texto con otra forma, o con dos precios, no se adivina. */
export function parsePrice(text: string): number | null {
  const digits = /^\$?\s*(\d{1,3}(?:\.\d{3})+|\d+)$/.exec(text.trim())?.[1];
  return digits ? toPrice(Number(digits.replaceAll('.', ''))) : null;
}
