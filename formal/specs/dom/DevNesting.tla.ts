// In development React tells which element the HTML parser would move or drop, since the page of the
// server then doesn't hydrate. `lost` is what the parser of jsdom 29 did to each of 23 elements in 27
// places, and it tells of those and no others. `lostInSelectOrSvg` and `lostInDocument` are what
// Chromium 159, WebKit 27.2 and Firefox 159 did, all the same: jsdom has the parser from before
// customizable selects. These have no warning and are left out:
// repros/bugs/dom-caption-outside-table-no-warning.ts, dom-item-in-paragraph-no-warning.ts,
// dom-nested-option-no-warning.ts, and HTML in an <svg> (https://github.com/react/react/issues/11013).
// React also tells of <td>, <tr> and a second <a> in an <svg>, which the parser keeps. No page needs these.
// @mutant react-dom-bindings/src/client/validateDOMNesting.js :: return parentTag !== 'select'; => return true;
// @mutant react-dom-bindings/src/client/validateDOMNesting.js :: return tag === 'head' || tag === 'body' || tag === 'frameset'; => return true;
// @mutant react-dom-bindings/src/client/validateDOMNesting.js :: ancestorInfo.pTagInButtonScope = info; => void 0;
// @mutant react-dom-bindings/src/client/validateDOMNesting.js :: return ancestorInfo.formTag || ancestorInfo.pTagInButtonScope; => return ancestorInfo.pTagInButtonScope;
import {getProblem, law} from '../../src/dom-laws.ts';
import {createDocument, createRoot, h} from '../../src/dom-dev.ts';

const children =
  'a address button caption col colgroup dd div dt form h1 h2 hr li nobr p pre span table tbody td tr ul';
const lost: ReadonlyArray<readonly [string, string]> = [
  ['', 'caption col colgroup tbody td tr'],
  ['a', 'a caption col colgroup tbody td tr'],
  ['a object', 'caption col colgroup tbody td tr'],
  ['a p', 'a address caption col colgroup dd div dt form h1 h2 hr li p pre table tbody td tr ul'],
  ['button', 'button caption col colgroup tbody td tr'],
  ['button object', 'caption col colgroup tbody td tr'],
  ['dl dd', 'caption col colgroup dd dt tbody td tr'],
  ['dl dd p', 'address caption col colgroup dd div dt form h1 h2 hr li p pre table tbody td tr ul'],
  ['dl dt div', 'caption col colgroup dd dt tbody td tr'],
  ['form', 'caption col colgroup form tbody td tr'],
  ['form div', 'caption col colgroup form tbody td tr'],
  ['h1', 'caption col colgroup h1 h2 tbody td tr'],
  ['h1 span', 'caption col colgroup tbody td tr'],
  ['li', 'caption col colgroup li tbody td tr'],
  ['li ul', 'caption col colgroup tbody td tr'],
  ['li div', 'caption col colgroup li tbody td tr'],
  ['nobr', 'caption col colgroup nobr tbody td tr'],
  ['p', 'address caption col colgroup dd div dt form h1 h2 hr li p pre table tbody td tr ul'],
  ['p button', 'button caption col colgroup tbody td tr'],
  ['p span', 'address caption col colgroup dd div dt form h1 h2 hr li p pre table tbody td tr ul'],
  ['table', 'a address button col dd div dt form h1 h2 hr li nobr p pre span table td tr ul'],
  ['table caption', 'caption col colgroup tbody td tr'],
  [
    'table colgroup',
    'a address button caption colgroup dd div dt form h1 h2 hr li nobr p pre span table tbody td tr ul',
  ],
  [
    'table tbody',
    'a address button caption col colgroup dd div dt form h1 h2 hr li nobr p pre span table tbody td ul',
  ],
  [
    'table tbody tr',
    'a address button caption col colgroup dd div dt form h1 h2 hr li nobr p pre span table tbody tr ul',
  ],
  ['table tbody tr td', 'caption col colgroup tbody td tr'],
  ['p object table tbody tr td', 'caption col colgroup tbody td tr'],
];

const childrenInSelectOrSvg =
  'a button div form hr input li optgroup option p select span svg td textarea tr';
