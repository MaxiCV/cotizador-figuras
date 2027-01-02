import { selectAll, selectOne } from 'css-select';
import { DomUtils, parseDocument } from 'htmlparser2';

/*
 * Lectura de páginas con selectores CSS. Es el único archivo que conoce el intérprete de HTML.
 */

// `htmlparser2` no exporta los tipos de sus nodos.
type Document = ReturnType<typeof parseDocument>;
type Element = Extract<Document['children'][number], { attribs: unknown }>;
type AnyNode = Document | Document['children'][number];

/** La página completa o uno de sus elementos. */
export type HtmlNode = Document | Element;

export function parseHtml(html: string): HtmlNode {
  return parseDocument(html);
}

export function findAll(root: HtmlNode, selector: string): HtmlNode[] {
  return selectAll<AnyNode, Element>(selector, root);
}

/** Texto del primer elemento que calza, decodificado y con los espacios juntos. Vacío si no hay ninguno. */
export function textOf(root: HtmlNode, selector: string): string {
  const element = selectOne<AnyNode, Element>(selector, root);
  return element ? DomUtils.textContent(element).replace(/\s+/g, ' ').trim() : '';
}

/** Atributo del primer elemento que calza, decodificado. Vacío si no está. */
export function attributeOf(root: HtmlNode, selector: string, name: string): string {
  return selectOne<AnyNode, Element>(selector, root)?.attribs[name]?.trim() ?? '';
}
