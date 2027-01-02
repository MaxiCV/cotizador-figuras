import { describe, expect, it } from 'vitest';
import { toEan13 } from '../src/domain/ean.ts';
import { parsePrice, toPrice } from '../src/domain/price.ts';

describe('Código de barras', () => {
  it.each([
    ['un EAN de 13 dígitos queda igual', '4573102616012', '4573102616012'],
    ['un UPC de 12 se completa con un cero', '842197100497', '0842197100497'],
    ['un dígito cambiado lo invalida', '4573102616013', null],
    ['un UPC con un dígito cambiado, también', '842197100498', null],
    ['otro largo no es un código de barras', '45731026', null],
    ['las letras, tampoco', '457310261601X', null],
  ])('%s', (_, code, expected) => {
    expect(toEan13(code)).toBe(expected);
  });
});

describe('Precio en CLP', () => {
  it.each([
    ['$ 42.990', 42990],
    [' $1.234.567 ', 1234567],
    ['$ 990', 990],
    ['', null],
    ['Consultar', null],
    ['$ 0', null],
    // Dos precios juntos, como el vigente y el anterior: no se elige uno al azar.
    ['$ 151.992 $ 189.990', null],
    ['$ 42,99', null],
  ])('«%s» es %s', (text, expected) => {
    expect(parsePrice(text)).toBe(expected);
  });

  it('redondea el resultado de un descuento y descarta lo que no es un precio', () => {
    expect([36541.5, 0, -990, Number.NaN].map(toPrice)).toEqual([36542, null, null, null]);
  });
});
