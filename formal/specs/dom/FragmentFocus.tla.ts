// What `focus`, `focusLast` and `blur` of a fragment ref do, for all lists of up to 2 of 7 kinds of
// children and some of 3, after https://react.dev/reference/react/Fragment: the first and the last
// node that can have the focus, at any depth, and none outside or in a hidden <Activity>.
// @mutant react-dom-bindings/src/client/ReactFiberConfigDOM.js :: for (let i = children.length - 1; i >= 0; i--) { => for (let i = children.length - 1; i >= 1; i--) {
// @mutant react-dom-bindings/src/client/ReactFiberConfigDOM.js :: if (instance === activeElement || instance.contains(activeElement)) { => if (true) {
import {getProblem, law} from '../../src/dom-laws.ts';
import {createRoot, document, flushSync, h, React, world} from '../../src/dom.ts';

const input = (id: string) => h('input', {id});
const Component = ({id}: {id: string}) => input(id);
/** Each has its element, and how many nodes in it can have the focus. */
const kinds: Record<string, readonly [(id: string) => any, number]> = {
  text: [() => 'x', 0],
  plain: [id => h('p', {id}), 0],
  input: [id => input(`${id}1`), 1],
  component: [id => h(Component, {id: `${id}1`}), 1],
  deep: [id => h('div', null, h('p', null, input(`${id}1`)), input(`${id}2`)), 2],
  hidden: [id => h(React.Activity, {mode: 'hidden'}, input(`${id}0`)), 0],
  shown: [id => h(React.Activity, {mode: 'visible'}, input(`${id}1`)), 1],
};
const names = Object.keys(kinds);
const lists: ReadonlyArray<ReadonlyArray<string>> = [
  [],
  ...names.map(a => [a]),
  ...names.flatMap(a => names.map(b => [a, b])),
  ['hidden', 'deep', 'hidden'],
  ['plain', 'component', 'text'],
  ['input', 'hidden', 'shown'],
];

const checks = (list: ReadonlyArray<string>) => {
  const fragment: {current: any} = {current: null};
  const root = createRoot();
  const items = list.map((name, index) =>
    h(React.Fragment, {key: index}, kinds[name]![0](`${'abc'[index]}`)),
  );
  flushSync(() =>
    root.render(
      h('main', null, input('before'), h(React.Fragment, {ref: fragment}, items), input('after')),
    ),
  );
  world.settle();
  const inside = list.flatMap((name, index) =>
    Array.from({length: kinds[name]![1]}, (_, at) => `${'abc'[index]}${at + 1}`),
  );
  const find = (id: string) =>
    [...root.container.querySelectorAll('input')].find(
      (node: any) => node.getAttribute('id') === id,
    );
  const getFocus = () => document.activeElement?.getAttribute('id') ?? '';
  for (const start of ['', 'before', 'after', ...inside])
    for (const [method, expected] of [
      ['focus', inside[0] ?? start],
      ['focusLast', inside[inside.length - 1] ?? start],
      ['blur', inside.includes(start) ? '' : start],
    ] as const) {
      document.activeElement?.blur?.();
      if (start !== '') find(start).focus();
      if (getFocus() !== start) throw new Error(`"${start}" can't have the focus`);
      fragment.current[method]();
      if (getFocus() !== expected)
        throw new Error(`${method} of ${list} at "${start}": "${getFocus()}", not "${expected}"`);
    }
  document.activeElement?.blur?.();
  root.unmount();
  world.settle();
};

export const movesTheFocus = () => law(() => lists.forEach(checks));
export const holds = () => getProblem() === '';
