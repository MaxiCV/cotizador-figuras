/**
 * Código de barras en su forma de 13 dígitos, o `null` si no es válido.
 * Un UPC de 12 dígitos es el mismo código sin el cero inicial.
 */
export function toEan13(code: string): string | null {
  if (!/^\d{12,13}$/.test(code)) return null;
  const ean = code.padStart(13, '0');
  // Con el dígito de control incluido, la suma ponderada de un código válido es múltiplo de 10.
  const sum = [...ean].reduce((total, digit, i) => total + Number(digit) * (i % 2 === 0 ? 1 : 3), 0);
  return sum % 10 === 0 ? ean : null;
}
