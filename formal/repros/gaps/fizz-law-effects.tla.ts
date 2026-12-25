// tla-ts takes this law for a function that changes nothing, and then stops, because its call does
// change the state of React: "tla-ts can't check rendersOnce as a function that changes nothing: its
// call changes the program's state". It should be an action, as it is with only `none` and `dns`.
// Not reduced further than this.
import * as Float from '../../.source/fizz-text/packages/react-dom/src/shared/ReactDOMFloat.js';
import {h, Render, world} from '../../specs/fizz/Fizz.ts';

type Call =
  | 'none'
  | 'dns'
  | 'connect'
  | 'font'
  | 'style preload'
  | 'style'
  | 'style element'
  | 'script preload'
  | 'script'
  | 'script element'
  | 'module preload'
  | 'module';

const float = Float as any;
const calls: Record<Call, () => unknown> = {
  none: () => null,
  dns: () => float.prefetchDNS('https://a.b'),
  connect: () => float.preconnect('https://a.b'),
  font: () => float.preload('f.woff2', {as: 'font'}),
  'style preload': () => float.preload('s.css', {as: 'style'}),
  style: () => float.preinit('s.css', {as: 'style', precedence: 'low'}),
  'style element': () => h('link', {rel: 'stylesheet', href: 's.css', precedence: 'low'}),
  'script preload': () => float.preload('s.js', {as: 'script'}),
  script: () => float.preinit('s.js', {as: 'script'}),
  'script element': () => h('script', {async: true, src: 's.js'}),
  'module preload': () => float.preloadModule('m.js'),
  module: () => float.preinitModule('m.js'),
};

const Component = ({call}: {call: Call}) => {
  const result = calls[call]();
  return result === undefined ? null : result;
};

export const rendersOnce = (call: Call) => {
  const render = Render.start(h(Component, {call}));
  world.settle();
  render.flow();
};
