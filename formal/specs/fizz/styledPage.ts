/**
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

/** The page of `StyledBoundary` and `StyledStrings`: two boundaries that share a stylesheet. */
import {Browser, type BrowserNode} from './Browser.ts';
import {Await, Deferred, h, React, Render, world} from './Fizz.ts';

export type Name = 'x' | 'y';
export type Sheet = 'a' | 'b';
const names: ReadonlyArray<Name> = ['x', 'y'];
const needs: Record<Name, ReadonlyArray<Sheet>> = {x: ['a', 'b'], y: ['b']};
const sheets: ReadonlyArray<Sheet> = ['a', 'b'];

/** The pieces in which the server sends the document: the shell, `x` and `y`. */
const writeDocument = (): Array<string> => {
  const waits = {x: new Deferred(), y: new Deferred()};
  const boundary = (name: Name) =>
    h(
      React.Suspense,
      {fallback: h('i', {title: name}, 'wait')},
      h(
        Await,
        {on: waits[name]},
        h('p', {title: name}, name),
        needs[name].map(sheet =>
          h('link', {key: sheet, rel: 'stylesheet', href: sheet, precedence: sheet}),
        ),
      ),
    );
  const page = h('html', null, h('head'), h('body', null, boundary('x'), boundary('y')));
  const render = Render.start(page);
  world.settle();
  render.flow();
  const shell = render.output;
  // Both are ready before the next write: ../../repros/bugs/fizz-late-stylesheet.ts.
  for (const name of names) waits[name].resolve();
  world.settle();
  const rest = render.output.slice(shell.length);
  const middle = rest.indexOf('<div hidden id="S:1">');
  return [shell, rest.slice(0, middle), rest.slice(middle)];
};

const pieces = writeDocument();
let browser: Browser;
const find = (name: Name): BrowserNode =>
  browser.document.elements.find(
    ({tagName, attributes}) => tagName === 'I' && attributes.title === name,
  )!;
/** The comment that starts each boundary, which React holds on to while it hydrates. */
const markers = {} as Record<Name, BrowserNode>;
let received = 1;
const state: Record<Sheet, 'none' | 'loaded' | 'failed'> = {a: 'none', b: 'none'};
/** The sheets that each boundary waits for or waited for: the ones that hadn't settled when it came. */
const waitsFor: Record<Name, ReadonlyArray<Sheet>> = {x: [], y: []};
const isDeleted = {x: false, y: false};
const retries: Record<Name, number> = {x: 0, y: 0};
const isHydrated = {x: false, y: false};

const link = (sheet: Sheet): BrowserNode | undefined =>
  browser.document.elements.find(
    ({tagName, attributes}) =>
      tagName === 'LINK' && attributes.rel === 'stylesheet' && attributes.href === sheet,
  );

/** Makes the browser, whose scripts `onScript` runs if they aren't the source. */
export const create = (onScript?: (code: string) => void) => {
  browser = new Browser('', {live: true, onScript});
};

/** Opens the document. */
export const open = () => {
  browser.write(pieces[0]);
  for (const name of names) {
    let node: BrowserNode | null = find(name);
    while (node!.nodeType !== 8) node = node!.previousSibling;
    markers[name] = node!;
  }
};

export const receive = () => {
  if (received === pieces.length) return;
  const name = names[received - 1];
  waitsFor[name] = needs[name].filter(sheet => state[sheet] === 'none');
  browser.write(pieces[received++]);
};

export const settle = (sheet: Sheet, result: 'loaded' | 'failed') => {
  const element = link(sheet);
  if (element === undefined || state[sheet] !== 'none') return;
  state[sheet] = result;
  if (result === 'loaded') element.onload?.();
  else element.onerror?.();
};

export const tick = () => {
  browser.runTimers();
};

/** React hydrates what is around a boundary, and leaves a function to call once it is ready. */
export const hydrate = (name: Name) => {
  if (isHydrated[name] || isDeleted[name] || !['$?', '$~'].includes(markers[name].data)) return;
  isHydrated[name] = true;
  (markers[name] as any)._reactRetry = () => {
    retries[name]++;
  };
};

/** React deletes the boundary, with what the document shows in it. */
export const remove = (name: Name) => {
  if (isDeleted[name]) return;
  isDeleted[name] = true;
  let node: BrowserNode | null = markers[name];
  while (node !== null) {
    const next: BrowserNode | null = node.nextSibling;
    const isEnd = node.nodeType === 8 && node.data === '/$';
    node.parentNode!.removeChild(node);
    if (isEnd) return;
    node = next;
  }
};

const isReceived = (name: Name): boolean => received > names.indexOf(name) + 1;
const isShown = (name: Name): boolean => markers[name].data === '$';
const isLeftToClient = (name: Name): boolean => markers[name].data === '$!';

export const noScriptThrows = () => browser.problems.length === 0;

/** Each sheet is there once, and in the order of the precedences. */
export const sheetsAreInOrder = () => {
  const links = browser.document.elements
    .filter(({tagName, attributes}) => tagName === 'LINK' && attributes.rel === 'stylesheet')
    .map(({attributes}) => attributes.href);
  return links.join() === sheets.filter(sheet => links.includes(sheet)).join();
};

/** With the document and the stylesheets there, no boundary waits. */
export const nothingIsStuck = () =>
  received < pieces.length ||
  sheets.some(sheet => state[sheet] === 'none' && link(sheet) !== undefined) ||
  world.microtasks.length > 0 ||
  browser.isWaiting ||
  names.every(name => isDeleted[name] || isShown(name) || isLeftToClient(name));

const see = (name: Name) =>
  isShown(name) ? 'content' : isLeftToClient(name) ? 'client' : 'fallback';
const follow = (sheet: Sheet) => {
  if (link(sheet) === undefined) return 'missing';
  return state[sheet] === 'none' ? 'loading' : state[sheet];
};
/** The model has numbers in place of the names. */
const numbersOf = <Item>(all: ReadonlyArray<Item>, chosen: ReadonlyArray<Item>) =>
  new Set(chosen.map(item => all.indexOf(item) + 1));

/** The variables of `Styled.tla`. */
export const describe = () => ({
  needs: names.map(name => numbersOf(sheets, needs[name])),
  sheet: sheets.map(follow),
  received: numbersOf(names, names.filter(isReceived)),
  waits: names.map(name => numbersOf(sheets, waitsFor[name])),
  view: names.map(see),
  hydrated: numbersOf(
    names,
    names.filter(name => isHydrated[name]),
  ),
  told: names.map(name => retries[name]),
  removed: numbersOf(
    names,
    names.filter(name => isDeleted[name]),
  ),
});
