// Boundaries that share stylesheets and style rules. A boundary waits for the ones that it needs,
// and each is in the document once.
// @mutant react-dom-bindings/src/server/ReactFizzConfigDOM.js :: hoistableState.styles.add(styleQueue); => hoistableState.styles.delete(styleQueue);
import {Await, Deferred, h, React, Render, world} from './Fizz.ts';
import {Browser} from './Browser.ts';

type Name = 'x' | 'y' | 'z';
const names: ReadonlyArray<Name> = ['x', 'y', 'z'];
const waits = {x: new Deferred(), y: new Deferred(), z: new Deferred()};
const needs: Record<Name, ReadonlyArray<string>> = {x: ['a', 'b'], y: ['b', 'c'], z: ['a']};

const Sheet = ({name}: {name: string}) =>
  h('link', {rel: 'stylesheet', href: `${name}.css`, precedence: name === 'b' ? 'high' : 'low'});
const Rule = ({name}: {name: string}) => h('style', {href: name, precedence: 'low'}, `.${name}{}`);

const boundary = (name: Name) =>
  h(
    React.Suspense,
    {fallback: `wait for ${name}`},
    h(
      Await,
      {on: waits[name]},
      h('p', null, name),
      needs[name].map(sheet => h(Sheet, {key: sheet, name: sheet})),
      needs[name].map(rule => h(Rule, {key: `rule ${rule}`, name: rule})),
    ),
  );
const render = Render.start(
  h(
    'html',
    null,
    h('head'),
    h('body', null, h(Sheet, {name: 'a'}), h(Rule, {name: 'a'}), names.map(boundary)),
  ),
);

const count = (text: string): number => render.output.split(text).length - 1;

export const settle = (name: Name) => {
  // Without the bug of repros/bugs/fizz-late-stylesheet.ts: no boundary renders after a preload of
  // one of its stylesheets.
  if (needs[name].some(sheet => count(`rel="preload" as="style" href="${sheet}.css"`) > 0)) return;
  if (!waits[name].isSettled) waits[name].resolve();
};
export const run = () => {
  world.runTask();
};
export const pull = (room: 1 | 1000) => {
  // The same bug: a write before a boundary renders whose data is there.
  if (!world.idle) return;
  if (!render.isFlowing && render.ended === 'open') render.flow(room);
};

/** What the browser has when the instruction for `name` runs, and what the instruction waits for. */
const isRevealedRight = (name: Name): boolean => {
  const {output} = render;
  const index = output.search(new RegExp(`>${name}</p>`));
  if (index === -1) return true;
  const after = output.slice(index);
  const end = after.search(/\$R[CR]\("B:/);
  const inline = output.slice(0, index).lastIndexOf('<div hidden') === -1;
  const args = after.slice(end).match(/^\$RR\("[^"]*","[^"]*",(\[\[.*?\]\])\)/)?.[1] ?? '[]';
  if (end === -1 && !inline) return true;
  const isWaiting: Array<string> = JSON.parse(args).map(([href]: Array<string>) => href);
  const before = output.slice(0, inline ? index : index + end);
  return needs[name].every(
    need =>
      (before.includes(`<link rel="stylesheet" href="${need}.css"`) ||
        isWaiting.includes(`${need}.css`)) &&
      new RegExp(`data-href="[^"]*\\b${need}\\b`).test(before),
  );
};
export const boundariesWaitForTheirStyles = () => names.every(isRevealedRight);

/** Each stylesheet comes with its precedence once, and each rule comes once. */
export const eachStyleComesOnce = () =>
  ['a', 'b', 'c'].every(
    name =>
      count(`<link rel="stylesheet" href="${name}.css"`) + count(`["${name}.css","`) <= 1 &&
      count(`.${name}{}`) <= 1,
  );

/** The head has the stylesheets of a precedence together, in the order of their first use. */
export const keepsTheOrder = () => {
  const {document} = new Browser(render.output, {onScript: () => {}});
  const order = document.elements
    .map(({dataset, tagName}) => (tagName === 'LINK' ? dataset.precedence : undefined))
    .filter(Boolean)
    .join();
  return ['', 'low', 'low,high', 'low,low,high'].includes(order);
};

export const nothingIsStuck = () =>
  !world.idle || !render.isFlowing || names.some(name => !waits[name].isSettled);
