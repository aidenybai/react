// @mutant react-devtools-shared/src/devtools/views/Editor/utils.js :: if (sourceURL.startsWith('file:///')) { => if (false) {
// @mutant react-devtools-shared/src/devtools/views/useOpenResource.js :: checkConditions(editorURL, symbolicatedSource || source) => checkConditions(editorURL, source)
// @mutant react-devtools-shared/src/devtools/views/useOpenResource.js :: window.addEventListener(LOCAL_STORAGE_ALWAYS_OPEN_IN_EDITOR, callback); => void 0;
import {createRoot, flushSync, provide, React, world} from '../../src/devtools-react.ts';
import {storage} from '../../src/devtools-globals.ts';
import {dispatch, installEvents} from '../../src/devtools-events.ts';
import {
  LOCAL_STORAGE_ALWAYS_OPEN_IN_EDITOR,
  LOCAL_STORAGE_OPEN_IN_EDITOR_URL,
} from '../../.source/devtools/packages/react-devtools-shared/src/constants.js';
import useOpenResource from '../../.source/devtools/packages/react-devtools-shared/src/devtools/views/useOpenResource.js';
import ViewElementSourceContext from '../../.source/devtools/packages/react-devtools-shared/src/devtools/views/Components/ViewElementSourceContext.js';

/** tla-ts leaves out `URL`. A browser encodes the braces of an address, and refuses one without a scheme. */
class Address {
  #href: string;
  constructor(address: string) {
    if (!address.includes('://')) throw new TypeError('Invalid URL');
    this.#href = Address.encode(address);
  }
  static encode(address: string) {
    return address.replaceAll('{', '%7B').replaceAll('}', '%7D');
  }
  get href() {
    return this.#href;
  }
  set href(address: string) {
    this.#href = Address.encode(address);
  }
  get pathname() {
    return this.#href.slice('file://'.length);
  }
}
Object.defineProperty(globalThis, 'URL', {configurable: true, writable: true, value: Address});
installEvents();

type Editor = 'none' | 'emacs' | 'broken';
/** Where React says that a component is, and what the source map says. Paths have no `#`, `?` or `$`: https://github.com/react/react/pull/38066 is open. */
type Place = 'none' | 'file' | 'path' | 'web';

const places: Record<Place, readonly [string, string, number, number] | null> = {
  none: null,
  file: ['App', 'file:///shop/app.js', 3, 5],
  path: ['App', '/shop/menu.js', 4, 6],
  web: ['App', 'https://shop.example/app.js', 1, 9],
};
const editors: Record<Editor, string> = {
  none: 'vscode://file/{path}:{line}:{column}',
  emacs: 'emacs://open?url={path}&line={line}',
  broken: 'emacs',
};

const opened: Array<string> = [];
Object.assign(window, {open: ({href}: Address) => opened.push(href)});

const choices = {isAlways: false, editor: 'none' as Editor};
const page = {source: 'none' as Place, original: 'none' as Place, canView: false};
let link: readonly [boolean, () => void];
const Link = () => {
  link = (useOpenResource as any)(places[page.source], places[page.original]);
  return null;
};
const viewer = {
  canViewElementSourceFunction: () => page.canView,
  viewElementSourceFunction: (source: any, original: any) =>
    opened.push(`viewer ${(original ?? source)[1]}`),
};
const root = createRoot();
const render = () => {
  flushSync(() =>
    root.render(
      provide([[ViewElementSourceContext, viewer]], React.createElement(Link, {...page} as any)),
    ),
  );
  world.settle();
};
render();

const write = (key: string, value: unknown) => {
  storage.set(key, JSON.stringify(value));
  flushSync(() => dispatch({type: key}));
  world.settle();
};
/** React numbers its tasks, so without a bound the states never end. */
let steps = 0;
let selections = 0;
const canStep = () => steps < 3 && ++steps > 0;

export const choose = (isAlways: boolean) => {
  if (choices.isAlways === isAlways || !canStep()) return;
  choices.isAlways = isAlways;
  write(LOCAL_STORAGE_ALWAYS_OPEN_IN_EDITOR, isAlways);
};
export const chooseEditor = (editor: 'emacs' | 'broken') => {
  if (choices.editor === editor || !canStep()) return;
  choices.editor = editor;
  write(LOCAL_STORAGE_OPEN_IN_EDITOR_URL, editors[editor]);
};
/**
 * Another component is selected. A source map is found for scripts of the web only, and whether the
 * browser can show a place matters only for one that it could know.
 */
export const select = (source: Place, original: 'none' | 'path' | 'web', canView: boolean) => {
  if (
    (original !== 'none' && source !== 'web') ||
    (canView && source !== 'web' && source !== 'file')
  )
    return;
  // After two of them, another one is nothing new.
  if (selections === 2 || !canStep()) return;
  selections++;
  Object.assign(page, {source, original, canView});
  render();
};

/** What a click opens: the editor of the user if it can, or else what the browser has. */
const getExpected = (): string | null => {
  const source = places[page.source];
  if (source === null) return null;
  const [, address, line, column] = places[page.original] ?? source;
  if (choices.isAlways && choices.editor !== 'broken' && !address.startsWith('https://')) {
    const path = address.replace('file://', '');
    return choices.editor === 'none'
      ? `vscode://file/${path}:${line}:${column}`
      : `emacs://open?url=${path}&line=${line}`;
  }
  return page.canView ? `viewer ${address}` : null;
};

let isWrong = false;
export const click = () => {
  const [isEnabled, open] = link;
  const expected = getExpected();
  if (isEnabled) open();
  isWrong = isEnabled !== (expected !== null) || opened.join() !== (expected ?? '');
  opened.length = 0;
};
export const opensSource = () => !isWrong;
