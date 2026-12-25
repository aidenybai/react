// @mutant react-dom-bindings/src/client/ReactFiberConfigDOM.js :: clearSingletonProperties(instance, type, props); => void 0;
import {act, createRoot, document, h, world} from '../../src/dom.ts';

type Class = 0 | 1 | 2;

const limit = 4;
let steps = 0;
let isMounted = false;
let current: Class = 0;
let clicks = 0;

const {documentElement, head, body} = document;
const root = createRoot(document);
const show = (element: unknown) => {
  act(() => root.render(element));
  world.settle();
};
const App = ({name}: {name: Class}) =>
  h(
    'html',
    {lang: name === 2 ? 'en' : undefined},
    h('head', null, h('title', null, String(name))),
    h(
      'body',
      {
        className: name === 0 ? undefined : `c${name}`,
        style: name === 2 ? {color: 'red'} : undefined,
        onClick: () => clicks++,
      },
      name === 1 ? 'text' : h('p', null, 'text'),
    ),
  );

export const render = (name: Class) => {
  if (steps === limit) return;
  steps++;
  isMounted = true;
  current = name;
  show(h(App, {name}));
};

export const unmount = () => {
  if (steps === limit || !isMounted) return;
  steps++;
  isMounted = false;
  current = 0;
  show(null);
};

export const script = () => {
  if (steps === limit) return;
  steps++;
  body.setAttribute('data-foreign', '');
  const link = head.appendChild(document.createElement('link'));
  link.setAttribute('rel', 'stylesheet');
  link.setAttribute('href', '/foreign.css');
};

/** The nodes of the document never change, and hold what the component has and no more. */
export const isWhole = () => {
  return (
    document.documentElement === documentElement &&
    document.head === head &&
    document.body === body &&
    (body.style.color || '') === (current === 2 ? 'red' : '') &&
    documentElement.getAttribute('lang') === (current === 2 ? 'en' : null) &&
    document.querySelectorAll('title').length === (isMounted ? 1 : 0) &&
    body.textContent === (isMounted ? 'text' : '') &&
    root.errors.length === 0
  );
};

/** @refines ./Singleton.tla */
export const refinesSingleton = () => ({
  isMounted,
  class: current as number,
  shown: Number(body.getAttribute('class')?.slice(1) ?? 0),
  isForeign: body.hasAttribute('data-foreign'),
  hasWidget: document.querySelector('link[href="/foreign.css"]') !== null,
  steps,
});
