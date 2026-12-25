// A browser with view transitions reveals boundaries inside of one, with the names and classes that
// `<ViewTransition>` asks for. Boundaries come while a transition captures the page, animates or has
// ended. The functions are the ones of the entries, or the strings that ship for them.
// No element has a class or a name of its own: https://github.com/react/react/pull/37651.
// @mutant react-dom-bindings/src/server/fizz-instruction-set/ReactDOMFizzInstructionSetShared.js :: existingTransition.finished.finally(window['$RV'].bind(null, batch)); => existingTransition.finished.finally(() => {});
// @mutant react-dom-bindings/src/server/fizz-instruction-set/ReactDOMFizzInstructionSetInlineCodeStrings.js :: $RB=[];return}}catch => return}}catch
import './browserGlobals.ts';
import '../../.source/fizz-text/packages/react-dom-bindings/src/server/fizz-instruction-set/ReactDOMFizzInlineClientRenderBoundary.js';
import '../../.source/fizz-text/packages/react-dom-bindings/src/server/fizz-instruction-set/ReactDOMFizzInlineCompleteBoundary.js';
import '../../.source/fizz-text/packages/react-dom-bindings/src/server/fizz-instruction-set/ReactDOMFizzInlineCompleteBoundaryUpgradeToViewTransitions.js';
import {Browser, BrowserNode} from './Browser.ts';
import {Await, Deferred, h, React, Render, world} from './Fizz.ts';
import {see} from './Page.ts';
import {clear, execute} from './scripts.ts';

type Name = 'pair' | 'enter' | 'plain';
const names: ReadonlyArray<Name> = ['pair', 'enter', 'plain'];
const waits = {pair: new Deferred(), enter: new Deferred(), plain: new Deferred()};
/** The functions of the entries. */
const {$RB, $RC, $RV, $RX} = globalThis as any;

const {ViewTransition} = React as any;
const boundary = (name: Name, fallback: any, content: any) =>
  h(React.Suspense, {fallback}, h(Await, {on: waits[name]}, content));
/** The fallback and the content of `pair` are the same thing. `enter` has a name of its own. */
const page = h(
  'html',
  null,
  h('head'),
  h(
    'body',
    null,
    boundary(
      'pair',
      h(
        ViewTransition,
        {name: 'hero', share: 'morph', exit: 'out'},
        h('i', {title: 'pair fallback'}),
      ),
      h(ViewTransition, {name: 'hero', share: 'morph', enter: 'in'}, h('p', {title: 'pair'})),
    ),
    boundary(
      'enter',
      h(ViewTransition, {exit: 'out'}, h('i', {title: 'enter fallback'})),
      h(ViewTransition, {enter: 'in'}, h('p', {title: 'enter'})),
    ),
    boundary('plain', h('i', {title: 'plain fallback'}), h('p', {title: 'plain'})),
  ),
);

/** The inline styles that something asked for. */
const styles = new Map<BrowserNode, any>();
/** What a layout and styles add to the nodes. */
const extend = () => {
  const isHidden = (node: BrowserNode | null): boolean =>
    node !== null && (node.attributes.hidden !== undefined || isHidden(node.parentNode));
  const elementOf = (node: BrowserNode | null, next: 'nextSibling'): BrowserNode | null => {
    while (node !== null && node.nodeType !== 1) node = node[next];
    return node;
  };
  const {querySelectorAll} = BrowserNode.prototype;
  Object.defineProperties(BrowserNode.prototype, {
    style: {
      get(this: BrowserNode) {
        if (!styles.has(this)) styles.set(this, {viewTransitionName: '', viewTransitionClass: ''});
        return styles.get(this);
      },
    },
    firstElementChild: {
      get(this: BrowserNode) {
        return elementOf(this.firstChild, 'nextSibling');
      },
    },
    nextElementSibling: {
      get(this: BrowserNode) {
        return elementOf(this.nextSibling, 'nextSibling');
      },
    },
    getBoundingClientRect: {
      value(this: BrowserNode) {
        const size = isHidden(this) ? 0 : 10;
        return {left: 0, top: 0, width: size, height: size};
      },
    },
    querySelectorAll: {
      value(this: BrowserNode, selector: string) {
        // The page has no images.
        return selector.startsWith('img') ? [] : querySelectorAll.call(this, selector);
      },
    },
  });
};
extend();

