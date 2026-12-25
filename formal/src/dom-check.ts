/**
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

/**
 * Compares `host/Dom.js` with jsdom, so that a result on React DOM isn't a
 * result on the model: `node src/dom-check.ts [programs] [seed]`.
 *
 * Each program is a random list of calls on a page of forms. After each call
 * the tree, the state of the controls, the focus and the events must agree.
 */
import {createRequire} from 'node:module';
import * as Dom from '../host/Dom.js';

const {JSDOM, VirtualConsole} = createRequire(import.meta.url)('jsdom');
const programs = Number(process.argv[2] ?? 3000);
let seed = Number(process.argv[3] ?? 1);
const random = (count: number): number => {
  seed = (Math.imul(seed, 1103515245) + 12345) & 0x7fffffff;
  return (seed >>> 8) % count;
};
const pick = <A>(list: ReadonlyArray<A>): A => list[random(list.length)];

/** One of the two pages. Nodes have a number, so that a program names the same one in both. */
interface Page {
  readonly window: any;
  /** Where the constructors of the events are. */
  readonly classes: any;
  readonly nodes: Array<any>;
  readonly log: Array<string>;
  readonly listeners: Map<string, (event: any) => void>;
}

const TAGS = [
  'div',
  'form',
  'input',
  'input',
  'input',
  'select',
  'option',
  'option',
  'textarea',
  'button',
  'a',
];
const NAMES = [
  'type',
  'name',
  'value',
  'checked',
  'disabled',
  'multiple',
  'selected',
  'tabindex',
  'href',
  'rel',
];
const TYPES = [
  'text',
  'checkbox',
  'radio',
  'submit',
  'reset',
  'button',
  'hidden',
  'number',
  'radio',
  'checkbox',
];
const VALUES = ['', 'a', 'b', '1', '1.0', 'stylesheet'];
const PROPERTIES = [
  'value',
  'defaultValue',
  'checked',
  'defaultChecked',
  'selected',
  'defaultSelected',
  'multiple',
  'type',
  'name',
];
const EVENTS = [
  'click',
  'input',
  'change',
  'focusin',
  'focusout',
  'focus',
  'blur',
  'submit',
  'reset',
  'mouseover',
  'mouseout',
  'custom',
];
const HTML = [
  'a<b>c</b>',
  '<!--$--><p title="x&quot;">a &amp; b</p><!--/$-->',
  '<select><option value="a">A</option><option selected="" value="b">B</option></select>',
  '<input type="radio" name="a" checked=""><input type="radio" name="a">',
  '<textarea>a</textarea><input value="b"><svg viewBox="0"><path d="M0"></path></svg>',
  '<link rel="stylesheet" href="a" data-precedence="b"><script async="" src="a"></script>',
];
const SELECTORS = [
  'input[name="a"][type="radio"]',
  'link[rel="stylesheet"][href="a"]',
  'link[rel="stylesheet"][data-precedence],style[data-precedence]',
  'script[async][src="a"]',
  'div > option',
  '[title="x\\22 "]',
];

/** The properties that React writes, by control. */
const WRITTEN: Record<string, ReadonlyArray<string>> = {
  input: ['value', 'defaultValue', 'checked', 'defaultChecked', 'type', 'name'],
  textarea: ['value', 'defaultValue'],
  select: ['multiple'],
  option: ['selected', 'defaultSelected'],
};
const isControl = (node: any) =>
  ['input', 'select', 'textarea', 'option', 'button'].includes(node.localName);
/** What a page may nest. A browser has rules of its own for the rest. */
const isAllowed = (parent: any, child: any): boolean =>
  (parent.localName === 'select') === (child.localName === 'option') &&
  parent.localName !== 'input' &&
  (!['option', 'textarea'].includes(parent.localName) || child.nodeType === 3) &&
  (child.localName !== 'form' || (parent.localName !== 'form' && parent.closest?.('form') == null));
const describe = (node: any): string => {
  if (node.nodeType === 3) return JSON.stringify(node.data);
  if (node.nodeType === 8) return `<!--${node.data}-->`;
  const attributes = [
    ...(node.attributeValues === undefined
      ? node.attributes
      : Object.keys(node.attributeValues).map(name => ({name, value: node.attributeValues[name]}))),
  ]
    .map((item: any) => `${item.name}=${item.value}`)
    .sort();
  let state = '';
  if (isControl(node)) {
    const names =
      node.localName === 'input'
        ? ['value', 'checked', 'type', 'defaultValue', 'defaultChecked', 'name']
        : node.localName === 'option'
        ? ['value', 'selected', 'defaultSelected']
        : node.localName === 'select'
        ? ['value', 'multiple', 'type']
        : node.localName === 'textarea'
        ? ['value', 'defaultValue']
        : ['type'];
    state = names.map(name => `${name}:${node[name]}`).join(',');
  }
  return `<${node.localName} ${attributes} ${state}>${[...node.childNodes]
    .map(describe)
    .join('')}</>`;
};

