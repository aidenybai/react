// Resources that components ask for, in any order and more than once: each is in the head once, in
// the strongest form that something asked for.
// @mutant react-dom-bindings/src/server/ReactFizzConfigDOM.js :: resumableState.connectResources[bucket][key] = EXISTS; => void 0;
// @mutant react-dom-bindings/src/server/ReactFizzConfigDOM.js :: resumableState.dnsResources[key] = EXISTS; => void 0;
import {check} from '../../src/World.ts';
import * as Float from '../../.source/fizz-text/packages/react-dom/src/shared/ReactDOMFloat.js';
import {Browser} from './Browser.ts';
import {h, Render, world} from './Fizz.ts';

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

/** What the head has to have for these calls, in the order that React writes. */
const wanted = (asked: ReadonlyArray<Call>): Array<string> => {
  const has = (...some: Array<Call>) => some.some(call => asked.includes(call));
  const list: Array<string> = [];
  if (has('dns')) list.push('dns-prefetch https://a.b');
  if (has('connect')) list.push('preconnect https://a.b');
  if (has('font')) list.push('preload f.woff2');
  if (has('style', 'style element')) list.push('stylesheet s.css');
  else if (has('style preload')) list.push('preload s.css');
  if (has('script', 'script element')) list.push('script s.js');
  else if (has('script preload')) list.push('preload s.js');
  if (has('module')) list.push('script m.js');
  else if (has('module preload')) list.push('modulepreload m.js');
  return list.sort();
};

/**
 * One case in each run, as in `Law.ts`. Without a change in this module, tla-ts takes the law for a
 * function that changes nothing, and stops.
 */
let hasRun = false;

export const eachResourceComesOnce = (first: Call, second: Call, third: Call) => {
  if (hasRun) return;
  hasRun = true;
  const asked = [first, second, third];
  const render = Render.start(
    h(
      'html',
      null,
      h('head'),
      h(
        'body',
        null,
        asked.map((call, key) => h(Component, {key, call})),
      ),
    ),
  );
  world.settle();
  render.flow();
  check(render.ended === 'closed', 'the stream has not ended');
  const found = [...render.output.matchAll(/<(link|script)((?: [a-zA-Z-]+(?:="[^"]*")?)*)/g)].map(
    ([, tag, attributes]) => {
      const {rel, href, src} = new Browser(`<b${attributes}></b>`).document.elements[0].attributes;
      return tag === 'link' ? `${rel} ${href}` : `script ${src}`;
    },
  );
  check(found.sort().join() === wanted(asked).join(), 'the resources in the document');
  const head = render.output.slice(0, render.output.indexOf('</head>'));
  check(!render.output.slice(head.length).includes('<link'), 'a link in the body');
};