interface Transition {
  readonly update: () => unknown;
  stage: 'captured' | 'animates' | 'finished';
  /** What the browser captured of the old page. */
  readonly old: Array<string>;
  readonly resolve: Array<() => void>;
}
let browser: Browser | undefined;
let render: Render;
let written = 0;
let transition: Transition | undefined;
const problems: Array<string> = [];

/** The names and classes of the elements that show, as `name.class`. */
const read = (): Array<string> => {
  const found: Array<string> = [];
  const visit = (node: BrowserNode) => {
    if (node.attributes.hidden !== undefined) return;
    const style = styles.get(node);
    if (style !== undefined && style.viewTransitionName !== '') {
      const {viewTransitionName: name, viewTransitionClass: type} = style;
      found.push(`${node.attributes.title}: ${name}.${type}`);
    }
    node.childNodes.forEach(visit);
  };
  browser!.document.childNodes.forEach(visit);
  return found;
};
const capture = (): Array<string> => {
  const found = read();
  const all = found.map(item => item.split(': ')[1].split('.')[0]);
  if (new Set(all).size < all.length) problems.push('two elements have one name');
  return found;
};
const startViewTransition = ({update}: {update: () => unknown}) => {
  if (transition !== undefined && transition.stage !== 'finished') {
    problems.push('a transition stops another one');
  }
  const resolve: Array<() => void> = [];
  const ready = new Promise<void>(done => resolve.push(done));
  const finished = new Promise<void>(done => resolve.push(done));
  transition = {update, stage: 'captured', old: capture(), resolve};
  return {ready, finished};
};
const receive = () => {
  browser!.write(render.output.slice(written));
  written = render.output.length;
};

export const start = (kind: 'source' | 'strings') => {
  if (browser !== undefined) return;
  render = Render.start(page);
  world.settle();
  render.flow();
  browser = new Browser('', {live: true, onScript: code => execute(code, kind === 'source')});
  clear();
  if (kind === 'source') Object.assign(globalThis, {$RB, $RC, $RV, $RX});
  const outer = globalThis as any;
  outer.CSS = {escape: (text: string) => text.replace(/[^\w-]/g, '\\$&')};
  outer.btoa = (text: string) => text.replace(/[^\w-]/g, 'x');
  outer.document.startViewTransition = startViewTransition;
  outer.document.documentElement = {clientHeight: 10};
  outer.document.fonts = {ready: undefined};
  receive();
};
export const settle = (name: Name) => {
  if (browser === undefined || waits[name].isSettled) return;
  waits[name].resolve();
  world.settle();
  receive();
};
export const tick = () => {
  browser?.runTimers();
};
/** The browser goes on: it changes the page and starts to animate, or the animation ends. */
export const animate = () => {
  if (transition === undefined || transition.stage === 'finished') return;
  const [ready, finished] = transition.resolve;
  if (transition.stage === 'animates') {
    transition.stage = 'finished';
    finished();
    return;
  }
  transition.stage = 'animates';
  const isShown = (name: Name) => see(browser!, name) === 'content';
  const before = names.filter(isShown);
  transition.update();
  const captured = [...transition.old, ...capture()];
  // What the reveal changes has the class for it, and the elements around it only move.
  for (const name of names.filter(other => isShown(other) && !before.includes(other))) {
    const wanted = {
      pair: ['pair fallback: hero.morph', 'pair: hero.morph'],
      enter: [/^enter fallback: \w+\.out$/, /^enter: \w+\.in$/],
      plain: [],
    }[name];
    for (const item of wanted) {
      const index = captured.findIndex(other =>
        typeof item === 'string' ? item === other : item.test(other),
      );
      if (index === -1) problems.push(`${name} shows without ${item}`);
      else captured.splice(index, 1);
    }
  }
  if (captured.some(item => !item.endsWith('.'))) problems.push('a class for nothing');
  ready();
};

export const animatesRight = () => problems.length === 0 && (browser?.problems.length ?? 0) === 0;

/** The names are only there while the browser needs them. */
export const cleansUp = () =>
  browser === undefined ||
  world.microtasks.length > 0 ||
  transition?.stage === 'captured' ||
  read().length === 0;

/** Each boundary whose content came shows, once the timers ran and the transitions ended. */
export const nothingIsStuck = () =>
  browser === undefined ||
  browser.isWaiting ||
  world.microtasks.length > 0 ||
  (transition !== undefined && transition.stage !== 'finished') ||
  names.every(name => see(browser!, name) === (waits[name].isSettled ? 'content' : 'fallback'));