const lostInSelectOrSvg: typeof lost = [
  ['select', 'input select td tr'],
  ['select optgroup', 'hr input optgroup select td tr'],
  ['select option', 'hr input optgroup option select td tr'],
  ['select div option', 'hr input optgroup option select td tr'],
  ['select button', 'button input select td tr'],
  ['datalist', 'td tr'],
  ['option', 'optgroup option td tr'],
  ['a select', 'input select td tr'],
  ['form select', 'form input select td tr'],
  ['svg', 'div hr input li p span'],
  ['p svg', 'div hr input li p span'],
  ['svg title', 'td tr'],
  ['svg foreignObject', 'td tr'],
  ['p svg foreignObject', 'td tr'],
  ['form svg foreignObject', 'form td tr'],
  ['svg foreignObject p', 'div form hr li p td tr'],
  ['table thead', 'a button div form hr input li optgroup option p select span svg td textarea'],
  ['table tfoot tr th', 'td tr'],
  ['ruby rt', 'td tr'],
];

const childrenInDocument =
  'html head body frameset div p span table caption tbody tr td li input noscript style script #text';
/** In the whole document, where <title> and <meta> can be anywhere, since React puts them in <head>. */
const lostInDocument: typeof lost = [
  ['html', 'html div p span table caption tbody tr td li input noscript style script #text'],
  ['html head', 'html head body frameset div p span table caption tbody tr td li input #text'],
  ['html body', 'html head body frameset caption tbody tr td'],
  ['html body div', 'html head body frameset caption tbody tr td'],
  ['html body p', 'html head body frameset div p table caption tbody tr td li'],
  ['html body table', 'html head body frameset div p span table tr td li input noscript #text'],
];

/** React has no warning for these, which are bugs. */
const isLeftOut = (path: ReadonlyArray<string>, child: string): boolean =>
  (child === 'select' && path.includes('select')) ||
  (child === 'input' && path.includes('select') && path[path.length - 1] !== 'select') ||
  (['hr', 'optgroup', 'option'].includes(child) &&
    (path.includes('option') || path[path.length - 1] === 'optgroup')) ||
  (path[path.length - 1] === 'svg' && !['a', 'g'].includes(child)) ||
  (['caption', 'col', 'colgroup'].includes(child)
    ? !['table', 'tbody', 'tr', 'colgroup'].includes(path[path.length - 1]!)
    : ['li', 'dd', 'dt'].includes(child) &&
      path.lastIndexOf('p') >
        Math.max(...['object', 'button', 'foreignObject'].map(type => path.lastIndexOf(type))));

const isEmpty = (type: string) =>
  'table thead tfoot tbody tr col colgroup hr input textarea html head frameset'
    .split(' ')
    .includes(type);
/** These lose a child only, not what is deeper in them. */
const isParentOnly = (type: string) =>
  ['html', 'head', 'body', 'table', 'thead', 'tfoot', 'tbody', 'tr', 'select'].includes(type);
/** The pairs that React told about. It tells of each once. */
const told: Array<string> = [];

const checks = (place: string, child: string, isLost: boolean, container?: any) => {
  const path = place.split(' ').filter(type => type !== '');
  if (isLeftOut(path, child)) return;
  let element = child === '#text' ? 'x' : h(child, null, isEmpty(child) ? null : 'x');
  // An <option> with elements in it needs a value.
  for (const type of [...path].reverse())
    element = h(type, type === 'option' ? {value: 'x'} : null, element);
  const root = createRoot(container);
  const warnings = root.render(element);
  root.unmount();
  const found: Array<string> = [];
  for (const warning of warnings) {
    const match =
      /^In HTML, (?:<(\w+)>|text nodes) cannot be a (?:child|descendant) of <(\w+)>\./.exec(
        warning,
      );
    if (match !== null) found.push(`${match[1] ?? '#text'} in ${match[2]}`);
    else if (!/^<\w+> cannot contain a nested <\w+>\./.test(warning)) found.push(warning);
  }
  told.push(...found);
  const isTold = ['div', ...path]
    .filter((type, index) => index === path.length || !isParentOnly(type))
    .some(type => told.includes(`${child} in ${type}`));
  if (isLost ? !isTold : found.length > 0)
    throw new Error(`<${child}> in "${place}" is ${isLost ? 'lost' : 'kept'}: ${found.join()}`);
};

export const tellsWhatIsLost = () =>
  law(() => {
    for (const [place, types] of lost)
      for (const child of children.split(' '))
        checks(place, child, types.split(' ').includes(child));
  });
export const tellsWhatIsLostInSelectOrSvg = () =>
  law(() => {
    for (const [place, types] of lostInSelectOrSvg)
      for (const child of childrenInSelectOrSvg.split(' '))
        checks(place, child, types.split(' ').includes(child));
  });
export const tellsWhatIsLostInDocument = () =>
  law(() => {
    for (const [place, types] of lostInDocument)
      for (const child of childrenInDocument.split(' '))
        checks(place, child, types.split(' ').includes(child), createDocument());
  });
export const holds = () => getProblem() === '';
