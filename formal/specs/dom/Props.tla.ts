// After any two renders the element is as if it had only the second one, for every kind of prop that
// `ReactDOMComponent` knows. Custom elements leave out `className` and other properties of HTMLElement:
// repros/bugs/dom-custom-element-removed-class.ts.
// @mutant react-dom-bindings/src/client/CSSPropertyOperations.js :: (styles == null || !styles.hasOwnProperty(styleName)) => styles == null
// @mutant react-dom-bindings/src/client/ReactFiberConfigDOM.js :: setTextContent(domElement, ''); => void 0;
// @mutant react-dom-bindings/src/client/setTextContent.js :: firstChild.nodeValue = text; => void 0;
import {getProblem, law} from '../../src/dom-laws.ts';
import {check} from '../../src/World.ts';
import {Dom, show} from '../../src/dom.ts';
import {setInitialProperties} from '../../.source/dom/packages/react-dom-bindings/src/client/ReactDOMComponent.js';
import {
  commitUpdate,
  resetTextContent,
  shouldSetTextContent,
} from '../../.source/dom/packages/react-dom-bindings/src/client/ReactFiberConfigDOM.js';

/** All laws hold for all arguments. */
export const holds = () => getProblem() === '';

type Tag = 'div' | 'a' | 'img' | 'video' | 'button' | 'svg' | 'use' | 'my-element' | 'option';
type Index = 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11;

const noop = () => {};
const object = {toString: () => 'object'};
/** Every prop set of a tag adds one of these to `common`. */
const values: Record<string, ReadonlyArray<readonly [string, ReadonlyArray<unknown>]>> = {
  div: [
    ['className', ['a', '', null, object]],
    ['hidden', [true, false, '']],
    ['contentEditable', [true, 'false', null]],
    ['tabIndex', [0, -1, null]],
    ['data-x', ['1', true, false, null, 0]],
    ['aria-hidden', [true, false, null]],
    ['title', ['', 'a', noop, undefined]],
    ['inert', [true, false]],
    ['popover', ['auto', null]],
    ['spellCheck', [true, false]],
    ['unknown', ['a', true, Number.NaN, 1]],
    ['dir', ['rtl', null]],
  ],
  a: [
    ['href', ['/a', '', null, 'https://react.dev']],
    ['download', [true, false, 'name', '']],
    ['target', ['_blank', null]],
    ['rel', ['x', null]],
    ['itemScope', [true, false]],
    ['ping', ['/p', undefined]],
  ],
  img: [
    ['src', ['/a.png', '', null]],
    ['srcSet', ['/a.png 2x', null]],
    ['width', [1, '2', null]],
    ['fetchPriority', ['high', null]],
    ['crossOrigin', ['', 'anonymous', null]],
    ['loading', ['lazy', null]],
  ],
  video: [
    ['muted', [true, false]],
    ['autoPlay', [true, false]],
    ['controls', [true, false]],
    ['loop', [true, null]],
    ['src', ['/a.mp4', null]],
    ['playsInline', [true, false]],
  ],
  button: [
    ['disabled', [true, false, '']],
    ['type', ['button', 'submit', null]],
    ['name', ['a', null]],
    ['value', ['a', '', 0, null]],
    ['formAction', ['/a', noop, null]],
    ['formMethod', ['post', null]],
    ['autoFocus', [true, false]],
  ],
  svg: [
    ['viewBox', ['0 0 1 1', null]],
    ['strokeWidth', [0, 2, null]],
    ['xmlLang', ['en', null]],
    ['fillOpacity', [0, 0.5]],
    ['focusable', [true, false]],
    ['tabIndex', [0, null]],
  ],
  use: [
    ['xlinkHref', ['#a', null]],
    ['href', ['#b', null]],
    ['x', [0, null]],
  ],
  'my-element': [
    ['foo', ['a', true, false, null, 1]],
    ['data-x', ['1', null]],
    ['class', ['a', null]],
    ['onfoo', [noop, null]],
  ],
  option: [
    ['value', ['a', '', 0]],
    ['label', ['a', null]],
    ['disabled', [true, false]],
  ],
};
/** What every tag can have: styles, and text or HTML inside. */
const common: ReadonlyArray<Record<string, unknown>> = [
  {},
  {style: {color: 'red', width: 1, opacity: 0.5}},
  {style: {color: 'blue', marginTop: 0, '--x': 1}, children: 'text'},
  {style: {width: null, lineHeight: 2, opacity: ''}, children: 7},
  {style: null, children: ''},
  {dangerouslySetInnerHTML: {__html: '<b>bold</b>'}},
  {dangerouslySetInnerHTML: {__html: 'text'}, onClick: noop},
];
const isVoid = (tag: Tag) => tag === 'img';

