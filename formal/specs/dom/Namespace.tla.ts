// Each element has the namespace that a browser gives it when it reads the same tags as HTML, also
// when it comes later, and in a portal it goes by where the portal leads.
// @mutant react-dom-bindings/src/client/ReactFiberConfigDOM.js :: if (parentNamespace === HostContextNamespaceSvg && type === 'foreignObject') { => if (false) {
import {getProblem, law} from '../../src/dom-laws.ts';
import {act, createRoot, document, h, ReactDOM} from '../../src/dom.ts';
import {check} from '../../src/World.ts';

/** All laws hold for all arguments. */
export const holds = () => getProblem() === '';

type Tag = 'svg' | 'foreignObject' | 'math' | 'div' | 'path';

const html = 'http://www.w3.org/1999/xhtml';
const svg = 'http://www.w3.org/2000/svg';
const math = 'http://www.w3.org/1998/Math/MathML';
/** SVG and MathML begin in HTML only: the parser of HTML makes an `svg` of MathML in <math>. */
const getNamespace = (parent: any, tag: Tag): string => {
  if (parent.namespaceURI !== html && parent.localName !== 'foreignObject')
    return parent.namespaceURI;
  return tag === 'svg' ? svg : tag === 'math' ? math : html;
};
/** The parser ends SVG and MathML before a <div>. HTML has no `path` or `foreignObject`. */
const isPossible = (parent: string, tag: Tag) =>
  tag === 'div' ? parent === html : tag === 'svg' || tag === 'math' || parent === svg;

const verify = (container: any, tags: ReadonlyArray<Tag>): boolean => {
  let parent = container;
  for (const tag of tags) {
    const parentNamespace = parent.localName === 'foreignObject' ? html : parent.namespaceURI;
    if (!isPossible(parentNamespace, tag)) return false;
    const node = parent.firstChild;
    const expected = getNamespace(parent, tag);
    check(node.localName === tag && node.namespaceURI === expected, `${tag} ${node.namespaceURI}`);
    parent = node;
  }
  return true;
};
const nest = (tags: ReadonlyArray<Tag>): unknown =>
  tags.reduceRight<unknown>((child, tag) => h(tag, null, child), null);

export const followsTheTags = (first: Tag, second: Tag, third: Tag, isLater: boolean) =>
  law(() => {
    const root = createRoot();
    // With `isLater` the inner two come in an update.
    if (isLater) act(() => root.render(nest([first])));
    act(() => root.render(nest([first, second, third])));
    verify(root.container, [first, second, third]);
  });

export const portalGoesByItsContainer = (from: Tag, to: 'svg' | 'div', tag: Tag) =>
  law(() => {
    const target =
      to === 'svg' ? document.createElementNS(svg, 'g') : document.createElement('div');
    const root = createRoot();
    act(() => root.render(h(from, null, ReactDOM.createPortal(nest([tag]), target))));
    verify(target, [tag]);
  });