const createPage = (window: any): Page => {
  const {document} = window;
  while (document.body.firstChild !== null) document.body.removeChild(document.body.firstChild);
  const nodes = [document.body];
  const add = (parent: any, name: string) => {
    const node = parent.appendChild(document.createElement(name));
    nodes.push(node);
    return node;
  };
  const form = add(document.body, 'form');
  for (const name of ['input', 'input', 'input', 'textarea', 'button']) add(form, name);
  const select = add(form, 'select');
  for (let count = 0; count < 3; count++) add(select, 'option').value = 'ab1'[count];
  return {
    window,
    classes: window === Dom.window ? Dom : window,
    nodes,
    log: [],
    listeners: new Map(),
  };
};
const setBySelf = (page: Page, node: any, name: string, value: unknown) => {
  // Through the prototype, as a user's edit doesn't call what a script put on the node.
  let prototype = Object.getPrototypeOf(node);
  while (!Object.hasOwn(prototype, name)) prototype = Object.getPrototypeOf(prototype);
  Object.getOwnPropertyDescriptor(prototype, name)!.set!.call(node, value);
};
const isModel = (page: Page) => page.window === Dom.window;

/** The same call on one page. What it returns, or the kind of error, must agree too. */
type Call = readonly [name: string, ...args: Array<any>];
const run = (page: Page, [name, ...args]: Call): string => {
  const {window, nodes, log, listeners} = page;
  const {document} = window;
  const node = nodes[args[0] % nodes.length];
  const other = nodes[args[1] % nodes.length];
  const isElement = node.nodeType === 1;
  const number = (item: any) =>
    item === null ? 'null' : item === window ? 'window' : String(nodes.indexOf(item));
  switch (name) {
    case 'create':
      nodes.push(document.createElement(args[2]));
      break;
    case 'createText':
      nodes.push(document.createTextNode(args[2]));
      break;
    case 'insert': {
      if (!isElement || (node.contains(document.body) && node !== document.body)) return 'skipped';
      if (node === other || other.contains(node) || other === document.body) return 'skipped';
      if (!isAllowed(node, other)) return 'skipped';
      const child = node.childNodes[args[2] % (node.childNodes.length + 1)] ?? null;
      node.insertBefore(other, child);
      break;
    }
    case 'remove':
      if (node.parentNode === null || node === document.body) return 'skipped';
      node.parentNode.removeChild(node);
      break;
    case 'setAttribute':
      if (!isElement) return 'skipped';
      node.setAttribute(args[2], args[2] === 'type' ? args[4] : args[3]);
      break;
    case 'removeAttribute':
      if (!isElement) return 'skipped';
      node.removeAttribute(args[2]);
      break;
    case 'setProperty': {
      const property: string = args[2];
      if (!isElement || !WRITTEN[node.localName]?.includes(property)) return 'skipped';
      node[property] =
        property === 'type'
          ? args[4]
          : ['value', 'defaultValue', 'name'].includes(property)
          ? args[3]
          : args[1] % 2 === 0;
      break;
    }
    case 'setText':
      if (['input', 'select'].includes(node.localName)) return 'skipped';
      node.textContent = args[3];
      break;
    case 'setHTML':
      if (!isElement || isControl(node)) return 'skipped';
      node.innerHTML = args[5];
      break;
    case 'reset':
      if (node.localName !== 'form') return 'skipped';
      node.reset();
      break;
    case 'click':
      if (!isElement) return 'skipped';
      node.click();
      break;
    case 'type': {
      if (
        node.localName !== 'textarea' &&
        (node.localName !== 'input' || !['text', 'number'].includes(node.type))
      )
        return 'skipped';
      if (node.disabled) return 'skipped';
      if (isModel(page)) Dom.user.type(node, args[3]);
      else {
        const before = node.value;
        if (before === args[3]) return '';
        setBySelf(page, node, 'value', args[3]);
        node.dispatchEvent(new page.classes.InputEvent('input', {bubbles: true}));
      }
      break;
    }
    case 'choose': {
      if (node.localName !== 'select' || node.options.length === 0) return 'skipped';
      const index = args[1] % node.options.length;
      if (isModel(page)) Dom.user.choose(node, index);
      else {
        const option = node.options[index];
        if (option.disabled || node.disabled || (!node.multiple && option.selected)) return '';
        option.selected = !option.selected;
        for (const type of ['input', 'change'])
          node.dispatchEvent(new page.classes.Event(type, {bubbles: true}));
      }
      break;
    }
    case 'focus':
    case 'blur':
      if (!isElement) return 'skipped';
      node[name]();
      break;
    case 'dispatch':
      return String(
        node.dispatchEvent(
          new page.classes.Event('custom', {bubbles: args[1] % 2 === 0, cancelable: true}),
        ),
      );
    case 'listen':
    case 'unlisten': {
      const key = args[7];
      if (!listeners.has(key)) {
        listeners.set(key, (event: any) => {
          log.push(
            `${key} ${event.type} ${number(event.target)} ${number(event.currentTarget)} ${
              event.eventPhase
            }`,
          );
          if (key === 'stop') event.stopPropagation();
          if (key === 'stopNow') event.stopImmediatePropagation();
          if (key === 'prevent') event.preventDefault();
          if (key === 'removes')
            event.currentTarget.removeEventListener(event.type, listeners.get('plain')!);
        });
      }
      const options = args[1] % 3 === 0 ? true : args[1] % 3 === 1 ? {once: true} : undefined;
      if (name === 'listen') node.addEventListener(args[6], listeners.get(key)!, options);
      else node.removeEventListener(args[6], listeners.get(key)!, options);
      break;
    }
    case 'query':
      return (
        document.querySelectorAll(args[8]).length + ' ' + number(document.querySelector(args[8]))
      );
    case 'compare': {
      const position = node.compareDocumentPosition(other);
      return String(position & 1 ? 1 : position);
    }
    case 'data':
      if (node.localName !== 'form') return 'skipped';
      return isModel(page)
        ? JSON.stringify(new (Dom.FormData as any)(node).list)
        : JSON.stringify([...new window.FormData(node)]);
    default:
      throw new Error(name);
  }
  return '';
};
const OPERATIONS = [
  'create',
  'create',
  'create',
  'createText',
  'insert',
  'insert',
  'insert',
  'insert',
  'insert',
  'remove',
  'setAttribute',
  'setAttribute',
  'setAttribute',
  'removeAttribute',
  'setProperty',
  'setProperty',
  'setProperty',
  'setText',
  'setHTML',
  'reset',
  'reset',
  'reset',
  'click',
  'click',
  'click',
  'type',
  'type',
  'type',
  'choose',
  'choose',
  'choose',
  'choose',
  'focus',
  'blur',
  'dispatch',
  'listen',
  'listen',
  'listen',
  'unlisten',
  'query',
  'compare',
  'data',
];
const KEYS = ['plain', 'plain', 'other', 'stop', 'stopNow', 'prevent', 'removes'];

