// The functions of react-dom for resources, called in any order: each call puts its tag there
// once, but for a preload of what is there already.
// @mutant react-dom-bindings/src/client/ReactFiberConfigDOM.js :: if (null === ownerDocument.querySelector(key)) { => if (false) {
// @mutant react-dom-bindings/src/shared/crossOriginStrings.js :: if (as === 'font') { => if (false) {
// @mutant react-dom-bindings/src/client/ReactFiberConfigDOM.js :: if (nodePrecedence === precedence) { => if (false) {
import {getProblem, law} from '../../src/dom-laws.ts';
import {document, ReactDOM, show} from '../../src/dom.ts';
import {check} from '../../src/World.ts';

/** All laws hold for all arguments. */
export const holds = () => getProblem() === '';

type Call = 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10;

const file = 'file';
const calls: ReadonlyArray<() => void> = [
  () => ReactDOM.prefetchDNS(`https://${file}`),
  () => ReactDOM.preconnect(`https://${file}`),
  () => ReactDOM.preconnect(`https://${file}`, {crossOrigin: 'anonymous'}),
  () => ReactDOM.preload(`/${file}.css`, {as: 'style'}),
  () => ReactDOM.preload(`/${file}.js`, {as: 'script'}),
  () => ReactDOM.preload(`/${file}.woff`, {as: 'font'}),
  () => ReactDOM.preload('/a.png', {as: 'image', imageSrcSet: `/${file}.png 1x`}),
  () => ReactDOM.preloadModule(`/${file}.mjs`),
  () => ReactDOM.preinit(`/${file}.css`, {as: 'style', precedence: 'low'}),
  () => ReactDOM.preinit(`/${file}.js`, {as: 'script'}),
  () => ReactDOM.preinitModule(`/${file}.mjs`),
];
/** What each call puts into the <head>. */
const getSelectors = (): ReadonlyArray<string> => [
  `link[rel="dns-prefetch"][href="https://${file}"]`,
  `link[rel="preconnect"][href="https://${file}"]`,
  `link[rel="preconnect"][href="https://${file}"][crossorigin=""]`,
  `link[rel="preload"][as="style"][href="/${file}.css"]`,
  `link[rel="preload"][as="script"][href="/${file}.js"]`,
  `link[rel="preload"][as="font"][href="/${file}.woff"][crossorigin=""]`,
  `link[rel="preload"][as="image"][imagesrcset="/${file}.png 1x"]`,
  `link[rel="modulepreload"][href="/${file}.mjs"]`,
  `link[rel="stylesheet"][href="/${file}.css"]`,
  `script[src="/${file}.js"]`,
  `script[src="/${file}.mjs"][type="module"]`,
];
/** The call that makes the preload of another one useless. */
const better: Partial<Record<Call, Call>> = {3: 8, 4: 9, 7: 10};

/**
 * Two calls at most are about one file, so all pairs are enough, and one run with all calls that
 * begins at each of them.
 */
export const putsEachOnce = (first: Call, second: Call, hasAll: boolean) =>
  law(() => {
    if (hasAll && first > 0) return;
    const all = calls.map((_, index) => ((index + second) % calls.length) as Call);
    const some = hasAll ? all : [first, second];
    const order = [...some, ...some];
    // repros/bugs/dom-preconnect-lost-after-cors.ts
    if (order.includes(1) && order.includes(2) && order.indexOf(2) < order.indexOf(1)) return;
    order.forEach(call => calls[call]());
    const counts = getSelectors().map(selector => document.querySelectorAll(selector).length);
    counts.forEach((actual, index) => {
      const call = index as Call;
      // The preconnect without `crossorigin` is one of the two links of the same place.
      const others = call === 1 && order.includes(2) ? 1 : 0;
      const other = better[call];
      const isLate =
        other !== undefined && order.includes(other) && order.indexOf(other) < order.indexOf(call);
      const expected = order.includes(call) && !isLate ? 1 : 0;
      check(actual === expected + others, `${call} ${actual} ${show(document.head)}`);
    });
  });

type Precedence = 'low' | 'high' | 'top';

/** Stylesheets of a precedence stay together, in the order of the calls, as do the precedences. */
export const groupsStylesheets = (
  first: Precedence,
  second: Precedence,
  third: Precedence,
  fourth: Precedence,
) =>
  law(() => {
    const order = [first, second, third, fourth];
    order.forEach((precedence, index) =>
      ReactDOM.preinit(`/${index}.css`, {as: 'style', precedence}),
    );
    const expected = [...new Set(order)].flatMap(precedence =>
      order.flatMap((other, index) => (other === precedence ? [`/${index}.css`] : [])),
    );
    const links = [...document.querySelectorAll('link[rel="stylesheet"]')];
    const actual = links.map(link => link.getAttribute('href'));
    check(actual.join() === expected.join(), `${actual} is not ${expected}`);
  });