const getSets = (tag: Tag): ReadonlyArray<Record<string, unknown>> => {
  const entries = values[tag];
  const sets: Array<Record<string, unknown>> = [];
  for (let index = 0; index < 12; index++) {
    const props: Record<string, unknown> = {};
    entries.forEach(([name, options], position) => {
      // Each prop is left out in some sets, and goes through its values in the others.
      const choice = (index * (position + 1) + position) % (options.length + 1);
      if (choice < options.length) props[name] = options[choice];
    });
    const {children, dangerouslySetInnerHTML, ...rest} = common[index % common.length];
    if (!isVoid(tag)) Object.assign(rest, {children, dangerouslySetInnerHTML});
    sets.push({...props, ...rest});
  }
  return sets;
};

const create = (tag: Tag) =>
  tag === 'svg' || tag === 'use'
    ? Dom.document.createElementNS('http://www.w3.org/2000/svg', tag)
    : Dom.document.createElement(tag);
/** An empty `style` attribute, and an empty text that React keeps for the next text, show nothing. */
const look = (node: any) =>
  `${show(node).replace(' style=""', '')} ${Boolean(node.muted)} ${node.tabIndex} ${node.value}`;

/** What the reconciler calls to commit an update. */
const update = (node: any, tag: Tag, before: object, after: object) => {
  if (shouldSetTextContent(tag, before) && !shouldSetTextContent(tag, after))
    resetTextContent(node);
  commitUpdate(node, tag, before, after, null);
};
const fresh = (tag: Tag, props: object) => {
  const node = create(tag);
  setInitialProperties(node, tag, props);
  return look(node);
};

const verifyUpdate = (
  tag: Tag,
  sets: ReturnType<typeof getSets>,
  first: number,
  second: number,
) => {
  const node = create(tag);
  setInitialProperties(node, tag, sets[first]);
  update(node, tag, sets[first], sets[second]);
  const [updated, expected] = [look(node), fresh(tag, sets[second])];
  check(updated === expected, `${updated} is not ${expected}`);
  // And back, so a prop that comes, goes and comes again has no trace of it.
  update(node, tag, sets[second], sets[first]);
  const back = look(node);
  check(back === fresh(tag, sets[first]), `${back} is not ${fresh(tag, sets[first])}`);
};

export const updateIsLikeAFreshRender = (tag: Tag, first: Index) =>
  law(() => {
    const sets = getSets(tag);
    for (let second = 0; second < sets.length; second++) verifyUpdate(tag, sets, first, second);
  });

/** The same props again don't touch the DOM, so what the user or a script did there stays. */
export const sameValuesChangeNothing = (tag: Tag, index: Index) =>
  law(() => {
    const props = getSets(tag)[index];
    const node = create(tag);
    setInitialProperties(node, tag, props);
    node.setAttribute('title', 'by a script');
    node.style.setProperty('height', '9px');
    const before = look(node);
    update(node, tag, props, {...props, style: props.style && {...(props.style as object)}});
    check(look(node) === before, 'an update without a change changed the element');
  });
