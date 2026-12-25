// Components 1 and 2 have a <title> and a <meta>, 3 to 5 want a script, a <style> with `href`, and an
// icon from a module that preloads it, and 6 to 8 want the same. Something else is in the <head> too.
// @mutant react-dom-bindings/src/client/ReactFiberConfigDOM.js :: !isAsync || => true ||
// @mutant react-dom-bindings/src/client/ReactFiberConfigDOM.js :: (instance.parentNode       ).removeChild(instance); => void 0;
import {act, createRoot, document, h, ReactDOM, world} from '../../src/dom.ts';

type Component = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8;
type Thing = 1 | 2 | 3;

const limit = 2;
let steps = 0;
let mounted: ReadonlyArray<Component> = [];

const foreign = document.head.appendChild(document.createElement('base'));
/** The preload may be from the server, before React runs. */
export const serve = () => {
  if (steps !== 0 || document.querySelector('link') !== null) return;
  const link = document.head.appendChild(document.createElement('link'));
  for (const [name, value] of [
    ['rel', 'preload'],
    ['as', 'image'],
    ['href', '/a.png'],
  ])
    link.setAttribute(name, value);
  steps++;
};
const script = h('script', {key: 's', async: true, src: '/a.js'});
const style = h('style', {key: 's', href: 'a', precedence: 'low'}, 'p{}');
const Preload = () => {
  ReactDOM.preload('/a.png', {as: 'image'});
  return null;
};
const preload = h(Preload);
const elements: Record<Component, any> = {
  1: h('title', null, 'one'),
  2: h('meta', {name: 'a', content: 'two'}),
  3: script,
  4: style,
  5: preload,
  6: script,
  7: style,
  8: preload,
};
const root = createRoot();
const show = () => {
  act(() => root.render(mounted.map(component => h('p', {key: component}, elements[component]))));
  world.settle();
};
show();

export const toggle = (component: Component) => {
  if (steps === limit) return;
  steps++;
  mounted = mounted.includes(component)
    ? mounted.filter(other => other !== component)
    : [...mounted, component].sort();
  show();
};

export const unmountAll = () => {
  if (steps === limit) return;
  steps++;
  mounted = [];
  show();
};

export const call = (thing: Thing, isTwice: boolean) => {
  if (steps === limit) return;
  steps++;
  for (let count = isTwice ? 2 : 1; count > 0; count--) {
    if (thing === 1) ReactDOM.preinit('/a.js', {as: 'script'});
    // A stylesheet has its own key, so it isn't one of the things.
    if (thing === 2) return;
    if (thing === 3) ReactDOM.preload('/a.png', {as: 'image'});
  }
};

const count = (selector: string): number => document.querySelectorAll(selector).length;

/** Nothing is left in the body, and what React didn't make stays. */
export const isHoisted = () =>
  foreign.parentNode === document.head &&
  root.container.querySelectorAll('title, meta, script, style').length === 0;

/** @refines ./Hoistables.tla */
export const refinesHoistables = () => ({
  mounted: new Set(mounted as ReadonlyArray<number>),
  own: [count('head > title'), count('head > meta')],
  shared: [count('head > script'), count('head > style'), count('link[rel="preload"]')],
  steps,
});