const observe = (page: Page): string => {
  const {document} = page.window;
  const roots = page.nodes.filter(node => node.parentNode === null || node === document.body);
  return [
    ...roots.map(describe),
    `focus ${page.nodes.indexOf(document.activeElement)}`,
    ...page.log.slice(-12),
  ].join('\n');
};

const virtualConsole = new VirtualConsole();
const dom = new JSDOM('<!DOCTYPE html><html><head></head><body></body></html>', {
  virtualConsole,
  pretendToBeVisual: true,
});
let calls = 0;
const counts: Record<string, number> = {};
for (let program = 0; program < programs; program++) {
  const pages = [createPage(Dom.window), createPage(dom.window)];
  const trace: Array<string> = [];
  for (let step = 0; step < 25; step++) {
    const call: Call = [
      pick(OPERATIONS),
      random(1000),
      random(1000),
      '',
      pick(VALUES),
      pick(TYPES),
      pick(HTML),
      pick(EVENTS),
      pick(KEYS),
      pick(SELECTORS),
    ];
    const [name] = call;
    (call as any)[3] =
      name === 'create'
        ? pick(TAGS)
        : name === 'createText'
        ? pick(VALUES)
        : name === 'setProperty'
        ? pick(PROPERTIES)
        : name === 'insert'
        ? random(10)
        : pick(NAMES);
    trace.push(JSON.stringify(call));
    const [mine, theirs] = pages.map(page => {
      try {
        const result = run(page, call);
        return `${result}\n${observe(page)}`;
      } catch (error: any) {
        return `throws ${error.message}\n${observe(page)}`;
      }
    });
    calls++;
    if (!mine.startsWith('skipped')) counts[name] = (counts[name] ?? 0) + 1;
    if (mine !== theirs) {
      console.log(
        `Program ${program} differs after\n${trace.join('\n')}\nmodel: ${mine}\njsdom: ${theirs}`,
      );
      process.exit(1);
    }
  }
}
console.log(`${programs} programs, ${calls} calls agree with jsdom: ${JSON.stringify(counts)}`);
