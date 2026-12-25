// Three stylesheets of two precedences, whose content changes with urgent updates and with
// transitions. One has loaded when its file is here: React doesn't wait for the stylesheet itself
// after its preload (ReactDOMFloat-test.js, "does not suspend a transition on a stylesheet whose
// preload has already loaded").
// @mutant react-dom-bindings/src/client/ReactFiberConfigDOM.js :: const prior = precedences.get(precedence) || last; => const prior = last;
// @mutant react-dom-bindings/src/client/ReactFiberConfigDOM.js :: this.count--; => this.count = 0;
import {createRoot, document, Dom, flushSync, h, React, world} from '../../src/dom.ts';

type Sheet = 1 | 2 | 3;
type Update = 2 | 13;

const limit = 2;
let updates = 0;
/** Once in a run. */
let hasGivenUp = false;
let wanted: ReadonlyArray<Sheet> = [];
/** What each update wants. */
let asked: ReadonlyArray<ReadonlyArray<Sheet>> = [[]];
let loaded: ReadonlyArray<Sheet> = [];
let hurried: ReadonlyArray<Sheet> = [];

const root = createRoot();
const hrefs = ['', '/1.css', '/2.css', '/3.css'];
const precedence = ['', 'low', 'low', 'high'];
const Content = ({sheet}: {sheet: Sheet}) =>
  h(
    React.Fragment,
    null,
    h('link', {rel: 'stylesheet', href: hrefs[sheet], precedence: precedence[sheet]}),
    h('p', {id: String(sheet)}),
  );
const show = () => {
  root.render(wanted.map(sheet => h(Content, {key: sheet, sheet})));
};
const getSheet = (link: any) => hrefs.indexOf(link.getAttribute('href')) as Sheet;
const getShown = (): Array<Sheet> =>
  root.container.childNodes.map((node: any) => Number(node.getAttribute('id')));
const getOrder = (): Array<Sheet> =>
  document.querySelectorAll('link[rel="stylesheet"]').map(getSheet);
const union = (one: ReadonlyArray<Sheet>, two: ReadonlyArray<Sheet>) =>
  [...new Set([...one, ...two])].sort();

export const update = (next: Update, isUrgent: boolean) => {
  if (updates === limit) return;
  updates++;
  wanted = String(next).split('').map(Number) as Array<Sheet>;
  asked = [...asked, wanted];
  world.event(() => {
    if (isUrgent) flushSync(show);
    else React.startTransition(show);
  });
  world.settle();
};

/**
 * The next link of the document whose file came: the preload first, and then the stylesheet.
 * @fair
 */
export const load = () => {
  const link = document.head
    .querySelectorAll('link')
    .find((node: any) => node.hasLoaded === undefined);
  if (link === undefined) return;
  link.hasLoaded = true;
  loaded = union(loaded, [getSheet(link)]);
  world.event(() => link.dispatchEvent(new Dom.Event('load')));
};

/** React doesn't wait for longer than a minute. */
export const giveUp = () => {
  if (!world.idle || hasGivenUp) return;
  hasGivenUp = world.timers.length > 0;
  const before = getShown().join();
  world.runTimer();
  if (getShown().join() !== before) hurried = union(hurried, getShown());
};

/** @fair */
export const work = () => {
  // Jobs of native promises run after an action, and can leave microtasks for the next one.
  if (!world.runTask()) world.runMicrotasks();
};

/** @alwaysEventually */
export const settles = () => world.idle && getShown().join() === wanted.join();

/** A stylesheet is never preloaded after it is in the document. */
export const preloadsOnce = () => {
  const preloads = document.querySelectorAll('link[rel="preload"]').map(getSheet);
  return new Set(preloads).size === preloads.length;
};

/** The two of the same precedence are beside each other. */
export const areGrouped = () => !['132', '231'].includes(getOrder().join(''));

/** @refines ./Stylesheets.tla */
export const refinesStylesheets = () => ({
  order: getOrder() as Array<number>,
  loaded: new Set(loaded as ReadonlyArray<number>),
  asked: new Set(asked.map(sheets => new Set(sheets as ReadonlyArray<number>))),
  shown: new Set(getShown() as ReadonlyArray<number>),
  hurried: new Set(hurried as ReadonlyArray<number>),
  updates,
});
